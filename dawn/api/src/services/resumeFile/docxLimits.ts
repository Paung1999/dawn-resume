import { inflateRawSync } from "node:zlib";

/** Upper bound on the total decompressed size of every part in an uploaded DOCX. */
export const MAX_DOCX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
/** Upper bound on the number of parts in an uploaded DOCX. */
export const MAX_DOCX_ENTRIES = 1000;

const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_FILE_HEADER = 0x04034b50;
const MAX_EOCD_SEARCH = 22 + 0xffff;

export type DocxLimitViolation = "invalid" | "too-large";

export class DocxLimitError extends Error {
  constructor(public readonly violation: DocxLimitViolation, message: string) {
    super(message);
  }
}

function findEndOfCentralDirectory(buffer: Buffer) {
  const stop = Math.max(0, buffer.length - MAX_EOCD_SEARCH);
  for (let offset = buffer.length - 22; offset >= stop; offset -= 1) {
    if (buffer.readUInt32LE(offset) === END_OF_CENTRAL_DIRECTORY) return offset;
  }
  throw new DocxLimitError("invalid", "The DOCX archive has no central directory.");
}

/**
 * Verifies, with bounded memory, that a DOCX (ZIP) archive decompresses to at most
 * MAX_DOCX_UNCOMPRESSED_BYTES in total. Sizes declared in the archive are not trusted:
 * every deflated part is actually inflated with an output cap, so a forged header
 * cannot hide a decompression bomb from the parsers that run afterwards.
 */
export function assertDocxWithinLimits(buffer: Buffer) {
  if (buffer.length < 22) throw new DocxLimitError("invalid", "The DOCX archive is truncated.");

  const eocd = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const directoryOffset = buffer.readUInt32LE(eocd + 16);
  if (entryCount === 0xffff || directoryOffset === 0xffffffff) {
    throw new DocxLimitError("too-large", "ZIP64 DOCX archives are not supported.");
  }
  if (entryCount > MAX_DOCX_ENTRIES) {
    throw new DocxLimitError("too-large", `The DOCX archive contains more than ${MAX_DOCX_ENTRIES} parts.`);
  }

  let remaining = MAX_DOCX_UNCOMPRESSED_BYTES;
  let cursor = directoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CENTRAL_DIRECTORY_ENTRY) {
      throw new DocxLimitError("invalid", "The DOCX central directory is malformed.");
    }
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const declaredSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    cursor += 46 + nameLength + extraLength + commentLength;

    if (flags & 0x1) throw new DocxLimitError("invalid", "Encrypted DOCX archives are not supported.");
    if (compressedSize === 0xffffffff || declaredSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new DocxLimitError("too-large", "ZIP64 DOCX archives are not supported.");
    }
    if (declaredSize > remaining) {
      throw new DocxLimitError("too-large", "The DOCX archive expands beyond the supported size.");
    }

    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== LOCAL_FILE_HEADER) {
      throw new DocxLimitError("invalid", "The DOCX archive has a malformed part header.");
    }
    const dataStart = localOffset + 30 + buffer.readUInt16LE(localOffset + 26) + buffer.readUInt16LE(localOffset + 28);
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new DocxLimitError("invalid", "The DOCX archive is truncated.");

    let actualSize: number;
    if (method === 0) {
      actualSize = compressedSize;
    } else if (method === 8) {
      try {
        actualSize = inflateRawSync(buffer.subarray(dataStart, dataEnd), { maxOutputLength: Math.max(1, remaining) }).length;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") {
          throw new DocxLimitError("too-large", "The DOCX archive expands beyond the supported size.");
        }
        throw new DocxLimitError("invalid", "The DOCX archive contains a corrupt part.");
      }
    } else {
      throw new DocxLimitError("invalid", "The DOCX archive uses an unsupported compression method.");
    }

    if (actualSize > remaining) {
      throw new DocxLimitError("too-large", "The DOCX archive expands beyond the supported size.");
    }
    remaining -= actualSize;
  }
}
