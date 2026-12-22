"use client";

import { useFormStatus } from "react-dom";
import { primaryButton } from "@/components/ui";

export function LoginSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`mt-4 w-full ${primaryButton}`}
    >
      {pending ? "Checking…" : "Enter"}
    </button>
  );
}
