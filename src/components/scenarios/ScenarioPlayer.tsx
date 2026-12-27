"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { scenarioPosition } from "@/lib/pricing/scenario";
import { fmtDateShort, fmtMoney, fmtPL } from "@/lib/scenarios/math";
import type { ScenarioData } from "@/lib/scenarios/types";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { OverviewChart } from "@/components/scenarios/OverviewChart";
import { MomentCard, pnlTone } from "@/components/scenarios/MomentCard";
import { NerdSays } from "@/components/scenarios/NerdNarrator";

const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-accent disabled:opacity-40";

export function ScenarioPlayer({ model, historyId }: { model: ScenarioData; historyId?: string }) {
  const [attempt, setAttempt] = useState(0);
  const [history, setHistory] = useState<ScenarioData | "loading" | "error">("loading");
  const [useModel, setUseModel] = useState(!historyId);
  const slug = model.config.strategySlug;

  useEffect(() => {
    if (!historyId) return;
    const controller = new AbortController();
    fetch(`/api/scenarios/strategy/${slug}/${historyId}`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    })
      .then(async response => {
        if (!response.ok) throw new Error("Unavailable");
        const data: ScenarioData = await response.json();
        if (data.source !== "massive-historical" || data.config.id !== historyId ||
            data.config.strategySlug !== slug) throw new Error("Unexpected replay");
        if (!controller.signal.aborted) setHistory(data);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        track("Scenario unavailable", slug);
        setHistory("error");
      });
    return () => controller.abort();
  }, [slug, historyId, attempt]);

  const loading = history === "loading" && !useModel;
  const data = useModel || typeof history === "string" ? model : history;
  const hypothetical = data.source === "hypothetical";
  return (
    <div className="rounded-xl border bg-card text-foreground">
      {loading || (history === "error" && !useModel) ? (
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
          <span role="status">{loading ? "Checking historical prices…" : "Historical prices unavailable. Showing a separate hypothetical trade."}</span>
          {loading ? (
            <button type="button" className={control} onClick={() => setUseModel(true)}>Use hypothetical</button>
          ) : (
            <button type="button" className={control} onClick={() => {
              setHistory("loading");
              setAttempt(n => n + 1);
            }}>Retry history</button>
          )}
        </div>
      ) : null}
      {!loading && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 border-b px-4 py-3 md:px-6">
            <div className="flex-1 basis-65">
              <div className="mb-1 font-mono text-xs font-medium uppercase tracking-wider text-amber-800 dark:text-amber-400">
                {hypothetical ? "Hypothetical · Black-Scholes" : "Historical closes · Massive"} · {data.config.ticker}
              </div>
              <h3 className="text-xl font-semibold leading-tight tracking-tight md:text-2xl">{data.config.title}</h3>
            </div>
            {historyId && history !== "error" && (
              <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => setUseModel(!useModel)}>
                {useModel ? "View historical replay" : "Try hypothetical trade"}
              </button>
            )}
          </div>
          <Walkthrough key={data.config.id} data={data} />
        </>
      )}
    </div>
  );
}

function Walkthrough({ data }: { data: ScenarioData }) {
  const { config } = data;
  const position = useMemo(() => scenarioPosition(data), [data]);
  const [step, setStep] = useState(0);
  const decision = config.decisions[step];
  const snapshot = position.snapshot(decision.date);
  const isLast = step === config.decisions.length - 1;
  const hypothetical = data.source === "hypothetical";
  const expiry = config.legs[0].expiry;
  const label = hypothetical ? snapshot.dte ? "Model P/L" : "Expiry P/L" : "Marked P/L";
  function select(index: number) {
    track("Scenario explored", config.strategySlug);
    setStep(index);
  }

  return (
    <>
      <nav aria-label="Trade decisions" className="flex gap-1 border-b bg-muted/30 px-2 py-2 md:gap-2 md:px-6">
        {config.decisions.map(({ date }, i) => (
          <button type="button" key={date} aria-current={i === step ? "step" : undefined}
            aria-label={`Step ${i + 1}, ${fmtDateShort(date)}`} onClick={() => select(i)}
            className={cn("flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border font-mono text-sm",
              i === step ? "border-scenario-accent bg-scenario-accent/15 font-bold" : "border-transparent hover:bg-accent")}>
            <span className={cn("grid size-6 place-items-center rounded-full text-xs",
              i === step ? "bg-amber-400 text-black" : "border border-foreground/30")}>{i + 1}</span>
            <span className="hidden sm:inline">{i === 0 ? "Entry" : date === expiry ? "Expiry" : fmtDateShort(date).split(",")[0]}</span>
          </button>
        ))}
      </nav>
      <div className="grid items-start lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 p-4 md:p-6">
          <div aria-live="polite" aria-atomic="true">
            <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-xs text-foreground/75">
              <span>Day {snapshot.day} · {fmtDateShort(decision.date)}</span>
              <span>{snapshot.dte ? `${snapshot.dte} ${snapshot.dte === 1 ? "day" : "days"} left` : "Expiration"}</span>
            </div>
            <h4 className="mt-2 text-lg font-semibold leading-tight tracking-tight md:text-xl">{decision.title}</h4>
            <div className="my-4 flex flex-wrap justify-between gap-3 border-y py-3">
              <div>
                <div className="text-xs text-foreground/75">{config.ticker} {hypothetical ? "price" : "close"}</div>
                <div className="font-mono text-xl font-semibold md:text-2xl">{fmtMoney(snapshot.spot)}</div>
              </div>
              {data.source === "hypothetical" && snapshot.dte > 0 && (
                <div>
                  <div className="text-xs text-foreground/75">IV</div>
                  <div className="font-mono text-xl font-semibold md:text-2xl">{data.config.model[step].ivPercent}%</div>
                </div>
              )}
              <div>
                <div className="text-xs text-foreground/75">{label}</div>
                <div className={cn("font-mono text-xl font-semibold md:text-2xl", pnlTone(snapshot.pnl))}>{fmtPL(snapshot.pnl)}</div>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed">{decision.narrative}</p>
            <NerdSays tone="quote" size="sm" className="mt-4">
              <p className="text-sm font-medium leading-relaxed">{decision.question}</p>
            </NerdSays>
          </div>
          <div className="mt-5 flex flex-wrap justify-between gap-2">
            <button type="button" disabled={!step} className={control} onClick={() => select(step - 1)}>
              <ArrowLeft size={16}/> Back
            </button>
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-amber-400 px-4 text-sm font-semibold text-black hover:bg-amber-300"
              onClick={() => select(isLast ? 0 : step + 1)}>
              {isLast ? <>Replay <RotateCcw size={16}/></> : <>Next step <ArrowRight size={16}/></>}
            </button>
          </div>
          {isLast && (
            <div className="mt-5 rounded-lg bg-muted/60 p-4 text-sm leading-relaxed">
              <h5 className="mb-1 font-semibold">Trade review</h5>
              {config.takeaway}
            </div>
          )}
        </div>
        <div className="min-w-0 border-t p-4 md:p-6 lg:border-l lg:border-t-0">
          <MomentCard snapshot={snapshot} entry={position.entryValue} hypothetical={hypothetical} expiry={expiry}/>
          <OverviewChart data={data} snapshot={snapshot} position={position} />
        </div>
      </div>
      <div className="border-t px-4 py-3 text-xs leading-relaxed text-foreground/80 md:px-6">
        {data.source === "hypothetical"
          ? "XYZ is fictional. Black-Scholes uses the same annual IV for all legs at each step, zero rates and dividends, 365 days per year and cent-rounded prices. Expiration uses intrinsic value."
          : "Massive daily closes can come from different times. Last trades can differ from intrinsic value at expiration."}
        {" "}P/L assumes unchanged legs and excludes fees and slippage. No execution prices are implied.
      </div>
    </>
  );
}
