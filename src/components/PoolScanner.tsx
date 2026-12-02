"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Cpu,
  Droplets,
  LayoutGrid,
  List,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type { SolanaPoolItem, TokenDetailProfile } from "@/lib/types";
import { formatAge, formatPct, formatUsd, shortAddress } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { computeTreemapLayout } from "@/lib/treemap";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { HeatmapTile } from "./HeatmapTile";

interface PoolScannerProps {
  mode: "trending" | "new" | "search";
  pools: SolanaPoolItem[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  tokenProfile?: TokenDetailProfile | null;
  flashes?: Record<string, "up" | "down" | "new">;
  onModeChange: (mode: "trending" | "new") => void;
  onInspectPool: (pool: SolanaPoolItem) => void;
}

export function PoolScanner({
  mode,
  pools,
  loading,
  error,
  searchQuery,
  tokenProfile = null,
  flashes = {},
  onModeChange,
  onInspectPool,
}: PoolScannerProps) {
  const [displayMode, setDisplayMode] = useState<"heatmap" | "table">("heatmap");
  const [hoveredPool, setHoveredPool] = useState<SolanaPoolItem | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleTileMouseMove = (
    e: React.MouseEvent<HTMLDivElement>,
    pool: SolanaPoolItem
  ) => {
    const cardW = 320;
    const cardH = 235;
    const pad = 16;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;

    let x = e.clientX + 16;
    let y = e.clientY + 16;
    if (x + cardW + pad > vw) x = Math.max(pad, e.clientX - cardW - 16);
    if (y + cardH + pad > vh) y = Math.max(pad, e.clientY - cardH - 16);

    setHoveredPool(pool);
    setHoverPos({ x, y });
  };

  // Compute exact 100% x 100% squarified treemap rects for zero-scroll 1-screen fit
  const treemapRects = useMemo(() => {
    const ranked = [...pools]
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
      .slice(0, 36);

    const items = ranked.map((pool) => ({
      data: pool,
      // Power-scaled volume + liquidity weight so leaders are big while smaller pools stay legible
      weight: Math.pow(
        Math.max(1000, pool.volume24hUsd * 0.75 + pool.reserveUsd * 0.25),
        0.38
      ),
    }));

    return computeTreemapLayout(items);
  }, [pools]);

  return (
    <div className="surface-card flex h-full min-h-0 flex-col rounded-md p-2.5">
      {/* Compact Single-Row Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onModeChange("trending")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === "trending"
                ? "bg-zinc-100 text-zinc-950"
                : "border border-zinc-800 bg-[#0C0E13] text-zinc-300 hover:border-zinc-700 hover:text-white"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Smart Momentum
          </button>
          <button
            type="button"
            onClick={() => onModeChange("new")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === "new"
                ? "bg-zinc-100 text-zinc-950"
                : "border border-zinc-800 bg-[#0C0E13] text-zinc-300 hover:border-zinc-700 hover:text-white"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            New Solana Pools
          </button>
          {mode === "search" && (
            <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-200">
              <Activity className="h-3 w-3 text-emerald-400" />
              {searchQuery}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <CoinGeckoAttribution variant="data" className="hidden sm:inline-flex" />
          <div className="flex shrink-0 rounded border border-zinc-800 bg-[#0C0E13] p-0.5">
            <button
              type="button"
              onClick={() => setDisplayMode("heatmap")}
              title="1-Screen Box Heatmap"
              className={`rounded p-1 transition-colors ${
                displayMode === "heatmap"
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("table")}
              title="Table View"
              className={`rounded p-1 transition-colors ${
                displayMode === "table"
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Enriched Coin Info Banner when searching */}
      {mode === "search" && tokenProfile && !loading && (
        <div className="mb-2 shrink-0 rounded border border-zinc-800 bg-[#0C0E13] p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {tokenProfile.image ? (
                <img
                  src={tokenProfile.image}
                  alt={tokenProfile.symbol}
                  className="h-9 w-9 rounded-full border border-zinc-800 bg-zinc-950"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-xs font-bold text-zinc-200">
                  {tokenProfile.symbol.slice(0, 3)}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-white">
                    {tokenProfile.name}
                  </span>
                  <span className="rounded border border-zinc-800 bg-[#111318] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                    {tokenProfile.symbol}
                  </span>
                  {tokenProfile.marketCapRank && (
                    <span className="font-mono text-[10px] text-zinc-400">
                      Rank #{tokenProfile.marketCapRank}
                    </span>
                  )}
                  <span className="font-mono text-[10px] text-zinc-500">
                    {shortAddress(tokenProfile.address)}
                  </span>
                </div>
                {tokenProfile.description && (
                  <p className="mt-0.5 line-clamp-1 max-w-3xl text-[11px] text-zinc-400">
                    {tokenProfile.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular">
              <div>
                <span className="text-[9px] uppercase text-zinc-500">Price </span>
                <span className="font-semibold text-white">
                  {formatUsd(tokenProfile.priceUsd)}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500">MCap </span>
                <span className="font-semibold text-zinc-200">
                  {formatUsd(tokenProfile.marketCapUsd)}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500">FDV </span>
                <span className="font-semibold text-zinc-200">
                  {formatUsd(tokenProfile.fdvUsd)}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500">24h Vol </span>
                <span className="font-semibold text-zinc-200">
                  {formatUsd(tokenProfile.volume24hUsd)}
                </span>
              </div>
              {tokenProfile.athUsd != null && (
                <div>
                  <span className="text-[9px] uppercase text-zinc-500">ATH </span>
                  <span className="font-semibold text-zinc-200">
                    {formatUsd(tokenProfile.athUsd)}
                  </span>
                </div>
              )}
              <Link
                href={buildTokenPath(tokenProfile.name || tokenProfile.symbol, tokenProfile.address)}
                className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-white"
              >
                Full Profile
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (100% remaining viewport height) */}
      {error ? (
        <div className="flex flex-1 items-center justify-center rounded border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          {error}
        </div>
      ) : loading ? (
        <div className="grid flex-1 grid-cols-4 grid-rows-3 gap-1.5 rounded bg-[#090A0D] p-1.5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-xs bg-zinc-900" />
          ))}
        </div>
      ) : pools.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          No Solana pools matched your query. Try another symbol such as JUP, BONK, WIF, or RAY.
        </div>
      ) : displayMode === "heatmap" ? (
        <>
          {/* Mobile Touch-Friendly 2-Column Heatmap Grid */}
          <div className="grid grid-cols-2 gap-1.5 rounded bg-[#090A0D] p-1 md:hidden">
            {treemapRects.map(({ data: pool }) => (
              <div key={pool.id} className="min-h-[146px]">
                <HeatmapTile
                  symbol={pool.baseTokenSymbol}
                  quoteSymbol={pool.quoteTokenSymbol}
                  ageLabel={formatAge(pool.ageHours)}
                  venueLabel={pool.dexName}
                  image={pool.baseTokenImage}
                  priceUsd={pool.priceUsd}
                  change24h={pool.priceChange24h}
                  badgeText={String(pool.signalScore)}
                  metrics={[
                    {
                      label: "Liq",
                      value: formatUsd(pool.reserveUsd),
                    },
                    {
                      label: "Vol",
                      value: formatUsd(pool.volume24hUsd),
                    },
                  ]}
                  density="compact"
                  flash={flashes[pool.id] ?? null}
                  onClick={() => onInspectPool(pool)}
                />
              </div>
            ))}
          </div>

          {/* Desktop 1-Screen Zero-Scroll Squarified Treemap */}
          <div
            onMouseLeave={() => setHoveredPool(null)}
            className="relative hidden h-full min-h-[520px] flex-1 w-full overflow-hidden rounded bg-[#090A0D] md:block"
          >
            {treemapRects.map(({ data: pool, x, y, width, height }) => {
              const area = width * height;
              const density =
                area >= 400 && height >= 25
                  ? "full"
                  : area >= 180 && height >= 16
                  ? "medium"
                  : area >= 100 && height >= 11
                  ? "compact"
                  : "micro";

              return (
                <div
                  key={pool.id}
                  onMouseEnter={(e) => handleTileMouseMove(e, pool)}
                  onMouseMove={(e) => handleTileMouseMove(e, pool)}
                  onMouseLeave={() => setHoveredPool(null)}
                  className="absolute p-[2px]"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                  }}
                >
                  <HeatmapTile
                    symbol={pool.baseTokenSymbol}
                    quoteSymbol={pool.quoteTokenSymbol}
                    ageLabel={formatAge(pool.ageHours)}
                    venueLabel={`${pool.dexName} / ${shortAddress(pool.poolAddress)}`}
                    image={pool.baseTokenImage}
                    priceUsd={pool.priceUsd}
                    change24h={pool.priceChange24h}
                    badgeText={String(pool.aiScore ?? pool.signalScore)}
                    metrics={[
                      {
                        label: "Liq",
                        value: formatUsd(pool.reserveUsd),
                        sub: pool.liquidityHealth,
                      },
                      {
                        label: "Vol",
                        value: formatUsd(pool.volume24hUsd),
                        sub: `${pool.volToLiqRatio}x`,
                      },
                    ]}
                    buyRatioPct={pool.buyRatioPct}
                    signalTags={pool.signals.map((s) => s.label)}
                    density={density}
                    flash={flashes[pool.id] ?? null}
                    onClick={() => onInspectPool(pool)}
                  />
                </div>
              );
            })}
          </div>

          {/* Floating Hover AI Analytics Card (Desktop) */}
          {hoveredPool && (
            <div
              className="pointer-events-none fixed z-50 hidden w-80 rounded-lg border border-zinc-700 bg-[#0B0E14]/98 p-3.5 shadow-2xl backdrop-blur-md md:block"
              style={{ left: hoverPos.x, top: hoverPos.y }}
            >
              <div className="flex items-start justify-between gap-2 border-b border-zinc-800 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  {hoveredPool.baseTokenImage ? (
                    <img
                      src={hoveredPool.baseTokenImage}
                      alt={hoveredPool.baseTokenSymbol}
                      className="h-7 w-7 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[10px] font-bold text-zinc-300">
                      {hoveredPool.baseTokenSymbol.slice(0, 3)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-bold text-white">
                      {hoveredPool.baseTokenSymbol}
                      <span className="font-normal text-zinc-500">
                        /{hoveredPool.quoteTokenSymbol}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[10px] text-zinc-400">
                      {hoveredPool.dexName} • Age {formatAge(hoveredPool.ageHours)}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono tabular">
                  <div className="text-xs font-bold text-white">
                    {formatUsd(hoveredPool.priceUsd)}
                  </div>
                  <div
                    className={`text-[10px] font-semibold ${
                      (hoveredPool.priceChange24h ?? 0) >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {formatPct(hoveredPool.priceChange24h)} (24h)
                  </div>
                </div>
              </div>

              {/* AI Score & Verdict */}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                  <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                  {hoveredPool.aiScore != null ? "AI Rating" : "Signal Score"}
                </span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                      hoveredPool.aiVerdict === "Bullish"
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : hoveredPool.aiVerdict === "Caution"
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                        : "border-zinc-700 bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {hoveredPool.aiVerdict || hoveredPool.liquidityHealth}
                  </span>
                  <span className="text-xs font-bold tabular text-emerald-400">
                    {hoveredPool.aiScore ?? hoveredPool.signalScore}/100
                  </span>
                </div>
              </div>

              {/* AI Analyst Insight */}
              {hoveredPool.aiReason ? (
                <div className="mt-2 space-y-1.5">
                  <p className="text-[11px] leading-relaxed text-zinc-200">
                    {hoveredPool.aiReason}
                  </p>
                  {hoveredPool.aiRisk && (
                    <div className="rounded border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-200">
                      <span className="font-mono font-semibold uppercase text-amber-400">
                        Watch:{" "}
                      </span>
                      {hoveredPool.aiRisk}
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-zinc-500">
                  Queued for next OpenRouter AI evaluation cycle — click tile for instant deep AI analysis.
                </p>
              )}

              {/* Quick Metrics */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded border border-zinc-800 bg-[#111318] p-2 font-mono text-[10px] tabular">
                <div>
                  <div className="text-[9px] uppercase text-zinc-500">Liquidity</div>
                  <div className="font-semibold text-zinc-100">
                    {formatUsd(hoveredPool.reserveUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-zinc-500">24h Vol</div>
                  <div className="font-semibold text-zinc-100">
                    {formatUsd(hoveredPool.volume24hUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-zinc-500">Buy Flow</div>
                  <div className="font-semibold text-emerald-400">
                    {hoveredPool.buyRatioPct}%
                  </div>
                </div>
              </div>

              <div className="mt-2 font-mono text-[9px] text-zinc-500">
                Click tile for full TradingView chart &amp; deep AI brief
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#111318]">
              <tr className="border-b border-zinc-800 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 pl-2">Pool / Venue</th>
                <th className="py-2.5 text-right">Price</th>
                <th className="py-2.5 text-right">24h</th>
                <th className="py-2.5 text-right">Liquidity</th>
                <th className="py-2.5 text-right">24h Volume</th>
                <th className="py-2.5 text-center">Order Flow (24h)</th>
                <th className="py-2.5">Evidence Signals</th>
                <th className="py-2.5 pr-2 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {pools.map((pool) => {
                const healthColor =
                  pool.liquidityHealth === "Healthy"
                    ? "text-emerald-400"
                    : pool.liquidityHealth === "Growing"
                    ? "text-sky-400"
                    : pool.liquidityHealth === "High Risk"
                    ? "text-rose-400"
                    : "text-amber-400";

                const rowFlash =
                  flashes[pool.id] === "up"
                    ? "pulse-up"
                    : flashes[pool.id] === "down"
                    ? "pulse-down"
                    : flashes[pool.id] === "new"
                    ? "pulse-new"
                    : "";

                return (
                  <tr
                    key={pool.id}
                    onClick={() => onInspectPool(pool)}
                    className={`cursor-pointer transition-colors hover:bg-zinc-900/70 ${rowFlash}`}
                  >
                    <td className="py-2.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        {pool.baseTokenImage ? (
                          <img
                            src={pool.baseTokenImage}
                            alt={pool.baseTokenSymbol}
                            className="h-7 w-7 rounded-full border border-zinc-800 bg-zinc-950"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[10px] font-semibold text-zinc-300">
                            {pool.baseTokenSymbol.slice(0, 3)}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-zinc-100">
                            <span>{pool.baseTokenSymbol}</span>
                            <span className="font-normal text-zinc-500">/ {pool.quoteTokenSymbol}</span>
                            <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-normal text-zinc-400">
                              {formatAge(pool.ageHours)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                            <span>{pool.dexName}</span>
                            <span>/</span>
                            <span className="font-mono">{shortAddress(pool.poolAddress)}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 text-right font-mono font-medium tabular text-zinc-100">
                      {formatUsd(pool.priceUsd)}
                    </td>

                    <td
                      className={`py-2.5 text-right font-mono font-semibold tabular ${
                        (pool.priceChange24h ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(pool.priceChange24h)}
                    </td>

                    <td className="py-2.5 text-right">
                      <div className="font-mono font-medium tabular text-zinc-100">
                        {formatUsd(pool.reserveUsd)}
                      </div>
                      <div className={`inline-flex items-center gap-1 text-[10px] font-medium ${healthColor}`}>
                        {pool.liquidityHealth === "High Risk" ? (
                          <ShieldAlert className="h-3 w-3" />
                        ) : pool.liquidityHealth === "Healthy" ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <Droplets className="h-3 w-3" />
                        )}
                        {pool.liquidityHealth}
                      </div>
                    </td>

                    <td className="py-2.5 text-right">
                      <div className="font-mono font-medium tabular text-zinc-100">
                        {formatUsd(pool.volume24hUsd)}
                      </div>
                      <div className="font-mono text-[10px] tabular text-zinc-500">
                        {pool.volToLiqRatio}x Vol/Liq
                      </div>
                    </td>

                    <td className="py-2.5">
                      <div className="mx-auto w-24">
                        <div className="flex justify-between font-mono text-[10px] tabular">
                          <span className="text-emerald-400">{pool.buyRatioPct}%</span>
                          <span className="text-rose-400">{100 - pool.buyRatioPct}%</span>
                        </div>
                        <div className="mt-1 flex h-1.5 overflow-hidden rounded-xs bg-rose-500/35">
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${pool.buyRatioPct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {pool.signals.length > 0 ? (
                          pool.signals.map((sig, idx) => (
                            <span
                              key={idx}
                              title={sig.detail}
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                                sig.severity === "bullish"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                  : sig.severity === "caution"
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                                  : "border-zinc-700 bg-zinc-900 text-zinc-300"
                              }`}
                            >
                              {sig.label}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-zinc-500">Baseline</span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 pr-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="rounded border border-zinc-700 bg-[#0C0E13] px-2 py-0.5 font-mono text-xs font-semibold tabular text-zinc-100">
                          {pool.signalScore}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
