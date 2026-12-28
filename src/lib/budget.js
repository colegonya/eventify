function sumActualSpend(event) {
  return event.actualSpend.reduce((sum, item) => sum + item.amountCents, 0);
}

export function computeContribution(input) {
  const shareFactor = input.hostShareFraction ?? 1;
  // Revenue is entered for the whole event, same as spend, so the host only
  // nets its own share of it.
  const revenueCents = input.netsRevenue ? (input.revenueCents ?? 0) * shareFactor : 0;
  // Revenue actually collected, when entered, always offsets actual spend,
  // with or without line items. Without it, expected revenue stands in once the
  // event has actual spend or has already happened; a future event with only a
  // projection doesn't drive actual spend negative before it happens.
  const hasActualSpend = input.hasActualSpend ?? input.actualSpendCents > 0;
  let actualRevenueCents = 0;
  if (input.netsRevenue) {
    if (input.actualRevenueCents != null) {
      actualRevenueCents = input.actualRevenueCents * shareFactor;
    } else if (hasActualSpend || input.eventPassed) {
      actualRevenueCents = revenueCents;
    }
  }

  const expectedCostCents = (input.expectedSpendCents ?? 0) * shareFactor;
  const actualCostCents = input.actualSpendCents * shareFactor;

  return {
    expectedContributionCents: expectedCostCents - revenueCents,
    actualContributionCents: actualCostCents - actualRevenueCents,
    expectedRevenueCents: revenueCents,
    actualRevenueCents,
  };
}

// An event has passed once its last day is before today. No date or no
// "today" means we can't tell, so it counts as not passed.
function hasEventPassed(event, todayISO) {
  const lastDay = event.endDate || event.startDate;
  return Boolean(todayISO && lastDay && lastDay < todayISO);
}

export function computeEventContribution(
  event,
  categoriesById,
  todayISO,
) {
  const baseExpectedCents = event.expectedSpendCents;
  const baseActualCents = sumActualSpend(event);
  const category = categoriesById.get(event.category);

  const contribution = computeContribution({
    netsRevenue: category?.netsRevenue ?? false,
    expectedSpendCents: baseExpectedCents,
    actualSpendCents: baseActualCents,
    hasActualSpend: event.actualSpend.length > 0,
    hostShareFraction: event.hostShareFraction,
    revenueCents: event.revenueCents,
    actualRevenueCents: event.actualRevenueCents,
    eventPassed: hasEventPassed(event, todayISO),
  });

  return {
    eventId: event.id,
    baseExpectedCents,
    baseActualCents,
    expectedContributionCents: contribution.expectedContributionCents,
    actualContributionCents: contribution.actualContributionCents,
    expectedRevenueCents: contribution.expectedRevenueCents,
    actualRevenueCents: contribution.actualRevenueCents,
  };
}

export function pctOfCap(cents, maxBudgetCents) {
  return maxBudgetCents > 0 ? Math.round((cents / maxBudgetCents) * 100) : null;
}

/**
 * What's left of the cap once spend is accounted for — the number an officer
 * is actually asking for when they open the Budget page.
 *
 * The page asks it twice. Against expected spend it is the planning figure:
 * money promised to an event that hasn't happened yet is already gone. Against
 * actual spend it is the cash figure: what the chapter has really paid out so
 * far. Reading the actual one alone would show headroom the plan has already
 * spoken for, so the page shows both side by side.
 * Goes negative past the cap, which is the point; callers style it.
 *
 * Null when no cap is set, since "remaining" means nothing without one.
 */
export function remainingUnderCap(spendCents, maxBudgetCents) {
  return maxBudgetCents > 0 ? maxBudgetCents - spendCents : null;
}

// A category's own excludeFromBudgetTotal flag drives this now — see
// types/category.ts — rather than a fixed set of category names.
export function isExcludedFromBudgetTotal(category) {
  return category?.excludeFromBudgetTotal ?? false;
}

// Approval gates spending against the semester cap. A category excluded from
// the budget total never touches the cap, so its events have nothing to
// approve — no pending badge, no approval control on the form.
export function needsBudgetApproval(category) {
  return !isExcludedFromBudgetTotal(category);
}

export function isExpectedSpendPending(event, category) {
  return (
    needsBudgetApproval(category) &&
    event.expectedSpendCents !== null &&
    event.expectedSpendApproval === "pending"
  );
}

// The share-of-cap chip only earns its place when the line actually eats into
// the cap: an excluded category never does, and a zero contribution (no spend
// entered, or a cost fully netted out by revenue) has nothing to show. A
// negative contribution does move the total, so it still reports. Equipment
// calls this without a category, since it belongs to none.
export function capSharePct(contributionCents, maxBudgetCents, category) {
  if (isExcludedFromBudgetTotal(category) || !contributionCents) return null;
  return pctOfCap(contributionCents, maxBudgetCents);
}

// Unlike events, equipment has no co-host share or revenue to net out — its
// contribution is just its own cost.
export function computeEquipmentContribution(item) {
  const baseExpectedCents = item.expectedCostCents;
  const baseActualCents = item.actualSpend.reduce((sum, line) => sum + line.amountCents, 0);

  return {
    itemId: item.id,
    baseExpectedCents,
    baseActualCents,
    expectedContributionCents: baseExpectedCents ?? 0,
    actualContributionCents: baseActualCents,
    expectedRevenueCents: 0,
    actualRevenueCents: 0,
  };
}

export function computeSemesterBudget(
  events,
  categoriesById,
  equipmentItems = [],
  todayISO,
) {
  const perEvent = new Map();
  const perEquipment = new Map();
  let expectedSpendCents = 0;
  let actualSpendCents = 0;
  // How much of each total is revenue netted out, so the page can show the
  // cost behind a net figure instead of a number that shrinks unexplained.
  let expectedRevenueCents = 0;
  let actualRevenueCents = 0;

  for (const event of events) {
    const contribution = computeEventContribution(event, categoriesById, todayISO);
    perEvent.set(event.id, contribution);
    if (!isExcludedFromBudgetTotal(categoriesById.get(event.category))) {
      expectedSpendCents += contribution.expectedContributionCents;
      actualSpendCents += contribution.actualContributionCents;
      expectedRevenueCents += contribution.expectedRevenueCents;
      actualRevenueCents += contribution.actualRevenueCents;
    }
  }

  for (const item of equipmentItems) {
    const contribution = computeEquipmentContribution(item);
    perEquipment.set(item.id, contribution);
    expectedSpendCents += contribution.expectedContributionCents;
    actualSpendCents += contribution.actualContributionCents;
  }

  return {
    expectedSpendCents,
    actualSpendCents,
    expectedRevenueCents,
    actualRevenueCents,
    perEvent,
    perEquipment,
  };
}

/** `period` is what this organization calls a term: "Semester", "Quarter". */
export function alertMessage(alert, period = "Semester") {
  switch (alert.type) {
    case "cap-expected":
      return `${period} expected spend has gone over the max budget.`;
    case "cap-actual":
      return `${period} actual spend has hit 90% of the max budget.`;
    case "over-budget":
      return `"${alert.eventName}" has spent more than its expected budget.`;
    case "missing-expected":
      return `"${alert.eventName}" has no expected spend entered yet.`;
    case "equipment-over-budget":
      return `"${alert.equipmentName}" has spent more than its expected cost.`;
    case "equipment-missing-expected":
      return `"${alert.equipmentName}" has no expected cost entered yet.`;
  }
}

const CAP_WARNING_THRESHOLD = 0.9;

export function computeAlerts(
  semester,
  events,
  budget,
  categoriesById,
  equipmentItems = [],
) {
  const alerts = [];

  if (semester.maxBudgetCents > 0) {
    if (budget.expectedSpendCents > semester.maxBudgetCents) {
      alerts.push({ type: "cap-expected" });
    }
    if (budget.actualSpendCents >= semester.maxBudgetCents * CAP_WARNING_THRESHOLD) {
      alerts.push({ type: "cap-actual" });
    }
  }

  for (const event of events) {
    const category = categoriesById.get(event.category);
    if (category?.isOtherOrgCategory || category?.excludeFromBudgetTotal) continue;

    const contribution = budget.perEvent.get(event.id);
    if (!contribution) continue;

    if (
      contribution.baseExpectedCents !== null &&
      contribution.baseActualCents > contribution.baseExpectedCents
    ) {
      alerts.push({ type: "over-budget", eventId: event.id, eventName: event.name });
    }
    if (contribution.baseExpectedCents === null) {
      alerts.push({ type: "missing-expected", eventId: event.id, eventName: event.name });
    }
  }

  for (const item of equipmentItems) {
    const contribution = budget.perEquipment.get(item.id);
    if (!contribution) continue;

    if (
      contribution.baseExpectedCents !== null &&
      contribution.baseActualCents > contribution.baseExpectedCents
    ) {
      alerts.push({ type: "equipment-over-budget", equipmentId: item.id, equipmentName: item.name });
    }
    if (contribution.baseExpectedCents === null) {
      alerts.push({ type: "equipment-missing-expected", equipmentId: item.id, equipmentName: item.name });
    }
  }

  return alerts;
}

// Typical spend per category, across all semesters, for the "what does this
// usually cost" hint on the event form. Uses each event's own entered
// figures (not co-host/revenue-netted contribution), since the question is
// "what did this event cost," not "what did it cost the host chapter."
export function computeCategorySpendStats(
  events,
) {
  const stats = new Map();

  for (const event of events) {
    const current = stats.get(event.category) ?? {
      avgExpectedCents: null,
      expectedSampleSize: 0,
      avgActualCents: null,
      actualSampleSize: 0,
    };

    if (event.expectedSpendCents !== null) {
      const total = (current.avgExpectedCents ?? 0) * current.expectedSampleSize;
      current.expectedSampleSize += 1;
      current.avgExpectedCents = (total + event.expectedSpendCents) / current.expectedSampleSize;
    }

    if (event.actualSpend.length > 0) {
      const actualCents = sumActualSpend(event);
      const total = (current.avgActualCents ?? 0) * current.actualSampleSize;
      current.actualSampleSize += 1;
      current.avgActualCents = (total + actualCents) / current.actualSampleSize;
    }

    stats.set(event.category, current);
  }

  return stats;
}

/** A slice's share as text. A real amount never reads as 0%. */
export function sharePct(pct) {
  return pct > 0 && pct < 0.5 ? "<1%" : `${Math.round(pct)}%`;
}

// One fixed locale, so the server and every browser print the same text. Built
// once: making a formatter costs far more than using one, and the Budget page
// prints hundreds of amounts.
const DOLLARS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function centsToDisplay(cents) {
  // Rounded first, so a co-host's share of -0.3 cents isn't shown as "-$0.00".
  const dollars = Math.round(cents) / 100;
  const sign = dollars < 0 ? "-" : "";
  return `${sign}$${DOLLARS.format(Math.abs(dollars))}`;
}

// Expected minus actual for one line. Positive means under plan, negative
// means over. Null until both sides exist, since a missing expected or a
// not-yet-paid actual has nothing to compare.
export function varianceCents(expectedCents, actualCents) {
  if (expectedCents === null || expectedCents === undefined) return null;
  if (!actualCents || actualCents <= 0) return null;
  return expectedCents - actualCents;
}

// Whether the payments on a line already cover what was expected. A line with
// nothing expected or nothing paid still has something left to record.
export function isPaidInFull(expectedCents, actualCents) {
  if (expectedCents === null || expectedCents === undefined) return false;
  return actualCents > 0 && actualCents >= expectedCents;
}
