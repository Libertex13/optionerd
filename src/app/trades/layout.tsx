import { notFound } from "next/navigation";
import { features } from "@/lib/features";

/**
 * Gates /trades and /trades/[id] together. Lives in a layout rather than the
 * pages themselves because both are client components — an early return there
 * would sit above their hooks.
 */
export default function TradesLayout({ children }: { children: React.ReactNode }) {
  if (!features.savedTrades) notFound();

  return <>{children}</>;
}
