import path from "node:path";
import fs from "node:fs";
import { Font } from "@react-pdf/renderer";

let registered = false;

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");

export function fontDir() {
  return FONT_DIR;
}

export function registerPdfFonts() {
  if (registered) return;
  const dir = fontDir();
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(dir, "Inter-Regular.ttf"), fontWeight: 400 },
      { src: path.join(dir, "Inter-SemiBold.ttf"), fontWeight: 600 },
      { src: path.join(dir, "Inter-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Playfair",
    fonts: [
      { src: path.join(dir, "PlayfairDisplay-Regular.ttf"), fontWeight: 400 },
      { src: path.join(dir, "PlayfairDisplay-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

/** Bundled VPSA logo as a data URI so every PDF embeds it. */
export function bundledLogo(): string | null {
  const logoPath = path.join(process.cwd(), "public", "logo.png");
  try {
    if (fs.existsSync(logoPath)) {
      return `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`;
    }
  } catch {
    /* the PDF still renders without a logo */
  }
  return null;
}

export function readFontBuffer(name: string): Buffer {
  return fs.readFileSync(path.join(fontDir(), name));
}
