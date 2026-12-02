"use client";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const TARGET_BYTES = 300 * 1024;

export function isAllowedImage(file: File): boolean {
  return ALLOWED.includes(file.type);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be read."));
    image.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  if (file.size > MAX_SOURCE_BYTES) return Promise.reject(new Error("Please choose an image under 15 MB."));
  if (!isAllowedImage(file)) return Promise.reject(new Error("Please choose a JPG, PNG or WebP image."));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("That image could not be read."));
    reader.readAsDataURL(file);
  });
}

/**
 * Draw, optionally zoom-centre, and compress to at most ~300 KB.
 * Runs entirely in the browser so uploads stay well inside Vercel body limits.
 */
export async function compressImage(src: string, options: { maxDim?: number; zoom?: number; background?: string } = {}): Promise<string> {
  const { maxDim = 1200, zoom = 1, background = "#ffffff" } = options;
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, maxDim / Math.max(image.width, image.height)) * zoom;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process that image.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const offsetX = (width - image.width * scale) / 2;
  const offsetY = (height - image.height * scale) / 2;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, offsetX, offsetY, image.width * scale, image.height * scale);

  let quality = 0.86;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length * 0.75 > TARGET_BYTES && quality > 0.42) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

export async function fileToCompressedDataUrl(file: File, options?: { maxDim?: number; zoom?: number }): Promise<string> {
  const raw = await readFileAsDataUrl(file);
  return compressImage(raw, options);
}

export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.round((base64.length * 3) / 4);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
