"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.documentElement.style.colorScheme = next ? "dark" : "light";
    try {
      localStorage.setItem("vf-theme", next ? "dark" : "light");
    } catch {
      /* storage may be blocked */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={
        compact
          ? "inline-flex size-9 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--foreground)] dark:hover:bg-white/10"
          : "inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--muted)] transition hover:border-teal-500 hover:text-[var(--foreground)]"
      }
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {compact ? null : <span className="hidden sm:inline">{dark ? "Light" : "Dark"}</span>}
    </button>
  );
}
