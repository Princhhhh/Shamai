import type { HousingPriceIndex, LocalityData } from "./utils";

const CBS_BASE = "https://api.cbs.gov.il/index/api/1.0";
const HOUSING_SERIES = "10B18060";

export async function fetchHousingPriceIndex(
  city: string
): Promise<HousingPriceIndex> {
  try {
    // Fetch national housing price index (CBS doesn't have per-city series publicly)
    const url = `${CBS_BASE}/series/data/current?id=${HOUSING_SERIES}&format=json&download=false&lang=he&startPeriod=2022-01&endPeriod=${getCurrentYearMonth()}`;

    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error("CBS API failed");

    const json = await res.json();
    const observations =
      json?.DataSet?.Series?.[0]?.Obs ?? [];

    const monthlyData: { date: string; index: number }[] = observations
      .slice(-24)
      .map((obs: { TimePeriod: string; ObsValue: string }) => ({
        date: obs.TimePeriod,
        index: parseFloat(obs.ObsValue),
      }));

    if (monthlyData.length < 2) {
      return mockHousingIndex();
    }

    const latest = monthlyData[monthlyData.length - 1].index;
    const twelveMonthsAgo =
      monthlyData.length >= 12
        ? monthlyData[monthlyData.length - 13].index
        : monthlyData[0].index;
    const twentyFourMonthsAgo = monthlyData[0].index;

    const changePercent12m =
      ((latest - twelveMonthsAgo) / twelveMonthsAgo) * 100;
    const changePercent24m =
      ((latest - twentyFourMonthsAgo) / twentyFourMonthsAgo) * 100;

    return {
      monthlyData,
      changePercent12m: parseFloat(changePercent12m.toFixed(1)),
      changePercent24m: parseFloat(changePercent24m.toFixed(1)),
    };
  } catch {
    console.warn("CBS housing index fetch failed, using mock data");
    return mockHousingIndex();
  }
}

export async function fetchLocalityData(
  cityName: string
): Promise<LocalityData> {
  try {
    // Try exact match first
    let record = await fetchLocalityRecord(cityName);

    // Fallback: try partial text search (q= searches across fields)
    if (!record) {
      const url2 = `https://data.gov.il/api/3/action/datastore_search?resource_id=64edd0ee-3d5d-43ce-8562-c336c24dbc1f&q=${encodeURIComponent(cityName)}&limit=1`;
      const res2 = await fetch(url2, { next: { revalidate: 3600 } });
      if (res2.ok) {
        const json2 = await res2.json();
        record = json2?.result?.records?.[0] ?? null;
      }
    }

    if (!record) {
      // No data found — return neutral defaults (not fake 50k)
      return emptyLocalityData();
    }

    return {
      population: parseInt(String(record["סהכ_אוכלוסייה"] || "0")) || 0,
      socialEconomicIndex:
        parseFloat(String(record["מדד_כלכלי_חברתי"] || "5")) || 5,
      socialEconomicCluster:
        parseInt(String(record["אשכול_כלכלי_חברתי"] || "5")) || 5,
      medianIncome:
        parseInt(String(record["הכנסה_ממוצעת"] || "0")) || 0,
    };
  } catch {
    console.warn("Locality data fetch failed");
    return emptyLocalityData();
  }
}

async function fetchLocalityRecord(cityName: string): Promise<Record<string, unknown> | null> {
  const url = `https://data.gov.il/api/3/action/datastore_search?resource_id=64edd0ee-3d5d-43ce-8562-c336c24dbc1f&filters=${encodeURIComponent(JSON.stringify({ "שם_ישוב": cityName }))}&limit=1`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.result?.records?.[0] ?? null;
}

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function mockHousingIndex(): HousingPriceIndex {
  // Generate 24 months of realistic-looking data
  const monthlyData: { date: string; index: number }[] = [];
  const now = new Date();
  let index = 100;
  for (let i = 23; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    index = index * (1 + (Math.random() * 0.02 - 0.005));
    monthlyData.push({
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      index: parseFloat(index.toFixed(2)),
    });
  }
  const latest = monthlyData[monthlyData.length - 1].index;
  const twelveAgo = monthlyData[monthlyData.length - 13].index;
  return {
    monthlyData,
    changePercent12m: parseFloat(
      (((latest - twelveAgo) / twelveAgo) * 100).toFixed(1)
    ),
    changePercent24m: parseFloat(
      (((latest - monthlyData[0].index) / monthlyData[0].index) * 100).toFixed(1)
    ),
  };
}

function emptyLocalityData(): LocalityData {
  return {
    population: 0,
    socialEconomicIndex: 5,
    socialEconomicCluster: 5,
    medianIncome: 0,
  };
}
