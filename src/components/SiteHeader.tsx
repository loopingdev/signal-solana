"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { SolanaMarketToken } from "@/lib/types";
import { formatPct, formatUsd } from "@/lib/format";
import { SignalMark, SolanaIcon } from "./BrandIcons";

export function SiteHeader() {
  const [solToken, setSolToken] = useState<SolanaMarketToken | null>(null);
  const [ecosystemVolume, setEcosystemVolume] = useState<number>(0);
  const [ecosystemMcap, setEcosystemMcap] = useState<number>(0);
  const [cgTier, setCgTier] = useState<string>("keyless");

  useEffect(() => {
    let active = true;
    fetch("/api/narratives")
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.ok) return;
        setSolToken(data.sol || null);
        setEcosystemVolume(data.ecosystemStats?.totalVolume24h || 0);
        setEcosystemMcap(data.ecosystemStats?.totalMarketCap || 0);
        setCgTier(data.tier || "keyless");
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 shrink-0 w-full border-b border-zinc-800 bg-[#090A0D]/95 backdrop-blur-sm">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 bg-[#111318] text-zinc-100">
            <SignalMark className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-wider text-white">SIGNAL</span>
            <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#111318] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
              <SolanaIcon className="h-3 w-3 text-emerald-400" />
              SOLANA
            </span>
            <span className="hidden text-[11px] text-zinc-500 md:inline">
              Discover Solana before everyone talks about it.
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <KpiPill
            label="SOL"
            value={solToken ? formatUsd(solToken.current_price) : "—"}
            sub={solToken ? formatPct(solToken.price_change_percentage_24h) : undefined}
            positive={(solToken?.price_change_percentage_24h ?? 0) >= 0}
          />
          <KpiPill
            label="24h Vol"
            value={ecosystemVolume ? formatUsd(ecosystemVolume) : "—"}
          />
          <KpiPill
            label="MCap"
            value={ecosystemMcap ? formatUsd(ecosystemMcap) : "—"}
          />
          <KpiPill label="Feed" value={`CG ${cgTier}`} />
        </div>
      </div>
    </header>
  );
}

function KpiPill({
  label,
  value,
  sub,
  positive,
}: {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded border border-zinc-800 bg-[#111318] px-2 py-1 font-mono text-[11px] tabular">
      <span className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</span>
      <span className="font-semibold text-zinc-100">{value}</span>
      {sub && (
        <span className={positive ? "text-emerald-400" : "text-rose-400"}>
          {sub}
        </span>
      )}
    </div>
  );
}
