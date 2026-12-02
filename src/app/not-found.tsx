import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/config";

export default function NotFound() {
  return (
    <main id="main" className="relative flex min-h-dvh items-center justify-center overflow-hidden mesh-bg px-4 py-12">
      <div className="relative w-full max-w-md rounded-2xl border-2 border-gold-400/70 bg-white p-1.5 shadow-[var(--shadow-deep)]">
        <div className="rounded-xl border border-teal-800/20 px-6 py-10 text-center">
          <Image src="/logo.png" alt="Voice of Private Schools Association" width={64} height={64} className="mx-auto size-16 object-contain" />
          <p className="mt-5 font-serif text-6xl leading-none text-teal-800">404</p>
          <h1 className="mt-3 font-serif text-2xl text-teal-950">This page could not be found</h1>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[var(--muted)]">
            The form may have been renamed, closed, or the link may be incomplete. Check the address or return to the
            association&apos;s home page.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white">
              Return home
            </Link>
            <Link href="/#forms" className="inline-flex h-10 items-center rounded-xl border border-[var(--border-strong)] px-5 text-sm font-semibold">
              Open forms
            </Link>
          </div>
          <p className="mt-6 text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
            {SITE.organisation}
          </p>
        </div>
      </div>
    </main>
  );
}
