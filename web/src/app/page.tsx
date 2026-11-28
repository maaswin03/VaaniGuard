import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-[#07090c] px-6 text-zinc-200">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#f2b705] text-xl font-black text-black">V</div>
        <h1 className="text-2xl font-semibold text-zinc-50">VaaniGuard Saathi</h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          A voice-first safety companion for sewer and mine workers.
        </p>
      </div>
      <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <Link
          href="/helmet"
          className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-[#f2b705]/60 hover:bg-white/[0.05]"
        >
          <div className="text-sm font-semibold text-zinc-50">Helmet simulator</div>
          <p className="mt-1 text-xs text-zinc-400">The worker&apos;s helmet: mic, speaker, gas sensors, check-ins and SOS.</p>
        </Link>
        <Link
          href="/supervisor"
          className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-[#f2b705]/60 hover:bg-white/[0.05]"
        >
          <div className="text-sm font-semibold text-zinc-50">Site Control</div>
          <p className="mt-1 text-xs text-zinc-400">The supervisor&apos;s dashboard: crew status, map, alerts and SOS.</p>
        </Link>
      </div>
    </main>
  );
}
