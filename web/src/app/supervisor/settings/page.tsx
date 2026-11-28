import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import SettingsView from "@/components/control/views/SettingsView";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <ClientOnly>
      <SettingsView />
    </ClientOnly>
  );
}
