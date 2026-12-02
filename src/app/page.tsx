import { Suspense } from "react";
import { SignalDashboard } from "@/components/SignalDashboard";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <SignalDashboard initialMode="trending" />
    </Suspense>
  );
}
