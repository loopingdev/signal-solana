"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SolanaPoolItem, TokenDetailProfile } from "@/lib/types";
import { formatUsd } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { PoolScanner } from "./PoolScanner";

interface SignalDashboardProps {
  initialMode?: "trending" | "new";
}

type FlashType = "up" | "down" | "new";

const POLL_INTERVAL_MS = 1_000;
const IDLE_PAUSE_MS = 120_000; // Pause live polling after 2m of no user interaction

export function SignalDashboard({ initialMode = "trending" }: SignalDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q")?.trim() || "";

  const [poolMode, setPoolMode] = useState<"trending" | "new" | "search">(initialMode);
  const [searchQuery, setSearchQuery] = useState("");
  const [pools, setPools] = useState<SolanaPoolItem[]>([]);
  const [searchTokenProfile, setSearchTokenProfile] = useState<TokenDetailProfile | null>(null);
  const [poolsLoading, setPoolsLoading] = useState(true);
  const [poolsError, setPoolsError] = useState<string | null>(null);
  const [flashes, setFlashes] = useState<Record<string, FlashType>>({});
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const prevSnapshotRef = useRef<Map<string, SolanaPoolItem>>(new Map());
  const lastSnapshotVersionRef = useRef<string | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const loadPools = useCallback(
    async (mode: "trending" | "new" | "search", q = "", silent = false) => {
      if (!silent) {
        setPoolsLoading(true);
        setPoolsError(null);
      }
      if (mode !== "search") {
        setSearchTokenProfile(null);
      }

      try {
        const url =
          mode === "search"
            ? `/api/pools?mode=search&q=${encodeURIComponent(q)}`
            : `/api/pools?mode=${mode}`;
        const res = await fetch(url, { cache: "no-store" });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Failed to load Solana pools");

        const incoming: SolanaPoolItem[] = data.pools || [];
        const snapshotVersion: string = data.updatedAt || "";

        // Skip re-rendering if the shared JSON snapshot version hasn't changed yet
        if (silent && snapshotVersion && snapshotVersion === lastSnapshotVersionRef.current) {
          return;
        }
        lastSnapshotVersionRef.current = snapshotVersion;

        // Diff against previous snapshot: only pulse boxes with a real visible change
        if (silent && prevSnapshotRef.current.size > 0) {
          const nextFlashes: Record<string, FlashType> = {};
          for (const pool of incoming) {
            const prev = prevSnapshotRef.current.get(pool.id);
            if (!prev) {
              nextFlashes[pool.id] = "new";
              continue;
            }

            const priceChangedVisibly =
              formatUsd(pool.priceUsd) !== formatUsd(prev.priceUsd);
            const relPriceChange =
              prev.priceUsd > 0
                ? (pool.priceUsd - prev.priceUsd) / prev.priceUsd
                : 0;

            if (priceChangedVisibly && Math.abs(relPriceChange) >= 0.0015) {
              nextFlashes[pool.id] = relPriceChange > 0 ? "up" : "down";
            }
          }

          if (Object.keys(nextFlashes).length > 0) {
            setFlashes(nextFlashes);
            if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
            flashTimerRef.current = setTimeout(() => {
              setFlashes({});
            }, 1400);
          }
        }

        prevSnapshotRef.current = new Map(incoming.map((p) => [p.id, p]));
        setPools(incoming);
        setSearchTokenProfile(mode === "search" ? data.tokenProfile || null : null);
        setLastUpdated(
          snapshotVersion
            ? new Date(snapshotVersion).toLocaleTimeString()
            : new Date().toLocaleTimeString()
        );
      } catch (err) {
        if (!silent) {
          setPoolsError(
            err instanceof Error ? err.message : "Failed to load GeckoTerminal pools"
          );
        }
      } finally {
        if (!silent) {
          setPoolsLoading(false);
        }
      }
    },
    []
  );

  // Initial load on route/mode or header search query change
  useEffect(() => {
    prevSnapshotRef.current = new Map();
    lastSnapshotVersionRef.current = null;
    setFlashes({});
    if (urlQuery) {
      setPoolMode("search");
      setSearchQuery(urlQuery);
      loadPools("search", urlQuery, false);
    } else {
      setPoolMode(initialMode);
      setSearchQuery("");
      loadPools(initialMode, "", false);
    }
  }, [initialMode, urlQuery, loadPools]);

  // Track visitor activity & tab visibility so polling pauses when idle or tab is hidden
  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
      setIsPaused(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        setIsPaused(true);
      } else {
        lastActivityRef.current = Date.now();
        setIsPaused(false);
      }
    };

    window.addEventListener("mousemove", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    window.addEventListener("click", markActive, { passive: true });
    window.addEventListener("touchstart", markActive, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("mousemove", markActive);
      window.removeEventListener("keydown", markActive);
      window.removeEventListener("click", markActive);
      window.removeEventListener("touchstart", markActive);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Real-time background polling for Smart Momentum and New Pools (pauses when idle or hidden)
  useEffect(() => {
    if (poolMode === "search") return;

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        setIsPaused(true);
        return;
      }
      if (Date.now() - lastActivityRef.current >= IDLE_PAUSE_MS) {
        setIsPaused(true);
        return;
      }
      loadPools(poolMode, "", true);
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [poolMode, loadPools]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleInspectPool = (pool: SolanaPoolItem) => {
    const path = buildTokenPath(
      pool.baseTokenName || pool.baseTokenSymbol,
      pool.baseTokenAddress
    );
    router.push(`${path}?pool=${encodeURIComponent(pool.poolAddress)}`);
  };

  return (
    <main className="flex h-[calc(100vh-45px)] w-full flex-col overflow-hidden p-2.5">
      <PoolScanner
        mode={poolMode}
        pools={pools}
        loading={poolsLoading}
        error={poolsError}
        searchQuery={searchQuery}
        tokenProfile={searchTokenProfile}
        flashes={flashes}
        lastUpdated={lastUpdated}
        isPaused={isPaused}
        onModeChange={(nextMode) => {
          const targetRoute = nextMode === "new" ? "/new-pools" : "/smart-momentum";
          prevSnapshotRef.current = new Map();
          lastSnapshotVersionRef.current = null;
          setFlashes({});
          setPoolMode(nextMode);
          setSearchQuery("");
          router.push(targetRoute);
          loadPools(nextMode, "", false);
        }}
        onInspectPool={handleInspectPool}
      />
    </main>
  );
}
