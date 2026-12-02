import { describe, expect, it } from "vitest";
import { assertNoOperators, escapeRegex, isSameOrigin } from "@/lib/api";
import {
  createReceiptToken,
  createSessionCookieValue,
  hashIp,
  parseSessionCookie,
  verifyPassword,
  verifyReceiptToken,
} from "@/lib/tokens";
import { conventionFields } from "@/lib/templates";
import { validateAnswers } from "@/lib/form-schema";
import { csvSafeCell } from "@/lib/utils";

describe("password and session security", () => {
  it("compares the admin password in constant time and rejects near matches", () => {
    expect(verifyPassword("test-admin-password-for-vitest-only")).toBe(true);
    expect(verifyPassword("test-admin-password-for-vitest-onl")).toBe(false);
    expect(verifyPassword("")).toBe(false);
  });

  it("signs session cookies and rejects forged or expired values", () => {
    const { value } = createSessionCookieValue();
    expect(parseSessionCookie(value)?.sid).toBeTruthy();

    const parts = value.split(".");
    const forgedSig = `${parts[0]}.${parts[1]}.${"0".repeat(parts[2].length)}`;
    expect(parseSessionCookie(forgedSig)).toBeNull();
    expect(parseSessionCookie("garbage")).toBeNull();

    const expired = `${parts[0]}.${Date.now() - 1000}.${parts[2]}`;
    expect(parseSessionCookie(expired)).toBeNull();
  });

  it("issues short-lived, tamper-evident receipt tokens", () => {
    const id = "65f000000000000000000000";
    const token = createReceiptToken(id);
    expect(verifyReceiptToken(id, token)).toBe(true);
    expect(verifyReceiptToken("65f000000000000000000001", token)).toBe(false);
    expect(verifyReceiptToken(id, "123.abc")).toBe(false);
    const expired = createReceiptToken(id, -1000);
    expect(verifyReceiptToken(id, expired)).toBe(false);
  });

  it("hashes IP addresses irreversibly and deterministically", () => {
    const one = hashIp("203.0.113.9");
    expect(one).toHaveLength(32);
    expect(one).toBe(hashIp("203.0.113.9"));
    expect(one).not.toBe(hashIp("203.0.113.10"));
    expect(one).not.toContain("203.0.113");
  });
});

describe("input hardening", () => {
  it("escapes regular-expression metacharacters from search input", () => {
    const safe = escapeRegex("a.*b(c)[d]");
    expect(new RegExp(safe).test("a.*b(c)[d]")).toBe(true);
    expect(new RegExp(safe).test("axxb_c_d")).toBe(false);
  });

  it("rejects Mongo operator injection at any depth", () => {
    expect(() => assertNoOperators({ answers: { school: { $ne: null } } })).toThrow();
    expect(() => assertNoOperators({ "answers.school": "x" })).toThrow();
    expect(() => assertNoOperators({ answers: { school: "safe" } })).not.toThrow();
  });

  it("validates submitted answers and strips unknown operator-shaped values", () => {
    const result = validateAnswers(conventionFields(), {
      school_name: "The Educators",
      contact_no: "03001234567",
      school_stamp: { $ne: null },
    });
    expect(result.ok).toBe(false);
    expect(result.errors.contact_no).toBeUndefined();
  });

  it("requires same-origin requests for state-changing calls", () => {
    const request = new Request("https://voice-forms.vercel.app/api/admin/forms", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isSameOrigin(request)).toBe(false);
    const good = new Request("https://voice-forms.vercel.app/api/admin/forms", {
      method: "POST",
      headers: { origin: "https://voice-forms.vercel.app" },
    });
    expect(isSameOrigin(good)).toBe(true);
  });

  it("neutralises spreadsheet formula injection", () => {
    expect(csvSafeCell("=SUM(A1:A2)")).toBe('"\'=SUM(A1:A2)"');
    expect(csvSafeCell("+923001234567")).toBe('"\'+923001234567"');
    expect(csvSafeCell("Normal school")).toBe('"Normal school"');
    expect(csvSafeCell('He said "hello"')).toBe('"He said ""hello"""');
  });
});
