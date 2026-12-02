"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck } from "lucide-react";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || password.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json()) as
        | { ok: true }
        | { ok: false; error: { message: string; code: string } };
      if (!response.ok || !payload.ok) {
        setError(!payload.ok ? payload.error.message : "Sign in failed. Please try again.");
        setPassword("");
        setBusy(false);
        window.setTimeout(() => inputRef.current?.focus(), 30);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lifted)] sm:p-7"
    >
      <div className="mb-6">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
          <Lock className="size-5" />
        </span>
        <h2 className="mt-3 font-serif text-2xl text-[var(--foreground)]">Admin sign in</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
          Enter the association&apos;s admin password to continue.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-[13px] font-semibold">
            Password
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
            <input
              ref={inputRef}
              id="admin-password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
              placeholder="Admin password"
              className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] pl-10 pr-11 text-[15px] transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 aria-[invalid=true]:border-[var(--danger)]"
            />
            <button
              type="button"
              onClick={() => setShow((current) => !current)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--muted)] transition hover:bg-black/5 dark:hover:bg-white/10"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {error ? (
            <p id="login-error" role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[var(--danger)]">
              <span className="mt-0.5 inline-block size-1.5 shrink-0 rounded-full bg-[var(--danger)]" aria-hidden />
              {error}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={busy || password.length === 0}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 text-[15px] font-semibold text-white transition hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-400 dark:text-teal-950"
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Verifying…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--muted)]">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Repeated attempts are rate-limited. Sessions are stored server-side and revoked on sign out.
      </p>
    </motion.div>
  );
}
