# SIGNAL — Solana Ecosystem Intelligence

> **Discover Solana before everyone talks about it.**

SIGNAL is a real-time Solana market intelligence and DEX discovery platform powered by **CoinGecko API**, **GeckoTerminal Onchain API**, and **TradingView / Lightweight Charts**.

## Features

- **1-Screen Solana Liquidity Heatmap** (`/smart-momentum`, `/new-pools`) — Zero-scroll squarified treemap sized by live 24h volume and liquidity with full-bleed translucent token logos, stock-market performance coloring, liquidity health, Vol/Liq velocity, 24h buy/sell order flow, evidence signals, and Signal Score.
- **Pool Table & Search** — Toggle between the 1-screen heatmap and a full institutional table, or search any Solana token/contract to view an instant CoinGecko + GeckoTerminal token overview banner alongside matching DEX pools.
- **Dedicated Token Intelligence Pages** (`/token/<tokenname>/<address>`) — Full token profile (description, categories, Market Cap rank, FDV, ATH/ATL, supply, holders, official website & social icons), custom multi-pool selector with token logos, embedded **TradingView** chart + native **OHLCV** fallback, pool liquidity evidence, and live onchain DEX trades.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Optional Environment Variables (`.env.local`)

Works keyless out of the box. Add a CoinGecko key for higher rate limits or Pro `/onchain` routing:

- `COINGECKO_API_KEY`
- `COINGECKO_API_PLAN` (`demo` or `pro`)
