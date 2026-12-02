import type { Metadata } from "next";
import { ResponsesManager } from "@/components/admin/responses-manager";

export const metadata: Metadata = { title: "Responses" };
export const dynamic = "force-dynamic";

export default async function ResponsesPage({
  searchParams,
}: {
  searchParams: Promise<{ formId?: string; status?: string; q?: string }>;
}) {
  const { formId, status, q } = await searchParams;
  return <ResponsesManager initialFormId={formId} initialStatus={status} initialQuery={q} />;
}
