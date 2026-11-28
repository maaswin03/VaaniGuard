import type { Metadata } from "next";
import { ClientOnly } from "@/components/control/ShellLoader";
import DemoView from "@/components/control/views/DemoView";

export const metadata: Metadata = { title: "Demo" };

export default function Page() {
  return (
    <ClientOnly>
      <DemoView />
    </ClientOnly>
  );
}
