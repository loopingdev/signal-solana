"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Droplets,
  LayoutGrid,
  List,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type { SolanaPoolItem, TokenDetailProfile } from "@/lib/types";
import { formatAge, formatPct, formatUsd, shortAddress } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { computeTreemapLayout } from "@/lib/treemap";
import { HeatmapTile } from "./HeatmapTile";

interface PoolScannerProps {
  mode: "trending" | "new" | "search";
  pools: SolanaPoolItem[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  tokenProfile?: TokenDetailProfile | null;
  flashes?: Record<string, "up" | "down" | "new">;
  lastUpdated?: string | null;
  isPaused?: boolean;
  onModeChange: (mode: "trending" | "new") => void;
  onSearch: (query: string) => void;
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
  lastUpdated = null,
  isPaused = false,
  onModeChange,
  onSearch,
  onInspectPool,
}: PoolScannerProps) {
  const [inputValue, setInputValue] = useState(searchQuery);
  const [displayMode, setDisplayMode] = useState<"heatmap" | "table">("heatmap");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onSearch(inputValue.trim());
    }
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

          {mode !== "search" && (
            <span
              className="ml-1 inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 font-mono text-[10px] text-zinc-400"
              title={
                isPaused
                  ? "Paused due to inactivity — move cursor to resume live updates"
                  : "Reading shared live JSON snapshot every 1s"
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isPaused ? "bg-zinc-500" : "bg-emerald-500"
                }`}
              />
              <span
                className={`font-semibold ${
                  isPaused ? "text-zinc-400" : "text-emerald-400"
                }`}
              >
                {isPaused ? "PAUSED" : "LIVE"}
              </span>
              {lastUpdated && (
                <span className="hidden text-zinc-500 sm:inline tabular">
                  {lastUpdated}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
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

          <form onSubmit={handleSubmit} className="relative flex w-56 items-center sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search symbol or address..."
              className="w-full rounded border border-zinc-800 bg-[#0C0E13] py-1 pl-8 pr-14 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1 rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-200 transition-colors hover:bg-zinc-700"
            >
              Scan
            </button>
          </form>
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
        <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded bg-[#090A0D]">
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
                  badgeText={String(pool.signalScore)}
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
                  title={`${pool.baseTokenSymbol}/${pool.quoteTokenSymbol} (${formatAge(pool.ageHours)}) on ${pool.dexName} | Price: ${formatUsd(pool.priceUsd)} | 24h: ${formatPct(pool.priceChange24h)} | Liq: ${formatUsd(pool.reserveUsd)} (${pool.liquidityHealth}) | 24h Vol: ${formatUsd(pool.volume24hUsd)} (${pool.volToLiqRatio}x) | Buy ${pool.buyRatioPct}% | Score ${pool.signalScore}`}
                  onClick={() => onInspectPool(pool)}
                />
              </div>
            );
          })}
        </div>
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
