const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export type GuideProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
};

export type GuideVendor = {
  id: string;
  slug: string;
  name: string;
  shipsFrom: string;
  coupon: string | null;
};

export type GuideOffer = {
  productId: string;
  vendorId: string;
  size: string;
  price: number;
  inStock: boolean;
  updatedAt: string | null;
};

export type GuideScore = {
  vendorId: string;
  overall: number | null;
  rank: number | null;
  rankedCount: number;
  categories: { label: string; score: number | null }[];
};

export type GuideCatalog = {
  products: GuideProduct[];
  vendors: GuideVendor[];
  offers: GuideOffer[];
  scores: GuideScore[];
};

export type GuideKind = "best" | "cheapest" | "review" | "compare";

export type GuidePage = {
  kind: GuideKind;
  path: string;
  title: string;
  description: string;
  paragraphs: string[];
  facts: { label: string; value: string }[];
  links: { path: string; label: string }[];
  productSlugs: string[];
  productNames: string[];
  vendorSlugs: string[];
  vendorNames: string[];
  updatedAt: string | null;
};

export function isGuideSlug(value: string): boolean {
  return SLUG_PATTERN.test(value) && value.length <= 120;
}

export function canonicalCompareSlugs(left: string, right: string): [string, string] | null {
  if (!isGuideSlug(left) || !isGuideSlug(right) || left.toLowerCase() === right.toLowerCase()) return null;
  return left.localeCompare(right) <= 0 ? [left, right] : [right, left];
}

export function buildGuides(catalog: GuideCatalog): GuidePage[] {
  const products = uniqueBy(catalog.products.filter((product) => isGuideSlug(product.slug)), (product) => product.slug);
  const vendors = uniqueBy(catalog.vendors.filter((vendor) => isGuideSlug(vendor.slug)), (vendor) => vendor.slug);
  const offers = catalog.offers.filter((offer) => offer.price > 0 && offer.productId && offer.vendorId);
  const scores = new Map(catalog.scores.map((score) => [score.vendorId, score]));
  const productById = new Map(products.map((product) => [product.id, product]));
  const vendorById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
  const pages = [
    ...products.flatMap((product) => {
      const best = bestPage(product, offers, vendorById, scores);
      const cheapest = cheapestPage(product, offers, vendorById);
      return [best, cheapest].filter((page): page is GuidePage => page != null);
    }),
    ...vendors.flatMap((vendor) => {
      const review = reviewPage(vendor, products, offers, productById, vendorById, scores);
      return review ? [review] : [];
    }),
    ...comparePages(products, offers, vendorById),
  ];
  return linkPages(dedupePages(pages));
}

export function guidesForProduct(pages: GuidePage[], slug: string): { path: string; label: string }[] {
  const matches = pages.filter((page) => page.productSlugs.includes(slug));
  return pickLinks(matches, ["best", "cheapest", "compare"]);
}

export function guidesForVendor(pages: GuidePage[], slug: string): { path: string; label: string }[] {
  const matches = pages.filter((page) => page.vendorSlugs.includes(slug) && (page.kind === "review" || page.kind === "best"));
  return pickLinks(matches, ["review", "best"]);
}

function bestPage(
  product: GuideProduct,
  offers: GuideOffer[],
  vendors: Map<string, GuideVendor>,
  scores: Map<string, GuideScore>,
): GuidePage | null {
  const sellers = sellersFor(product.id, offers, vendors, scores);
  const scored = sellers.filter((seller) => seller.score?.overall != null);
  const winner = scored[0];
  const runner = scored[1];
  if (!winner || !runner || winner.score?.overall == null || runner.score?.overall == null) return null;
  const offer = preferredOffer(winner.offers);
  if (!offer) return null;
  const tied = winner.score.overall === runner.score.overall;
  const lead = tied
    ? `${winner.vendor.name} and ${runner.vendor.name} share the highest overall score for ${product.name}, at ${winner.score.overall}. ${winner.vendor.name} lists ${offer.size} at ${money(offer.price)}${stockClause(offer)}.`
    : `${winner.vendor.name} has the highest overall score among ${sellers.length} vendors listing ${product.name}, at ${winner.score.overall}. ${runner.vendor.name} scores ${runner.score.overall}. ${winner.vendor.name} lists ${offer.size} at ${money(offer.price)}${stockClause(offer)}.`;
  const runnerOffer = preferredOffer(runner.offers);
  const follow = runnerOffer
    ? `${runner.vendor.name} lists ${runnerOffer.size} at ${money(runnerOffer.price)}${stockClause(runnerOffer)}.`
    : null;
  return page({
    kind: "best",
    path: `/guides/best/${product.slug}`,
    title: `Best vendor for ${product.name}`,
    paragraphs: [lead, follow].filter((item): item is string => item != null),
    facts: [
      { label: "Highest score", value: String(winner.score.overall) },
      { label: "Vendor", value: winner.vendor.name },
      { label: "Listing", value: `${money(offer.price)} · ${offer.size}` },
      { label: "Vendors compared", value: String(sellers.length) },
    ],
    productSlugs: [product.slug],
    productNames: [product.name],
    vendorSlugs: [winner.vendor.slug, runner.vendor.slug],
    vendorNames: [winner.vendor.name, runner.vendor.name],
    updatedAt: latestDay([...winner.offers, ...runner.offers]),
  });
}

function cheapestPage(product: GuideProduct, offers: GuideOffer[], vendors: Map<string, GuideVendor>): GuidePage | null {
  const priced = offers.flatMap((offer) => {
    const vendor = vendors.get(offer.vendorId);
    if (offer.productId !== product.id || !vendor) return [];
    return [{ offer, vendor }];
  });
  if (priced.length < 2) return null;
  const sorted = [...priced].sort((left, right) => left.offer.price - right.offer.price || Number(right.offer.inStock) - Number(left.offer.inStock) || left.vendor.name.localeCompare(right.vendor.name));
  const winner = sorted[0];
  const nextSameSize = sorted.find((item, index) => index > 0 && normalizeSize(item.offer.size) === normalizeSize(winner.offer.size));
  const next = nextSameSize ?? sorted[1];
  if (!winner || !next) return null;
  const gap = roundCents(next.offer.price - winner.offer.price);
  const sameSize = normalizeSize(next.offer.size) === normalizeSize(winner.offer.size);
  const lead = gap === 0
    ? `${winner.vendor.name} and ${next.vendor.name} both list ${product.name} at ${money(winner.offer.price)} for ${winner.offer.size}.`
    : sameSize
      ? `The lowest ${product.name} price is ${money(winner.offer.price)} for ${winner.offer.size} from ${winner.vendor.name}. ${next.vendor.name} lists the same size at ${money(next.offer.price)}, ${money(gap)} more.`
      : `The lowest ${product.name} price is ${money(winner.offer.price)} for ${winner.offer.size} from ${winner.vendor.name}. The next listing is ${money(next.offer.price)} for ${next.offer.size} from ${next.vendor.name}.`;
  const stock = winner.offer.inStock
    ? `${winner.vendor.name} shows that listing in stock.`
    : `${winner.vendor.name} shows that listing out of stock. ${inStockAlternative(sorted, winner.vendor.id)}`;
  const perMg = perMgSentence(product.name, priced);
  return page({
    kind: "cheapest",
    path: `/guides/cheapest/${product.slug}`,
    title: `Cheapest ${product.name}`,
    paragraphs: [lead, stock, perMg].filter((item): item is string => item != null),
    facts: [
      { label: "Lowest price", value: money(winner.offer.price) },
      { label: "Size", value: winner.offer.size || "Unspecified" },
      { label: "Vendor", value: winner.vendor.name },
      { label: "Next price", value: money(next.offer.price) },
    ],
    productSlugs: [product.slug],
    productNames: [product.name],
    vendorSlugs: [winner.vendor.slug, next.vendor.slug],
    vendorNames: [winner.vendor.name, next.vendor.name],
    updatedAt: latestDay(priced.map((item) => item.offer)),
  });
}

function reviewPage(
  vendor: GuideVendor,
  products: GuideProduct[],
  offers: GuideOffer[],
  productById: Map<string, GuideProduct>,
  vendors: Map<string, GuideVendor>,
  scores: Map<string, GuideScore>,
): GuidePage | null {
  const score = scores.get(vendor.id);
  const mine = offers.filter((offer) => offer.vendorId === vendor.id && productById.has(offer.productId));
  if (!score || score.overall == null || score.rank == null || mine.length === 0) return null;
  const rank = score.rankedCount >= 2
    ? `${vendor.name} ranks ${score.rank} of ${score.rankedCount} with an overall score of ${score.overall}.`
    : `${vendor.name} has an overall score of ${score.overall}.`;
  const spread = categorySpread(score);
  const wins = priceWins(vendor.id, offers, productById, vendors);
  const inStock = mine.filter((offer) => offer.inStock).length;
  const stock = `${inStock} of ${mine.length} ${vendor.name} listings are in stock.`;
  const shipping = vendor.shipsFrom.trim() ? `${vendor.name} ships from ${vendor.shipsFrom.trim()}.` : null;
  const coupon = vendor.coupon?.trim() ? `${vendor.name} lists coupon ${vendor.coupon.trim()}.` : null;
  const paragraphs = [rank, spread, wins, stock, shipping, coupon].filter((item): item is string => item != null);
  if (paragraphs.length < 2) return null;
  const productSlugs = [...new Set(mine.flatMap((offer) => {
    const product = productById.get(offer.productId);
    return product ? [product.slug] : [];
  }))];
  return page({
    kind: "review",
    path: `/guides/review/${vendor.slug}`,
    title: `${vendor.name} review`,
    paragraphs,
    facts: [
      { label: "Rank", value: score.rankedCount >= 2 ? `${score.rank} of ${score.rankedCount}` : "Unranked" },
      { label: "Overall score", value: String(score.overall) },
      { label: "Listings", value: String(mine.length) },
      { label: "Products", value: String(productSlugs.length) },
    ],
    productSlugs,
    productNames: productSlugs.flatMap((slug) => {
      const product = products.find((item) => item.slug === slug);
      return product ? [product.name] : [];
    }),
    vendorSlugs: [vendor.slug],
    vendorNames: [vendor.name],
    updatedAt: latestDay(mine),
  });
}

function comparePages(products: GuideProduct[], offers: GuideOffer[], vendors: Map<string, GuideVendor>): GuidePage[] {
  const pages: GuidePage[] = [];
  for (let leftIndex = 0; leftIndex < products.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < products.length; rightIndex += 1) {
      const left = products[leftIndex];
      const right = products[rightIndex];
      if (!left || !right) continue;
      const pageForPair = comparePage(left, right, offers, vendors);
      if (pageForPair) pages.push(pageForPair);
    }
  }
  return pages;
}

function comparePage(left: GuideProduct, right: GuideProduct, offers: GuideOffer[], vendors: Map<string, GuideVendor>): GuidePage | null {
  const pair = canonicalCompareSlugs(left.slug, right.slug);
  if (!pair) return null;
  const [firstSlug, secondSlug] = pair;
  const first = firstSlug === left.slug ? left : right;
  const second = first === left ? right : left;
  const leftOffers = pricedOffers(first.id, offers, vendors);
  const rightOffers = pricedOffers(second.id, offers, vendors);
  if (leftOffers.length === 0 || rightOffers.length === 0) return null;
  const sharedCategory = normalizeSize(first.category) !== "" && normalizeSize(first.category) === normalizeSize(second.category);
  const leftVendors = new Set(leftOffers.map((item) => item.vendor.id));
  const rightVendors = new Set(rightOffers.map((item) => item.vendor.id));
  const shared = [...leftVendors].filter((id) => rightVendors.has(id)).flatMap((id) => {
    const vendor = vendors.get(id);
    return vendor ? [vendor] : [];
  });
  if (!sharedCategory && shared.length === 0) return null;
  const leftBest = lowest(leftOffers);
  const rightBest = lowest(rightOffers);
  if (!leftBest || !rightBest) return null;
  const categoryLine = sharedCategory
    ? `${first.name} and ${second.name} are both in ${first.category.trim()}.`
    : categoryLineFor(first, second);
  const sizeNote = normalizeSize(leftBest.offer.size) === normalizeSize(rightBest.offer.size)
    ? null
    : "Those lowest listings use different vial sizes.";
  const priceLine = `The lowest ${first.name} listing is ${money(leftBest.offer.price)} for ${leftBest.offer.size} from ${leftBest.vendor.name}. The lowest ${second.name} listing is ${money(rightBest.offer.price)} for ${rightBest.offer.size} from ${rightBest.vendor.name}.`;
  const sharedVendors = [...shared].sort((left, right) => left.name.localeCompare(right.name));
  const sharedLine = sharedVendors.length > 0 ? `Both are sold by ${joinNames(sharedVendors.map((vendor) => vendor.name))}.` : null;
  const onlyFirst = vendorNames(leftOffers, rightVendors);
  const onlySecond = vendorNames(rightOffers, leftVendors);
  const onlyLine = [
    onlyFirst.length > 0 ? `${joinNames(onlyFirst)} lists ${first.name}.` : null,
    onlySecond.length > 0 ? `${joinNames(onlySecond)} lists ${second.name}.` : null,
  ].filter((item): item is string => item != null).join(" ");
  return page({
    kind: "compare",
    path: `/guides/compare/${first.slug}/${second.slug}`,
    title: `${first.name} vs ${second.name}`,
    paragraphs: [categoryLine, priceLine, sizeNote, sharedLine, onlyLine || null].filter((item): item is string => item != null && item.trim() !== ""),
    facts: [
      { label: first.name, value: `${money(leftBest.offer.price)} · ${leftBest.offer.size}` },
      { label: second.name, value: `${money(rightBest.offer.price)} · ${rightBest.offer.size}` },
      { label: "Shared vendors", value: String(shared.length) },
      { label: "Listings", value: `${leftOffers.length} and ${rightOffers.length}` },
    ],
    productSlugs: [first.slug, second.slug],
    productNames: [first.name, second.name],
    vendorSlugs: sharedVendors.map((vendor) => vendor.slug),
    vendorNames: sharedVendors.map((vendor) => vendor.name),
    updatedAt: latestDay([...leftOffers, ...rightOffers].map((item) => item.offer)),
  });
}

function linkPages(pages: GuidePage[]): GuidePage[] {
  const byPath = new Map(pages.map((item) => [item.path, item]));
  return pages.map((item) => ({ ...item, links: relatedLinks(item, byPath) }));
}

function relatedLinks(page: GuidePage, byPath: Map<string, GuidePage>): { path: string; label: string }[] {
  const candidates: { path: string; label: string }[] = [];
  page.productSlugs.forEach((slug, index) => {
    const name = page.productNames[index] ?? slug;
    candidates.push(
      { path: `/products/${slug}`, label: name },
      { path: `/guides/best/${slug}`, label: `Best vendor for ${name}` },
      { path: `/guides/cheapest/${slug}`, label: `Cheapest ${name}` },
    );
  });
  page.vendorSlugs.forEach((slug, index) => {
    const name = page.vendorNames[index] ?? slug;
    candidates.push({ path: `/vendors/${slug}`, label: name }, { path: `/guides/review/${slug}`, label: `${name} review` });
  });
  const links: { path: string; label: string }[] = [];
  const seen = new Set<string>([page.path]);
  for (const candidate of candidates) {
    if (seen.has(candidate.path)) continue;
    seen.add(candidate.path);
    const guide = byPath.get(candidate.path);
    if (guide) links.push({ path: guide.path, label: guide.title });
    else if (!candidate.path.startsWith("/guides/")) links.push(candidate);
  }
  return links.slice(0, 8);
}

function sellersFor(productId: string, offers: GuideOffer[], vendors: Map<string, GuideVendor>, scores: Map<string, GuideScore>) {
  const grouped = new Map<string, GuideOffer[]>();
  for (const offer of offers) {
    if (offer.productId !== productId || !vendors.has(offer.vendorId)) continue;
    const list = grouped.get(offer.vendorId) ?? [];
    list.push(offer);
    grouped.set(offer.vendorId, list);
  }
  return [...grouped.entries()].flatMap(([vendorId, vendorOffers]) => {
    const vendor = vendors.get(vendorId);
    if (!vendor) return [];
    return [{ vendor, offers: vendorOffers, score: scores.get(vendorId) ?? null }];
  }).sort((left, right) => {
    const leftScore = left.score?.overall ?? -1;
    const rightScore = right.score?.overall ?? -1;
    if (rightScore !== leftScore) return rightScore - leftScore;
    const leftPrice = preferredOffer(left.offers)?.price ?? Number.POSITIVE_INFINITY;
    const rightPrice = preferredOffer(right.offers)?.price ?? Number.POSITIVE_INFINITY;
    return leftPrice - rightPrice || left.vendor.name.localeCompare(right.vendor.name);
  });
}

function preferredOffer(offers: GuideOffer[]): GuideOffer | null {
  const sorted = [...offers].sort((left, right) => Number(right.inStock) - Number(left.inStock) || left.price - right.price);
  return sorted[0] ?? null;
}

function pricedOffers(productId: string, offers: GuideOffer[], vendors: Map<string, GuideVendor>) {
  return offers.flatMap((offer) => {
    const vendor = vendors.get(offer.vendorId);
    if (offer.productId !== productId || !vendor) return [];
    return [{ offer, vendor }];
  });
}

function lowest(items: { offer: GuideOffer; vendor: GuideVendor }[]) {
  return [...items].sort((left, right) => left.offer.price - right.offer.price || left.vendor.name.localeCompare(right.vendor.name))[0] ?? null;
}

function categorySpread(score: GuideScore): string | null {
  const ranked = score.categories.flatMap((category) => category.score == null ? [] : [{ label: category.label, score: category.score }]);
  ranked.sort((left, right) => right.score - left.score || left.label.localeCompare(right.label));
  const strongest = ranked[0];
  const weakest = ranked[ranked.length - 1];
  if (!strongest || !weakest || strongest.label === weakest.label || strongest.score === weakest.score) return null;
  return `${strongest.label} is the strongest category at ${strongest.score}. ${weakest.label} is the lowest at ${weakest.score}.`;
}

function priceWins(vendorId: string, offers: GuideOffer[], products: Map<string, GuideProduct>, vendors: Map<string, GuideVendor>): string | null {
  const groups = new Map<string, GuideOffer[]>();
  for (const offer of offers) {
    if (!products.has(offer.productId) || !vendors.has(offer.vendorId)) continue;
    const key = `${offer.productId}:${normalizeSize(offer.size)}`;
    const list = groups.get(key) ?? [];
    list.push(offer);
    groups.set(key, list);
  }
  let compared = 0;
  let wins = 0;
  for (const group of groups.values()) {
    const mine = group.find((offer) => offer.vendorId === vendorId);
    if (!mine || group.length < 2) continue;
    compared += 1;
    const lowestPrice = Math.min(...group.map((offer) => offer.price));
    const winners = group.filter((offer) => offer.price === lowestPrice);
    if (winners.length === 1 && winners[0]?.vendorId === vendorId) wins += 1;
  }
  if (compared === 0) return null;
  return `It has the lowest price in ${wins} of ${compared} compared product sizes.`;
}

function perMgSentence(productName: string, priced: { offer: GuideOffer; vendor: GuideVendor }[]): string | null {
  const measured = priced.flatMap((item) => {
    const milligrams = milligramsOf(item.offer.size);
    if (milligrams == null) return [];
    return [{ ...item, perMg: item.offer.price / milligrams }];
  });
  const cheapestSticker = [...priced].sort((left, right) => left.offer.price - right.offer.price)[0];
  const cheapestMg = [...measured].sort((left, right) => left.perMg - right.perMg)[0];
  if (!cheapestSticker || !cheapestMg || cheapestMg.vendor.id === cheapestSticker.vendor.id) return null;
  return `${cheapestMg.vendor.name} is lower per milligram, at ${money(cheapestMg.perMg)} per mg for its ${cheapestMg.offer.size} ${productName} listing.`;
}

function inStockAlternative(sorted: { offer: GuideOffer; vendor: GuideVendor }[], winnerId: string): string {
  const alternative = sorted.find((item) => item.vendor.id !== winnerId && item.offer.inStock);
  if (!alternative) return "The other listings are out of stock.";
  return `${alternative.vendor.name} has ${alternative.offer.size} in stock at ${money(alternative.offer.price)}.`;
}

function vendorNames(items: { vendor: GuideVendor }[], excluded: Set<string>): string[] {
  const names = new Set(items.filter((item) => !excluded.has(item.vendor.id)).map((item) => item.vendor.name));
  return [...names].sort((left, right) => left.localeCompare(right));
}

function categoryLineFor(first: GuideProduct, second: GuideProduct): string | null {
  const left = first.category.trim();
  const right = second.category.trim();
  if (!left && !right) return null;
  if (!left) return `${second.name} is in ${right}.`;
  if (!right) return `${first.name} is in ${left}.`;
  return `${first.name} is in ${left}. ${second.name} is in ${right}.`;
}

function page(input: Omit<GuidePage, "description" | "links">): GuidePage {
  return { ...input, description: summarize(input.paragraphs[0] ?? input.title), links: [] };
}

function dedupePages(pages: GuidePage[]): GuidePage[] {
  const paths = new Set<string>();
  const bodies = new Set<string>();
  const kept: GuidePage[] = [];
  for (const item of pages) {
    const body = item.paragraphs.join("\n");
    if (paths.has(item.path) || bodies.has(body)) continue;
    paths.add(item.path);
    bodies.add(body);
    kept.push(item);
  }
  return kept.sort((left, right) => left.kind.localeCompare(right.kind) || left.title.localeCompare(right.title));
}

function pickLinks(pages: GuidePage[], kinds: GuideKind[]): { path: string; label: string }[] {
  const picked: GuidePage[] = [];
  for (const kind of kinds) {
    const matches = pages.filter((page) => page.kind === kind).sort((left, right) => left.title.localeCompare(right.title));
    picked.push(...(kind === "compare" ? matches.slice(0, 3) : matches));
  }
  return picked.map((page) => ({ path: page.path, label: page.title }));
}

function stockClause(offer: GuideOffer): string {
  return offer.inStock ? " and shows it in stock" : " and shows it out of stock";
}

function milligramsOf(size: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*mg/i.exec(size);
  const value = match?.[1] ? Number(match[1]) : Number.NaN;
  return value > 0 ? value : null;
}

function normalizeSize(value: string): string {
  return value.trim().toLowerCase();
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function money(value: number): string {
  return formatCop(roundCents(value));
}

function formatCop(value: number): string {
  const negative = value < 0;
  const cents = Math.round(Math.abs(value) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = fraction === 0 ? grouped : `${grouped},${String(fraction).padStart(2, "0")}`;
  return `${negative ? "-" : ""}$${body}`;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function latestDay(offers: GuideOffer[]): string | null {
  let best: string | null = null;
  for (const offer of offers) {
    const day = utcDay(offer.updatedAt);
    if (day && (best == null || day > best)) best = day;
  }
  return best;
}

function utcDay(value: string | null): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString().slice(0, 10);
}

function summarize(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 157);
  const space = cut.lastIndexOf(" ");
  return `${(space > 80 ? cut.slice(0, space) : cut).trim()}...`;
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = key(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
