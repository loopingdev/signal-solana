const SUBSCRIPT_DIGITS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function toSubscript(num: number): string {
  return String(num)
    .split("")
    .map((ch) => SUBSCRIPT_DIGITS[Number(ch)] ?? ch)
    .join("");
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (value === 0) return "$0.00";

  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  if (abs >= 1) return `${sign}$${abs.toFixed(2)}`;
  if (abs >= 0.01) {
    return `${sign}$${Number(abs.toFixed(4)).toString()}`;
  }

  // Convert tiny Solana micro-cap prices cleanly using subscript zero count:
  // e.g. 0.00000412 -> $0.0₅412 (DexScreener / CoinGecko style)
  const fixed = abs.toFixed(14);
  const match = fixed.match(/^0\.(0*)([1-9]\d*)/);
  if (!match) return `${sign}$0.00`;

  const leadingZeros = match[1].length;
  const sigDigits = match[2].slice(0, 4).replace(/0+$/, "") || match[2].slice(0, 1);

  if (leadingZeros >= 4) {
    return `${sign}$0.0${toSubscript(leadingZeros)}${sigDigits}`;
  }

  return `${sign}$0.${match[1]}${sigDigits}`;
}

export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatAge(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) return `${hours.toFixed(1)}h`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)}d`;
  return `${Math.round(days / 30)}mo`;
}

export function shortAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
