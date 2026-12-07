import { supabase } from "@/integrations/supabase/client";
import { isSampleVendor } from "@/lib/catalog";
import { sitemapEntriesFrom, utcDay, type SitemapEntry, type SitemapRecord } from "@/lib/sitemap";
import { loadGuides } from "@/lib/seo-guides-read";

type QueryError = { message: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }>;

type LooseClient = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery & {
      eq: (column: string, value: boolean) => LooseQuery;
    };
  };
};

const client = supabase as unknown as LooseClient;

let cache: { day: string; entries: SitemapEntry[] } | null = null;

export async function loadSitemapEntries(force = false): Promise<SitemapEntry[]> {
  const day = new Date().toISOString().slice(0, 10);
  if (!force && cache?.day === day) return cache.entries;
  const catalog = await readCatalog();
  let guides: SitemapEntry[] = [];
  try {
    const pages = await loadGuides();
    guides = pages.map((page) => ({ path: page.path, lastmod: page.updatedAt }));
    if (pages.length > 0) guides.push({ path: "/guides", lastmod: newestDay(pages.map((page) => page.updatedAt)) });
  } catch (error) {
    console.error(error);
  }
  const entries = sitemapEntriesFrom({ ...catalog, guides });
  cache = { day, entries };
  return entries;
}

export async function refreshSitemap(): Promise<number> {
  const entries = await loadSitemapEntries(true);
  return entries.length;
}

function newestDay(values: Array<string | null>): string | null {
  let best: string | null = null;
  for (const value of values) {
    if (value && (best == null || value > best)) best = value;
  }
  return best;
}

async function readCatalog(): Promise<{ products: SitemapRecord[]; vendors: SitemapRecord[]; posts: SitemapRecord[] }> {
  const [products, vendors, posts] = await Promise.all([
    client.from("products").select("slug, created_at, prices(updated_at)"),
    client.from("vendors").select("slug, website, created_at, prices(updated_at)"),
    client.from("blog_posts").select("slug, published_at").eq("published", true),
  ]);
  if (products.error) throw new Error(products.error.message);
  if (vendors.error) throw new Error(vendors.error.message);
  if (posts.error) throw new Error(posts.error.message);
  return {
    products: asRecords(products.data, "created_at"),
    vendors: asRecords(publicVendors(vendors.data), "created_at"),
    posts: asRecords(posts.data, "published_at"),
  };
}

function publicVendors(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const website = (item as { website?: string }).website;
    return !isSampleVendor({ website });
  });
}

function asRecords(value: unknown, createdKey: string): SitemapRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const slug = typeof row.slug === "string" ? row.slug : "";
    if (!slug) return [];
    const dates = [text(row[createdKey]), ...priceDates(row.prices)];
    return [{ slug, updatedAt: newest(dates) }];
  });
}

function priceDates(value: unknown): string[] {
  const rows = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const updated = text((item as Record<string, unknown>).updated_at);
    return updated ? [updated] : [];
  });
}

function newest(values: string[]): string | null {
  let best: string | null = null;
  for (const value of values) {
    const day = utcDay(value);
    if (day && (best == null || day > best)) best = day;
  }
  return best;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
