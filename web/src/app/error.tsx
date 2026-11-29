"use client";

import Link from "next/link";

// Shown if a page crashes while rendering, instead of a blank screen.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#050608] px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Something went wrong on this page.</h1>
      <p className="mt-3 max-w-md text-zinc-400">
        The page hit an error while loading. Try again, or go back home.
      </p>
      <div className="mt-8 flex gap-3 text-sm">
        <button type="button" onClick={reset} className="rounded-full bg-[#f2b705] px-4 py-2 font-semibold text-black">
          Try again
        </button>
        <Link href="/" className="rounded-full border border-white/15 px-4 py-2 text-zinc-200 hover:bg-white/5">
          Home
        </Link>
      </div>
    </main>
  );
}
