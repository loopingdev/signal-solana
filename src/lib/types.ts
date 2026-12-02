export interface SolanaMarketToken {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number | null;
  fully_diluted_valuation: number | null;
  total_volume: number;
  price_change_percentage_24h: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  circulating_supply: number | null;
  sparkline_in_7d?: { price: number[] };
}

export interface EvidenceSignal {
  label: string;
  detail: string;
  severity: "bullish" | "neutral" | "caution";
}

export interface SolanaPoolItem {
  id: string;
  poolAddress: string;
  name: string;
  baseTokenAddress: string;
  baseTokenSymbol: string;
  baseTokenName: string;
  baseTokenImage?: string | null;
  quoteTokenSymbol: string;
  dexName: string;
  priceUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  volume1hUsd: number;
  priceChange5m: number | null;
  priceChange1h: number | null;
  priceChange6h: number | null;
  priceChange24h: number | null;
  buys24h: number;
  sells24h: number;
  buyers24h: number;
  sellers24h: number;
  poolCreatedAt: string | null;
  ageHours: number | null;
  volToLiqRatio: number;
  buyRatioPct: number;
  liquidityHealth: "Healthy" | "Growing" | "Thin" | "High Risk";
  signalScore: number;
  aiScore?: number | null;
  aiVerdict?: "Bullish" | "Neutral" | "Caution" | null;
  aiReason?: string | null;
  aiRisk?: string | null;
  signals: EvidenceSignal[];
}

export interface TokenAiAnalysis {
  aiScore: number;
  verdict: "Strong Momentum" | "Accumulation" | "Neutral" | "High Risk";
  summary: string;
  bullishFactors: string[];
  riskFactors: string[];
  model: string;
  analyzedAt: string;
  cached?: boolean;
}

export interface NarrativeCluster {
  id: string;
  name: string;
  tagline: string;
  color: string;
  tokenCount: number;
  totalMarketCap: number;
  totalVolume24h: number;
  avgChange24h: number;
  momentumScore: number;
  status: "Surging" | "Rotating In" | "Steady" | "Cooling";
  topTokens: Array<{
    id: string;
    symbol: string;
    name: string;
    image: string;
    price: number;
    change24h: number;
    volume24h: number;
    marketCap: number;
  }>;
  evidence: string[];
}

export interface OhlcvCandle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PoolTrade {
  txHash: string;
  kind: "buy" | "sell";
  volumeUsd: number;
  priceUsd: number;
  timestamp: string;
  fromTokenAmount: string;
  toTokenAmount: string;
  txFromAddress?: string | null;
  isDev?: boolean;
}

export interface TokenDetailProfile {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  coingeckoCoinId: string | null;
  priceUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  totalReserveUsd: number | null;
  volume24hUsd: number | null;
  totalSupply: string | null;
  circulatingSupply: number | null;
  maxSupply: number | null;
  decimals: number | null;
  description: string | null;
  categories: string[];
  marketCapRank: number | null;
  athUsd: number | null;
  athChangePct: number | null;
  atlUsd: number | null;
  priceChange24h: number | null;
  priceChange7d: number | null;
  priceChange30d: number | null;
  websites: string[];
  twitterHandle: string | null;
  telegramHandle: string | null;
  discordUrl: string | null;
  gtScore: number | null;
  holdersCount: number | null;
  topPools: SolanaPoolItem[];
}

export interface TokenExplorerData {
  pool: SolanaPoolItem;
  ohlcv: OhlcvCandle[];
  trades: PoolTrade[];
  timeframe: "minute" | "hour" | "day";
  source: string;
}

export interface MarketStory {
  id: string;
  headline: string;
  summary: string;
  keyTakeaways: string[];
  topNarrative: string;
  topMomentumPool: string;
  generatedBy: "gemini" | "openai" | "signal-engine";
  generatedAt: string;
  metricsSnapshot: {
    solPrice: number | null;
    solChange24h: number | null;
    trackedEcosystemVolume24h: number;
    activeTrendingPools: number;
    newPoolsScanned: number;
  };
}

export interface ResearchPost {
  id: string;
  walletAddress: string;
  authorHandle: string;
  title: string;
  body: string;
  narrativeTag: string;
  tokenSymbol?: string;
  tokenAddress?: string;
  signature: string;
  signedMessage: string;
  tipsLamports: number;
  createdAt: string;
}
