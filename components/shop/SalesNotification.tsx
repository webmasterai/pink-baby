"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  pathsExcludedFromSalesNotification,
  type RecentPurchasePublic,
} from "@/lib/commerce/recent-purchases-shared";

const SESSION_DISMISS_KEY = "pb-sales-notif-dismissed";
const CACHE_KEY = "pb-sales-notif-cache";
const FIRST_DELAY_MIN_MS = 12_000;
const FIRST_DELAY_MAX_MS = 15_000;
const VISIBLE_MS = 6_000;
const GAP_MS = 45_000;
const MAX_PER_SESSION = 3;

type Props = {
  enabled?: boolean;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function anyBlockingModalOpen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[aria-modal="true"]'));
}

function randomFirstDelay(): number {
  if (
    process.env.NODE_ENV === "development" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("salesNotifPreview")
  ) {
    return 400;
  }
  return (
    FIRST_DELAY_MIN_MS +
    Math.floor(Math.random() * (FIRST_DELAY_MAX_MS - FIRST_DELAY_MIN_MS + 1))
  );
}

function parseCachedList(raw: string | null): RecentPurchasePublic[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (n): n is RecentPurchasePublic =>
        !!n &&
        typeof n === "object" &&
        typeof (n as RecentPurchasePublic).productSlug === "string" &&
        typeof (n as RecentPurchasePublic).productName === "string" &&
        typeof (n as RecentPurchasePublic).image === "string" &&
        !!(n as RecentPurchasePublic).productSlug &&
        !!(n as RecentPurchasePublic).productName &&
        !!(n as RecentPurchasePublic).image,
    );
  } catch {
    return null;
  }
}

function readSessionCache(): RecentPurchasePublic[] {
  if (typeof window === "undefined") return [];
  try {
    return parseCachedList(sessionStorage.getItem(CACHE_KEY)) ?? [];
  } catch {
    return [];
  }
}

export function SalesNotification({ enabled = true }: Props) {
  const pathname = usePathname() || "/";
  const [items, setItems] = useState<RecentPurchasePublic[]>(readSessionCache);
  const [current, setCurrent] = useState<RecentPurchasePublic | null>(null);
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);

  const dismissedRef = useRef(false);
  const shownCountRef = useRef(0);
  const indexRef = useRef(0);
  const itemsRef = useRef<RecentPurchasePublic[]>([]);
  const pathnameRef = useRef(pathname);
  const timersRef = useRef<number[]>([]);
  const generationRef = useRef(0);

  itemsRef.current = items;
  pathnameRef.current = pathname;

  function clearTimers() {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }

  function schedule(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }

  function dismissSession() {
    dismissedRef.current = true;
    generationRef.current += 1;
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    clearTimers();
    setVisible(false);
    setEntered(false);
    setCurrent(null);
  }

  function hideToast(then?: () => void) {
    setEntered(false);
    const exitMs = prefersReducedMotion() ? 0 : 280;
    schedule(exitMs, () => {
      setVisible(false);
      setCurrent(null);
      then?.();
    });
  }

  function showOne(gen: number) {
    if (gen !== generationRef.current || dismissedRef.current) return;
    if (shownCountRef.current >= MAX_PER_SESSION) return;

    if (
      pathsExcludedFromSalesNotification(pathnameRef.current) ||
      anyBlockingModalOpen()
    ) {
      schedule(1_500, () => showOne(gen));
      return;
    }

    const list = itemsRef.current;
    if (!list.length) return;

    const item = list[indexRef.current % list.length];
    indexRef.current += 1;
    shownCountRef.current += 1;
    setCurrent(item);
    setVisible(true);

    schedule(prefersReducedMotion() ? 0 : 40, () => {
      if (gen !== generationRef.current || dismissedRef.current) return;
      setEntered(true);
    });

    const tick = (remaining: number) => {
      if (gen !== generationRef.current || dismissedRef.current) return;
      if (anyBlockingModalOpen()) {
        hideToast(() => {
          if (shownCountRef.current < MAX_PER_SESSION) {
            schedule(GAP_MS, () => showOne(gen));
          }
        });
        return;
      }
      if (remaining <= 0) {
        hideToast(() => {
          if (
            gen === generationRef.current &&
            !dismissedRef.current &&
            shownCountRef.current < MAX_PER_SESSION
          ) {
            schedule(GAP_MS, () => showOne(gen));
          }
        });
        return;
      }
      const step = Math.min(400, remaining);
      schedule(step, () => tick(remaining - step));
    };
    tick(VISIBLE_MS);
  }

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_DISMISS_KEY) === "1") {
        dismissedRef.current = true;
      }
    } catch {
      // ignore
    }

    if (process.env.NODE_ENV === "development") {
      (
        window as Window & {
          __pbShowSalesNotif?: (item?: RecentPurchasePublic) => void;
        }
      ).__pbShowSalesNotif = (item) => {
        const next =
          item ||
          itemsRef.current[0] ||
          parseCachedList(
            (() => {
              try {
                return sessionStorage.getItem(CACHE_KEY);
              } catch {
                return null;
              }
            })(),
          )?.[0];
        if (!next) return;
        dismissedRef.current = false;
        setCurrent(next);
        setVisible(true);
        setEntered(true);
      };
    }

    return () => {
      generationRef.current += 1;
      clearTimers();
      if (process.env.NODE_ENV === "development") {
        try {
          delete (
            window as Window & {
              __pbShowSalesNotif?: (item?: RecentPurchasePublic) => void;
            }
          ).__pbShowSalesNotif;
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // CMS disable must stop the toast even if sessionStorage still has entries.
  useEffect(() => {
    if (enabled) return;
    generationRef.current += 1;
    clearTimers();
    setItems([]);
    setVisible(false);
    setEntered(false);
    setCurrent(null);
    try {
      sessionStorage.removeItem(CACHE_KEY);
    } catch {
      // ignore
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || dismissedRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/recent-purchases", {
          credentials: "same-origin",
        });
        if (!res.ok || cancelled || dismissedRef.current) return;
        const data = (await res.json()) as {
          notifications?: RecentPurchasePublic[];
        };
        const list = parseCachedList(
          JSON.stringify(data.notifications ?? []),
        );
        const next = list ?? [];
        try {
          if (next.length) {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
          } else {
            // API empty (no eligible orders or CMS off) — drop stale cache.
            sessionStorage.removeItem(CACHE_KEY);
          }
        } catch {
          // ignore
        }
        if (!cancelled) {
          setItems(next);
          if (!next.length) {
            setVisible(false);
            setEntered(false);
            setCurrent(null);
          }
        }
      } catch {
        // hide when unavailable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (pathsExcludedFromSalesNotification(pathname)) {
      setVisible(false);
      setEntered(false);
      setCurrent(null);
      return;
    }
    if (!enabled || dismissedRef.current) return;
    if (!items.length) return;
    if (shownCountRef.current >= MAX_PER_SESSION) return;

    const gen = ++generationRef.current;
    clearTimers();
    const delay = randomFirstDelay();
    schedule(delay, () => showOne(gen));

    return () => {
      // Invalidate only this run's callbacks; keep shownCount across strict remounts
      if (generationRef.current === gen) generationRef.current += 1;
      clearTimers();
    };
    // showOne/clearTimers/schedule close over refs
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [enabled, items, pathname]);

  if (!enabled || !visible || !current) return null;

  const reduce = prefersReducedMotion();
  const href = `/product/${current.productSlug}`;

  return (
    <aside
      data-sales-notification
      className={[
        "pointer-events-auto fixed z-[35] w-[min(20.5rem,calc(100vw-1.5rem))]",
        "bottom-[5.5rem] left-3 sm:bottom-6 sm:left-6",
      ].join(" ")}
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        className={[
          "relative flex items-center gap-3 rounded-2xl border border-pb-pink/15 bg-white p-3 shadow-[0_10px_30px_rgba(43,43,43,0.12)]",
          reduce ? "" : "transition-all duration-300 ease-out",
          entered ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        ].join(" ")}
        role="status"
      >
        <span
          className="absolute inset-y-3 left-0 w-1 rounded-full bg-pb-pink"
          aria-hidden="true"
        />
        <Link
          href={href}
          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-pb-blush ring-1 ring-pb-pink/10"
          aria-label={`View ${current.productName}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- small toast thumb; avoid next/image client layout issues */}
          <img
            src={current.image}
            alt=""
            width={56}
            height={56}
            className="h-full w-full object-cover"
            decoding="async"
          />
        </Link>
        <div className="min-w-0 flex-1 pr-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-pb-pink">
            Recently purchased
          </p>
          <Link
            href={href}
            className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-pb-charcoal hover:text-pb-pink"
          >
            {current.productName}
          </Link>
        </div>
        <button
          type="button"
          onClick={dismissSession}
          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-pb-muted hover:bg-pb-blush hover:text-pb-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink"
          aria-label="Dismiss purchase notifications"
        >
          <svg
            viewBox="0 0 20 20"
            className="h-4 w-4"
            aria-hidden="true"
            fill="currentColor"
          >
            <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L8.94 10l-4.72 4.72a.75.75 0 1 0 1.06 1.06L10 11.06l4.72 4.72a.75.75 0 1 0 1.06-1.06L11.06 10l4.72-4.72a.75.75 0 0 0-1.06-1.06L10 8.94 5.28 4.22z" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
