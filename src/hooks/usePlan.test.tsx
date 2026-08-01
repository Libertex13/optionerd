// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

/**
 * The contract these protect: `loading` must stay true until the plan is
 * genuinely known. It previously initialised to false with plan defaulting to
 * "casual", so a subscriber's first render looked like a free user and flashed
 * the paywall before the profile read landed.
 */

const authState = {
  user: null as { id: string } | null,
  loading: true,
};

/** Resolves the profile read only when the test says so. */
let resolveProfile: (plan: string | null) => void;
let profileRead: Promise<{ data: { plan: string } | null }>;

function armProfileRead() {
  profileRead = new Promise((resolve) => {
    resolveProfile = (plan) =>
      resolve({ data: plan === null ? null : { plan } });
  });
}

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => profileRead,
        }),
      }),
    }),
  }),
}));

import { usePlan } from "./usePlan";

beforeEach(() => {
  armProfileRead();
  authState.user = null;
  authState.loading = true;
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("usePlan — loading contract", () => {
  it("is loading while auth is still resolving", () => {
    const { result } = renderHook(() => usePlan());

    expect(result.current.loading).toBe(true);
    expect(result.current.isNerd).toBe(false);
  });

  it("stays loading after auth resolves until the plan read lands", async () => {
    authState.user = { id: "u1" };
    authState.loading = false;

    const { result } = renderHook(() => usePlan());

    // The read has not resolved, so the answer is not known yet.
    expect(result.current.loading).toBe(true);
    expect(result.current.isNerd).toBe(false);

    resolveProfile("nerd");
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isNerd).toBe(true);
  });

  it("reports a casual subscriber once the read lands", async () => {
    authState.user = { id: "u2" };
    authState.loading = false;

    const { result } = renderHook(() => usePlan());
    resolveProfile("casual");

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isNerd).toBe(false);
    expect(result.current.isCasual).toBe(true);
  });

  it("treats a missing profile row as casual rather than pending", async () => {
    authState.user = { id: "u3" };
    authState.loading = false;

    const { result } = renderHook(() => usePlan());
    resolveProfile(null);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isCasual).toBe(true);
  });

  it("settles immediately for a signed-out visitor", () => {
    authState.user = null;
    authState.loading = false;

    const { result } = renderHook(() => usePlan());

    // Signed out is a known answer, not a pending one.
    expect(result.current.loading).toBe(false);
    expect(result.current.isCasual).toBe(true);
    expect(result.current.isNerd).toBe(false);
  });
});
