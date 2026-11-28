"use client";

import {
  DocToolbar,
  Field,
  inputClass,
  useCmsDocument,
} from "@/components/admin/StructuredDocForm";
import {
  Card,
  Loading,
  Toggle,
  btnDanger,
  btnSecondary,
  btnSmall,
} from "@/components/admin/AdminUi";
import type { FooterCmsPayload } from "@/lib/cms/types";

export default function AdminFooterPage() {
  const doc = useCmsDocument<FooterCmsPayload>("footer");
  const p = doc.payload;

  function setColumn(i: number, next: FooterCmsPayload["columns"][number]) {
    if (!p) return;
    const columns = [...p.columns];
    columns[i] = next;
    doc.update({ ...p, columns });
  }

  return (
    <div className="space-y-5">
      <DocToolbar
        title="Footer"
        description="Blurb, link columns, copyright. Contact and social come from Contact & Social Links."
        meta={doc.meta}
        dirty={doc.dirty}
        busy={doc.busy}
        error={doc.error}
        ok={doc.ok}
        onSave={doc.saveDraft}
        onPublish={doc.publish}
        previewHref="/?preview=1"
      />
      {!p ? (
        doc.error ? null : (
          <Loading />
        )
      ) : (
        <>
          <Card title="Blurb & visibility">
            <Field label="Footer blurb">
              <textarea
                className={inputClass}
                rows={3}
                value={p.blurb}
                onChange={(e) => doc.update({ ...p, blurb: e.target.value })}
              />
            </Field>
            <Field label="Copyright text (optional; leave blank for default year line)">
              <input
                className={inputClass}
                value={p.copyrightText || ""}
                onChange={(e) =>
                  doc.update({ ...p, copyrightText: e.target.value })
                }
                placeholder="© 2026 Pink Baby. All rights reserved."
              />
            </Field>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Toggle
                label="Show contact block"
                checked={p.showContact}
                onChange={(showContact) => doc.update({ ...p, showContact })}
              />
              <Toggle
                label="Show social icons"
                checked={p.showSocial}
                onChange={(showSocial) => doc.update({ ...p, showSocial })}
              />
            </div>
          </Card>

          <Card
            title="Link columns"
            actions={
              <button
                type="button"
                className={`${btnSecondary} ${btnSmall}`}
                onClick={() =>
                  doc.update({
                    ...p,
                    columns: [
                      ...p.columns,
                      {
                        title: "New",
                        visible: true,
                        links: [{ label: "Link", href: "/", visible: true }],
                      },
                    ],
                  })
                }
              >
                + Column
              </button>
            }
          >
            <div className="space-y-4">
              {p.columns.map((col, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="mb-2 flex flex-wrap items-end gap-2">
                    <div className="min-w-[10rem] flex-1">
                      <Field label="Column title">
                        <input
                          className={inputClass}
                          value={col.title}
                          onChange={(e) =>
                            setColumn(i, { ...col, title: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <Toggle
                      label="Visible"
                      checked={col.visible !== false}
                      onChange={(visible) => setColumn(i, { ...col, visible })}
                    />
                    <button
                      type="button"
                      className={`${btnDanger} ${btnSmall} mb-1`}
                      onClick={() =>
                        doc.update({
                          ...p,
                          columns: p.columns.filter((_, j) => j !== i),
                        })
                      }
                    >
                      Remove column
                    </button>
                  </div>
                  <div className="space-y-2">
                    {col.links.map((link, k) => (
                      <div key={k} className="flex flex-wrap items-center gap-2">
                        <input
                          className={inputClass}
                          placeholder="Label"
                          aria-label="Link label"
                          value={link.label}
                          onChange={(e) => {
                            const links = [...col.links];
                            links[k] = { ...link, label: e.target.value };
                            setColumn(i, { ...col, links });
                          }}
                        />
                        <input
                          className={inputClass}
                          placeholder="/path"
                          aria-label="Link URL"
                          value={link.href}
                          onChange={(e) => {
                            const links = [...col.links];
                            links[k] = { ...link, href: e.target.value };
                            setColumn(i, { ...col, links });
                          }}
                        />
                        <Toggle
                          label="Show"
                          checked={link.visible !== false}
                          onChange={(visible) => {
                            const links = [...col.links];
                            links[k] = { ...link, visible };
                            setColumn(i, { ...col, links });
                          }}
                        />
                        <button
                          type="button"
                          className={`${btnDanger} ${btnSmall}`}
                          aria-label="Remove link"
                          onClick={() =>
                            setColumn(i, {
                              ...col,
                              links: col.links.filter((_, m) => m !== k),
                            })
                          }
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className={`${btnSecondary} ${btnSmall}`}
                      onClick={() =>
                        setColumn(i, {
                          ...col,
                          links: [
                            ...col.links,
                            { label: "", href: "/", visible: true },
                          ],
                        })
                      }
                    >
                      + Add link
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
