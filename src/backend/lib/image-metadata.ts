/**
 * Server-side metadata / EXIF stripper for JPEG, PNG, and WebP buffers
 * without native image dependencies.
 */

function stripJpegMetadata(buf: Buffer): Buffer {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return buf;
  const chunks: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;

  while (i + 1 < buf.length) {
    if (buf[i] !== 0xff) break;
    while (i < buf.length && buf[i] === 0xff) i++;
    if (i >= buf.length) break;
    const marker = buf[i];
    i++;

    // SOS (0xDA) starts entropy-coded scan data through EOI
    if (marker === 0xda) {
      chunks.push(Buffer.from([0xff, marker]));
      chunks.push(buf.subarray(i));
      return Buffer.concat(chunks);
    }
    if (marker === 0xd9) {
      chunks.push(Buffer.from([0xff, 0xd9]));
      return Buffer.concat(chunks);
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(Buffer.from([0xff, marker]));
      continue;
    }

    if (i + 2 > buf.length) break;
    const segLen = buf.readUInt16BE(i);
    if (segLen < 2 || i + segLen > buf.length) break;

    // Strip APP1..APP13 (EXIF, XMP, ICC/IPTC, Adobe) and COM (0xFE); keep APP0 (JFIF) & APP14 (Adobe color)
    const isStripped =
      (marker >= 0xe1 && marker <= 0xed) || marker === 0xfe;

    if (!isStripped) {
      chunks.push(Buffer.from([0xff, marker]));
      chunks.push(buf.subarray(i, i + segLen));
    }
    i += segLen;
  }

  return Buffer.concat(chunks);
}

function stripPngMetadata(buf: Buffer): Buffer {
  if (buf.length < 8) return buf;
  const sig = buf.subarray(0, 8);
  const chunks: Buffer[] = [sig];
  let i = 8;

  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const total = 12 + len;
    if (i + total > buf.length) break;
    const type = buf.subarray(i + 4, i + 8).toString("ascii");
    if (
      type !== "eXIf" &&
      type !== "tEXt" &&
      type !== "zTXt" &&
      type !== "iTXt"
    ) {
      chunks.push(buf.subarray(i, i + total));
    }
    i += total;
    if (type === "IEND") break;
  }

  return Buffer.concat(chunks);
}

function stripWebpMetadata(buf: Buffer): Buffer {
  if (buf.length < 12) return buf;
  if (
    buf.subarray(0, 4).toString("ascii") !== "RIFF" ||
    buf.subarray(8, 12).toString("ascii") !== "WEBP"
  ) {
    return buf;
  }
  const chunks: Buffer[] = [];
  let i = 12;

  while (i + 8 <= buf.length) {
    const fourcc = buf.subarray(i, i + 4).toString("ascii");
    const size = buf.readUInt32LE(i + 4);
    const padded = size + (size % 2);
    const total = 8 + padded;
    if (i + total > buf.length) break;

    if (fourcc !== "EXIF" && fourcc !== "XMP ") {
      chunks.push(buf.subarray(i, i + total));
    }
    i += total;
  }

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}

export function stripImageMetadata(
  buf: Buffer,
  ext: "jpg" | "png" | "webp"
): Buffer {
  try {
    if (ext === "jpg") return stripJpegMetadata(buf);
    if (ext === "png") return stripPngMetadata(buf);
    if (ext === "webp") return stripWebpMetadata(buf);
  } catch {
    // Fall back to original validated image bytes if a malformed optional chunk is encountered
  }
  return buf;
}
