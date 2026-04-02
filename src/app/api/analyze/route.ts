import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 300;
import { z } from "zod";
import { nanoid } from "nanoid";
import {
  fetchRealEstateTransactions,
  calculatePriceStats,
} from "@/lib/datagovil";
import { fetchGovmapTransactions } from "@/lib/govmap";
import { fetchHousingPriceIndex, fetchLocalityData } from "@/lib/cbs";
import { fetchPlanningData } from "@/lib/iplan";
import { geocodeAddress, fetchNearbyAmenities } from "@/lib/googleplaces";
import { analyzeProperty } from "@/lib/analyzer";
import { computeDeterministicPrice } from "@/lib/pricingEngine";
import { storeReport } from "@/lib/storage";
import type { NearbyAmenities, LocalityData, PlanningData, HousingPriceIndex } from "@/lib/utils";

const PropertySchema = z.object({
  address: z.string().min(5).max(500),
  city: z.string().default(""),
  street: z.string().default(""),
  houseNumber: z.string().optional().default(""),
  propertyType: z.enum(["דירה", "בית פרטי", "קוטג'", "פנטהאוז", "דירת גן", "נחלה", "משק חקלאי"]),
  purpose: z.enum(["מוכר", "קונה", "משקיע"]),
  rooms: z.number().min(1).max(20),
  sqm: z.number().min(10).max(2000),
  floor: z.number().optional(),
  totalFloors: z.number().optional(),
  buildYear: z.number().optional(),
  condition: z
    .enum(["חדש מקבלן", "משופץ לאחרונה", "מצב טוב", "דורש שיפוץ"])
    .optional(),
  parking: z.number().min(0).max(3).optional(),
  elevator: z.boolean().optional(),
  storage: z.boolean().optional(),
  balcony: z.enum(["אין", "יש", "מרפסת שמש"]).optional(),
  safeRoom: z.boolean().optional(),
  shelter: z.boolean().optional(),
  view: z.enum(["רגיל", "גינה", "עיר", "ים/נהר"]).optional(),
  notes: z.string().max(2000).optional(),
  plotSize: z.number().min(0.1).max(1000).optional(),
  neighborhood: z.string().optional(),
  gush: z.string().optional(),
  helka: z.string().optional(),
});

const emptyAmenities = (): NearbyAmenities => ({
  schools: [],
  trainStations: [],
  busStops: 0,
  shopping: [],
  hospitals: [],
  parks: [],
});

const emptyLocality = (): LocalityData => ({
  population: 0,
  socialEconomicIndex: 5,
  socialEconomicCluster: 5,
  medianIncome: 0,
});

const emptyPlanning = (): PlanningData => ({
  hasUrbanRenewal: false,
  activePlans: [],
  nearbyTransit: [],
});

const emptyIndex = (): HousingPriceIndex => ({
  monthlyData: [],
  changePercent12m: 0,
  changePercent24m: 0,
});

// Wraps a promise with a hard timeout — resolves with fallback if exceeded
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const propertyData = PropertySchema.parse(body);

    const dataSources: string[] = [];
    const missingData: string[] = [];

    // Geocode first (needed for amenities + neighborhood) — 6s hard timeout
    let coords: { lat: number; lng: number; neighborhood?: string; district?: string } | null = null;
    try {
      coords = await withTimeout(geocodeAddress(propertyData.address), 6000, null);
    } catch {
      console.warn("Geocoding failed");
    }

    // Neighborhood from geocoding or from form if user provided it
    const neighborhood = coords?.neighborhood ?? coords?.district ?? propertyData.neighborhood;

    // Fetch all data in parallel (best-effort) — each has a hard timeout
    const [transactions, priceIndex, localityData, planningData, amenities] =
      await Promise.all([
        // Transactions: try Govmap (real NADLAN data) first, fall back to CKAN
        withTimeout(
          (async () => {
            // Govmap — real transactions by radius around geocoded address
            const govmapTx: import("@/lib/utils").Transaction[] = await fetchGovmapTransactions({
              address: propertyData.address,
              city: propertyData.city,
              minRooms: Math.floor(propertyData.rooms) - 1,
              maxRooms: Math.ceil(propertyData.rooms) + 1,
            }).catch(() => []);

            if (govmapTx.length >= 3) {
              dataSources.push("govmap.gov.il — עסקאות נדל\"ן NADLAN");
              console.log(`Using ${govmapTx.length} Govmap transactions`);
              return govmapTx;
            }

            // Fallback to CKAN / data.gov.il
            console.warn("Govmap returned < 3 results, falling back to CKAN");
            const ckanTx = await fetchRealEstateTransactions({
              city: propertyData.city,
              street: propertyData.street,
              gush: propertyData.gush,
              minRooms: Math.floor(propertyData.rooms) - 1,
              maxRooms: Math.ceil(propertyData.rooms) + 1,
            }).catch(() => []);
            if (ckanTx.length > 0) dataSources.push("data.gov.il — עסקאות נדל\"ן");
            else missingData.push("עסקאות");
            return ckanTx;
          })(),
          20000, [] as import("@/lib/utils").Transaction[]
        ),

        withTimeout(
          fetchHousingPriceIndex(propertyData.city).then((idx) => {
            if (idx.monthlyData.length > 0) dataSources.push("הלמ\"ס — מדד מחירי דיור");
            return idx;
          }).catch(() => emptyIndex()),
          6000, emptyIndex()
        ),

        withTimeout(
          fetchLocalityData(propertyData.city).then((loc) => {
            if (loc.population > 0) dataSources.push("הלמ\"ס — נתוני יישוב");
            return loc;
          }).catch(() => emptyLocality()),
          6000, emptyLocality()
        ),

        withTimeout(
          fetchPlanningData(propertyData.address, propertyData.gush, propertyData.helka).then((plan) => {
            if (plan.activePlans.length > 0 || plan.hasUrbanRenewal)
              dataSources.push("מנהל התכנון — תכניות בנייה");
            return plan;
          }).catch(() => emptyPlanning()),
          6000, emptyPlanning()
        ),

        coords
          ? withTimeout(
              fetchNearbyAmenities(coords.lat, coords.lng).then((am) => {
                if (am.schools.length > 0) dataSources.push("Google Places — שירותים");
                return am;
              }).catch(() => emptyAmenities()),
              6000, emptyAmenities()
            )
          : Promise.resolve(emptyAmenities()),
      ]);

    const priceStats = calculatePriceStats(transactions);

    // Compute deterministic price anchor BEFORE calling Claude.
    // Strategy: real transactions first → neighborhood reference → city reference.
    // Neighborhood reference is far more accurate than city-level for places like
    // Jerusalem (עמק רפאים = 60k₪/sqm vs city median 35k₪/sqm).
    const effectiveNeighborhood = neighborhood ?? propertyData.neighborhood;
    const deterministicEstimate = computeDeterministicPrice(
      transactions,
      propertyData.sqm,
      propertyData.rooms,
      propertyData.city,
      effectiveNeighborhood   // neighborhood-level reference when available
    );
    if (deterministicEstimate) {
      console.log(
        `Deterministic estimate: ${deterministicEstimate.midPrice.toLocaleString()} NIS ` +
        `(confidence: ${deterministicEstimate.confidence}, ` +
        `comps with sqm: ${deterministicEstimate.compsWithSqm}/${deterministicEstimate.totalComps})`
      );
    } else {
      console.warn("No deterministic estimate available — Claude will use low confidence mode");
    }

    // Run Claude analysis
    const analysis = await analyzeProperty({
      propertyData,
      transactions,
      priceStats,
      priceIndex,
      localityData,
      planningData,
      amenities,
      neighborhood,
      deterministicEstimate: deterministicEstimate ?? undefined,
    });

    // Use Claude-generated comparables as the transactions for display
    const displayTransactions = analysis.comparables.length > 0
      ? analysis.comparables
      : transactions;

    const displayStats = analysis.comparables.length > 0
      ? calculatePriceStats(analysis.comparables)
      : priceStats;

    // Store report (must await — Vercel terminates function after response is sent)
    const reportId = nanoid(10);
    await storeReport(reportId, {
      reportId,
      propertyData,
      analysis,
      transactions: displayTransactions,
      priceStats: displayStats,
      priceIndex,
      localityData,
      planningData,
      amenities,
      createdAt: Date.now(),
    });

    return NextResponse.json({
      reportId,
      teaser: {
        headline: analysis.headline,
        priceRange: analysis.priceRange,
        transactionCount: displayTransactions.length,
        trend: analysis.priceTrend,
        comparables: displayTransactions.slice(0, 6),
        priceIndexData: priceIndex.monthlyData,
        plusFactors: analysis.plusFactors,
        minusFactors: analysis.minusFactors,
        planningInsight: analysis.planningInsight,
      },
      dataPoints: {
        transactions: displayTransactions.length,
        sources: dataSources,
        missing: missingData,
      },
    });
  } catch (err) {
    console.error("Analyze error:", err);
    const message =
      err instanceof z.ZodError
        ? "נתוני הנכס שגויים. אנא בדוק את הפרטים ונסה שוב."
        : "אירעה שגיאה בניתוח. אנא נסה שוב בעוד מספר דקות.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
