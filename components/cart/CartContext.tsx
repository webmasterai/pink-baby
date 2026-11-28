"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, CartProductSnapshot } from "@/lib/types";
import {
  buyerBabyAgeLineKey,
  normalizeBuyerBabyAge,
  type CartBuyerBabyAge,
} from "@/lib/cart-buyer-age";
import { apiFetch } from "@/lib/client-fetch";

const STORAGE_KEY = "pb-cart";

export type AddItemResult = {
  ok: boolean;
  productId: string;
  variantKey?: string;
  buyerBabyAge?: CartBuyerBabyAge;
  quantityAdded: number;
};

export type ReplaceLineResult = {
  ok: boolean;
  error?: string;
};

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  drawerOpen: boolean;
  lastAdded: {
    productId: string;
    variantKey?: string;
    buyerBabyAge?: CartBuyerBabyAge;
  } | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    productId: string,
    quantity?: number,
    variantKey?: string,
    snapshot?: CartProductSnapshot,
    buyerBabyAge?: CartBuyerBabyAge,
  ) => AddItemResult;
  removeItem: (
    productId: string,
    variantKey?: string,
    buyerBabyAge?: CartBuyerBabyAge,
  ) => void;
  updateQuantity: (
    productId: string,
    quantity: number,
    variantKey?: string,
    buyerBabyAge?: CartBuyerBabyAge,
  ) => void;
  /**
   * Atomically replace one cart line with another. On failure the cart is
   * left unchanged (original line retained).
   */
  replaceLine: (input: {
    from: {
      productId: string;
      variantKey?: string;
      buyerBabyAge?: CartBuyerBabyAge;
    };
    to: {
      productId: string;
      quantity: number;
      variantKey?: string;
      buyerBabyAge?: CartBuyerBabyAge;
      snapshot?: CartProductSnapshot;
    };
  }) => ReplaceLineResult;
  clear: () => void;
  replaceItems: (items: CartItem[]) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function cartLineKey(
  item: Pick<CartItem, "productId" | "variantKey" | "buyerBabyAge">,
) {
  return `${item.productId}::${item.variantKey || ""}::${buyerBabyAgeLineKey(item.buyerBabyAge)}`;
}

function parseCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          !!item &&
          typeof item === "object" &&
          typeof (item as CartItem).productId === "string" &&
          typeof (item as CartItem).quantity === "number",
      )
      .map((item) => {
        const buyerBabyAge = normalizeBuyerBabyAge(
          (item as CartItem).buyerBabyAge,
        );
        return {
          productId: item.productId,
          quantity: Math.max(1, Math.min(99, Math.floor(item.quantity))),
          variantKey:
            typeof item.variantKey === "string" ? item.variantKey : undefined,
          buyerBabyAge: buyerBabyAge ?? undefined,
          snapshot:
            item.snapshot && typeof item.snapshot === "object"
              ? (item.snapshot as CartProductSnapshot)
              : undefined,
        };
      });
  } catch {
    return [];
  }
}

function mergeLines(a: CartItem[], b: CartItem[]): CartItem[] {
  const map = new Map<string, CartItem>();
  for (const item of [...a, ...b]) {
    const key = cartLineKey(item);
    const existing = map.get(key);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + item.quantity);
      if (!existing.snapshot && item.snapshot) existing.snapshot = item.snapshot;
      if (!existing.buyerBabyAge && item.buyerBabyAge) {
        existing.buyerBabyAge = item.buyerBabyAge;
      }
    } else {
      map.set(key, { ...item });
    }
  }
  return [...map.values()];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<{
    productId: string;
    variantKey?: string;
    buyerBabyAge?: CartBuyerBabyAge;
  } | null>(null);
  const mergedRef = useRef(false);

  useEffect(() => {
    // Hydrate synchronously on mount. Avoid rAF — cancelled frames / HMR can
    // leave the cart stuck on “Loading cart…” forever while localStorage still
    // holds items.
    setItems(parseCart(localStorage.getItem(STORAGE_KEY)));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  useEffect(() => {
    if (!ready || mergedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await fetch("/api/auth/me", { credentials: "same-origin" });
        const data = (await me.json()) as { user: { id: string } | null };
        if (!data.user || cancelled) return;
        mergedRef.current = true;
        const guest = parseCart(localStorage.getItem(STORAGE_KEY));
        if (guest.length === 0) {
          const server = await fetch("/api/cart/merge", {
            credentials: "same-origin",
          });
          if (server.ok) {
            const body = (await server.json()) as { items: CartItem[] };
            if (!cancelled && body.items) setItems(body.items);
          }
          return;
        }
        const res = await apiFetch("/api/cart/merge", {
          method: "POST",
          json: { items: guest },
        });
        if (res.ok) {
          const body = (await res.json()) as { items: CartItem[] };
          if (!cancelled) setItems(body.items);
        }
      } catch {
        // Guest cart remains local if merge fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const addItem = useCallback(
    (
      productId: string,
      quantity = 1,
      variantKey?: string,
      snapshot?: CartProductSnapshot,
      buyerBabyAge?: CartBuyerBabyAge,
    ): AddItemResult => {
      const qty = Math.max(1, Math.min(99, Math.floor(quantity) || 1));
      const age = normalizeBuyerBabyAge(buyerBabyAge) ?? undefined;
      if (!productId) {
        return {
          ok: false,
          productId,
          variantKey,
          buyerBabyAge: age,
          quantityAdded: 0,
        };
      }
      if (!age) {
        return {
          ok: false,
          productId,
          variantKey,
          quantityAdded: 0,
        };
      }

      setItems((prev) => {
        const key = cartLineKey({ productId, variantKey, buyerBabyAge: age });
        const existing = prev.find((i) => cartLineKey(i) === key);
        if (existing) {
          return prev.map((i) =>
            cartLineKey(i) === key
              ? {
                  ...i,
                  quantity: Math.min(99, i.quantity + qty),
                  snapshot: i.snapshot || snapshot,
                  buyerBabyAge: i.buyerBabyAge || age,
                }
              : i,
          );
        }
        return [
          ...prev,
          {
            productId,
            quantity: qty,
            variantKey: variantKey || undefined,
            buyerBabyAge: age,
            snapshot,
          },
        ];
      });

      setLastAdded({ productId, variantKey, buyerBabyAge: age });
      setDrawerOpen(true);
      return {
        ok: true,
        productId,
        variantKey,
        buyerBabyAge: age,
        quantityAdded: qty,
      };
    },
    [],
  );

  const removeItem = useCallback(
    (
      productId: string,
      variantKey?: string,
      buyerBabyAge?: CartBuyerBabyAge,
    ) => {
      const key = cartLineKey({ productId, variantKey, buyerBabyAge });
      setItems((prev) => prev.filter((i) => cartLineKey(i) !== key));
    },
    [],
  );

  const updateQuantity = useCallback(
    (
      productId: string,
      quantity: number,
      variantKey?: string,
      buyerBabyAge?: CartBuyerBabyAge,
    ) => {
      const key = cartLineKey({ productId, variantKey, buyerBabyAge });
      const q = Math.floor(quantity);
      if (q < 1) {
        setItems((prev) => prev.filter((i) => cartLineKey(i) !== key));
        return;
      }
      setItems((prev) =>
        prev.map((i) =>
          cartLineKey(i) === key ? { ...i, quantity: Math.min(99, q) } : i,
        ),
      );
    },
    [],
  );

  const replaceLine = useCallback(
    (input: {
      from: {
        productId: string;
        variantKey?: string;
        buyerBabyAge?: CartBuyerBabyAge;
      };
      to: {
        productId: string;
        quantity: number;
        variantKey?: string;
        buyerBabyAge?: CartBuyerBabyAge;
        snapshot?: CartProductSnapshot;
      };
    }): ReplaceLineResult => {
      const fromKey = cartLineKey(input.from);
      const age =
        normalizeBuyerBabyAge(input.to.buyerBabyAge) ??
        normalizeBuyerBabyAge(input.from.buyerBabyAge) ??
        undefined;
      if (!input.to.productId) {
        return { ok: false, error: "Missing replacement product." };
      }
      if (!age) {
        return {
          ok: false,
          error: "Recipient age is required to replace this item.",
        };
      }
      const qty = Math.max(1, Math.min(99, Math.floor(input.to.quantity) || 1));

      const result: ReplaceLineResult = {
        ok: false,
        error: "Original cart line was not found.",
      };
      setItems((prev) => {
        const without = prev.filter((i) => cartLineKey(i) !== fromKey);
        // If the source line was already gone, abort without mutating.
        if (without.length === prev.length) {
          return prev;
        }
        const nextLine: CartItem = {
          productId: input.to.productId,
          quantity: qty,
          variantKey: input.to.variantKey || undefined,
          buyerBabyAge: age,
          snapshot: input.to.snapshot,
        };
        const nextKey = cartLineKey(nextLine);
        const existing = without.find((i) => cartLineKey(i) === nextKey);
        result.ok = true;
        result.error = undefined;
        if (existing) {
          return without.map((i) =>
            cartLineKey(i) === nextKey
              ? {
                  ...i,
                  quantity: Math.min(99, i.quantity + qty),
                  snapshot: i.snapshot || input.to.snapshot,
                  buyerBabyAge: i.buyerBabyAge || age,
                }
              : i,
          );
        }
        return [...without, nextLine];
      });

      if (!result.ok) return result;
      setLastAdded({
        productId: input.to.productId,
        variantKey: input.to.variantKey,
        buyerBabyAge: age,
      });
      return result;
    },
    [],
  );

  const clear = useCallback(() => setItems([]), []);
  const replaceItems = useCallback(
    (next: CartItem[]) => setItems(mergeLines([], next)),
    [],
  );

  const count = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      ready,
      count,
      drawerOpen,
      lastAdded,
      openDrawer,
      closeDrawer,
      addItem,
      removeItem,
      updateQuantity,
      replaceLine,
      clear,
      replaceItems,
    }),
    [
      items,
      ready,
      count,
      drawerOpen,
      lastAdded,
      openDrawer,
      closeDrawer,
      addItem,
      removeItem,
      updateQuantity,
      replaceLine,
      clear,
      replaceItems,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
