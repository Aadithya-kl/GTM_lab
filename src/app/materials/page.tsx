import { redirect } from "next/navigation";

// Prospect materials now live in the BDR workspace.
export default function MaterialsPage() {
  redirect("/bdr");
}
