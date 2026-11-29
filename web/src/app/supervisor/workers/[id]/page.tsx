import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClientOnly } from "@/components/control/ShellLoader";
import WorkerDetailView from "@/components/control/views/WorkerDetailView";

export const metadata: Metadata = { title: "Worker" };

// This page depends on the worker in the URL. The marker tells Next.js so, while the page shell still prerenders.
async function Connection() {
  await connection();
  return null;
}

export default function Page() {
  return (
    <>
      <ClientOnly>
        <WorkerDetailView />
      </ClientOnly>
      <Suspense>
        <Connection />
      </Suspense>
    </>
  );
}
