/**
 * Sends realistic test enquiries to the contact form API, to check the emails the shop
 * receives. Run it against the local dev server (`npm run dev`) without RESEND_API_KEY,
 * and nothing is sent: each email is saved to `documents/contact-outbox/` (open the
 * .html files in a browser).
 *
 *   npm run contact:test                 # all messages
 *   npm run contact:test -- --only=3     # just message 3
 *
 * Point it elsewhere with CONTACT_TEST_URL. Don't run it against the live site once
 * Resend is set up: every message would really be emailed to the shop.
 */
import type { ContactMessage } from "@/lib/contact/validation";

const BASE_URL = process.env.CONTACT_TEST_URL ?? "http://localhost:3000";

const MESSAGES: (ContactMessage & { note: string })[] = [
  {
    note: "Short, everyday stock question",
    name: "Michael Hogan",
    email: "michael.hogan@example.ie",
    subject: "Stock or availability",
    message: "Hi, do you have the Tikka T3x Hunter in .308 in stock? I'd be coming from Limerick on Saturday so want to check before I travel.\n\nThanks,\nMichael",
  },
  {
    note: "Repair, several paragraphs and a phone number",
    name: "Seán Ó Briain",
    email: "sean.obriain@example.com",
    subject: "Repair or service",
    message:
      "Hello Gary,\n\nMy DogTrace X30 collar stopped holding a charge after the last season. It was bought from yourselves in 2024 and has the protective armour fitted.\n\nThe handheld still works fine, it's just the collar. Can I drop it in to be looked at, and roughly how long would a repair take? I have a trial coming up at the end of the month.\n\nYou can ring me on 087 123 4567 if that's easier.\n\nMíle buíochas,\nSeán",
  },
  {
    note: "Special offer, asks about price",
    name: "Aoife Ní Mhurchú",
    email: "aoife.nimhurchu@example.ie",
    subject: "Special offer",
    message: "Is the Pulsar thermal spotter offer still on? And would you do it as a package with a flashlight?",
  },
  {
    note: "Brand question with a typed-in custom subject",
    name: "Tom Kelly",
    email: "tkelly@example.co.uk",
    subject: "Leupold scope availability",
    message:
      "Hi there, I'm looking for a Leupold VX-5HD 3-15x44. I couldn't see Leupold on the brands page. Can you source one, and what would the price be roughly? Happy to pay a deposit.",
  },
  {
    note: "Long message (checks wrapping and length)",
    name: "Pádraig Fitzgerald",
    email: "padraig.fitzgerald@example.ie",
    subject: "Product",
    message: [
      "Good afternoon,",
      "",
      "I'm putting together a set-up for deer stalking this season and would value some advice before buying. I currently have a Sako 85 in .243 but I'm thinking of moving up to a .308 or 6.5 Creedmoor for larger sika and red deer in Kerry.",
      "",
      "What I'm looking for:",
      "- A rifle with a threaded barrel (or threading done in-house)",
      "- A moderator to suit",
      "- A scope in the 2.5-15x range with good low-light performance",
      "- Possibly a thermal spotter for scanning at last light",
      "",
      "My budget is around €3,500 for everything, but I'd rather spend a bit more on the glass if it makes a real difference. I also have a licence variation to sort out, so I'd like to know what paperwork you'd need from me and how long it usually takes with the Gardaí.",
      "",
      "Would it be best to call in on a weekday? I can get to Ennis on a Tuesday or Thursday afternoon.",
      "",
      "Kind regards,",
      "Pádraig",
    ].join("\n"),
  },
  {
    note: "General enquiry",
    name: "Mary Considine",
    email: "mary.considine@example.ie",
    subject: "General enquiry",
    message: "Hi, what are your opening hours over Christmas? I'd like to pick up a gift voucher for my husband.",
  },
  {
    note: "Odd characters and HTML (must show as text, not run)",
    name: "Test <b>Bold</b> & Co",
    email: "o'neill+test@example.com",
    subject: "Product",
    message: "Testing <script>alert('hi')</script> & quotes \"like this\" — and an emoji 🦌 and a link https://example.com/page?a=1&b=2",
  },
];

async function main() {
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.split("=")[1];
  const list = only ? MESSAGES.filter((_, index) => String(index + 1) === only) : MESSAGES;
  const endpoint = `${BASE_URL}/api/contact/`;
  console.log(`Sending ${list.length} test message(s) to ${endpoint}\n`);

  let failed = 0;
  for (const [index, { note, ...message }] of list.entries()) {
    // startedAt in the past, so the "filled in too fast" bot check passes.
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...message, startedAt: Date.now() - 30_000 }),
    }).catch((error: unknown) => {
      console.error(`Couldn't reach ${endpoint}. Is \`npm run dev\` running?`, error);
      process.exit(1);
    });
    const result = (await response.json().catch(() => ({}))) as { error?: string };
    const label = `${index + 1}. ${note} (${message.name})`;
    if (response.ok) {
      console.log(`  ok    ${label}`);
    } else {
      failed += 1;
      console.log(`  FAIL  ${label}: ${response.status} ${result.error ?? ""}`);
    }
  }
  console.log(failed ? `\n${failed} failed.` : "\nDone. Open documents/contact-outbox/ to see the emails.");
  if (failed) process.exit(1);
}

void main();
