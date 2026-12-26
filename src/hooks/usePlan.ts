"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import type { Plan } from "@/lib/supabase/types";

interface UsePlanReturn {
  plan: Plan;
  loading: boolean;
  isNerd: boolean;
  isCasual: boolean;
  refresh: () => void;
}

/**
 * The signed-in user's plan.
 *
 * `loading` stays true until we genuinely know the answer — while auth is
 * resolving, and then while the first plan read is in flight. Callers gating
 * paid surfaces must render neither side until it clears: defaulting to
 * "casual" too early flashes a paywall at a subscriber, and defaulting the
 * other way leaks paid content to everyone else.
 */
export function usePlan(): UsePlanReturn {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<{ id: string; plan: Plan } | null>(null);
  const planLoaded = profile?.id === user?.id;
  const plan = profile && planLoaded ? profile.plan : "casual";

  const readPlan = useCallback(
    (signal?: { cancelled: boolean }) => {
      if (!user) return;
      const supabase = createClient();
      void supabase
        .from("profiles")
        .select("plan")
        .eq("id", user.id)
        .single()
        .then(({ data }: { data: { plan: string } | null }) => {
          if (signal?.cancelled) return;
          setProfile({ id: user.id, plan: data?.plan === "nerd" ? "nerd" : "casual" });
        });
    },
    [user],
  );

  useEffect(() => {
    if (!user) return;
    const signal = { cancelled: false };
    readPlan(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [user, readPlan]);

  // Re-read when the tab regains focus, e.g. returning from Stripe checkout.
  // Deliberately does not reset planLoaded — the known plan keeps rendering
  // while the refresh is in flight rather than flashing back to a gate.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && user) readPlan();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [readPlan, user]);

  const loading = authLoading || (!!user && !planLoaded);

  return {
    plan: user ? plan : "casual",
    loading,
    isNerd: !!user && plan === "nerd",
    isCasual: !user || plan === "casual",
    refresh: () => readPlan(),
  };
}
