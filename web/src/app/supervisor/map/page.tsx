import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import MapView from "@/components/control/views/MapView";

export const metadata: Metadata = { title: "Live map" };

export default function Page() {
  return (
    <ClientOnly>
      <MapView />
    </ClientOnly>
  );
}
