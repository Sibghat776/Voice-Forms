import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, CalendarDays, FileText, Sparkles } from "lucide-react";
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
  description: string;
}

async function getOpenForms(): Promise<PublicCard[]> {
  try {
    await connectDB();
    const forms = await FormModel.find({ status: "published" })
      .sort({ createdAt: -1 })
      .limit(24)
      .select("title slug theme eventId")
      .lean();
    if (forms.length === 0) return [];
    const events = await EventModel.find({ _id: { $in: forms.map((f) => f.eventId) } }).lean();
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
          subtitle: form.theme?.subtitle || "",
          eventName: event?.name ?? SITE.organisation,
          eventDate: event?.startDate ? formatDate(event.startDate, "d MMMM yyyy") : "2026",
          description: form.theme?.description ?? "",
        };
      });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const forms = await getOpenForms();

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div className="mesh-bg pointer-events-none absolute inset-x-0 top-0 h-[720px]" aria-hidden />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Voice Forms home">
          <Image src="/logo.png" alt="" width={44} height={44} className="size-10 rounded-md object-contain sm:size-11" priority />
          <div>
            <p className="font-serif text-lg leading-none text-teal-950 dark:text-teal-50">Voice Forms</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
              Voice of Private Schools Association
            </p>
          </div>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-2">
          <a href="#forms" className="rounded-lg px-3 py-2 text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--foreground)] dark:hover:bg-white/10">
            Open forms
          </a>
          <a
            href="#about"
            className="hidden rounded-lg px-3 py-2 text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--foreground)] dark:hover:bg-white/10 sm:block"
          >
            About
          </a>
        </nav>
      </header>

      <main id="main" className="relative">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-24 lg:pt-14">
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold-300 bg-gold-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-800 dark:border-gold-400/20 dark:bg-gold-400/10 dark:text-gold-200">
              <Sparkles className="size-3" /> Official registration platform
            </p>
            <h1 className="mt-5 max-w-xl text-balance font-serif text-[34px] leading-[1.08] text-teal-950 dark:text-teal-50 sm:text-5xl lg:text-[56px]">
              Every school form, given the dignity it deserves.
            </h1>
            <p className="mt-5 max-w-lg text-balance text-[15px] leading-relaxed text-[var(--muted)] sm:text-base">
              Voice Forms is the digital home of the Voice of Private Schools Association — a considered, paper-faithful
              way to register schools, honour principals and keep every response in one place.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#forms"
                className="group inline-flex h-12 items-center gap-2 rounded-xl bg-teal-700 px-6 text-[15px] font-semibold text-white shadow-[0_18px_40px_-20px_rgba(15,92,90,0.9)] transition hover:bg-teal-800 active:scale-[0.99] dark:bg-teal-400 dark:text-teal-950"
              >
                View open registrations
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <a
                href="#about"
                className="inline-flex h-12 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-5 text-[15px] font-semibold transition hover:border-teal-500"
              >
                About the association
              </a>
            </div>
            <dl className="mt-9 flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Open forms</dt>
                <dd className="mt-1 font-serif text-2xl text-teal-800 dark:text-teal-300">{String(forms.length).padStart(2, "0")}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Est. for schools</dt>
                <dd className="mt-1 font-serif text-2xl text-teal-800 dark:text-teal-300">2026</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Responses kept private</dt>
                <dd className="mt-1 font-serif text-2xl text-teal-800 dark:text-teal-300">100%</dd>
              </div>
            </dl>
          </Reveal>

          <Reveal delay={0.12} className="relative">
            <div className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-br from-gold-200/40 via-transparent to-teal-200/40 blur-2xl dark:from-gold-400/10 dark:to-teal-400/10" aria-hidden />
            <TiltCard intensity={7} className="relative">
              <div className="relative rounded-2xl border-2 border-gold-400/80 bg-white p-1.5 shadow-[var(--shadow-deep)]">
                <div className="rounded-xl border border-teal-800/20 bg-[#fffefb] px-5 pb-6 pt-5">
                  <div className="flex items-center justify-between">
                    <div className="text-[7px] font-bold uppercase tracking-[0.18em] text-teal-700">
                      Organized by
                      <p className="mt-1 text-[8px] text-teal-900">VOICE OF PRIVATE SCHOOLS</p>
                    </div>
                    <Image src="/logo.png" alt="" width={48} height={48} className="size-11 object-contain" />
                    <div className="text-right">
                      <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-teal-700">In collaboration with</p>
                      <p className="font-serif text-sm text-[var(--crimson)]">Spectrum</p>
                      <p className="text-[5px] uppercase tracking-[0.16em] text-[var(--muted)]">Enlightening Generations</p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-sm bg-gradient-to-b from-teal-600 to-teal-800 px-2 py-2 text-center">
                    <p className="font-serif text-[13px] font-bold uppercase tracking-wide text-white">Principals&apos; Convention 2026</p>
                  </div>
                  <div className="mt-1 rounded-sm border border-gold-300 bg-gold-100 py-1 text-center">
                    <p className="text-[6px] font-semibold uppercase tracking-[0.16em] text-gold-800">
                      Honouring Excellence in School Education
                    </p>
                  </div>
                  <div className="my-2.5 flex items-center justify-center gap-1.5" aria-hidden>
                    <span className="h-px w-10 bg-gold-400" />
                    <span className="size-1 rotate-45 bg-gold-500" />
                    <span className="h-px w-10 bg-gold-400" />
                  </div>
                  <div className="space-y-2">
                    {["School's Name", "Person 1 — Name", "Contact No."].map((label, index) => (
                      <div key={label} className="flex items-center gap-2">
                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[6px] font-bold text-white">
                          {index + 1}
                        </span>
                        <span className="w-20 shrink-0 rounded bg-teal-50 px-1.5 py-1 text-[6.5px] font-semibold text-teal-900">{label}</span>
                        <span className="h-4 flex-1 border-b border-dashed border-stone-300" />
                      </div>
                    ))}
                    <div className="flex items-end gap-2 pt-1">
                      <div className="h-10 flex-1 rounded border border-dashed border-stone-300 bg-stone-50/60" />
                      <div className="h-10 flex-1 rounded border border-dashed border-stone-300 bg-stone-50/60" />
                    </div>
                  </div>
                  <div className="mt-3 h-6 rounded bg-teal-700" />
                </div>
              </div>
              <div className="absolute -bottom-4 -right-3 hidden items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-[var(--shadow-lifted)] sm:flex">
                <span className="flex size-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <FileText className="size-3.5" />
                </span>
                <div>
                  <p className="text-[10px] font-bold text-[var(--foreground)]">PDF receipts</p>
                  <p className="text-[9px] text-[var(--muted)]">Issued instantly</p>
                </div>
              </div>
            </TiltCard>
          </Reveal>
        </section>

        <section id="forms" className="relative border-t border-[var(--border)]/70 bg-[var(--surface)]/60 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-700 dark:text-gold-300">Open registrations</p>
              <h2 className="mt-2 font-serif text-3xl text-teal-950 dark:text-teal-50 sm:text-4xl">Forms accepting responses</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
                Each form is published by the association. Fill it once, receive a reference number, and download your
                receipt immediately.
              </p>
            </Reveal>

            {forms.length === 0 ? (
              <Reveal delay={0.08} className="mt-10">
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-14 text-center">
                  <CalendarDays className="mx-auto size-8 text-teal-700" />
                  <h3 className="mt-3 font-serif text-xl">No forms are open right now</h3>
                  <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">
                    New registrations appear here as soon as the association publishes them. Please check back soon.
                  </p>
                </div>
              </Reveal>
            ) : (
              <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {forms.map((card, index) => (
                  <Reveal key={card.formId} delay={index * 0.06}>
                    <TiltCard intensity={5} className="h-full">
                      <Link
                        href={`/f/${card.slug}`}
                        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lifted)]"
                      >
                        <div className="relative h-2 w-full bg-gradient-to-r from-teal-700 via-gold-400 to-[var(--crimson)]" aria-hidden />
                        <div className="flex flex-1 flex-col p-5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                              Open
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                              <CalendarDays className="size-3" /> {card.eventDate}
                            </span>
                          </div>
                          <h3 className="mt-3 font-serif text-xl leading-snug text-teal-950 dark:text-teal-50">{card.formTitle}</h3>
                          <p className="mt-1 text-xs font-medium text-gold-700 dark:text-gold-300">{card.subtitle}</p>
                          <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[var(--muted)]">{card.description}</p>
                          <div className="mt-auto flex items-center justify-between border-t border-[var(--border)] pt-4">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">{card.eventName}</span>
                            <span className="inline-flex size-8 items-center justify-center rounded-full bg-teal-700 text-white transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 dark:bg-teal-400 dark:text-teal-950">
                              <ArrowUpRight className="size-4" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </TiltCard>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="about" className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <Reveal>
              <div className="relative overflow-hidden rounded-2xl border-2 border-gold-400/60 bg-teal-900 p-8 text-white shadow-[var(--shadow-deep)]">
                <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-gold-400/20 blur-2xl" aria-hidden />
                <Image src="/logo.png" alt="" width={64} height={64} className="size-14 rounded-lg bg-white/95 object-contain p-1" />
                <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.24em] text-gold-300">The association</p>
                <h2 className="mt-2 font-serif text-2xl leading-snug">A voice for private education, since the beginning.</h2>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  The Voice of Private Schools Association brings school leaders together to celebrate good practice,
                  recognise excellence, and keep standards high for every child in the classroom.
                </p>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="space-y-5">
              {[
                {
                  title: "Paper-faithful, digitally better",
                  body: "Our convention forms mirror the printed originals — the same ribbons, seals and numbered rows — but validate as you type and arrive instantly.",
                },
                {
                  title: "A reference number you can keep",
                  body: "Every response receives a unique reference such as PC26-0001 and a downloadable PDF receipt for your records.",
                },
                {
                  title: "Private by design",
                  body: "Responses are visible only to the association. Contact details are never shown publicly and IP addresses are never stored.",
                },
              ].map((item, index) => (
                <div key={item.title} className="flex gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-100 font-serif text-sm font-bold text-gold-800 dark:bg-gold-400/10 dark:text-gold-200">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-serif text-lg text-teal-950 dark:text-teal-50">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{item.body}</p>
                  </div>
                </div>
              ))}
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-7 text-center sm:flex-row sm:px-6 sm:text-left">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={32} height={32} className="size-8 object-contain" />
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">{SITE.organisation}</p>
              <p className="text-[11px] text-[var(--muted)]">Voice Forms · Education First</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[var(--muted)]">
            <a href={`${SITE.canonicalUrl}`} className="transition hover:text-[var(--foreground)]">
              {SITE.canonicalUrl.replace("https://", "")}
            </a>
            <Link href="/admin/login" className="rounded px-1 py-0.5 text-[10px] uppercase tracking-wide opacity-60 transition hover:opacity-100">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
