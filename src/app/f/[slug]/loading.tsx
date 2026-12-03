export default function PublicFormLoading() {
  return (
    <div className="mesh-bg min-h-dvh px-2 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="rounded-lg border-2 border-gold-400/50 bg-white p-1.5 shadow-[var(--shadow-deep)]">
          <div className="rounded-[4px] border border-teal-800/20 p-4 sm:p-7">
            <div className="mx-auto h-20 w-20 animate-pulse rounded-full bg-stone-100" />
            <div className="mx-auto mt-5 h-10 w-4/5 animate-pulse rounded bg-teal-800/10" />
            <div className="mx-auto mt-3 h-5 w-1/2 animate-pulse rounded bg-stone-100" />
            <div className="mt-8 space-y-5">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index}>
                  <div className="h-3 w-1/3 animate-pulse rounded bg-stone-100" />
                  <div className="mt-2 h-11 animate-pulse rounded-lg bg-stone-100" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-[var(--muted)]">Opening the registration form…</p>
      </div>
    </div>
  );
}
