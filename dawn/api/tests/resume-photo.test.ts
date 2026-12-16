import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blankResumeContent, defaultResumeLayout } from "../src/modules/resumeBuilder/schema";

const mocks = vi.hoisted(() => ({
  resume: { findFirst: vi.fn(), update: vi.fn() },
  resumePhoto: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  saveUpload: vi.fn(),
  readUpload: vi.fn(),
  removeUpload: vi.fn()
}));

vi.mock("../src/db", () => ({ prisma: { resume: mocks.resume, resumePhoto: mocks.resumePhoto } }));
vi.mock("../src/services/storage/localStorage", () => ({
  saveUpload: mocks.saveUpload,
  readUpload: mocks.readUpload,
  removeUpload: mocks.removeUpload
}));
vi.mock("../src/middleware/auth", () => ({
  authenticate: (req: { userId?: string }, _res: object, next: () => void) => {
    req.userId = "user-1";
    next();
  }
}));

import { env } from "../src/config/env";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { assertValidPhoto, MAX_PHOTO_BYTES, readJpegDimensions } from "../src/modules/resumeBuilder/photo";
import { resumeBuilderRouter } from "../src/modules/resumeBuilder/routes";

/** A minimal JPEG: start of image, a JFIF segment, a baseline frame header with the given size, end of image. */
function jpeg(width: number, height: number) {
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01];
  return Buffer.from([0xff, 0xd8, ...app0, ...sof0, 0xff, 0xd9]);
}

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const ownedResume = {
  id: "resume-1",
  userId: "user-1",
  name: "Draft",
  sourceType: "BUILDER",
  contentJson: blankResumeContent,
  layoutJson: defaultResumeLayout,
  resumeHealthCacheJson: null,
  plainText: "",
  status: "DRAFT",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  archivedAt: null
};

const servers: Server[] = [];

beforeEach(() => {
  mocks.resume.findFirst.mockResolvedValue(ownedResume);
  mocks.resumePhoto.findUnique.mockResolvedValue(null);
  mocks.resumePhoto.upsert.mockResolvedValue({ updatedAt: new Date("2026-02-01T00:00:00.000Z"), sizeBytes: 64 });
  mocks.resumePhoto.deleteMany.mockResolvedValue({ count: 1 });
  mocks.saveUpload.mockResolvedValue("user-1/new-photo.jpg");
  mocks.removeUpload.mockResolvedValue(undefined);
});

afterEach(async () => {
  vi.clearAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startServer() {
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.use("/v1/resumes", resumeBuilderRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/resumes`;
}

function uploadPhoto(baseUrl: string, bytes: Buffer, field = "photo") {
  const form = new FormData();
  form.append(field, new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }), "photo.jpg");
  return fetch(`${baseUrl}/resume-1/photo`, { method: "PUT", body: form });
}

describe("photo validation", () => {
  it("reads a JPEG's size from its frame header", () => {
    expect(readJpegDimensions(jpeg(512, 384))).toEqual({ width: 512, height: 384 });
  });

  it("rejects bytes that are not a JPEG, or a JPEG cut off before its frame header", () => {
    expect(readJpegDimensions(png)).toBeNull();
    expect(readJpegDimensions(jpeg(512, 512).subarray(0, 12))).toBeNull();
    expect(readJpegDimensions(Buffer.from("not an image"))).toBeNull();
  });

  it("refuses files that are too large, not JPEGs, or too small or too big in pixels", () => {
    expect(() => assertValidPhoto(Buffer.concat([jpeg(512, 512), Buffer.alloc(MAX_PHOTO_BYTES)]))).toThrow(expect.objectContaining({ code: "PHOTO_TOO_LARGE" }));
    expect(() => assertValidPhoto(png)).toThrow(expect.objectContaining({ code: "PHOTO_TYPE_UNSUPPORTED" }));
    expect(() => assertValidPhoto(jpeg(32, 32))).toThrow(expect.objectContaining({ code: "PHOTO_DIMENSIONS_INVALID" }));
    expect(() => assertValidPhoto(jpeg(4000, 4000))).toThrow(expect.objectContaining({ code: "PHOTO_DIMENSIONS_INVALID" }));
    expect(() => assertValidPhoto(jpeg(512, 512))).not.toThrow();
  });
});

describe("PUT /v1/resumes/:resumeId/photo", () => {
  it("stores a valid photo in the user's upload folder", async () => {
    const response = await uploadPhoto(await startServer(), jpeg(512, 512));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ photo: { updatedAt: "2026-02-01T00:00:00.000Z", sizeBytes: 64 } });
    expect(mocks.saveUpload).toHaveBeenCalledWith("user-1", ".jpg", expect.any(Buffer));
    expect(mocks.resumePhoto.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { resumeId: "resume-1" },
      create: expect.objectContaining({ resumeId: "resume-1", storageKey: "user-1/new-photo.jpg", mimeType: "image/jpeg" })
    }));
    expect(mocks.removeUpload).not.toHaveBeenCalled();
  });

  it("deletes the replaced photo's file", async () => {
    mocks.resumePhoto.findUnique.mockResolvedValue({ storageKey: "user-1/old-photo.jpg" });
    const response = await uploadPhoto(await startServer(), jpeg(512, 512));

    expect(response.status).toBe(200);
    expect(mocks.removeUpload).toHaveBeenCalledWith("user-1/old-photo.jpg");
  });

  it("only accepts photos for the user's own builder resumes", async () => {
    mocks.resume.findFirst.mockResolvedValue(null);
    const response = await uploadPhoto(await startServer(), jpeg(512, 512));

    expect(response.status).toBe(404);
    expect(mocks.resume.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "resume-1", userId: "user-1", sourceType: "BUILDER", archivedAt: null }
    }));
    expect(mocks.saveUpload).not.toHaveBeenCalled();
  });

  it("refuses a file that only claims to be a JPEG", async () => {
    const response = await uploadPhoto(await startServer(), png);

    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("PHOTO_TYPE_UNSUPPORTED");
    expect(mocks.saveUpload).not.toHaveBeenCalled();
  });

  it("refuses files over 1 MB before reading them into a photo", async () => {
    const response = await uploadPhoto(await startServer(), Buffer.alloc(MAX_PHOTO_BYTES + 1));

    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("PHOTO_TOO_LARGE");
    expect(mocks.saveUpload).not.toHaveBeenCalled();
  });

  it("asks for the photo field", async () => {
    const response = await uploadPhoto(await startServer(), jpeg(512, 512), "file");

    expect(response.status).toBe(400);
    expect(mocks.saveUpload).not.toHaveBeenCalled();
  });

  it("removes the new file again if saving the record fails", async () => {
    mocks.resumePhoto.upsert.mockRejectedValue(new Error("database down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await uploadPhoto(await startServer(), jpeg(512, 512));

    expect(response.status).toBe(500);
    expect(mocks.removeUpload).toHaveBeenCalledWith("user-1/new-photo.jpg");
  });
});

describe("GET and DELETE /v1/resumes/:resumeId/photo", () => {
  it("answers 204 when the resume has no photo", async () => {
    const response = await fetch(`${await startServer()}/resume-1/photo`);

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns the stored photo", async () => {
    const bytes = jpeg(512, 512);
    mocks.resumePhoto.findUnique.mockResolvedValue({ storageKey: "user-1/photo.jpg", mimeType: "image/jpeg" });
    mocks.readUpload.mockResolvedValue(bytes);
    const response = await fetch(`${await startServer()}/resume-1/photo`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
  });

  it("deletes the photo record and file", async () => {
    mocks.resumePhoto.findUnique.mockResolvedValue({ storageKey: "user-1/photo.jpg" });
    const response = await fetch(`${await startServer()}/resume-1/photo`, { method: "DELETE" });

    expect(response.status).toBe(204);
    expect(mocks.resumePhoto.deleteMany).toHaveBeenCalledWith({ where: { resumeId: "resume-1" } });
    expect(mocks.removeUpload).toHaveBeenCalledWith("user-1/photo.jpg");
  });

  it("deletes the photo when the resume is deleted", async () => {
    mocks.resumePhoto.findUnique.mockResolvedValue({ storageKey: "user-1/photo.jpg" });
    const response = await fetch(`${await startServer()}/resume-1`, { method: "DELETE" });

    expect(response.status).toBe(204);
    expect(mocks.resume.update).toHaveBeenCalled();
    expect(mocks.removeUpload).toHaveBeenCalledWith("user-1/photo.jpg");
  });
});

describe("POST /v1/resumes/:resumeId/print-token", () => {
  it("returns the web app's print page address, with a token that page can use", async () => {
    const baseUrl = await startServer();
    const { token, url } = await (await fetch(`${baseUrl}/resume-1/print-token`, { method: "POST" })).json() as { token: string; url: string };

    const printUrl = new URL(url);
    expect(printUrl.origin).toBe(new URL(env.WEB_APP_URL).origin);
    expect(printUrl.pathname).toBe("/print/resume/resume-1");
    expect(printUrl.searchParams.get("token")).toBe(token);
    expect((await fetch(`${baseUrl}/resume-1/print-data?token=${token}`)).status).toBe(200);
  });
});

describe("GET /v1/resumes/:resumeId/print-data", () => {
  it("includes the photo as a data URL for the headless print page", async () => {
    const bytes = jpeg(512, 512);
    mocks.resumePhoto.findUnique.mockResolvedValue({ storageKey: "user-1/photo.jpg", mimeType: "image/jpeg" });
    mocks.readUpload.mockResolvedValue(bytes);
    const token = jwt.sign({ sub: "user-1", type: "resume-print", resumeId: "resume-1" }, env.JWT_ACCESS_SECRET, { expiresIn: "2m", audience: "resume-print" });
    const response = await fetch(`${await startServer()}/resume-1/print-data?token=${token}`);

    expect(response.status).toBe(200);
    expect((await response.json()).photo).toBe(`data:image/jpeg;base64,${bytes.toString("base64")}`);
  });
});
