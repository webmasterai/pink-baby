"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  btnSecondary,
  btnSmall,
  Loading,
  Notice,
  PageHead,
  tableWrap,
  tdClass,
  thClass,
  useAdminResource,
} from "@/components/admin/AdminUi";

type ProductSummary = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  status: string;
  primaryCategorySlug: string | null;
  image?: string;
  imageAlt?: string;
  needsAgeClassification?: boolean;
};

export default function NeedsAgeClassificationPage() {
  const { data, error, loading } = useAdminResource<{ products: ProductSummary[] }>(
    "/api/admin/cms/products?needsAge=1&archived=1",
  );
  const [q, setQ] = useState("");
  const products = useMemo(() => {
    const list = (data?.products || []).filter((p) => p.needsAgeClassification);
    const term = q.trim().toLowerCase();
    if (!term) return list;
    return list.filter((p) =>
      [p.name, p.slug, p.sku || ""].join(" ").toLowerCase().includes(term),
    );
  }, [data, q]);

  return (
    <div className="space-y-5">
      <PageHead
        title="Needs age classification"
        description="Products without verified age suitability. Add manufacturer age markings only — never invent values from capacity (ml), name alone, or images."
        actions={
          <Link href="/admin/products" className={btnSecondary}>
            All products
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <input
          className="w-full max-w-xs rounded-lg border border-slate-200 px-3 py-2 text-sm"
          placeholder="Search unclassified…"
          aria-label="Search unclassified products"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="ml-auto text-xs text-slate-500">
          {products.length} products need classification
        </span>
      </div>
      <Notice error={error} />
      {loading && !data ? (
        <Loading />
      ) : (
        <div className={tableWrap}>
          <table className="w-full min-w-[720px]">
            <thead>
              <tr>
                <th className={thClass}>Product</th>
                <th className={thClass}>SKU</th>
                <th className={thClass}>Category</th>
                <th className={thClass}>Status</th>
                <th className={thClass} />
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td className={tdClass} colSpan={5}>
                    All listed products have verified age data or have been reviewed.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id}>
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          {p.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.image}
                              alt={p.imageAlt || p.name}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div>
                          <Link
                            href={`/admin/products/${p.id}`}
                            className="font-semibold hover:text-pb-pink"
                          >
                            {p.name}
                          </Link>
                          <div className="text-xs text-slate-400">{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>{p.sku || "—"}</td>
                    <td className={tdClass}>{p.primaryCategorySlug || "—"}</td>
                    <td className={tdClass}>{p.status}</td>
                    <td className={`${tdClass} text-right`}>
                      <Link
                        href={`/admin/products/${p.id}`}
                        className={`${btnSecondary} ${btnSmall}`}
                      >
                        Classify
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
