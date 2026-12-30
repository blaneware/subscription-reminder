import type { Metadata } from "next";
import TrialApp from "../components/TrialApp";
import { canonicalUrl } from "../lib/paths";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/") },
};

export default function HomePage() {
  return <TrialApp />;
}
