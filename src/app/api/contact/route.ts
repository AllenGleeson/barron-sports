import { contactEmailMode, sendContactEmail } from "@/lib/contact/server";
import { MIN_FILL_MS, parseContactMessage } from "@/lib/contact/validation";

/** Messages allowed per visitor (by IP) in each window, per server instance. */
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const recentSends = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (recentSends.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  const limited = recent.length >= RATE_LIMIT;
  if (!limited) recent.push(now);
  recentSends.set(ip, recent);
  return limited;
}

/** Sends a contact form message to the shop's inbox through Resend. */
export async function POST(request: Request) {
  const mode = contactEmailMode();
  if (mode === "off") {
    return Response.json({ error: "The contact form isn't set up yet. Please call us." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 400 });
  }

  // Bots fill the hidden "website" field or submit instantly. Pretend it worked.
  const startedAt = Number(body.startedAt);
  if (body.website || !Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) {
    return Response.json({ ok: true });
  }

  const parsed = parseContactMessage(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // No limit in local preview, so the form can be tested repeatedly.
  if (mode !== "preview" && rateLimited(ip)) {
    return Response.json(
      { error: "You've sent a few messages already. Please call us instead." },
      { status: 429 },
    );
  }

  try {
    await sendContactEmail(parsed.value);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Contact email failed", error);
    return Response.json(
      { error: "We couldn't send your message. Please try again or call us." },
      { status: 502 },
    );
  }
}
