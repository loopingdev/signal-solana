import Link from "next/link";
import { GeckoTerminalIcon, SignalMark } from "./BrandIcons";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";

export function SiteFooter() {
  return (
    <footer className="shrink-0 w-full border-t border-zinc-800 bg-[#090A0D]">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] text-zinc-500">
        <div className="flex items-center gap-2">
          <SignalMark className="h-5 w-5 shrink-0" />
          <Link href="/" className="font-mono font-semibold tracking-wider text-zinc-200 hover:text-white">
            SIGNAL
          </Link>
          <span className="hidden text-zinc-700 sm:inline">|</span>
          <span className="hidden text-zinc-400 sm:inline">
            Discover Solana before everyone talks about it.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-zinc-400">
          <CoinGeckoAttribution
            variant="powered"
            className="text-[11px] font-semibold text-zinc-200"
          />
          <span className="text-zinc-700">•</span>
          <a
            href="https://www.geckoterminal.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 transition-colors hover:text-emerald-400"
          >
            <GeckoTerminalIcon className="h-3.5 w-3.5" />
            <span>GeckoTerminal</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
