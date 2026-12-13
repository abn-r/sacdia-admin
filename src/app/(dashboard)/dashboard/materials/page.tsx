import { redirect } from "next/navigation";
import { MATERIALS_ORDERS_HREF } from "@/lib/materials/routes";

export default function MaterialesIndexPage() {
  redirect(MATERIALS_ORDERS_HREF);
}
