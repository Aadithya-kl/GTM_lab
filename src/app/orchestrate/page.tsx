import { redirect } from "next/navigation";

// The orchestrator now lives beside the plan.
export default function OrchestratePage() {
  redirect("/plan");
}
