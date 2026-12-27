import type { scenarioPosition } from "@/lib/pricing/scenario";
import { fmtDateShort, fmtMoney, fmtPL } from "@/lib/scenarios/math";
import { cn } from "@/lib/utils";

export type Position = ReturnType<typeof scenarioPosition>;
export type Snapshot = ReturnType<Position["snapshot"]>;

export function pnlTone(pnl: number) {
  return pnl > 0 ? "text-emerald-700 dark:text-emerald-400" : pnl < 0 ? "text-red-700 dark:text-red-400" : "";
}

export function MomentCard({ snapshot, entry, hypothetical, expiry }: {
  snapshot: Snapshot; entry: number; hypothetical: boolean; expiry: string;
}) {
  const priceLabel = hypothetical ? snapshot.dte ? "Model" : "Intrinsic" : "Close";
  return (
    <>
      <div className="mb-2 flex flex-wrap justify-between gap-1 text-sm font-medium">
        <span>{entry < 0 ? "Net credit" : "Net debit"} {fmtMoney(Math.abs(entry), 0)}</span>
        <span className="text-foreground/75">Exp. {fmtDateShort(expiry)}</span>
      </div>
      <table className="w-full text-right font-mono text-xs sm:text-sm">
        <caption className="sr-only">Per-share prices and total profit or loss by leg</caption>
        <thead className="border-b text-foreground/75">
          <tr>
            <th className="py-2 text-left font-normal">Leg</th>
            <th className="font-normal">Entry</th>
            <th className="font-normal">{priceLabel}</th>
            <th className="font-normal">P/L</th>
          </tr>
        </thead>
        <tbody>
          {snapshot.marks.map((row, i) => (
            <tr key={i} className="border-b">
              <th className="py-2 text-left font-medium">
                <span className={cn("mr-1", pnlTone(row.units))}>{row.side === "long" ? "+" : "−"}{row.quantity}</span>
                {row.label}
              </th>
              <td>{row.entry.toFixed(2)}</td>
              <td>{row.mark.toFixed(2)}</td>
              <td className={cn("font-semibold", pnlTone(row.pnl))}>{fmtPL(row.pnl)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs leading-relaxed text-foreground/75">Prices per share · P/L in dollars · 100 shares per contract</p>
      {!snapshot.dte && !hypothetical && (
        <div className="mt-3 flex flex-wrap justify-between gap-2 rounded-md bg-muted p-3 text-sm">
          <span>Expiry P/L at intrinsic value</span>
          <strong className={cn("font-mono", pnlTone(snapshot.expiryPnl))}>{fmtPL(snapshot.expiryPnl)}</strong>
        </div>
      )}
    </>
  );
}
