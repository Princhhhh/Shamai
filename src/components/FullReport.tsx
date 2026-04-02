"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PriceTrendChart from "./PriceTrendChart";
import ComparablesTable from "./ComparablesTable";
import { formatILS } from "@/lib/utils";
import type { ReportData } from "@/lib/utils";
import FeedbackButton from "./FeedbackButton";

interface Props {
  report: ReportData;
}

export default function FullReport({ report }: Props) {
  const { analysis, transactions, priceIndex } = report;
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
  const address = encodeURIComponent(report.propertyData.address);
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`היי, ראיתי את ניתוח הנכס ב-${report.propertyData.address} ב-Madland.ai ואשמח לקבל ייעוץ`)}`;

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: analysis.headline, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      alert("הקישור הועתק ללוח");
    }
  }

  const confidenceColor =
    analysis.confidenceLevel === "high"
      ? "bg-green-100 text-green-800"
      : analysis.confidenceLevel === "medium"
      ? "bg-yellow-100 text-yellow-800"
      : "bg-red-100 text-red-800";

  const confidenceLabel =
    analysis.confidenceLevel === "high"
      ? "ביטחון גבוה"
      : analysis.confidenceLevel === "medium"
      ? "ביטחון בינוני"
      : "ביטחון נמוך";

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-12">
      {/* 1. Headline */}
      <div className="text-center pt-4">
        <h1 className="text-2xl font-bold leading-tight">{analysis.headline}</h1>
        <p className="text-muted-foreground mt-2 leading-relaxed">{analysis.summary}</p>
        <p className="text-sm text-muted-foreground mt-1">{report.propertyData.address}</p>
      </div>

      {/* 2. Price Range */}
      <Card className="border-2 border-primary/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            💰 טווח מחיר
            <Badge className={confidenceColor}>{confidenceLabel}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <PriceBox label="מחיר נמוך" value={formatILS(analysis.priceRange.low)} muted />
            <PriceBox label="מחיר אמצע" value={formatILS(analysis.priceRange.mid)} highlight />
            <PriceBox label="מחיר גבוה" value={formatILS(analysis.priceRange.high)} muted />
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {analysis.priceRange.explanation}
          </p>
          {analysis.pricePerSqm.value > 0 && (
            <div className="mt-3 p-3 bg-muted rounded-lg text-sm">
              <span className="font-medium">מחיר למ"ר: </span>
              {analysis.pricePerSqm.value.toLocaleString("he-IL")} ₪
              {analysis.pricePerSqm.vsAreaAverage !== 0 && (
                <span
                  className={
                    analysis.pricePerSqm.vsAreaAverage > 0
                      ? " text-green-600"
                      : " text-red-600"
                  }
                >
                  {" "}
                  ({analysis.pricePerSqm.vsAreaAverage > 0 ? "+" : ""}
                  {analysis.pricePerSqm.vsAreaAverage}% מממוצע האזור)
                </span>
              )}
              <p className="text-muted-foreground mt-1">{analysis.pricePerSqm.explanation}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Valuation Method */}
      {analysis.valuationMethod && (
        <Card className="bg-muted/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">🔍 שיטת הערכה</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed">{analysis.valuationMethod}</p>
          </CardContent>
        </Card>
      )}

      {/* 4. Price Trend Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">📈 מגמת שוק</CardTitle>
        </CardHeader>
        <CardContent>
          <PriceTrendChart
            priceIndex={priceIndex}
            propertyMidPrice={analysis.priceRange.mid}
            propertyPricePerSqm={analysis.pricePerSqm.value}
          />
          <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
            {analysis.priceTrend.explanation}
          </p>
        </CardContent>
      </Card>

      {/* 4. Comparables */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">
            🏘️ עסקאות השוואה ({transactions.length} עסקאות)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ComparablesTable transactions={transactions} />
        </CardContent>
      </Card>

      {/* 5. Plus & Minus factors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {analysis.plusFactors.length > 0 && (
          <Card className="border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-green-700">✅ גורמי פלוס</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysis.plusFactors.map((f, i) => (
                <FactorItem key={i} factor={f} positive />
              ))}
            </CardContent>
          </Card>
        )}
        {analysis.minusFactors.length > 0 && (
          <Card className="border-red-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-red-700">⚠️ גורמי מינוס</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysis.minusFactors.map((f, i) => (
                <FactorItem key={i} factor={f} positive={false} />
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 7. Neighborhood + Planning */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">🏙️ פרופיל שכונה ותכנון</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-relaxed">{analysis.neighborhoodProfile}</p>
          {analysis.neighborhoodBorders && (
            <p className="text-xs text-muted-foreground leading-relaxed border-r-2 border-muted pr-3">
              {analysis.neighborhoodBorders}
            </p>
          )}
          <div className="border-t pt-3">
            <h4 className="font-medium text-sm mb-1">🏗️ נתוני תכנון</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {analysis.planningInsight}
            </p>
          </div>
          {analysis.bettermentLevyNote && (
            <div className="bg-amber-50 border border-amber-200 rounded p-3">
              <p className="text-xs text-amber-800 leading-relaxed">
                <span className="font-medium">היטל השבחה: </span>
                {analysis.bettermentLevyNote}
              </p>
            </div>
          )}
          {analysis.investmentPotential && (
            <div className="border-t pt-3">
              <h4 className="font-medium text-sm mb-1">📊 פוטנציאל השקעה</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {analysis.investmentPotential}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 7. Confidence */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            📊 רמת ביטחון בניתוח
            <Badge className={confidenceColor}>{confidenceLabel}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm leading-relaxed">{analysis.confidenceReason}</p>
          <p className="text-sm text-muted-foreground">{analysis.dataQuality}</p>
          {analysis.keyWarnings.length > 0 && (
            <ul className="mt-2 space-y-1">
              {analysis.keyWarnings.map((w, i) => (
                <li key={i} className="text-sm text-amber-700 flex items-start gap-1">
                  <span>⚠️</span> {w}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* 8. CTA */}
      <Card className="bg-primary text-primary-foreground border-0">
        <CardContent className="pt-6 pb-6 space-y-4">
          <p className="leading-relaxed">{analysis.callToAction}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center rounded-lg bg-green-500 hover:bg-green-600 text-white font-bold py-4 text-sm transition-colors"
            >
              💬 קבל ייעוץ מומחה עכשיו
            </a>
            <Button
              variant="outline"
              className="flex-1 border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 py-6"
              onClick={handleShare}
            >
              🔗 שתף דוח
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 10. Assumptions & Limitations */}
      {analysis.assumptionsList && analysis.assumptionsList.length > 0 && (
        <Card className="border-dashed">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">📋 הנחות ומגבלות</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {analysis.assumptionsList.map((assumption, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                  <span className="mt-0.5 shrink-0">•</span>
                  {assumption}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* 11. Disclaimer + Feedback */}
      <div className="text-center space-y-2 px-4">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {analysis.disclaimer}
        </p>
        <FeedbackButton reportId={report.reportId} />
      </div>
    </div>
  );
}

function PriceBox({
  label,
  value,
  highlight,
  muted,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`text-center rounded-lg p-3 ${
        highlight
          ? "bg-primary text-primary-foreground"
          : muted
          ? "bg-muted"
          : ""
      }`}
    >
      <div className="text-xs mb-1 opacity-70">{label}</div>
      <div className={`font-bold ${highlight ? "text-base" : "text-sm"}`}>{value}</div>
    </div>
  );
}

function FactorItem({
  factor,
  positive,
}: {
  factor: { factor: string; impact: string; explanation: string };
  positive: boolean;
}) {
  return (
    <div className="text-sm space-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{factor.factor}</span>
        <Badge
          variant="secondary"
          className={positive ? "text-green-700 bg-green-50" : "text-red-700 bg-red-50"}
        >
          {factor.impact}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">{factor.explanation}</p>
    </div>
  );
}
