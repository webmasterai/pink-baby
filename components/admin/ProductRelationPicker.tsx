"use client";

import { useEffect, useState } from "react";
import { Field, inputClass } from "@/components/admin/StructuredDocForm";
import { btnSecondary } from "@/components/admin/AdminUi";
import { apiFetch } from "@/lib/client-fetch";

type ProductOption = {
  id: string;
  name: string;
  sku?: string | null;
  slug?: string;
  status?: string;
};

type Props = {
  label: string;
  hint?: string;
  value: string[];
  onChange: (ids: string[]) => void;
  /** Exclude the product being edited (and any other IDs). */
  excludeIds?: string[];
};

/**
 * Searchable ordered product ID picker for CMS relations.
 * Never invents links — staff must select explicitly.
 */
export function ProductRelationPicker({
  label,
  hint,
  value,
  onChange,
  excludeIds = [],
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductOption[]>([]);
  const [lookup, setLookup] = useState<Record<string, ProductOption>>({});
  const [searching, setSearching] = useState(false);
  const exclude = new Set(excludeIds.filter(Boolean));

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await apiFetch("/api/admin/cms/products");
        const data = (await res.json()) as { products?: ProductOption[] };
        if (!alive || !res.ok) return;
        setLookup((prev) => {
          const next = { ...prev };
          for (const p of data.products || []) next[p.id] = p;
          return next;
        });
      } catch {
        /* names fall back to ids */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const excludeKey = excludeIds.join("|");
  const selectedKey = value.join("|");

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      const clear = window.setTimeout(() => setResults([]), 0);
      return () => window.clearTimeout(clear);
    }
    let alive = true;
    const t = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiFetch(
          `/api/admin/cms/products?q=${encodeURIComponent(q)}`,
        );
        const data = (await res.json()) as { products?: ProductOption[] };
        if (!alive) return;
        const blocked = new Set(
          excludeKey.split("|").filter(Boolean).concat(selectedKey.split("|").filter(Boolean)),
        );
        const list = (res.ok ? data.products || [] : []).filter(
          (p) => !blocked.has(p.id),
        );
        setResults(list.slice(0, 12));
        setLookup((prev) => {
          const next = { ...prev };
          for (const p of list) next[p.id] = p;
          return next;
        });
      } catch {
        if (alive) setResults([]);
      } finally {
        if (alive) setSearching(false);
      }
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [query, excludeKey, selectedKey]);

  function add(id: string) {
    if (!id || exclude.has(id) || value.includes(id)) return;
    onChange([...value, id]);
    setQuery("");
    setResults([]);
  }

  function remove(id: string) {
    onChange(value.filter((x) => x !== id));
  }

  function move(id: string, dir: -1 | 1) {
    const i = value.indexOf(id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    const tmp = next[i]!;
    next[i] = next[j]!;
    next[j] = tmp;
    onChange(next);
  }

  return (
    <Field label={label} hint={hint}>
      {value.length > 0 ? (
        <ul className="mb-3 space-y-2">
          {value.map((id) => {
            const p = lookup[id];
            return (
              <li
                key={id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <span className="min-w-0 flex-1 font-medium text-slate-800">
                  {p?.name || id}
                  {p?.sku ? (
                    <span className="ml-2 font-normal text-slate-500">
                      {p.sku}
                    </span>
                  ) : null}
                </span>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => move(id, -1)}
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => move(id, 1)}
                  aria-label="Move down"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => remove(id)}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mb-2 text-xs text-slate-500">None selected.</p>
      )}
      <input
        className={inputClass}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name or SKU…"
        aria-label={`Search products for ${label}`}
      />
      {query.trim() ? (
        <ul className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {searching && results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-slate-500">Searching…</li>
          ) : null}
          {!searching && results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-slate-500">No matches.</li>
          ) : null}
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                onClick={() => add(p.id)}
              >
                <span className="font-medium text-slate-800">{p.name}</span>
                {p.sku ? (
                  <span className="text-slate-500">{p.sku}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Field>
  );
}
