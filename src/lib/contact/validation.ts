/** Contact form fields and checks, shared by the form and the /api/contact route. */

/** Maximum characters per field. The form stops typing at these; the server rejects longer. */
export const CONTACT_LIMITS = {
  name: 80,
  email: 254,
  subject: 60,
  message: 2000,
} as const;

/** Forms sent faster than this after the page loads are treated as bots. */
export const MIN_FILL_MS = 3000;

export type ContactMessage = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/** Returns the cleaned message, or the first problem as a message for the visitor. */
export function parseContactMessage(
  input: Record<string, unknown>,
): { ok: true; value: ContactMessage } | { ok: false; error: string } {
  const value: ContactMessage = {
    name: text(input.name),
    email: text(input.email),
    subject: text(input.subject),
    message: text(input.message),
  };
  const tooLong = (field: keyof ContactMessage, label: string) =>
    value[field].length > CONTACT_LIMITS[field]
      ? `${label} is too long (${CONTACT_LIMITS[field]} characters at most).`
      : null;
  const lengthError =
    tooLong("name", "Name") ??
    tooLong("email", "Email") ??
    tooLong("subject", "Subject") ??
    tooLong("message", "Message");
  if (lengthError) return { ok: false, error: lengthError };
  if (!value.name) return { ok: false, error: "Please enter your name." };
  if (!EMAIL_PATTERN.test(value.email)) return { ok: false, error: "Please enter a valid email address." };
  if (!value.subject) return { ok: false, error: "Tick a subject or type your own." };
  if (!value.message) return { ok: false, error: "Please enter a message." };
  return { ok: true, value };
}
