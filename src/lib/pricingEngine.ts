/**
 * pricingEngine.ts — Deterministic price estimator
 *
 * Two-tier strategy:
 * 1. PRIMARY: Real transaction data from API (when available) → best accuracy
 * 2. FALLBACK: City-level reference table (2025 values) → prevents 30-40% errors
 *
 * This module computes a data-driven price estimate from REAL transaction data.
 * The result is passed to Claude as an immovable anchor — Claude cannot
 * deviate from this range by more than ±10% when confidence is high.
 *
 * Architecture principle (agreed upon from expert analysis):
 *   DETERMINISTIC ENGINE → computes price from data
 *   CLAUDE → narrates, explains, adds context — does NOT compute price
 */

import type { Transaction } from "./utils";
import { buildReferenceBasedEstimate } from "./cityPriceReference";

export type PriceConfidence = "high" | "medium" | "low" | "insufficient";

export interface DeterministicEstimate {
  /** Median ₪/sqm from real transactions with valid sqm data */
  pricePerSqm: number;
  /** Mid price = median ₪/sqm × property sqm */
  midPrice: number;
  /** Low price = P25 ₪/sqm × property sqm */
  lowPrice: number;
  /** High price = P75 ₪/sqm × property sqm */
  highPrice: number;
  /** Number of comps that had valid sqm data (used for confidence) */
  compsWithSqm: number;
  /** Total comps used */
  totalComps: number;
  /** Confidence level based on data quality */
  confidence: PriceConfidence;
  /**
   * Ready-made Hebrew constraint text for the Claude prompt.
   * Claude MUST respect these numbers.
   */
  constraintText: string;
  /** Whether the estimate is reliable enough to use as anchor */
  isReliable: boolean;
}

/**
 * Compute a deterministic price estimate.
 *
 * Strategy:
 * 1. Try real transaction data first (best accuracy)
 * 2. Fall back to city-level reference table (2025 values) if no real data
 *
 * @param transactions - Real transactions (may be empty if API failed)
 * @param propertySqm - The subject property's sqm
 * @param filterRooms - Optional: filter transactions to ±1 rooms of subject
 * @param cityName - City name for reference table fallback
 * @param neighborhoodName - Neighborhood for neighborhood-level reference (more accurate)
 * @returns DeterministicEstimate — never null if cityName is provided
 */
export function computeDeterministicPrice(
  transactions: Transaction[],
  propertySqm: number,
  filterRooms?: number,
  cityName?: string,
  neighborhoodName?: string
): DeterministicEstimate | null {
  if (propertySqm <= 0) return null;

  // Filter to transactions with valid sqm
  let withSqm = transactions.filter(
    (t) => t.sqm > 10 && t.pricePerSqm && t.pricePerSqm > 1000
  );

  // Sanity check — remove outliers (price/sqm outside 5k–100k range for Israel)
  withSqm = withSqm.filter(
    (t) => t.pricePerSqm! >= 5_000 && t.pricePerSqm! <= 120_000
  );

  // Filter by rooms if provided (±1.5 rooms)
  if (filterRooms !== undefined && withSqm.length > 5) {
    const byRooms = withSqm.filter(
      (t) => t.rooms === 0 || Math.abs(t.rooms - filterRooms) <= 1.5
    );
    if (byRooms.length >= 3) {
      withSqm = byRooms;
    }
  }

  const compsWithSqm = withSqm.length;
  const totalComps = transactions.length;

  // Determine confidence tier
  let confidence: PriceConfidence;
  if (compsWithSqm >= 8) {
    confidence = "high";
  } else if (compsWithSqm >= 4) {
    confidence = "medium";
  } else if (compsWithSqm >= 1) {
    confidence = "low";
  } else {
    // No sqm data at all — fall back to total price median or city reference
    confidence = "insufficient";
    if (totalComps >= 3) {
      const fromTotal = computeFromTotalPrice(transactions, propertySqm, totalComps);
      // Blend with city reference if available, to catch outliers
      if (cityName) {
        const refEstimate = buildReferenceBasedEstimate(cityName, propertySqm, neighborhoodName);
        if (refEstimate) {
          // Use transaction-based estimate but validate against reference
          // If they differ by more than 50%, prefer the reference (transactions may be from wrong area)
          const ratio = fromTotal.midPrice / refEstimate.midPrice;
          if (ratio < 0.6 || ratio > 1.6) {
            console.log(`Transaction-based estimate (${fromTotal.midPrice}) differs significantly from reference (${refEstimate.midPrice}). Using reference.`);
            return buildFromCityReference(cityName, propertySqm, 0, totalComps, neighborhoodName);
          }
        }
      }
      return fromTotal;
    }
    // No transactions at all — use neighborhood/city reference table
    if (cityName) {
      return buildFromCityReference(cityName, propertySqm, 0, 0, neighborhoodName);
    }
    return null;
  }

  // Sort ₪/sqm values and compute percentiles
  const sqmPrices = withSqm
    .map((t) => t.pricePerSqm!)
    .sort((a, b) => a - b);

  const medianSqm = percentile(sqmPrices, 50);
  const p25Sqm = percentile(sqmPrices, 25);
  const p75Sqm = percentile(sqmPrices, 75);

  // Compute total price from ₪/sqm × subject sqm
  const midPrice = Math.round(medianSqm * propertySqm);
  const lowPrice = Math.round(p25Sqm * propertySqm);
  const highPrice = Math.round(p75Sqm * propertySqm);

  const isReliable = confidence === "high" || confidence === "medium";

  const constraintText = buildConstraintText(
    medianSqm,
    midPrice,
    lowPrice,
    highPrice,
    compsWithSqm,
    confidence,
    isReliable
  );

  return {
    pricePerSqm: Math.round(medianSqm),
    midPrice,
    lowPrice,
    highPrice,
    compsWithSqm,
    totalComps,
    confidence,
    constraintText,
    isReliable,
  };
}

/**
 * Fallback: when no sqm data, estimate from total price median × sqm adjustment.
 * Less accurate but better than nothing.
 */
function computeFromTotalPrice(
  transactions: Transaction[],
  propertySqm: number,
  totalComps: number
): DeterministicEstimate {
  const prices = transactions.map((t) => t.price).sort((a, b) => a - b);
  const medianPrice = percentile(prices, 50);
  const p25Price = percentile(prices, 25);
  const p75Price = percentile(prices, 75);

  // Rough sqm estimate: use median sqm of transactions (default 80sqm if unknown)
  const knownSqm = transactions.filter((t) => t.sqm > 10).map((t) => t.sqm);
  const avgCompSqm =
    knownSqm.length > 0
      ? knownSqm.reduce((a, b) => a + b, 0) / knownSqm.length
      : 80;

  // Scale prices by sqm ratio
  const sqmRatio = propertySqm / avgCompSqm;
  const midPrice = Math.round(medianPrice * sqmRatio);
  const lowPrice = Math.round(p25Price * sqmRatio);
  const highPrice = Math.round(p75Price * sqmRatio);

  // Derived ₪/sqm
  const pricePerSqm = Math.round(medianPrice / avgCompSqm);

  const constraintText = buildConstraintText(
    pricePerSqm,
    midPrice,
    lowPrice,
    highPrice,
    0,
    "low",
    false
  );

  return {
    pricePerSqm,
    midPrice,
    lowPrice,
    highPrice,
    compsWithSqm: 0,
    totalComps,
    confidence: "low",
    constraintText,
    isReliable: false,
  };
}

/**
 * Build estimate from the city reference table.
 * This is the fallback of last resort — provides a 2025-calibrated anchor.
 */
function buildFromCityReference(
  cityName: string,
  propertySqm: number,
  compsWithSqm: number,
  totalComps: number,
  neighborhoodName?: string
): DeterministicEstimate {
  const ref = buildReferenceBasedEstimate(cityName, propertySqm, neighborhoodName);
  if (!ref) {
    // Should not happen since buildReferenceBasedEstimate handles unknown cities
    return {
      pricePerSqm: 20_000,
      midPrice: Math.round(20_000 * propertySqm),
      lowPrice: Math.round(12_000 * propertySqm),
      highPrice: Math.round(28_000 * propertySqm),
      compsWithSqm: 0,
      totalComps: 0,
      confidence: "low",
      constraintText: "אין נתוני ייחוס לישוב זה",
      isReliable: false,
    };
  }

  const sourceLabel = ref.source === "neighborhood-reference"
    ? `טבלת ייחוס שכונתית 2025 — ${ref.neighborhoodUsed ?? neighborhoodName} (${ref.cityData.marketNote})`
    : `טבלת ייחוס עירונית 2025 — ${cityName} (${ref.cityData.marketNote})`;

  const constraintText = buildConstraintText(
    ref.pricePerSqm,
    ref.midPrice,
    ref.lowPrice,
    ref.highPrice,
    compsWithSqm,
    "low",
    true,
    sourceLabel
  );

  return {
    pricePerSqm: ref.pricePerSqm,
    midPrice: ref.midPrice,
    lowPrice: ref.lowPrice,
    highPrice: ref.highPrice,
    compsWithSqm,
    totalComps,
    confidence: "low",
    constraintText,
    isReliable: true, // Reference table IS reliable as a minimum anchor
  };
}

function buildConstraintText(
  pricePerSqm: number,
  midPrice: number,
  lowPrice: number,
  highPrice: number,
  compsWithSqm: number,
  confidence: PriceConfidence,
  isReliable: boolean,
  sourceNote?: string
): string {
  const fmt = (n: number) =>
    `${(n / 1_000_000).toFixed(2)} מיליון ₪`;

  const sqmFmt = pricePerSqm.toLocaleString("he-IL");

  if (!isReliable || confidence === "insufficient") {
    return `מתוך ${compsWithSqm} עסקאות בעלות נתוני שטח, ניתן לאמוד מחיר מר של כ-${sqmFmt} ₪/מר — אך הנתונים אינם מספיקים לאנכור מדויק. ציין confidence = "low" והשתמש בטווח רחב.`;
  }

  const isFromReference = sourceNote !== undefined;
  const dataSource = isFromReference
    ? `טבלת ייחוס עירונית 2025 — ${sourceNote}`
    : compsWithSqm >= 8
    ? `${compsWithSqm} עסקאות אמיתיות עם נתוני שטח`
    : `${compsWithSqm} עסקאות עם נתוני שטח`;

  const confidenceLevel = isFromReference
    ? "medium" // Reference table is medium confidence — better than Claude's 2021 training data
    : confidence === "high" ? "high" : "medium";

  // Hard constraint text for Claude
  return `
=== עוגן מחיר — חובה לשמור ===
מקור: ${dataSource}
- מחיר ₪/מר: ${sqmFmt} ₪/מר
- מחיר אמצע: ${fmt(midPrice)}
- טווח שוק: ${fmt(lowPrice)} – ${fmt(highPrice)}
${isFromReference ? `- הערה: ייחוס לפי עיר (2025). טווח רחב יותר מאשר עסקאות ספציפיות — אך הרבה יותר מדויק מנתוני אימון ישנים של AI.` : ""}

חוק מחייב לפלט JSON:
1. priceRange.mid חייב להיות בין ${fmt(Math.round(midPrice * 0.85))} ל-${fmt(Math.round(midPrice * 1.15))}
2. priceRange.low לא יכול לרדת מתחת ל-${fmt(Math.round(lowPrice * 0.80))}
3. priceRange.high לא יכול לעלות מעל ${fmt(Math.round(highPrice * 1.20))}
4. pricePerSqm.value לא יכול להיות פחות מ-${Math.round(pricePerSqm * 0.85).toLocaleString("he-IL")} או יותר מ-${Math.round(pricePerSqm * 1.15).toLocaleString("he-IL")}
5. confidenceLevel = "${confidenceLevel}"

CRITICAL: אם החישוב שלך נותן mid שונה מ-${fmt(midPrice)} ביותר מ-15%, עצור ותקן.
===========================================`.trim();
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}
