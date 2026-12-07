export type CoaTargets = {
  pages: string[];
  pdfs: string[];
};

const TERM = /certificate of analysis|purity reports?|lab reports?|\bcoas?\b/i;

export function mentionsCoa(value: string): boolean {
  return TERM.test(value.replace(/[-_]+/g, " "));
}

export function isPublicHttpsUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (host === "metadata.google.internal" || host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
  return true;
}

export function sameVendorHost(value: string, vendorHost: string): boolean {
  if (!isPublicHttpsUrl(value)) return false;
  const host = new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  const root = vendorHost.toLowerCase().replace(/^www\./, "");
  return host === root || host.endsWith(`.${root}`);
}

const GUIDE = /c[oó]mo leer|c[oó]mo interpretar|how to read|qu[eé] mide|documentation guide|research-library|\/articulos\/|suministros de laboratorio/i;
const INDEX_PATHS = new Set(["/coa", "/coas", "/lab-results", "/calidad", "/pages/quality-coa"]);

export function productCertificateLink(documentText: string, pageUrl: string, vendorHost: string, hint = ""): string | null {
  const pageHint = `${hint} ${pageTitle(documentText)} ${pageUrl}`;
  const grouped = new Map<string, string>();
  for (const link of extractLinks(documentText).slice(0, 200)) {
    const blob = `${link.text} ${precedingText(documentText, link.index)}`;
    if (GUIDE.test(`${blob} ${link.href}`)) continue;
    const resolved = canonicalHttps(link.href, pageUrl);
    if (!resolved || !isPublicHttpsUrl(resolved)) continue;
    grouped.set(resolved, `${grouped.get(resolved) ?? ""} ${blob}`);
  }
  const found = new Map<string, { url: string; kind: "lab" | "specific" | "search" | "index"; score: number }>();
  for (const [resolved, blob] of grouped) {
    const kind = certificateKind(resolved, blob, vendorHost);
    if (!kind || sizeConflict(pageHint, `${blob} ${resolved}`)) continue;
    found.set(resolved, { url: resolved, kind, score: tokenScore(pageHint, `${blob} ${resolved}`) });
  }
  const rows = [...found.values()];
  return chooseCertificate(rows.filter((row) => row.kind === "lab"))
    ?? chooseCertificate(rows.filter((row) => row.kind === "specific"))
    ?? chooseCertificate(rows.filter((row) => row.kind === "search"))
    ?? chooseCertificate(rows.filter((row) => row.kind === "index"));
}

export function discoverCoaTargets(documentText: string, pageUrl: string, vendorHost: string): CoaTargets {
  const title = pageTitle(documentText);
  const pageIsCoa = mentionsCoa(pageUrl) || mentionsCoa(title);
  const pages: string[] = [];
  const pdfs: string[] = [];
  const seen = new Set<string>();
  for (const link of extractLinks(documentText).slice(0, 200)) {
    const resolved = resolveHttps(link.href, pageUrl);
    if (!resolved || seen.has(resolved) || !isPublicHttpsUrl(resolved)) continue;
    seen.add(resolved);
    const preceding = precedingText(documentText, link.index);
    const labeled = mentionsCoa(link.text) || mentionsCoa(resolved);
    const pdf = isPdfUrl(resolved);
    if (pdf && (labeled || pageIsCoa || mentionsCoa(preceding))) {
      pdfs.push(resolved);
      continue;
    }
    if (!pdf && labeled && sameVendorHost(resolved, vendorHost)) pages.push(resolved);
  }
  return { pages: pages.slice(0, 6), pdfs: pdfs.slice(0, 8) };
}

export function vendorHostOf(website: string): string | null {
  if (!isPublicHttpsUrl(website)) return null;
  return new URL(website).hostname;
}

function chooseCertificate(rows: { url: string; score: number }[]): string | null {
  if (rows.length === 0) return null;
  const matched = rows.filter((row) => row.score > 0).sort((left, right) => right.score - left.score);
  if (matched.length > 0) return matched[0]?.url ?? null;
  return rows.length === 1 ? rows[0]?.url ?? null : null;
}

function certificateKind(value: string, text: string, vendorHost: string): "lab" | "specific" | "search" | "index" | null {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (host === "janoshik.com" || host.endsWith(".janoshik.com")) return "lab";
  if (!sameVendorHost(value, vendorHost)) return null;
  const path = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const blob = `${text} ${path}`;
  if (/\/coa\/[^/]+|\/informes-coa\/|\/calidad\/janoshik/i.test(path)) return "specific";
  if (/\.pdf$/i.test(path) && /coa|certific|janoshik|informe/i.test(blob)) return "specific";
  if (/\.(png|webp|jpe?g)$/i.test(path) && /coa|certific|janoshik|informe/i.test(path)) return "specific";
  if ((path === "/coa" || path === "/coas") && url.search.length > 1) return "search";
  if (INDEX_PATHS.has(path)) return "index";
  return null;
}

function sizeConflict(hint: string, value: string): boolean {
  const wanted = fold(hint).replace(/(\d+)\s*mg/g, "$1mg").match(/(\d+mg)/)?.[1];
  if (!wanted) return false;
  const named = [...fold(value).replace(/(\d+)\s*mg/g, "$1mg").matchAll(/(\d+mg)/g)].map((match) => match[1]);
  return named.length > 0 && !named.includes(wanted);
}

function tokenScore(hint: string, value: string): number {
  const haystack = fold(value).replace(/(\d+)\s*mg/g, "$1mg");
  let score = 0;
  for (const token of hintTokens(hint)) {
    if (haystack.includes(token)) score += 1;
  }
  return score;
}

function hintTokens(value: string): string[] {
  const folded = fold(value)
    .replace(/retatrutida/g, "retatrutide")
    .replace(/tirzepatida/g, "tirzepatide")
    .replace(/tesamorelina/g, "tesamorelin")
    .replace(/semaglutida/g, "semaglutide")
    .replace(/(\d+)\s*mg/g, "$1mg");
  return [...new Set(folded.split(/[^a-z0-9]+/).filter((token) => token.length >= 3 || /^\d+mg$/.test(token)))];
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function precedingText(documentText: string, index: number): string {
  const window = documentText.slice(Math.max(0, index - 400), index).replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, " ");
  return window.replace(/<[^>]+>/g, " ").replace(/\[[^\]]*]\([^)]*\)/g, " ").slice(-120);
}

function pageTitle(documentText: string): string {
  const html = /<title[^>]*>([^<]{0,200})/i.exec(documentText)?.[1] ?? "";
  const markdown = /^#\s+(.{0,200})$/m.exec(documentText)?.[1] ?? "";
  return `${html} ${markdown}`;
}

function extractLinks(documentText: string): { href: string; text: string; index: number }[] {
  const links: { href: string; text: string; index: number }[] = [];
  const html = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,300}?)<\/a>/gi;
  for (const match of documentText.matchAll(html)) {
    if (match.index == null || !match[1]) continue;
    links.push({ href: decodeHref(match[1]), text: stripTags(match[2] ?? ""), index: match.index });
  }
  const markdown = /\[([^\]]{0,300})\]\(([^)\s]+)\)/gi;
  for (const match of documentText.matchAll(markdown)) {
    if (match.index == null || !match[2]) continue;
    links.push({ href: decodeHref(match[2]), text: match[1] ?? "", index: match.index });
  }
  const bare = /https?:\/\/[^\s<>"')\]]+/gi;
  for (const match of documentText.matchAll(bare)) {
    if (match.index == null || !match[0]) continue;
    links.push({ href: decodeHref(match[0]), text: "", index: match.index });
  }
  return links;
}

function isPdfUrl(value: string): boolean {
  try {
    return new URL(value).pathname.toLowerCase().endsWith(".pdf");
  } catch {
    return false;
  }
}

function canonicalHttps(href: string, pageUrl: string): string | null {
  const resolved = resolveHttps(href, pageUrl);
  if (!resolved) return null;
  const url = new URL(resolved);
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

function resolveHttps(href: string, pageUrl: string): string | null {
  try {
    const url = new URL(href, pageUrl);
    if (url.protocol !== "https:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function decodeHref(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").trim();
}

function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
