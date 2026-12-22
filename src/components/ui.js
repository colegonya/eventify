// The look every page shares, taken from the calendar: soft gray fields,
// rounded-lg buttons, rounded-xl panels with a hairline and no shadow.
// Class strings, so a link, a button and a <summary> can all use them.

const pressable =
  "inline-flex items-center justify-center gap-1.5 rounded-lg text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton = `${pressable} bg-brand-primary px-4 py-2 font-semibold text-brand-primary-ink hover:brightness-110 active:brightness-95 focus-visible:ring-offset-2`;
export const secondaryButton = `${pressable} border border-paper-line bg-background px-3 py-2 font-medium text-brand-ink hover:bg-brand-ink/5`;
/** An action inside a panel, like "+ Add item". Its text lines up with the panel's. */
export const textButton = `${pressable} -mx-2 px-2 py-1.5 font-semibold text-brand-primary hover:bg-brand-primary/10`;
export const quietButton = `${pressable} px-3 py-2 text-brand-ink/75 hover:bg-brand-ink/5 hover:text-brand-ink`;
export const deleteButton = `${pressable} px-3 py-2 text-brand-ink/75 hover:bg-red-50 hover:text-red-700`;
export const confirmDeleteButton = `${pressable} bg-red-600 px-3 py-2 font-semibold text-white hover:bg-red-700 focus-visible:ring-red-600 focus-visible:ring-offset-2`;
/** The ✕ at the end of a row, or in a dialog's corner. */
export const iconButton = `${pressable} h-9 w-9 shrink-0 text-brand-ink/70 hover:bg-brand-ink/5 hover:text-brand-ink`;
export const removeButton = `${pressable} h-9 w-9 shrink-0 text-brand-ink/70 hover:bg-red-50 hover:text-red-700`;

// 16px text on a phone: iOS zooms the page when a smaller field is focused.
export const field =
  "min-w-0 rounded-lg border border-transparent bg-brand-ink/5 px-3 py-2 text-base text-brand-ink outline-none transition-colors placeholder:text-brand-ink/60 hover:bg-brand-ink/10 focus:border-brand-primary focus:bg-background focus:ring-2 focus:ring-brand-primary/15 sm:text-sm";
export const label = "flex min-w-0 flex-col gap-1.5 text-sm text-brand-ink";
export const hint = "text-xs text-brand-ink/75";

export const panel = "min-w-0 rounded-xl border border-paper-line bg-background";
export const sectionTitle = "text-base font-semibold text-brand-ink";
export const errorBanner = "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900";
