import type { Metadata } from "next";
import { connectDB } from "@/lib/db";
import { AuditModel } from "@/models";
import { PageHeader, EmptyState } from "@/components/ui/primitives";
import { formatDate, timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Activity" };

const PAGE_SIZE = 40;

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.login_failed": "Wrong password",
  "auth.logout": "Signed out",
  "form.created": "Form created",
  "form.updated": "Form updated",
  "form.deleted": "Form deleted",
  "form.duplicated": "Form duplicated",
  "submission.created": "New response",
  "submission.updated": "Response updated",
  "submission.deleted": "Response deleted",
  "submission.bulk_status": "Responses updated",
  "submission.bulk_delete": "Responses deleted",
  "export.pdf": "PDF report downloaded",
  "export.single_pdf": "Response PDF downloaded",
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? "Admin action";
}

function actionTarget(action: string, target: string): string {
  if (!target || target === "admin") return "";
  if (action.startsWith("submission") || action === "export.single_pdf") return target.split(":").pop() ?? target;
  if (action.startsWith("form")) return "Form";
  return target;
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam ?? "1") || 1);
  await connectDB();

  const [total, rows] = await Promise.all([
    AuditModel.countDocuments({}),
    AuditModel.find({}).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        kicker="Activity"
        title="Recent activity"
        description="A simple record of admin actions. No personal data is written here."
      />

      <div className="surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Timeline</p>
          <p className="text-[11px] text-[var(--muted)]">{total} events</p>
        </div>
        {rows.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No activity yet" description="Sign-ins, form changes, exports and deletions will appear here." />
          </div>
        ) : (
          <ol className="relative">
            {rows.map((entry, index) => (
              <li key={String(entry._id)} className="relative flex gap-3 px-4 py-3.5">
                {index < rows.length - 1 ? <span className="absolute left-[27px] top-10 h-[calc(100%-20px)] w-px bg-[var(--border)]" aria-hidden /> : null}
                <span className="relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]">
                  <span
                    className={`size-2 rounded-full ${
                      entry.action.startsWith("submission")
                        ? "bg-sky-500"
                        : entry.action.startsWith("auth")
                          ? "bg-emerald-500"
                          : entry.action.startsWith("export")
                            ? "bg-gold-500"
                            : "bg-teal-600"
                    }`}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[12.5px] font-semibold">
                      <span className="text-teal-800 dark:text-teal-300">{actionLabel(entry.action)}</span>
                      {actionTarget(entry.action, entry.target) ? (
                        <span className="text-[var(--muted)]"> · {actionTarget(entry.action, entry.target)}</span>
                      ) : null}
                    </p>
                    <time
                      dateTime={new Date(entry.createdAt).toISOString()}
                      title={formatDate(entry.createdAt, "d MMM yyyy, h:mm:ss a")}
                      className="text-[10px] text-[var(--muted)]"
                    >
                      {timeAgo(entry.createdAt)}
                    </time>
                  </div>

                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {totalPages > 1 ? (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-[var(--muted)]">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-1.5">
            <a
              href={`/admin/activity?page=${Math.max(1, page - 1)}`}
              className={`rounded-lg border border-[var(--border)] px-3 py-1.5 font-semibold ${page <= 1 ? "pointer-events-none opacity-40" : "hover:border-teal-500"}`}
            >
              Previous
            </a>
            <a
              href={`/admin/activity?page=${Math.min(totalPages, page + 1)}`}
              className={`rounded-lg border border-[var(--border)] px-3 py-1.5 font-semibold ${page >= totalPages ? "pointer-events-none opacity-40" : "hover:border-teal-500"}`}
            >
              Next
            </a>
          </div>
        </div>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-[var(--muted)]">
        Sessions end after 12 hours. Signing out ends the session right away.
      </p>
    </div>
  );
}
