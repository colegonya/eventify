import { z } from "zod";
import { DEFAULT_LINE_NAME } from "@/lib/constants";
import { check, dollars, fail, field, LIMITS, ok, optionalText } from "@/lib/validation";

const schema = z.object({
  expected: dollars("expected spend"),
  previousExpected: dollars("expected spend"),
  paid: dollars("the amount paid"),
  label: optionalText("The payment name", LIMITS.name),
});

/**
 * The budget page's quick entry: a new expected figure, one new payment, or
 * both. `expectedSpendCents` is undefined when the officer didn't change it,
 * so a page left open can't overwrite someone else's newer figure. A blank
 * box never clears one; that stays in the event editor.
 */
export function parseSpendForm(formData) {
  const parsed = check(schema, {
    expected: field(formData, "expectedSpend"),
    previousExpected: field(formData, "previousExpectedSpend"),
    paid: field(formData, "paidAmount"),
    label: field(formData, "paidLabel"),
  });
  if (!parsed.ok) return parsed;
  const { expected, previousExpected, paid, label } = parsed.data;

  const expectedSpendCents = expected !== null && expected !== previousExpected ? expected : undefined;
  if (paid === 0) return fail("Enter a payment above $0.", { paid: "zero" });
  if (paid === null && label) return fail("Enter the amount paid.", { paid: "missing" });
  if (paid === null && expectedSpendCents === undefined) {
    return fail("Enter a payment or change the expected amount.");
  }

  return ok({
    expectedSpendCents,
    payment: paid === null ? null : { name: label || DEFAULT_LINE_NAME, amountCents: paid },
  });
}
