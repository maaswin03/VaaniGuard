import type { Metadata } from "next";
import ShellLoader from "@/components/control/ShellLoader";

export const metadata: Metadata = {
  title: { template: "%s · Site Control · VaaniGuard", default: "Site Control · VaaniGuard" },
};

export default function SupervisorLayout({ children }: { children: React.ReactNode }) {
  return <ShellLoader>{children}</ShellLoader>;
}
