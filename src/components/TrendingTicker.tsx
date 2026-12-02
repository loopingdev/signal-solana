"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { SolanaPoolItem } from "@/lib/types";
import { formatPct, formatUsd } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";

export function TrendingTicker() {
  const [items, setItems] = useState<SolanaPoolItem[]>([]);

  useEffect(() => {
    let active = true;

    const loadTrending = async () => {
      try {
        const res = await fetch("/api/pools?mode=trending", { cache: "no-store" });
        const data = await res.json();
        if (!active || !data?.ok || !Array.isArray(data.pools)) return;
        setItems((data.pools as SolanaPoolItem[]).slice(0, 10));
      } catch {
        // Non-fatal
      }
    };

    void loadTrending();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void loadTrending();
    }, 15_000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (items.length === 0) return null;

  // Duplicate list for seamless infinite DexScreener-style marquee loop
  const looped = [...items, ...items];

  return (
    <div className="flex h-8 w-full items-center overflow-hidden border-t border-zinc-800/90 bg-[#0C0E13]">
      {/* Fixed Left Label */}
      <div className="z-10 flex h-full shrink-0 items-center gap-1.5 border-r border-zinc-800 bg-[#111318] px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
        <TrendingUp className="h-3 w-3 text-emerald-400" />
        <span>Trending</span>
      </div>

      {/* Marquee Track (pauses on hover) */}
      <div className="relative flex-1 overflow-hidden">
        <div className="ticker-track items-center">
          {looped.map((pool, idx) => {
            const rank = (idx % items.length) + 1;
            const isPos = (pool.priceChange24h ?? 0) >= 0;
            const href = `${buildTokenPath(
              pool.baseTokenName || pool.baseTokenSymbol,
              pool.baseTokenAddress
            )}?pool=${encodeURIComponent(pool.poolAddress)}`;

            return (
              <Link
                key={`${pool.id}-${idx}`}
                href={href}
                className="inline-flex shrink-0 items-center gap-1.5 border-r border-zinc-800/70 px-3.5 py-1 font-mono text-[11px] tabular transition-colors hover:bg-zinc-900"
              >
                <span className="text-[10px] font-semibold text-zinc-500">
                  #{rank}
                </span>
                {pool.baseTokenImage ? (
                  <img
                    src={pool.baseTokenImage}
                    alt={pool.baseTokenSymbol}
                    className="h-4 w-4 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                  />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 text-[8px] font-bold text-zinc-300">
                    {pool.baseTokenSymbol.slice(0, 2)}
                  </span>
                )}
                <span className="font-semibold text-zinc-100">
                  {pool.baseTokenSymbol}
                </span>
                <span className="text-zinc-400">{formatUsd(pool.priceUsd)}</span>
                <span
                  className={`font-semibold ${
                    isPos ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatPct(pool.priceChange24h)}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
