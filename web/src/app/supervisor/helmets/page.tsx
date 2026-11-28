import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import HelmetsView from "@/components/control/views/HelmetsView";

export const metadata: Metadata = { title: "Helmets" };

export default function Page() {
  return (
    <ClientOnly>
      <HelmetsView />
    </ClientOnly>
  );
}
