"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  Droplets,
  Globe,
  Info,
  Layers,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type {
  OhlcvCandle,
  PoolTrade,
  SolanaPoolItem,
  TokenAiAnalysis,
  TokenDetailProfile,
} from "@/lib/types";
import { formatAge, formatPct, formatUsd, shortAddress } from "@/lib/format";
import {
  CoinGeckoIcon,
  DiscordIcon,
  GeckoTerminalIcon,
  SolscanIcon,
  TelegramIcon,
  XIcon,
} from "./BrandIcons";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { OhlcvChart } from "./OhlcvChart";

interface TokenDetailPageProps {
  contractAddress: string;
  initialPoolAddress?: string;
}

type BottomTab = "trades" | "pools" | "about";
type MobileSection = "chart" | "ai" | "trades" | "info";

export function TokenDetailPage({
  contractAddress,
  initialPoolAddress = "",
}: TokenDetailPageProps) {
  const [token, setToken] = useState<TokenDetailProfile | null>(null);
  const [activePool, setActivePool] = useState<SolanaPoolItem | null>(null);
  const [selectedPoolAddr, setSelectedPoolAddr] = useState(initialPoolAddress);
  const [poolMenuOpen, setPoolMenuOpen] = useState(false);
  const poolDropdownRef = useRef<HTMLDivElement | null>(null);
  const [chartEngine, setChartEngine] = useState<"tradingview" | "native">("tradingview");
  const [timeframe, setTimeframe] = useState<"minute" | "hour" | "day">("hour");
  const [bottomTab, setBottomTab] = useState<BottomTab>("trades");
  const [mobileSection, setMobileSection] = useState<MobileSection>("chart");
  const [tradesPage, setTradesPage] = useState(1);
  const [poolsPage, setPoolsPage] = useState(1);
  const [ohlcv, setOhlcv] = useState<OhlcvCandle[]>([]);
  const [trades, setTrades] = useState<PoolTrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // OpenRouter AI Token Analysis
  const [aiAnalysis, setAiAnalysis] = useState<TokenAiAnalysis | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean>(true);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const qs = new URLSearchParams({ timeframe });
    if (selectedPoolAddr) qs.set("pool", selectedPoolAddr);

    fetch(`/api/token/${encodeURIComponent(contractAddress)}?${qs.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data.ok) {
          setError(data.error || "Token not found");
          return;
        }
        setToken(data.token);
        setActivePool(data.activePool || null);
        setOhlcv(data.ohlcv || []);
        setTrades(data.trades || []);
        setTradesPage(1);
        setPoolsPage(1);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load token");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

return () => {
      active = false;
    };
  }, [contractAddress, selectedPoolAddr, timeframe]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        poolDropdownRef.current &&
        !poolDropdownRef.current.contains(event.target as Node)
      ) {
        setPoolMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadAiAnalysis = async (forceRefresh = false) => {
    setAiLoading(true);
    try {
      const qs = new URLSearchParams();
      if (selectedPoolAddr) qs.set("pool", selectedPoolAddr);
      if (forceRefresh) qs.set("refresh", "1");
      const res = await fetch(
        `/api/token/${encodeURIComponent(contractAddress)}/analyze?${qs.toString()}`
      );
      const data = await res.json();
      if (data.ok) {
        setAiConfigured(Boolean(data.configured));
        setAiAnalysis(data.analysis || null);
        setAiError(data.error || null);
      } else {
        setAiError(data.error || "Failed to load AI analysis");
      }
    } catch {
      // Non-fatal
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    void loadAiAnalysis(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractAddress, selectedPoolAddr]);

  const handleCopyContract = () => {
    navigator.clipboard.writeText(contractAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading && !token) {
return (
      <main className="grid w-full flex-1 gap-3 px-4 py-4 lg:grid-cols-12 sm:px-5">
        <div className="space-y-3 lg:col-span-8 xl:col-span-9">
          <div className="h-[540px] animate-pulse rounded-lg bg-zinc-900" />
          <div className="h-64 animate-pulse rounded-lg bg-zinc-900" />
        </div>
        <div className="space-y-3 lg:col-span-4 xl:col-span-3">
          <div className="h-80 animate-pulse rounded-lg bg-zinc-900" />
          <div className="h-64 animate-pulse rounded-lg bg-zinc-900" />
        </div>
      </main>
    );
  }

  if (error || !token) {
return (
      <main className="flex w-full flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="surface-card max-w-md rounded-lg p-6 text-center">
          <p className="font-mono text-xs uppercase text-amber-400">Token Lookup</p>
          <h1 className="mt-2 text-lg font-semibold text-white">
            Unable to Load Token Data
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            {error || "No Solana token data found for this contract address."}
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Scanner
          </Link>
        </div>
      </main>
    );
  }

  const totalTraders = (activePool?.buyers24h ?? 0) + (activePool?.sellers24h ?? 0);
  const buyerSharePct =
    totalTraders > 0
      ? Math.round(((activePool?.buyers24h ?? 0) / totalTraders) * 100)
      : 50;

  const healthColor =
    activePool?.liquidityHealth === "Healthy"
      ? "text-emerald-400"
      : activePool?.liquidityHealth === "Growing"
        ? "text-sky-400"
        : activePool?.liquidityHealth === "High Risk"
          ? "text-rose-400"
          : "text-amber-400";

  // Price position between ATL and ATH (0..100%)
  const athRangePct =
    token.athUsd && token.atlUsd && token.athUsd > token.atlUsd
      ? Math.max(
        0,
        Math.min(
          100,
          ((token.priceUsd - token.atlUsd) / (token.athUsd - token.atlUsd)) * 100
        )
      )
      : null;

  const PAGE_SIZE = 10;
  const totalTradesPages = Math.max(1, Math.ceil(trades.length / PAGE_SIZE));
  const pagedTrades = trades.slice(
    (tradesPage - 1) * PAGE_SIZE,
    tradesPage * PAGE_SIZE
  );

  const totalPoolsPages = Math.max(
    1,
    Math.ceil(token.topPools.length / PAGE_SIZE)
  );
  const pagedPools = token.topPools.slice(
    (poolsPage - 1) * PAGE_SIZE,
    poolsPage * PAGE_SIZE
  );
  return (
    <main className="grid w-full flex-1 items-start gap-3 px-3 py-3 lg:grid-cols-12 sm:px-5 sm:py-3.5">
      {/* Mobile-Only Sticky Segmented Navigation (Chart | AI & Stats | Trades | Pools & Info) */}
      <div className="order-1 col-span-full flex gap-1 rounded-lg border border-zinc-800 bg-[#111318] p-1 font-mono text-[11px] lg:hidden">
        {(
          [
            { id: "chart", label: "Chart" },
            { id: "ai", label: "AI & Stats" },
            { id: "trades", label: "Trades" },
            { id: "info", label: "Pools" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMobileSection(tab.id);
              if (tab.id === "trades") setBottomTab("trades");
              if (tab.id === "info") setBottomTab("pools");
            }}
            className={`flex-1 rounded py-2 text-center font-semibold transition-colors ${
              mobileSection === tab.id
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* LEFT MAIN WORKSPACE: Chart + Tabbed Analytics Deck */}
      <div className="order-3 flex min-w-0 flex-col gap-3 lg:order-1 lg:col-span-8 xl:col-span-9">
        {/* Chart Card */}
        <section
          className={`surface-card rounded-lg p-3 sm:p-3.5 ${
            mobileSection === "chart" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            {/* Custom Pool Dropdown with Token Logo */}
            <div className="relative" ref={poolDropdownRef}>
              {activePool && (
                <button
                  type="button"
                  onClick={() => {
                    if (token.topPools.length > 1) {
                      setPoolMenuOpen((prev) => !prev);
                    }
                  }}
                  className={`inline-flex items-center gap-2.5 rounded-md border border-zinc-800 bg-[#0C0E13] px-3 py-1.5 text-left transition-colors ${token.topPools.length > 1
                    ? "cursor-pointer hover:border-zinc-600"
                    : "cursor-default"
                    }`}
                >
                  {token.image || activePool.baseTokenImage ? (
                    <img
                      src={token.image || activePool.baseTokenImage || ""}
                      alt={activePool.baseTokenSymbol}
                      className="h-5 w-5 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[9px] font-bold text-zinc-300">
                      {activePool.baseTokenSymbol.slice(0, 2)}
                    </span>
                  )}
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="font-semibold text-zinc-100">
                      {activePool.baseTokenSymbol}
                      <span className="font-normal text-zinc-500">
                        /{activePool.quoteTokenSymbol}
                      </span>
                    </span>
                    <span className="rounded border border-zinc-800 bg-[#111318] px-1.5 py-0.5 text-[10px] text-zinc-300">
                      {activePool.dexName}
                    </span>
                    <span className="hidden text-[10px] text-zinc-400 sm:inline">
                      Liq {formatUsd(activePool.reserveUsd)}
                    </span>
                    <span className="hidden text-[10px] text-zinc-500 md:inline">
                      {formatAge(activePool.ageHours)}
                    </span>
                  </div>
                  {token.topPools.length > 1 && (
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${poolMenuOpen ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </button>
              )}

              {poolMenuOpen && token.topPools.length > 1 && (
                <div className="absolute top-full left-0 z-30 mt-1.5 w-[calc(100vw-2.5rem)] max-w-sm overflow-hidden rounded-md border border-zinc-800 bg-[#0C0E13] shadow-2xl sm:w-96">
                  <div className="border-b border-zinc-800 bg-[#111318] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Select Liquidity Pool ({token.topPools.length})
                  </div>
                  <div className="max-h-72 divide-y divide-zinc-800/70 overflow-y-auto">
                    {token.topPools.map((p) => {
                      const isSelected = p.poolAddress === activePool?.poolAddress;
return (
                        <button
                          key={p.poolAddress}
                          type="button"
                          onClick={() => {
                            setSelectedPoolAddr(p.poolAddress);
                            setPoolMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-zinc-900 ${isSelected ? "bg-zinc-900/80" : ""
                            }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {token.image || p.baseTokenImage ? (
                              <img
                                src={token.image || p.baseTokenImage || ""}
                                alt={p.baseTokenSymbol}
                                className="h-6 w-6 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                              />
                            ) : (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[9px] font-bold text-zinc-300">
                                {p.baseTokenSymbol.slice(0, 2)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-mono text-xs">
                                <span className="truncate font-semibold text-zinc-100">
                                  {p.baseTokenSymbol}/{p.quoteTokenSymbol}
                                </span>
                                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-400">
                                  {formatAge(p.ageHours)}
                                </span>
                              </div>
                              <div className="truncate font-mono text-[10px] text-zinc-500">
                                {p.dexName} / {shortAddress(p.poolAddress)}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5 text-right font-mono tabular">
                            <div>
                              <div className="text-[11px] font-semibold text-zinc-200">
                                Liq {formatUsd(p.reserveUsd)}
                              </div>
                              <div className="text-[10px] text-zinc-500">
                                Vol {formatUsd(p.volume24hUsd)}
                              </div>
                            </div>
                            <div className="w-4">
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Chart Engine & Timeframe Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded border border-zinc-800 bg-[#0C0E13] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setChartEngine("tradingview")}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${chartEngine === "tradingview"
                    ? "bg-zinc-100 font-semibold text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                    }`}
                >
                  TradingView
                </button>
                <button
                  type="button"
                  onClick={() => setChartEngine("native")}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${chartEngine === "native"
                    ? "bg-zinc-100 font-semibold text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                    }`}
                >
                  OHLCV
                </button>
              </div>

              {chartEngine === "native" && (
                <div className="flex gap-1 rounded border border-zinc-800 bg-[#0C0E13] p-0.5 text-xs">
                  {(
                    [
                      { id: "minute", label: "15m" },
                      { id: "hour", label: "1h" },
                      { id: "day", label: "1d" },
                    ] as const
                  ).map((tf) => (
                    <button
                      key={tf.id}
                      type="button"
                      onClick={() => setTimeframe(tf.id)}
                      className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${timeframe === tf.id
                        ? "bg-zinc-100 font-semibold text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                        }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {chartEngine === "tradingview" && activePool ? (
            <div className="h-[360px] w-full overflow-hidden rounded-md border border-zinc-800 bg-[#0B0E14] sm:h-[460px] lg:h-[540px]">
              <iframe
                key={activePool.poolAddress}
                title={`${activePool.baseTokenSymbol}/${activePool.quoteTokenSymbol} TradingView Chart`}
                src={`https://www.geckoterminal.com/solana/pools/${encodeURIComponent(activePool.poolAddress)}?embed=1&info=0&swaps=0&grayscale=0&light_chart=0&chart_type=price&resolution=15m`}
                className="h-full w-full border-0"
                allow="clipboard-write"
                allowFullScreen
              />
            </div>
          ) : (
            <OhlcvChart candles={ohlcv} height={420} />
          )}
        </section>

        {/* Tabbed Bottom Analytics Deck */}
        <section
          className={`surface-card rounded-lg ${
            mobileSection === "trades" || mobileSection === "info"
              ? "block"
              : "hidden lg:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5 sm:px-4">
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setBottomTab("trades")}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${bottomTab === "trades"
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Live Trades ({trades.length})
              </button>
              <button
                type="button"
                onClick={() => setBottomTab("pools")}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${bottomTab === "pools"
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                Liquidity Pools ({token.topPools.length})
              </button>
              <button
                type="button"
                onClick={() => setBottomTab("about")}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${bottomTab === "about"
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
              >
                <Info className="h-3.5 w-3.5" />
                About &amp; Supply
              </button>
            </div>
            <div className="flex items-center gap-3">
              <CoinGeckoAttribution variant="data" />
              <span className="hidden font-mono text-[10px] text-zinc-500 sm:inline">
                {activePool ? `${activePool.dexName} / ${shortAddress(activePool.poolAddress)}` : "Solana"}
              </span>
            </div>
          </div>

          <div className="p-3 sm:p-4">
            {bottomTab === "trades" && (
              <div>
                {trades.length === 0 ? (
                  <p className="py-8 text-center text-xs text-zinc-500">
                    No recent onchain trades returned for this pool.
                  </p>
                ) : (
                  <>
                    {/* Mobile Compact Trade Cards */}
                    <div className="divide-y divide-zinc-800/70 sm:hidden">
                      {pagedTrades.map((t, idx) => (
                        <div
                          key={`${t.txHash}-m-${idx}`}
                          className="flex items-center justify-between gap-2 py-2.5 font-mono text-[11px] tabular"
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                  t.kind === "buy"
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : "bg-rose-500/15 text-rose-400"
                                }`}
                              >
                                {t.kind}
                              </span>
                              <span className="text-[10px] text-zinc-400">
                                {formatTimeAgo(t.timestamp)}
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              {t.txFromAddress ? shortAddress(t.txFromAddress) : "Maker"} •{" "}
                              {t.txHash ? (
                                <a
                                  href={`https://solscan.io/tx/${t.txHash}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-zinc-300 underline"
                                >
                                  Tx
                                </a>
                              ) : (
                                "—"
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <div
                              className={`text-xs font-semibold ${
                                t.kind === "buy" ? "text-emerald-300" : "text-rose-300"
                              }`}
                            >
                              {formatUsd(t.volumeUsd)}
                            </div>
                            <div className="text-[10px] text-zinc-400">
                              @ {formatUsd(t.priceUsd)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full min-w-[600px] text-left font-mono text-[11px] tabular">
                    <thead className="bg-[#111318] text-[10px] uppercase tracking-wider text-zinc-500">
                      <tr className="border-b border-zinc-800">
                        <th className="pb-2">Time</th>
                        <th className="pb-2">Type</th>
                        <th className="pb-2 text-right">Total (USD)</th>
                        <th className="pb-2 text-right">Price</th>
                        <th className="pb-2 text-right">Maker</th>
                        <th className="pb-2 text-right">Tx</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {pagedTrades.map((t, idx) => (
                        <tr key={`${t.txHash}-${idx}`} className="hover:bg-zinc-900/50">
                          <td className="py-2 text-zinc-400">
                            {formatTimeAgo(t.timestamp)}
                          </td>
                          <td className="py-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${t.kind === "buy"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-rose-500/15 text-rose-400"
                                }`}
                            >
                              {t.kind}
                            </span>
                          </td>
                          <td
                            className={`py-2 text-right font-semibold ${t.kind === "buy" ? "text-emerald-300" : "text-rose-300"
                              }`}
                          >
                            {formatUsd(t.volumeUsd)}
                          </td>
                          <td className="py-2 text-right text-zinc-300">
                            {formatUsd(t.priceUsd)}
                          </td>
                          <td className="py-2 text-right text-zinc-400">
                            {t.txFromAddress ? (
                              <a
                                href={`https://solscan.io/account/${t.txFromAddress}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-white hover:underline"
                              >
                                {shortAddress(t.txFromAddress)}
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2 text-right">
                            {t.txHash ? (
                              <a
                                href={`https://solscan.io/tx/${t.txHash}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-zinc-300 hover:text-white hover:underline"
                              >
                                {shortAddress(t.txHash)}
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                    </div>
                  </>
                )}
                {trades.length > PAGE_SIZE && (
                  <PaginationBar
                    page={tradesPage}
                    totalPages={totalTradesPages}
                    totalItems={trades.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setTradesPage}
                  />
                )}
              </div>
            )}

            {bottomTab === "pools" && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left font-mono text-[11px] tabular">
                  <thead className="bg-[#111318] text-[10px] uppercase tracking-wider text-zinc-500">
                    <tr className="border-b border-zinc-800">
                      <th className="pb-2">Pool / DEX</th>
                      <th className="pb-2 text-right">Price</th>
                      <th className="pb-2 text-right">24h</th>
                      <th className="pb-2 text-right">Liquidity</th>
                      <th className="pb-2 text-right">24h Volume</th>
                      <th className="pb-2 text-right">Buy Flow</th>
                      <th className="pb-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {pagedPools.map((p) => {
                      const isCurrent = p.poolAddress === activePool?.poolAddress;
return (
                        <tr
                          key={p.poolAddress}
                          onClick={() => setSelectedPoolAddr(p.poolAddress)}
                          className={`cursor-pointer transition-colors hover:bg-zinc-900/70 ${isCurrent ? "bg-zinc-900/60" : ""
                            }`}
                        >
                          <td className="py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-zinc-100">
                                {p.baseTokenSymbol}/{p.quoteTokenSymbol}
                              </span>
                              <span className="rounded border border-zinc-800 bg-[#0C0E13] px-1.5 py-0.5 text-[9px] text-zinc-300">
                                {p.dexName}
                              </span>
                              <span className="text-[10px] text-zinc-500">
                                {formatAge(p.ageHours)}
                              </span>
                              {isCurrent && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                                  ACTIVE
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 text-right text-zinc-200">
                            {formatUsd(p.priceUsd)}
                          </td>
                          <td
                            className={`py-2.5 text-right font-semibold ${(p.priceChange24h ?? 0) >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                              }`}
                          >
                            {formatPct(p.priceChange24h)}
                          </td>
                          <td className="py-2.5 text-right text-zinc-200">
                            <div>{formatUsd(p.reserveUsd)}</div>
                            <div className="text-[9px] text-zinc-500">
                              {p.liquidityHealth}
                            </div>
                          </td>
                          <td className="py-2.5 text-right text-zinc-200">
                            <div>{formatUsd(p.volume24hUsd)}</div>
                            <div className="text-[9px] text-zinc-500">
                              {p.volToLiqRatio}x Vol/Liq
                            </div>
                          </td>
                          <td className="py-2.5 text-right text-emerald-400">
                            {p.buyRatioPct}%
                          </td>
                          <td className="py-2.5 text-right font-bold text-zinc-100">
                            {p.signalScore}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {token.topPools.length > PAGE_SIZE && (
                  <PaginationBar
                    page={poolsPage}
                    totalPages={totalPoolsPages}
                    totalItems={token.topPools.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPoolsPage}
                  />
                )}
              </div>
            )}

            {bottomTab === "about" && (
              <div className="space-y-4">
                {token.categories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-zinc-500" />
                    {token.categories.map((cat) => (
                      <span
                        key={cat}
                        className="rounded border border-zinc-800 bg-[#0C0E13] px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs leading-relaxed text-zinc-300">
                  {token.description ||
                    `${token.name} (${token.symbol}) is an SPL token trading on Solana decentralized exchanges. Live pricing, liquidity depth, and onchain swap telemetry are aggregated via CoinGecko and GeckoTerminal.`}
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <MiniMetric
                    label="Circulating Supply"
                    value={
                      token.circulatingSupply
                        ? formatSupply(token.circulatingSupply)
                        : "—"
                    }
                  />
                  <MiniMetric
                    label="Total Supply"
                    value={
                      token.totalSupply
                        ? formatSupply(Number(token.totalSupply))
                        : "—"
                    }
                  />
                  <MiniMetric
                    label="Max Supply"
                    value={
                      token.maxSupply ? formatSupply(token.maxSupply) : "Uncapped"
                    }
                  />
                  <MiniMetric
                    label="Token Decimals"
                    value={token.decimals != null ? String(token.decimals) : "—"}
                  />
                </div>

                {athRangePct !== null && (
                  <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      <span>Historical Range (ATL → ATH)</span>
                      <span>
                        From ATH:{" "}
                        <span className="text-rose-400">
                          {formatPct(token.athChangePct)}
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-xs bg-zinc-800">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${athRangePct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular text-zinc-300">
                      <span>ATL {formatUsd(token.atlUsd)}</span>
                      <span>Now {formatUsd(token.priceUsd)}</span>
                      <span>ATH {formatUsd(token.athUsd)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* RIGHT INTELLIGENCE SIDEBAR (Identity always visible at top on mobile; AI/Metrics/Flow shown under AI & Stats tab) */}
      <aside className="order-2 flex flex-col gap-3 lg:order-2 lg:col-span-4 xl:col-span-3">
        {/* Identity & Price Card (Always visible on both mobile and desktop) */}
        <section className="surface-card rounded-lg p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            {token.image ? (
              <img
                src={token.image}
                alt={token.symbol}
                className="h-11 w-11 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-xs font-bold text-zinc-200">
                {token.symbol.slice(0, 3)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="truncate text-base font-semibold text-white">
                  {token.name}
                </h1>
                <span className="rounded border border-zinc-800 bg-[#0C0E13] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                  {token.symbol}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                {token.marketCapRank && (
                  <span className="rounded border border-zinc-800 bg-[#0C0E13] px-1.5 py-0.5 text-zinc-400">
                    Rank #{token.marketCapRank}
                  </span>
                )}
                {token.gtScore != null && (
                  <span className="rounded border border-zinc-800 bg-[#0C0E13] px-1.5 py-0.5 text-zinc-300">
                    GT {token.gtScore.toFixed(0)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCopyContract}
                  title={token.address}
                  className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0C0E13] px-1.5 py-0.5 text-zinc-300 hover:border-zinc-600 hover:text-white"
                >
                  {shortAddress(token.address)}
                  {copied ? (
                    <Check className="h-2.5 w-2.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-2.5 w-2.5 text-zinc-500" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Spot Price */}
          <div className="mt-4 flex items-baseline justify-between border-t border-zinc-800 pt-3">
            <div className="font-mono text-2xl font-bold tabular text-white">
              {formatUsd(token.priceUsd)}
            </div>
            {token.priceChange24h != null && (
              <span
                className={`rounded px-2 py-0.5 font-mono text-xs font-semibold tabular ${token.priceChange24h >= 0
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-rose-500/15 text-rose-400"
                  }`}
              >
                {formatPct(token.priceChange24h)}
              </span>
            )}
          </div>

          {/* Multi-Timeframe Performance Matrix */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {[
              { label: "5M", val: activePool?.priceChange5m ?? null },
              { label: "1H", val: activePool?.priceChange1h ?? null },
              { label: "6H", val: activePool?.priceChange6h ?? null },
              { label: "24H", val: activePool?.priceChange24h ?? token.priceChange24h },
            ].map((tf) => {
              const isPos = (tf.val ?? 0) >= 0;
return (
                <div
                  key={tf.label}
                  className="rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1.5 text-center font-mono"
                >
                  <div className="text-[9px] text-zinc-500">{tf.label}</div>
                  <div
                    className={`mt-0.5 text-[11px] font-semibold tabular ${tf.val == null
                      ? "text-zinc-500"
                      : isPos
                        ? "text-emerald-400"
                        : "text-rose-400"
                      }`}
                  >
                    {formatPct(tf.val)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Official Links & Socials */}
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-800 pt-3 text-[11px]">
            <a
              href={`https://solscan.io/token/${token.address}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
            >
              <SolscanIcon className="h-3.5 w-3.5" />
              Solscan
            </a>
            <a
              href={`https://www.geckoterminal.com/solana/tokens/${token.address}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
            >
              <GeckoTerminalIcon className="h-3.5 w-3.5" />
              GeckoTerminal
            </a>
            {token.coingeckoCoinId && (
              <a
                href={`https://www.coingecko.com/en/coins/${token.coingeckoCoinId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <CoinGeckoIcon className="h-3.5 w-3.5" />
                CoinGecko
              </a>
            )}
            {token.websites[0] && (
              <a
                href={token.websites[0]}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <Globe className="h-3.5 w-3.5" />
                Website
              </a>
            )}
            {token.twitterHandle && (
              <a
                href={`https://x.com/${token.twitterHandle.replace(/^@/, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <XIcon className="h-3 w-3" />
                @{token.twitterHandle.replace(/^@/, "")}
              </a>
            )}
            {token.telegramHandle && (
              <a
                href={
                  token.telegramHandle.startsWith("http")
                    ? token.telegramHandle
                    : `https://t.me/${token.telegramHandle.replace(/^@/, "")}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <TelegramIcon className="h-3.5 w-3.5 text-sky-400" />
                Telegram
              </a>
            )}
            {token.discordUrl && (
              <a
                href={token.discordUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
              >
                <DiscordIcon className="h-3.5 w-3.5 text-indigo-400" />
                Discord
              </a>
            )}
          </div>
        </section>

        {/* OpenRouter AI Token Analysis */}
        <section
          className={`surface-card rounded-lg p-4 ${
            mobileSection === "ai" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              AI Signal Analysis
            </h2>
            {aiConfigured && (
              <button
                type="button"
                onClick={() => void loadAiAnalysis(true)}
                disabled={aiLoading}
                title="Re-run OpenRouter analysis on live data"
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0C0E13] px-2 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-2.5 w-2.5 ${aiLoading ? "animate-spin" : ""}`} />
                {aiLoading ? "Analyzing" : "Refresh"}
              </button>
            )}
          </div>

          {!aiConfigured ? (
            <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-400">
              Add <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-200">OPENROUTER_API_KEY</code> in{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-200">.env</code> to enable live OpenRouter AI scoring and token analysis.
            </p>
          ) : aiLoading && !aiAnalysis ? (
            <div className="mt-3 space-y-2">
              <div className="h-5 w-1/2 animate-pulse rounded bg-zinc-800" />
              <div className="h-12 animate-pulse rounded bg-zinc-900" />
              <div className="h-10 animate-pulse rounded bg-zinc-900" />
            </div>
          ) : aiAnalysis ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    aiAnalysis.verdict === "Strong Momentum"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : aiAnalysis.verdict === "Accumulation"
                      ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                      : aiAnalysis.verdict === "High Risk"
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                      : "border-zinc-700 bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {aiAnalysis.verdict}
                </span>
                <span className="font-mono text-sm font-bold tabular text-white">
                  {aiAnalysis.aiScore}
                  <span className="text-[11px] font-normal text-zinc-500">/100</span>
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-xs bg-zinc-800">
                <div
                  className={`h-full ${
                    aiAnalysis.aiScore >= 70
                      ? "bg-emerald-500"
                      : aiAnalysis.aiScore >= 45
                      ? "bg-sky-500"
                      : "bg-rose-500"
                  }`}
                  style={{ width: `${aiAnalysis.aiScore}%` }}
                />
              </div>

              <p className="text-xs leading-relaxed text-zinc-300">
                {aiAnalysis.summary}
              </p>

              {aiAnalysis.bullishFactors.length > 0 && (
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    Key Strengths
                  </div>
                  {aiAnalysis.bullishFactors.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-1.5 text-[11px] text-zinc-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}

              {aiAnalysis.riskFactors.length > 0 && (
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    Risk Factors
                  </div>
                  {aiAnalysis.riskFactors.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-1.5 text-[11px] text-zinc-400"
                    >
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-2.5 text-[11px] text-amber-300/90">
              {aiError || "AI analysis temporarily unavailable. Click Refresh to retry."}
            </p>
          )}
        </section>

        {/* Market & Liquidity Metrics Grid */}
        <section
          className={`surface-card rounded-lg p-4 ${
            mobileSection === "ai" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              <BarChart2 className="h-3.5 w-3.5 text-zinc-500" />
              Market &amp; Pool Metrics
            </h2>
            {activePool && (
              <span className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${healthColor}`}>
                {activePool.liquidityHealth === "High Risk" ? (
                  <ShieldAlert className="h-3 w-3" />
                ) : (
                  <ShieldCheck className="h-3 w-3" />
                )}
                {activePool.liquidityHealth}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <MiniMetric label="Market Cap" value={formatUsd(token.marketCapUsd)} />
            <MiniMetric label="FDV" value={formatUsd(token.fdvUsd)} />
            <MiniMetric
              label="Pool Liquidity"
              value={formatUsd(activePool?.reserveUsd ?? token.totalReserveUsd)}
              sub={
                token.totalReserveUsd && activePool
                  ? `Total ${formatUsd(token.totalReserveUsd)}`
                  : undefined
              }
            />
            <MiniMetric
              label="24h Volume"
              value={formatUsd(activePool?.volume24hUsd ?? token.volume24hUsd)}
              sub={activePool ? `${activePool.volToLiqRatio}x Vol/Liq` : undefined}
            />
            <MiniMetric
              label="1h Volume"
              value={formatUsd(activePool?.volume1hUsd ?? null)}
              sub={activePool ? `Age ${formatAge(activePool.ageHours)}` : undefined}
            />
            <MiniMetric
              label="Holders"
              value={token.holdersCount ? token.holdersCount.toLocaleString() : "—"}
              icon={<Users className="h-3 w-3 text-zinc-500" />}
            />
          </div>

          <div className="mt-3 flex justify-end border-t border-zinc-800/80 pt-2">
            <CoinGeckoAttribution variant="price" />
          </div>
        </section>

        {/* 24h Order Flow & Trader Breakdown */}
        {activePool && (
          <section
            className={`surface-card rounded-lg p-4 ${
              mobileSection === "ai" ? "block" : "hidden lg:block"
            }`}
          >
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              24h Order Flow &amp; Traders
            </h2>

            {/* Buys vs Sells */}
            <div className="mt-3">
              <div className="flex justify-between font-mono text-[11px] tabular">
                <span className="text-emerald-400">
                  Buys {activePool.buys24h.toLocaleString()} ({activePool.buyRatioPct}%)
                </span>
                <span className="text-rose-400">
                  Sells {activePool.sells24h.toLocaleString()} ({100 - activePool.buyRatioPct}%)
                </span>
              </div>
              <div className="mt-1 flex h-2 overflow-hidden rounded-xs bg-rose-500/35">
                <div
                  className="bg-emerald-500"
                  style={{ width: `${activePool.buyRatioPct}%` }}
                />
              </div>
            </div>

            {/* Unique Buyers vs Sellers */}
            <div className="mt-3">
              <div className="flex justify-between font-mono text-[11px] tabular">
                <span className="text-emerald-300">
                  Buyers {activePool.buyers24h.toLocaleString()}
                </span>
                <span className="text-rose-300">
                  Sellers {activePool.sellers24h.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded-xs bg-rose-500/35">
                <div
                  className="bg-emerald-400"
                  style={{ width: `${buyerSharePct}%` }}
                />
              </div>
            </div>

            {/* Signal Score + Evidence */}
            <div className="mt-4 border-t border-zinc-800 pt-3">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-[10px] uppercase tracking-wider text-zinc-400">
                  Signal Score
                </span>
                <span className="font-bold tabular text-emerald-400">
                  {activePool.signalScore}/100
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-xs bg-zinc-800">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${activePool.signalScore}%` }}
                />
              </div>

              <div className="mt-3 space-y-1.5">
                {activePool.signals.length > 0 ? (
                  activePool.signals.map((sig, i) => (
                    <div
                      key={i}
                      className="rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-2 text-xs"
                    >
                      <div className="font-mono text-[11px] font-semibold text-zinc-100">
                        {sig.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        {sig.detail}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    Baseline liquidity flow — no unusual spikes detected.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
      </aside>
    </main>
  );
}

function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3 font-mono text-[11px] tabular">
      <span className="text-zinc-500">
        Showing {start}–{end} of {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Prev
        </button>
        <span className="px-2 text-zinc-400">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function MiniMetric({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
}) {
return (
    <div className="rounded border border-zinc-800 bg-[#0C0E13] p-2.5">
      <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-zinc-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-1 truncate font-mono text-sm font-semibold tabular text-white">
        {value}
      </div>
      {sub && <div className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">{sub}</div>}
    </div>
  );
}

function formatSupply(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "—";
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
