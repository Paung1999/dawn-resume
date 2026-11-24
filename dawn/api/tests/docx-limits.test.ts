import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { assertDocxWithinLimits, MAX_DOCX_UNCOMPRESSED_BYTES } from "../src/services/resumeFile/docxLimits";
import { extractResumeText } from "../src/services/resumeFile/extractor";

type ZipPart = { name: string; data: Buffer; declaredSize?: number };

/** Builds a minimal ZIP archive of deflated parts; `declaredSize` lets a test forge the header size. */
function buildZip(parts: ZipPart[]) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const part of parts) {
    const name = Buffer.from(part.name);
    const compressed = deflateRawSync(part.data);
    const size = part.declaredSize ?? part.data.length;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + compressed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const oversized = Buffer.alloc(MAX_DOCX_UNCOMPRESSED_BYTES + 1024);

describe("DOCX decompression limits", () => {
  it("accepts a small archive", () => {
    const zip = buildZip([{ name: "word/document.xml", data: Buffer.from("<w:document/>") }]);
    expect(() => assertDocxWithinLimits(zip)).not.toThrow();
  });

  it("rejects an image part that expands beyond the limit", () => {
    const zip = buildZip([
      { name: "word/document.xml", data: Buffer.from("<w:document/>") },
      { name: "word/media/image1.png", data: oversized }
    ]);
    expect(zip.length).toBeLessThan(1024 * 1024);
    expect(() => assertDocxWithinLimits(zip)).toThrow(expect.objectContaining({ violation: "too-large" }));
  });

  it("measures the real inflated size instead of trusting a forged header", () => {
    const zip = buildZip([{ name: "word/media/image1.png", data: oversized, declaredSize: 100 }]);
    expect(() => assertDocxWithinLimits(zip)).toThrow(expect.objectContaining({ violation: "too-large" }));
  });

  it("rejects data that is not a ZIP archive", () => {
    expect(() => assertDocxWithinLimits(Buffer.from("not a zip archive at all"))).toThrow(
      expect.objectContaining({ violation: "invalid" })
    );
  });

  it("refuses an oversized DOCX upload before mammoth parses it", async () => {
    const zip = buildZip([
      { name: "word/document.xml", data: Buffer.from("<w:document/>") },
      { name: "word/media/image1.png", data: oversized }
    ]);
    await expect(extractResumeText("DOCX", zip, 10)).rejects.toMatchObject({
      statusCode: 400,
      code: "RESUME_DOCX_TOO_LARGE"
    });
  });
});
