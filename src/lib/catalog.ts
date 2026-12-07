import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { listVerifiedCoas } from "@/lib/coa-read";
import { historyForPrices } from "@/lib/price-history-read";
import { featuredVendorSlugs } from "@/lib/featured-read";
import { milligrams, money, perMg } from "@/lib/money";
import type { HistoryPoint } from "@/lib/price-history";

type PriceCoaClient = {
  from: (table: "prices") => {
    select: (columns: string) => {
      in: (column: string, values: string[]) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>;
    };
  };
};

async function certificateLinks(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const result = await (supabase as unknown as PriceCoaClient).from("prices").select("id, coa_url").in("id", ids);
  if (result.error || !result.data) return new Map();
  const links = new Map<string, string>();
  for (const row of result.data) {
    if (!row || typeof row !== "object") continue;
    const record = row as { id?: unknown; coa_url?: unknown };
    if (typeof record.id === "string" && typeof record.coa_url === "string" && record.coa_url.startsWith("https://")) links.set(record.id, record.coa_url);
  }
  return links;
}

export function isSampleVendor(vendor: { website?: string | null } | null | undefined): boolean {
  return (vendor?.website ?? "").includes("example.com");
}

export type CatalogSize = {
  size: string;
  lowest: number;
  perMg: number | null;
  shops: number;
  inStock: boolean;
};

export function sizeSummaries(prices: { size: string | null; price: number | string; in_stock: boolean | null }[]): CatalogSize[] {
  const groups = new Map<string, { stocked: number[]; listed: number[] }>();
  for (const price of prices) {
    const size = price.size?.trim() ?? "";
    const amount = Number(price.price);
    if (!size || !Number.isFinite(amount)) continue;
    const current = groups.get(size) ?? { stocked: [], listed: [] };
    current.listed.push(amount);
    if (price.in_stock === true) current.stocked.push(amount);
    groups.set(size, current);
  }
  return [...groups.entries()]
    .map(([size, row]) => {
      const available = row.stocked.length > 0;
      const amounts = available ? row.stocked : row.listed;
      const lowest = Math.min(...amounts);
      return { size, lowest, perMg: perMg(lowest, size), shops: amounts.length, inStock: available };
    })
    .sort((left, right) => (milligrams(left.size) ?? Number.MAX_SAFE_INTEGER) - (milligrams(right.size) ?? Number.MAX_SAFE_INTEGER));
}

export const productsQuery = () =>
  queryOptions({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, slug, name, category, description, prices(size, price, in_stock, vendors(website))")
        .order("name");
      if (error) throw error;
      return data.map((p) => {
        const offers = p.prices.filter((price) => !isSampleVendor(price.vendors));
        const sizes = sizeSummaries(offers);
        const best = [...sizes].sort((left, right) => (left.perMg ?? Number.POSITIVE_INFINITY) - (right.perMg ?? Number.POSITIVE_INFINITY))[0];
        return { ...p, lowest: best?.lowest ?? null, offers: offers.length, sizes };
      });
    },
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, prices(id, size, price, in_stock, updated_at, vendors(slug, name, rating, ships_from, coupon_code, website))")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      const featured = await featuredVendorSlugs().catch(() => new Set<string>());
      const prices = data.prices.filter((price) => !isSampleVendor(price.vendors));
      const certificates = await certificateLinks(prices.map((price) => price.id));
      return {
        ...data,
        prices: prices
          .sort((a, b) => Number(a.price) - Number(b.price))
          .map((price) => ({
            ...price,
            coaUrl: certificates.get(price.id) ?? null,
            vendors: price.vendors ? { ...price.vendors, featured: featured.has(price.vendors.slug) } : price.vendors,
          })),
      };
    },
  });

export const vendorsQuery = () =>
  queryOptions({
    queryKey: ["vendors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("vendors").select("*, prices(id)").order("rating", { ascending: false });
      if (error) throw error;
      return data.filter((vendor) => !isSampleVendor(vendor));
    },
  });

export const vendorQuery = (slug: string) =>
  queryOptions({
    queryKey: ["vendor", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vendors")
        .select("*, prices(id, size, price, in_stock, products(slug, name, category))")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!data || isSampleVendor(data)) throw notFound();
      const certificates = await certificateLinks(data.prices.map((price) => price.id));
      return {
        ...data,
        prices: data.prices.map((price) => ({ ...price, coaUrl: certificates.get(price.id) ?? null })),
      };
    },
  });

export const postsQuery = () =>
  queryOptions({
    queryKey: ["posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, slug, title, excerpt, published_at")
        .eq("published", true)
        .order("published_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const postQuery = (slug: string) =>
  queryOptions({
    queryKey: ["post", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_posts").select("*").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export type ProductPriceHistory = {
  priceId: string;
  history: HistoryPoint[];
};

export const productPriceHistoryQuery = (priceIds: string[]) => {
  const ids = [...new Set(priceIds)].sort();
  return queryOptions({
    queryKey: ["product-price-history", ids],
    staleTime: 60_000,
    queryFn: async (): Promise<ProductPriceHistory[]> => {
      const grouped = await historyForPrices(ids, 1000);
      return ids.map((priceId) => ({ priceId, history: grouped.get(priceId) ?? [] }));
    },
  });
};

export function coaListQuery(scope: { productId: string } | { vendorId: string }) {
  const productId = "productId" in scope ? scope.productId : "";
  const vendorId = "vendorId" in scope ? scope.vendorId : "";
  return queryOptions({
    queryKey: ["coas", productId, vendorId],
    staleTime: 60_000,
    queryFn: () => listVerifiedCoas(productId ? { productId } : { vendorId }),
  });
}

export { milligrams, money, perMg };
export const goUrl = (priceId: string) => `/api/public/go/${priceId}`;

export function seo(title: string, description: string) {
  return [
    { title: `${title} | Compara Peptidos` },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ];
}
