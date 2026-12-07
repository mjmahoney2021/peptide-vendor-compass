export const SPONSORED_LABEL = "Sponsored";

export const SPONSORED_DISCLOSURE = "Featured vendors pay for homepage placement. Price order and vendor scores stay the same.";

export type FeaturedVendor = {
  id: string;
  slug: string;
  name: string;
  description: string;
  shipsFrom: string;
};

export function isFeatured(value: object): boolean {
  if (!("featured" in value)) return false;
  return (value as { featured: unknown }).featured === true;
}

export function spotlightVendors<T extends { name: string; featured: boolean }>(vendors: T[]): T[] {
  return vendors.filter((vendor) => vendor.featured).sort((left, right) => left.name.localeCompare(right.name));
}

export function pinSponsored<T extends { in_stock: boolean; vendors?: object | null }>(rows: T[]): T[] {
  const sponsored = rows.filter((row) => row.in_stock && isFeatured(row.vendors ?? {}));
  const rest = rows.filter((row) => !sponsored.includes(row));
  return [...sponsored, ...rest];
}

export function featuredColumnMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  return error.code === "PGRST204" || error.code === "42703" || (message.includes("featured") && (message.includes("column") || message.includes("schema cache")));
}
