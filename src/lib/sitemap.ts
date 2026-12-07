export const SITEMAP_MAX_AGE_SECONDS = 86_400;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export type SitemapRecord = {
  slug: string;
  updatedAt: string | null;
};

export type SitemapSource = {
  products: SitemapRecord[];
  vendors: SitemapRecord[];
  posts: SitemapRecord[];
  guides?: SitemapEntry[];
};

export type SitemapEntry = {
  path: string;
  lastmod: string | null;
};

export function sitemapEntriesFrom(source: SitemapSource): SitemapEntry[] {
  const products = uniqueRecords(source.products);
  const vendors = uniqueRecords(source.vendors);
  const posts = uniqueRecords(source.posts);
  const productDate = latest(products.map((record) => record.updatedAt));
  const vendorDate = latest(vendors.map((record) => record.updatedAt));
  const postDate = latest(posts.map((record) => record.updatedAt));
  return [
    { path: "/", lastmod: latest([productDate, vendorDate, postDate]) },
    { path: "/products", lastmod: productDate },
    ...products.map((record) => ({ path: `/products/${record.slug}`, lastmod: record.updatedAt })),
    { path: "/vendors", lastmod: vendorDate },
    { path: "/vendors/apply", lastmod: null },
    ...vendors.map((record) => ({ path: `/vendors/${record.slug}`, lastmod: record.updatedAt })),
    { path: "/blog", lastmod: postDate },
    ...posts.map((record) => ({ path: `/blog/${record.slug}`, lastmod: record.updatedAt })),
    ...guideEntries(source.guides),
    { path: "/reconstitution", lastmod: null },
    { path: "/terms", lastmod: null },
    { path: "/privacy-policy", lastmod: null },
    { path: "/research-disclaimer", lastmod: null },
    { path: "/affiliate-disclosure", lastmod: null },
  ];
}

export function renderSitemap(origin: string, entries: SitemapEntry[]): string {
  const base = origin.replace(/\/+$/, "");
  const urls = entries.map((entry) => {
    const lastmod = entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : "";
    return `  <url>\n    <loc>${escapeXml(`${base}${entry.path}`)}</loc>${lastmod}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function renderRobots(origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "",
    "Disallow: /admin",
    "Disallow: /login",
    "Disallow: /api/",
    "Disallow: /vendors/board",
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}

export function publicOrigin(requestUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  return url.origin;
}

export function utcDay(value: string | null): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString().slice(0, 10);
}

function guideEntries(entries: SitemapEntry[] | undefined): SitemapEntry[] {
  const seen = new Set<string>();
  const kept: SitemapEntry[] = [];
  for (const entry of entries ?? []) {
    if (!isGuidePath(entry.path) || seen.has(entry.path)) continue;
    seen.add(entry.path);
    const lastmod = entry.lastmod && /^\d{4}-\d{2}-\d{2}$/.test(entry.lastmod) ? entry.lastmod : null;
    kept.push({ path: entry.path, lastmod });
  }
  return kept.sort((left, right) => left.path.localeCompare(right.path));
}

function isGuidePath(path: string): boolean {
  return path === "/guides"
    || /^\/guides\/(?:best|cheapest|review)\/[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(path)
    || /^\/guides\/compare\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(path);
}

function uniqueRecords(records: SitemapRecord[]): SitemapRecord[] {
  const bySlug = new Map<string, SitemapRecord>();
  for (const record of records) {
    const slug = record.slug.trim();
    if (!SLUG_PATTERN.test(slug) || slug.length > 120) continue;
    const updatedAt = utcDay(record.updatedAt);
    const current = bySlug.get(slug);
    if (!current || (updatedAt ?? "") > (current.updatedAt ?? "")) {
      bySlug.set(slug, { slug, updatedAt });
    }
  }
  return [...bySlug.values()].sort((left, right) => left.slug.localeCompare(right.slug));
}

function latest(values: Array<string | null>): string | null {
  let best: string | null = null;
  for (const value of values) {
    if (value && (best == null || value > best)) best = value;
  }
  return best;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
