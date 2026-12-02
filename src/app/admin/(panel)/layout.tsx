import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { AdminShell } from "@/components/admin/shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Voice Forms Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let session = null;
  try {
    session = await getAdminSession();
  } catch {
    session = null;
  }
  if (!session) redirect("/admin/login");

  try {
    await ensureSeeded();
  } catch {
    // The seed is best-effort; the admin panel remains usable.
  }

  return <AdminShell>{children}</AdminShell>;
}
