/**
 * Edge-compatible session signature check used by middleware.
 * Mirrors the HKDF + HMAC derivation in lib/tokens.ts, which is the
 * authoritative implementation used by the server and the database guard.
 */
const encoder = new TextEncoder();

async function hmacKey(): Promise<CryptoKey> {
  const password = process.env.ADMIN_PASSWORD ?? "";
  const base = await crypto.subtle.importKey("raw", encoder.encode(password), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode("voice-forms/v1"),
      info: encoder.encode("session"),
    },
    base,
    256,
  );
  return crypto.subtle.importKey("raw", bits, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
}

function toBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function verifySessionSignature(value: string | undefined): Promise<boolean> {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [sid, expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!sid || !Number.isFinite(exp) || exp < Date.now()) return false;
  const signature = toBytes(sig);
  if (!signature) return false;
  try {
    const key = await hmacKey();
    return await crypto.subtle.verify("HMAC", key, Uint8Array.from(signature), encoder.encode(`${sid}.${exp}`));
  } catch {
    return false;
  }
}
