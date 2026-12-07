import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  bucket: { upload: vi.fn(), download: vi.fn(), remove: vi.fn(), list: vi.fn() },
  from: vi.fn(),
  clientArgs: [] as unknown[][]
}));

vi.mock("../src/config/env", () => ({
  env: {
    STORAGE_DRIVER: "supabase",
    UPLOAD_DIR: "storage/uploads",
    SUPABASE_URL: "https://project.supabase.co/",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    SUPABASE_STORAGE_BUCKET: "uploads"
  }
}));

vi.mock("@supabase/storage-js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@supabase/storage-js")>();
  class StorageClient {
    constructor(...args: unknown[]) {
      mocks.clientArgs.push(args);
    }
    from(name: string) {
      mocks.from(name);
      return mocks.bucket;
    }
  }
  return { ...actual, StorageClient };
});

import { StorageApiError } from "@supabase/storage-js";
import { readUpload, removeUpload, removeUserUploads, saveUpload } from "../src/services/storage/localStorage";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Supabase storage driver", () => {
  it("uploads into the user's folder of the configured bucket with the file's content type", async () => {
    mocks.bucket.upload.mockResolvedValue({ data: {}, error: null });
    const key = await saveUpload("user-1", ".jpg", Buffer.from("photo"));

    expect(key).toMatch(/^user-1\/[0-9a-f-]{36}\.jpg$/);
    expect(mocks.from).toHaveBeenCalledWith("uploads");
    expect(mocks.bucket.upload).toHaveBeenCalledWith(key, Buffer.from("photo"), { contentType: "image/jpeg", upsert: false });
    expect(mocks.clientArgs[0]).toEqual([
      "https://project.supabase.co/storage/v1",
      { apikey: "service-key", Authorization: "Bearer service-key" }
    ]);
  });

  it("reads a file back as a Buffer", async () => {
    mocks.bucket.download.mockResolvedValue({ data: new Blob(["%PDF"]), error: null });
    await expect(readUpload("user-1/file.pdf")).resolves.toEqual(Buffer.from("%PDF"));
  });

  it("reports a missing file as ENOENT, like the disk driver", async () => {
    mocks.bucket.download.mockResolvedValue({ data: null, error: new StorageApiError("Object not found", 404, "404", "storage", "NoSuchKey") });
    await expect(readUpload("user-1/gone.jpg")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("surfaces other storage failures", async () => {
    mocks.bucket.download.mockResolvedValue({ data: null, error: new StorageApiError("Forbidden", 403, "403") });
    await expect(readUpload("user-1/file.pdf")).rejects.toThrow(/download failed: Forbidden/);
  });

  it("rejects keys that would leave the user's folder", async () => {
    await expect(readUpload("user-1/../user-2/file.pdf")).rejects.toThrow(/Invalid storage key/);
    await expect(removeUpload("/user-2/file.pdf")).rejects.toThrow(/Invalid storage key/);
    expect(mocks.bucket.download).not.toHaveBeenCalled();
    expect(mocks.bucket.remove).not.toHaveBeenCalled();
  });

  it("removes one file", async () => {
    mocks.bucket.remove.mockResolvedValue({ data: [], error: null });
    await removeUpload("user-1/photo.jpg");
    expect(mocks.bucket.remove).toHaveBeenCalledWith(["user-1/photo.jpg"]);
  });

  it("empties a user's folder until nothing is listed", async () => {
    mocks.bucket.list
      .mockResolvedValueOnce({ data: [{ name: "a.pdf" }, { name: "b.jpg" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    mocks.bucket.remove.mockResolvedValue({ data: [], error: null });

    await removeUserUploads("user-1");

    expect(mocks.bucket.list).toHaveBeenCalledWith("user-1", { limit: 1000 });
    expect(mocks.bucket.remove).toHaveBeenCalledTimes(1);
    expect(mocks.bucket.remove).toHaveBeenCalledWith(["user-1/a.pdf", "user-1/b.jpg"]);
  });
});
