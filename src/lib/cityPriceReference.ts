/**
 * cityPriceReference.ts — City-level ₪/sqm reference table (2025)
 *
 * This is the fallback price anchor when real transaction APIs are unavailable.
 * Values reflect early 2025 market conditions and are updated manually.
 *
 * Why this is critical:
 * - nadlan.gov.il blocks server-side requests (CloudFront WAF)
 * - Without this, Claude uses training data from 2021-2022, which is 30-40% below current prices
 * - Even a rough city-level anchor prevents catastrophic errors like 3.5M vs 5.5M
 *
 * Sources: CBS housing surveys, Ministry of Finance publications, Madlan/Yad2 market reports 2024-2025
 */

export interface CityPriceData {
  /** City name in Hebrew (as used in addresses) */
  city: string;
  /** Median ₪/sqm for apartments (2025) */
  medianPricePerSqm: number;
  /** P25 ₪/sqm (affordable end) */
  p25PricePerSqm: number;
  /** P75 ₪/sqm (premium end) */
  p75PricePerSqm: number;
  /** Human-readable market description */
  marketNote: string;
}

/**
 * Lookup aliases — maps common name variants to canonical entries
 */
const ALIASES: Record<string, string> = {
  "תל אביב": "תל אביב יפו",
  "ת\"א": "תל אביב יפו",
  "ת.א.": "תל אביב יפו",
  "יפו": "תל אביב יפו",
  "בת ים": "בת-ים",
  "רמת גן": "רמת-גן",
  "רמת-גן": "רמת-גן",
  "גבעתיים": "גבעתיים",
  "כפר סבא": "כפר-סבא",
  "פתח תקווה": "פתח תקווה",
  "פ.ת.": "פתח תקווה",
  "ראשון לציון": "ראשון לציון",
  "ראשל\"צ": "ראשון לציון",
  "הוד השרון": "הוד השרון",
  "רחובות": "רחובות",
  "אשדוד": "אשדוד",
  "אשקלון": "אשקלון",
  "באר שבע": "באר שבע",
  "ב\"ש": "באר שבע",
  "חיפה": "חיפה",
  "ירושלים": "ירושלים",
  "מודיעין": "מודיעין-מכבים-רעות",
  "הרצליה": "הרצליה",
  "רעננה": "רעננה",
  "נתניה": "נתניה",
  "בני ברק": "בני ברק",
  "בנימינה": "בנימינה-גבעת עדה",
  "זכרון יעקב": "זכרון יעקב",
};

/**
 * Main price reference table.
 * Values are ₪/sqm for typical apartments in each city (2025).
 * These are CONSERVATIVE estimates — better to under-estimate than over-estimate.
 */
export const CITY_PRICE_REFERENCE: CityPriceData[] = [
  // === Greater Tel Aviv ===
  {
    city: "תל אביב יפו",
    medianPricePerSqm: 55_000,
    p25PricePerSqm: 42_000,
    p75PricePerSqm: 70_000,
    marketNote: "שוק יקר מאוד — טווח רחב מאוד בין שכונות (יפו ≈ 40k, רמת אביב ≈ 70k+)",
  },
  {
    city: "גבעתיים",
    medianPricePerSqm: 48_000,
    p25PricePerSqm: 40_000,
    p75PricePerSqm: 58_000,
    marketNote: "שוק יוקרה גבוה, ביקוש גבוה מאוד",
  },
  {
    city: "רמת-גן",
    medianPricePerSqm: 38_000,
    p25PricePerSqm: 30_000,
    p75PricePerSqm: 48_000,
    marketNote: "שוק גבוה — מגוון שכונות, מרכז העיר יקר יותר",
  },
  {
    city: "בני ברק",
    medianPricePerSqm: 25_000,
    p25PricePerSqm: 20_000,
    p75PricePerSqm: 32_000,
    marketNote: "שוק מגוון, ביקוש גבוה, דירות קטנות-בינוניות",
  },
  {
    city: "בת-ים",
    medianPricePerSqm: 26_000,
    p25PricePerSqm: 20_000,
    p75PricePerSqm: 34_000,
    marketNote: "עיר חוף עם שוק מגוון, פרויקטים חדשים מעלים מחירים",
  },
  {
    city: "חולון",
    medianPricePerSqm: 24_000,
    p25PricePerSqm: 18_000,
    p75PricePerSqm: 30_000,
    marketNote: "שוק בינוני-גבוה",
  },
  {
    city: "פתח תקווה",
    medianPricePerSqm: 22_000,
    p25PricePerSqm: 16_000,
    p75PricePerSqm: 28_000,
    marketNote: "עיר גדולה עם מגוון רב, מרכז יקר מהפריפריה",
  },
  {
    city: "אור יהודה",
    medianPricePerSqm: 19_000,
    p25PricePerSqm: 15_000,
    p75PricePerSqm: 24_000,
    marketNote: "שוק בינוני",
  },

  // === ירושלים ===
  {
    city: "ירושלים",
    medianPricePerSqm: 35_000,
    p25PricePerSqm: 22_000,
    p75PricePerSqm: 52_000,
    marketNote: "טווח עצום — רחביה/טלביה ≈ 55k, שכונות מזרח/דרום ≈ 18k",
  },

  // === מרכז צפוני (שרון) ===
  {
    city: "הרצליה",
    medianPricePerSqm: 40_000,
    p25PricePerSqm: 30_000,
    p75PricePerSqm: 55_000,
    marketNote: "שוק יוקרה, הרצליה פיתוח יקרה מאוד",
  },
  {
    city: "רעננה",
    medianPricePerSqm: 32_000,
    p25PricePerSqm: 25_000,
    p75PricePerSqm: 40_000,
    marketNote: "שוק יוקרה, ביקוש גבוה מקהילת עולים",
  },
  {
    city: "כפר-סבא",
    medianPricePerSqm: 26_000,
    p25PricePerSqm: 20_000,
    p75PricePerSqm: 33_000,
    marketNote: "שוק בינוני-גבוה",
  },
  {
    city: "הוד השרון",
    medianPricePerSqm: 25_000,
    p25PricePerSqm: 19_000,
    p75PricePerSqm: 32_000,
    marketNote: "שוק בינוני-גבוה",
  },
  {
    city: "נתניה",
    medianPricePerSqm: 23_000,
    p25PricePerSqm: 17_000,
    p75PricePerSqm: 30_000,
    marketNote: "עיר גדולה, מרכז ים יקר יותר מהפנים",
  },
  {
    city: "אשדוד",
    medianPricePerSqm: 17_000,
    p25PricePerSqm: 13_000,
    p75PricePerSqm: 22_000,
    marketNote: "שוק בינוני",
  },
  {
    city: "חדרה",
    medianPricePerSqm: 16_000,
    p25PricePerSqm: 12_000,
    p75PricePerSqm: 21_000,
    marketNote: "שוק בינוני",
  },

  // === מרכז דרומי ===
  {
    city: "ראשון לציון",
    medianPricePerSqm: 24_000,
    p25PricePerSqm: 18_000,
    p75PricePerSqm: 30_000,
    marketNote: "עיר גדולה עם מגוון רב",
  },
  {
    city: "רחובות",
    medianPricePerSqm: 22_000,
    p25PricePerSqm: 17_000,
    p75PricePerSqm: 28_000,
    marketNote: "שוק בינוני, ביקוש טכנולוגי ואקדמי",
  },
  {
    city: "נס ציונה",
    medianPricePerSqm: 22_000,
    p25PricePerSqm: 17_000,
    p75PricePerSqm: 28_000,
    marketNote: "שוק בינוני-גבוה",
  },
  {
    city: "מודיעין-מכבים-רעות",
    medianPricePerSqm: 27_000,
    p25PricePerSqm: 21_000,
    p75PricePerSqm: 34_000,
    marketNote: "עיר צעירה, ביקוש גבוה, בנייה חדשה",
  },
  {
    city: "לוד",
    medianPricePerSqm: 14_000,
    p25PricePerSqm: 10_000,
    p75PricePerSqm: 18_000,
    marketNote: "שוק נמוך-בינוני",
  },
  {
    city: "רמלה",
    medianPricePerSqm: 13_000,
    p25PricePerSqm: 9_000,
    p75PricePerSqm: 17_000,
    marketNote: "שוק נמוך-בינוני",
  },
  {
    city: "אשקלון",
    medianPricePerSqm: 14_000,
    p25PricePerSqm: 10_000,
    p75PricePerSqm: 19_000,
    marketNote: "שוק בינוני",
  },

  // === חיפה והצפון ===
  {
    city: "חיפה",
    medianPricePerSqm: 16_000,
    p25PricePerSqm: 11_000,
    p75PricePerSqm: 22_000,
    marketNote: "עיר עם מגוון רב — כרמל יקר, שכונות נמוכות זולות יותר",
  },
  {
    city: "קריית ים",
    medianPricePerSqm: 10_000,
    p25PricePerSqm: 7_500,
    p75PricePerSqm: 13_000,
    marketNote: "שוק נמוך",
  },
  {
    city: "קריית אתא",
    medianPricePerSqm: 10_500,
    p25PricePerSqm: 8_000,
    p75PricePerSqm: 13_500,
    marketNote: "שוק נמוך",
  },
  {
    city: "קריית מוצקין",
    medianPricePerSqm: 11_000,
    p25PricePerSqm: 8_500,
    p75PricePerSqm: 14_000,
    marketNote: "שוק נמוך-בינוני",
  },
  {
    city: "נהריה",
    medianPricePerSqm: 13_000,
    p25PricePerSqm: 10_000,
    p75PricePerSqm: 17_000,
    marketNote: "שוק בינוני",
  },
  {
    city: "עכו",
    medianPricePerSqm: 11_000,
    p25PricePerSqm: 8_000,
    p75PricePerSqm: 14_000,
    marketNote: "שוק נמוך-בינוני",
  },
  {
    city: "נצרת עילית",
    medianPricePerSqm: 10_500,
    p25PricePerSqm: 8_000,
    p75PricePerSqm: 13_500,
    marketNote: "שוק נמוך",
  },
  {
    city: "כרמיאל",
    medianPricePerSqm: 10_000,
    p25PricePerSqm: 7_500,
    p75PricePerSqm: 13_000,
    marketNote: "שוק נמוך-בינוני",
  },
  {
    city: "טבריה",
    medianPricePerSqm: 9_500,
    p25PricePerSqm: 7_000,
    p75PricePerSqm: 12_500,
    marketNote: "שוק נמוך",
  },
  {
    city: "צפת",
    medianPricePerSqm: 9_000,
    p25PricePerSqm: 6_500,
    p75PricePerSqm: 12_000,
    marketNote: "שוק נמוך",
  },
  {
    city: "זכרון יעקב",
    medianPricePerSqm: 18_000,
    p25PricePerSqm: 13_000,
    p75PricePerSqm: 24_000,
    marketNote: "שוק בינוני, ביקוש גבוה יחסית לאזור",
  },

  // === נגב ===
  {
    city: "באר שבע",
    medianPricePerSqm: 13_500,
    p25PricePerSqm: 9_000,
    p75PricePerSqm: 18_000,
    marketNote: "עיר גדולה עם מגוון רב, שכונות חדשות יקרות יותר",
  },
  {
    city: "דימונה",
    medianPricePerSqm: 6_500,
    p25PricePerSqm: 4_500,
    p75PricePerSqm: 8_500,
    marketNote: "שוק נמוך",
  },
  {
    city: "אילת",
    medianPricePerSqm: 14_000,
    p25PricePerSqm: 10_000,
    p75PricePerSqm: 19_000,
    marketNote: "שוק בינוני, עצמאי מהמרכז",
  },
];

// ============================================================
// NEIGHBORHOOD-LEVEL REFERENCE (overrides city-level when matched)
// Key insight: neighborhood matters more than city in many cases.
// Jerusalem עמק רפאים ≠ Jerusalem גבעה הצרפתית (2x price difference).
// ============================================================

export interface NeighborhoodPriceData extends CityPriceData {
  city: string;
  neighborhood: string;
}

export const NEIGHBORHOOD_PRICE_REFERENCE: NeighborhoodPriceData[] = [

  // === ירושלים — שכונות פרמיום ===
  {
    city: "ירושלים", neighborhood: "עמק רפאים",
    medianPricePerSqm: 60_000, p25PricePerSqm: 48_000, p75PricePerSqm: 75_000,
    marketNote: "שכונה גרמנית / יוונית — מהיוקרתיות בירושלים",
  },
  {
    city: "ירושלים", neighborhood: "מושבה גרמנית",
    medianPricePerSqm: 62_000, p25PricePerSqm: 50_000, p75PricePerSqm: 78_000,
    marketNote: "פריים ירושלמי — ביקוש גבוה מאוד, בנייה ישנה ומשוחזרת",
  },
  {
    city: "ירושלים", neighborhood: "קטמון",
    medianPricePerSqm: 50_000, p25PricePerSqm: 40_000, p75PricePerSqm: 62_000,
    marketNote: "שכונה יוקרתית, שקטה, ביקוש גבוה",
  },
  {
    city: "ירושלים", neighborhood: "בקעה",
    medianPricePerSqm: 55_000, p25PricePerSqm: 44_000, p75PricePerSqm: 68_000,
    marketNote: "שכונה מבוקשת, סמוכה לעמק רפאים",
  },
  {
    city: "ירושלים", neighborhood: "רחביה",
    medianPricePerSqm: 65_000, p25PricePerSqm: 52_000, p75PricePerSqm: 85_000,
    marketNote: "מהיוקרתיות בירושלים — בניינים ירושלמיים קלאסיים",
  },
  {
    city: "ירושלים", neighborhood: "טלביה",
    medianPricePerSqm: 62_000, p25PricePerSqm: 50_000, p75PricePerSqm: 78_000,
    marketNote: "שכונת שגרירויות, פרמיום גבוה מאוד",
  },
  {
    city: "ירושלים", neighborhood: "נחלאות",
    medianPricePerSqm: 48_000, p25PricePerSqm: 38_000, p75PricePerSqm: 60_000,
    marketNote: "שכונת מחמד — ביקוש גבוה, דירות קטנות",
  },
  {
    city: "ירושלים", neighborhood: "מושבה היוונית",
    medianPricePerSqm: 58_000, p25PricePerSqm: 46_000, p75PricePerSqm: 72_000,
    marketNote: "פרמיום, סמוכה לעמק רפאים",
  },
  {
    city: "ירושלים", neighborhood: "רמות",
    medianPricePerSqm: 22_000, p25PricePerSqm: 17_000, p75PricePerSqm: 28_000,
    marketNote: "שכונה גדולה, ציבור חרדי-דתי, מחירים נמוכים יחסית",
  },
  {
    city: "ירושלים", neighborhood: "פסגת זאב",
    medianPricePerSqm: 18_000, p25PricePerSqm: 14_000, p75PricePerSqm: 23_000,
    marketNote: "שכונה גדולה, מחירים נמוכים יחסית לירושלים",
  },
  {
    city: "ירושלים", neighborhood: "גבעה הצרפתית",
    medianPricePerSqm: 20_000, p25PricePerSqm: 16_000, p75PricePerSqm: 26_000,
    marketNote: "שכונה בינונית",
  },
  {
    city: "ירושלים", neighborhood: "גילה",
    medianPricePerSqm: 19_000, p25PricePerSqm: 15_000, p75PricePerSqm: 25_000,
    marketNote: "שכונה דרומית, מחירים בינוניים",
  },
  {
    city: "ירושלים", neighborhood: "הר נוף",
    medianPricePerSqm: 20_000, p25PricePerSqm: 15_000, p75PricePerSqm: 25_000,
    marketNote: "שכונה חרדית",
  },

  // === תל אביב — שכונות פרמיום ===
  {
    city: "תל אביב יפו", neighborhood: "רמת אביב",
    medianPricePerSqm: 72_000, p25PricePerSqm: 58_000, p75PricePerSqm: 90_000,
    marketNote: "יוקרה מוחלטת — קרבה לאוניברסיטה, שקט",
  },
  {
    city: "תל אביב יפו", neighborhood: "רמת אביב ג",
    medianPricePerSqm: 68_000, p25PricePerSqm: 55_000, p75PricePerSqm: 85_000,
    marketNote: "פרמיום גבוה",
  },
  {
    city: "תל אביב יפו", neighborhood: "נווה צדק",
    medianPricePerSqm: 68_000, p25PricePerSqm: 55_000, p75PricePerSqm: 85_000,
    marketNote: "שכונה היסטורית יוקרתית",
  },
  {
    city: "תל אביב יפו", neighborhood: "לב תל אביב",
    medianPricePerSqm: 60_000, p25PricePerSqm: 48_000, p75PricePerSqm: 78_000,
    marketNote: "מרכז הלב — דיזנגוף, בן גוריון",
  },
  {
    city: "תל אביב יפו", neighborhood: "פלורנטין",
    medianPricePerSqm: 52_000, p25PricePerSqm: 42_000, p75PricePerSqm: 65_000,
    marketNote: "שכונה צעירה ומתפתחת — עליית מחירים מהירה",
  },
  {
    city: "תל אביב יפו", neighborhood: "יפו",
    medianPricePerSqm: 38_000, p25PricePerSqm: 28_000, p75PricePerSqm: 50_000,
    marketNote: "שוק מגוון — יוקרה בחוף, סביר בפנים",
  },
  {
    city: "תל אביב יפו", neighborhood: "הצפון הישן",
    medianPricePerSqm: 58_000, p25PricePerSqm: 46_000, p75PricePerSqm: 74_000,
    marketNote: "שכונה יוקרתית קלאסית",
  },

  // === הרצליה ===
  {
    city: "הרצליה", neighborhood: "הרצליה פיתוח",
    medianPricePerSqm: 55_000, p25PricePerSqm: 42_000, p75PricePerSqm: 72_000,
    marketNote: "פנטהאוזים ויוקרה — בין היקרים בישראל",
  },

  // === חיפה ===
  {
    city: "חיפה", neighborhood: "כרמל",
    medianPricePerSqm: 22_000, p25PricePerSqm: 17_000, p75PricePerSqm: 30_000,
    marketNote: "אזור יוקרה יחסי בחיפה",
  },
  {
    city: "חיפה", neighborhood: "הדר",
    medianPricePerSqm: 12_000, p25PricePerSqm: 8_000, p75PricePerSqm: 16_000,
    marketNote: "שכונה ותיקה, מחירים נמוכים",
  },
];

/** Neighborhood name aliases */
const NEIGHBORHOOD_ALIASES: Record<string, string> = {
  "עמק רפאים": "עמק רפאים",
  "גרמנית": "מושבה גרמנית",
  "המושבה הגרמנית": "מושבה גרמנית",
  "יוונית": "מושבה היוונית",
  "המושבה היוונית": "מושבה היוונית",
  "קטמון ישן": "קטמון",
  "קטמון הישן": "קטמון",
  "קטמון ו": "קטמון",
  "פסגת זאב": "פסגת זאב",
  "גבעה צרפתית": "גבעה הצרפתית",
  "נווה צדק": "נווה צדק",
  "רמת אביב ג'": "רמת אביב ג",
};

/**
 * Look up neighborhood price data.
 * Returns null if neighborhood not found.
 */
export function getNeighborhoodPriceReference(
  cityName: string,
  neighborhoodName: string
): NeighborhoodPriceData | null {
  if (!cityName || !neighborhoodName) return null;

  const normCity = cityName.trim();
  const normNeighborhood = (NEIGHBORHOOD_ALIASES[neighborhoodName.trim()] ?? neighborhoodName.trim());

  // Match by city + neighborhood
  const match = NEIGHBORHOOD_PRICE_REFERENCE.find((n) => {
    const cityMatch =
      n.city === normCity ||
      n.city.includes(normCity) ||
      normCity.includes(n.city) ||
      // Handle "תל אביב" → "תל אביב יפו"
      n.city.split(" ").slice(0, 2).join(" ") === normCity.split(" ").slice(0, 2).join(" ");

    const neighborhoodMatch =
      n.neighborhood === normNeighborhood ||
      n.neighborhood.includes(normNeighborhood) ||
      normNeighborhood.includes(n.neighborhood);

    return cityMatch && neighborhoodMatch;
  });

  return match ?? null;
}

/** Default for unknown cities (conservative estimate for small Israeli cities) */
const DEFAULT_REFERENCE: CityPriceData = {
  city: "ישוב לא מוכר",
  medianPricePerSqm: 16_000,
  p25PricePerSqm: 10_000,
  p75PricePerSqm: 22_000,
  marketNote: "אין נתוני ייחוס ספציפיים לישוב זה",
};

/**
 * Look up the ₪/sqm reference for a city.
 * Handles aliases, partial matches, and normalization.
 */
export function getCityPriceReference(cityName: string): CityPriceData {
  if (!cityName) return DEFAULT_REFERENCE;

  // Normalize input
  const normalized = cityName.trim().replace(/\s+/g, " ");

  // Check alias map
  const aliasTarget = ALIASES[normalized];
  const lookupName = aliasTarget ?? normalized;

  // Exact match
  const exact = CITY_PRICE_REFERENCE.find((c) => c.city === lookupName);
  if (exact) return exact;

  // Partial match (input contains city name or vice versa)
  const partial = CITY_PRICE_REFERENCE.find(
    (c) =>
      c.city.includes(lookupName) ||
      lookupName.includes(c.city) ||
      // Handle "תל אביב" matching "תל אביב יפו"
      c.city.split(" ").slice(0, 2).join(" ") === lookupName.split(" ").slice(0, 2).join(" ")
  );
  if (partial) return partial;

  // No match — return default
  console.log(`No city price reference for: ${cityName}, using default`);
  return { ...DEFAULT_REFERENCE, city: cityName };
}

/**
 * Build a deterministic price estimate.
 * Prefers neighborhood-level data when available, falls back to city-level.
 */
export function buildReferenceBasedEstimate(
  cityName: string,
  propertySqm: number,
  neighborhoodName?: string
): {
  pricePerSqm: number;
  midPrice: number;
  lowPrice: number;
  highPrice: number;
  source: "neighborhood-reference" | "city-reference";
  cityData: CityPriceData;
  neighborhoodUsed?: string;
} | null {
  if (!cityName || propertySqm <= 0) return null;

  // Try neighborhood first — much more accurate
  if (neighborhoodName) {
    const neighborhoodRef = getNeighborhoodPriceReference(cityName, neighborhoodName);
    if (neighborhoodRef) {
      console.log(`Using neighborhood reference: ${neighborhoodRef.neighborhood} (${neighborhoodRef.medianPricePerSqm.toLocaleString()} ₪/sqm)`);
      return {
        pricePerSqm: neighborhoodRef.medianPricePerSqm,
        midPrice: Math.round(neighborhoodRef.medianPricePerSqm * propertySqm),
        lowPrice: Math.round(neighborhoodRef.p25PricePerSqm * propertySqm),
        highPrice: Math.round(neighborhoodRef.p75PricePerSqm * propertySqm),
        source: "neighborhood-reference",
        cityData: neighborhoodRef,
        neighborhoodUsed: neighborhoodRef.neighborhood,
      };
    }
  }

  // Fall back to city-level
  const ref = getCityPriceReference(cityName);
  if (!ref) return null;

  return {
    pricePerSqm: ref.medianPricePerSqm,
    midPrice: Math.round(ref.medianPricePerSqm * propertySqm),
    lowPrice: Math.round(ref.p25PricePerSqm * propertySqm),
    highPrice: Math.round(ref.p75PricePerSqm * propertySqm),
    source: "city-reference",
    cityData: ref,
  };
}
