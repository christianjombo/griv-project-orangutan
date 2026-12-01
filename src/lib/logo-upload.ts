export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export function logoFileError(file: Pick<File, "type" | "size">): string | null {
  if (!["image/png", "image/jpeg", "image/svg+xml"].includes(file.type)) return "Choose a PNG, JPG or SVG image.";
  if (file.size > LOGO_MAX_BYTES) return "Logo must be 2 MB or smaller.";
  return null;
}

/** Browser-only conversion keeps SVG inert and makes transparent logos usable in PDFs. */
export async function prepareLogo(file: File, fit: "contain" | "cover"): Promise<string> {
  const error = logoFileError(file); if (error) throw new Error(error);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image preview unavailable.");
    const scale = fit === "cover" ? Math.max(512 / image.width, 512 / image.height) : Math.min(512 / image.width, 512 / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, (512 - w) / 2, (512 - h) / 2, w, h);
    return canvas.toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
}