import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#050608] px-6 text-center">
      <p className="text-sm font-medium text-[#f2b705]">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50">This page doesn&apos;t exist.</h1>
      <p className="mt-3 max-w-md text-zinc-400">The link may be old, or the address mistyped.</p>
      <nav className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
        <Link href="/" className="rounded-full bg-[#f2b705] px-4 py-2 font-semibold text-black">
          Home
        </Link>
        <Link href="/helmet" className="rounded-full border border-white/15 px-4 py-2 text-zinc-200 hover:bg-white/5">
          Helmet simulator
        </Link>
        <Link href="/supervisor" className="rounded-full border border-white/15 px-4 py-2 text-zinc-200 hover:bg-white/5">
          Site Control
        </Link>
      </nav>
    </main>
  );
}
