import type { Metadata } from "next";
import HelmetSimulator from "@/components/helmet/HelmetSimulator";

export const metadata: Metadata = {
  title: "Helmet simulator",
  description:
    "Try the VaaniGuard helmet in your browser: talk to it in Tamil, Hindi, Kannada or Telugu, move the gas and vitals sensors, miss a check-in, go offline, and watch it raise SOS.",
  alternates: { canonical: "/helmet" },
};

export default function HelmetPage() {
  return <HelmetSimulator />;
}
