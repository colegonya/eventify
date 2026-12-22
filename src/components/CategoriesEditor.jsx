"use client";

import { CATEGORIES_INTRO } from "@/components/intros";
import { useState } from "react";
import { saveCategoriesAction } from "@/lib/actions";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { categoryRows } from "@/lib/forms/rowKeys";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { field, panel, removeButton, secondaryButton } from "@/components/ui";

let nextRowKey = 0;

const FLAGS = [
  { name: "categoryNetsRevenue", key: "netsRevenue", text: "Nets revenue", title: "Cost nets against revenue, e.g. a fundraiser" },
  {
    name: "categoryExcludeFromBudgetTotal",
    key: "excludeFromBudgetTotal",
    text: "Exclude from budget",
    title: "Tracked, but excluded from budget totals",
  },
  { name: "categoryIsOtherOrgCategory", key: "isOtherOrgCategory", text: "Other org", title: "Another org's event, not your own" },
];

export function CategoriesEditor({ categories }) {
  const [rows, setRows] = useState(() => categories.map((c) => ({ key: `existing-${c.id}`, ...c })));

  const { formRef, scheduleSave, status } = useDebouncedAutosave(
    saveCategoriesAction,
    { rowKey: categoryRows },
  );

  const addRow = () =>
    setRows((rs) => [
      ...rs,
      {
        key: `new-${nextRowKey++}`,
        id: crypto.randomUUID(),
        isNew: true,
        label: "",
        color: "#64748b",
        netsRevenue: false,
        excludeFromBudgetTotal: false,
        isOtherOrgCategory: false,
      },
    ]);

  const removeRow = (key) => {
    setRows((rs) => rs.filter((r) => r.key !== key));
    scheduleSave();
  };

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex flex-col gap-4"
    >
      <p className="max-w-3xl text-sm text-brand-ink/75">
        {CATEGORIES_INTRO}
      </p>

      {rows.length === 0 ? (
        <p className="text-sm font-medium text-red-700">No categories yet. Add one before creating events.</p>
      ) : (
        <div className={`divide-y divide-paper-line ${panel}`}>
          {rows.map((row) => (
            <div key={row.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-3 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
              <input type="hidden" name="categoryId" value={row.id} />
              <input
                type="color"
                name="categoryColor"
                defaultValue={row.color}
                aria-label="Category color"
                className="h-9 w-9 cursor-pointer rounded-lg border border-paper-line bg-background p-1 transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
              <input
                type="text"
                name="categoryLabel"
                defaultValue={row.label}
                autoFocus={row.isNew}
                aria-label="Category name"
                placeholder="Category name"
                className={`w-full font-medium ${field}`}
              />
              <button
                type="button"
                onClick={() => removeRow(row.key)}
                aria-label={`Remove ${row.label || "category"}`}
                title="Remove"
                className={`lg:order-last ${removeButton}`}
              >
                ✕
              </button>
              <div className="col-span-3 flex flex-wrap gap-x-4 gap-y-1 lg:col-span-1">
                {FLAGS.map(({ name, key, text, title }) => (
                  <label key={name} title={title} className="flex min-h-8 cursor-pointer items-center gap-2 text-[13px] text-brand-ink">
                    <input type="checkbox" name={name} value={row.id} defaultChecked={row[key]} className="h-4 w-4 accent-brand-primary" />
                    {text}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <button type="button" onClick={addRow} className={`self-start ${secondaryButton}`}>
        + Add category
      </button>
      <AutosaveStatus {...status} />
    </form>
  );
}
