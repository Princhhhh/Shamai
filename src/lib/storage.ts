/**
 * storage.ts — Report persistence layer
 *
 * Dual-mode storage:
 * - LOCAL (dev): filesystem at .madland-reports/ or MADLAND_STORAGE_DIR
 * - PRODUCTION (Vercel): Vercel KV (Redis via Upstash) when KV_REST_API_URL is set
 *
 * This way local dev works with zero config, and production uses proper persistent storage.
 */

import type { ReportData } from "./utils";

export interface ReportIndexEntry {
  reportId: string;
  city: string;
  propertyType: string;
  rooms: number;
  priceMid: number;
  hasLead: boolean;
  createdAt: number;
}

const TTL_DAYS = 30;
const TTL_SECONDS = TTL_DAYS * 24 * 60 * 60;
const TTL_MS = TTL_SECONDS * 1000;

// ─────────────────────────────────────────────────────────
// Detect which backend to use
// ─────────────────────────────────────────────────────────
const USE_KV = !!(
  process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
);

// ─────────────────────────────────────────────────────────
// VERCEL KV (production)
// ─────────────────────────────────────────────────────────
async function kvGet<T>(key: string): Promise<T | null> {
  const { kv } = await import("@vercel/kv");
  return kv.get<T>(key);
}

async function kvSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const { kv } = await import("@vercel/kv");
  await kv.set(key, value, { ex: ttlSeconds });
}

// ─────────────────────────────────────────────────────────
// LOCAL FILESYSTEM (development)
// ─────────────────────────────────────────────────────────
import * as fs from "fs";
import * as path from "path";

const STORAGE_DIR =
  process.env.MADLAND_STORAGE_DIR ||
  path.join(process.cwd(), ".madland-reports");
const INDEX_FILE = path.join(STORAGE_DIR, "reports-index.json");

function ensureDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

function fsReadIndex(): ReportIndexEntry[] {
  try {
    if (!fs.existsSync(INDEX_FILE)) return [];
    return JSON.parse(fs.readFileSync(INDEX_FILE, "utf-8")) as ReportIndexEntry[];
  } catch {
    return [];
  }
}

function fsWriteIndex(entries: ReportIndexEntry[]) {
  ensureDir();
  const cutoff = Date.now() - TTL_MS;
  const fresh = entries.filter((e) => e.createdAt > cutoff);
  fs.writeFileSync(INDEX_FILE, JSON.stringify(fresh, null, 2), "utf-8");
}

// ─────────────────────────────────────────────────────────
// PUBLIC API
// ─────────────────────────────────────────────────────────

export function storeReport(id: string, data: ReportData) {
  const entry: ReportIndexEntry = {
    reportId: id,
    city: data.propertyData.city,
    propertyType: data.propertyData.propertyType,
    rooms: data.propertyData.rooms,
    priceMid: data.analysis.priceRange.mid,
    hasLead: false,
    createdAt: data.createdAt,
  };

  if (USE_KV) {
    // Fire-and-forget async — don't block the response
    (async () => {
      try {
        await kvSet(`report:${id}`, data, TTL_SECONDS);
        // Update index: fetch, prepend, write back
        const index = (await kvGet<ReportIndexEntry[]>("reports:index")) ?? [];
        const filtered = index.filter((e) => e.reportId !== id);
        const cutoff = Date.now() - TTL_MS;
        const fresh = filtered.filter((e) => e.createdAt > cutoff);
        await kvSet("reports:index", [entry, ...fresh], TTL_SECONDS);
      } catch (e) {
        console.warn("KV storeReport failed:", e);
      }
    })();
  } else {
    try {
      ensureDir();
      fs.writeFileSync(
        path.join(STORAGE_DIR, `${id}.json`),
        JSON.stringify(data, null, 2),
        "utf-8"
      );
      const index = fsReadIndex();
      const filtered = index.filter((e) => e.reportId !== id);
      fsWriteIndex([entry, ...filtered]);
    } catch (e) {
      console.warn("FS storeReport failed:", e);
    }
  }
}

export async function getReport(id: string): Promise<ReportData | undefined> {
  if (USE_KV) {
    try {
      const data = await kvGet<ReportData>(`report:${id}`);
      if (!data) return undefined;
      if (Date.now() - data.createdAt > TTL_MS) return undefined;
      return data;
    } catch (e) {
      console.warn("KV getReport failed:", e);
      return undefined;
    }
  } else {
    try {
      const file = path.join(STORAGE_DIR, `${id}.json`);
      if (!fs.existsSync(file)) return undefined;
      const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ReportData;
      if (Date.now() - data.createdAt > TTL_MS) return undefined;
      return data;
    } catch {
      return undefined;
    }
  }
}

export async function markLeadCaptured(id: string) {
  if (USE_KV) {
    try {
      const index = (await kvGet<ReportIndexEntry[]>("reports:index")) ?? [];
      const updated = index.map((e) =>
        e.reportId === id ? { ...e, hasLead: true } : e
      );
      await kvSet("reports:index", updated, TTL_SECONDS);
    } catch (e) {
      console.warn("KV markLeadCaptured failed:", e);
    }
  } else {
    try {
      const index = fsReadIndex();
      fsWriteIndex(index.map((e) => (e.reportId === id ? { ...e, hasLead: true } : e)));
    } catch (e) {
      console.warn("FS markLeadCaptured failed:", e);
    }
  }
}

export async function getAllReports(): Promise<ReportIndexEntry[]> {
  if (USE_KV) {
    try {
      return (await kvGet<ReportIndexEntry[]>("reports:index")) ?? [];
    } catch {
      return [];
    }
  } else {
    return fsReadIndex();
  }
}
