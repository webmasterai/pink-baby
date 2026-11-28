"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildFacebookShareHref,
  buildWhatsAppShareHref,
} from "@/lib/site-url";

type Props = {
  productName: string;
  /** Canonical absolute PDP URL from the server — do not rebuild from window. */
  productUrl: string;
  className?: string;
};

const COPIED_MS = 2000;

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }

  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
      <path d="M12.04 2c-5.5 0-9.96 4.45-9.96 9.94 0 1.75.46 3.45 1.34 4.95L2 22l5.28-1.38a9.94 9.94 0 0 0 4.76 1.21h.01c5.5 0 9.96-4.45 9.96-9.94C22.01 6.45 17.55 2 12.04 2zm5.79 14.13c-.24.68-1.4 1.24-1.93 1.32-.49.07-1.12.1-1.81-.11-.42-.13-.95-.31-1.64-.61-2.89-1.25-4.77-4.16-4.92-4.35-.14-.19-1.18-1.57-1.18-3 0-1.42.74-2.12 1-2.41.26-.29.57-.36.76-.36h.55c.17 0 .4-.02.62.47.24.54.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.57.17.28.75 1.23 1.61 2 .1.99 1.99 1.83 2.3 1.97.31.14.49.12.67-.07.18-.19.77-.9.98-1.21.21-.31.42-.26.71-.16.29.1 1.84.87 2.15 1.03.31.16.52.24.6.37.07.13.07.76-.17 1.44z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
      <path d="M13.5 22v-8.2h2.76l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.14C16.49 4.1 15.4 4 14.14 4 11.5 4 9.7 5.62 9.7 8.21v2.39H7v3.2h2.7V22h3.8z" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l1.92-1.92a5 5 0 0 0-7.07-7.07L10.7 6.2" />
      <path d="M14 11a5 5 0 0 0-7.54-.54L4.54 12.38a5 5 0 0 0 7.07 7.07l1.69-1.69" />
    </svg>
  );
}

const controlClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-pb-border bg-white px-3 text-sm font-semibold text-pb-charcoal transition-colors hover:border-pb-pink/40 hover:bg-pb-blush hover:text-pb-pink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink";

export function ProductShare({ productName, productUrl, className }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const shareUrl = productUrl.trim();
  const waHref = useMemo(
    () => buildWhatsAppShareHref({ title: productName, url: shareUrl }),
    [productName, shareUrl],
  );
  const fbHref = useMemo(
    () => buildFacebookShareHref(shareUrl),
    [shareUrl],
  );

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function onCopy() {
    setCopyError(null);
    if (!shareUrl) {
      setCopyError("Link unavailable.");
      return;
    }
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopied(true);
      return;
    }
    setCopyError("Couldn’t copy — long-press the address bar to copy.");
  }

  if (!shareUrl) return null;

  return (
    <div className={className ?? "pt-1"}>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-pb-muted">
        Share this product
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className={controlClass}
          aria-label="Share this product on WhatsApp"
        >
          <WhatsAppIcon />
          <span>WhatsApp</span>
        </a>
        <a
          href={fbHref}
          target="_blank"
          rel="noopener noreferrer"
          className={controlClass}
          aria-label="Share this product on Facebook"
        >
          <FacebookIcon />
          <span>Facebook</span>
        </a>
        <button
          type="button"
          className={controlClass}
          onClick={onCopy}
          aria-label="Copy product link"
        >
          <LinkIcon />
          <span>{copied ? "Link copied" : "Copy Link"}</span>
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {copied ? "Link copied" : copyError || ""}
      </p>
      {copyError ? (
        <p className="mt-1.5 text-xs text-red-600" role="status">
          {copyError}
        </p>
      ) : null}
    </div>
  );
}
