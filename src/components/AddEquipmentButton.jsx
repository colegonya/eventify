"use client";

import { primaryButton } from "@/components/ui";
import { useEquipmentEditor } from "@/components/EquipmentEditorProvider";

export function AddEquipmentButton() {
  const { openNew } = useEquipmentEditor();
  return (
    <button
      type="button"
      onClick={() => openNew()}
      className={primaryButton}
    >
      + Add item
    </button>
  );
}
