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
