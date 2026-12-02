"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, PieChart, Search, Settings, X } from "lucide-react";
import type { SolanaPoolItem } from "@/lib/types";
import { formatPct, formatUsd, shortAddress } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { SignalMark, SolanaIcon } from "./BrandIcons";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { TrendingTicker } from "./TrendingTicker";
import { WalletButton } from "./WalletButton";

export function SiteHeader() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SolanaPoolItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced token suggestion lookup
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      setActiveIndex(-1);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setDropdownOpen(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!cancelled && data?.ok) {
          setSuggestions(data.suggestions || []);
          setActiveIndex(-1);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const navigateToToken = (pool: SolanaPoolItem) => {
    const href = `${buildTokenPath(
      pool.baseTokenName || pool.baseTokenSymbol,
      pool.baseTokenAddress
    )}?pool=${encodeURIComponent(pool.poolAddress)}`;
    setDropdownOpen(false);
    setQuery("");
    setSuggestions([]);
    router.push(href);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      navigateToToken(suggestions[activeIndex]);
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) return;
    setDropdownOpen(false);
    router.push(`/?q=${encodeURIComponent(trimmed)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 shrink-0 w-full border-b border-zinc-800 bg-[#090A0D]/95 backdrop-blur-sm">
      <div className="flex w-full flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4">
        {/* Top Row on Mobile: Brand + Settings + Wallet */}
        <div className="flex items-center justify-between gap-2 sm:contents">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-90 sm:gap-2.5"
          >
            <SignalMark className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-sm font-bold tracking-wider text-white">SIGNAL</span>
                <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#111318] px-1.5 py-0.5 font-mono text-[9px] font-medium text-zinc-300 sm:text-[10px]">
                  <SolanaIcon className="h-2.5 w-2.5 text-emerald-400 sm:h-3 sm:w-3" />
                  SOLANA
                </span>
              </div>
              <span className="hidden truncate text-[10px] leading-tight text-zinc-500 md:inline">
                Discover Solana before everyone talks about it.
              </span>
            </div>
          </Link>

          {/* Mobile-only right wallet button (navigation lives in bottom bar) */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <WalletButton />
          </div>
        </div>

        {/* Right Side: Global Search Bar + Desktop Settings/Wallet */}
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          <div ref={searchBoxRef} className="relative w-full sm:w-80">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={query}
                onFocus={() => {
                  if (query.trim().length >= 2) setDropdownOpen(true);
                }}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search token name, symbol, or address..."
                className="w-full rounded border border-zinc-800 bg-[#111318] py-2 pl-8 pr-20 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none sm:py-1.5 sm:text-xs"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSuggestions([]);
                    setDropdownOpen(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-14 p-1 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1 rounded bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white sm:py-1 sm:text-[10px]"
              >
                Search
              </button>
            </form>

            {/* Suggestions Dropdown */}
            {dropdownOpen && query.trim().length >= 2 && (
              <div className="absolute top-full right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-md border border-zinc-800 bg-[#0C0E13] shadow-2xl">
                <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111318] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  <span>Solana Token Matches</span>
                  <div className="flex items-center gap-2 normal-case tracking-normal">
                    {searching && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
                    <CoinGeckoAttribution variant="source" showIcon={false} />
                  </div>
                </div>

                {searching && suggestions.length === 0 ? (
                  <div className="px-3 py-4 text-center font-mono text-[11px] text-zinc-500">
                    Searching Solana pools...
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-3 py-4 text-center font-mono text-[11px] text-zinc-500">
                    No matching tokens found for &ldquo;{query.trim()}&rdquo;
                  </div>
                ) : (
                  <div className="max-h-72 divide-y divide-zinc-800/70 overflow-y-auto sm:max-h-80">
                    {suggestions.map((pool, idx) => {
                      const isPos = (pool.priceChange24h ?? 0) >= 0;
                      const isActive = idx === activeIndex;

                      return (
                        <button
                          key={pool.id}
                          type="button"
                          onClick={() => navigateToToken(pool)}
                          className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-zinc-900 sm:py-2 ${
                            isActive ? "bg-zinc-900" : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {pool.baseTokenImage ? (
                              <img
                                src={pool.baseTokenImage}
                                alt={pool.baseTokenSymbol}
                                className="h-6 w-6 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                              />
                            ) : (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[9px] font-bold text-zinc-300">
                                {pool.baseTokenSymbol.slice(0, 3)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-zinc-100">
                                  {pool.baseTokenName}
                                </span>
                                <span className="shrink-0 rounded border border-zinc-800 bg-[#111318] px-1 py-0.5 font-mono text-[9px] font-semibold text-zinc-300">
                                  {pool.baseTokenSymbol}
                                </span>
                              </div>
                              <div className="truncate font-mono text-[10px] text-zinc-500">
                                {pool.dexName} / {shortAddress(pool.baseTokenAddress)}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right font-mono tabular">
                            <div className="text-[11px] font-semibold text-zinc-100">
                              {formatUsd(pool.priceUsd)}
                            </div>
                            <div className="flex items-center justify-end gap-1.5 text-[10px]">
                              <span className="hidden text-zinc-500 sm:inline">
                                Liq {formatUsd(pool.reserveUsd)}
                              </span>
                              <span
                                className={
                                  isPos ? "text-emerald-400" : "text-rose-400"
                                }
                              >
                                {formatPct(pool.priceChange24h)}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSearchSubmit}
                  className="flex w-full items-center justify-center border-t border-zinc-800 bg-[#111318] py-2 font-mono text-[10px] text-zinc-400 transition-colors hover:text-white sm:py-1.5"
                >
                  View all results for &ldquo;{query.trim()}&rdquo;
                </button>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Link
              href="/portfolio"
              title="Wallet Portfolio & History"
              className="inline-flex shrink-0 items-center justify-center rounded border border-zinc-800 bg-[#111318] p-1.5 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
            >
              <PieChart className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              title="Telegram Alert Settings"
              className="inline-flex shrink-0 items-center justify-center rounded border border-zinc-800 bg-[#111318] p-1.5 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <WalletButton />
          </div>
        </div>
      </div>
      <TrendingTicker />
    </header>
  );
}
