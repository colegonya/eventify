"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

const FilterContext = createContext({ hidden: new Set(), toggle: () => {} });

export const useCategoryFilter = () => useContext(FilterContext);

/** Which categories the viewer has switched off. Theirs alone, never saved. */
export function FilterProvider({ children }) {
  const [hidden, setHidden] = useState(() => new Set());
  const toggle = useCallback((id) => {
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle]);
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function CategoryList({ categories }) {
  const { hidden, toggle } = useCategoryFilter();
  return (
    <fieldset className="flex w-full min-w-0 flex-col">
      <legend className="mb-1 text-[13px] font-semibold text-brand-ink">Categories</legend>
      {categories.map((category) => (
        <label key={category.id} title={category.label} className="flex min-h-7 cursor-pointer items-center gap-2.5 text-[13px] text-brand-ink">
          <input
            type="checkbox"
            checked={!hidden.has(category.id)}
            onChange={() => toggle(category.id)}
            className="h-4 w-4 shrink-0"
            style={{ accentColor: category.color }}
          />
          <span className="min-w-0 truncate">{category.label}</span>
        </label>
      ))}
      <p className="mt-2 text-xs leading-relaxed text-brand-ink/70">
        Dashed outline: tentative.
        <br />
        Red triangle: double-booked.
        <br />
        Amber triangle: overlaps another org.
      </p>
    </fieldset>
  );
}
