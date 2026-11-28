import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import ReportsView from "@/components/control/views/ReportsView";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return (
    <ClientOnly>
      <ReportsView />
    </ClientOnly>
  );
}
