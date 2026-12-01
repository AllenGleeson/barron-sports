"use client";

import { useEffect, useState } from "react";
import { focusRing } from "@/components/ui/styles";

type CopyTextProps = {
  /** The text shown and copied. */
  text: string;
  /** What's being copied, for the button's label ("Copy phone number"). */
  label: string;
  className?: string;
};

/** Copies with the Clipboard API, falling back to a hidden textarea on older browsers. */
async function copyToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Blocked (e.g. not a secure context); try the fallback.
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  return copied;
}

/**
 * Gold text that copies itself when clicked (with a copy icon), for details people paste
 * elsewhere (phone, email). Sizes follow the surrounding text, so it fits any font size.
 */
export function CopyText({ text, label, className = "" }: CopyTextProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  return (
    <span className={`inline-flex items-center gap-[0.5em] ${className}`}>
      <button
        type="button"
        title={`Copy ${label}`}
        onClick={async () => setStatus((await copyToClipboard(text)) ? "copied" : "failed")}
        className={`inline-flex cursor-pointer items-center gap-[0.5em] py-[0.25em] text-brass hover:text-cream ${focusRing}`}
      >
        <span>{text}</span>
        <span className="sr-only">(copy {label})</span>
        {status === "copied" ? (
          <svg viewBox="0 0 16 16" className="h-[1.15em] w-[1.15em] shrink-0" fill="none" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="h-[1.15em] w-[1.15em] shrink-0" fill="none" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8" stroke="currentColor" strokeWidth="1.3" />
            <path d="M10.5 3.5v-1h-8v8h1" stroke="currentColor" strokeWidth="1.3" />
          </svg>
        )}
      </button>
      <span className="text-[0.85em] text-stone" role="status" aria-live="polite">
        {status === "copied" ? "Copied" : status === "failed" ? "Couldn't copy" : ""}
      </span>
    </span>
  );
}
