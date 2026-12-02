import React from "react";
import { Document, Page, Text, View, Image, Link, StyleSheet } from "@react-pdf/renderer";
import {
  isFieldVisible,
  isInputField,
  type FormField,
  type FormTheme,
} from "@/lib/form-schema";
import { PALETTE, SITE } from "@/lib/config";
import { stringifyAnswer, formatDate, formatDateTime, waLink } from "@/lib/utils";
import { bundledLogo } from "./fonts";

export interface PdfFormInfo {
  title: string;
  slug: string;
  eventName: string;
  fields: FormField[];
  theme: FormTheme;
}

export interface PdfSubmission {
  refNo: string;
  createdAt: Date | string;
  status: string;
  answers: Record<string, unknown>;
}

export interface PdfImages {
  logo: string | null;
  qr: string;
}

const s = StyleSheet.create({
  page: {
    fontFamily: "Inter",
    fontSize: 9,
    color: PALETTE.ink,
    backgroundColor: "#FFFFFF",
    paddingTop: 40,
    paddingBottom: 52,
    paddingHorizontal: 44,
  },
  frameOuter: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    bottom: 16,
    borderWidth: 1.6,
    borderColor: PALETTE.teal,
    borderRadius: 2,
  },
  frameInner: {
    position: "absolute",
    top: 21,
    left: 21,
    right: 21,
    bottom: 21,
    borderWidth: 0.7,
    borderColor: PALETTE.gold,
    borderRadius: 1,
  },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  orgLabel: { fontSize: 6.5, letterSpacing: 1.4, color: PALETTE.teal, fontWeight: 600, marginBottom: 2 },
  orgValue: { fontSize: 8.5, fontWeight: 700, color: PALETTE.teal, maxWidth: 150 },
  wordmark: { fontFamily: "Playfair", fontSize: 13, color: PALETTE.crimson, textAlign: "center" },
  wordmarkSub: { fontSize: 6.2, color: PALETTE.inkSoft, textAlign: "center", marginTop: 1, letterSpacing: 0.6 },
  logo: { width: 58, height: 58, objectFit: "contain" },
  ribbon: {
    backgroundColor: PALETTE.teal,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 4,
    alignItems: "center",
    position: "relative",
  },
  ribbonTitle: { fontFamily: "Playfair", fontSize: 19, color: "#FFFFFF", fontWeight: 700, letterSpacing: 0.6, textAlign: "center" },
  goldRibbon: {
    backgroundColor: PALETTE.goldSoft,
    borderWidth: 0.7,
    borderColor: PALETTE.gold,
    paddingVertical: 4,
    marginTop: 4,
    alignItems: "center",
  },
  goldText: { fontSize: 8, color: PALETTE.goldDeep, letterSpacing: 1.1, fontWeight: 600 },
  description: { fontSize: 7.8, lineHeight: 1.45, textAlign: "center", color: PALETTE.inkSoft, marginTop: 7, paddingHorizontal: 26 },
  ornamentRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: 7 },
  ornamentLine: { height: 0.6, width: 80, backgroundColor: PALETTE.gold },
  ornamentDiamond: { width: 5, height: 5, backgroundColor: PALETTE.gold, transform: "rotate(45deg)", marginHorizontal: 6 },
  pill: {
    alignSelf: "center",
    borderWidth: 1,
    borderColor: PALETTE.teal,
    backgroundColor: PALETTE.teal,
    borderRadius: 20,
    paddingVertical: 3,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  pillText: { color: "#FFFFFF", fontSize: 7.5, letterSpacing: 1.6, fontWeight: 700 },
  fieldRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 5 },
  numberBadge: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: PALETTE.teal,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 5,
    marginTop: 2,
  },
  numberText: { color: "#FFFFFF", fontSize: 6.5, fontWeight: 700 },
  labelChip: {
    width: 132,
    backgroundColor: "#EDF4F2",
    borderRadius: 3,
    paddingVertical: 3.5,
    paddingHorizontal: 6,
    marginRight: 6,
  },
  labelText: { fontSize: 7.4, fontWeight: 600, color: PALETTE.tealDeep },
  valueBox: { flex: 1, borderBottomWidth: 0.6, borderBottomColor: "#C9D6D3", paddingVertical: 3, paddingHorizontal: 3, minHeight: 15 },
  valueText: { fontSize: 8.6, color: PALETTE.ink, lineHeight: 1.35 },
  halfRow: { flexDirection: "row", gap: 8 },
  halfCol: { flex: 1 },
  checkboxRow: { flexDirection: "row", gap: 10, paddingTop: 2 },
  checkbox: { width: 8, height: 8, borderWidth: 0.8, borderColor: PALETTE.teal, marginRight: 3, marginTop: 1 },
  checkboxFill: { width: 8, height: 8, backgroundColor: PALETTE.teal, marginRight: 3, alignItems: "center", justifyContent: "center" },
  checkboxLabel: { fontSize: 7.6, color: PALETTE.ink },
  imagesRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  imageBox: { flex: 1, borderWidth: 0.8, borderColor: "#C9D6D3", borderRadius: 3, padding: 4, alignItems: "center", backgroundColor: "#FCFDFC" },
  imageLabel: { fontSize: 6.4, letterSpacing: 0.8, color: PALETTE.inkSoft, marginTop: 3, textTransform: "uppercase" },
  image: { width: 170, height: 54, objectFit: "contain" },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 9 },
  metaText: { fontSize: 7, color: PALETTE.inkSoft },
  metaStrong: { fontSize: 8.2, fontWeight: 700, color: PALETTE.teal },
  qr: { width: 46, height: 46 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 44,
    right: 44,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 6.2,
    color: "#8A9995",
  },
  // Bulk report
  coverPage: { fontFamily: "Inter", backgroundColor: PALETTE.ivory, padding: 0 },
  coverInner: { paddingHorizontal: 48, paddingVertical: 56, flex: 1 },
  coverLogo: { width: 84, height: 84, objectFit: "contain", marginBottom: 10 },
  coverKicker: { fontSize: 8, letterSpacing: 3, color: PALETTE.teal, fontWeight: 600, marginBottom: 8 },
  coverTitle: { fontFamily: "Playfair", fontSize: 34, color: PALETTE.tealDeep, fontWeight: 700, lineHeight: 1.1 },
  coverRule: { height: 3, width: 64, backgroundColor: PALETTE.gold, marginVertical: 16 },
  coverSubtitle: { fontSize: 11, color: PALETTE.inkSoft, lineHeight: 1.5, maxWidth: 380 },
  coverMeta: { marginTop: 30, borderTopWidth: 0.8, borderTopColor: "#D8D2C2", paddingTop: 12 },
  coverMetaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
  coverMetaLabel: { fontSize: 8, color: PALETTE.inkSoft },
  coverMetaValue: { fontSize: 9, color: PALETTE.ink, fontWeight: 600 },
  totalsRow: { flexDirection: "row", gap: 10, marginTop: 26 },
  totalCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 6, padding: 10, borderWidth: 0.7, borderColor: "#E4DFD2" },
  totalValue: { fontFamily: "Playfair", fontSize: 24, color: PALETTE.teal, fontWeight: 700 },
  totalLabel: { fontSize: 7, color: PALETTE.inkSoft, letterSpacing: 0.8, marginTop: 2, textTransform: "uppercase" },
  sectionTitle: { fontFamily: "Playfair", fontSize: 17, color: PALETTE.tealDeep, fontWeight: 700, marginBottom: 4 },
  summaryPage: { paddingTop: 40, paddingHorizontal: 44, paddingBottom: 40 },
  barRow: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
  barLabel: { width: 70, fontSize: 8, color: PALETTE.inkSoft },
  barTrack: { flex: 1, height: 12, backgroundColor: "#F0EEE6", borderRadius: 2, marginRight: 8 },
  barFill: { height: 12, backgroundColor: PALETTE.teal, borderRadius: 2 },
  barValue: { width: 30, fontSize: 8, textAlign: "right", fontWeight: 600 },
  tablePage: { fontFamily: "Inter", fontSize: 6.8, paddingTop: 34, paddingBottom: 40, paddingHorizontal: 28 },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: PALETTE.teal,
    paddingVertical: 5,
    paddingHorizontal: 3,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  tableHeaderCell: { color: "#FFFFFF", fontSize: 6.3, fontWeight: 700, paddingHorizontal: 3 },
  tableRow: { flexDirection: "row", paddingVertical: 4.5, paddingHorizontal: 3, borderBottomWidth: 0.4, borderBottomColor: "#DDE3E1" },
  tableRowAlt: { backgroundColor: "#F7F9F8" },
  tableCell: { fontSize: 6.5, paddingHorizontal: 3, color: PALETTE.ink },
  tableTitle: { fontFamily: "Playfair", fontSize: 14, color: PALETTE.tealDeep, fontWeight: 700, marginBottom: 3 },
  tableSub: { fontSize: 7, color: PALETTE.inkSoft, marginBottom: 8 },
  link: { color: PALETTE.navy, textDecoration: "underline" },
  pageFoot: { position: "absolute", bottom: 18, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 6, color: "#8A9995" },
  receiptHeader: { alignItems: "center", marginBottom: 14 },
  receiptLogo: { width: 54, height: 54, objectFit: "contain", marginBottom: 4 },
  receiptTitle: { fontFamily: "Playfair", fontSize: 18, color: PALETTE.tealDeep, fontWeight: 700 },
  receiptSub: { fontSize: 7.5, letterSpacing: 1.6, color: PALETTE.goldDeep, marginTop: 2 },
  receiptBox: { borderWidth: 0.8, borderColor: "#DCE4E1", borderRadius: 5, padding: 10, marginBottom: 8, backgroundColor: "#FBFCFB" },
  receiptRow: { flexDirection: "row", marginBottom: 4 },
  receiptLabel: { width: 120, fontSize: 7.4, color: PALETTE.inkSoft, fontWeight: 600 },
  receiptValue: { flex: 1, fontSize: 8.4, color: PALETTE.ink },
  receiptRef: { fontFamily: "Playfair", fontSize: 20, color: PALETTE.teal, fontWeight: 700, textAlign: "center", letterSpacing: 1 },
  receiptRefLabel: { fontSize: 6.5, letterSpacing: 1.4, color: PALETTE.inkSoft, textAlign: "center", marginBottom: 2 },
  receiptNote: { fontSize: 7, color: PALETTE.inkSoft, lineHeight: 1.4, textAlign: "center", marginTop: 8 },
});

function logoSource(theme: FormTheme, images: PdfImages) {
  return theme.logos.vpsa || images.logo || bundledLogo();
}

function FieldValue({ field, value }: { field: FormField; value: unknown }) {
  if (field.type === "designation" || field.type === "radio") {
    const options = field.options ?? [];
    const selected = String(value ?? "");
    return (
      <View style={s.checkboxRow}>
        {options.map((option) => (
          <View key={option.value} style={{ flexDirection: "row", alignItems: "center" }}>
            {selected === option.value ? (
              <View style={s.checkboxFill}>
                <Text style={{ color: "#FFFFFF", fontSize: 5.4, lineHeight: 1 }}>X</Text>
              </View>
            ) : (
              <View style={s.checkbox} />
            )}
            <Text style={s.checkboxLabel}>{option.label}</Text>
          </View>
        ))}
      </View>
    );
  }
  const text = stringifyAnswer(field, value);
  return <Text style={s.valueText}>{text || " "}</Text>;
}

function AnswerRows({
  fields,
  answers,
  startIndex,
}: {
  fields: FormField[];
  answers: Record<string, unknown>;
  startIndex: number;
}) {
  const visible = fields.filter((f) => isInputField(f.type) && isFieldVisible(f, answers));
  const groups: FormField[][] = [];
  let index = 0;
  while (index < visible.length) {
    const field = visible[index];
    const next = visible[index + 1];
    if (field.width !== "full" && next && next.width !== "full") {
      groups.push([field, next]);
      index += 2;
    } else {
      groups.push([field]);
      index += 1;
    }
  }

  let counter = startIndex;
  return (
    <>
      {groups.map((group, groupIndex) => {
        const numbers = group.map(() => {
          counter += 1;
          return counter;
        });
        if (group.length === 2) {
          return (
            <View key={`${group[0].id}-${groupIndex}`} style={[s.fieldRow, s.halfRow]}>
              {group.map((field, i) => (
                <View key={field.id} style={{ flex: 1, flexDirection: "row", alignItems: "flex-start" }}>
                  <View style={s.numberBadge}>
                    <Text style={s.numberText}>{numbers[i]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.labelText}>
                      {field.label}
                      {field.required ? " *" : ""}
                    </Text>
                    <View style={[s.valueBox, { marginTop: 2 }]}>
                      <FieldValue field={field} value={answers[field.id]} />
                    </View>
                  </View>
                </View>
              ))}
            </View>
          );
        }
        const field = group[0];
        return (
          <View key={field.id} style={s.fieldRow}>
            <View style={s.numberBadge}>
              <Text style={s.numberText}>{numbers[0]}</Text>
            </View>
            <View style={s.labelChip}>
              <Text style={s.labelText}>
                {field.label}
                {field.required ? " *" : ""}
              </Text>
            </View>
            <View style={s.valueBox}>
              <FieldValue field={field} value={answers[field.id]} />
            </View>
          </View>
        );
      })}
    </>
  );
}

function Header({ form, images }: { form: PdfFormInfo; images: PdfImages }) {
  const theme = form.theme;
  const organizer = theme.organizerLines?.[0];
  const partner = theme.organizerLines?.[1];
  const logo = logoSource(theme, images);
  return (
    <>
      <View style={s.topRow}>
        <View style={{ width: 150 }}>
          <Text style={s.orgLabel}>{organizer?.label ?? "ORGANIZED BY"}</Text>
          <Text style={s.orgValue}>{organizer?.value ?? SITE.organisation.toUpperCase()}</Text>
        </View>
        <View style={{ alignItems: "center" }}>
          {logo ? <Image src={logo} style={s.logo} /> : null}
        </View>
        <View style={{ width: 150, alignItems: "flex-end" }}>
          <Text style={[s.orgLabel, { textAlign: "right" }]}>{partner?.label ?? "IN COLLABORATION WITH"}</Text>
          {theme.logos.partner ? (
            <Image src={theme.logos.partner} style={{ width: 90, height: 30, objectFit: "contain" }} />
          ) : (
            <View>
              <Text style={s.wordmark}>{theme.partnerWordmark?.split(" ")[0] || "Spectrum"}</Text>
              <Text style={s.wordmarkSub}>Enlightening Generations</Text>
            </View>
          )}
        </View>
      </View>

      <View style={s.ribbon}>
        <Text style={s.ribbonTitle}>{theme.title || form.title}</Text>
      </View>
      <View style={s.goldRibbon}>
        <Text style={s.goldText}>{theme.subtitle}</Text>
      </View>
      {theme.description ? <Text style={s.description}>{theme.description}</Text> : null}
      <View style={s.ornamentRow}>
        <View style={s.ornamentLine} />
        <View style={s.ornamentDiamond} />
        <View style={s.ornamentLine} />
      </View>
      <View style={s.pill}>
        <Text style={s.pillText}>{theme.sectionPill || "REGISTRATION FORM"}</Text>
      </View>
    </>
  );
}

function PageFooter({ left, right }: { left: string; right?: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{left}</Text>
      <Text>{right ?? SITE.name}</Text>
    </View>
  );
}

/* --------------------------------------------------------- single response */
export function ResponseDocument({
  form,
  submission,
  images,
  receipt = false,
}: {
  form: PdfFormInfo;
  submission: PdfSubmission;
  images: PdfImages;
  receipt?: boolean;
}) {
  const imageFields = form.fields.filter(
    (f) => ["image", "signature", "file"].includes(f.type) && isFieldVisible(f, submission.answers) && submission.answers[f.id],
  );

  return (
    <Document
      title={`${form.title} — ${submission.refNo}`}
      author={SITE.author}
      subject={receipt ? "Registration receipt" : "Filled registration form"}
      creator={SITE.name}
      producer={SITE.name}
      keywords={`${form.eventName}, ${submission.refNo}, registration`}
    >
      <Page size="A4" style={s.page} wrap>
        <View style={s.frameOuter} fixed />
        <View style={s.frameInner} fixed />
        <Header form={form} images={images} />
        <AnswerRows fields={form.fields} answers={submission.answers} startIndex={0} />

        {imageFields.length > 0 ? (
          <View style={s.imagesRow}>
            {imageFields.map((field) => (
              <View key={field.id} style={s.imageBox}>
                <Image src={String(submission.answers[field.id])} style={s.image} />
                <Text style={s.imageLabel}>{field.label}</Text>
              </View>
            ))}
            {imageFields.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ) : null}

        <View style={s.metaRow} wrap={false}>
          <View>
            <Text style={s.metaText}>REFERENCE NUMBER</Text>
            <Text style={s.metaStrong}>{submission.refNo}</Text>
            <Text style={[s.metaText, { marginTop: 3 }]}>
              Submitted {formatDateTime(submission.createdAt)} · Status {submission.status.toUpperCase()}
            </Text>
            <Text style={[s.metaText, { marginTop: 2 }]}>
              {form.eventName} · {form.title}
            </Text>
            {receipt ? (
              <Text style={[s.metaText, { marginTop: 2 }]}>
                Keep this receipt. Verify at {SITE.canonicalUrl.replace("https://", "")}/f/{form.slug}
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: "center" }}>
            <Image src={images.qr} style={s.qr} />
            <Text style={[s.metaText, { fontSize: 5.6, marginTop: 2 }]}>Scan to open</Text>
          </View>
        </View>

        <PageFooter
          left={`${form.theme.footerNote || SITE.organisation} · ${form.title}`}
          right={receipt ? "Registration receipt" : `Reference ${submission.refNo}`}
        />
      </Page>
    </Document>
  );
}

/* ------------------------------------------------------------------- bulk */
export interface BulkColumn {
  key: string;
  label: string;
  width: number;
  phone?: boolean;
}

export interface BulkRow {
  refNo: string;
  createdAt: Date | string;
  values: Record<string, string>;
  phone?: string;
  status: string;
}

export function BulkReportDocument({
  form,
  rows,
  columns,
  generatedAt,
  images,
  statusTotals,
}: {
  form: PdfFormInfo;
  rows: BulkRow[];
  columns: BulkColumn[];
  generatedAt: Date;
  images: PdfImages;
  statusTotals: { status: string; count: number }[];
}) {
  const perPage = 18;
  const tablePages = Math.max(1, Math.ceil(rows.length / perPage));
  const totalPages = 2 + tablePages;
  const logo = logoSource(form.theme, images);
  const maxTotal = Math.max(1, ...statusTotals.map((t) => t.count));

  return (
    <Document
      title={`${form.eventName} — Response report`}
      author={SITE.author}
      subject={`Bulk report for ${form.title}`}
      creator={SITE.name}
      producer={SITE.name}
      keywords={`${form.eventName}, report, ${rows.length} responses`}
    >
      <Page size="A4" style={s.coverPage}>
        <View style={s.frameOuter} fixed />
        <View style={s.frameInner} fixed />
        <View style={s.coverInner}>
          {logo ? <Image src={logo} style={s.coverLogo} /> : null}
          <Text style={s.coverKicker}>{form.theme.bannerText || SITE.organisation.toUpperCase()}</Text>
          <Text style={s.coverTitle}>{form.theme.title || form.title}</Text>
          <View style={s.coverRule} />
          <Text style={s.coverSubtitle}>
            {form.eventName} · complete response report for “{form.title}”. Generated {formatDate(generatedAt)} at{" "}
            {formatDate(generatedAt, "h:mm a")}.
          </Text>
          <View style={s.totalsRow}>
            <View style={s.totalCard}>
              <Text style={s.totalValue}>{rows.length}</Text>
              <Text style={s.totalLabel}>Responses</Text>
            </View>
            <View style={s.totalCard}>
              <Text style={s.totalValue}>{statusTotals.find((t) => t.status === "confirmed")?.count ?? 0}</Text>
              <Text style={s.totalLabel}>Confirmed</Text>
            </View>
            <View style={s.totalCard}>
              <Text style={s.totalValue}>{statusTotals.find((t) => t.status === "new")?.count ?? 0}</Text>
              <Text style={s.totalLabel}>Awaiting review</Text>
            </View>
          </View>
          <View style={s.coverMeta}>
            <View style={s.coverMetaRow}>
              <Text style={s.coverMetaLabel}>Organisation</Text>
              <Text style={s.coverMetaValue}>{SITE.organisation}</Text>
            </View>
            <View style={s.coverMetaRow}>
              <Text style={s.coverMetaLabel}>Form</Text>
              <Text style={s.coverMetaValue}>{form.title}</Text>
            </View>
            <View style={s.coverMetaRow}>
              <Text style={s.coverMetaLabel}>Generated</Text>
              <Text style={s.coverMetaValue}>{formatDate(generatedAt, "d MMMM yyyy, h:mm a")}</Text>
            </View>
            <View style={s.coverMetaRow}>
              <Text style={s.coverMetaLabel}>Canonical link</Text>
              <Text style={s.coverMetaValue}>
                {SITE.canonicalUrl}/f/{form.slug}
              </Text>
            </View>
          </View>
        </View>
        <View style={s.footer} fixed>
          <Text>{SITE.organisation}</Text>
          <Text>
            Page 1 of {totalPages}
          </Text>
        </View>
      </Page>

      <Page size="A4" style={[s.page, s.summaryPage]}>
        <View style={s.frameOuter} fixed />
        <View style={s.frameInner} fixed />
        <Text style={s.sectionTitle}>Summary</Text>
        <Text style={{ fontSize: 8, color: PALETTE.inkSoft, marginBottom: 14 }}>
          {rows.length} responses recorded for {form.title}.
        </Text>
        {statusTotals.map((entry) => (
          <View key={entry.status} style={s.barRow}>
            <Text style={s.barLabel}>{entry.status.charAt(0).toUpperCase() + entry.status.slice(1)}</Text>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${Math.round((entry.count / maxTotal) * 100)}%` }]} />
            </View>
            <Text style={s.barValue}>{entry.count}</Text>
          </View>
        ))}
        <View style={{ marginTop: 18 }}>
          <Text style={[s.sectionTitle, { fontSize: 12 }]}>Report notes</Text>
          <Text style={{ fontSize: 7.6, color: PALETTE.inkSoft, lineHeight: 1.5 }}>
            Contact numbers are clickable and open a WhatsApp chat. Every row corresponds to one submitted response, in
            submission order. Reference numbers are allocated per form and never reused.
          </Text>
        </View>
        <View style={s.footer} fixed>
          <Text>{SITE.organisation}</Text>
          <Text>Page 2 of {totalPages}</Text>
        </View>
      </Page>

      {Array.from({ length: tablePages }).map((_, pageIndex) => {
        const slice = rows.slice(pageIndex * perPage, pageIndex * perPage + perPage);
        return (
          <Page key={pageIndex} size="A4" orientation="landscape" style={s.tablePage}>
            <Text style={s.tableTitle}>{form.theme.title || form.title}</Text>
            <Text style={s.tableSub}>
              {form.eventName} · {rows.length} responses · Generated {formatDate(generatedAt)}
            </Text>
            <View style={s.tableHeaderRow} fixed>
              {columns.map((column) => (
                <Text key={column.key} style={[s.tableHeaderCell, { width: `${column.width}%` }]}>
                  {column.label}
                </Text>
              ))}
            </View>
            {slice.map((row, rowIndex) => (
              <View key={row.refNo} style={[s.tableRow, rowIndex % 2 === 1 ? s.tableRowAlt : {}]} wrap={false}>
                {columns.map((column) => {
                  const value = column.key === "refNo" ? row.refNo : column.key === "createdAt" ? formatDate(row.createdAt) : row.values[column.key] ?? "";
                  if (column.phone && value) {
                    const href = waLink(value);
                    return (
                      <View key={column.key} style={{ width: `${column.width}%` }}>
                        {href ? (
                          <Link src={href} style={[s.tableCell, s.link]}>
                            {value}
                          </Link>
                        ) : (
                          <Text style={s.tableCell}>{value}</Text>
                        )}
                      </View>
                    );
                  }
                  return (
                    <Text key={column.key} style={[s.tableCell, { width: `${column.width}%` }]}>
                      {value}
                    </Text>
                  );
                })}
              </View>
            ))}
            <View style={s.pageFoot} fixed>
              <Text>{SITE.organisation}</Text>
              <Text>
                Page {3 + pageIndex} of {totalPages}
              </Text>
            </View>
          </Page>
        );
      })}
    </Document>
  );
}

/* -------------------------------------------------------------- analytics */
export interface AnalyticsPdfData {
  formTitle: string;
  eventName: string;
  total: number;
  byStatus: { status: string; count: number }[];
  byDay: { date: string; count: number }[];
  peakHours: { hour: number; count: number }[];
  devices: { name: string; count: number }[];
  fields: { label: string; type: string; answered: number; completion: number; values: { value: string; count: number }[] }[];
  funnel: { views: number; starts: number; submits: number };
  generatedAt: Date;
}

export function AnalyticsDocument({ data, images }: { data: AnalyticsPdfData; images: PdfImages }) {
  const maxDay = Math.max(1, ...data.byDay.map((entry) => entry.count));
  const maxHour = Math.max(1, ...data.peakHours.map((entry) => entry.count));
  const maxStatus = Math.max(1, ...data.byStatus.map((entry) => entry.count));
  return (
    <Document
      title={`${data.formTitle} — Analytics summary`}
      author={SITE.author}
      subject="Analytics summary"
      creator={SITE.name}
      producer={SITE.name}
    >
      <Page size="A4" style={[s.page, { paddingHorizontal: 36, paddingTop: 32 }]}>
        <View style={[s.topRow, { marginBottom: 6 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {images.logo ? <Image src={images.logo} style={{ width: 38, height: 38, objectFit: "contain" }} /> : null}
            <View>
              <Text style={{ fontSize: 6.5, letterSpacing: 1.4, color: PALETTE.teal, fontWeight: 600 }}>VOICE OF PRIVATE SCHOOLS ASSOCIATION</Text>
              <Text style={{ fontFamily: "Playfair", fontSize: 12, color: PALETTE.ink, fontWeight: 700 }}>Analytics summary</Text>
            </View>
          </View>
          <Text style={{ fontSize: 7, color: PALETTE.inkSoft }}>{formatDate(data.generatedAt, "d MMM yyyy, h:mm a")}</Text>
        </View>
        <View style={{ height: 1, backgroundColor: PALETTE.gold, marginBottom: 12 }} />
        <Text style={{ fontFamily: "Playfair", fontSize: 21, color: PALETTE.tealDeep, fontWeight: 700 }}>{data.formTitle}</Text>
        <Text style={{ fontSize: 8, color: PALETTE.inkSoft, marginTop: 2 }}>{data.eventName}</Text>

        <View style={s.totalsRow}>
          {[
            { label: "Responses", value: data.total },
            { label: "Views", value: data.funnel.views },
            { label: "Starts", value: data.funnel.starts },
            {
              label: "Completion",
              value: `${data.funnel.views > 0 ? Math.round((data.funnel.submits / data.funnel.views) * 100) : 0}%`,
            },
          ].map((item) => (
            <View key={item.label} style={s.totalCard}>
              <Text style={[s.totalValue, { fontSize: 20 }]}>{item.value}</Text>
              <Text style={s.totalLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <Text style={[s.sectionTitle, { fontSize: 13, marginTop: 14 }]}>Status</Text>
        {data.byStatus.map((entry) => (
          <View key={entry.status} style={s.barRow}>
            <Text style={s.barLabel}>{entry.status}</Text>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${Math.max(1, Math.round((entry.count / maxStatus) * 100))}%` }]} />
            </View>
            <Text style={s.barValue}>{entry.count}</Text>
          </View>
        ))}

        <Text style={[s.sectionTitle, { fontSize: 13, marginTop: 12 }]}>Daily submissions (90 days)</Text>
        <View style={{ flexDirection: "row", alignItems: "flex-end", height: 46, gap: 1.2, marginTop: 4 }}>
          {data.byDay.map((entry) => (
            <View
              key={entry.date}
              style={{
                flex: 1,
                height: Math.max(2, Math.round((entry.count / maxDay) * 44)),
                backgroundColor: entry.count > 0 ? PALETTE.teal : "#E8ECE9",
                borderRadius: 1,
              }}
            />
          ))}
        </View>

        <Text style={[s.sectionTitle, { fontSize: 13, marginTop: 14 }]}>Peak submission hours</Text>
        <View style={{ flexDirection: "row", alignItems: "flex-end", height: 44, gap: 2 }}>
          {data.peakHours.map((entry) => (
            <View key={entry.hour} style={{ flex: 1, alignItems: "center" }}>
              <View style={{ width: "100%", height: Math.max(2, Math.round((entry.count / maxHour) * 36)), backgroundColor: PALETTE.gold, borderRadius: 1 }} />
              <Text style={{ fontSize: 4.6, color: PALETTE.inkSoft, marginTop: 2 }}>{entry.hour}</Text>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: "row", gap: 16, marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={[s.sectionTitle, { fontSize: 13 }]}>Devices</Text>
            {data.devices.length === 0 ? <Text style={{ fontSize: 7, color: PALETTE.inkSoft }}>No device data yet.</Text> : null}
            {data.devices.map((entry) => (
              <View key={entry.name} style={s.barRow}>
                <Text style={[s.barLabel, { width: 50 }]}>{entry.name}</Text>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { width: `${Math.max(1, Math.round((entry.count / Math.max(1, data.total)) * 100))}%`, backgroundColor: PALETTE.sky }]} />
                </View>
                <Text style={s.barValue}>{entry.count}</Text>
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.sectionTitle, { fontSize: 13 }]}>Completion by field</Text>
            {data.fields.filter((field) => field.type !== "select" && field.type !== "radio").slice(0, 8).map((field) => (
              <View key={field.label} style={s.barRow}>
                <Text style={[s.barLabel, { width: 70, fontSize: 6.5 }]}>{field.label}</Text>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { width: `${field.completion}%`, backgroundColor: PALETTE.coral }]} />
                </View>
                <Text style={s.barValue}>{field.completion}%</Text>
              </View>
            ))}
          </View>
        </View>

        {data.fields.filter((field) => field.values.length > 0).length > 0 ? (
          <View style={{ marginTop: 12 }}>
            <Text style={[s.sectionTitle, { fontSize: 13 }]}>Choice breakdowns</Text>
            {data.fields
              .filter((field) => field.values.length > 0)
              .slice(0, 4)
              .map((field) => (
                <View key={field.label} style={{ marginBottom: 6 }}>
                  <Text style={{ fontSize: 7, fontWeight: 700, color: PALETTE.tealDeep }}>{field.label}</Text>
                  {field.values.slice(0, 4).map((value) => (
                    <Text key={value.value} style={{ fontSize: 6.8, color: PALETTE.inkSoft }}>
                      {value.value} — {value.count}
                    </Text>
                  ))}
                </View>
              ))}
          </View>
        ) : null}

        <PageFooter left={`${SITE.organisation} · Analytics`} right={data.formTitle} />
      </Page>
    </Document>
  );
}

/* ---------------------------------------------------------------- receipt */
export function ReceiptDocument({
  form,
  submission,
  images,
}: {
  form: PdfFormInfo;
  submission: PdfSubmission;
  images: PdfImages;
}) {
  const logo = logoSource(form.theme, images);
  const rows = form.fields
    .filter((f) => isInputField(f.type) && f.type !== "image" && f.type !== "signature" && f.type !== "file" && isFieldVisible(f, submission.answers))
    .map((f) => ({
      label: f.label,
      value: stringifyAnswer(f, submission.answers[f.id]),
    }));

  return (
    <Document
      title={`${form.title} — Receipt ${submission.refNo}`}
      author={SITE.author}
      subject="Registration receipt"
      creator={SITE.name}
      producer={SITE.name}
    >
      <Page size="A4" style={s.page}>
        <View style={s.frameOuter} fixed />
        <View style={s.frameInner} fixed />
        <View style={s.receiptHeader}>
          {logo ? <Image src={logo} style={s.receiptLogo} /> : null}
          <Text style={s.receiptTitle}>{form.theme.title || form.title}</Text>
          <Text style={s.receiptSub}>{form.theme.subtitle || "Registration receipt"}</Text>
        </View>
        <View style={s.receiptBox}>
          <Text style={s.receiptRefLabel}>REFERENCE NUMBER</Text>
          <Text style={s.receiptRef}>{submission.refNo}</Text>
          <Text style={[s.receiptNote, { marginTop: 4 }]}>
            {formatDateTime(submission.createdAt)} · {form.eventName}
          </Text>
        </View>
        <View style={s.receiptBox}>
          {rows.map((row) => (
            <View key={row.label} style={s.receiptRow}>
              <Text style={s.receiptLabel}>{row.label}</Text>
              <Text style={s.receiptValue}>{row.value || "—"}</Text>
            </View>
          ))}
        </View>
        <View style={{ alignItems: "center", marginTop: 10 }}>
          <Image src={images.qr} style={{ width: 72, height: 72 }} />
          <Text style={[s.metaText, { marginTop: 4 }]}>Scan to open the public form</Text>
        </View>
        <Text style={s.receiptNote}>
          This receipt confirms that {form.eventName} received the response above. Please quote the reference number in
          all correspondence. {SITE.organisation}.
        </Text>
        <PageFooter left={SITE.organisation} right={`Receipt ${submission.refNo}`} />
      </Page>
    </Document>
  );
}
