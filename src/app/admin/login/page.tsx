import type { Metadata } from "next";
import Image from "next/image";
import { SITE } from "@/lib/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin sign in",
  description: "Password-protected administration for Voice Forms.",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/admin") ? next : "/admin";

  return (
    <main id="main" className="relative grid min-h-dvh overflow-hidden bg-[var(--background)] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-teal-900 p-10 text-white lg:flex xl:p-14">
        <div className="pointer-events-none absolute inset-0 opacity-70 mesh-bg" aria-hidden />
        <div className="pointer-events-none absolute -right-24 top-1/3 size-96 rounded-full bg-gold-400/10 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <Image src="/logo.png" alt="" width={52} height={52} className="size-12 rounded-lg bg-white/95 object-contain p-1" />
          <div>
            <p className="font-serif text-xl leading-none">Voice Forms</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">Administration</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">Voice of Private Schools Association</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.12] xl:text-5xl">
            The command centre for every school form.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Build forms, follow responses, issue PDF records and keep the association&apos;s registrations in one
            dignified, secure place.
          </p>
          <div className="mt-8 flex items-center gap-3" aria-hidden>
            <span className="h-px w-16 bg-gold-400" />
            <span className="size-1.5 rotate-45 bg-gold-400" />
            <span className="h-px w-10 bg-white/20" />
          </div>
        </div>

        <p className="relative text-[10px] uppercase tracking-[0.18em] text-white/40">
          {SITE.canonicalUrl.replace("https://", "")} · Authorised access only
        </p>
      </section>

      <section className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute inset-0 mesh-bg opacity-40 lg:hidden" aria-hidden />
        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/logo.png" alt="" width={44} height={44} className="size-11 object-contain" />
            <div>
              <p className="font-serif text-lg leading-none">Voice Forms</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
                Administration
              </p>
            </div>
          </div>

          <LoginForm next={safeNext} />
          <p className="mt-8 text-center text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
            One password. No accounts. Sessions expire after 12 hours.
          </p>
        </div>
      </section>
    </main>
  );
}
