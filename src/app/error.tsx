"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(JSON.stringify({ level: "error", scope: "client", digest: error.digest ?? null }));
  }, [error]);

  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow-lifted)]">
        <p className="font-serif text-5xl text-teal-800 dark:text-teal-300">!</p>
        <h1 className="mt-3 font-serif text-2xl">Something went wrong</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          The page could not be completed. Your data has not been changed. Please try again, or return home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white"
          >
            Try again
          </button>
          <Link href="/" className="inline-flex h-10 items-center rounded-xl border border-[var(--border-strong)] px-5 text-sm font-semibold">
            Home
          </Link>
        </div>
        {error.digest ? <p className="mt-4 font-mono text-[10px] text-[var(--muted)]">Reference: {error.digest}</p> : null}
      </div>
    </main>
  );
}
