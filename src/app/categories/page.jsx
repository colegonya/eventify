import { getCategories } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { Page } from "@/components/Page";
import { CategoriesEditor } from "@/components/CategoriesEditor";

export default async function CategoriesPage() {
  await requireSemesters();
  const categories = await getCategories();

  return (
    <Page title="Categories" narrow>
      <CategoriesEditor categories={categories} />
    </Page>
  );
}
