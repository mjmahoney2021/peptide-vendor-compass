export function money(value: number | string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  const negative = amount < 0;
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = fraction === 0 ? grouped : `${grouped},${String(fraction).padStart(2, "0")}`;
  return `${negative ? "-" : ""}$${body}`;
}

export function milligrams(size: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*mg\b/i.exec(size);
  const amount = match?.[1] ? Number(match[1]) : Number.NaN;
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function perMg(price: number | string, size: string): number | null {
  const amount = Number(price);
  const mg = milligrams(size);
  if (!Number.isFinite(amount) || mg == null) return null;
  return amount / mg;
}
