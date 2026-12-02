/**
 * Single source of truth for site configuration.
 * The canonical URL is defined here exactly once and imported everywhere.
 */
export const SITE = {
  name: "Voice Forms",
  organisation: "Voice of Private Schools Association",
  shortOrganisation: "VPSA",
  canonicalUrl: "https://voice-forms.vercel.app",
  description:
    "Official registration and response platform of the Voice of Private Schools Association.",
  locale: "en_PK",
  author: "Voice of Private Schools Association",
} as const;

export const SESSION_COOKIE = "vf_admin";
export const SESSION_ABSOLUTE_MS = 12 * 60 * 60 * 1000;
export const SESSION_IDLE_MS = 30 * 60 * 1000;

/** Status colours shared by UI and PDFs. */
export const STATUSES = ["new", "reviewed", "confirmed", "rejected"] as const;
export type SubmissionStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  new: "New",
  reviewed: "Reviewed",
  confirmed: "Confirmed",
  rejected: "Rejected",
};

/** Design tokens mirrored from globals.css for canvas/PDF use. */
export const PALETTE = {
  teal: "#0F5C5A",
  tealDeep: "#0A3F3E",
  tealSoft: "#E4F0EE",
  gold: "#D9A441",
  goldDeep: "#A87722",
  goldSoft: "#FBF2DF",
  ivory: "#FBF8F1",
  crimson: "#B3122D",
  navy: "#1F3A8A",
  sky: "#2B7BA8",
  coral: "#E2725B",
  ink: "#17211F",
  inkSoft: "#4C5A57",
} as const;

export type PalettePresetId = "classic" | "midnight" | "royal" | "emerald";

export const PALETTE_PRESETS: Record<
  PalettePresetId,
  { name: string; primary: string; accent: string; surface: string; ink: string }
> = {
  classic: { name: "Classic Teal & Gold", primary: "#0F5C5A", accent: "#D9A441", surface: "#FBF8F1", ink: "#17211F" },
  royal: { name: "Royal Navy", primary: "#1F3A8A", accent: "#D9A441", surface: "#F7F8FC", ink: "#141C33" },
  emerald: { name: "Deep Emerald", primary: "#14532D", accent: "#C99A3C", surface: "#F6FAF6", ink: "#12241A" },
  midnight: { name: "Midnight & Copper", primary: "#1C2B2A", accent: "#C07A45", surface: "#F8F6F3", ink: "#141A19" },
};

export function getEnv() {
  const MONGODB_URI = process.env.MONGODB_URI;
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
  const missing: string[] = [];
  if (!MONGODB_URI) missing.push("MONGODB_URI");
  if (!ADMIN_PASSWORD) missing.push("ADMIN_PASSWORD");
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. ` +
        "Voice Forms only needs MONGODB_URI and ADMIN_PASSWORD — see .env.example.",
    );
  }
  return { MONGODB_URI: MONGODB_URI as string, ADMIN_PASSWORD: ADMIN_PASSWORD as string };
}

export function hasEnv() {
  return Boolean(process.env.MONGODB_URI && process.env.ADMIN_PASSWORD);
}

export function databaseName() {
  return process.env.NODE_ENV === "production" ? "voice_forms" : "voice_forms_dev";
}

export function isProduction() {
  return process.env.NODE_ENV === "production";
}
