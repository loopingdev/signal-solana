import { Suspense } from "react";
import { SignalDashboard } from "@/components/SignalDashboard";

export default function NewPoolsPage() {
  return (
    <Suspense fallback={null}>
      <SignalDashboard initialMode="new" />
    </Suspense>
  );
}
