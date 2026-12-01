import "server-only";
import { Resend } from "resend";
import { buildContactEmail, type ContactEmail } from "@/lib/contact/email";
import type { ContactMessage } from "@/lib/contact/validation";

/** The shop's Register365 mailbox. Kept server side so it isn't in the page for scrapers. */
const CONTACT_INBOX = "gary@barronsports.ie";

/** Sent from the domain verified in Resend; replies go to the visitor (replyTo). */
const CONTACT_FROM = "Barron Sports website <website@barronsports.ie>";

let client: Resend | null = null;

/**
 * Resend client, created on first use so builds work without the key.
 * Returns null when RESEND_API_KEY isn't set (the Vercel Marketplace integration adds it).
 */
function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  client ??= new Resend(key);
  return client;
}

/**
 * How contact emails go out:
 * - "resend": RESEND_API_KEY is set, so messages are really sent.
 * - "preview": local `npm run dev` without a key. Nothing is sent; the email is printed
 *   in the terminal and saved to `documents/contact-outbox/` (gitignored) for checking.
 * - "off": deployed without a key, so the form tells visitors to call instead.
 */
export function contactEmailMode(): "resend" | "preview" | "off" {
  if (process.env.RESEND_API_KEY) return "resend";
  return process.env.NODE_ENV === "development" ? "preview" : "off";
}

/** Emails a contact form message to the shop. Throws if Resend rejects it. */
export async function sendContactEmail(message: ContactMessage) {
  const email = {
    from: CONTACT_FROM,
    to: CONTACT_INBOX,
    replyTo: `${message.name} <${message.email}>`,
    ...buildContactEmail(message),
  };

  if (contactEmailMode() === "preview") {
    await savePreview(email);
    return;
  }

  const resend = getResend();
  if (!resend) throw new Error("RESEND_API_KEY is not set.");
  const { error } = await resend.emails.send(email);
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}

type OutgoingEmail = ContactEmail & { from: string; to: string; replyTo: string };

/**
 * Local test mode: instead of sending, save the email to `documents/contact-outbox/`
 * (an .html file to open in a browser, and a .txt with the plain-text version) and
 * print the plain text in the terminal.
 */
async function savePreview(email: OutgoingEmail) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const headers = [
    `From: ${email.from}`,
    `To: ${email.to}`,
    `Reply-To: ${email.replyTo}`,
    `Subject: ${email.subject}`,
  ].join("\n");
  const folder = path.join(process.cwd(), "documents", "contact-outbox");
  await mkdir(folder, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const slug = email.subject
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // Seán → sean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  const base = path.join(folder, `${stamp}-${slug}`);
  await writeFile(`${base}.html`, email.html, "utf8");
  await writeFile(`${base}.txt`, `${headers}\n\n${email.text}\n`, "utf8");
  console.log(`\n[contact preview] Not sent (no RESEND_API_KEY). Saved ${base}.html\n\n${headers}\n\n${email.text}\n`);
}
