import { describe, it, expect } from "vitest";
import {
  computeContribution,
  computeSemesterBudget,
  computeAlerts,
  needsBudgetApproval,
  isExpectedSpendPending,
  capSharePct,
  remainingUnderCap,
} from "@/lib/budget";

const categories = [
  { id: "darty", netsRevenue: false, excludeFromBudgetTotal: false, isOtherOrgCategory: false },
  { id: "mixer", netsRevenue: false, excludeFromBudgetTotal: false, isOtherOrgCategory: false },
  { id: "philanthropy", netsRevenue: true, excludeFromBudgetTotal: false, isOtherOrgCategory: false },
  { id: "rush", netsRevenue: false, excludeFromBudgetTotal: true, isOtherOrgCategory: false },
  { id: "other-org", netsRevenue: false, excludeFromBudgetTotal: true, isOtherOrgCategory: true },
];
const categoriesById = new Map(categories.map((c) => [c.id, c]));

const event = (overrides) => ({
  name: "Event",
  expectedSpendCents: null,
  actualSpend: [],
  hostShareFraction: null,
  revenueCents: null,
  actualRevenueCents: null,
  ...overrides,
});

describe("computeSemesterBudget", () => {
  it("nets revenue, applies the co-host share, and leaves excluded categories out of the total", () => {
    const events = [
      event({ id: "darty", category: "darty", expectedSpendCents: 75000, actualSpend: [{ amountCents: 80000 }] }),
      event({ id: "philo", category: "philanthropy", expectedSpendCents: 10000, revenueCents: 10000 }),
      event({ id: "rush", category: "rush", expectedSpendCents: 70000 }),
      event({ id: "mixer", category: "mixer", expectedSpendCents: 100000, hostShareFraction: 0.5 }),
    ];

    const budget = computeSemesterBudget(events, categoriesById);

    // 75000 darty + 0 philanthropy (cost cancelled by revenue) + 50000 half-share mixer.
    // The 70000 rush event is excluded from the total entirely.
    expect(budget.expectedSpendCents).toBe(125000);
    expect(budget.perEvent.get("mixer").expectedContributionCents).toBe(50000);
    expect(budget.perEvent.get("rush").expectedContributionCents).toBe(70000);
  });

  it("leaves actual spend alone until the event has actual spend logged", () => {
    const events = [event({ id: "philo", category: "philanthropy", expectedSpendCents: 150000, revenueCents: 60000 })];

    const budget = computeSemesterBudget(events, categoriesById);

    expect(budget.expectedSpendCents).toBe(90000);
    expect(budget.expectedRevenueCents).toBe(60000);
    expect(budget.actualSpendCents).toBe(0);
    expect(budget.actualRevenueCents).toBe(0);
  });

  it("nets revenue against actual spend once any is logged", () => {
    const events = [
      event({
        id: "philo",
        category: "philanthropy",
        expectedSpendCents: 150000,
        revenueCents: 60000,
        actualSpend: [{ amountCents: 140000 }],
      }),
    ];

    const budget = computeSemesterBudget(events, categoriesById);

    expect(budget.actualSpendCents).toBe(80000);
    expect(budget.actualRevenueCents).toBe(60000);
  });

  it("applies the co-host share to revenue as well as cost", () => {
    const events = [
      event({
        id: "philo",
        category: "philanthropy",
        expectedSpendCents: 150000,
        revenueCents: 60000,
        hostShareFraction: 0.5,
        actualSpend: [{ amountCents: 150000 }],
      }),
    ];

    const budget = computeSemesterBudget(events, categoriesById);

    // Half of $1,500 cost minus half of $600 revenue.
    expect(budget.expectedSpendCents).toBe(45000);
    expect(budget.actualSpendCents).toBe(45000);
    expect(budget.expectedRevenueCents).toBe(30000);
  });

  it("ignores revenue on categories that don't net it", () => {
    const events = [event({ id: "mixer", category: "mixer", expectedSpendCents: 50000, revenueCents: 20000 })];

    const budget = computeSemesterBudget(events, categoriesById);

    expect(budget.expectedSpendCents).toBe(50000);
    expect(budget.expectedRevenueCents).toBe(0);
  });
});

describe("computeAlerts", () => {
  it("flags going over the cap and skips other-org events when reporting missing spend", () => {
    const events = [
      event({ id: "mixer", name: "Mixer", category: "mixer", expectedSpendCents: 125000 }),
      event({ id: "unpriced", name: "Formal", category: "mixer", expectedSpendCents: null }),
      event({ id: "theirs", name: "Rival Party", category: "other-org", expectedSpendCents: null }),
    ];
    const budget = computeSemesterBudget(events, categoriesById);

    const alerts = computeAlerts({ maxBudgetCents: 100000 }, events, budget, categoriesById);

    expect(alerts).toContainEqual({ type: "cap-expected" });
    expect(alerts).toContainEqual({ type: "missing-expected", eventId: "unpriced", eventName: "Formal" });
    expect(alerts.some((a) => a.eventId === "theirs")).toBe(false);
  });
});

describe("isExpectedSpendPending", () => {
  it("never reports a pending approval for a category excluded from the budget", () => {
    const rushEvent = event({
      id: "rush",
      category: "rush",
      expectedSpendCents: 70000,
      expectedSpendApproval: "pending",
    });

    expect(needsBudgetApproval(categoriesById.get("rush"))).toBe(false);
    expect(isExpectedSpendPending(rushEvent, categoriesById.get("rush"))).toBe(false);
  });

  it("reports a pending approval for a budgeted category with spend entered", () => {
    const mixerEvent = event({
      id: "mixer",
      category: "mixer",
      expectedSpendCents: 70000,
      expectedSpendApproval: "pending",
    });

    expect(needsBudgetApproval(categoriesById.get("mixer"))).toBe(true);
    expect(isExpectedSpendPending(mixerEvent, categoriesById.get("mixer"))).toBe(true);
  });

  it("stays quiet until an expected spend is entered, and once approved", () => {
    const base = { id: "mixer", category: "mixer" };
    const category = categoriesById.get("mixer");

    expect(
      isExpectedSpendPending(event({ ...base, expectedSpendApproval: "pending" }), category),
    ).toBe(false);
    expect(
      isExpectedSpendPending(
        event({ ...base, expectedSpendCents: 70000, expectedSpendApproval: "approved" }),
        category,
      ),
    ).toBe(false);
  });
});

describe("capSharePct", () => {
  const maxBudgetCents = 900000;

  it("hides the share for an excluded category and for a zero contribution", () => {
    expect(capSharePct(70000, maxBudgetCents, categoriesById.get("rush"))).toBe(null);
    expect(capSharePct(0, maxBudgetCents, categoriesById.get("mixer"))).toBe(null);
    expect(capSharePct(null, maxBudgetCents, categoriesById.get("mixer"))).toBe(null);
  });

  it("applies the zero rule to equipment, which is passed no category", () => {
    expect(capSharePct(0, maxBudgetCents)).toBe(null);
    expect(capSharePct(90000, maxBudgetCents)).toBe(10);
  });

  it("reports the share for a budgeted category, negative contributions included", () => {
    expect(capSharePct(90000, maxBudgetCents, categoriesById.get("mixer"))).toBe(10);
    expect(capSharePct(-90000, maxBudgetCents, categoriesById.get("philanthropy"))).toBe(-10);
  });
});

describe("remainingUnderCap", () => {
  it("reports what's left of the cap", () => {
    expect(remainingUnderCap(300000, 1000000)).toBe(700000);
  });

  it("goes negative once committed spend passes the cap", () => {
    // The Budget page styles this red and relabels the tile; it must not
    // clamp at zero, or going over would look identical to landing exactly on.
    expect(remainingUnderCap(1200000, 1000000)).toBe(-200000);
  });

  it("reports nothing left at exactly the cap", () => {
    expect(remainingUnderCap(1000000, 1000000)).toBe(0);
  });

  it("returns null when no cap is set, since remaining means nothing then", () => {
    expect(remainingUnderCap(300000, 0)).toBeNull();
  });
});

describe("actual revenue", () => {
  const TODAY = "2026-10-15";
  const actualOf = (e, today = TODAY) =>
    computeSemesterBudget([e], categoriesById, [], today).perEvent.get(e.id);
  const fundraiser = (overrides) =>
    event({ id: "f", category: "philanthropy", expectedSpendCents: 100000, startDate: "2026-10-01", ...overrides });

  it("subtracts entered actual revenue with no line items", () => {
    const c = actualOf(fundraiser({ revenueCents: 50000, actualRevenueCents: 70000 }));
    expect(c.actualContributionCents).toBe(-70000);
    expect(c.actualRevenueCents).toBe(70000);
  });

  it("uses actual revenue rather than expected when they differ", () => {
    const c = actualOf(
      fundraiser({ revenueCents: 50000, actualRevenueCents: 20000, actualSpend: [{ amountCents: 90000 }] }),
    );
    expect(c.actualContributionCents).toBe(70000);
  });

  it("falls back to expected revenue once the event date has passed", () => {
    const c = actualOf(fundraiser({ revenueCents: 50000, endDate: "2026-10-01" }));
    expect(c.actualContributionCents).toBe(-50000);
  });

  it("leaves a future event with only expected revenue unchanged", () => {
    const c = actualOf(fundraiser({ revenueCents: 50000, startDate: "2026-11-01", endDate: "2026-11-01" }));
    expect(c.actualContributionCents).toBe(0);
    expect(c.actualRevenueCents).toBe(0);
  });

  it("falls back to expected revenue for a future event that has line items", () => {
    const c = actualOf(
      fundraiser({ revenueCents: 50000, startDate: "2026-11-01", actualSpend: [{ amountCents: 80000 }] }),
    );
    expect(c.actualContributionCents).toBe(30000);
  });

  it("treats an event with no date as not passed, so only line items trigger the fallback", () => {
    expect(actualOf(fundraiser({ revenueCents: 50000, startDate: undefined })).actualContributionCents).toBe(0);
    expect(
      actualOf(fundraiser({ revenueCents: 50000, startDate: undefined, actualSpend: [{ amountCents: 80000 }] }))
        .actualContributionCents,
    ).toBe(30000);
  });

  it("applies the co-host share to actual revenue", () => {
    const c = actualOf(
      fundraiser({ hostShareFraction: 0.5, actualRevenueCents: 40000, actualSpend: [{ amountCents: 100000 }] }),
    );
    expect(c.actualContributionCents).toBe(50000 - 20000);
  });

  it("goes negative when revenue exceeds cost", () => {
    const c = actualOf(fundraiser({ actualRevenueCents: 150000, actualSpend: [{ amountCents: 100000 }] }));
    expect(c.actualContributionCents).toBe(-50000);
  });

  it("counts an explicit zero as collected, not as empty", () => {
    const c = actualOf(fundraiser({ revenueCents: 50000, actualRevenueCents: 0 }));
    expect(c.actualContributionCents).toBe(0);
  });

  it("ignores the field for non-netting and excluded categories", () => {
    const darty = actualOf(
      event({ id: "d", category: "darty", actualRevenueCents: 30000, actualSpend: [{ amountCents: 80000 }] }),
    );
    expect(darty.actualContributionCents).toBe(80000);

    const rush = event({ id: "r", category: "rush", actualRevenueCents: 30000, actualSpend: [{ amountCents: 80000 }] });
    const budget = computeSemesterBudget([rush], categoriesById, [], TODAY);
    expect(budget.actualSpendCents).toBe(0);
    expect(budget.actualRevenueCents).toBe(0);
  });

  it("computeContribution takes entered revenue even with no spend signal", () => {
    expect(
      computeContribution({ netsRevenue: true, actualSpendCents: 0, actualRevenueCents: 900 }).actualContributionCents,
    ).toBe(-900);
  });
});

describe("varianceCents", async () => {
  const { varianceCents } = await import("@/lib/budget");
  it("is positive under plan and negative over", () => {
    expect(varianceCents(10000, 8000)).toBe(2000);
    expect(varianceCents(10000, 12500)).toBe(-2500);
  });
  it("is null until both sides exist", () => {
    expect(varianceCents(null, 5000)).toBeNull();
    expect(varianceCents(10000, 0)).toBeNull();
  });
});

describe("amounts and percentages as shown", async () => {
  const { alertMessage, centsToDisplay, sharePct } = await import("@/lib/budget");
  it("never shows a negative zero", () => {
    expect(centsToDisplay(-0.4)).toBe("$0.00");
    expect(centsToDisplay(-0)).toBe("$0.00");
    expect(centsToDisplay(-150)).toBe("-$1.50");
  });
  it("shows a small share as under 1%, not as nothing", () => {
    expect(sharePct(0.3)).toBe("<1%");
    expect(sharePct(24.6)).toBe("25%");
  });
  it("uses the organization's own word for a semester", () => {
    const text = alertMessage({ type: "cap-expected" }, "Quarter");
    expect(text).toBe("Quarter expected spend has gone over the max budget.");
  });
});

describe("isPaidInFull", async () => {
  const { isPaidInFull } = await import("@/lib/budget");
  it("is true once payments reach or pass the expected figure", () => {
    expect(isPaidInFull(14300, 14300)).toBe(true);
    expect(isPaidInFull(14300, 15000)).toBe(true);
  });
  it("is false with a balance left, nothing paid or nothing expected", () => {
    expect(isPaidInFull(14300, 10000)).toBe(false);
    expect(isPaidInFull(0, 0)).toBe(false);
    expect(isPaidInFull(null, 5000)).toBe(false);
  });
});
