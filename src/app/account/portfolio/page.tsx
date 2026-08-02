import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PortfolioContent } from "@/components/portfolio/PortfolioContent";
import { features } from "@/lib/features";

export const metadata: Metadata = {
  title: "Portfolio — optioNerd",
};

// Legacy duplicate of /portfolio — this one still runs the older
// PortfolioContent while /portfolio moved to portfolio-v2. Left in place
// rather than deleted; decide which survives when portfolio comes back on.
export default function PortfolioPage() {
  if (!features.portfolio) notFound();

  return (
    <Suspense fallback={null}>
      <PortfolioContent />
    </Suspense>
  );
}
