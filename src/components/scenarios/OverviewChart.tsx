"use client";

import { useId, useState } from "react";
import { Area, AreaChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Position, Snapshot } from "@/components/scenarios/MomentCard";
import { fmtDateShort, fmtMoney, fmtPL } from "@/lib/scenarios/math";
import type { ScenarioData } from "@/lib/scenarios/types";
import { cn } from "@/lib/utils";

const charts = ["Expiry P/L", "Stock", "Trade P/L"] as const;
type Chart = typeof charts[number];

export function OverviewChart({ data, snapshot, position }: {
  data: ScenarioData; snapshot: Snapshot; position: Position;
}) {
  const [chart, setChart] = useState<Chart>("Expiry P/L");
  const gradient = useId();
  const expiry = chart === "Expiry P/L";
  const stock = chart === "Stock";
  const { spot, date, expiryPnl } = snapshot;
  const { strikes, breakEvens, payoff } = position;
  const range = [spot, ...strikes, ...breakEvens];
  const padding = Math.max(spot * 0.05, (Math.max(...range) - Math.min(...range)) / 4);
  const low = Math.max(0, Math.floor(Math.min(...range) - padding));
  const high = Math.ceil(Math.max(...range) + padding);
  const prices = [...new Set([low, ...range, high])].sort((a, b) => a - b);
  const points = expiry
    ? prices.map(x => ({ x, y: payoff(x).profitLoss }))
    : data.underlying
      .filter(point => point.date <= date && (stock || (point.date >= data.config.from &&
        data.legPrices.every(series => series.some(p => p.date === point.date)))))
      .map(point => ({ x: Date.parse(point.date), y: stock ? point.close : position.snapshot(point.date).pnl }));
  const current = expiry ? { x: spot, y: expiryPnl } : points[points.length - 1];
  const min = Math.min(...points.map(p => p.y));
  const max = Math.max(...points.map(p => p.y));
  const pad = Math.max(1, (max - min) * 0.1);
  const xLabel = (x: number) => expiry ? fmtMoney(x, Number.isInteger(x) ? 0 : 2) : fmtDateShort(new Date(x).toISOString().slice(0, 10)).split(",")[0];
  const yTicks = !stock && min < 0 && max > 0 ? [min, 0, max] : [min, (min + max) / 2, max];
  const yLabel = (y: number) => stock ? fmtMoney(y) : fmtPL(y);
  const description = expiry
    ? `At expiry with ${data.config.ticker} at ${fmtMoney(spot)} · ${fmtPL(expiryPnl)}`
    : `${chart} on ${fmtDateShort(date)} · ${yLabel(current.y)}`;
  return (
    <div className="mt-4">
      <div role="group" aria-label="Chart view" className="flex rounded-lg border p-0.5">
        {charts.map(name => (
          <button key={name} type="button" aria-pressed={chart === name} onClick={() => setChart(name)}
            className={cn("min-h-11 flex-1 rounded-md text-xs font-medium sm:text-sm",
              chart === name ? "bg-muted text-foreground" : "text-foreground/75 hover:bg-accent")}>{name}</button>
        ))}
      </div>
      {points.length === 1 ? (
        <p className="my-4 rounded-lg bg-muted/40 p-4 text-sm">
          This is the entry point. Choose the next step to see how {stock ? "the stock price" : "the position’s P/L"} changes.
        </p>
      ) : (
      <div role="img" aria-label={description} className="mt-3 h-44 text-foreground/80 md:h-50">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 280, height: 176 }}>
          <AreaChart data={points} margin={{ left: 0, right: 20, bottom: 0, top: 8 }} accessibilityLayer={false}>
            <defs>
              <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--scenario-accent)" stopOpacity={0.28}/>
                <stop offset="100%" stopColor="var(--scenario-accent)" stopOpacity={0.03}/>
              </linearGradient>
            </defs>
            <XAxis type="number" dataKey="x" domain={["dataMin", "dataMax"]} tickFormatter={xLabel}
              ticks={expiry ? [low, ...new Set(strikes.toSorted((a, b) => a - b)), high] : points.map(p => p.x)}
              tickLine={false} axisLine={false} fontSize={11} stroke="currentColor" minTickGap={20}/>
            <YAxis type="number" width={60} domain={[min - pad, max + pad]} ticks={[...new Set(yTicks)]}
              tickFormatter={y => fmtMoney(y, stock ? 2 : 0)} axisLine={false} tickLine={false} fontSize={11} stroke="currentColor"/>
            {!stock && <ReferenceLine y={0} stroke="currentColor" strokeDasharray="4 4" strokeOpacity={0.6}/>}
            <Tooltip content={({ active, payload }) => {
              const point = payload?.[0]?.payload;
              if (!active || !point) return null;
              return <div className="rounded border bg-card px-2 py-1 font-mono text-xs text-foreground">
                {expiry ? fmtMoney(point.x) : xLabel(point.x)} · {yLabel(point.y)}
              </div>;
            }}/>
            <Area type="linear" dataKey="y" stroke="var(--scenario-accent)" strokeWidth={2}
              fill={`url(#${gradient})`} baseValue={stock ? "dataMin" : 0} isAnimationActive={false}
              dot={!expiry && data.source === "hypothetical" ? { r: 3, fill: "var(--scenario-accent)" } : false}/>
            {expiry && <ReferenceLine x={spot} stroke="currentColor" strokeOpacity={0.5} strokeDasharray="3 4"/>}
            <ReferenceDot x={current.x} y={current.y} r={5} fill="var(--scenario-accent)" stroke="var(--card)" strokeWidth={2}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      )}
      <p className="text-sm font-medium">{description}</p>
      <p className="mt-1 text-xs text-foreground/75">
        {expiry ? `Break-even · ${breakEvens.map(price => fmtMoney(price)).join(" / ")}`
          : data.source === "hypothetical" ? "Hypothetical checkpoints through this step"
            : stock ? "Daily closes through this step" : "Only days with closing trades for every leg"}
      </p>
    </div>
  );
}
