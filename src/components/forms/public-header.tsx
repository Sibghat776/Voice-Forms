import Image from "next/image";
import type { FormTheme } from "@/lib/form-schema";
import { cn } from "@/lib/utils";

export function SpectrumWordmark({ theme, className }: { theme: FormTheme; className?: string }) {
  if (theme.logos.partner) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={theme.logos.partner} alt="Partner logo" className={cn("max-h-12 w-auto object-contain", className)} />
    );
  }
  const first = theme.partnerWordmark?.split(" ")[0] || "Spectrum";
  return (
    <div className={cn("text-center", className)}>
      <p className="font-serif text-lg leading-none text-[var(--crimson)] sm:text-xl">{first}</p>
      <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">Enlightening Generations</p>
    </div>
  );
}

export function PublicFormHeader({ theme }: { theme: FormTheme }) {
  const organizer = theme.organizerLines?.[0];
  const partner = theme.organizerLines?.[1];
  return (
    <header className="relative">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pb-4 pt-2 sm:gap-5">
        <div className="text-left">
          <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-teal-700 sm:text-[9px]">
            {organizer?.label ?? "ORGANIZED BY"}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase leading-snug tracking-[0.04em] text-teal-900 sm:text-xs">
            {organizer?.value ?? "Voice of Private Schools Association"}
          </p>
        </div>
        <div className="relative flex size-16 items-center justify-center sm:size-20">
          <span className="absolute inset-0 rounded-full bg-gold-400/10" aria-hidden />
          {theme.logos.vpsa ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={theme.logos.vpsa} alt="Voice of Private Schools Association" className="relative size-full object-contain" />
          ) : (
            <Image
              src="/logo.png"
              alt="Voice of Private Schools Association"
              width={80}
              height={80}
              priority
              className="relative size-full object-contain"
              sizes="80px"
            />
          )}
        </div>
        <div className="flex flex-col items-end text-right">
          <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-teal-700 sm:text-[9px]">
            {partner?.label ?? "IN COLLABORATION WITH"}
          </p>
          <div className="mt-1">
            <SpectrumWordmark theme={theme} />
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          className="relative mx-auto rounded-sm px-3 py-3 text-center shadow-[0_10px_28px_-16px_rgba(8,47,46,0.75)] sm:px-6 sm:py-4"
          style={{ background: "linear-gradient(180deg, var(--form-primary, #0F5C5A) 0%, var(--form-primary-deep, #0A3F3E) 100%)" }}
        >
          <span
            aria-hidden
            className="absolute -left-2 top-2 hidden h-[calc(100%-16px)] w-2 skew-y-[18deg] bg-gold-400 sm:block"
          />
          <span
            aria-hidden
            className="absolute -right-2 top-2 hidden h-[calc(100%-16px)] w-2 -skew-y-[18deg] bg-gold-400 sm:block"
          />
          <h1 className="font-serif text-[22px] font-bold uppercase leading-tight tracking-[0.04em] text-white sm:text-3xl lg:text-[38px]">
            {theme.title}
          </h1>
        </div>
        <div className="mx-auto mt-1.5 w-[92%] rounded-b-sm border border-gold-300 bg-gold-100 px-3 py-1.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-800 sm:text-xs">{theme.subtitle}</p>
        </div>
      </div>

      {theme.description ? (
        <p className="mx-auto mt-4 max-w-2xl text-center text-[12px] leading-relaxed text-[var(--muted)] sm:text-sm">
          {theme.description}
        </p>
      ) : null}

      <div className="my-4 flex items-center justify-center gap-3" aria-hidden>
        <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold-400 sm:w-24" />
        <span className="size-1.5 rotate-45 bg-gold-400" />
        <span className="size-2 rotate-45 border border-gold-500/60" />
        <span className="size-1.5 rotate-45 bg-gold-400" />
        <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold-400 sm:w-24" />
      </div>

      <div className="flex justify-center">
        <span className="inline-flex items-center rounded-full border border-teal-700/20 bg-teal-700 px-5 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-white shadow-sm sm:text-[11px]">
          {theme.sectionPill || "Registration Form"}
        </span>
      </div>
    </header>
  );
}
