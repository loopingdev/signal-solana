"use client";

import { formatPct, formatUsd } from "@/lib/format";

export interface HeatmapMetric {
  label: string;
  value: string;
  sub?: string;
}

export interface HeatmapTileProps {
  symbol: string;
  quoteSymbol?: string;
  ageLabel?: string;
  venueLabel?: string;
  image?: string | null;
  priceUsd: number;
  change24h: number | null;
  badgeText?: string;
  metrics?: HeatmapMetric[];
  buyRatioPct?: number;
  signalTags?: string[];
  density?: "full" | "medium" | "compact" | "micro";
  flash?: "up" | "down" | "new" | null;
  className?: string;
  title?: string;
  onClick: () => void;
}

export function getHeatmapColors(changePct: number | null): {
  bg: string;
  border: string;
  text: string;
  subtext: string;
} {
  const c = changePct ?? 0;
  if (c >= 6) {
    return {
      bg: "#15803D",
      border: "#22C55E",
      text: "#FFFFFF",
      subtext: "#DCFCE7",
    };
  }
  if (c >= 2.5) {
    return {
      bg: "#166534",
      border: "#16A34A",
      text: "#FFFFFF",
      subtext: "#BBF7D0",
    };
  }
  if (c > 0.25) {
    return {
      bg: "#14532D",
      border: "#15803D",
      text: "#ECFDF5",
      subtext: "#86EFAC",
    };
  }
  if (c >= -0.25) {
    return {
      bg: "#262932",
      border: "#3F4454",
      text: "#E4E4E7",
      subtext: "#A1A1AA",
    };
  }
  if (c > -2.5) {
    return {
      bg: "#7F1D1D",
      border: "#991B1B",
      text: "#FEF2F2",
      subtext: "#FCA5A5",
    };
  }
  if (c > -6) {
    return {
      bg: "#991B1B",
      border: "#DC2626",
      text: "#FFFFFF",
      subtext: "#FECACA",
    };
  }
  return {
    bg: "#B91C1C",
    border: "#EF4444",
    text: "#FFFFFF",
    subtext: "#FEE2E2",
  };
}

export function HeatmapTile({
  symbol,
  quoteSymbol,
  ageLabel,
  venueLabel,
  image,
  priceUsd,
  change24h,
  badgeText,
  metrics,
  buyRatioPct,
  signalTags,
  density = "full",
  flash = null,
  className = "",
  title,
  onClick,
}: HeatmapTileProps) {
  const palette = getHeatmapColors(change24h);
  const isFull = density === "full";
  const isCompact = density === "compact";
  const isMicro = density === "micro";
  const flashClass =
    flash === "up"
      ? "pulse-up"
      : flash === "down"
      ? "pulse-down"
      : flash === "new"
      ? "pulse-new"
      : "";

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xs border text-left transition-all hover:z-20 hover:brightness-115 focus:outline-none ${
        isMicro ? "p-1" : isCompact ? "p-1.5" : isFull ? "p-3" : "p-2"
      } ${flashClass} ${className}`}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
      }}
    >
      {/* Full-box translucent token logo */}
      {image && (
        <img
          src={image}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-[0.18] transition-all duration-300 group-hover:scale-105 group-hover:opacity-[0.26]"
        />
      )}

      {/* Readability scrim */}
      <div className="pointer-events-none absolute inset-0 bg-black/22" />

      {/* Top Row */}
      <div className="relative z-10 flex w-full items-start justify-between gap-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate">
            <span
              className={`truncate font-mono font-bold tracking-tight drop-shadow-sm ${
                isFull
                  ? "text-base"
                  : isMicro
                  ? "text-[11px]"
                  : isCompact
                  ? "text-xs"
                  : "text-sm"
              }`}
              style={{ color: palette.text }}
            >
              {symbol}
            </span>
            {!isCompact && !isMicro && quoteSymbol && (
              <span className="shrink-0 font-mono text-[10px] text-white/75">
                /{quoteSymbol}
              </span>
            )}
            {isFull && ageLabel && ageLabel !== "—" && (
              <span className="shrink-0 rounded bg-black/35 px-1 py-0.5 font-mono text-[9px] text-white/90">
                {ageLabel}
              </span>
            )}
          </div>
          {!isCompact && !isMicro && venueLabel && (
            <div className="truncate font-mono text-[9px] text-white/80">
              {venueLabel}
            </div>
          )}
        </div>

        {!isMicro && badgeText && (
          <span className="shrink-0 rounded border border-white/20 bg-black/40 px-1 py-0.5 font-mono text-[10px] font-bold tabular text-white">
            {badgeText}
          </span>
        )}
      </div>

      {/* Middle: 24h Perf & Price */}
      <div className="relative z-10 my-auto flex flex-wrap items-baseline justify-between gap-x-1.5 py-0.5">
        <span
          className={`font-mono font-bold tabular drop-shadow-sm ${
            isFull
              ? "text-2xl"
              : isMicro
              ? "text-xs"
              : isCompact
              ? "text-sm"
              : "text-lg"
          }`}
          style={{ color: palette.text }}
        >
          {formatPct(change24h)}
        </span>
        <span
          className={`font-mono font-semibold tabular ${
            isMicro ? "text-[9px]" : isCompact ? "text-[10px]" : "text-xs"
          }`}
          style={{ color: palette.subtext }}
        >
          {formatUsd(priceUsd)}
        </span>
      </div>

      {/* Bottom Structured Data */}
      {!isMicro && (
        <div className="relative z-10 w-full space-y-1">
          {metrics && metrics.length > 0 && (
            <div
              className={`grid grid-cols-2 gap-1 rounded bg-black/30 font-mono ${
                isCompact ? "px-1.5 py-1 text-[9px]" : "px-2 py-1.5 text-[10px]"
              }`}
            >
              {metrics.map((m) => (
                <div key={m.label} className="min-w-0">
                  <div className="truncate uppercase tracking-wider text-white/60">
                    {m.label}
                  </div>
                  <div className="truncate font-semibold tabular text-white">
                    {m.value}
                  </div>
                  {isFull && m.sub && (
                    <div className="truncate text-[9px] text-white/75">
                      {m.sub}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isCompact && typeof buyRatioPct === "number" && (
            <div>
              <div className="flex justify-between font-mono text-[9px] tabular text-white/85">
                <span>Buy {buyRatioPct}%</span>
                <span>Sell {100 - buyRatioPct}%</span>
              </div>
              <div className="mt-0.5 flex h-1 w-full overflow-hidden rounded-xs bg-black/40">
                <div
                  className="bg-emerald-300"
                  style={{ width: `${buyRatioPct}%` }}
                />
                <div
                  className="bg-rose-400"
                  style={{ width: `${100 - buyRatioPct}%` }}
                />
              </div>
            </div>
          )}

          {isFull && signalTags && signalTags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {signalTags.slice(0, 2).map((tag, idx) => (
                <span
                  key={idx}
                  className="rounded border border-white/15 bg-black/35 px-1.5 py-0.5 font-mono text-[9px] font-medium text-white/90"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </button>
  );
}
