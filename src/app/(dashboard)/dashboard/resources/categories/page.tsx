import { redirect } from "next/navigation";

/**
 * Categories are a sheet of the resources page now (contract §5.1). Old links
 * and bookmarks keep working: this route opens the library with the sheet.
 */
export default function ResourceCategoriesRedirect() {
  redirect("/dashboard/resources?sheet=categories");
}
