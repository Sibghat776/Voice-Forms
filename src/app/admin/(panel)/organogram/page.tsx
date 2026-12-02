import type { Metadata } from "next";
import { OrganogramPage } from "@/components/admin/organogram-page";

export const metadata: Metadata = { title: "Organogram" };

export default function AdminOrganogramPage() {
  return <OrganogramPage />;
}
