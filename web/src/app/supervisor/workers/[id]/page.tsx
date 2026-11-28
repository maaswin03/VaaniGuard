import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import WorkerDetailView from "@/components/control/views/WorkerDetailView";

export const metadata: Metadata = { title: "Worker" };

export default function Page() {
  return (
    <ClientOnly>
      <WorkerDetailView />
    </ClientOnly>
  );
}
