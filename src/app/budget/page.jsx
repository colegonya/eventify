import { Suspense } from "react";
import Link from "next/link";
import { getEvents, getEquipmentItems, getCategories, getBrandingSettings } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { prefetchForSemester } from "@/lib/semesterPrefetch";
import { resolveSemester } from "@/lib/semesters";
import { todayInTimeZone } from "@/lib/dates";
import {
  computeSemesterBudget,
  computeAlerts,
  centsToDisplay,
  pctOfCap,
  remainingUnderCap,
  alertMessage,
  isExpectedSpendPending,
  capSharePct,
  varianceCents,
  isExcludedFromBudgetTotal,
} from "@/lib/budget";
import { equipmentItemsForSemester } from "@/lib/equipment";
import { SemesterSwitcher } from "@/components/SemesterSwitcher";
import { Masthead } from "@/components/Masthead";
import { BudgetCategoryPieChart } from "@/components/BudgetCategoryPieChart";
import { EquipmentEditorProvider } from "@/components/EquipmentEditorProvider";
import { AddEquipmentButton } from "@/components/AddEquipmentButton";
import { EquipmentItemLink } from "@/components/EquipmentItemLink";
import { updateMaxBudgetAction } from "@/lib/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { SavedNotice } from "@/components/SavedNotice";
import { EQUIPMENT_COLOR } from "@/lib/constants";
import { RecordSpend } from "@/components/RecordSpend";
import BudgetLoading from "./loading";

// Keyed on the semester, so picking another shows the skeleton while it loads.
export default async function BudgetPage({ searchParams }) {
  const params = await searchParams;
  return (
    <Suspense key={String(params.semester)} fallback={<BudgetLoading />}>
      <BudgetContent params={params} />
    </Suspense>
  );
}

async function BudgetContent({ params }) {
  const loadEvents = prefetchForSemester(params.semester, getEvents);
  // Equipment is one list for every semester, so it can start right away.
  const equipmentRead = getEquipmentItems();
  equipmentRead.catch(() => {}); // Abandoned if setup redirects first.
  const semesters = await requireSemesters();

  if (semesters.length === 0) {
    return (
      <div className="p-6">
        <p className="text-brand-ink/75">Nothing set up yet.</p>
      </div>
    );
  }

  const { words, timeZone } = await getBrandingSettings();
  const semester = resolveSemester(semesters, params.semester, todayInTimeZone(timeZone));
  const [events, allEquipment, categories] = await Promise.all([
    loadEvents(semester.id),
    equipmentRead,
    getCategories(),
  ]);
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const equipment = equipmentItemsForSemester(allEquipment, semester.id);
  const todayISO = todayInTimeZone(timeZone);
  const eventsOnlyBudget = computeSemesterBudget(events, categoriesById, [], todayISO);
  const budget = computeSemesterBudget(events, categoriesById, equipment, todayISO);
  const alerts = computeAlerts(semester, events, budget, categoriesById, equipment);

  const expectedPct = pctOfCap(budget.expectedSpendCents, semester.maxBudgetCents) ?? 0;
  const actualPct = pctOfCap(budget.actualSpendCents, semester.maxBudgetCents) ?? 0;
  const expectedRemainingCents = remainingUnderCap(budget.expectedSpendCents, semester.maxBudgetCents);
  const actualRemainingCents = remainingUnderCap(budget.actualSpendCents, semester.maxBudgetCents);

  const eventSort = parseSort(params.eventSort, EVENT_SORT_KEYS);
  const equipmentSort = parseSort(params.equipmentSort, EQUIPMENT_SORT_KEYS);
  const sortHref = (name, sort, key) => {
    const next = new URLSearchParams();
    next.set("semester", semester.id);
    const other = name === "eventSort" ? ["equipmentSort", params.equipmentSort] : ["eventSort", params.eventSort];
    if (other[1]) next.set(other[0], other[1]);
    next.set(name, nextSortValue(sort, key));
    return `/budget?${next.toString()}`;
  };

  const sortedEvents = events
    .filter(
      (e) =>
        !categoriesById.get(e.category)?.isOtherOrgCategory ||
        e.expectedSpendCents !== null ||
        e.actualSpend.length > 0,
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const eventsById = new Map(events.map((e) => [e.id, e]));

  // One donut per spend figure, built the same way: each category's netted
  // contribution plus equipment, keeping only slices that take up real spend.
  const pieFor = (contributionKey) => {
    const categoryTotals = new Map();
    for (const event of events) {
      if (categoriesById.get(event.category)?.excludeFromBudgetTotal) continue;
      const contribution = budget.perEvent.get(event.id);
      if (!contribution) continue;
      const current = categoryTotals.get(event.category) ?? 0;
      categoryTotals.set(event.category, current + contribution[contributionKey]);
    }
    const equipmentTotalCents = equipment.reduce(
      (sum, item) => sum + (budget.perEquipment.get(item.id)?.[contributionKey] ?? 0),
      0,
    );

    const slices = categories
      .map((category) => ({
        category: category.label,
        amountCents: categoryTotals.get(category.id) ?? 0,
        color: category.color,
      }))
      .concat(
        equipmentTotalCents > 0
          ? [{ category: "Equipment", amountCents: equipmentTotalCents, color: EQUIPMENT_COLOR }]
          : [],
      )
      .filter((c) => c.amountCents > 0)
      .sort((a, b) => b.amountCents - a.amountCents);
    const totalCents = slices.reduce((sum, c) => sum + c.amountCents, 0);
    return {
      slices: slices.map((c) => ({
        ...c,
        pct: totalCents > 0 ? (c.amountCents / totalCents) * 100 : 0,
      })),
      totalCents,
    };
  };
  const expectedPie = pieFor("expectedContributionCents");
  const actualPie = pieFor("actualContributionCents");
  const pairedPies = expectedPie.totalCents > 0 && actualPie.totalCents > 0;

  const rows = sortedEvents.map((event) => {
    const contribution = budget.perEvent.get(event.id);
    const capPct = capSharePct(
      contribution?.expectedContributionCents ?? null,
      semester.maxBudgetCents,
      categoriesById.get(event.category),
    );
    const share = sharedLine(event, contribution);
    return {
      event,
      share,
      excluded: isExcludedFromBudgetTotal(categoriesById.get(event.category)),
      expectedRevenueCents: contribution?.expectedRevenueCents ?? 0,
      actualRevenueCents: contribution?.actualRevenueCents ?? 0,
      // Until what was collected is entered, the expected figure stands in.
      revenueIsEstimate: event.actualRevenueCents == null,
      categoryLabel: categoriesById.get(event.category)?.label ?? "Uncategorized",
      href: `/calendar?semester=${semester.id}&month=${event.startDate.slice(0, 7)}&event=${event.id}`,
      expectedDisplay:
        event.expectedSpendCents === null ? "—" : centsToDisplay(event.expectedSpendCents),
      capPct,
      pending: isExpectedSpendPending(event, categoriesById.get(event.category)),
      actualDisplay:
        contribution && contribution.baseActualCents > 0
          ? centsToDisplay(contribution.baseActualCents)
          : "—",
      varianceCents: varianceCents(share.expectedCents, share.actualCents),
    };
  });
  rows.sort(compareRows(eventSort, (a, b) => a.event.startDate.localeCompare(b.event.startDate), (row) => ({
    name: row.event.name,
    category: row.categoryLabel,
    expected: row.event.expectedSpendCents,
    actual: budget.perEvent.get(row.event.id)?.baseActualCents || null,
    difference: row.varianceCents,
  })));
  // Totals follow the top cards: our share only, and nothing from categories
  // the budget leaves out.
  const eventTotals = columnTotals(rows.filter((row) => !row.excluded).map((row) => row.share));
  const countedRows = rows.filter((row) => !row.excluded);
  const eventRevenue = {
    expectedCents: countedRows.reduce((sum, row) => sum + row.expectedRevenueCents, 0),
    actualCents: countedRows.reduce((sum, row) => sum + row.actualRevenueCents, 0),
  };
  const eventTotalNote = [
    rows.some((row) => row.share.isShared) && "our share",
    rows.some((row) => row.excluded && (row.share.expectedCents || row.share.actualCents)) &&
      "counted categories only",
  ]
    .filter(Boolean)
    .join(", ");

  const equipmentRows = [...equipment]
    .map((item) => {
      const contribution = budget.perEquipment.get(item.id);
      // No category argument: equipment belongs to no category, so only the
      // zero-contribution half of the rule can apply to it.
      const capPct = capSharePct(
        contribution?.expectedContributionCents ?? null,
        semester.maxBudgetCents,
      );
      return {
        item,
        expectedDisplay:
          item.expectedCostCents === null ? "—" : centsToDisplay(item.expectedCostCents),
        capPct,
        pending: item.expectedCostCents !== null && item.expectedCostApproval === "pending",
        actualDisplay:
          contribution && contribution.baseActualCents > 0
            ? centsToDisplay(contribution.baseActualCents)
            : "—",
        varianceCents: varianceCents(item.expectedCostCents, contribution?.baseActualCents ?? 0),
      };
    });
  equipmentRows.sort(compareRows(equipmentSort, (a, b) => a.item.priority - b.item.priority, (row) => ({
    name: row.item.name,
    expected: row.item.expectedCostCents,
    actual: budget.perEquipment.get(row.item.id)?.baseActualCents || null,
    difference: row.varianceCents,
  })));
  const equipmentTotals = columnTotals(
    equipment.map((item) => ({
      expectedCents: item.expectedCostCents,
      actualCents: budget.perEquipment.get(item.id)?.baseActualCents ?? 0,
    })),
  );

  // Everything else counting against the cap this semester, excluding
  // equipment entirely — the equipment editor adds back every other item's
  // own expected cost itself, so this must stay events-only.
  const otherSpendExpectedCents = eventsOnlyBudget.expectedSpendCents;

  return (
    <EquipmentEditorProvider
      items={equipment}
      semesterId={semester.id}
      maxBudgetCents={semester.maxBudgetCents}
      otherSpendExpectedCents={otherSpendExpectedCents}
    >
    <div className="flex flex-col gap-6 p-4 md:p-6">
      {params.error === "budget" && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          The budget wasn&apos;t saved. Enter a dollar amount from $0 to $1,000,000, even a rough one.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
        <div className="flex flex-wrap items-center gap-3">
          <Masthead as="h2">{semester.label}</Masthead>
          <SemesterSwitcher
            semesters={semesters}
            selectedId={semester.id}
            basePath="/budget"
            periodLower={words.periodLower}
            periodPluralLower={words.periodPluralLower}
          />
        </div>

        <form
          action={updateMaxBudgetAction}
          className="flex items-center gap-2 rounded-sm border border-brand-ink/20 px-3 py-1.5 text-sm"
        >
          <input type="hidden" name="semesterId" value={semester.id} />
          <label htmlFor="max-budget" className="text-brand-ink/75">Max budget ($)</label>
          <input
            id="max-budget"
            type="number"
            step="0.01"
            min="0"
            name="maxBudget"
            defaultValue={(semester.maxBudgetCents / 100).toFixed(2)}
            className="tabular-figures w-28 rounded-sm border border-brand-ink/20 px-2 py-1 outline-none transition-colors focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15"
          />
          <SubmitButton
            pendingLabel="Saving…"
            className="rounded-sm border border-brand-ink/20 px-3 py-1 text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-1"
          >
            Save
          </SubmitButton>
          <SavedNotice key={params.at} show={params.saved === "budget"} params={["saved", "at"]}>
            Saved
          </SavedNotice>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-paper-line bg-background p-5 shadow-[var(--shadow-resting)]">
          <div className="text-xs font-semibold tracking-wide text-brand-ink/60 uppercase">
            {words.period} Expected Spend
          </div>
          <div className="tabular-figures mt-1 text-3xl font-bold text-brand-ink">
            {centsToDisplay(budget.expectedSpendCents)}
          </div>
          <RevenueBreakdown netCents={budget.expectedSpendCents} revenueCents={budget.expectedRevenueCents} />
          <div className="tabular-figures mt-1 text-xs text-brand-ink/75">
            {expectedPct}% of {centsToDisplay(semester.maxBudgetCents)} cap
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-line">
            <div
              className={`h-full ${expectedPct >= 90 ? "bg-red-600" : "bg-brand-primary"}`}
              style={{ width: `${Math.max(0, Math.min(expectedPct, 100))}%` }}
            />
          </div>
        </div>

        <div className="rounded-md border border-paper-line bg-background p-5 shadow-[var(--shadow-resting)]">
          <div className="text-xs font-semibold tracking-wide text-brand-ink/60 uppercase">
            {words.period} Actual Spend
          </div>
          <div className="tabular-figures mt-1 text-3xl font-bold text-brand-ink">
            {centsToDisplay(budget.actualSpendCents)}
          </div>
          <RevenueBreakdown netCents={budget.actualSpendCents} revenueCents={budget.actualRevenueCents} />
          <div className="tabular-figures mt-1 text-xs text-brand-ink/75">
            {actualPct}% of {centsToDisplay(semester.maxBudgetCents)} cap
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-line">
            <div
              className={`h-full ${actualPct >= 90 ? "bg-red-600" : "bg-brand-primary"}`}
              style={{ width: `${Math.max(0, Math.min(actualPct, 100))}%` }}
            />
          </div>
        </div>

        {/* The question an officer actually opens this page to answer, asked
            two ways: against the plan, and against what's really been paid. */}
        <LeftToSpendCard
          label="Expected"
          remainingCents={expectedRemainingCents}
          spentPct={expectedPct}
        />
        <LeftToSpendCard
          label="Actual"
          remainingCents={actualRemainingCents}
          spentPct={actualPct}
        />
      </div>

      {/* Side by side from lg up when both have data. A chart with nothing to
          show renders nothing, so a lone chart keeps the full width. */}
      <div className={`grid grid-cols-1 gap-4 ${pairedPies ? "lg:grid-cols-2" : ""}`}>
        <BudgetCategoryPieChart
          slices={expectedPie.slices}
          totalCents={expectedPie.totalCents}
          spendLabel="expected spend"
          paired={pairedPies}
        />
        <BudgetCategoryPieChart
          slices={actualPie.slices}
          totalCents={actualPie.totalCents}
          spendLabel="actual spend"
          paired={pairedPies}
        />
      </div>

      {alerts.length > 0 && (
        <details className="group overflow-hidden rounded-md border border-amber-300/70 bg-amber-50/60 shadow-[var(--shadow-resting)] open:bg-amber-50">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-600/50 marker:content-none">
            <span aria-hidden className="text-amber-600">⚠</span>
            {alerts.length} {alerts.length === 1 ? "item needs" : "items need"} attention
            <span className="ml-auto text-xs text-amber-800 group-open:hidden">show</span>
            <span className="ml-auto hidden text-xs text-amber-800 group-open:inline">hide</span>
          </summary>
          <div className="flex flex-col gap-1 border-t border-amber-300/40 px-4 py-3 text-sm text-amber-900">
            {alerts.map((alert, i) => {
              const message = alertMessage(alert);
              const linkedEvent = "eventId" in alert ? eventsById.get(alert.eventId) : undefined;
              if (linkedEvent) {
                return (
                  <Link
                    key={i}
                    href={`/calendar?semester=${semester.id}&month=${linkedEvent.startDate.slice(0, 7)}&event=${linkedEvent.id}`}
                    className="block transition-colors hover:text-brand-primary hover:underline"
                  >
                    {message}
                  </Link>
                );
              }
              if ("equipmentId" in alert) {
                return (
                  <EquipmentItemLink
                    key={i}
                    id={alert.equipmentId}
                    className="block text-left transition-colors hover:text-brand-primary hover:underline"
                  >
                    {message}
                  </EquipmentItemLink>
                );
              }
              return <div key={i}>{message}</div>;
            })}
          </div>
        </details>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-[15px] font-semibold text-brand-ink">Per-event detail</h2>

        {/* Desktop/tablet: table. Below md, a table squishes badges and names — use cards instead. */}
        <div className="hidden overflow-hidden rounded-md border border-paper-line shadow-[var(--shadow-resting)] md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-brand-ink/[0.04] text-left text-brand-ink/75">
                <SortHeader label="Event" sortKey="name" sort={eventSort} href={sortHref("eventSort", eventSort, "name")} right={false} />
                <SortHeader label="Category" sortKey="category" sort={eventSort} href={sortHref("eventSort", eventSort, "category")} right={false} />
                <SortHeader label="Expected" sortKey="expected" sort={eventSort} href={sortHref("eventSort", eventSort, "expected")} right={true} />
                <SortHeader label="Actual" sortKey="actual" sort={eventSort} href={sortHref("eventSort", eventSort, "actual")} right={true} />
                <SortHeader label="Difference" sortKey="difference" sort={eventSort} href={sortHref("eventSort", eventSort, "difference")} right={true} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.event.id}
                  className="border-b border-paper-line bg-background transition-colors last:border-0 hover:bg-surface-2"
                >
                  <td className="p-3">
                    <Link href={row.href} className="text-brand-ink transition-colors hover:text-brand-primary hover:underline">
                      {row.event.name}
                    </Link>
                    <RecordSpend
                      semesterId={semester.id}
                      eventId={row.event.id}
                      eventName={row.event.name}
                      expectedCents={row.event.expectedSpendCents}
                      isShared={row.share.isShared}
                    />
                  </td>
                  <td className="p-3 text-brand-ink/75">
                    {row.categoryLabel}
                    {row.excluded && <div className="text-[11px] text-brand-ink/50">not in budget total</div>}
                  </td>
                  <td className="tabular-figures p-3 text-right text-brand-ink/75">
                    {row.expectedDisplay}
                    {row.capPct !== null && (
                      <span
                        className="ml-1.5 rounded-full bg-brand-ink/[0.06] px-1.5 py-0.5 text-[11px] text-brand-ink/75"
                        title={`Share of the ${words.periodLower} max budget`}
                      >
                        {row.capPct}%
                      </span>
                    )}
                    {row.pending && (
                      <span className="ml-1.5 rounded-full bg-brand-accent/25 px-1.5 py-0.5 text-[11px] font-semibold text-brand-accent-deep">
                        pending approval
                      </span>
                    )}
                    <ShareNote share={row.share} cents={row.share.expectedCents} />
                    <RevenueNote cents={row.expectedRevenueCents} />
                  </td>
                  <td className="tabular-figures p-3 text-right text-brand-ink/75">
                    {row.actualDisplay}
                    <ShareNote share={row.share} cents={row.share.actualCents || null} />
                    <RevenueNote cents={row.actualRevenueCents} estimate={row.revenueIsEstimate} />
                  </td>
                  <td className="tabular-figures p-3 text-right"><VarianceText cents={row.varianceCents} /></td>
                </tr>
              ))}
            </tbody>
            <TotalsFooter totals={eventTotals} leadingCells={2} note={eventTotalNote} revenue={eventRevenue} />
          </table>
        </div>

        <MobileSortLinks keys={EVENT_SORT_KEYS} sort={eventSort} hrefFor={(key) => sortHref("eventSort", eventSort, key)} />
        <div className="flex flex-col divide-y divide-paper-line overflow-hidden rounded-md border border-paper-line shadow-[var(--shadow-resting)] md:hidden">
          {rows.map((row) => (
            <div key={row.event.id} className="bg-background p-3 transition-colors active:bg-surface-2">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={row.href}
                  className="font-medium text-brand-ink transition-colors hover:text-brand-primary hover:underline"
                >
                  {row.event.name}
                </Link>
                <span className="shrink-0 pt-0.5 text-xs text-brand-ink/75">{row.categoryLabel}</span>
              </div>
              <div className="tabular-figures mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-ink/75">
                <span>
                  Expected: {row.expectedDisplay}
                  <ShareNote share={row.share} cents={row.share.expectedCents} />
                  <RevenueNote cents={row.expectedRevenueCents} />
                </span>
                <span>
                  Actual: {row.actualDisplay}
                  <ShareNote share={row.share} cents={row.share.actualCents || null} />
                  <RevenueNote cents={row.actualRevenueCents} estimate={row.revenueIsEstimate} />
                </span>
                {row.excluded && <span className="text-brand-ink/50">not in budget total</span>}
                {row.varianceCents !== null && (
                  <span>
                    <VarianceText cents={row.varianceCents} />
                  </span>
                )}
              </div>
              {(row.capPct !== null || row.pending) && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {row.capPct !== null && (
                    <span
                      className="tabular-figures rounded-full bg-brand-ink/[0.06] px-1.5 py-0.5 text-[11px] text-brand-ink/75"
                      title={`Share of the ${words.periodLower} max budget`}
                    >
                      {row.capPct}% of cap
                    </span>
                  )}
                  {row.pending && (
                    <span className="rounded-full bg-brand-accent/25 px-1.5 py-0.5 text-[11px] font-semibold text-brand-accent-deep">
                      pending approval
                    </span>
                  )}
                </div>
              )}
              <RecordSpend
                semesterId={semester.id}
                eventId={row.event.id}
                eventName={row.event.name}
                expectedCents={row.event.expectedSpendCents}
                isShared={row.share.isShared}
              />
            </div>
          ))}
          <MobileTotals totals={eventTotals} note={eventTotalNote} revenue={eventRevenue} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-brand-ink">Equipment</h2>
          <AddEquipmentButton />
        </div>

        {equipmentRows.length === 0 ? (
          <div className="rounded-md border border-paper-line p-5 text-sm text-brand-ink/50 shadow-[var(--shadow-resting)]">
            No equipment on the wishlist yet.
          </div>
        ) : (
          <>
            {/* Desktop/tablet: table. Below md, a table squishes badges and names — use cards instead. */}
            <div className="hidden overflow-hidden rounded-md border border-paper-line shadow-[var(--shadow-resting)] md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-brand-ink/[0.04] text-left text-brand-ink/75">
                    <SortHeader label="Item" sortKey="name" sort={equipmentSort} href={sortHref("equipmentSort", equipmentSort, "name")} right={false} />
                    <SortHeader label="Expected" sortKey="expected" sort={equipmentSort} href={sortHref("equipmentSort", equipmentSort, "expected")} right={true} />
                    <SortHeader label="Actual" sortKey="actual" sort={equipmentSort} href={sortHref("equipmentSort", equipmentSort, "actual")} right={true} />
                    <SortHeader label="Difference" sortKey="difference" sort={equipmentSort} href={sortHref("equipmentSort", equipmentSort, "difference")} right={true} />
                  </tr>
                </thead>
                <tbody>
                  {equipmentRows.map((row) => (
                    <tr
                      key={row.item.id}
                      className="border-b border-paper-line bg-background transition-colors last:border-0 hover:bg-surface-2"
                    >
                      <td className="p-3">
                        <EquipmentItemLink
                          id={row.item.id}
                          className="text-left text-brand-ink transition-colors hover:text-brand-primary hover:underline"
                        >
                          {row.item.name}
                        </EquipmentItemLink>
                        {row.item.link && (
                          <a
                            href={row.item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1.5 text-xs text-brand-ink/40 transition-colors hover:text-brand-primary"
                          >
                            link ↗
                          </a>
                        )}
                      </td>
                      <td className="tabular-figures p-3 text-right text-brand-ink/75">
                        {row.expectedDisplay}
                        {row.capPct !== null && (
                          <span
                            className="ml-1.5 rounded-full bg-brand-ink/[0.06] px-1.5 py-0.5 text-[11px] text-brand-ink/60"
                            title={`Share of the ${words.periodLower} max budget`}
                          >
                            {row.capPct}%
                          </span>
                        )}
                        {row.pending && (
                          <span className="ml-1.5 rounded-full bg-brand-accent/25 px-1.5 py-0.5 text-[11px] font-semibold text-brand-accent-deep">
                            pending approval
                          </span>
                        )}
                      </td>
                      <td className="tabular-figures p-3 text-right text-brand-ink/75">{row.actualDisplay}</td>
                      <td className="tabular-figures p-3 text-right"><VarianceText cents={row.varianceCents} /></td>
                    </tr>
                  ))}
                </tbody>
                <TotalsFooter totals={equipmentTotals} leadingCells={1} />
              </table>
            </div>

            <MobileSortLinks keys={EQUIPMENT_SORT_KEYS} sort={equipmentSort} hrefFor={(key) => sortHref("equipmentSort", equipmentSort, key)} />
            <div className="flex flex-col divide-y divide-paper-line overflow-hidden rounded-md border border-paper-line shadow-[var(--shadow-resting)] md:hidden">
              {equipmentRows.map((row) => (
                <div key={row.item.id} className="bg-background p-3 transition-colors active:bg-surface-2">
                  <div className="flex items-start justify-between gap-2">
                    <EquipmentItemLink
                      id={row.item.id}
                      className="text-left font-medium text-brand-ink transition-colors hover:text-brand-primary hover:underline"
                    >
                      {row.item.name}
                    </EquipmentItemLink>
                    {row.item.link && (
                      <a
                        href={row.item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 pt-0.5 text-xs text-brand-ink/40 transition-colors hover:text-brand-primary"
                      >
                        link ↗
                      </a>
                    )}
                  </div>
                  <div className="tabular-figures mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-ink/70">
                    <span>Expected: {row.expectedDisplay}</span>
                    <span>Actual: {row.actualDisplay}</span>
                    {row.varianceCents !== null && (
                      <span>
                        <VarianceText cents={row.varianceCents} />
                      </span>
                    )}
                  </div>
                  {(row.capPct !== null || row.pending) && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {row.capPct !== null && (
                        <span
                          className="tabular-figures rounded-full bg-brand-ink/[0.06] px-1.5 py-0.5 text-[11px] text-brand-ink/60"
                          title={`Share of the ${words.periodLower} max budget`}
                        >
                          {row.capPct}% of cap
                        </span>
                      )}
                      {row.pending && (
                        <span className="rounded-full bg-brand-accent/25 px-1.5 py-0.5 text-[11px] font-semibold text-brand-accent-deep">
                          pending approval
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <MobileTotals totals={equipmentTotals} />
            </div>
          </>
        )}
      </div>
    </div>
    </EquipmentEditorProvider>
  );
}

// Revenue-netting categories (a club party charging at the door) lower the
// spend totals, so spell out the cost and revenue behind a net figure.
function RevenueBreakdown({ netCents, revenueCents }) {
  if (!revenueCents) return null;
  return (
    <div className="tabular-figures mt-1 text-xs text-brand-ink/75">
      Net: {centsToDisplay(netCents + revenueCents)} cost − {centsToDisplay(revenueCents)} revenue
    </div>
  );
}

function LeftToSpendCard({ label, remainingCents, spentPct }) {
  if (remainingCents === null) return null;
  const over = remainingCents < 0;
  const remainingPct = Math.max(0, 100 - spentPct);
  return (
    <div className="rounded-md border border-paper-line bg-background p-5 shadow-[var(--shadow-resting)]">
      <div className="text-xs font-semibold tracking-wide text-brand-ink/60 uppercase">
        {over ? "Over Cap" : "Left to Spend"} ({label})
      </div>
      <div
        className={`tabular-figures mt-1 text-3xl font-bold ${
          over ? "text-red-600" : "text-brand-ink"
        }`}
      >
        {centsToDisplay(Math.abs(remainingCents))}
      </div>
      <div className="tabular-figures mt-1 text-xs text-brand-ink/75">
        {over ? `${spentPct - 100}% past the cap` : `${remainingPct}% of the cap still open`}
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-line">
        <div
          className={`h-full ${over ? "bg-red-600" : "bg-brand-primary"}`}
          style={{ width: `${over ? 100 : Math.min(remainingPct, 100)}%` }}
        />
      </div>
    </div>
  );
}

// Sums only lines that carry a figure. The difference compares just the lines
// with both an expected and a paid amount, so a line still waiting on its
// bill doesn't read as a saving.
function columnTotals(lines) {
  let expectedCents = 0;
  let actualCents = 0;
  let comparedCents = 0;
  let compared = false;
  for (const line of lines) {
    expectedCents += line.expectedCents ?? 0;
    actualCents += line.actualCents;
    const diff = varianceCents(line.expectedCents, line.actualCents);
    if (diff !== null) {
      comparedCents += diff;
      compared = true;
    }
  }
  return { expectedCents, actualCents, varianceCents: compared ? comparedCents : null };
}

function VarianceText({ cents }) {
  if (cents === null) return <span className="text-brand-ink/50">—</span>;
  if (cents === 0) return <span className="text-brand-ink/75">On plan</span>;
  const over = cents < 0;
  return (
    <span className={over ? "font-semibold text-red-600" : "text-green-700"}>
      {centsToDisplay(Math.abs(cents))} {over ? "over" : "under"}
    </span>
  );
}

function TotalsFooter({ totals, leadingCells, note, revenue }) {
  const hasRevenue = Boolean(revenue?.expectedCents || revenue?.actualCents);
  return (
    <tfoot>
      <tr className="border-t border-paper-line bg-brand-ink/[0.04] font-semibold text-brand-ink">
        <td className="p-3" colSpan={leadingCells}>
          {hasRevenue ? "Total cost" : "Total"}
          {note && <span className="ml-1.5 text-xs font-normal text-brand-ink/60">({note})</span>}
        </td>
        <td className="tabular-figures p-3 text-right">{centsToDisplay(totals.expectedCents)}</td>
        <td className="tabular-figures p-3 text-right">{centsToDisplay(totals.actualCents)}</td>
        <td className="tabular-figures p-3 text-right"><VarianceText cents={totals.varianceCents} /></td>
      </tr>
      {hasRevenue && (
        <>
          <tr className="bg-brand-ink/[0.04] text-brand-ink/75">
            <td className="px-3 py-1" colSpan={leadingCells}>Revenue</td>
            <td className="tabular-figures px-3 py-1 text-right">−{centsToDisplay(revenue.expectedCents)}</td>
            <td className="tabular-figures px-3 py-1 text-right">−{centsToDisplay(revenue.actualCents)}</td>
            <td />
          </tr>
          <tr className="bg-brand-ink/[0.04] font-semibold text-brand-ink">
            <td className="p-3" colSpan={leadingCells}>Net</td>
            <td className="tabular-figures p-3 text-right">{centsToDisplay(totals.expectedCents - revenue.expectedCents)}</td>
            <td className="tabular-figures p-3 text-right">{centsToDisplay(totals.actualCents - revenue.actualCents)}</td>
            <td />
          </tr>
        </>
      )}
    </tfoot>
  );
}

const EVENT_SORT_KEYS = ["name", "category", "expected", "actual", "difference"];
const EQUIPMENT_SORT_KEYS = ["name", "expected", "actual", "difference"];

// "expected-desc" in the URL becomes { key, dir }. Anything unrecognised
// falls back to the table's natural order (date for events, priority for
// equipment).
function parseSort(value, allowedKeys) {
  if (typeof value !== "string") return null;
  const [key, dir] = value.split("-");
  if (!allowedKeys.includes(key) || (dir !== "asc" && dir !== "desc")) return null;
  return { key, dir };
}

// First click sorts ascending, the next flips it, and a third returns to the
// natural order by switching columns.
function nextSortValue(sort, key) {
  return `${key}-${sort?.key === key && sort.dir === "asc" ? "desc" : "asc"}`;
}

// Lines with no figure always sink to the bottom, whichever direction.
function compareRows(sort, naturalOrder, valuesOf) {
  if (!sort) return naturalOrder;
  return (a, b) => {
    const x = valuesOf(a)[sort.key];
    const y = valuesOf(b)[sort.key];
    if (x === null || x === undefined) return y === null || y === undefined ? naturalOrder(a, b) : 1;
    if (y === null || y === undefined) return -1;
    const result = typeof x === "string" ? x.localeCompare(y) : x - y;
    if (result === 0) return naturalOrder(a, b);
    return sort.dir === "asc" ? result : -result;
  };
}

function SortHeader({ label, sortKey, sort, href, right }) {
  const active = sort?.key === sortKey;
  return (
    <th
      className={`p-3 text-xs font-semibold tracking-wide uppercase ${right ? "text-right" : ""}`}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <Link href={href} scroll={false} className="transition-colors hover:text-brand-primary">
        {label}
        <span aria-hidden className="ml-1">{active ? (sort.dir === "asc" ? "↑" : "↓") : ""}</span>
      </Link>
    </th>
  );
}

// Phones show cards instead of tables, so sorting and totals need their own
// controls there.
function MobileSortLinks({ keys, sort, hrefFor }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-ink/75 md:hidden">
      <span>Sort:</span>
      {keys.map((key) => {
        const active = sort?.key === key;
        return (
          <Link
            key={key}
            href={hrefFor(key)}
            scroll={false}
            className={`py-1 capitalize ${active ? "font-semibold text-brand-primary" : ""}`}
          >
            {key}
            {active ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
          </Link>
        );
      })}
    </div>
  );
}

function MobileTotals({ totals, note, revenue }) {
  const hasRevenue = Boolean(revenue?.expectedCents || revenue?.actualCents);
  return (
    <div className="bg-brand-ink/[0.04] p-3 text-brand-ink">
      <div className="font-semibold">
        {hasRevenue ? "Total cost" : "Total"}
        {note && <span className="ml-1.5 text-xs font-normal text-brand-ink/60">({note})</span>}
      </div>
      <div className="tabular-figures mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span>Expected: {centsToDisplay(totals.expectedCents)}</span>
        <span>Actual: {centsToDisplay(totals.actualCents)}</span>
        <span>
          <VarianceText cents={totals.varianceCents} />
        </span>
      </div>
      {hasRevenue && (
        <div className="tabular-figures mt-1 text-xs">
          <div className="text-brand-ink/75">
            Revenue: expected −{centsToDisplay(revenue.expectedCents)}, actual −
            {centsToDisplay(revenue.actualCents)}
          </div>
          <div className="mt-1 font-semibold">
            Net: expected {centsToDisplay(totals.expectedCents - revenue.expectedCents)}, actual{" "}
            {centsToDisplay(totals.actualCents - revenue.actualCents)}
          </div>
        </div>
      )}
    </div>
  );
}

// A co-hosted event's row shows the full bill, but only our share counts
// against the cap.
function sharedLine(event, contribution) {
  const factor = event.hostShareFraction ?? 1;
  return {
    isShared: factor !== 1,
    expectedCents: event.expectedSpendCents === null ? null : event.expectedSpendCents * factor,
    actualCents: (contribution?.baseActualCents ?? 0) * factor,
  };
}

function ShareNote({ share, cents }) {
  if (!share.isShared || cents === null) return null;
  return <div className="text-[11px] text-brand-ink/60">our share {centsToDisplay(cents)}</div>;
}

function RevenueNote({ cents, estimate }) {
  if (!cents) return null;
  return (
    <div className="text-[11px] text-green-700">
      {estimate ? "est. revenue" : "revenue"} {centsToDisplay(cents)}
    </div>
  );
}
