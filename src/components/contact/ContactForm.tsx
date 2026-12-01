"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ActionButton } from "@/components/ui/Button";
import { fieldClass, fieldLabelClass } from "@/components/ui/styles";
import { CONTACT_LIMITS } from "@/lib/contact/validation";
import { SHOW_COURSE, site } from "@/lib/site";

const SUBJECTS = [
  "General enquiry",
  "Product",
  "Brand",
  "Special offer",
  "Repair or service",
  ...(SHOW_COURSE ? ["Firearms course"] : []),
  "Stock or availability",
];

type SendState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent" }
  | { status: "error"; message: string };

export function ContactForm() {
  const [state, setState] = useState<SendState>({ status: "idle" });
  const [subjectError, setSubjectError] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [messageLength, setMessageLength] = useState(0);
  // When the visitor first touched the form; the server rejects instant (bot) submissions.
  const startedAt = useRef(0);

  if (state.status === "sent") {
    return (
      <div className="border border-line bg-moss p-5" role="status">
        <h2 className="font-display text-2xl text-cream">Thanks, your message has been sent</h2>
        <p className="mt-3 text-base text-parchment">
          We&rsquo;ll reply by email as soon as we can. For anything urgent, call{" "}
          {site.phone.display}.
        </p>
        <ActionButton
          variant="ghost"
          size="sm"
          className="mt-4"
          onClick={() => {
            startedAt.current = 0;
            setMessageLength(0);
            setFormKey((key) => key + 1);
            setState({ status: "idle" });
          }}
        >
          Send another message
        </ActionButton>
      </div>
    );
  }

  return (
    <form
      key={formKey}
      className="border border-line bg-moss p-5"
      onFocusCapture={() => {
        if (!startedAt.current) startedAt.current = Date.now();
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const subject = String(data.get("subject") ?? "").trim();
        if (!subject) {
          setSubjectError(true);
          return;
        }
        setSubjectError(false);
        setState({ status: "sending" });

        try {
          const response = await fetch("/api/contact/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: data.get("name"),
              email: data.get("email"),
              subject,
              message: data.get("message"),
              website: data.get("website"),
              startedAt: startedAt.current,
            }),
          });
          const result = (await response.json().catch(() => ({}))) as { error?: string };
          if (!response.ok) {
            setState({
              status: "error",
              message: result.error ?? "We couldn't send your message. Please try again or call us.",
            });
            return;
          }
          setState({ status: "sent" });
        } catch {
          setState({
            status: "error",
            message: "We couldn't reach the server. Check your connection and try again.",
          });
        }
      }}
    >
      <div className="grid gap-4">
        <label className="block">
          <span className={fieldLabelClass}>Name</span>
          <input
            name="name"
            required
            maxLength={CONTACT_LIMITS.name}
            autoComplete="name"
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={fieldLabelClass}>Email</span>
          <input
            name="email"
            type="email"
            required
            maxLength={CONTACT_LIMITS.email}
            autoComplete="email"
            className={fieldClass}
          />
        </label>
        {/* Hidden from people; bots that fill it in are ignored. */}
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label>
            Website
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <SubjectSearch error={subjectError} onChange={() => setSubjectError(false)} />
        <label className="block">
          <span className={fieldLabelClass}>Message</span>
          <textarea
            name="message"
            required
            rows={6}
            maxLength={CONTACT_LIMITS.message}
            onChange={(event) => setMessageLength(event.target.value.length)}
            className={`${fieldClass} resize-y`}
          />
          <span
            className={`mt-1 block text-right text-xs ${
              messageLength >= CONTACT_LIMITS.message * 0.9 ? "text-brass" : "text-stone"
            }`}
            aria-live="polite"
          >
            {messageLength} / {CONTACT_LIMITS.message}
          </span>
        </label>
      </div>
      <ActionButton type="submit" className="mt-4" disabled={state.status === "sending"}>
        {state.status === "sending" ? "Sending…" : "Send message"}
      </ActionButton>
      {state.status === "error" ? (
        <p className="mt-4 text-sm text-brass" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function SubjectSearch({ error, onChange }: { error: boolean; onChange: () => void }) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const needle = query.trim().toLowerCase();
  const matches = needle
    ? SUBJECTS.filter((subject) => subject.toLowerCase().includes(needle))
    : SUBJECTS;
  const subject = (checked ?? query).trim();

  useEffect(() => {
    const closeIfOutside = (node: EventTarget | null) => {
      if (!rootRef.current?.contains(node as Node)) setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => closeIfOutside(event.target);
    const onFocusIn = (event: FocusEvent) => closeIfOutside(event.target);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggle = (next: string) => {
    onChange();
    if (checked === next) {
      // Unticking clears the search so every subject shows again.
      setChecked(null);
      setQuery("");
      return;
    }
    setChecked(next);
    setQuery(next);
  };

  return (
    <div ref={rootRef} className="block">
      <span className="text-[11px] uppercase tracking-[0.2em] text-stone" id={`${listId}-label`}>
        Subject
      </span>
      <div className="relative mt-2">
        <input
          type="search"
          role="combobox"
          aria-labelledby={`${listId}-label`}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={error || undefined}
          placeholder="Search subjects or type your own"
          value={query}
          maxLength={CONTACT_LIMITS.subject}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onMouseDown={() => setOpen(true)}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            setOpen(true);
            onChange();
            if (checked && next !== checked) setChecked(null);
          }}
          className="subject-search w-full border border-line bg-ink px-3 py-3 pr-10 text-cream outline-none focus:border-brass"
        />
        <input type="hidden" name="subject" value={subject} />
        {query ? (
          <button
            type="button"
            aria-label="Clear subject"
            className="absolute inset-y-0 right-1 z-10 flex cursor-pointer items-center px-2 text-brass hover:text-cream"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              setChecked(null);
              onChange();
              setOpen(true);
            }}
          >
            <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.3" />
            </svg>
          </button>
        ) : (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-stone" aria-hidden="true">
            <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none">
              <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </span>
        )}
        {open ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-px w-full border border-line bg-ink py-1 shadow-2xl shadow-black/40"
            onMouseDown={(event) => event.preventDefault()}
          >
            {matches.map((item) => {
              const isChecked = checked === item;
              return (
                <li key={item} role="option" aria-selected={isChecked}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm text-cream hover:bg-moss">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggle(item)}
                      className="h-4 w-4 shrink-0 accent-brass"
                    />
                    {item}
                  </label>
                </li>
              );
            })}
            {matches.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-parchment">
                No matching subjects. “{query.trim()}” will be used.
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-brass" role="alert">
          Tick a subject or type your own.
        </p>
      ) : null}
    </div>
  );
}
