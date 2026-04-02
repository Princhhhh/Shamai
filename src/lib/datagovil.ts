/**
 * datagovil.ts — Real estate transaction data from data.gov.il CKAN API
 *
 * Replaces the old nadlan.gov.il REST API which:
 * 1. Is blocked server-side (CloudFront SPA returns HTML, not JSON)
 * 2. Never returned sqm (hardcoded sqm=0)
 *
 * data.gov.il CKAN gives us the full mechiron (מחירון דירות) dataset
 * including the ASSETSIZE field (מ"ר) which is critical for ₪/sqm calculation.
 */

import type { Transaction, PriceStats } from "./utils";

const CKAN_BASE = "https://data.gov.il/api/3/action";
const MECHIRON_PACKAGE_ID = "mechiron";

/** Cache discovered resource IDs so we don't re-fetch metadata every request */
let cachedResourceIds: string[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

interface CKANResource {
  id: string;
  name: string;
  format: string;
  description?: string;
}

interface CKANRecord {
  DEALDATETIME?: string;
  DEALDATE?: string;
  DEALAMOUNT?: string | number;
  FULLADRESS?: string;
  DISPLAYADRESS?: string;
  STREETNAME?: string;
  HOUSENUMTEXT?: string;
  CITYNAME?: string;
  ASSETROOMNUM?: string | number;
  FLOORNO?: string | number;
  BUILDINGFLOORS?: string | number;
  BUILDINGYEAR?: string | number;
  DEALNATUREDESCRIPTION?: string;
  DEALNATURE?: string;
  ASSETSIZE?: string | number;  // ← this is the sqm field!
  AREASIZE?: string | number;   // fallback name
  GUSH?: string;
  PARCEL?: string;
  [key: string]: unknown;
}

interface CKANDatastoreResult {
  success: boolean;
  result?: {
    records: CKANRecord[];
    total: number;
  };
}

/**
 * Dynamically discover the resource IDs for the mechiron dataset.
 * Returns up to 3 most relevant resource IDs (typically 2-3 yearly datasets).
 */
async function getResourceIds(): Promise<string[]> {
  const now = Date.now();
  if (cachedResourceIds && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedResourceIds;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(
      `${CKAN_BASE}/package_show?id=${MECHIRON_PACKAGE_ID}`,
      { signal: controller.signal }
    ).finally(() => clearTimeout(timeout));

    if (!res.ok) {
      console.warn("data.gov.il package_show failed:", res.status);
      return getFallbackResourceIds();
    }

    const data = await res.json();
    const resources: CKANResource[] = data?.result?.resources ?? [];

    // Filter to resources that are datastore-ready (CSV/JSON with transaction data)
    // Exclude metadata/readme resources
    const txResources = resources.filter((r) => {
      const name = (r.name ?? "").toLowerCase();
      const format = (r.format ?? "").toUpperCase();
      return (
        (format === "CSV" || format === "JSON" || format === "") &&
        (name.includes("עסקא") ||
          name.includes("מחיר") ||
          name.includes("נדל") ||
          name.includes("דירה") ||
          name.includes("2024") ||
          name.includes("2025") ||
          name.includes("2026"))
      );
    });

    // Take up to 4 most recent (they're usually sorted newest-first)
    const ids = txResources.slice(0, 4).map((r) => r.id);

    if (ids.length === 0) {
      console.warn("No matching resources found in mechiron package, using fallback IDs");
      return getFallbackResourceIds();
    }

    cachedResourceIds = ids;
    cacheTimestamp = now;
    console.log("Discovered mechiron resource IDs:", ids);
    return ids;
  } catch (e) {
    console.warn("Failed to fetch mechiron package metadata:", e);
    return getFallbackResourceIds();
  }
}

/**
 * Fallback resource IDs — these are known historical IDs for the mechiron dataset.
 * They may need updating but serve as a fallback if dynamic discovery fails.
 * Discovered from: https://data.gov.il/dataset/mechiron
 */
function getFallbackResourceIds(): string[] {
  return [
    "b8cb35d0-a6a9-4b0c-85e1-9dc17f29e3d9", // commonly referenced
    "5c78e9fa-c2e2-4771-93ff-7f400a12f7ba", // alternative
    "f29f90fa-4adf-4a83-afbf-9fa39e3882db", // older fallback
  ];
}

/**
 * Fetch transactions from a single CKAN resource by city name.
 */
async function fetchFromResource(
  resourceId: string,
  city: string,
  street: string | undefined,
  cutoffDate: Date
): Promise<Transaction[]> {
  try {
    // Build filters — city is the primary filter
    // CKAN datastore_search with filters={} is most reliable for Hebrew text
    const filters: Record<string, string> = { CITYNAME: city };

    const params = new URLSearchParams();
    params.set("resource_id", resourceId);
    params.set("filters", JSON.stringify(filters));
    params.set("limit", "200");
    params.set("sort", "DEALDATETIME desc");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(`${CKAN_BASE}/datastore_search?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) {
      console.warn(`CKAN resource ${resourceId} returned ${res.status}`);
      return [];
    }

    const data: CKANDatastoreResult = await res.json();
    if (!data.success || !data.result?.records) {
      return [];
    }

    const records = data.result.records;
    console.log(
      `CKAN resource ${resourceId}: ${records.length} records for city "${city}"`
    );

    const transactions: Transaction[] = [];
    for (const rec of records) {
      const tx = parseRecord(rec, city, cutoffDate);
      if (tx) transactions.push(tx);
    }

    // If we got results but street filtering is needed, do client-side filter
    if (street && transactions.length > 20) {
      const streetNormalized = street.replace(/^רחוב\s+/i, "").trim();
      const streetFiltered = transactions.filter((t) =>
        t.address.includes(streetNormalized)
      );
      // Only apply street filter if it gives meaningful results
      if (streetFiltered.length >= 3) {
        return streetFiltered;
      }
    }

    return transactions;
  } catch (e) {
    console.warn(`Error fetching from CKAN resource ${resourceId}:`, e);
    return [];
  }
}

/**
 * Parse a single CKAN record into a Transaction.
 * Returns null if the record is missing critical fields.
 */
function parseRecord(rec: CKANRecord, cityHint: string, cutoffDate: Date): Transaction | null {
  // Parse price
  const price = toNumber(rec.DEALAMOUNT);
  if (!price || price < 100_000) return null; // sanity check

  // Parse date
  const dateStr = String(rec.DEALDATETIME || rec.DEALDATE || "").split("T")[0];
  if (!dateStr || dateStr.length < 8) return null;
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return null;
  if (date < cutoffDate) return null;

  // Parse sqm — try multiple field names
  const sqm =
    toNumber(rec.ASSETSIZE) ||
    toNumber(rec.AREASIZE) ||
    // Sometimes it's in a different field — scan for it
    toNumber(rec["TOAREA"] as string) ||
    toNumber(rec["FLOORSIZEM2"] as string) ||
    0;

  // Parse address
  const address =
    rec.FULLADRESS ||
    rec.DISPLAYADRESS ||
    [rec.STREETNAME, rec.HOUSENUMTEXT, rec.CITYNAME || cityHint]
      .filter(Boolean)
      .join(" ") ||
    cityHint;

  const rooms = toNumber(rec.ASSETROOMNUM) || 0;
  const floor =
    rec.FLOORNO != null ? parseInt(String(rec.FLOORNO)) : undefined;

  const pricePerSqm = sqm > 0 ? Math.round(price / sqm) : undefined;

  return {
    address: String(address).trim(),
    price,
    sqm,
    rooms,
    floor: isNaN(floor as number) ? undefined : floor,
    date: date.toISOString().split("T")[0],
    dealType: String(rec.DEALNATUREDESCRIPTION || rec.DEALNATURE || "מכירה"),
    pricePerSqm,
  };
}

function toNumber(val: unknown): number {
  if (val == null || val === "") return 0;
  const n = parseFloat(String(val).replace(/,/g, "").trim());
  return isNaN(n) ? 0 : n;
}

/**
 * Main export: fetch real estate transactions from data.gov.il CKAN.
 * Tries multiple resource IDs and merges results.
 */
export async function fetchRealEstateTransactions(params: {
  city: string;
  street?: string;
  gush?: string;
  minRooms?: number;
  maxRooms?: number;
  minSqm?: number;
  maxSqm?: number;
  monthsBack?: number;
}): Promise<Transaction[]> {
  const { city, street, monthsBack = 36 } = params;

  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsBack);

  // Get resource IDs (cached after first call)
  const resourceIds = await getResourceIds();

  // Try each resource ID — use first one that returns results
  for (const resourceId of resourceIds) {
    const results = await fetchFromResource(resourceId, city, street, cutoffDate);
    if (results.length >= 3) {
      console.log(
        `Using ${results.length} transactions from CKAN resource ${resourceId}`
      );
      // Filter by room count if provided
      const filtered =
        params.minRooms !== undefined && params.maxRooms !== undefined
          ? results.filter(
              (t) =>
                t.rooms === 0 || // keep if rooms unknown
                (t.rooms >= params.minRooms! - 0.5 &&
                  t.rooms <= params.maxRooms! + 0.5)
            )
          : results;

      return filtered.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }
  }

  console.warn(
    `No transactions found in any CKAN resource for city: ${city}`
  );
  return [];
}

/**
 * Calculate descriptive statistics from a list of transactions.
 */
export function calculatePriceStats(transactions: Transaction[]): PriceStats {
  if (transactions.length === 0) {
    return {
      median: 0,
      p25: 0,
      p75: 0,
      pricePerSqm: 0,
      count: 0,
      dateRange: { from: new Date(), to: new Date() },
    };
  }

  const prices = transactions.map((t) => t.price).sort((a, b) => a - b);

  // For pricePerSqm: only use transactions with valid sqm
  const sqmPrices = transactions
    .filter((t) => t.pricePerSqm && t.pricePerSqm > 0 && t.sqm > 10)
    .map((t) => t.pricePerSqm as number)
    .sort((a, b) => a - b);

  const median = percentile(prices, 50);
  const p25 = percentile(prices, 25);
  const p75 = percentile(prices, 75);
  const pricePerSqm =
    sqmPrices.length > 0 ? percentile(sqmPrices, 50) : 0;

  const dates = transactions.map((t) => new Date(t.date));
  const from = new Date(Math.min(...dates.map((d) => d.getTime())));
  const to = new Date(Math.max(...dates.map((d) => d.getTime())));

  return { median, p25, p75, pricePerSqm, count: transactions.length, dateRange: { from, to } };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}
