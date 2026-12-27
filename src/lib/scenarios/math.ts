export function fmtMoney(value: number, decimals = 2): string {
  return value.toLocaleString("en-US", {
    style: "currency", currency: "USD",
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  });
}

export function fmtPL(value: number): string {
  const rounded = Math.round(value * 100) / 100 || 0;
  return (rounded > 0 ? "+" : "") + fmtMoney(rounded, Number.isInteger(rounded) ? 0 : 2);
}

export function fmtDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}
