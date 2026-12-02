import crypto from "node:crypto";
import QRCode from "qrcode";
import { renderToBuffer } from "@react-pdf/renderer";
import { SITE } from "@/lib/config";
import { isInputField, type FormField } from "@/lib/form-schema";
import { formatDate } from "@/lib/utils";
import { registerPdfFonts, bundledLogo } from "./fonts";
import {
  AnalyticsDocument,
  BulkReportDocument,
  ReceiptDocument,
  ResponseDocument,
  type BulkColumn,
  type BulkRow,
  type PdfFormInfo,
  type PdfSubmission,
  type AnalyticsPdfData,
} from "./documents";
import type { FormDoc } from "@/models";

export interface PdfSource {
  form: Pick<FormDoc, "title" | "slug" | "fields" | "theme"> & { _id?: unknown };
  eventName: string;
}

export function toPdfForm(form: PdfSource["form"], eventName: string): PdfFormInfo {
  return {
    title: form.title,
    slug: form.slug,
    eventName,
    fields: form.fields ?? [],
    theme: form.theme,
  };
}

export async function qrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: 260,
    errorCorrectionLevel: "M",
    color: { dark: "#0F5C5A", light: "#FFFFFF" },
  });
}

async function imagesFor(slug: string) {
  const qr = await qrDataUrl(`${SITE.canonicalUrl}/f/${slug}`);
  return { logo: bundledLogo(), qr };
}

export async function renderResponsePdf(
  form: PdfFormInfo,
  submission: PdfSubmission,
  receipt = false,
): Promise<Buffer> {
  registerPdfFonts();
  const images = await imagesFor(form.slug);
  return renderToBuffer(<ResponseDocument form={form} submission={submission} images={images} receipt={receipt} />);
}

export async function renderReceiptPdf(form: PdfFormInfo, submission: PdfSubmission): Promise<Buffer> {
  registerPdfFonts();
  const images = await imagesFor(form.slug);
  return renderToBuffer(<ReceiptDocument form={form} submission={submission} images={images} />);
}

export function defaultBulkColumns(fields: FormField[]): BulkColumn[] {
  const inputFields = fields.filter((f) => isInputField(f.type) && !["image", "signature", "file"].includes(f.type));
  const preferred = inputFields.filter((field) => field.type !== "long_text");
  const pool = preferred.length > 0 ? preferred : inputFields;
  const shortlist = pool.slice(0, 6);
  const phoneField = inputFields.find((field) => field.type === "phone");
  if (phoneField && !shortlist.some((field) => field.id === phoneField.id)) {
    shortlist.pop();
    shortlist.push(phoneField);
  }
  const columns: BulkColumn[] = [
    { key: "refNo", label: "Ref No", width: 8 },
    { key: "createdAt", label: "Date", width: 9 },
  ];
  for (const field of shortlist) {
    columns.push({
      key: field.id,
      label: field.label.slice(0, 28),
      width: field.type === "long_text" ? 18 : Math.max(9, Math.floor(56 / shortlist.length)),
      phone: field.type === "phone",
    });
  }
  columns.push({ key: "status", label: "Status", width: 8 });
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  return columns.map((c) => ({ ...c, width: Math.round((c.width / total) * 100) }));
}

export function buildBulkRows(
  fields: FormField[],
  columns: BulkColumn[],
  submissions: { refNo: string; createdAt: Date | string; status: string; answers: Record<string, unknown> }[],
): BulkRow[] {
  return submissions.map((submission) => {
    const values: Record<string, string> = {};
    for (const column of columns) {
      if (column.key === "refNo" || column.key === "createdAt" || column.key === "status") continue;
      const field = fields.find((f) => f.id === column.key);
      if (!field) continue;
      const raw = submission.answers[field.id];
      values[column.key] = Array.isArray(raw) ? raw.join(", ") : raw === undefined || raw === null ? "" : String(raw);
    }
    values.status = submission.status;
    return {
      refNo: submission.refNo,
      createdAt: submission.createdAt,
      values,
      status: submission.status,
    } as BulkRow;
  });
}

export async function renderBulkPdf({
  form,
  submissions,
  columns,
  generatedAt = new Date(),
}: {
  form: PdfFormInfo;
  submissions: { refNo: string; createdAt: Date | string; status: string; answers: Record<string, unknown> }[];
  columns: BulkColumn[];
  generatedAt?: Date;
}): Promise<Buffer> {
  registerPdfFonts();
  const images = await imagesFor(form.slug);
  const rows = buildBulkRows(form.fields, columns, submissions);
  const statusTotals = ["new", "reviewed", "confirmed", "rejected"].map((status) => ({
    status,
    count: submissions.filter((s) => s.status === status).length,
  }));
  return renderToBuffer(
    <BulkReportDocument
      form={form}
      rows={rows}
      columns={columns}
      generatedAt={generatedAt}
      images={images}
      statusTotals={statusTotals}
    />,
  );
}

export async function renderAnalyticsPdf(data: AnalyticsPdfData): Promise<Buffer> {
  registerPdfFonts();
  return renderToBuffer(<AnalyticsDocument data={data} images={{ logo: bundledLogo(), qr: "" }} />);
}

export function pdfFileName(prefix: string, date = new Date()): string {
  const safe = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safe}-${formatDate(date, "yyyy-MM-dd")}.pdf`;
}

export function checksum(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 12);
}
