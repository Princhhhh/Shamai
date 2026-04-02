import type { PlanningData, Plan } from "./utils";

const IPLAN_RESOURCE =
  "https://data.gov.il/api/3/action/datastore_search";

// data.gov.il planning dataset resource IDs
const PLANNING_RESOURCE_ID = "db566d2b-c7a1-4a4a-a1e2-fe5de5cb5a2e";

const URBAN_RENEWAL_KEYWORDS = [
  "תמ\"א 38",
  'תמ"א 38',
  "תמא 38",
  "פינוי בינוי",
  "פינוי-בינוי",
  "התחדשות עירונית",
];

const TRANSIT_KEYWORDS = [
  "רכבת קלה",
  "רכבת קלה מהירה",
  "BRT",
  "מסילה",
  "תחנת רכבת",
  "תחנת מטרו",
  "מטרו",
  "כביש מהיר",
  "תשתית תחבורה",
];

export async function fetchPlanningData(
  address: string,
  gush?: string,
  helka?: string
): Promise<PlanningData> {
  try {
    const url = new URL(IPLAN_RESOURCE);
    url.searchParams.set("resource_id", PLANNING_RESOURCE_ID);
    url.searchParams.set("limit", "20");

    if (gush && helka) {
      // Precise search by block+parcel
      url.searchParams.set("filters", JSON.stringify({ גוש: gush, חלקה: helka }));
    } else if (gush) {
      url.searchParams.set("filters", JSON.stringify({ גוש: gush }));
    } else {
      // Fallback: city + street text search
      const city = extractCity(address);
      const street = extractStreet(address);
      if (city) {
        url.searchParams.set("filters", JSON.stringify({ תיאור_ישוב: city }));
      }
      if (street) {
        url.searchParams.set("q", street);
      }
    }

    const res = await fetch(url.toString(), { next: { revalidate: 3600 } });
    if (!res.ok) return defaultPlanningData();

    const json = await res.json();
    if (!json.success || !json.result?.records) return defaultPlanningData();

    const records = json.result.records as Record<string, unknown>[];
    const activePlans: Plan[] = [];
    const nearbyTransit: string[] = [];
    let hasUrbanRenewal = false;
    let urbanRenewalType: string | undefined;
    let buildingRights: string | undefined;

    for (const record of records) {
      const planName = String(
        record["שם_תכנית"] || record["תיאור_תכנית"] || ""
      );
      const status = String(record["סטטוס"] || "");
      const type = String(record["סוג_תכנית"] || "");

      if (planName) {
        activePlans.push({ name: planName, status, type });
      }

      // Check for urban renewal
      for (const keyword of URBAN_RENEWAL_KEYWORDS) {
        if (planName.includes(keyword)) {
          hasUrbanRenewal = true;
          urbanRenewalType = keyword.includes("פינוי") ? "פינוי-בינוי" : 'תמ"א 38';
          break;
        }
      }

      // Check for transit/infrastructure plans
      for (const keyword of TRANSIT_KEYWORDS) {
        if (planName.includes(keyword) && !nearbyTransit.includes(planName)) {
          nearbyTransit.push(planName);
          break;
        }
      }

      // Extract building rights if mentioned
      const rights = String(record["זכויות_בנייה"] || "");
      if (rights && !buildingRights) {
        buildingRights = rights;
      }
    }

    return {
      hasUrbanRenewal,
      urbanRenewalType,
      buildingRights,
      activePlans: activePlans.slice(0, 10),
      nearbyTransit: nearbyTransit.slice(0, 5),
    };
  } catch {
    console.warn("Planning data fetch failed");
    return defaultPlanningData();
  }
}

function extractCity(address: string): string {
  // Try to extract city from common formats: "רחוב X, עיר" or just "עיר"
  const parts = address.split(",");
  if (parts.length > 1) {
    return parts[parts.length - 1].trim();
  }
  const words = address.trim().split(" ");
  return words[words.length - 1];
}

function extractStreet(address: string): string {
  const parts = address.split(",");
  return parts[0].trim();
}

function defaultPlanningData(): PlanningData {
  return {
    hasUrbanRenewal: false,
    activePlans: [],
    nearbyTransit: [],
  };
}
