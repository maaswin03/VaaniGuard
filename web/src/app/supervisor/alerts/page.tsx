import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import AlertsView from "@/components/control/views/AlertsView";

export const metadata: Metadata = { title: "Alerts" };

export default function Page() {
  return (
    <ClientOnly>
      <AlertsView />
    </ClientOnly>
  );
}
