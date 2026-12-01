import type { ContactMessage } from "@/lib/contact/validation";

/**
 * Builds the email the shop receives for a contact form message: an HTML version laid
 * out for reading and replying, and a plain-text version for mail apps without HTML.
 *
 * Email clients (Outlook especially) ignore stylesheets, so the HTML uses tables and
 * inline styles. The colours mirror the site's theme tokens in `globals.css`; emails
 * can't use Tailwind, so they're written out here.
 */
const COLOURS = {
  forest: "#162015", // --forest
  ink: "#1e271c", // --ink
  brass: "#c9b17a", // --brass
  cream: "#f1eadc", // --cream
  page: "#f6f2ea",
  card: "#ffffff",
  muted: "#6b6a5c",
  rule: "#e4dccb",
} as const;

const FONT = "'Segoe UI', Helvetica, Arial, sans-serif";

export type ContactEmail = { subject: string; text: string; html: string };

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** "Thursday 27 November 2026, 14:05" in Irish time. */
function formatSentAt(date: Date) {
  return new Intl.DateTimeFormat("en-IE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Dublin",
  }).format(date);
}

export function buildContactEmail(message: ContactMessage, sentAt = new Date()): ContactEmail {
  const subject = `${message.subject} enquiry from ${message.name}`;
  const sent = formatSentAt(sentAt);
  // The shop's inbox forwards to another address, which can drop the Reply-To header,
  // so the email also has a button that starts a reply to the visitor.
  // The address is already validated (no spaces); it's HTML-escaped where it's used.
  const replyHref = `mailto:${message.email}?subject=${encodeURIComponent(
    `Re: ${message.subject} enquiry`,
  )}`;
  const replyName = message.name.split(/\s+/)[0] || message.name;

  const text = [
    `New enquiry from the Barron Sports website`,
    "",
    `From:    ${message.name} <${message.email}>`,
    `Subject: ${message.subject}`,
    `Sent:    ${sent}`,
    "",
    "Message",
    "-------",
    message.message,
  ].join("\n");

  const e = escapeHtml;
  const messageHtml = e(message.message).replace(/\r?\n/g, "<br>");
  const detail = (label: string, value: string) => `
              <tr>
                <td style="padding:6px 0;width:80px;vertical-align:top;font-size:13px;color:${COLOURS.muted};text-transform:uppercase;letter-spacing:0.08em;">${label}</td>
                <td style="padding:6px 0;vertical-align:top;font-size:15px;color:${COLOURS.ink};">${value}</td>
              </tr>`;

  const html = `<!doctype html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${e(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOURS.page};">
  <div style="display:none;max-height:0;overflow:hidden;">${e(message.message.slice(0, 140))}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOURS.page};">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:${FONT};">
          <tr>
            <td style="background:${COLOURS.forest};padding:20px 28px;">
              <div style="font-size:12px;letter-spacing:0.22em;text-transform:uppercase;color:${COLOURS.brass};">Barron Sports website</div>
              <div style="margin-top:6px;font-size:22px;line-height:1.3;color:${COLOURS.cream};">New enquiry: ${e(message.subject)}</div>
            </td>
          </tr>
          <tr>
            <td style="background:${COLOURS.card};padding:24px 28px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${detail("From", `<strong>${e(message.name)}</strong>`)}${detail(
                "Email",
                `<a href="mailto:${e(message.email)}" style="color:${COLOURS.ink};">${e(message.email)}</a>`,
              )}${detail("Subject", e(message.subject))}${detail("Sent", e(sent))}
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:${COLOURS.card};padding:8px 28px 24px;">
              <div style="border-left:3px solid ${COLOURS.brass};background:${COLOURS.page};padding:16px 18px;font-size:16px;line-height:1.6;color:${COLOURS.ink};">${messageHtml}</div>
            </td>
          </tr>
          <tr>
            <td style="background:${COLOURS.card};padding:0 28px 28px;">
              <a href="${e(replyHref)}" style="display:inline-block;background:${COLOURS.brass};color:${COLOURS.forest};text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;">Reply to ${e(replyName)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;font-size:12px;line-height:1.5;color:${COLOURS.muted};border-top:1px solid ${COLOURS.rule};">
              Sent from the contact form on www.barronsports.ie.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
