"use client";

import Image from "next/image";
import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { Pencil, Plus, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { manualChain, manualContract } from "@/lib/pricing/manual";
import { PriceField } from "@/components/calculator/PriceField";
import { track } from "@/lib/analytics";
import { TickerSearch } from "./TickerSearch";
import { PayoffDiagram } from "./PayoffDiagram";
import { PnLHeatmap } from "./PnLHeatmap";
import { GreeksDisplay } from "./GreeksDisplay";
import { MixedExpiryScenarioPanel } from "./MixedExpiryScenarioPanel";
import { SavePositionButton } from "./SavePositionButton";
import { SaveTradeButton } from "./SaveTradeButton";
import { ShareTradeButton } from "./ShareTradeButton";
import { features } from "@/lib/features";
import { TemplateStrip } from "./TemplateStrip";
import { TimeSlider } from "./TimeSlider";
import { MaxPainDisplay } from "./MaxPainDisplay";
import { NerdGate } from "@/components/billing/NerdGate";
import type { OptionChain, OptionContract } from "@/types/market";
import type { OptionType, PositionType, OptionLeg, StockLeg } from "@/types/options";
import { priceOption } from "@/lib/pricing/black-scholes";
import { calculateGreeks } from "@/lib/pricing/greeks";
import {
  classifyUpperTailRisk,
  expiryAnalysisPoints,
  calculateStrategyProfitLossAtDate,
  generatePayoffAtExpiry,
  generatePayoffAtDate,
  findBreakEvenPoints,
  calculateMaxProfitLoss,
} from "@/lib/pricing/payoff";
import { calculateChanceOfProfit } from "@/lib/pricing/probability";
import {
  DEFAULT_RISK_FREE_RATE,
  CALENDAR_DAYS_PER_YEAR,
} from "@/lib/utils/constants";
import { formatCurrency } from "@/lib/utils/formatting";
import { strategyTemplates } from "@/lib/strategies/templates";
import { decodeStrategy } from "@/lib/share/encode";
import type { OptionChainExpiry } from "@/types/market";

/* ------------------------------------------------------------------ */
/*  Mock data for the gated Max Pain preview                           */
/* ------------------------------------------------------------------ */

function mockContract(strike: number, type: "call" | "put", oi: number): OptionContract {
  return {
    contractSymbol: `MOCK${strike}${type[0].toUpperCase()}`,
    ticker: "MOCK",
    expirationDate: "2026-05-15",
    strikePrice: strike,
    optionType: type,
    bid: 1, ask: 1.2, last: 1.1, mid: 1.1,
    volume: 100,
    openInterest: oi,
    impliedVolatility: 0.3,
    delta: 0.5, gamma: 0.03, theta: -0.05, vega: 0.12, rho: 0.01,
    inTheMoney: false,
  };
}

const mockMaxPainExpirations: OptionChainExpiry[] = [
  {
    expirationDate: "2026-05-15",
    daysToExpiry: 26,
    calls: [
      mockContract(155, "call", 3200), mockContract(160, "call", 5800),
      mockContract(165, "call", 9400), mockContract(170, "call", 14200),
      mockContract(175, "call", 11800), mockContract(180, "call", 7600),
      mockContract(185, "call", 4100), mockContract(190, "call", 2300),
      mockContract(195, "call", 1100),
    ],
    puts: [
      mockContract(155, "put", 1400), mockContract(160, "put", 2800),
      mockContract(165, "put", 5200), mockContract(170, "put", 8900),
      mockContract(175, "put", 12600), mockContract(180, "put", 10100),
      mockContract(185, "put", 6700), mockContract(190, "put", 3900),
      mockContract(195, "put", 1800),
    ],
  },
  {
    expirationDate: "2026-06-19",
    daysToExpiry: 61,
    calls: [mockContract(170, "call", 8000), mockContract(175, "call", 6000), mockContract(180, "call", 4000)],
    puts: [mockContract(170, "put", 7000), mockContract(175, "put", 9000), mockContract(180, "put", 5000)],
  },
];

function fallbackDaysToExpiry(expirationDate: string): number {
  const diffMs = Date.parse(expirationDate) - Date.parse(new Date().toISOString().slice(0, 10));
  if (!Number.isFinite(diffMs)) {
    return 0;
  }
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

/** Compact MM/DD label for narrow mobile rows (drops year + leading zeros). */
function shortLegDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}`;
}

/* ------------------------------------------------------------------ */

/** A selected leg with its source contract and position config */
interface SelectedLeg {
  id: string;
  contract: OptionContract;
  optionType: OptionType;
  positionType: PositionType;
  premium: number;
  entered?: boolean;
  quantity: number;
}

/** Stock/shares leg */
interface StockLegConfig {
  positionType: "long" | "short";
  quantity: number;
  entryPrice: number;
}

/** A saved trade to pre-fill the calculator with */
interface SavedTradeInput {
  ticker: string;
  underlyingPrice: number;
  legs: {
    option_type: "call" | "put";
    position_type: "long" | "short";
    strike_price: number;
    premium: number;
    quantity: number;
    expiration_date: string;
    implied_volatility: number;
  }[];
  stock_leg: {
    position_type: "long" | "short";
    quantity: number;
    entry_price: number;
  } | null;
}

interface OptionsCalculatorProps {
  defaultOptionType?: OptionType;
  defaultPositionType?: PositionType;
  includeStockLeg?: boolean;
  /** Slug of strategy template to auto-select when a chain loads */
  defaultTemplate?: string;
  /** Pre-fill from a saved trade — auto-loads chain and matches contracts */
  savedTrade?: SavedTradeInput;
}

export function OptionsCalculator({
  defaultOptionType = "call",
  defaultPositionType = "long",
  includeStockLeg = false,
  defaultTemplate,
  savedTrade,
}: OptionsCalculatorProps) {
  // Decode ?s= from URL on mount (client-only). Lets any route that renders
  // OptionsCalculator accept a shared-strategy link without threading params.
  const [sharedFromUrl, setSharedFromUrl] = useState<SavedTradeInput | null>(null);
  useEffect(() => {
    if (savedTrade) return;
    const encoded = new URLSearchParams(window.location.search).get("s");
    if (!encoded) return;
    const decoded = decodeStrategy(encoded);
    if (!decoded) return;
    setSharedFromUrl({
      ticker: decoded.ticker,
      underlyingPrice: decoded.underlyingPrice,
      legs: decoded.legs,
      stock_leg: decoded.stockLeg,
    });
  }, [savedTrade]);
  const effectiveSavedTrade = savedTrade ?? sharedFromUrl;

  const edited = useRef(false);
  const onEdit = () => {
    if (!edited.current) track("Calculator edited");
    edited.current = true;
  };
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const [selectedSymbol, setSelectedSymbol] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTemplate, setManualTemplate] = useState(defaultTemplate);
  const [chain, setChain] = useState<OptionChain | null>(null);
  const [isLoadingChain, setIsLoadingChain] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [legs, setLegs] = useState<SelectedLeg[]>([]);
  const [chartView, setChartView] = useState<"payoff" | "timeline" | "heatmap">("payoff");
  const [activeLegIndex, setActiveLegIndex] = useState(0);
  const [priceTarget, setPriceTarget] = useState<string>("");
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [stockLeg, setStockLeg] = useState<StockLegConfig | null>(
    includeStockLeg ? { positionType: "long", quantity: 100, entryPrice: 0 } : null,
  );
  const [stockQtyInput, setStockQtyInput] = useState<string>(includeStockLeg ? "100" : "");
  const [stockPriceInput, setStockPriceInput] = useState<string>("");
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const activeLeg = legs[activeLegIndex] ?? null;

  const switchToLeg = useCallback((index: number) => {
    setActiveLegIndex(index);
    const leg = legs[index];
    setQtyInput(leg ? String(leg.quantity) : "1");
  }, [legs]);

  const findAtmContract = useCallback(
    (data: OptionChain, expiry: string, type: OptionType) => {
      const expiryData = data.expirations.find(
        (e) => e.expirationDate === expiry,
      );
      if (!expiryData) return null;
      const contracts = type === "call" ? expiryData.calls : expiryData.puts;
      if (contracts.length === 0) return null;
      return contracts.reduce((closest, c) =>
        Math.abs(c.strikePrice - data.underlyingPrice) <
        Math.abs(closest.strikePrice - data.underlyingPrice)
          ? c
          : closest,
      );
    },
    [],
  );

  const getPremium = useCallback(
    (
      contract: OptionContract,
      chainData: OptionChain,
      expiry: string,
      oType: OptionType,
    ) => {
      if (contract.mid > 0) return contract.mid;
      const dte =
        chainData.expirations.find((e) => e.expirationDate === expiry)
          ?.daysToExpiry ?? fallbackDaysToExpiry(expiry);
      const pricing = priceOption({
        spotPrice: chainData.underlyingPrice,
        strikePrice: contract.strikePrice,
        timeToExpiry: Math.max(
          dte / CALENDAR_DAYS_PER_YEAR,
          1 / CALENDAR_DAYS_PER_YEAR,
        ),
        riskFreeRate: DEFAULT_RISK_FREE_RATE,
        volatility: contract.impliedVolatility || 0.3,
        optionType: oType,
      });
      return Math.max(0, Math.round(pricing.price * 100) / 100);
    },
    [],
  );

  const makeLeg = useCallback(
    (
      contract: OptionContract,
      oType: OptionType,
      pType: PositionType,
      chainData: OptionChain,
      expiry: string,
      qty: number = 1,
    ): SelectedLeg => ({
      id: `${contract.contractSymbol}-${pType}-${Date.now()}`,
      contract,
      optionType: oType,
      positionType: pType,
      premium: getPremium(contract, chainData, expiry, oType),
      quantity: qty,
    }),
    [getPremium],
  );

  const getDefaultExpiry = (data: OptionChain) => {
    if (data.expirations.length === 0) return null;
    return data.expirations.length > 1 && data.expirations[0].daysToExpiry <= 1
      ? data.expirations[1]
      : data.expirations[0];
  };

  function loadTemplate(data: OptionChain, slug: string) {
    const template = strategyTemplates[slug];
    const expiry = getDefaultExpiry(data);
    if (!template || !expiry) return false;
    const selected: SelectedLeg[] = [];
    const strikes = new Map<number, number>();
    for (const leg of template.legs) {
      const contracts = leg.type === "call" ? expiry.calls : expiry.puts;
      if (!contracts.length) break;
      const scale = data.manual ? Math.min(1, data.underlyingPrice / 100) : 1;
      const target = data.underlyingPrice + leg.strikeOffset * scale;
      const contract = contracts.reduce((best, c) =>
        Math.abs(c.strikePrice - target) < Math.abs(best.strikePrice - target) ? c : best);
      if (strikes.has(leg.strikeOffset) && strikes.get(leg.strikeOffset) !== contract.strikePrice) break;
      strikes.set(leg.strikeOffset, contract.strikePrice);
      selected.push(makeLeg(contract, leg.type, leg.side, data, expiry.expirationDate, leg.quantity));
    }
    // Never label a partial strategy or a spread with identical strikes as complete.
    if (selected.length !== template.legs.length || new Set(strikes.values()).size !== strikes.size) {
      setManualTemplate(slug);
      setChainError("These strikes cannot form the selected strategy. Enter prices manually.");
      setManualOpen(true);
      return false;
    }
    setChainError(null);
    setManualOpen(false);
    setLegs(selected);
    setActiveLegIndex(0);
    setQtyInput(String(selected[0].quantity));
    setStockLeg(template.includeStock ? { positionType: "long", quantity: 100, entryPrice: data.underlyingPrice } : null);
    setStockQtyInput(template.includeStock ? "100" : "");
    setStockPriceInput(template.includeStock ? data.underlyingPrice.toFixed(2) : "");
    setActiveTemplate(slug);
    return true;
  }

  const handleTickerSelect = async (ticker: string, name?: string, manualPrice?: number) => {
    request.current?.abort();
    edited.current = false;
    const controller = new AbortController();
    request.current = controller;
    setChain(null);
    setActiveTemplate(null);
    setPriceTarget("");
    setManualOpen(false);
    setSelectedSymbol(ticker);
    if (manualPrice === undefined) setManualTemplate(defaultTemplate);
    setQtyInput("1");
    setIsLoadingChain(true);
    setChainError(null);
    setCompanyName(name ?? null);
    setLegs([]);
    setStockLeg(null);
    setActiveLegIndex(0);
    try {
      let data: OptionChain;
      if (manualPrice !== undefined) {
        data = manualChain(ticker, manualPrice);
      } else {
        const response = await fetch(`/api/options/chain?ticker=${encodeURIComponent(ticker)}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16_000)]),
        });
        if (!response.ok) throw new Error("Chain unavailable");
        data = await response.json();
        if (controller.signal.aborted) return;
        if (!(data.underlyingPrice > 0) || !data.expirations?.length) throw new Error("Invalid chain");
      }
      setChain(data);

      const template = data.manual ? manualTemplate : defaultTemplate;
      if (template && strategyTemplates[template]) {
        if (!loadTemplate(data, template)) return;
      } else {
        const expiry = getDefaultExpiry(data);
        const atm = expiry && findAtmContract(data, expiry.expirationDate, defaultOptionType);
        if (!atm) throw new Error("Missing contracts");
        setLegs([makeLeg(atm, defaultOptionType, defaultPositionType, data, atm.expirationDate)]);
        setStockLeg(includeStockLeg ? { positionType: "long", quantity: 100, entryPrice: data.underlyingPrice } : null);
        setStockQtyInput(includeStockLeg ? "100" : "");
        setStockPriceInput(includeStockLeg ? data.underlyingPrice.toFixed(2) : "");
      }
      track("Calculator loaded", data.manual ? "manual" : data.modelReferenceDate ? "model" : data.quoteSource);
    } catch {
      if (controller.signal.aborted) return;
      setChain(null);
      setChainError(`Options data unavailable for ${ticker}. Enter your own prices or search again.`);
      setManualOpen(true);
      track("Chain unavailable");
    } finally {
      if (!controller.signal.aborted) setIsLoadingChain(false);
    }
  };

  // Restore exact snapshot terms even when contracts are no longer listed.
  useEffect(() => {
    if (!effectiveSavedTrade) return;
    const { ticker, underlyingPrice, legs, stock_leg: stock } = effectiveSavedTrade;
    if (!(underlyingPrice > 0) || !legs.length) return;
    const restored = legs.map((leg, index) => ({
      id: `saved-${index}`,
      contract: manualContract(ticker, leg.expiration_date, leg.strike_price, leg.option_type, leg.implied_volatility || 0.3),
      optionType: leg.option_type, positionType: leg.position_type,
      quantity: leg.quantity, premium: leg.premium, entered: true,
    }));
    setChain(manualChain(ticker, underlyingPrice));
    setSelectedSymbol(ticker);
    setLegs(restored);
    setActiveLegIndex(0);
    setQtyInput(String(legs[0].quantity));
    setStockLeg(stock ? { positionType: stock.position_type, quantity: stock.quantity, entryPrice: stock.entry_price } : null);
    setStockQtyInput(stock ? String(stock.quantity) : "");
    setStockPriceInput(stock ? stock.entry_price.toFixed(2) : "");
    if (sharedFromUrl) track("Shared trade opened");
  }, [effectiveSavedTrade, sharedFromUrl]);

  const editActiveLeg = (change: Partial<OptionContract>, price?: number) => {
    if (!chain || !activeLeg) return;
    const contract = { ...activeLeg.contract, ...change };
    const entered = price !== undefined || activeLeg.entered;
    const premium = entered ? price ?? activeLeg.premium :
      getPremium(contract, chain, contract.expirationDate, contract.optionType);
    setLegs(prev => prev.map((leg, i) => i === activeLegIndex
      ? { ...leg, contract, optionType: contract.optionType, premium, entered } : leg));
  };

  // All dropdown handlers update the ACTIVE leg
  const handleExpiryChange = (expiry: string) => {
    if (!chain || !activeLeg) return;
    const atm = findAtmContract(chain, expiry, activeLeg.optionType);
    if (atm) {
      const updated = makeLeg(
        atm,
        activeLeg.optionType,
        activeLeg.positionType,
        chain,
        expiry,
        activeLeg.quantity,
      );
      setLegs((prev) =>
        prev.map((l, i) => (i === activeLegIndex ? updated : l)),
      );
    }
  };

  const handleOptionTypeChange = (type: OptionType) => {
    if (!chain || !activeLeg) return;
    if (chain.manual) {
      editActiveLeg({ optionType: type });
      return;
    }
    const expiry = activeLeg.contract.expirationDate;
    const atm = findAtmContract(chain, expiry, type);
    if (atm) {
      const updated = makeLeg(
        atm,
        type,
        activeLeg.positionType,
        chain,
        expiry,
        activeLeg.quantity,
      );
      setLegs((prev) =>
        prev.map((l, i) => (i === activeLegIndex ? updated : l)),
      );
    }
  };

  const handlePositionTypeChange = (pType: PositionType) => {
    if (!activeLeg) return;
    setLegs((prev) =>
      prev.map((l, i) =>
        i === activeLegIndex
          ? { ...l, positionType: pType, id: `${l.contract.contractSymbol}-${pType}-${Date.now()}` }
          : l,
      ),
    );
  };

  const handleStrikeChange = (strikeStr: string) => {
    if (!chain || !activeLeg) return;
    const strike = parseFloat(strikeStr);
    const expiry = activeLeg.contract.expirationDate;
    const expiryData = chain.expirations.find(
      (e) => e.expirationDate === expiry,
    );
    if (!expiryData) return;
    const contracts =
      activeLeg.optionType === "call" ? expiryData.calls : expiryData.puts;
    const contract = contracts.find((c) => c.strikePrice === strike);
    if (contract) {
      const updated = makeLeg(
        contract,
        activeLeg.optionType,
        activeLeg.positionType,
        chain,
        expiry,
        activeLeg.quantity,
      );
      setLegs((prev) =>
        prev.map((l, i) => (i === activeLegIndex ? updated : l)),
      );
    }
  };

  const handleQuantityChange = (qty: number) => {
    const clamped = Math.max(1, Math.min(9999, qty));
    setLegs((prev) =>
      prev.map((l, i) =>
        i === activeLegIndex ? { ...l, quantity: clamped } : l,
      ),
    );
  };

  const addLeg = () => {
    if (!chain) return;
    // New leg: ATM call, long, first decent expiry
    const expiry = getDefaultExpiry(chain);
    if (!expiry) return;
    const atm = findAtmContract(chain, expiry.expirationDate, "call");
    if (!atm) return;
    setActiveTemplate(null);
    const newLeg = makeLeg(atm, "call", "long", chain, expiry.expirationDate, 1);
    setLegs((prev) => [...prev, newLeg]);
    switchToLeg(legs.length); // select the new leg
  };

  const applyTemplate = (slug: string) => {
    if (!slug) setActiveTemplate(null);
    else if (chain) loadTemplate(chain, slug);
  };

  const removeLeg = (index: number) => {
    setActiveTemplate(null);
    const remaining = legs.filter((_, i) => i !== index);
    const next = index <= activeLegIndex ? Math.max(0, activeLegIndex - 1) : activeLegIndex;
    setLegs(remaining);
    setActiveLegIndex(next);
    setQtyInput(String(remaining[next]?.quantity ?? 1));
  };

  // Derived values for the active leg's dropdowns
  const activeExpiry = activeLeg?.contract.expirationDate ?? "";
  const activeOptionType = activeLeg?.optionType ?? defaultOptionType;
  const activePositionType = activeLeg?.positionType ?? defaultPositionType;

  const activeContracts = useMemo(() => {
    if (!chain || !activeExpiry) return [];
    const expiryData = chain.expirations.find(
      (e) => e.expirationDate === activeExpiry,
    );
    if (!expiryData) return [];
    return activeOptionType === "call" ? expiryData.calls : expiryData.puts;
  }, [chain, activeExpiry, activeOptionType]);

  // Compute payoff from ALL legs
  const {
    payoffData,
    breakEvenPoints,
    maxProfit,
    maxLoss,
    isUnlimitedProfit,
    isUnlimitedLoss,
    profitAtTarget,
    legSummaries,
    pricingResult,
    strategyLegs,
    maxDte,
    chanceOfProfit,
    isMixedExpiry,
    selectedExpiryLabel,
    selectedExpiryApproximate,
    expiryInfo,
    scenarioOptionLegs,
    scenarioStockLeg,
    hasUnlimitedUpsideLoss,
  } =
    useMemo(() => {
      if (!chain || legs.length === 0) {
        return {
          payoffData: null,
          breakEvenPoints: [],
          maxProfit: null as number | null,
          maxLoss: null as number | null,
          profitAtTarget: null,
          legSummaries: [],
          pricingResult: null,
          strategyLegs: [],
          maxDte: 0,
          chanceOfProfit: null as number | null,
          isUnlimitedProfit: false,
          isUnlimitedLoss: false,
          isMixedExpiry: false,
          selectedExpiryLabel: null as string | null,
          selectedExpiryApproximate: false,
          expiryInfo: [] as { expirationDate: string; daysToExpiry: number }[],
          scenarioOptionLegs: [] as OptionLeg[],
          scenarioStockLeg: null as StockLeg | null,
          hasUnlimitedUpsideLoss: false,
        };
      }

      const optionLegs: OptionLeg[] = legs.map((leg) => ({
        optionType: leg.optionType,
        positionType: leg.positionType,
        strikePrice: leg.contract.strikePrice,
        premium: leg.premium,
        quantity: leg.quantity,
        expirationDate: leg.contract.expirationDate,
        impliedVolatility: leg.contract.impliedVolatility || 0.3,
      }));

      const stockLegs = stockLeg
        ? [
            {
              positionType: stockLeg.positionType,
              quantity: stockLeg.quantity,
              entryPrice: stockLeg.entryPrice,
            },
          ]
        : [];

      const allLegs = [...optionLegs, ...stockLegs];
      const expiryDetails = optionLegs
        .map((leg) => {
          const detail = chain.expirations.find(
            (e) => e.expirationDate === leg.expirationDate,
          );
          return {
            expirationDate: leg.expirationDate,
            daysToExpiry: detail?.daysToExpiry ?? fallbackDaysToExpiry(leg.expirationDate),
          };
        })
        .sort((a, b) => a.daysToExpiry - b.daysToExpiry);
      const uniqueExpiries = Array.from(new Set(expiryDetails.map((item) => item.expirationDate)));
      const mixedExpiry = uniqueExpiries.length > 1;
      const nearestExpiry = expiryDetails[0] ?? null;
      const latestExpiry = expiryDetails[expiryDetails.length - 1] ?? null;
      const selectedExpiry = mixedExpiry ? nearestExpiry : null;
      const selectedDaysForward = selectedExpiry?.daysToExpiry ?? 0;
      const payoff = mixedExpiry && selectedExpiry
        ? generatePayoffAtDate(
            allLegs,
            chain.underlyingPrice,
            selectedDaysForward,
            DEFAULT_RISK_FREE_RATE,
          )
        : generatePayoffAtExpiry(allLegs, chain.underlyingPrice);
      // The visible chart can omit zero, strikes and far-away break-evens.
      const analysis = mixedExpiry ? payoff : expiryAnalysisPoints(allLegs, payoff);
      const breakEvens = findBreakEvenPoints(analysis);
      const {
        maxProfit: mp,
        maxLoss: ml,
        isUnlimitedProfit: unlimitedProfit,
        isUnlimitedLoss: unlimitedLoss,
      } = calculateMaxProfitLoss(analysis);
      const tailRisk = classifyUpperTailRisk(allLegs);

      // Greeks: sum across all legs
      const combinedGreeks = { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 };
      let totalPremium = 0;

      for (const leg of legs) {
        const dte =
          chain.expirations.find(
            (e) => e.expirationDate === leg.contract.expirationDate,
          )?.daysToExpiry ?? fallbackDaysToExpiry(leg.contract.expirationDate);
        const greeks = calculateGreeks({
          spotPrice: chain.underlyingPrice,
          strikePrice: leg.contract.strikePrice,
          timeToExpiry: Math.max(
            dte / CALENDAR_DAYS_PER_YEAR,
            1 / CALENDAR_DAYS_PER_YEAR,
          ),
          riskFreeRate: DEFAULT_RISK_FREE_RATE,
          volatility: leg.contract.impliedVolatility || 0.3,
          optionType: leg.optionType,
        });

        const greekMult = (leg.positionType === "long" ? 1 : -1) * leg.quantity * 100;
        const premiumMult = (leg.positionType === "long" ? 1 : -1) * leg.quantity;
        combinedGreeks.delta += greeks.delta * greekMult;
        combinedGreeks.gamma += greeks.gamma * greekMult;
        combinedGreeks.theta += greeks.theta * greekMult;
        combinedGreeks.vega += greeks.vega * greekMult;
        combinedGreeks.rho += greeks.rho * greekMult;
        totalPremium += leg.premium * premiumMult;
      }

      if (stockLeg) {
        combinedGreeks.delta +=
          (stockLeg.positionType === "long" ? 1 : -1) * stockLeg.quantity;
      }

      // Per-leg P&L at expiration: compute max P/L from payoff range
      const legPLAtExpiry = (leg: OptionLeg, price: number) => {
        const mult = leg.positionType === "long" ? 1 : -1;
        const intrinsic = leg.optionType === "call"
          ? Math.max(price - leg.strikePrice, 0)
          : Math.max(leg.strikePrice - price, 0);
        return (intrinsic * mult - leg.premium * mult) * leg.quantity * 100;
      };

      const legSums = mixedExpiry ? [] : allLegs.map((leg, i) => {
        const isOption = "optionType" in leg;
        const label = isOption
          ? `${leg.positionType === "long" ? "BUY" : "SELL"} ${leg.quantity}x ${leg.optionType.toUpperCase()} $${leg.strikePrice.toFixed(2)}`
          : `${leg.positionType === "long" ? "LONG" : "SHORT"} ${leg.quantity} SHARES`;

        // Scan payoff points for this leg's max/min.
        let legMax = -Infinity;
        let legMin = Infinity;
        for (const point of analysis) {
          const pl = point.legProfitLoss[i];
          if (pl > legMax) legMax = pl;
          if (pl < legMin) legMin = pl;
        }

        // P&L at target. For covered calls this makes the stock gain visible
        // beside the short-call loss while total position P/L remains combined.
        const pt = parseFloat(priceTarget);
        const plAtTarget = (!isNaN(pt) && pt > 0)
          ? Math.round((
              isOption
                ? legPLAtExpiry(leg, pt)
                : (pt - leg.entryPrice) * (leg.positionType === "long" ? 1 : -1) * leg.quantity
            ) * 100) / 100
          : null;

        // Intrinsic value at target (value per share at expiration)
        let valueAtTarget: number | null = null;
        if (isOption && !isNaN(pt) && pt > 0) {
          const intrinsic = leg.optionType === "call"
            ? Math.max(pt - leg.strikePrice, 0)
            : Math.max(leg.strikePrice - pt, 0);
          valueAtTarget = Math.round(intrinsic * 100) / 100;
        }

        return {
          label,
          ...classifyUpperTailRisk([leg]),
          maxProfit: legMax,
          maxLoss: legMin,
          plAtTarget,
          // Leg metadata for target simulation display
          quantity: leg.quantity,
          positionType: leg.positionType,
          optionType: isOption ? leg.optionType : null,
          strikePrice: isOption ? leg.strikePrice : null,
          expirationDate: isOption ? leg.expirationDate : null,
          premium: isOption ? leg.premium : null,
          valueAtTarget,
        };
      });

      // Total P&L at price target
      const pt = parseFloat(priceTarget);
      let profitAtTarget: number | null = null;
      if (!isNaN(pt) && pt > 0) {
        if (mixedExpiry) {
          profitAtTarget = calculateStrategyProfitLossAtDate(allLegs, pt, {
            daysForward: selectedDaysForward,
            riskFreeRate: DEFAULT_RISK_FREE_RATE,
          }).profitLoss;
        } else {
          profitAtTarget = 0;
          for (const leg of optionLegs) {
            profitAtTarget += legPLAtExpiry(leg, pt);
          }
          for (const leg of stockLegs) {
            const mult = leg.positionType === "long" ? 1 : -1;
            profitAtTarget += (pt - leg.entryPrice) * mult * leg.quantity;
          }
          profitAtTarget = Math.round(profitAtTarget * 100) / 100;
        }
      }

      // Max DTE across all legs (for heatmap date range)
      let maxLegDte = 0;
      for (const leg of legs) {
        const dte = chain.expirations.find(
          (e) => e.expirationDate === leg.contract.expirationDate,
        )?.daysToExpiry ?? fallbackDaysToExpiry(leg.contract.expirationDate);
        if (dte > maxLegDte) maxLegDte = dte;
      }

      // Chance of profit: weighted-average IV across legs, max DTE
      let weightedIV = 0;
      let totalQty = 0;
      for (const leg of optionLegs) {
        weightedIV += leg.impliedVolatility * leg.quantity;
        totalQty += leg.quantity;
      }
      const avgIV = totalQty > 0 ? weightedIV / totalQty : 0.3;
      const probabilityHorizon = mixedExpiry ? selectedDaysForward : maxLegDte;
      const cop = probabilityHorizon > 0
        ? calculateChanceOfProfit(
            analysis,
            breakEvens,
            chain.underlyingPrice,
            avgIV,
            probabilityHorizon / CALENDAR_DAYS_PER_YEAR,
            DEFAULT_RISK_FREE_RATE,
          )
        : null;

      return {
        payoffData: payoff,
        breakEvenPoints: breakEvens,
        maxProfit: mp,
        maxLoss: ml,
        profitAtTarget,
        legSummaries: legSums,
        pricingResult: {
          price: totalPremium,
          greeks: combinedGreeks,
        },
        strategyLegs: allLegs,
        maxDte: maxLegDte,
        chanceOfProfit: cop,
        isUnlimitedProfit: mixedExpiry ? unlimitedProfit : tailRisk.isUnlimitedProfit,
        isUnlimitedLoss: mixedExpiry ? unlimitedLoss : tailRisk.isUnlimitedLoss,
        isMixedExpiry: mixedExpiry,
        selectedExpiryLabel: selectedExpiry?.expirationDate ?? nearestExpiry?.expirationDate ?? latestExpiry?.expirationDate ?? null,
        selectedExpiryApproximate: mixedExpiry && !!selectedExpiry && selectedExpiry.expirationDate !== nearestExpiry?.expirationDate,
        expiryInfo: expiryDetails,
        scenarioOptionLegs: optionLegs,
        scenarioStockLeg: stockLeg
          ? {
              positionType: stockLeg.positionType,
              quantity: stockLeg.quantity,
              entryPrice: stockLeg.entryPrice,
            }
          : null,
        hasUnlimitedUpsideLoss: tailRisk.isUnlimitedLoss,
      };
    }, [chain, legs, stockLeg, priceTarget]);

  // Active-leg editor fields. Built once per render so we can place the
  // editor either at the top of the Position card (desktop) or inline beneath
  // the active leg row (mobile) without duplicating JSX.
  const editorFieldLabel =
    "text-[10px] font-medium text-muted-foreground uppercase tracking-widest";
  const fieldDirection = activeLeg ? (
    <div className="space-y-1">
      <Label className={editorFieldLabel}>Direction</Label>
      <Select
        value={activePositionType}
        onValueChange={(v) => v && handlePositionTypeChange(v as PositionType)}
      >
        <SelectTrigger className="w-full uppercase">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="long">LONG</SelectItem>
          <SelectItem value="short">SHORT</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ) : null;
  const fieldType = activeLeg ? (
    <div className="space-y-1">
      <Label className={editorFieldLabel}>Type</Label>
      <Select
        value={activeOptionType}
        onValueChange={(v) => v && handleOptionTypeChange(v as OptionType)}
      >
        <SelectTrigger className="w-full uppercase">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="call">CALL</SelectItem>
          <SelectItem value="put">PUT</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ) : null;
  const fieldExpiration = activeLeg && chain?.manual ? (
    <label className="block space-y-1">
      <span className={editorFieldLabel}>Expiration</span>
      <input type="date" min={new Date().toISOString().slice(0, 10)}
        className="block h-8 w-full rounded-sm border border-input bg-card px-2 font-mono text-sm"
        value={activeExpiry}
        onChange={event => {
          if (event.target.value && event.target.validity.valid) editActiveLeg({ expirationDate: event.target.value });
        }} />
    </label>
  ) : activeLeg && chain ? (
    <div className="space-y-1">
      <Label className={editorFieldLabel}>Expiration</Label>
      <Select
        value={activeExpiry}
        onValueChange={(v) => v && handleExpiryChange(v)}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select expiry" />
        </SelectTrigger>
        <SelectContent>
          {chain.expirations.map((exp) => (
            <SelectItem key={exp.expirationDate} value={exp.expirationDate}>
              {exp.expirationDate} ({exp.daysToExpiry}d)
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  ) : null;
  const fieldStrike = activeLeg && chain?.manual ? (
    <PriceField label="Strike" value={activeLeg.contract.strikePrice}
      onChange={strikePrice => editActiveLeg({ strikePrice })} />
  ) : activeLeg ? (
    <div className="space-y-1">
      <Label className={editorFieldLabel}>Strike</Label>
      <Select
        value={activeLeg.contract.strikePrice.toString()}
        onValueChange={(v) => v && handleStrikeChange(v)}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select strike" />
        </SelectTrigger>
        <SelectContent>
          {activeContracts.map((c) => (
            <SelectItem key={c.strikePrice} value={c.strikePrice.toString()}>
              ${c.strikePrice.toFixed(2)} {c.inTheMoney ? "ITM" : "OTM"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  ) : null;
  const fieldQty = activeLeg ? (
    <div className="space-y-1">
      <Label className={editorFieldLabel}>Qty</Label>
      <input
        type="text"
        inputMode="numeric"
        value={qtyInput}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "" || /^\d{1,4}$/.test(v)) {
            setQtyInput(v);
            const parsed = parseInt(v);
            if (!isNaN(parsed) && parsed >= 1) {
              handleQuantityChange(parsed);
            }
          }
        }}
        onBlur={() => {
          const parsed = parseInt(qtyInput);
          if (isNaN(parsed) || parsed < 1) {
            setQtyInput("1");
            handleQuantityChange(1);
          } else {
            setQtyInput(String(Math.min(parsed, 9999)));
          }
        }}
        className="flex h-8 w-full items-center rounded-sm border border-input bg-card px-2.5 font-mono text-sm font-medium text-center outline-none appearance-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30 md:w-16 dark:bg-input/30"
      />
    </div>
  ) : null;
  const priceFields = activeLeg && (
    <>
      <PriceField label="Premium" min={0} value={activeLeg.premium}
        onChange={price => editActiveLeg({}, price)} />
      <PriceField label="IV (%)" min={0.01} max={1000} value={(activeLeg.contract.impliedVolatility || 0.3) * 100}
        onChange={value => editActiveLeg({ impliedVolatility: value / 100 })} />
    </>
  );
  const desktopLegEditor = activeLeg ? (
    <div className="hidden flex-wrap items-baseline gap-2 rounded-md border-l-2 border-l-primary pl-3 md:flex">
      {fieldDirection}
      {fieldType}
      {fieldExpiration}
      {fieldStrike}
      {fieldQty}
      {priceFields}
    </div>
  ) : null;
  const mobileLegEditor = activeLeg ? (
    <div className="grid grid-cols-2 gap-2 border-t border-border bg-muted/20 p-2.5 md:hidden">
      {fieldDirection}
      {fieldType}
      <div className="col-span-2">{fieldExpiration}</div>
      {fieldStrike}
      {fieldQty}
      {priceFields}
    </div>
  ) : null;

  return (
    <div className="space-y-3">
      {/* Ticker Search */}
      <Card mobileFlat className="overflow-visible">
        <CardHeader>
          <CardTitle>Underlying</CardTitle>
        </CardHeader>
        <CardContent>
          <TickerSearch onSelect={handleTickerSelect} />
          {!chain?.manual && !manualOpen && (
            <button type="button" className="mt-2 text-xs font-medium underline underline-offset-4"
              onClick={() => {
                request.current?.abort();
                setIsLoadingChain(false);
                setManualTemplate(activeTemplate ?? defaultTemplate);
                setManualOpen(true);
              }}>Enter prices manually</button>
          )}
          {manualOpen && (
            <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              void handleTickerSelect(String(fields.get("ticker")).trim().toUpperCase() || "MANUAL", undefined, Number(fields.get("spot")));
            }}>
              <label className="text-xs">Symbol (optional)
                <input name="ticker" defaultValue={selectedSymbol} maxLength={10} pattern="[a-zA-Z.]+"
                  className="mt-1 block h-8 w-30 rounded border bg-card px-2 font-mono uppercase" />
              </label>
              <label className="text-xs">Stock price ($)
                <input name="spot" type="number" required min="0.01" max="1000000" step="any" inputMode="decimal"
                  defaultValue={chain?.underlyingPrice}
                  className="mt-1 block h-8 w-32 rounded border bg-card px-2 font-mono" />
              </label>
              <button type="submit" className="h-8 rounded bg-primary px-3 text-xs font-medium text-primary-foreground">Build position</button>
            </form>
          )}
          {isLoadingChain && (
            <p className="mt-2 text-xs text-muted-foreground">
              Loading options chain...
            </p>
          )}
          {chainError && (
            <p className="mt-2 text-xs text-red-500">{chainError}</p>
          )}
          {chain && (
            <div className="mt-3 rounded-md border border-border bg-muted/30 px-3 py-2.5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-base font-bold text-foreground">{chain.ticker}</span>
                <span className="font-mono text-base font-semibold text-foreground">
                  ${chain.underlyingPrice.toFixed(2)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {chain.manual ? "Manual inputs" : `${chain.expirations.length} expirations`}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {chain.manual ? "Edit the stock price, strike, dates, premiums and IV below." :
                  chain.modelReferenceDate ? `Massive · Stock close on ${chain.modelReferenceDate}. Limited strikes and dates. Premiums are estimates.` :
                  `${chain.quoteSource === "nasdaq" ? "Nasdaq" : "OptionWatch"} · Quotes delayed by 15 minutes. Midpoints require both bid and ask.`}
                {" "}Model estimates use Black-Scholes with 30% IV when IV is missing. Enter your own premiums to model actual trades.
              </p>
              {chain.manual && (
                <div className="mt-2">
                  <PriceField label="Stock price" value={chain.underlyingPrice} onChange={underlyingPrice => {
                    const next = manualChain(chain.ticker, underlyingPrice);
                    setChain(next);
                    setLegs(prev => prev.map(leg => leg.entered ? leg : {
                      ...leg, premium: getPremium(leg.contract, next, leg.contract.expirationDate, leg.optionType),
                    }));
                  }} />
                </div>
              )}
              {companyName && (
                <p className="mt-0.5 text-xs text-muted-foreground truncate">{companyName}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Empty state — preview the position shape before a ticker is chosen */}
      {!chain && !manualOpen && !isLoadingChain && !chainError && (
        <Card mobileFlat className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Position</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                waiting for ticker
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(() => {
                const tpl = defaultTemplate
                  ? strategyTemplates[defaultTemplate]
                  : null;
                const placeholders = tpl?.legs ?? [
                  {
                    side: defaultPositionType,
                    type: defaultOptionType,
                    strikeOffset: 0,
                    quantity: 1,
                  },
                ];
                const showStock = tpl?.includeStock ?? includeStockLeg;
                return (
                  <>
                    {showStock ? (
                      <div className="flex items-center gap-2 rounded-md border border-dashed border-blue-500/50 bg-blue-500/5 py-2 px-2.5 font-mono text-xs text-muted-foreground md:gap-3 md:py-2.5 md:px-3 md:text-sm">
                        <span className="font-bold text-blue-600/70 dark:text-blue-400/70">
                          SHARES
                        </span>
                        <span className="opacity-60">100 shares</span>
                        <span className="opacity-60">@ $—</span>
                      </div>
                    ) : null}
                    {placeholders.map((leg, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/20 py-2 px-2.5 font-mono text-xs text-muted-foreground md:gap-3 md:py-2.5 md:px-3 md:text-sm"
                      >
                        <span className="w-4 text-center md:w-5">{leg.quantity}</span>
                        <span>x</span>
                        <span
                          className={
                            leg.side === "long"
                              ? "font-bold text-green-600/60 dark:text-green-400/60"
                              : "font-bold text-red-600/60 dark:text-red-400/60"
                          }
                        >
                          {leg.side === "long" ? "BUY" : "SELL"}
                        </span>
                        <span className="font-semibold">
                          {leg.type === "call" ? "CALL" : "PUT"}
                        </span>
                        <span className="opacity-60">$strike</span>
                        <span className="opacity-60">exp</span>
                        <span className="opacity-60">@ $—</span>
                      </div>
                    ))}
                  </>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-ticker-search] input, input[role="combobox"], input[type="text"]',
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    el.focus();
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-border bg-muted/10 py-2.5 text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground transition-colors"
              >
                <span className="font-mono text-base leading-none">+</span>
                <span>Search a ticker above to build the position</span>
              </button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground leading-relaxed">
              Pick any US stock (AAPL, NVDA, TSLA, MSFT…). We&apos;ll pull the
              available option chain, pre-fill the legs for this strategy, and the
              payoff diagram, Greeks, and P/L heatmap all render below.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Template Strip — shown when chain is loaded. On mobile, hide when
          we're already on a strategy-specific page (defaultTemplate set) to
          reduce clutter; desktop keeps it as a quick-switch UI. */}
      {chain && (
        <div className={defaultTemplate ? "hidden md:block" : undefined}>
          <TemplateStrip
            activeTemplate={activeTemplate}
            onSelectTemplate={applyTemplate}
          />
        </div>
      )}

      {/* Position Builder */}
      {chain && (
        <Card mobileFlat>
          <CardHeader>
            <CardTitle>Position</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Editor fields — control the active leg. Top of card on desktop,
                inline beneath the active leg row on mobile (rendered below). */}
            <div onChange={onEdit}>{desktopLegEditor}</div>
            {activeLeg && (
              <p className="text-xs text-muted-foreground">
                Active leg premium · {activeLeg.entered ? "Entered price" : activeLeg.contract.mid > 0 ? "Delayed midpoint" : "Model estimate"}
                {activeLeg.contract.expirationDate < new Date().toISOString().slice(0, 10) && " · Expired contract"}
              </p>
            )}

            {/* Legs list */}
            {legs.length > 0 && (
              <div className="space-y-px rounded-md border border-border overflow-hidden">
                {legs.map((leg, index) => {
                  const isActive = index === activeLegIndex;
                  return (
                  <div
                    key={leg.id}
                    className={`border-l-2 ${
                      isActive
                        ? "border-l-primary bg-primary/5 dark:bg-primary/10"
                        : "border-l-transparent bg-muted/30 hover:bg-muted/50"
                    }`}
                  >
                    <div
                      onClick={() => switchToLeg(index)}
                      className="flex items-center justify-between py-2 pr-2.5 font-mono text-xs cursor-pointer transition-colors md:pr-3 md:text-sm"
                    >
                      <div className="flex items-center gap-1.5 pl-2.5 md:gap-2.5 md:pl-3">
                        <span className="text-muted-foreground w-4 text-center font-medium md:w-5">
                          {leg.quantity}
                        </span>
                        <span className="text-muted-foreground">x</span>
                        <span
                          className={`font-bold ${leg.positionType === "long" ? "text-green-600" : "text-red-600"}`}
                        >
                          {leg.positionType === "long" ? "BUY" : "SELL"}
                        </span>
                        <span className="font-semibold">
                          {leg.optionType === "call" ? "CALL" : "PUT"}
                        </span>
                        <span className="font-medium">${leg.contract.strikePrice.toFixed(2)}</span>
                        <span className="whitespace-nowrap text-muted-foreground">
                          <span className="md:hidden">{shortLegDate(leg.contract.expirationDate)}</span>
                          <span className="hidden md:inline">{leg.contract.expirationDate}</span>
                        </span>
                        <span className="text-muted-foreground">@</span>
                        <span className="font-semibold">
                          ${leg.premium.toFixed(2)}
                        </span>
                      </div>
                      <div className="ml-2 flex items-center gap-2">
                        {!isActive && (
                          <Pencil
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="h-2.5 w-2.5 shrink-0 translate-y-px text-muted-foreground/60"
                          />
                        )}
                        {legs.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeLeg(index);
                            }}
                            className="text-muted-foreground hover:text-red-500 transition-colors text-sm"
                            aria-label="Remove leg"
                          >
                            x
                          </button>
                        )}
                      </div>
                    </div>
                    {isActive && <div onChange={onEdit}>{mobileLegEditor}</div>}
                  </div>
                  );
                })}

              </div>
            )}

            {/* Stock leg */}
            {stockLeg && (
              <div className="rounded-md border border-border overflow-hidden">
                <div className="flex items-center justify-between py-2 px-3 font-mono text-sm bg-blue-500/5 dark:bg-blue-500/10 border-l-2 border-l-blue-500">
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-blue-600 dark:text-blue-400">SHARES</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={stockQtyInput}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "" || /^\d{1,5}$/.test(v)) {
                            setStockQtyInput(v);
                            const parsed = parseInt(v);
                            if (!isNaN(parsed) && parsed >= 1) {
                              setStockLeg((prev) => prev ? { ...prev, quantity: parsed } : prev);
                            }
                          }
                        }}
                        onBlur={() => {
                          const parsed = parseInt(stockQtyInput);
                          if (isNaN(parsed) || parsed < 1) {
                            setStockQtyInput("100");
                            setStockLeg((prev) => prev ? { ...prev, quantity: 100 } : prev);
                          }
                        }}
                        className="h-7 w-16 rounded-sm border border-input bg-transparent px-1.5 font-mono text-sm font-medium text-center outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30"
                      />
                      <span className="text-muted-foreground text-xs">shares</span>
                    </div>
                    <span className="text-muted-foreground">@</span>
                    <div className="flex items-center gap-0.5">
                      <span className="text-muted-foreground">$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={stockPriceInput}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "" || /^\d*\.?\d*$/.test(v)) {
                            setStockPriceInput(v);
                            const parsed = parseFloat(v);
                            if (!isNaN(parsed) && parsed > 0) {
                              setStockLeg((prev) => prev ? { ...prev, entryPrice: parsed } : prev);
                            }
                          }
                        }}
                        onBlur={() => {
                          const parsed = parseFloat(stockPriceInput);
                          if (isNaN(parsed) || parsed <= 0) {
                            const fallback = chain?.underlyingPrice ?? 0;
                            setStockPriceInput(fallback.toFixed(2));
                            setStockLeg((prev) => prev ? { ...prev, entryPrice: fallback } : prev);
                          } else {
                            setStockPriceInput(parsed.toFixed(2));
                          }
                        }}
                        className="h-7 w-20 rounded-sm border border-input bg-transparent px-1.5 font-mono text-sm font-medium text-right outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setStockLeg(null);
                      setStockQtyInput("");
                      setStockPriceInput("");
                    }}
                    className="ml-2 text-muted-foreground hover:text-red-500 transition-colors text-sm"
                    aria-label="Remove shares"
                  >
                    x
                  </button>
                </div>
              </div>
            )}

            {/* Unlimited loss warning */}
            {hasUnlimitedUpsideLoss && (
              <div className="flex items-start gap-2 rounded-md border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-400">
                <span className="font-bold text-sm leading-none mt-px">!</span>
                <span>
                  <span className="font-semibold">Unlimited risk.</span>{" "}
                  This position has uncovered short options — losses are theoretically unlimited.
                </span>
              </div>
            )}

            {/* Action toolbar — icon + label buttons in a single row */}
            {(() => {
              const tradeLegs = legs.map((l) => ({
                option_type: l.optionType,
                position_type: l.positionType,
                strike_price: l.contract.strikePrice,
                premium: l.premium,
                quantity: l.quantity,
                expiration_date: l.contract.expirationDate,
                implied_volatility: l.contract.impliedVolatility || 0.3,
              }));
              const tradeStockLeg = stockLeg ? {
                position_type: stockLeg.positionType,
                quantity: stockLeg.quantity,
                entry_price: stockLeg.entryPrice,
              } : null;
              const showSaveActions = !!chain && legs.length > 0;
              const actionBtn =
                "flex flex-1 min-w-16 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
              return (
                <div className="flex flex-wrap items-stretch gap-1">
                  <button onClick={addLeg} className={actionBtn}>
                    <Plus className="h-4 w-4" />
                    <span className="text-[10px] font-medium">Add leg</span>
                  </button>
                  {!stockLeg && (
                    <button
                      onClick={() => {
                        const price = chain?.underlyingPrice ?? 0;
                        setStockLeg({
                          positionType: "long",
                          quantity: 100,
                          entryPrice: price,
                        });
                        setStockQtyInput("100");
                        setStockPriceInput(price.toFixed(2));
                      }}
                      className={actionBtn}
                    >
                      <TrendingUp className="h-4 w-4" />
                      <span className="text-[10px] font-medium">Add shares</span>
                    </button>
                  )}
                  {showSaveActions && chain && (
                    <>
                      <ShareTradeButton
                        ticker={chain.ticker}
                        underlyingPrice={chain.underlyingPrice}
                        legs={tradeLegs}
                        stockLeg={tradeStockLeg}
                        className="flex-1 min-w-16"
                      />
                      {features.portfolio && (
                        <SavePositionButton
                          ticker={chain.ticker}
                          underlyingPrice={chain.underlyingPrice}
                          legs={tradeLegs}
                          stockLeg={tradeStockLeg}
                          className="flex-1 min-w-16"
                        />
                      )}
                      {features.savedTrades && (
                        <SaveTradeButton
                          ticker={chain.ticker}
                          underlyingPrice={chain.underlyingPrice}
                          legs={tradeLegs}
                          stockLeg={tradeStockLeg}
                          className="flex-1 min-w-16"
                        />
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {/* Price Target */}
            <div className="relative rounded-md border border-dashed border-border p-3 space-y-3">
              {priceTarget && (
                <button
                  onClick={() => setPriceTarget("")}
                  className="absolute right-2 top-2 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Clear
                </button>
              )}
              <div className="flex items-center justify-center gap-2">
                <span
                  title="Recommended — pin your thesis price to see exact P&L there."
                  className="flex h-6 w-6 shrink-0 cursor-help items-center justify-center rounded-full border border-border bg-card"
                >
                  <Image
                    src="/icon-dark.svg"
                    alt=""
                    width={14}
                    height={14}
                    className="invert dark:invert-0"
                  />
                </span>
                <Label className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest shrink-0">
                  Price Target
                </Label>
                <span className="text-sm text-muted-foreground font-mono">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Enter price"
                  value={priceTarget}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "" || /^\d*\.?\d*$/.test(v)) setPriceTarget(v);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="h-8 w-28 shrink-0 rounded-sm border border-input bg-transparent px-2 font-mono text-sm font-medium text-right outline-none placeholder:text-muted-foreground/40 placeholder:font-normal focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30"
                />
              </div>

              {/* Target simulation: show each leg's value & P&L at target */}
              {profitAtTarget !== null && parseFloat(priceTarget) > 0 && (
                <div className="space-y-px rounded-md border border-border overflow-hidden">
                  {legSummaries.map((leg, index) => {
                    const pnl = leg.plAtTarget ?? 0;
                    const pnlColor = pnl > 0
                      ? "text-green-600 dark:text-green-400"
                      : pnl < 0
                        ? "text-red-600 dark:text-red-400"
                        : "text-muted-foreground";
                    return (
                      <div
                        key={index}
                        className={`flex items-center justify-between py-2 px-2.5 font-mono text-xs md:px-3 md:text-sm ${
                          pnl > 0
                            ? "bg-green-500/5 dark:bg-green-500/10"
                            : pnl < 0
                              ? "bg-red-500/5 dark:bg-red-500/10"
                              : "bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 md:gap-2.5">
                          <span className="text-muted-foreground w-4 text-center font-medium md:w-5">
                            {leg.quantity}
                          </span>
                          <span className="text-muted-foreground">x</span>
                          <span
                            className={`font-bold ${leg.positionType === "long" ? "text-green-600" : "text-red-600"}`}
                          >
                            {leg.positionType === "long" ? "BUY" : "SELL"}
                          </span>
                          {leg.optionType && leg.strikePrice !== null && leg.expirationDate ? (
                            <>
                              <span className="font-semibold">
                                {leg.optionType.toUpperCase()}
                              </span>
                              <span className="font-medium">${leg.strikePrice.toFixed(2)}</span>
                              <span className="whitespace-nowrap text-muted-foreground">
                                <span className="md:hidden">{shortLegDate(leg.expirationDate)}</span>
                                <span className="hidden md:inline">{leg.expirationDate}</span>
                              </span>
                            </>
                          ) : (
                            <span className="font-semibold">SHARES</span>
                          )}
                          <span className="text-muted-foreground">@</span>
                          <span className="font-semibold">
                            ${leg.valueAtTarget !== null ? leg.valueAtTarget.toFixed(2) : "—"}
                          </span>
                        </div>
                        <span className={`font-bold tabular-nums ${pnlColor}`}>
                          {pnl >= 0 ? "+" : ""}{formatCurrency(pnl)}
                        </span>
                      </div>
                    );
                  })}
                  {/* Total */}
                  <div className={`flex items-center justify-between py-2 px-3 font-mono text-sm font-bold border-t border-border ${
                    profitAtTarget > 0
                      ? "bg-green-500/10 dark:bg-green-500/15"
                      : profitAtTarget < 0
                        ? "bg-red-500/10 dark:bg-red-500/15"
                        : "bg-muted/30"
                  }`}>
                    <span className="text-muted-foreground">
                      TOTAL at ${parseFloat(priceTarget).toFixed(2)}
                    </span>
                    <span className={
                      profitAtTarget > 0
                        ? "text-green-600 dark:text-green-400"
                        : profitAtTarget < 0
                          ? "text-red-600 dark:text-red-400"
                          : "text-muted-foreground"
                    }>
                      {profitAtTarget >= 0 ? "+" : ""}{formatCurrency(profitAtTarget)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Strategy Visualizer — tabbed Payoff / Time / Heatmap */}
      {(() => {
        if (!chain || !payoffData) return null;
        const advancedAvailable = !isMixedExpiry && strategyLegs.length > 0 && maxDte > 0;
        const effectiveView = advancedAvailable ? chartView : "payoff";
        const tabs: { id: "payoff" | "timeline" | "heatmap"; label: string }[] = [
          { id: "payoff", label: "At expiration" },
          { id: "heatmap", label: "Price × date" },
          { id: "timeline", label: "Over time" },
        ];
        return (
          <Card mobileFlat>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                {advancedAvailable ? (
                  <div
                    role="tablist"
                    aria-label="Strategy chart view"
                    className="inline-flex items-center rounded-md border border-border bg-muted/30 p-0.5"
                  >
                    {tabs.map((tab) => {
                      const active = effectiveView === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setChartView(tab.id)}
                          className={
                            "rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors " +
                            (active
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground")
                          }
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <CardTitle>
                    {isMixedExpiry ? "Front-Expiry Decision View" : "Payoff at Expiration"}
                    {legs.length > 1 && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        ({legs.length} legs)
                      </span>
                    )}
                  </CardTitle>
                )}
                {advancedAvailable && (
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {legs.length > 1 ? `${legs.length} legs · ` : ""}
                    {maxDte} DTE
                  </span>
                )}
              </div>
              {isMixedExpiry && (
                <p className="text-xs text-muted-foreground">
                  {selectedExpiryLabel} is shown as the exact front-expiry decision point. Later expiries depend on what happens here, so use the Scenario Path below to model carry-forward outcomes.
                </p>
              )}
            </CardHeader>
            <CardContent>
              {effectiveView === "payoff" && (
                <PayoffDiagram
                  data={payoffData}
                  breakEvenPoints={breakEvenPoints}
                  currentPrice={chain.underlyingPrice}
                  priceAxisLabel={isMixedExpiry ? `Underlying Price on ${selectedExpiryLabel}` : undefined}
                />
              )}
              {effectiveView === "timeline" && (
                <TimeSlider
                  legs={strategyLegs}
                  currentPrice={chain.underlyingPrice}
                  daysToExpiry={maxDte}
                />
              )}
              {effectiveView === "heatmap" && (
                <PnLHeatmap
                  legs={strategyLegs}
                  currentPrice={chain.underlyingPrice}
                  daysToExpiry={maxDte}
                />
              )}
            </CardContent>
          </Card>
        );
      })()}

      {isMixedExpiry && chain && (
        <MixedExpiryScenarioPanel
          optionLegs={scenarioOptionLegs}
          stockLeg={scenarioStockLeg}
          expiryInfo={expiryInfo}
          currentPrice={chain.underlyingPrice}
        />
      )}

      {/* Greeks & Summary */}
      {pricingResult && (
        <GreeksDisplay
          greeks={pricingResult.greeks}
          contractPrice={pricingResult.price}
          breakEvenPoints={breakEvenPoints}
          underlyingPrice={chain!.underlyingPrice}
          maxProfit={maxProfit}
          maxLoss={maxLoss}
          profitAtTarget={profitAtTarget}
          priceTarget={parseFloat(priceTarget) || null}
          legSummaries={legSummaries}
          chanceOfProfit={chanceOfProfit}
          isUnlimitedProfit={isUnlimitedProfit}
          isUnlimitedLoss={isUnlimitedLoss}
          mixedExpiry={isMixedExpiry}
          summaryDateLabel={selectedExpiryLabel}
          summaryApproximate={selectedExpiryApproximate}
        />
      )}

      {/* Max Pain (Nerd-gated) */}
      {features.pricing && chain && !chain.manual && !chain.modelReferenceDate && chain.expirations.length > 0 && (
        <NerdGate
          feature="Max Pain"
          preview={<MaxPainDisplay expirations={mockMaxPainExpirations} currentPrice={175.50} />}
        >
          <MaxPainDisplay
            expirations={chain.expirations}
            currentPrice={chain.underlyingPrice}
            defaultExpiry={legs.length > 0 ? legs[0].contract.expirationDate : undefined}
          />
        </NerdGate>
      )}
    </div>
  );
}
