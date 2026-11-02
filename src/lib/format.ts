export function usd(n: number) {
  if (!isFinite(n)) return "—";
  const abs = Math.abs(n);
  // Decide the unit after rounding so $999.6k reads $1.00M, and tiny negatives don't read -$0.
  const body =
    Math.round(abs / 1e7) >= 100
      ? `$${(abs / 1e9).toFixed(2)}B`
      : Math.round(abs / 1e3) >= 1000
        ? `$${(abs / 1e6).toFixed(2)}M`
        : Math.round(abs) >= 1000
          ? `$${Math.round(abs / 1e3)}k`
          : `$${Math.round(abs)}`;
  return n < 0 && body !== "$0" ? `-${body}` : body;
}

export function years(n: number) {
  if (!isFinite(n)) return "never";
  return `${n.toFixed(1)} yrs`;
}
