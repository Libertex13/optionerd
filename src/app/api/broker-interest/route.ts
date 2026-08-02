import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/broker-interest — record which broker someone wants supported.
 *
 * Open to signed-out visitors, since the point is to size demand before the
 * integration exists. Signed-in users get one row that later submissions
 * update, so a change of mind replaces rather than double-counts.
 */
export async function POST(request: Request) {
  let body: { broker?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const broker = (body.broker || "").trim();
  const email = (body.email || "").trim();

  if (!broker || broker.length > 80) {
    return NextResponse.json({ error: "Pick a broker" }, { status: 400 });
  }
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) {
    return NextResponse.json({ error: "That email doesn't look right" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const row = {
    broker,
    email: email || null,
    user_id: user?.id ?? null,
  };

  // Signed-in users have a unique index on user_id, so upsert lets them revise.
  const { error } = user
    ? await supabase.from("broker_interest").upsert(row, { onConflict: "user_id" })
    : await supabase.from("broker_interest").insert(row);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
