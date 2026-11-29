import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import OverviewView from "@/components/control/views/OverviewView";

export const metadata: Metadata = { title: { absolute: "Overview · Site Control · VaaniGuard" } };

export default function Page() {
  return (
    <ClientOnly>
      <OverviewView />
    </ClientOnly>
  );
}
