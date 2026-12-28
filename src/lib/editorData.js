import "server-only";
import { getEditorSupportingData, getSemesters } from "@/lib/data";
import { computeCategorySpendStats, computeEquipmentContribution } from "@/lib/budget";
import { equipmentItemsForSemester } from "@/lib/equipment";

/**
 * What the event editor needs beyond the calendar's own data. The figures are
 * worked out here rather than in the browser, so every semester's raw event
 * history doesn't have to be sent there.
 */
export async function loadEditorData(semesterId) {
  // The semester list comes from the server, not the caller, so this can only
  // ever read real semesters' events.
  const semesterIds = (await getSemesters()).map((s) => s.id);
  const { drinkPresets, drinkItemGroups, equipmentItems, allEvents } = await getEditorSupportingData(
    semesterId,
    semesterIds,
  );

  const categorySpendStats = Object.fromEntries(computeCategorySpendStats(allEvents));
  const equipmentExpectedCents = equipmentItemsForSemester(equipmentItems, semesterId).reduce(
    (sum, item) => sum + computeEquipmentContribution(item).expectedContributionCents,
    0,
  );

  return { drinkPresets, drinkItemGroups, categorySpendStats, equipmentExpectedCents };
}
