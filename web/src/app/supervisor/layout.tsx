import type { Metadata } from "next";
import ShellLoader from "@/components/control/ShellLoader";

export const metadata: Metadata = {
  title: { template: "%s · Site Control · VaaniGuard", default: "Site Control · VaaniGuard" },
  description: "The supervisor's live console: crew on shift, readings, alerts, SOS incidents, reports and the site map.",
  robots: { index: false, follow: false },
};

export default function SupervisorLayout({ children }: { children: React.ReactNode }) {
  return <ShellLoader>{children}</ShellLoader>;
}
