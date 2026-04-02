"use client";

import { useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PropertyForm from "@/components/PropertyForm";
import ProgressLoader from "@/components/ProgressLoader";
import ReportTeaser from "@/components/ReportTeaser";
import type { PropertyFormData, AnalysisResult, Transaction } from "@/lib/utils";

type AppState =
  | { phase: "form" }
  | { phase: "loading"; step: number }
  | {
      phase: "teaser";
      reportId: string;
      teaser: {
        headline: string;
        priceRange: AnalysisResult["priceRange"];
        transactionCount: number;
        trend: AnalysisResult["priceTrend"];
        comparables?: Transaction[];
        priceIndexData?: { date: string; index: number }[];
        plusFactors?: AnalysisResult["plusFactors"];
        minusFactors?: AnalysisResult["minusFactors"];
        planningInsight?: string;
      };
    }
  | { phase: "error"; message: string };

const FAQ = [
  {
    q: "האם זה מחליף שמאי?",
    a: "לא. ניתוח השוק שלנו מבוסס על נתוני עסקאות ציבוריים ומספק הבנה ראשונית של השוק. לצרכים משפטיים, מיסוי ומשכנתאות יש לפנות לשמאי מקרקעין מוסמך.",
  },
  {
    q: "מאיפה המידע?",
    a: 'מ-3 מקורות ממשלתיים רשמיים: רשות המיסים (data.gov.il) לנתוני עסקאות, הלמ"ס למדד מחירי הדיור ונתוני יישובים, ומנהל התכנון לנתוני תכניות בנייה.',
  },
  {
    q: "האם זה בחינם?",
    a: "כן, לגמרי חינם וללא התחייבות. Madland.ai מציעה את הכלי הזה כשירות לציבור.",
  },
];

export default function HomePage() {
  const [state, setState] = useState<AppState>({ phase: "form" });

  const handleFormSubmit = useCallback(async (data: PropertyFormData) => {
    setState({ phase: "loading", step: 0 });

    // Simulate step progression while waiting for API
    const stepTimer = (step: number, delay: number) =>
      setTimeout(() => {
        setState((s) =>
          s.phase === "loading" ? { phase: "loading", step } : s
        );
      }, delay);

    const timers = [
      stepTimer(1, 1000),
      stepTimer(2, 3000),
      stepTimer(3, 7000),
      stepTimer(4, 12000),
      stepTimer(5, 18000),
      // Step 5 (analysis) stays active until the API responds
    ];

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      timers.forEach(clearTimeout);

      const json = await res.json();

      if (!res.ok) {
        setState({ phase: "error", message: json.error || "אירעה שגיאה" });
        return;
      }

      setState({
        phase: "teaser",
        reportId: json.reportId,
        teaser: json.teaser,
      });
    } catch {
      timers.forEach(clearTimeout);
      setState({
        phase: "error",
        message: "בעיית חיבור. אנא בדוק את האינטרנט ונסה שוב.",
      });
    }
  }, []);

  function handleLeadCaptured() {
    if (state.phase === "teaser") {
      window.location.href = `/report/${state.reportId}`;
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        {/* Hero */}
        <section className="px-4 pt-12 pb-8 text-center max-w-xl mx-auto">
            <div className="mb-4">
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">
              Mad<span className="text-blue-600">land</span><span className="text-slate-400">.ai</span>
            </h1>
            <p className="text-slate-500 text-sm mt-1">ניתוח שוק נדל&quot;ן מבוסס בינה מלאכותית</p>
          </div>
          <Badge variant="secondary" className="mb-4 text-xs">
            מבוסס על נתוני data.gov.il · למ&quot;ס · מנהל התכנון
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight mb-3">
            כמה שווה הנכס שלך — באמת?
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            ניתוח שוק מבוסס נתוני ממשלה, בחינם, ב-2 דקות
          </p>
        </section>

        {/* Main Card */}
        <section className="px-4 max-w-xl mx-auto">
          <Card className="shadow-lg border-0">
            <CardContent className="pt-6">
              {state.phase === "form" && (
                <PropertyForm onSubmit={handleFormSubmit} />
              )}

              {state.phase === "loading" && (
                <ProgressLoader currentStep={state.step} />
              )}

              {state.phase === "teaser" && (
                <ReportTeaser
                  teaser={state.teaser}
                  reportId={state.reportId}
                  onLeadCaptured={handleLeadCaptured}
                />
              )}

              {state.phase === "error" && (
                <div className="text-center py-8 space-y-4">
                  <p className="text-2xl">😔</p>
                  <p className="text-destructive font-medium">{state.message}</p>
                  <button
                    onClick={() => setState({ phase: "form" })}
                    className="text-sm text-primary underline"
                  >
                    נסה שוב
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Social Proof */}
        <section className="px-4 py-8 max-w-xl mx-auto text-center">
          <p className="text-sm text-muted-foreground mb-4">המידע מגיע מ:</p>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              { label: "רשות המיסים", sublabel: "data.gov.il" },
              { label: 'הלמ"ס', sublabel: "cbs.gov.il" },
              { label: "מנהל התכנון", sublabel: "mavat.gov.il" },
            ].map((source) => (
              <div
                key={source.label}
                className="bg-white border rounded-lg px-4 py-2 text-sm shadow-sm"
              >
                <div className="font-medium">{source.label}</div>
                <div className="text-xs text-muted-foreground">{source.sublabel}</div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="px-4 pb-12 max-w-xl mx-auto">
          <h2 className="text-lg font-bold mb-4 text-center">שאלות נפוצות</h2>
          <div className="space-y-3">
            {FAQ.map((item, i) => (
              <details key={i} className="bg-white border rounded-lg group">
                <summary className="p-4 cursor-pointer font-medium text-sm flex items-center justify-between">
                  {item.q}
                  <span className="text-muted-foreground group-open:rotate-180 transition-transform">▼</span>
                </summary>
                <p className="px-4 pb-4 text-sm text-muted-foreground leading-relaxed">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t bg-white px-4 py-6 text-center">
          <p className="text-sm font-medium">Madland.ai</p>
          <p className="text-xs text-muted-foreground mt-1">
            ניתוח שוק נדל&quot;ן חכם לישראל. לצרכי מידע בלבד. אינו מהווה ייעוץ מקצועי.
          </p>
        </footer>
    </main>
  );
}
