import { readCopRate } from "@/lib/fx";

const DAY = 6 * 60 * 60 * 1000;
const TRM_URL = "https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC";
const BACKUP_URL = "https://open.er-api.com/v6/latest/USD";

let cached: { rate: number; at: number } | null = null;

export async function copPerUsd(fetchImpl: typeof fetch = fetch): Promise<number | null> {
  if (cached && Date.now() - cached.at < DAY) return cached.rate;
  const official = await readRate(TRM_URL, fetchImpl);
  const rate = official ?? await readRate(BACKUP_URL, fetchImpl);
  if (rate == null) return cached?.rate ?? null;
  cached = { rate, at: Date.now() };
  return rate;
}

async function readRate(url: string, fetchImpl: typeof fetch): Promise<number | null> {
  try {
    const response = await fetchImpl(url);
    if (!response.ok) return null;
    return readCopRate(await response.json());
  } catch {
    return null;
  }
}
