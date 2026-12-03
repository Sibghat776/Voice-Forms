import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function parseBlock(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  // Prefer a rule opening (e.g. `.dark {`) over a selector mentioned inside @custom-variant.
  const ruleStart = css.indexOf(`${selector} {`);
  const from = ruleStart >= 0 ? ruleStart : start;
  expect(from, `missing ${selector}`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", from);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close);
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{3,8})/g)) {
    tokens[match[1]] = match[2];
  }
  return tokens;
}

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean.slice(0, 6);
  const channels = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const PAIRS: [string, string, string][] = [
  ["foreground", "background", "body text"],
  ["foreground", "surface", "text on cards"],
  ["muted", "background", "muted text on page"],
  ["muted", "surface", "muted text on cards"],
  ["primary-foreground", "primary", "primary button"],
  ["accent-foreground", "accent", "gold accent"],
  ["danger", "surface", "errors on cards"],
];

describe("WCAG AA colour contrast", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const themes = {
    light: parseBlock(css, ":root"),
    dark: parseBlock(css, ".dark"),
    paper: parseBlock(css, ".paper"),
  };

  for (const [name, tokens] of Object.entries(themes)) {
    for (const [foreground, background, label] of PAIRS) {
      it(`${name}: ${label} meets AA`, () => {
        const fg = tokens[foreground];
        const bg = tokens[background];
        expect(fg, `${name} is missing --${foreground}`).toBeTruthy();
        expect(bg, `${name} is missing --${background}`).toBeTruthy();
        const ratio = contrast(fg, bg);
        expect(ratio, `${label} is only ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("keeps public paper text readable in both site themes", () => {
    const paper = themes.paper;
    for (const background of ["#FFFFFF", paper.surface, paper.background, paper["surface-muted"]]) {
      expect(contrast(paper.foreground, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(paper.muted, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast("#FFFFFF", "#0F5C5A")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#402F0A", "#D9A441")).toBeGreaterThanOrEqual(4.5);
  });
});
