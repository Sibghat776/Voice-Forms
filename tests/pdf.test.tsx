import { describe, expect, it, beforeAll } from "vitest";
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { getDocumentProxy, extractText } from "unpdf";
import {
  buildBulkRows,
  defaultBulkColumns,
  renderBulkPdf,
  renderReceiptPdf,
  renderResponsePdf,
} from "@/lib/pdf/generate";
import { conventionFields, conventionTheme } from "@/lib/templates";
import type { PdfFormInfo } from "@/lib/pdf/documents";
import { registerPdfFonts } from "@/lib/pdf/fonts";

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function pageAnnotations(pdf: PDFDocument) {
  let links = 0;
  let uris = 0;
  for (const page of pdf.getPages()) {
    const annotations = page.node.Annots();
    const size = annotations?.size() ?? 0;
    for (let index = 0; index < size; index += 1) {
      const dict = pdf.context.lookupMaybe(annotations!.get(index), PDFDict);
      if (!dict) continue;
      const subtype = dict.get(PDFName.of("Subtype"));
      if (subtype?.toString() !== "/Link") continue;
      links += 1;
      const actionRef = dict.get(PDFName.of("A"));
      const action = actionRef ? pdf.context.lookupMaybe(actionRef, PDFDict) : null;
      if (action) {
        const uri = action.get(PDFName.of("URI"));
        if (uri) uris += 1;
      }
    }
  }
  return { links, uris };
}

function countImages(pdf: PDFDocument) {
  let images = 0;
  for (const page of pdf.getPages()) {
    const resources = page.node.Resources();
    if (!resources) continue;
    const xobjectsRef = resources.get(PDFName.of("XObject"));
    const xobjects = xobjectsRef ? pdf.context.lookupMaybe(xobjectsRef, PDFDict) : null;
    if (!xobjects) continue;
    for (const key of xobjects.keys()) {
      const entry = xobjects.get(key);
      const object = entry ? pdf.context.lookup(entry) : null;
      const dict = object instanceof PDFRawStream ? object.dict : object instanceof PDFDict ? object : null;
      if (dict?.get(PDFName.of("Subtype"))?.toString() === "/Image") images += 1;
    }
  }
  return images;
}

const compact = (value: string) => value.replace(/\s+/g, "");

const form: PdfFormInfo = {
  title: "Principals' Convention 2026 — Registration",
  slug: "principals-convention-2026",
  eventName: "Principals' Convention 2026",
  fields: conventionFields(),
  theme: conventionTheme(),
};

function syntheticRows(count: number) {
  return Array.from({ length: count }).map((_, index) => ({
    refNo: `PC26-${String(index + 1).padStart(4, "0")}`,
    createdAt: new Date(Date.UTC(2026, 0, 1 + (index % 28), 9, index % 60)),
    status: (["new", "reviewed", "confirmed", "rejected"] as const)[index % 4],
    answers: {
      school_name: `School ${index + 1}`,
      person1_name: `Principal ${index + 1}`,
      person1_designation: "Principal",
      person2_name: index % 2 === 0 ? "" : `Coordinator ${index + 1}`,
      person2_designation: index % 2 === 0 ? "" : "Coordinator",
      school_address: `${index + 1} Education Road, Lahore`,
      contact_no: `92300${String(1234567 + index).padStart(7, "0")}`,
    },
  }));
}

describe("PDF generation", () => {
  beforeAll(() => {
    registerPdfFonts();
  });

  it("paginates a 120-row bulk report with repeated headers, page numbers, links and an embedded logo", async () => {
    const columns = defaultBulkColumns(form.fields);
    const submissions = syntheticRows(120);
    const buffer = await renderBulkPdf({ form, submissions, columns, generatedAt: new Date("2026-03-01T10:00:00Z") });
    const pdf = await PDFDocument.load(buffer);
    const expectedPages = 2 + Math.ceil(120 / 18);
    expect(pdf.getPageCount()).toBe(expectedPages);

    const { links, uris } = pageAnnotations(pdf);
    expect(links).toBeGreaterThanOrEqual(120);
    expect(uris).toBeGreaterThanOrEqual(120);
    expect(countImages(pdf)).toBeGreaterThanOrEqual(1);

    const proxy = await getDocumentProxy(new Uint8Array(buffer));
    const { totalPages, text } = await extractText(proxy, { mergePages: false });
    expect(totalPages).toBe(expectedPages);
    const pages = text as string[];

    expect(pages[0]).toContain("Principals");
    expect(pages.join(" ")).toContain("Page 2 of 9");
    for (let index = 0; index < 7; index += 1) {
      const tablePage = pages[2 + index];
      expect(tablePage).toContain("Ref No");
      expect(tablePage).toContain("Contact No");
      expect(tablePage).toContain(`Page ${3 + index} of ${expectedPages}`);
    }
    expect(pages[2]).toContain("PC26-0001");
  });

  it("renders a single filled form with stamp and signature images and the reference number", async () => {
    const submission = syntheticRows(1)[0];
    submission.answers = {
      ...submission.answers,
      school_stamp: PNG,
      signature: PNG,
    } as typeof submission.answers;
    const buffer = await renderResponsePdf(
      form,
      { refNo: submission.refNo, createdAt: submission.createdAt, status: submission.status, answers: submission.answers },
      false,
    );
    const pdf = await PDFDocument.load(buffer);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(1);
    const latin = Buffer.from(buffer).toString("latin1");
    expect((latin.match(/\/Subtype\s*\/Image/g) ?? []).length).toBeGreaterThanOrEqual(3);

    const proxy = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(proxy, { mergePages: true });
    expect(text).toContain("PC26-0001");
    expect(text).toContain("School 1");
    expect(compact(text)).toContain("REGISTRATIONFORM");
    expect(compact(text)).toContain("SCHOOLSTAMP");
  });

  it("renders a submitter receipt with the reference number", async () => {
    const submission = syntheticRows(1)[0];
    const buffer = await renderReceiptPdf(form, {
      refNo: submission.refNo,
      createdAt: submission.createdAt,
      status: submission.status,
      answers: submission.answers,
    });
    const pdf = await PDFDocument.load(buffer);
    expect(pdf.getPageCount()).toBe(1);
    const proxy = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(proxy, { mergePages: true });
    expect(text).toContain("PC26-0001");
    expect(compact(text)).toContain("REFERENCENUMBER");
  });

  it("maps bulk rows to configured columns and keeps phone columns identifiable", () => {
    const columns = defaultBulkColumns(form.fields);
    const rows = buildBulkRows(form.fields, columns, syntheticRows(2));
    expect(rows).toHaveLength(2);
    expect(rows[0].refNo).toBe("PC26-0001");
    expect(columns.some((column) => column.phone)).toBe(true);
    expect(rows[0].values[columns.find((column) => column.phone)!.key]).toMatch(/^923/);
  });
});
