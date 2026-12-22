"use client";

import { useState } from "react";
import { field } from "@/components/ui";

const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * A swatch picker and a hex box editing the same value. The text input is the
 * one that submits, so leaving it empty still means "use the default palette" —
 * something a bare <input type="color"> can't express, since it always has a
 * value.
 */
export function ColorField({ name, label, defaultValue, fallback }) {
  const [value, setValue] = useState(defaultValue ?? "");

  return (
    <label className="flex flex-col gap-1.5 text-sm text-brand-ink">
      {label}
      <span className="flex items-center gap-1.5">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={HEX.test(value) ? value : fallback}
          onChange={(e) => setValue(e.target.value)}
          className="size-9 shrink-0 cursor-pointer rounded-lg border border-paper-line bg-background p-1 transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        />
        <input
          name={name}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={`${label} hex value`}
          placeholder="default"
          spellCheck={false}
          className={`w-28 font-mono ${field}`}
        />
      </span>
    </label>
  );
}
