import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ─── Shared Types ────────────────────────────────────────────────────────────

export interface Transaction {
  address: string;
  price: number;
  sqm: number;
  rooms: number;
  floor?: number;
  date: string;
  dealType?: string;
  pricePerSqm?: number;
  adjustmentNote?: string;
}

export interface PriceStats {
  median: number;
  p25: number;
  p75: number;
  pricePerSqm: number;
  count: number;
  dateRange: { from: Date; to: Date };
}

export interface HousingPriceIndex {
  monthlyData: { date: string; index: number }[];
  changePercent12m: number;
  changePercent24m: number;
}

export interface LocalityData {
  population: number;
  socialEconomicIndex: number;
  socialEconomicCluster: number;
  medianIncome: number;
}

export interface Plan {
  name: string;
  status: string;
  type: string;
}

export interface PlanningData {
  hasUrbanRenewal: boolean;
  urbanRenewalType?: string;
  buildingRights?: string;
  activePlans: Plan[];
  nearbyTransit?: string[];
}

export interface NearbyAmenities {
  schools: { name: string; distance: number; rating?: number }[];
  trainStations: { name: string; distance: number }[];
  busStops: number;
  shopping: { name: string; distance: number }[];
  hospitals: { name: string; distance: number }[];
  parks: { name: string; distance: number }[];
}

export interface PropertyFormData {
  // Step 1 — required
  address: string;
  city: string;
  street: string;
  houseNumber: string;
  propertyType: "דירה" | "בית פרטי" | "קוטג'" | "פנטהאוז" | "דירת גן" | "נחלה" | "משק חקלאי";
  purpose: "מוכר" | "קונה" | "משקיע";
  rooms: number;
  sqm: number;
  // Step 2 — optional
  floor?: number;
  totalFloors?: number;
  buildYear?: number;
  condition?: "חדש מקבלן" | "משופץ לאחרונה" | "מצב טוב" | "דורש שיפוץ";
  parking?: number; // 0 = אין, 1 = אחת, 2 = שתיים, 3 = שלוש+
  elevator?: boolean;
  storage?: boolean;
  balcony?: "אין" | "יש" | "מרפסת שמש";
  safeRoom?: boolean;
  shelter?: boolean;
  view?: "רגיל" | "גינה" | "עיר" | "ים/נהר";
  notes?: string;
  plotSize?: number;
  neighborhood?: string;
  gush?: string;
  helka?: string;
}

export interface PriceRangeItem {
  factor: string;
  impact: string;
  explanation: string;
}

export interface AnalysisResult {
  headline: string;
  summary: string;
  priceRange: {
    low: number;
    mid: number;
    high: number;
    explanation: string;
  };
  pricePerSqm: {
    value: number;
    vsAreaAverage: number;
    explanation: string;
  };
  priceTrend: {
    direction: "up" | "down" | "stable";
    percentage12m: number;
    explanation: string;
  };
  valuationMethod?: string;
  plusFactors: PriceRangeItem[];
  minusFactors: PriceRangeItem[];
  planningInsight: string;
  bettermentLevyNote?: string;
  neighborhoodProfile: string;
  neighborhoodBorders?: string;
  investmentPotential?: string;
  assumptionsList?: string[];
  confidenceLevel: "high" | "medium" | "low";
  confidenceReason: string;
  dataQuality: string;
  callToAction: string;
  keyWarnings: string[];
  disclaimer: string;
  comparables: Transaction[];
}

export interface ReportData {
  reportId: string;
  propertyData: PropertyFormData;
  analysis: AnalysisResult;
  transactions: Transaction[];
  priceStats: PriceStats;
  priceIndex: HousingPriceIndex;
  localityData: LocalityData;
  planningData: PlanningData;
  amenities: NearbyAmenities;
  createdAt: number;
}

// ─── Report Store ─────────────────────────────────────────────────────────────
// In-memory fallback for client-safe imports; server routes use storage.ts directly

export function storeReport(_id: string, _data: ReportData): void {
  // Server routes import from @/lib/storage directly — this is a no-op placeholder
}

export function getReport(_id: string): ReportData | undefined {
  // Server routes import from @/lib/storage directly
  return undefined;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function formatILS(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(2)} מיליון ₪`;
  }
  return `${amount.toLocaleString("he-IL")} ₪`;
}
