import "server-only";
import { createHmac } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Messages one visitor (by IP) can send in each window. */
export const CONTACT_RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;
/** Rows older than this are deleted, so the table stays small and nothing lingers. */
const KEEP_MS = 24 * 60 * 60 * 1000;

const TABLE = "contact_sends";

/**
 * A keyed hash of the IP, so the table never holds real addresses. Keyed with the
 * Supabase secret key (server only), so the hashes can't be reversed by guessing IPs.
 */
function hashIp(ip: string, secret: string) {
  return createHmac("sha256", secret).update(`contact:${ip}`).digest("hex");
}

/**
 * Checks the visitor's sends in the last hour (in Supabase, so every server instance
 * sees the same count) and records this one if it's allowed. Returns true when the
 * visitor has hit the limit.
 *
 * If Supabase isn't configured or doesn't answer, the message is allowed: losing a
 * customer's enquiry is worse than missing a spam check.
 */
export async function contactRateLimited(ip: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!supabase || !secret) return false;

  const ipHash = hashIp(ip, secret);
  const now = Date.now();
  try {
    const { count, error } = await supabase
      .from(TABLE)
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(now - RATE_WINDOW_MS).toISOString());
    if (error) throw error;
    if ((count ?? 0) >= CONTACT_RATE_LIMIT) return true;

    const [insert, cleanup] = await Promise.all([
      supabase.from(TABLE).insert({ ip_hash: ipHash }),
      supabase.from(TABLE).delete().lt("created_at", new Date(now - KEEP_MS).toISOString()),
    ]);
    if (insert.error) throw insert.error;
    if (cleanup.error) console.error("Contact rate limit cleanup failed", cleanup.error);
    return false;
  } catch (error) {
    console.error("Contact rate limit check failed; allowing the message", error);
    return false;
  }
}
