import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel } from "@/models";
import { SITE } from "@/lib/config";
import { Reveal, TiltCard } from "@/components/ui/motion";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface PublicCard {
  formId: string;
  formTitle: string;
  slug: string;
  subtitle: string;
  eventName: string;
  eventDate: string;
}

async function getOpenForms(): Promise<PublicCard[]> {
  try {
    await connectDB();
    const forms = await FormModel.find({ status: "published" })
      .sort({ createdAt: -1 })
      .limit(24)
      .select("title slug theme settings eventId")
      .lean();
    if (forms.length === 0) return [];
    const events = await EventModel.find({ _id: { $in: forms.map((form) => form.eventId) } }).lean();
    const eventMap = new Map(events.map((event) => [String(event._id), event]));
    const now = Date.now();
    return forms
      .filter((form) => {
        const open = form.settings?.openAt ? new Date(form.settings.openAt).getTime() <= now : true;
        const close = form.settings?.closeAt ? new Date(form.settings.closeAt).getTime() > now : true;
        return open && close;
      })
      .map((form) => {
        const event = eventMap.get(String(form.eventId));
        return {
          formId: String(form._id),
          formTitle: form.theme?.title || form.title,
          slug: form.slug,
          subtitle: form.theme?.subtitle || "Open form",
          eventName: event?.name ?? SITE.organisation,
          eventDate: event?.startDate ? formatDate(event.startDate, "d MMMM yyyy") : "2026",
        };
      });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const forms = await getOpenForms();

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
      <div className="mesh-bg pointer-events-none absolute inset-x-0 top-0 h-[640px]" aria-hidden />

      <header className="relative mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-5 sm:px-6">
        <Image src="/logo.png" alt="" width={44} height={44} priority className="size-10 rounded-md object-contain sm:size-11" />
        <div>
          <p className="font-serif text-lg leading-none text-teal-950 dark:text-teal-50">Voice Forms</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
            {SITE.organisation}
          </p>
        </div>
      </header>

      <main id="main" className="relative mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-14">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700 dark:text-gold-300">Official forms</p>
          <h1 className="mt-2 max-w-2xl text-balance font-serif text-[34px] leading-[1.08] text-teal-950 dark:text-teal-50 sm:text-5xl">
            Choose a form.
          </h1>
          <p className="mt-3 max-w-xl text-balance text-[15px] leading-relaxed text-[var(--muted)]">
            Pick one below. It takes a few minutes, and you will receive a reference number.
          </p>
        </div>

        {forms.length === 0 ? (
          <Reveal delay={0.08} className="mt-10">
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-16 text-center">
              <h2 className="font-serif text-2xl text-[var(--foreground)]">No forms are open right now</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
                Please check back soon. New forms appear here when the association opens them.
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="mt-9 grid gap-5 sm:grid-cols-2">
            {forms.map((card, index) => (
              <Reveal key={card.formId} delay={index * 0.07}>
                <TiltCard intensity={5} className="h-full">
                  <Link
                    href={`/f/${card.slug}`}
                    className="form-button group relative flex h-full min-h-[220px] flex-col overflow-hidden rounded-[26px] border border-gold-400/50 bg-[linear-gradient(150deg,var(--surface),color-mix(in_srgb,var(--surface)_82%,#D9A441_18%))] p-6 shadow-[var(--shadow-soft)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-gold-400 hover:shadow-[var(--shadow-lifted)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] sm:p-7"
                  >
                    <span className="shine pointer-events-none absolute inset-0" aria-hidden />
                    <span className="relative flex items-center justify-between gap-2">
                      <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                        Open now
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">{card.eventDate}</span>
                    </span>
                    <span className="relative mt-5 block font-serif text-[26px] leading-tight text-teal-950 dark:text-teal-50 sm:text-[30px]">
                      {card.formTitle}
                    </span>
                    <span className="relative mt-1.5 block text-sm font-medium text-gold-700 dark:text-gold-300">{card.subtitle}</span>
                    <span className="relative mt-auto flex items-center justify-between gap-3 pt-7">
                      <span className="text-[13px] font-semibold text-[var(--muted)]">{card.eventName}</span>
                      <span className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_24px_-14px_rgba(15,92,90,0.9)] transition-transform duration-200 group-hover:translate-x-0.5 dark:bg-teal-400 dark:text-teal-950">
                        Start
                        <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </Link>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        )}
      </main>

      <footer className="relative border-t border-[var(--border)]">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-[11px] text-[var(--muted)] sm:flex-row sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} {SITE.organisation} · Voice Forms
          </p>
          <Link href="/admin/login" className="rounded px-1 py-0.5 text-[10px] uppercase tracking-wide opacity-60 transition hover:opacity-100">
            Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}
