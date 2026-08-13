# AGENTS.md — optionerd.com

> Single source of truth for agent instructions in this repo, model-agnostic. `CLAUDE.md` just imports this file — edit here only.

## Project Overview

**optionerd.com** is a free, high-quality options strategy calculator and visualization tool. The goal is to build the best free options calculator on the internet — better UX, better education, better multi-leg support than OPC (optionsprofitcalculator.com) and OptionStrat.

The product is built by an ITPM-trained options trader who actually uses these tools daily. That domain expertise is the moat — this isn't a generic calculator, it's built by someone who knows what a ratio calendar spread is and why the Greeks display on OPC is insufficient for multi-leg positions.

### Brand
- **Primary domain**: optionerd.com
- **Brand name**: optioNerd / optionerd
- **Redirect domains**: optionspro.fit → optionerd.com, optionsprofitcalc.org → optionerd.com
- **Tone**: Smart, nerdy, approachable. Finance expertise without the corporate feel. Think "the friend who actually understands options and explains them clearly."

### Business Model
- Free tool — deep, genuinely useful, no crippled free tier
- Monetization will evolve over time (ads, freemium, premium features, affiliate placements where contextually useful). Before paid traffic, follow `docs/pre-ads-launch-checklist.md`.
- SEO is the primary growth channel — every page should be optimized for a specific keyword cluster
- Paid Google Ads will supplement organic traffic (near-zero competition on these keywords)

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict mode) |
| UI | shadcn/ui + Tailwind CSS v4 |
| Data Provider | Massive.com Starter plan (formerly Polygon.io) — options chain data, Greeks, IV, delayed quotes |
| Pricing Engine | Client-side Black-Scholes/binomial model in TypeScript for simulations and payoff diagrams |
| Database | Supabase (Postgres) — for saved strategies, user data, email capture (future) |
| Auth | Supabase Auth (set up but not enforced for MVP — no login required to use the calculator) |
| Deployment | Vercel Pro |
| Package Manager | pnpm |
| Charting | Recharts or Lightweight Charts (TBD — pick whichever gives better payoff diagrams) |
| Repo | GitHub (use `gh` CLI to create and push) |

---

## Repository Setup

Create the GitHub repo using the CLI:
```bash
gh repo create optionerd --public --description "Options strategy calculator and visualization tool" --clone
```

Initialize with:
```bash
pnpm create next-app@latest optionerd --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
```

Then add dependencies:
```bash
pnpm add @supabase/supabase-js recharts
pnpm dlx shadcn@latest init
```

---

## Project Structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout with metadata, fonts, analytics
│   ├── page.tsx                # Landing page / main calculator
│   ├── calculator/
│   │   ├── page.tsx            # Full calculator view
│   │   └── [strategy]/
│   │       └── page.tsx        # Strategy-specific pages (SEO landing pages)
│   ├── learn/
│   │   └── [slug]/
│   │       └── page.tsx        # Educational content pages (SEO)
│   └── api/
│       └── options/
│           └── route.ts        # Proxy for Massive API (server-side, protects API key)
├── components/
│   ├── ui/                     # shadcn/ui components
│   ├── calculator/
│   │   ├── StrategySelector.tsx
│   │   ├── OptionLegInput.tsx
│   │   ├── PayoffDiagram.tsx
│   │   ├── GreeksDisplay.tsx
│   │   ├── ProbabilityChart.tsx
│   │   └── TickerSearch.tsx
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   └── SEOHead.tsx
│   └── shared/
│       └── ... common components
├── lib/
│   ├── pricing/
│   │   ├── black-scholes.ts    # Black-Scholes pricing model
│   │   ├── greeks.ts           # Greeks calculation (delta, gamma, theta, vega, rho)
│   │   ├── implied-vol.ts      # IV solver (Newton-Raphson)
│   │   └── payoff.ts           # Payoff diagram data generation for multi-leg strategies
│   ├── massive/
│   │   ├── client.ts           # Massive API client wrapper
│   │   ├── options-chain.ts    # Fetch and normalize option chain data
│   │   └── types.ts            # Massive API response types
│   ├── strategies/
│   │   ├── definitions.ts      # Strategy definitions (legs, descriptions, use cases)
│   │   ├── templates.ts        # Pre-built strategy templates
│   │   └── types.ts            # Strategy types
│   ├── supabase/
│   │   ├── client.ts           # Supabase browser client
│   │   └── server.ts           # Supabase server client
│   └── utils/
│       ├── formatting.ts       # Number, currency, percentage formatting
│       └── constants.ts        # App-wide constants
├── hooks/
│   ├── useOptionChain.ts       # Fetch + cache option chain
│   ├── usePayoffCalculation.ts # Client-side payoff computation
│   └── useStrategy.ts          # Strategy state management
└── types/
    ├── options.ts              # Core option types (Call/Put, Leg, Strategy)
    └── market.ts               # Market data types
```

---

## MVP Scope — Phase 1

The goal is to get a **single functional page live on Vercel** as fast as possible so Google starts indexing. Ship ugly, ship fast, iterate.

### What ships in Phase 1:
1. **Landing page** at `/` — hero section explaining what optioNerd is, with the calculator embedded or linked
2. **Single-leg calculator** — user enters ticker, selects a call or put from the chain, sees:
   - Current option price (from Massive API)
   - Payoff diagram at expiration
   - Greeks (delta, gamma, theta, vega)
   - Break-even price
   - P&L at various underlying prices
3. **Ticker search** — autocomplete search for US equity tickers
4. **Basic SEO pages** — at minimum, generate static pages for:
   - `/calculator/long-call` — "Long Call Calculator"
   - `/calculator/long-put` — "Long Put Calculator"
   - `/calculator/covered-call` — "Covered Call Calculator"
   - These are the highest-volume, lowest-KD keywords in the cluster

### What does NOT ship in Phase 1:
- Multi-leg strategy builder
- User accounts / authentication
- Saved strategies
- Premium features
- Email capture
- Ads

---

## Phase 2 (weeks 3-6)

- Multi-leg strategies: spreads (vertical, calendar, diagonal), iron condors, butterflies, straddles/strangles
- Interactive payoff diagram with time slider (P&L at different dates before expiry)
- Strategy template selector ("I'm bullish" → suggests long call, bull call spread, etc.)
- SEO pages for every strategy: `/calculator/iron-condor`, `/calculator/bull-call-spread`, etc.
- Each strategy page includes educational content explaining when/why to use it

---

## Phase 3 (months 2-4)

- Full strategy builder (add arbitrary legs)
- Probability of profit analysis
- Greeks over time visualization
- IV rank / IV percentile context
- Email list capture
- Explore monetization (AdSense, premium features)

---

## Search & Distribution Strategy

This was initially conceived as an SEO-first product, and search visibility is still worth considering in architectural decisions — but the primary channel is an open question, not a settled one. Paid acquisition, community, and non-Google search are all live alternatives. See **Market & Constraint Model** below for what's been learned about channel viability; treat that section as the current read and this one as the original plan.

### Target Keywords:
The original keyword thesis centred on buyer-side calculator terms — "options profit calculator" and "options calculator" as long-term head terms, with strategy-specific calculator pages ("option value calculator", "covered call option calculator", "iron condor calculator", "credit spread calculator") as nearer-term targets. That cluster may still be worth owning, but volumes, difficulty, and the assumption that these terms represent the addressable market should all be re-checked before committing effort. Pull fresh numbers rather than trusting any figure recorded here.

### SEO Implementation:
These practices are worth following for whatever pages get built, regardless of which channel ends up primary:
- Each strategy calculator page targets a specific keyword
- URL structure: `/calculator/[strategy-slug]`
- Each page has unique `<title>`, `<meta description>`, `<h1>` optimized for its target keyword
- Include educational content on each page (not just a tool) — explain the strategy, when to use it, max profit/loss, break-even formula
- Add JSON-LD structured data (WebApplication, FAQPage schemas)
- Internal linking between related strategies
- Sitemap.xml and robots.txt configured properly
- OG images for social sharing (auto-generated per strategy)

---

## Pricing Engine Specification

### Black-Scholes Model (client-side TypeScript)
Implement the standard Black-Scholes formula for European options:
- `d1 = (ln(S/K) + (r + σ²/2) * T) / (σ * √T)`
- `d2 = d1 - σ * √T`
- Call price: `S * N(d1) - K * e^(-rT) * N(d2)`
- Put price: `K * e^(-rT) * N(-d2) - S * N(-d1)`

Where: S = spot price, K = strike, r = risk-free rate, σ = volatility, T = time to expiry in years, N() = cumulative normal distribution.

### Greeks:
- **Delta**: ∂V/∂S — Call: N(d1), Put: N(d1) - 1
- **Gamma**: ∂²V/∂S² — N'(d1) / (S * σ * √T)
- **Theta**: ∂V/∂T — (see standard formula, express as daily decay)
- **Vega**: ∂V/∂σ — S * N'(d1) * √T (express per 1% IV change)
- **Rho**: ∂V/∂r — K * T * e^(-rT) * N(d2) for calls

### Implied Volatility Solver:
Use Newton-Raphson iteration to solve for IV given market price:
- Start with initial guess σ₀ = 0.3
- Iterate: σ_{n+1} = σ_n - (BS(σ_n) - market_price) / vega(σ_n)
- Converge when |BS(σ_n) - market_price| < 0.001
- Max 100 iterations, fallback to bisection if Newton-Raphson fails

### Payoff Diagram Generation:
For each strategy (collection of legs):
- Generate array of underlying prices from -50% to +100% of current price
- For each price point, calculate P&L for each leg at expiration
- Sum all legs for total strategy P&L
- Include break-even points, max profit, max loss
- For pre-expiry analysis: use Black-Scholes to estimate option value at future date/price

---

## Massive API Integration

The Massive API is the rebranded Polygon.io. Verify current base URL and endpoint structure from Massive docs before implementing.

### Endpoints needed for MVP:
- **Ticker search**: Search for US equity tickers by name/symbol
- **Option chain**: Snapshot of all option contracts for an underlying ticker
- **Option quote**: Individual contract details (price, Greeks, IV, volume, OI)
- **Stock quote**: Current underlying price for the ticker

### API Key Protection:
- NEVER expose the Massive API key on the client
- All API calls go through Next.js API routes (`/api/options/...`)
- Server-side route fetches from Massive, returns normalized data to client
- Cache responses with appropriate TTL (15-min delayed data, cache for 5 min)

### Environment Variables:
```
MASSIVE_API_KEY=xxx
NEXT_PUBLIC_SUPABASE_URL=xxx
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_ROLE_KEY=xxx
```

---

## Design Direction

### Visual Identity:
- **Aesthetic**: Dark mode primary (finance tool convention), with light mode support
- **Personality**: Nerdy, precise, clean. Not corporate. Think "developer tool meets finance."
- **Typography**: Monospace for numbers/data (JetBrains Mono or similar), clean sans-serif for UI text
- **Color palette**: TBD (pending logo/branding work) — avoid the typical finance blue/green. Stand out.
- **Charts**: Clean, interactive, responsive. Payoff diagrams should be the hero visual.

### UX Principles:
- Calculator should be usable without creating an account
- No popups, no gate, no friction — the tool just works
- Mobile-responsive (significant mobile traffic for finance tools)
- Fast — client-side calculations mean instant feedback as user adjusts parameters
- Educational — every strategy page teaches, not just calculates

---

## Code Style & Conventions

- TypeScript strict mode, no `any` types
- Functional components with hooks only
- Named exports (no default exports except pages)
- Use `@/` path alias for all imports
- Colocate component styles with components (Tailwind classes)
- Server components by default, `"use client"` only when needed
- Error boundaries around API-dependent components
- Descriptive variable names — `annualizedVolatility` not `vol`, `strikePrice` not `k`
- All financial calculations in `lib/pricing/` — keep components pure display logic
- Test pricing functions (Black-Scholes, Greeks) against known values
- Prefer canonical Tailwind spacing/sizing tokens over arbitrary values. On the v4 scale 1 unit = 0.25rem = 4px, so `h-[380px]` → `h-95`, `h-[3px]` → `h-0.75`, `w-[32px]` → `w-8`. Only reach for arbitrary values when no canonical token lines up exactly.

---

## Git Conventions

- Commit messages: conventional commits (`feat:`, `fix:`, `chore:`, `docs:`)
- **NEVER add "Co-Authored-By" or any AI attribution to commit messages**
- Branch from `main` for features: `feat/payoff-diagram`, `feat/ticker-search`
- No direct pushes to `main` — use PRs even when solo (builds good habits)
- Keep commits atomic and focused

---

## Key Files to Create First

In order of priority:
1. `src/lib/pricing/black-scholes.ts` — the core pricing engine
2. `src/lib/pricing/greeks.ts` — Greeks calculations
3. `src/lib/pricing/payoff.ts` — payoff diagram data generator
4. `src/app/api/options/chain/route.ts` — Massive API proxy
5. `src/components/calculator/PayoffDiagram.tsx` — the hero visualization
6. `src/components/calculator/OptionLegInput.tsx` — input form for a single leg
7. `src/app/page.tsx` — landing page with embedded calculator
8. `src/app/calculator/[strategy]/page.tsx` — strategy-specific SEO pages

---

## Market & Constraint Model

Structural facts about how this market and its data supply chain work. Written to stay true — no prices, competitor names, or traffic figures, so this section should not need routine updating.

### Options data economics
- Real-time US options quotes are gated by **OPRA per-subscriber licensing**, not by vendor pricing. The feed itself is affordable; the per-user display fees and the monthly user-reporting obligation are not. A consumer product showing real-time quotes carries a four-figure monthly floor before its first user.
- Data delayed 15+ minutes is **exempt from OPRA per-user fees**. This is why nearly every consumer options tool is delayed. Delayed is the correct tier here — not a compromise.
- The expensive field is the **quote (bid/ask)**, not the greeks. Cheap vendor tiers routinely sell delayed greeks and IV while withholding quotes entirely, jumping straight from "not included" to real-time. Always verify quote availability per tier before assuming a plan is usable.
- **The bid is the product** for a premium seller. Any yield or return figure derived from last-trade or theoretical value is fiction on illiquid contracts — which is most contracts.
- Most option contracts don't trade every day, so last-trade prices look stale even on a healthy feed. Never build seller-facing numbers on last trade.

### Cost structure determines product shape
- **Position trackers** borrow each user's own broker entitlement via broker sync. Marginal data cost per user is near zero and there is no OPRA exposure. This is why that category is cheap and crowded.
- **Screeners** must license market-wide data with no user entitlement to borrow. That cost is why they are priced several times higher. The price gap between the two categories is a cost-structure difference, not a willingness-to-pay difference.
- Any market-wide scan should run against a **bounded universe of liquid optionable names**, not the full market. Full-market scanning is the expensive, rate-limit-fragile path, and the restriction is invisible to users.

### Demand and channel
- Search demand follows **outcomes, not mechanisms**. People search for income, not for the name of a tool category. Tool-category keyword volume measures how many people know the category's name — not how large the audience is.
- **Free-calculator intent and paying intent are different populations.** High-volume calculator traffic skews toward people who want a free tool; the terms signalling willingness to pay carry little volume. A paid product needs a bridge between the two, not a better keyword.
- Google is structurally hostile to young, low-authority finance (YMYL) domains and can remove hard-won traction in a single core update. **Do not build a plan whose survival depends on Google.**
- Bing/DuckDuckGo/Yahoo and AI assistants are a proven, far less contested channel in this niche. Treat them as the baseline and Google as upside.

### The one validated pattern
Take income data that official sources present in scattered or awkward form, organize it around a **recurring calendar event**, and rank where competition is thin. This produces returning, date-driven traffic. Prefer product ideas that share this shape.

### Positioning guardrails
- The moat is **judgment, not feature count**. Bookkeeping — recording what already happened — is commoditized. Decisions (what to do, and when) are not.
- Build for the developer's own trading, but every feature must pass *"would another premium seller pay for this?"* Building for oneself is a valid hedge against uncertain demand; it is not a substitute for validation.
- **Data correctness is existential, not polish.** In a finance tool a wrong number churns a user before the first invoice — so paid traffic must never point at a surface whose numbers aren't trustworthy.

---

## Important Context

- The developer (Nacho) is a Senior Software Engineer experienced with TypeScript, React, and Next.js
- He is also an ITPM-trained options trader — he understands the domain deeply
- The competitive landscape: OPC (optionsprofitcalculator.com, AS 35) is #1 but old and ugly. OptionStrat (AS 32) is better but freemium-gated. Neither has strong paid ad presence.
- SEO data shows 106K monthly search volume across the cluster, with near-zero Google Ads competition
- Sites with AS 2-6 and near-zero backlinks are already appearing in SERPs for these terms — Google rewards good tool pages in this niche
- Speed to market matters — get indexed, start building authority, iterate the product
