import { describe, expect, it } from "vitest";
import {
  computeProgress,
  detectImageMime,
  isFieldVisible,
  isValidImageDataUri,
  normalizePhone,
  PHONE_REGEX,
  slugify,
  validateAnswers,
  type FormField,
} from "@/lib/form-schema";
import { conventionFields } from "@/lib/templates";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
const WEBP = "data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=";

function field(overrides: Partial<FormField>): FormField {
  return {
    id: "f1",
    type: "short_text",
    label: "School's Name",
    required: true,
    width: "full",
    ...overrides,
  };
}

describe("Pakistani phone validation", () => {
  it("accepts all three valid prefixes and normalises to 92XXXXXXXXXX", () => {
    expect(PHONE_REGEX.test("03001234567")).toBe(true);
    expect(PHONE_REGEX.test("+923001234567")).toBe(true);
    expect(PHONE_REGEX.test("923001234567")).toBe(true);
    expect(normalizePhone("0300 1234567")).toBe("923001234567");
    expect(normalizePhone("+92 300 1234567")).toBe("923001234567");
  });

  it("rejects landlines and short numbers", () => {
    expect(PHONE_REGEX.test("04235761234")).toBe(false);
    expect(PHONE_REGEX.test("0300123456")).toBe(false);
    expect(PHONE_REGEX.test("030012345678")).toBe(false);
    expect(PHONE_REGEX.test("0300-1234567")).toBe(false);
  });
});

describe("answer validation", () => {
  it("requires mandatory fields and reports friendly errors", () => {
    const result = validateAnswers([field({})], {});
    expect(result.ok).toBe(false);
    expect(result.errors.f1).toContain("required");
  });

  it("normalises a valid phone answer", () => {
    const phone = field({ id: "contact", type: "phone", label: "Contact No." });
    const result = validateAnswers([phone], { contact: "0300 7654321" });
    expect(result.ok).toBe(true);
    expect(result.cleaned.contact).toBe("923007654321");
  });

  it("rejects a spoofed image data URI using magic bytes on the server", () => {
    const bad = "data:image/png;base64," + Buffer.from("not-an-image-at-all").toString("base64");
    const stamp = field({ id: "stamp", type: "image", label: "School Stamp" });
    const result = validateAnswers([stamp], { stamp: bad }, { enforceServerFileChecks: true });
    expect(result.ok).toBe(false);
    expect(result.errors.stamp).toBeTruthy();
    expect(detectImageMime(bad)).toBeNull();
  });

  it("accepts real PNG, JPEG and WebP magic bytes", () => {
    expect(detectImageMime(PNG)).toBe("image/png");
    expect(detectImageMime(JPEG)).toBe("image/jpeg");
    expect(detectImageMime(WEBP)).toBe("image/webp");
    expect(isValidImageDataUri(PNG)).toBe(true);
  });

  it("keeps collected image answers in the files map", () => {
    const stamp = field({ id: "stamp", type: "image", label: "School Stamp", required: false });
    const result = validateAnswers([stamp], { stamp: PNG }, { enforceServerFileChecks: true });
    expect(result.ok).toBe(true);
    expect(result.files.stamp).toBe(PNG);
  });

  it("enforces a consent checkbox", () => {
    const result = validateAnswers([field({})], { f1: "A school" }, { requireConsent: true, consent: false });
    expect(result.ok).toBe(false);
    expect(result.errors.__consent).toBeTruthy();
  });

  it("validates repeater rows and nested required fields", () => {
    const repeater = field({
      id: "people",
      type: "repeater",
      label: "People",
      required: true,
      repeatMin: 1,
      repeatMax: 3,
      fields: [field({ id: "name", label: "Name", required: true })],
    });
    const missing = validateAnswers([repeater], { people: [{ name: "" }] });
    expect(missing.ok).toBe(false);
    expect(Object.keys(missing.errors).some((key) => key.includes("people"))).toBe(true);

    const valid = validateAnswers([repeater], { people: [{ name: "Ayesha" }] });
    expect(valid.ok).toBe(true);
  });
});

describe("conditional visibility and progress", () => {
  const fields: FormField[] = [
    field({ id: "person2", label: "Person 2 — Name", required: false }),
    field({
      id: "person2_designation",
      type: "designation",
      label: "Person 2 — Designation",
      required: false,
      options: [{ label: "Principal", value: "Principal" }],
      showIf: { fieldId: "person2", operator: "filled" },
    }),
  ];

  it("hides dependent fields until the trigger is filled", () => {
    expect(isFieldVisible(fields[1], {})).toBe(false);
    expect(isFieldVisible(fields[1], { person2: "Ali" })).toBe(true);
  });

  it("computes completion only across visible fields", () => {
    const hidden = computeProgress(fields, {});
    expect(hidden.total).toBe(1);
    expect(hidden.done).toBe(0);
    const visible = computeProgress(fields, { person2: "Ali", person2_designation: "Principal" });
    expect(visible.total).toBe(2);
    expect(visible.done).toBe(2);
    expect(visible.percent).toBe(100);
  });
});

describe("convention template", () => {
  it("contains the seven registration rows with correct types and order", () => {
    const fields = conventionFields();
    const labels = fields.map((entry) => entry.label);
    expect(fields[0].label).toBe("School's Name");
    expect(fields[1].label).toContain("Person 1");
    expect(fields[2].type).toBe("designation");
    expect(fields[5].type).toBe("long_text");
    expect(fields[6].type).toBe("phone");
    expect(fields[7].type).toBe("image");
    expect(fields[8].type).toBe("signature");
    expect(labels.some((label) => label.includes("School Stamp"))).toBe(true);
    expect(fields.every((entry) => entry.id)).toBe(true);
  });

  it("slugifies titles safely", () => {
    expect(slugify("Principals' Convention 2026")).toBe("principals-convention-2026");
    expect(slugify("  Speech  &  Debate  ")).toBe("speech-debate");
  });
});
