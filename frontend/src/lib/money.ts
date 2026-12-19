// Money is integer US-dollar cents everywhere; convert only at the display edge.

export function centsToDollars(cents: number): number {
  return cents / 100;
}

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/** Full USD with cents, e.g. 123456 -> "$1,234.56". */
export function formatUSD(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(centsToDollars(cents));
}

/** Whole-dollar USD, e.g. 123456 -> "$1,235". */
export function formatUSDWhole(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(centsToDollars(cents));
}

/** Compact USD for chart axes/cards, e.g. 8420000 -> "$84.2k". */
export function formatUSDCompact(cents: number): string {
  const dollars = centsToDollars(cents);
  if (Math.abs(dollars) >= 1000) {
    const k = dollars / 1000;
    const text = k % 1 === 0 ? k.toFixed(0) : k.toFixed(1);
    return `$${text}k`;
  }
  return `$${dollars.toFixed(0)}`;
}
