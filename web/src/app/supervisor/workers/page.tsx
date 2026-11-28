import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import WorkersView from "@/components/control/views/WorkersView";

export const metadata: Metadata = { title: "Workers" };

export default function Page() {
  return (
    <ClientOnly>
      <WorkersView />
    </ClientOnly>
  );
}
