"use client";

import { useSyncExternalStore } from "react";
import Shell from "./Shell";

const noop = () => () => {};

export function useInBrowser() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

// The console reads its data from browser storage, so the server renders placeholders and the browser mounts the console.
export default function ShellLoader({ children }: { children: React.ReactNode }) {
  if (!useInBrowser()) return <div className="h-dvh bg-[#07090c]">{children}</div>;
  return <Shell>{children}</Shell>;
}

export function ClientOnly({ children }: { children: React.ReactNode }) {
  if (!useInBrowser()) {
    return <div className="flex h-dvh items-center justify-center text-sm text-zinc-500">Loading Site Control…</div>;
  }
  return <>{children}</>;
}
