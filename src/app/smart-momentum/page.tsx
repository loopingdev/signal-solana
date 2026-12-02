import { Suspense } from "react";
import { SignalDashboard } from "@/components/SignalDashboard";

export default function SmartMomentumPage() {
  return (
    <Suspense fallback={null}>
      <SignalDashboard initialMode="trending" />
    </Suspense>
  );
}
