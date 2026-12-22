"use client";

import { DRINK_CATALOG_INTRO } from "@/components/intros";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveDrinkGroupsAction } from "@/lib/actions";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { drinkCatalogRows } from "@/lib/forms/rowKeys";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { confirmDeleteButton, deleteButton, field as input, panel, quietButton, removeButton, secondaryButton, sectionTitle, textButton } from "@/components/ui";

export function DrinkGroupsEditor({ groups }) {
  const router = useRouter();
  const [rows, setRows] = useState(groups);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const { formRef, scheduleSave, status } = useDebouncedAutosave(
    saveDrinkGroupsAction,
    { onSaved: () => router.refresh(), rowKey: drinkCatalogRows },
  );

  const addGroup = () => {
    setRows((rs) => [...rs, { id: crypto.randomUUID(), label: "", items: [] }]);
  };

  const deleteGroup = (groupId) => {
    setRows((rs) => rs.filter((g) => g.id !== groupId));
    setConfirmDeleteId(null);
    scheduleSave();
  };

  const addItem = (groupId) => {
    setRows((rs) =>
      rs.map((g) =>
        g.id === groupId
          ? { ...g, items: [...g.items, { id: crypto.randomUUID(), name: "", price: "" }] }
          : g,
      ),
    );
  };

  const removeItem = (groupId, itemId) => {
    setRows((rs) =>
      rs.map((g) =>
        g.id === groupId ? { ...g, items: g.items.filter((i) => i.id !== itemId) } : g,
      ),
    );
    scheduleSave();
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className={sectionTitle}>Drink catalog</h3>
        <p className="mt-0.5 max-w-3xl text-sm text-brand-ink/75">
          {DRINK_CATALOG_INTRO}
        </p>
      </div>

      <form
        ref={formRef}
        onSubmit={(e) => e.preventDefault()}
        onChange={scheduleSave}
        className="flex flex-col gap-4"
      >
        {rows.length === 0 && (
          <p className="text-sm text-brand-ink/75">No groups yet. Add one below.</p>
        )}

        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((group) => (
            <div
              key={group.id}
              className={`flex flex-col gap-3 p-4 ${panel}`}
            >
              <input
                type="text"
                name={`group::${group.id}::label`}
                defaultValue={group.label}
                placeholder="Group name"
                aria-label="Group name"
                className={`w-full font-semibold ${input}`}
              />

              <div className="flex flex-col gap-2">
                {group.items.map((item) => (
                  <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-1.5">
                    <input
                      type="text"
                      name={`item::${group.id}::${item.id}::name`}
                      defaultValue={item.name}
                      placeholder="Item name"
                      aria-label="Item name"
                      className={input}
                    />
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-brand-ink/70">
                        $
                      </span>
                      <input
                        type="number"
                        name={`item::${group.id}::${item.id}::price`}
                        defaultValue={item.price}
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        aria-label={`Price per unit for ${item.name || "item"}`}
                        className={`tabular-figures w-full pl-6 text-right ${input}`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(group.id, item.id)}
                      aria-label={`Remove ${item.name || "item"}`}
                      title="Remove"
                      className={removeButton}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => addItem(group.id)}
                  className={textButton}
                >
                  + Add item
                </button>
                {confirmDeleteId === group.id ? (
                  <span className="flex flex-wrap items-center gap-1 text-sm">
                    <span className="text-brand-ink/75">Delete group and its items?</span>
                    <button
                      type="button"
                      onClick={() => deleteGroup(group.id)}
                      className={confirmDeleteButton}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className={quietButton}
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(group.id)}
                    className={deleteButton}
                  >
                    Delete group
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button type="button" onClick={addGroup} className={`self-start ${secondaryButton}`}>
          + Add group
        </button>
        <AutosaveStatus {...status} />
      </form>
    </div>
  );
}
