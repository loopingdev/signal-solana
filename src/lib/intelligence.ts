import type {
  EvidenceSignal,
  NarrativeCluster,
  SolanaMarketToken,
  SolanaPoolItem,
} from "./types";

type RawPoolInput = Omit<
  SolanaPoolItem,
  "ageHours" | "volToLiqRatio" | "buyRatioPct" | "liquidityHealth" | "signalScore" | "signals"
>;

export function enrichPool(raw: RawPoolInput): SolanaPoolItem {
  const now = Date.now();
  const ageHours = raw.poolCreatedAt
    ? Math.max(0.05, (now - new Date(raw.poolCreatedAt).getTime()) / 3_600_000)
    : null;

  const volToLiqRatio =
    raw.reserveUsd > 0 ? Number((raw.volume24hUsd / raw.reserveUsd).toFixed(2)) : 0;

  const totalTx = raw.buys24h + raw.sells24h;
  const buyRatioPct = totalTx > 0 ? Math.round((raw.buys24h / totalTx) * 100) : 50;

  let liquidityHealth: SolanaPoolItem["liquidityHealth"] = "Thin";
  if (raw.reserveUsd >= 250_000 && volToLiqRatio <= 15) {
    liquidityHealth = "Healthy";
  } else if (raw.reserveUsd >= 50_000 && buyRatioPct >= 52) {
    liquidityHealth = "Growing";
  } else if (raw.reserveUsd < 15_000 || (ageHours !== null && ageHours < 2 && raw.reserveUsd < 30_000)) {
    liquidityHealth = "High Risk";
  }

  const signals: EvidenceSignal[] = [];

  if (volToLiqRatio >= 2.5 && raw.reserveUsd >= 20_000) {
    signals.push({
      label: `Vol/Liq ${volToLiqRatio}x`,
      detail: `24h volume is ${volToLiqRatio}x pool liquidity — elevated capital turnover`,
      severity: "bullish",
    });
  }

  if (totalTx >= 40 && buyRatioPct >= 60) {
    signals.push({
      label: `Buy Flow ${buyRatioPct}%`,
      detail: `${raw.buys24h} buys vs ${raw.sells24h} sells in 24h`,
      severity: "bullish",
    });
  } else if (totalTx >= 40 && buyRatioPct <= 38) {
    signals.push({
      label: `Sell Pressure ${100 - buyRatioPct}%`,
      detail: `${raw.sells24h} sells vs ${raw.buys24h} buys in 24h`,
      severity: "caution",
    });
  }

  if (raw.priceChange1h !== null && raw.priceChange1h >= 12) {
    signals.push({
      label: `1h +${raw.priceChange1h.toFixed(1)}%`,
      detail: "Short-term upward price velocity detected",
      severity: "bullish",
    });
  } else if (raw.priceChange1h !== null && raw.priceChange1h <= -12) {
    signals.push({
      label: `1h ${raw.priceChange1h.toFixed(1)}%`,
      detail: "Sharp 1h drawdown — monitor liquidity exits",
      severity: "caution",
    });
  }

  if (ageHours !== null && ageHours < 12) {
    signals.push({
      label: ageHours < 1 ? `New ${Math.round(ageHours * 60)}m` : `New ${ageHours.toFixed(1)}h`,
      detail: "Freshly deployed Solana liquidity pool",
      severity: raw.reserveUsd >= 40_000 ? "neutral" : "caution",
    });
  }

  if (raw.reserveUsd >= 500_000) {
    signals.push({
      label: "Deep Liquidity",
      detail: `$${Math.round(raw.reserveUsd).toLocaleString()} locked in pool`,
      severity: "neutral",
    });
  }

  // Composite transparent Signal Score (0-100)
  const liqScore = Math.min(30, Math.log10(Math.max(10, raw.reserveUsd)) * 5);
  const volScore = Math.min(30, Math.log10(Math.max(10, raw.volume24hUsd)) * 4.5);
  const txScore = Math.min(20, Math.log10(Math.max(1, totalTx)) * 6);
  const flowBonus = buyRatioPct >= 55 ? 10 : buyRatioPct >= 48 ? 5 : 0;
  const velocityBonus = volToLiqRatio >= 1.5 && volToLiqRatio <= 20 ? 10 : 4;
  const signalScore = Math.max(
    5,
    Math.min(99, Math.round(liqScore + volScore + txScore + flowBonus + velocityBonus))
  );

  return {
    ...raw,
    ageHours,
    volToLiqRatio,
    buyRatioPct,
    liquidityHealth,
    signalScore,
    signals: signals.slice(0, 3),
  };
}

interface NarrativeDefinition {
  id: string;
  name: string;
  tagline: string;
  color: string;
  symbols: string[];
  keywords: string[];
}

const SOLANA_NARRATIVES: NarrativeDefinition[] = [
  {
    id: "defi-dex",
    name: "Solana DeFi & DEXs",
    tagline: "Liquidity engines, aggregators, perps & lending protocols",
    color: "#14F195",
    symbols: ["jup", "ray", "orca", "kmno", "drift", "srm", "mnde", "pyth", "parcl", "saros", "meteora"],
    keywords: ["jupiter", "raydium", "orca", "kamino", "drift", "pyth", "swap", "dex", "finance", "protocol"],
  },
  {
    id: "liquid-staking",
    name: "Liquid Staking & Yield",
    tagline: "LSTs, restaking, MEV yield & SOL capital efficiency",
    color: "#9945FF",
    symbols: ["jto", "jitosol", "msol", "bsol", "bnsol", "jupsol", "inf", "step", "sol"],
    keywords: ["staked", "jito", "marinade", "staking", "sol", "yield", "sanctum"],
  },
  {
    id: "depin-infra",
    name: "DePIN & Infrastructure",
    tagline: "Decentralized wireless, compute, mapping & real-world hardware",
    color: "#00D1FF",
    symbols: ["rndr", "render", "hnt", "mobile", "iot", "honey", "shdw", "nos", "io", "grass", "helium"],
    keywords: ["render", "helium", "hivemapper", "shadow", "nosana", "grass", "network", "compute", "depin"],
  },
  {
    id: "ai-agents",
    name: "AI & Autonomous Agents",
    tagline: "Onchain AI agents, inference networks & autonomous protocols",
    color: "#F59E0B",
    symbols: ["ai16z", "goat", "griffain", "zerebro", "arc", "swarms", "pippin", "fartcoin", "act", "alch"],
    keywords: ["ai", "agent", "gpt", "neural", "compute", "swarm", "mind", "bot"],
  },
  {
    id: "solana-memes",
    name: "Solana Meme Culture",
    tagline: "High-velocity community tokens driving retail DEX volume",
    color: "#EC4899",
    symbols: ["bonk", "wif", "popcat", "mew", "bome", "pnut", "pengu", "slerf", "myro", "wen", "moodeng", "chillguy", "trump", "melania"],
    keywords: ["dog", "cat", "pepe", "bonk", "wif", "meme", "inu", "popcat", "pengu", "peanut"],
  },
  {
    id: "rwa-payments",
    name: "Stablecoins & RWAs",
    tagline: "Onchain dollars, tokenized treasuries & Solana Pay rails",
    color: "#38BDF8",
    symbols: ["usdc", "usdt", "pyusd", "usds", "ondo", "usdy", "eurc", "fdusd"],
    keywords: ["usd", "dollar", "treasury", "pay", "euro", "gold", "rwa"],
  },
];

export function buildNarrativeRadar(tokens: SolanaMarketToken[]): NarrativeCluster[] {
  const clusters: NarrativeCluster[] = [];

  for (const def of SOLANA_NARRATIVES) {
    const matched = tokens.filter((t) => {
      const sym = t.symbol.toLowerCase();
      const name = t.name.toLowerCase();
      if (def.symbols.includes(sym)) return true;
      return def.keywords.some((kw) => name.includes(kw));
    });

    if (matched.length === 0) continue;

    const totalMarketCap = matched.reduce((acc, t) => acc + (t.market_cap || 0), 0);
    const totalVolume24h = matched.reduce((acc, t) => acc + (t.total_volume || 0), 0);

    // Volume-weighted average 24h change so tiny tokens don't distort narrative
    const weightedChangeNumerator = matched.reduce(
      (acc, t) => acc + (t.price_change_percentage_24h || 0) * Math.max(1, t.total_volume || 0),
      0
    );
    const weightedChangeDenominator = matched.reduce(
      (acc, t) => acc + Math.max(1, t.total_volume || 0),
      0
    );
    const avgChange24h = Number(
      (weightedChangeNumerator / Math.max(1, weightedChangeDenominator)).toFixed(2)
    );

    const volToMcap = totalMarketCap > 0 ? totalVolume24h / totalMarketCap : 0;
    const rawMomentum = 50 + avgChange24h * 3.2 + Math.min(25, volToMcap * 120);
    const momentumScore = Math.max(5, Math.min(99, Math.round(rawMomentum)));

    let status: NarrativeCluster["status"] = "Steady";
    if (momentumScore >= 72 || avgChange24h >= 5) status = "Surging";
    else if (momentumScore >= 56 || avgChange24h >= 1.5) status = "Rotating In";
    else if (avgChange24h <= -3) status = "Cooling";

    const sortedByVolume = [...matched].sort((a, b) => (b.total_volume || 0) - (a.total_volume || 0));
    const topGainer = [...matched].sort(
      (a, b) => (b.price_change_percentage_24h || -999) - (a.price_change_percentage_24h || -999)
    )[0];

    const evidence: string[] = [
      `${matched.length} tracked Solana tokens totaling $${formatCompactNumber(totalVolume24h)} 24h volume`,
      `Volume/MCap turnover ratio: ${(volToMcap * 100).toFixed(2)}%`,
    ];
    if (topGainer && topGainer.price_change_percentage_24h !== null) {
      evidence.push(
        `Leader: ${topGainer.symbol.toUpperCase()} (${topGainer.price_change_percentage_24h >= 0 ? "+" : ""}${topGainer.price_change_percentage_24h.toFixed(2)}% 24h)`
      );
    }

    clusters.push({
      id: def.id,
      name: def.name,
      tagline: def.tagline,
      color: def.color,
      tokenCount: matched.length,
      totalMarketCap,
      totalVolume24h,
      avgChange24h,
      momentumScore,
      status,
      topTokens: sortedByVolume.slice(0, 5).map((t) => ({
        id: t.id,
        symbol: t.symbol.toUpperCase(),
        name: t.name,
        image: t.image,
        price: t.current_price,
        change24h: Number((t.price_change_percentage_24h || 0).toFixed(2)),
        volume24h: t.total_volume,
        marketCap: t.market_cap,
      })),
      evidence,
    });
  }

  return clusters.sort((a, b) => b.momentumScore - a.momentumScore);
}

export function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return val.toFixed(2);
}
