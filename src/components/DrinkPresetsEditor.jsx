"use client";

import { AUTOFILL_INTRO } from "@/components/intros";
import { useState } from "react";
import { saveDrinkPresetsAction } from "@/lib/actions";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { drinkPresetRows } from "@/lib/forms/rowKeys";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { field, panel, sectionTitle } from "@/components/ui";

export function DrinkPresetsEditor({
  presets,
  groups,
  categories,
}) {

  const { formRef, scheduleSave, status } = useDebouncedAutosave(
    saveDrinkPresetsAction,
    { rowKey: drinkPresetRows },
  );

  // Categories that had no typical order when the page loaded: collapsed, and
  // sorted to the bottom. Frozen at mount rather than re-derived from
  // `presets`, because saveDrinkPresetsAction revalidates /drinks and so sends
  // fresh props through here after every autosave. Re-deriving would let a card
  // you're actively typing in jump to the bottom and collapse mid-edit (zeroing
  // its last quantity drops the key server-side), or shoot to the top the
  // moment its first quantity saves. The order settles on the next page load.
  const [emptyAtMount] = useState(
    () =>
      new Set(
        categories
          .filter((c) => !Object.values(presets[c.id] ?? {}).some((qty) => qty > 0))
          .map((c) => c.id),
      ),
  );

  // Stable sort, so categories keep their Categories-tab order within each half.
  const orderedCategories = [...categories].sort(
    (a, b) => Number(emptyAtMount.has(a.id)) - Number(emptyAtMount.has(b.id)),
  );

  const cellInput = `tabular-figures w-24 shrink-0 text-right ${field}`;

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex flex-col gap-4"
    >
      <div>
        <h3 className={sectionTitle}>Autofill quantities</h3>
        <p className="mt-0.5 max-w-3xl text-sm text-brand-ink/75">
          {AUTOFILL_INTRO}
        </p>
      </div>

      {categories.length === 0 ? (
        <p className="text-sm text-brand-ink/75">Add a category from the Categories tab first.</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orderedCategories.map((category) => {
            const categoryPreset = presets[category.id] ?? {};
            return (
              <details
                key={category.id}
                className={`group ${panel}`}
                open={!emptyAtMount.has(category.id)}
              >
                <summary className="flex list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary marker:content-none">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-brand-ink/15" style={{ background: category.color }} />
                    <span className="min-w-0 wrap-anywhere">{category.label}</span>
                  </span>
                  <span className="text-xs font-normal text-brand-ink/75 group-open:hidden">Show</span>
                  <span className="hidden text-xs font-normal text-brand-ink/75 group-open:inline">Hide</span>
                </summary>

                <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
                  {groups.filter((group) => group.items.length > 0).map((group) => (
                    <div key={group.id} className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold wrap-anywhere text-brand-ink/75">
                        {group.label}
                      </span>
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-sm text-brand-ink"
                        >
                          <span className="min-w-0 truncate" title={item.name}>{item.name}</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            name={`preset::${category.id}::${item.id}`}
                            defaultValue={categoryPreset[item.id] || ""}
                            aria-label={`${item.name} typical quantity for ${category.label}`}
                            placeholder="0"
                            className={cellInput}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}

      <AutosaveStatus {...status} />
    </form>
  );
}
