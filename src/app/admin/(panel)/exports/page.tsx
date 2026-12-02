import type { Metadata } from "next";
import { ExportsView } from "@/components/admin/exports-view";

export const metadata: Metadata = { title: "Exports" };

export default function AdminExportsPage() {
  return <ExportsView />;
}
