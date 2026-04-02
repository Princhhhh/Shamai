import * as fs from "fs";
import * as path from "path";
import type { ReportData } from "./utils";

// Storage directory — use /tmp for serverless compatibility, or configure via env
const STORAGE_DIR = process.env.MADLAND_STORAGE_DIR || path.join(process.cwd(), ".madland-reports");
const INDEX_FILE = path.join(STORAGE_DIR, "reports-index.json");
const TTL_DAYS = 30;
const TTL_MS = TTL_DAYS * 24 * 60 * 60 * 1000;

function ensureDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export interface ReportIndexEntry {
  reportId: string;
  city: string;
  propertyType: string;
  rooms: number;
  priceMid: number;
  hasLead: boolean;
  createdAt: number;
}

function readIndex(): ReportIndexEntry[] {
  try {
    if (!fs.existsSync(INDEX_FILE)) return [];
    const raw = fs.readFileSync(INDEX_FILE, "utf-8");
    return JSON.parse(raw) as ReportIndexEntry[];
  } catch {
    return [];
  }
}

function writeIndex(entries: ReportIndexEntry[]) {
  ensureDir();
  // Prune entries older than TTL
  const cutoff = Date.now() - TTL_MS;
  const fresh = entries.filter((e) => e.createdAt > cutoff);
  fs.writeFileSync(INDEX_FILE, JSON.stringify(fresh, null, 2), "utf-8");
}

export function storeReport(id: string, data: ReportData) {
  try {
    ensureDir();
    const reportFile = path.join(STORAGE_DIR, `${id}.json`);
    fs.writeFileSync(reportFile, JSON.stringify(data, null, 2), "utf-8");

    const index = readIndex();
    const entry: ReportIndexEntry = {
      reportId: id,
      city: data.propertyData.city,
      propertyType: data.propertyData.propertyType,
      rooms: data.propertyData.rooms,
      priceMid: data.analysis.priceRange.mid,
      hasLead: false,
      createdAt: data.createdAt,
    };
    // Remove any existing entry for this id, then prepend
    const filtered = index.filter((e) => e.reportId !== id);
    writeIndex([entry, ...filtered]);
  } catch (e) {
    console.warn("Failed to persist report:", e);
  }
}

export function getReport(id: string): ReportData | undefined {
  try {
    const reportFile = path.join(STORAGE_DIR, `${id}.json`);
    if (!fs.existsSync(reportFile)) return undefined;
    const raw = fs.readFileSync(reportFile, "utf-8");
    const data = JSON.parse(raw) as ReportData;
    // Check TTL
    if (Date.now() - data.createdAt > TTL_MS) return undefined;
    return data;
  } catch {
    return undefined;
  }
}

export function markLeadCaptured(id: string) {
  try {
    const index = readIndex();
    const updated = index.map((e) =>
      e.reportId === id ? { ...e, hasLead: true } : e
    );
    writeIndex(updated);
  } catch (e) {
    console.warn("Failed to mark lead:", e);
  }
}

export function getAllReports(): ReportIndexEntry[] {
  return readIndex();
}
