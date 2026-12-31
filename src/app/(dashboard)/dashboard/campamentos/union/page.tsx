import { redirect } from "next/navigation";

/** The union list is the "Solo de unión" scope filter of the single camporee list. */
export default function UnionCamporeesRedirect() {
  redirect("/dashboard/campamentos?scope=union");
}
