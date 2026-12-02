import type { Metadata } from "next";
import { FormsManager } from "@/components/admin/forms-manager";

export const metadata: Metadata = { title: "Forms" };

export default function AdminFormsPage() {
  return <FormsManager />;
}
