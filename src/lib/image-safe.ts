import sharp from "sharp";

const maxBytes = 4_000_000;
const maxSide = 8000;

export async function safePhoto(bytes: Buffer) {
  if (bytes.length === 0 || bytes.length > maxBytes) throw new Error("Arquivo grande demais.");
  if (!knownImage(bytes)) throw new Error("Tipo de arquivo não aceito.");
  const image = sharp(bytes, { failOn: "error", limitInputPixels: 40_000_000, animated: false });
  const meta = await image.metadata();
  if (!meta.width || !meta.height || meta.width > maxSide || meta.height > maxSide) {
    throw new Error("A imagem é grande demais.");
  }
  return image
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}

function knownImage(bytes: Buffer) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  return bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
}
