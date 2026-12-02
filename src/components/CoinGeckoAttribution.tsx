import { CoinGeckoIcon } from "./BrandIcons";

interface CoinGeckoAttributionProps {
  variant?: "powered" | "data" | "price" | "source";
  showIcon?: boolean;
  className?: string;
}

const LABELS: Record<NonNullable<CoinGeckoAttributionProps["variant"]>, string> = {
  powered: "Powered by CoinGecko API",
  data: "Data provided by CoinGecko",
  price: "Price data by CoinGecko",
  source: "Source: CoinGecko",
};

export function CoinGeckoAttribution({
  variant = "data",
  showIcon = true,
  className = "",
}: CoinGeckoAttributionProps) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] text-zinc-400 transition-colors hover:text-emerald-400 ${className}`}
    >
      {showIcon && <CoinGeckoIcon className="h-3.5 w-3.5 shrink-0" />}
      <span>{LABELS[variant]}</span>
    </a>
  );
}
