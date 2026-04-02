"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: "🔍", text: "מחפש כתובת ומאתר נכסים..." },
  { icon: "🏠", text: 'שולף עסקאות נדל"ן מרשות המיסים...' },
  { icon: "📊", text: 'טוען מדד מחירי הדיור מהלמ"ס...' },
  { icon: "🏗️", text: "בודק תכניות בנייה פעילות..." },
  { icon: "📍", text: "ממפה שירותים בסביבה..." },
  { icon: "🤖", text: "Madland.ai כותב את הדוח שלך..." },
];

const ROTATING_MESSAGES = [
  "מנתח נתוני שוק...",
  "משווה לנכסים דומים...",
  "מחשב טווחי מחיר...",
  "בוחן מגמות אזוריות...",
  "מכין את הניתוח הסופי...",
  "כמעט מוכן...",
];

interface Props {
  currentStep: number; // 0-5
}

export default function ProgressLoader({ currentStep }: Props) {
  const [displayedStep, setDisplayedStep] = useState(0);
  const [rotatingIndex, setRotatingIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (currentStep > displayedStep) {
      setDisplayedStep(currentStep);
    }
  }, [currentStep, displayedStep]);

  // Auto-advance display for animation feel
  useEffect(() => {
    const timer = setTimeout(() => {
      if (displayedStep < currentStep) {
        setDisplayedStep((s) => s + 1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [displayedStep, currentStep]);

  // Rotate sub-messages every 7s while on step 5 (analysis step)
  useEffect(() => {
    if (currentStep < 5) return;
    const interval = setInterval(() => {
      setRotatingIndex((i) => (i + 1) % ROTATING_MESSAGES.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [currentStep]);

  // Elapsed time counter
  useEffect(() => {
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const isAnalyzing = currentStep >= 5;
  const progressPct = Math.min(((currentStep + 0.5) / STEPS.length) * 100, 95);

  return (
    <div className="py-4 space-y-4">
      {/* Big prominent header */}
      <div className={cn(
        "rounded-xl p-5 text-center transition-all",
        isAnalyzing
          ? "bg-blue-600 text-white"
          : "bg-slate-100 text-slate-800"
      )}>
        <div className="text-3xl mb-2">
          {isAnalyzing ? "🤖" : "⏳"}
        </div>
        <p className={cn(
          "text-lg font-bold",
          isAnalyzing ? "text-white" : "text-slate-800"
        )}>
          {isAnalyzing
            ? ROTATING_MESSAGES[rotatingIndex]
            : "מכין את הניתוח שלך..."}
        </p>
        {isAnalyzing && (
          <p className="text-blue-200 text-sm mt-1">
            הניתוח המלא לוקח כ-2 דקות — אנחנו בתהליך
          </p>
        )}
        <p className="text-xs mt-2 opacity-60">
          {Math.floor(elapsed / 60) > 0
            ? `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")} דקות`
            : `${elapsed} שניות`}
        </p>
      </div>

      {/* Progress bar — prominent */}
      <div className="bg-muted rounded-full h-3 overflow-hidden">
        <div
          className={cn(
            "h-full transition-all duration-700 ease-out rounded-full",
            isAnalyzing ? "bg-blue-500" : "bg-primary"
          )}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Steps list */}
      <div className="space-y-1">
        {STEPS.map((step, i) => {
          const isDone = i < currentStep;
          const isActive = i === currentStep;
          const isPending = i > currentStep;

          return (
            <div
              key={i}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-500",
                isDone && "bg-green-50 text-green-800",
                isActive && "bg-blue-50 text-blue-900 shadow-sm ring-1 ring-blue-200",
                isPending && "text-muted-foreground opacity-40"
              )}
            >
              <span className="text-lg w-7 text-center shrink-0">
                {isDone ? "✅" : isActive ? <Spinner /> : step.icon}
              </span>
              <span className={cn(
                "text-sm leading-tight",
                isActive && "font-semibold text-blue-900"
              )}>
                {step.text}
              </span>
              {isActive && (
                <span className="mr-auto text-xs text-blue-500 font-medium animate-pulse shrink-0">
                  בתהליך...
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Reassurance note when AI step is active */}
      {isAnalyzing && (
        <p className="text-center text-xs text-muted-foreground bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          💡 הדוח מוכן תוך 2-3 דקות — אל תסגור את החלון
        </p>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span className="inline-block w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
  );
}
