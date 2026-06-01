import { Snaptrade } from "snaptrade-typescript-sdk";

export type SnapTradeEnv = "test" | "prod";

/**
 * Which SnapTrade client this server is signing requests with.
 * Persisted on snaptrade_users rows so we can detect cross-env mismatches.
 */
export function getSnapTradeEnv(): SnapTradeEnv {
  return process.env.NODE_ENV === "production" ? "prod" : "test";
}

let cached: Snaptrade | null = null;

/**
 * Returns a memoized SnapTrade SDK client.
 * Server-side only — never import from "use client" files.
 */
export function getSnapTrade(): Snaptrade {
  if (cached) return cached;

  const isProd = process.env.NODE_ENV === "production";

  const clientId = isProd
    ? process.env.SNAPTRADE_CLIENT_ID_COMMERCIAL_PROD ??
      process.env.SNAPTRADE_CLIENT_ID
    : process.env.SNAPTRADE_CLIENT_ID_COMMERCIAL_TEST ??
      process.env.SNAPTRADE_CLIENT_ID;

  const consumerKey = isProd
    ? process.env.SNAPTRADE_CONSUMER_KEY_COMMERCIAL_PROD ??
      process.env.SNAPTRADE_CONSUMER_KEY
    : process.env.SNAPTRADE_CONSUMER_KEY_COMMERCIAL_TEST ??
      process.env.SNAPTRADE_CONSUMER_KEY;

  if (!clientId || !consumerKey) {
    throw new Error(
      `SnapTrade env vars missing for ${isProd ? "production" : "development"}: ` +
        `set SNAPTRADE_CLIENT_ID_COMMERCIAL_${isProd ? "PROD" : "TEST"} + ` +
        `SNAPTRADE_CONSUMER_KEY_COMMERCIAL_${isProd ? "PROD" : "TEST"}`,
    );
  }

  cached = new Snaptrade({
    clientId,
    consumerKey,
  });

  return cached;
}
