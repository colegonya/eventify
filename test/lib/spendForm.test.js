import { describe, it, expect } from "vitest";
import { parseSpendForm } from "@/lib/forms/spend";

const form = (values) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

describe("parseSpendForm", () => {
  it("adds a payment and leaves an untouched expected figure alone", () => {
    const result = parseSpendForm(
      form({ expectedSpend: "700.00", previousExpectedSpend: "700.00", paidAmount: "$1,040" }),
    );
    expect(result.data).toEqual({
      expectedSpendCents: undefined,
      payment: { name: "Payment", amountCents: 104000 },
    });
  });

  it("changes only the expected figure", () => {
    const result = parseSpendForm(form({ expectedSpend: "800", previousExpectedSpend: "700.00" }));
    expect(result.data).toEqual({ expectedSpendCents: 80000, payment: null });
  });

  it("refuses an empty, zero, negative or half-filled entry", () => {
    for (const values of [
      {},
      { paidAmount: "0" },
      { paidAmount: "-5" },
      { paidLabel: "DJ" },
      { expectedSpend: "", previousExpectedSpend: "700.00" },
    ]) {
      expect(parseSpendForm(form(values)).ok).toBe(false);
    }
  });
});
