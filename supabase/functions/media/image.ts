export function dimensions(bytes: Uint8Array, mime: string): [number, number] {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (mime === "image/png") {
    if (
      bytes.length < 24 ||
      d.getUint32(0) !== 0x89504e47 ||
      d.getUint32(4) !== 0x0d0a1a0a
    )
      throw new Error("PNG inválido");
    return [d.getUint32(16), d.getUint32(20)];
  }
  if (mime === "image/jpeg") {
    if (bytes.length < 4 || d.getUint16(0) !== 0xffd8)
      throw new Error("JPEG inválido");
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i++] !== 255) throw new Error("JPEG inválido");
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const len = d.getUint16(i);
      if (len < 2 || i + len > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker))
        return [d.getUint16(i + 5), d.getUint16(i + 3)];
      i += len;
    }
    throw new Error("JPEG no compatible");
  }
  if (mime === "image/webp") {
    if (
      bytes.length < 30 ||
      new TextDecoder().decode(bytes.slice(0, 4)) !== "RIFF" ||
      new TextDecoder().decode(bytes.slice(8, 12)) !== "WEBP"
    )
      throw new Error("WebP inválido");
    const kind = new TextDecoder().decode(bytes.slice(12, 16));
    if (kind === "VP8X")
      return [
        1 + bytes[24] + bytes[25] * 256 + bytes[26] * 65536,
        1 + bytes[27] + bytes[28] * 256 + bytes[29] * 65536,
      ];
    if (kind === "VP8 ")
      return [d.getUint16(26, true) & 16383, d.getUint16(28, true) & 16383];
    if (kind === "VP8L" && bytes[20] === 0x2f)
      return [
        1 + bytes[21] + ((bytes[22] & 63) << 8),
        1 + (bytes[22] >> 6) + (bytes[23] << 2) + ((bytes[24] & 15) << 10),
      ];
  }
  throw new Error("Imagen no compatible");
}

export async function sanitizeImage(
  bytes: Uint8Array,
  mime: string,
  codec: {
    decode: (
      bytes: Uint8Array,
      options: { maxPixels: number; threads: number },
    ) => Promise<{
      width: number;
      height: number;
      resize: (width: number, height: number) => unknown;
      encodeJPEG: (options: {
        quality: number;
        gainMap: boolean;
        background: number;
      }) => Promise<Uint8Array>;
    }>;
  },
) {
  const [width, height] = dimensions(bytes, mime);
  if (
    width < 1 ||
    height < 1 ||
    width > 8192 ||
    height > 8192 ||
    width * height > 12000000
  )
    throw new Error("Máximo 12 megapíxeles y 8192 píxeles por lado");
  const image = await codec.decode(bytes, { maxPixels: 12000000, threads: 1 });
  if (image.width > 2048 || image.height > 2048) {
    const scale = 2048 / Math.max(image.width, image.height);
    image.resize(
      Math.max(1, Math.round(image.width * scale)),
      Math.max(1, Math.round(image.height * scale)),
    );
  }
  return await image.encodeJPEG({
    quality: 85,
    gainMap: false,
    background: 0xffffffff,
  });
}
