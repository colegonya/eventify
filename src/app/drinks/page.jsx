import { getDrinkPresets, getDrinkGroups, getCategories } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { Page } from "@/components/Page";
import { DrinkGroupsEditor } from "@/components/DrinkGroupsEditor";
import { DrinkPresetsEditor } from "@/components/DrinkPresetsEditor";

export default async function DrinksPage() {
  await requireSemesters();
  const [presets, groups, categories] = await Promise.all([
    getDrinkPresets(),
    getDrinkGroups(),
    getCategories(),
  ]);

  return (
    <Page title="Drinks">
      <DrinkGroupsEditor groups={groups} />
      <DrinkPresetsEditor presets={presets} groups={groups} categories={categories} />
    </Page>
  );
}
