import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import SosView from "@/components/control/views/SosView";

export const metadata: Metadata = { title: "SOS" };

export default function Page() {
  return (
    <ClientOnly>
      <SosView />
    </ClientOnly>
  );
}
