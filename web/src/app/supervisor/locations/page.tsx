import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import LocationsView from "@/components/control/views/LocationsView";

export const metadata: Metadata = { title: "Locations" };

export default function Page() {
  return (
    <ClientOnly>
      <LocationsView />
    </ClientOnly>
  );
}
