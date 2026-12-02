"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  Command,
  Download,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { CommandPalette } from "./command-palette";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/organogram", label: "Organogram", icon: Network },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/forms", label: "Forms", icon: FileText },
  { href: "/admin/responses", label: "Responses", icon: Inbox },
  { href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesColumn },
  { href: "/admin/exports", label: "Exports", icon: Download },
  { href: "/admin/activity", label: "Activity", icon: History },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("vf-sidebar") === "collapsed");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem("vf-sidebar", next ? "collapsed" : "expanded");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const signOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }, [router]);

  const current = NAV.find((item) => isActive(pathname, item.href));

  return (
    <div className="flex min-h-dvh bg-[var(--background)]">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 hidden shrink-0 flex-col border-r border-white/10 bg-[var(--admin-sidebar)] text-white transition-[width] duration-300 lg:flex",
          collapsed ? "w-[76px]" : "w-[248px]",
        )}
      >
        <SidebarContent collapsed={collapsed} pathname={pathname} onSignOut={signOut} signingOut={signingOut} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-20 hidden size-6 items-center justify-center rounded-full border border-white/15 bg-[var(--admin-sidebar)] text-white/70 shadow-md transition hover:text-white lg:flex"
        >
          <ChevronLeft className={cn("size-3.5 transition-transform", collapsed && "rotate-180")} />
        </button>
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative flex h-full w-[264px] flex-col bg-[var(--admin-sidebar)] text-white"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="absolute right-2 top-2 rounded-lg p-2 text-white/70 hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
              <SidebarContent collapsed={false} pathname={pathname} onSignOut={signOut} signingOut={signingOut} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div className={cn("flex min-w-0 flex-1 flex-col transition-[padding] duration-300", collapsed ? "lg:pl-[76px]" : "lg:pl-[248px]")}>
        <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--background)_86%,transparent)] px-3 backdrop-blur-xl sm:px-5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-black/5 lg:hidden dark:hover:bg-white/10"
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
              Voice Forms / {current?.label ?? "Admin"}
            </p>
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">Voice of Private Schools Association</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--muted)] transition hover:border-teal-500 hover:text-[var(--foreground)]"
            >
              <Search className="size-4" />
              <span className="hidden sm:inline">Search everything</span>
              <kbd className="hidden items-center gap-0.5 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)] sm:inline-flex">
                <Command className="size-2.5" />K
              </kbd>
            </button>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--danger)] disabled:opacity-50 dark:hover:bg-white/10"
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main id="main" className="min-w-0 flex-1 px-3 py-5 sm:px-5 sm:py-7 xl:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

function SidebarContent({
  collapsed,
  pathname,
  onSignOut,
  signingOut,
}: {
  collapsed: boolean;
  pathname: string;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <>
      <div className={cn("flex h-16 items-center gap-2.5 border-b border-white/10 px-4", collapsed && "justify-center px-0")}>
        <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-md bg-white/95 object-contain p-0.5" />
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="truncate font-serif text-[15px] leading-none text-white">Voice Forms</p>
            <p className="mt-1 truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">Admin panel</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Admin navigation">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition",
                collapsed && "justify-center px-0",
                active ? "bg-white/12 text-white" : "text-white/60 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-gold-400"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              ) : null}
              <Icon className={cn("size-[18px] shrink-0 transition-transform group-hover:scale-105", active && "text-gold-300")} />
              {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className={cn("border-t border-white/10 p-3", collapsed && "px-1.5")}>
        {collapsed ? (
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            className="mx-auto flex size-10 items-center justify-center rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4" />
          </button>
        ) : (
          <div className="rounded-xl bg-white/[0.06] p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-300">Secure session</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/55">12 hour maximum · 30 minute idle timeout</p>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 disabled:opacity-50"
            >
              <LogOut className="size-3" /> {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
