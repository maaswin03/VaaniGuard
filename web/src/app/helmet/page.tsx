import type { Metadata } from "next";
import HelmetSimulator from "@/components/helmet/HelmetSimulator";

export const metadata: Metadata = {
  title: "Helmet simulator · VaaniGuard Saathi",
};

export default function HelmetPage() {
  return <HelmetSimulator />;
}
