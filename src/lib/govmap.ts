/**
 * govmap.ts — Real estate transaction data from Govmap (govmap.gov.il)
 *
 * Govmap is the Israeli government's free GIS portal, built on NADLAN data.
 * The REST API requires no authentication and returns real transaction records.
 *
 * Flow:
 *   1. Geocode address → ITM coordinates (Israel Transverse Mercator, EPSG:2039)
 *   2. Fetch polygon IDs within radius
 *   3. Fetch deals for top-N polygons
 *   4. Deduplicate and return as Transaction[]
 */

import type { Transaction } from "./utils";

const GOVMAP_BASE = "https://www.govmap.gov.il";
const GOVMAP_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
  Referer: "https://www.govmap.gov.il/",
  Origin: "https://www.govmap.gov.il",
  Accept: "application/json",
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface AutocompleteResult {
  id?: string;
  text?: string;
  type?: string;
  shape?: string; // WKT e.g. "POINT(3870574 3771516)"
  data?: Record<string, unknown>;
}

interface AutocompleteResponse {
  resultsCount?: number;
  results?: AutocompleteResult[];
}

interface PolygonEntry {
  polygon_id: string;
  dealscount: string;
  streetNameHeb?: string | null;
  houseNum?: string | null;
  settlementNameHeb?: string | null;
}

interface GovmapDeal {
  objectid: number;
  dealId: number;
  settlementNameHeb?: string | null;
  streetNameHeb?: string | null;
  houseNum?: string | null;
  floorNo?: string | null;
  assetArea?: number | null;
  dealAmount?: number | null;
  assetRoomNum?: number | null;
  neighborhood?: string | null;
  dealDate?: string | null;
  propertyTypeDescription?: string | null;
  dealNatureDescription?: string | null;
  polygonId?: string;
}

interface StreetDealsResponse {
  totalCount: string | number;
  data: GovmapDeal[];
}

// ─── Geocoding ────────────────────────────────────────────────────────────────

/**
 * Convert a Hebrew address string to Israeli ITM coordinates using Govmap autocomplete.
 * Returns null if geocoding fails.
 */
/** Parse ITM coordinates from a WKT POINT string like "POINT(3870574 3771516)" */
function parseWKTPoint(shape: string): { x: number; y: number } | null {
  const match = shape.match(/POINT\s*\(\s*([\d.]+)\s+([\d.]+)\s*\)/i);
  if (!match) return null;
  const x = parseFloat(match[1]);
  const y = parseFloat(match[2]);
  // Valid ITM range for Israel
  if (x > 3_000_000 && x < 4_200_000 && y > 3_000_000 && y < 4_200_000) {
    return { x: Math.round(x), y: Math.round(y) };
  }
  return null;
}

async function geocodeToITM(
  address: string
): Promise<{ x: number; y: number } | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(`${GOVMAP_BASE}/api/search-service/autocomplete`, {
      method: "POST",
      headers: {
        ...GOVMAP_HEADERS,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        searchText: address,
        lang: "HE",
        geoFilter: null,
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) return null;

    const data: AutocompleteResponse = await res.json();
    const results = data?.results;
    if (!Array.isArray(results) || results.length === 0) return null;

    // Prefer "address" type results, then any result with a valid shape
    const sorted = [...results].sort((a, b) => {
      if (a.type === "address" && b.type !== "address") return -1;
      if (b.type === "address" && a.type !== "address") return 1;
      return 0;
    });

    for (const item of sorted) {
      if (!item.shape) continue;
      const coords = parseWKTPoint(item.shape);
      if (coords) return coords;
    }
    return null;
  } catch {
    return null;
  }
}

// ─── Polygon Fetching ─────────────────────────────────────────────────────────

/**
 * Fetch polygon IDs (cadastral parcels) within a given radius (meters) of ITM coordinates.
 */
async function fetchNearbyPolygons(
  x: number,
  y: number,
  radius: number = 200
): Promise<PolygonEntry[]> {
  // Try progressively larger radii until we get enough polygons, but cap to avoid timeouts
  const radii = [radius, 200, 300].filter(r => r <= 300);
  for (const r of radii) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(
        `${GOVMAP_BASE}/api/real-estate/deals/${x},${y}/${r}`,
        {
          headers: GOVMAP_HEADERS,
          signal: controller.signal,
        }
      ).finally(() => clearTimeout(timeout));

      if (!res.ok) continue;
      const data = await res.json();
      if (!Array.isArray(data)) continue;
      if (data.length > 0) return data as PolygonEntry[];
    } catch {
      // Try next radius
    }
  }
  return [];
}

// ─── Deal Fetching ────────────────────────────────────────────────────────────

/**
 * Fetch all deals for a single polygon ID.
 * Uses a per-call timeout to avoid hanging on slow responses.
 */
async function fetchDealsForPolygon(
  polygonId: string,
  limit: number = 30
): Promise<GovmapDeal[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(
      `${GOVMAP_BASE}/api/real-estate/street-deals/${polygonId}?limit=${limit}&offset=0`,
      {
        headers: GOVMAP_HEADERS,
        signal: controller.signal,
      }
    ).finally(() => clearTimeout(timeout));

    if (!res.ok) return [];
    const data: StreetDealsResponse = await res.json();
    return Array.isArray(data?.data) ? data.data : [];
  } catch {
    return [];
  }
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

/** Extract floor number from Hebrew floor string like "קומה ‎3‏" or "קומה ‎-1‏, קומה ‎0‏" */
function parseFloor(floorStr: string | null | undefined): number | undefined {
  if (!floorStr) return undefined;
  // Extract first number (including negative)
  const match = floorStr.match(/-?\d+/);
  if (!match) return undefined;
  const n = parseInt(match[0]);
  return isNaN(n) ? undefined : n;
}

const APARTMENT_TYPES = new Set([
  "דירה",
  "דירת גן",
  "פנטהאוז",
  "דירה בבית קומות",
]);

function dealToTransaction(
  deal: GovmapDeal,
  cityFallback: string
): Transaction | null {
  const price = deal.dealAmount;
  const sqm = deal.assetArea;
  const rooms = deal.assetRoomNum ?? 0;
  const dateRaw = deal.dealDate;

  if (!price || price < 100_000) return null;
  if (!dateRaw) return null;

  const date = new Date(dateRaw);
  if (isNaN(date.getTime())) return null;

  const dateStr = date.toISOString().split("T")[0];

  const street = deal.streetNameHeb;
  const houseNum = deal.houseNum;
  const neighborhood = deal.neighborhood;
  const city = deal.settlementNameHeb ?? cityFallback;

  // Build a human-readable address
  let address = "";
  if (street && houseNum) {
    address = `${street} ${houseNum}, ${city}`;
  } else if (street) {
    address = `${street}, ${city}`;
  } else if (neighborhood) {
    address = `${neighborhood}, ${city}`;
  } else {
    address = city;
  }

  const pricePerSqm =
    sqm && sqm > 10 ? Math.round(price / sqm) : undefined;

  const floor = parseFloor(deal.floorNo);

  const dealType =
    deal.dealNatureDescription || deal.propertyTypeDescription || "מכירה";

  return {
    address,
    price,
    sqm: sqm ?? 0,
    rooms,
    floor,
    date: dateStr,
    dealType,
    pricePerSqm,
  };
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export interface GovmapParams {
  address: string;
  city: string;
  minRooms?: number;
  maxRooms?: number;
  minSqm?: number;
  maxSqm?: number;
  /** Initial search radius in meters. Govmap performs best with <=200m. Default: 200 */
  radius?: number;
  monthsBack?: number;
}

/**
 * Fetch real estate transactions from Govmap/NADLAN.
 * Returns empty array if geocoding fails or API is unavailable.
 */
export async function fetchGovmapTransactions(
  params: GovmapParams
): Promise<Transaction[]> {
  const {
    address,
    city,
    minRooms,
    maxRooms,
    radius = 200,
    monthsBack = 60,
  } = params;

  // Step 1: Geocode to ITM
  const itm = await geocodeToITM(`${address}, ${city}`);
  if (!itm) {
    console.warn("Govmap geocoding failed for:", address, city);
    return [];
  }
  console.log(`Govmap ITM coords for "${address}, ${city}": ${itm.x}, ${itm.y}`);

  // Step 2: Fetch nearby polygons
  const polygons = await fetchNearbyPolygons(itm.x, itm.y, radius);
  if (polygons.length === 0) {
    console.warn("Govmap: no polygons found within radius");
    return [];
  }

  const totalDeals = polygons.reduce((s, p) => s + parseInt(p.dealscount || "0"), 0);
  console.log(`Govmap: ${polygons.length} polygons, ${totalDeals} total deals within ${radius}m`);

  // Step 3: Select top polygons by deal count to stay within time budget
  // Fetch at most 20 polygons — enough to get 50-200 real transactions
  const topPolygons = polygons
    .filter((p) => parseInt(p.dealscount || "0") >= 1)
    .sort((a, b) => parseInt(b.dealscount) - parseInt(a.dealscount))
    .slice(0, 20);

  // Step 4: Fetch deals in parallel (limit=30 per polygon to get enough recent data)
  const dealArrays = await Promise.all(
    topPolygons.map((p) => fetchDealsForPolygon(p.polygon_id, 30))
  );

  // Step 5: Flatten, deduplicate by dealId, filter
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - monthsBack);

  const seen = new Set<number>();
  const transactions: Transaction[] = [];

  for (const deals of dealArrays) {
    for (const deal of deals) {
      // Deduplicate
      if (deal.dealId && seen.has(deal.dealId)) continue;
      if (deal.dealId) seen.add(deal.dealId);

      // Filter to residential apartments
      const type = deal.propertyTypeDescription ?? "";
      if (!APARTMENT_TYPES.has(type) && type !== "") continue;

      // Date filter
      if (deal.dealDate) {
        const dealDate = new Date(deal.dealDate);
        if (dealDate < cutoff) continue;
      }

      // Room count filter (loose)
      if (
        minRooms !== undefined &&
        maxRooms !== undefined &&
        deal.assetRoomNum != null &&
        deal.assetRoomNum > 0
      ) {
        if (
          deal.assetRoomNum < minRooms - 1 ||
          deal.assetRoomNum > maxRooms + 1
        )
          continue;
      }

      const tx = dealToTransaction(deal, city);
      if (tx) transactions.push(tx);
    }
  }

  // Step 6: Sort by date descending, return up to 30
  transactions.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  console.log(`Govmap: returning ${transactions.length} transactions for ${city}`);
  return transactions.slice(0, 30);
}
