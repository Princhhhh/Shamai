"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import dynamic from "next/dynamic";
import LeadCaptureModal from "./LeadCaptureModal";
import ComparablesTable from "./ComparablesTable";

const PriceTrendChart = dynamic(() => import("./PriceTrendChart"), {
  ssr: false,
  loading: () => <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">טוען גרף...</div>,
});
import type { AnalysisResult, Transaction } from "@/lib/utils";
import { formatILS } from "@/lib/utils";

interface TeaserData {
  headline: string;
  priceRange: AnalysisResult["priceRange"];
  transactionCount: number;
  trend: AnalysisResult["priceTrend"];
  comparables?: Transaction[];
  priceIndexData?: { date: string; index: number }[];
  plusFactors?: AnalysisResult["plusFactors"];
  minusFactors?: AnalysisResult["minusFactors"];
  planningInsight?: string;
}

interface Props {
  teaser: TeaserData;
  reportId: string;
  onLeadCaptured: () => void;
}

export default function ReportTeaser({ teaser, reportId, onLeadCaptured }: Props) {
  const [showModal, setShowModal] = useState(false);

  const trendLabel =
    teaser.trend.direction === "up"
      ? `עלייה של ${teaser.trend.percentage12m}%`
      : teaser.trend.direction === "down"
      ? `ירידה של ${Math.abs(teaser.trend.percentage12m)}%`
      : "יציב";

  const trendColor =
    teaser.trend.direction === "up"
      ? "bg-green-100 text-green-800"
      : teaser.trend.direction === "down"
      ? "bg-red-100 text-red-800"
      : "bg-gray-100 text-gray-800";

  // Reconstruct HousingPriceIndex object for chart
  const priceIndex = teaser.priceIndexData
    ? {
        monthlyData: teaser.priceIndexData,
        changePercent12m: teaser.trend.percentage12m,
        changePercent24m: 0,
      }
    : null;

  const plusCount = teaser.plusFactors?.length ?? 3;
  const minusCount = teaser.minusFactors?.length ?? 2;

  return (
    <div className="space-y-6">
      {/* Headline */}
      <div className="text-center">
        <h2 className="text-xl font-bold text-foreground leading-tight">
          {teaser.headline}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          הדוח שלך מוכן! הנה מה שגילינו:
        </p>
      </div>

      {/* Section 1: Summary stats — always visible */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          icon="💰"
          label="מחיר אמצע"
          value={formatILS(teaser.priceRange.mid)}
          sub={`${formatILS(teaser.priceRange.low)} – ${formatILS(teaser.priceRange.high)}`}
        />
        <StatCard
          icon="📋"
          label="עסקאות"
          value={`${teaser.transactionCount}`}
          sub="השוואה"
        />
        <StatCard
          icon="📈"
          label="12 חודשים"
          value={<Badge className={`${trendColor} text-xs`}>{trendLabel}</Badge>}
        />
      </div>

      {/* Section 2: Comparables table — always visible */}
      {teaser.comparables && teaser.comparables.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              🏘️ עסקאות השוואה ({teaser.comparables.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ComparablesTable transactions={teaser.comparables} />
          </CardContent>
        </Card>
      )}

      {/* Section 3: Price trend chart — always visible */}
      {priceIndex && priceIndex.monthlyData.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">📈 מגמת שוק — 24 חודשים</CardTitle>
          </CardHeader>
          <CardContent>
            <PriceTrendChart
              priceIndex={priceIndex}
              propertyMidPrice={teaser.priceRange.mid}
              propertyPricePerSqm={0}
            />
          </CardContent>
        </Card>
      )}

      {/* Section 4: Plus/Minus factors — BLURRED */}
      <div className="relative rounded-xl border-2 border-dashed border-primary/30 overflow-hidden">
        <div className="blur-sm select-none pointer-events-none p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 rounded-lg p-3">
              <div className="text-sm font-medium text-green-700 mb-2">✅ גורמי פלוס</div>
              {Array.from({ length: plusCount }).map((_, i) => (
                <div key={i} className="h-4 bg-green-200 rounded mb-1.5 opacity-60" style={{ width: `${70 + i * 10}%` }} />
              ))}
            </div>
            <div className="bg-red-50 rounded-lg p-3">
              <div className="text-sm font-medium text-red-700 mb-2">⚠️ גורמי מינוס</div>
              {Array.from({ length: minusCount }).map((_, i) => (
                <div key={i} className="h-4 bg-red-200 rounded mb-1.5 opacity-60" style={{ width: `${80 - i * 10}%` }} />
              ))}
            </div>
          </div>
          <div className="bg-blue-50 rounded-lg p-3">
            <div className="text-sm font-medium text-blue-700 mb-2">🏗️ פוטנציאל תכנוני</div>
            <div className="h-4 bg-blue-200 rounded mb-1.5 opacity-60 w-full" />
            <div className="h-4 bg-blue-200 rounded opacity-60 w-3/4" />
          </div>
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-[1px]">
          <span className="text-3xl mb-2">🔒</span>
          <span className="text-sm font-semibold text-foreground">גורמי +/- ותובנות תכנון</span>
          <span className="text-xs text-muted-foreground mt-1">גלויים בדוח המלא</span>
        </div>
      </div>

      {/* CTA */}
      <div className="text-center space-y-3">
        <Button
          size="lg"
          className="w-full text-base py-7 text-lg font-bold"
          onClick={() => setShowModal(true)}
        >
          גלה את גורמי ה+/- ותובנות התכנון ←
        </Button>
        <p className="text-xs text-muted-foreground">
          חינם לחלוטין · ללא התחייבות · הדוח מוצג מיד
        </p>
      </div>

      {showModal && (
        <LeadCaptureModal
          reportId={reportId}
          onSuccess={onLeadCaptured}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: string;
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3 text-center">
      <div className="text-xl mb-1">{icon}</div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="text-sm font-bold leading-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5 leading-tight">{sub}</div>}
    </div>
  );
}
