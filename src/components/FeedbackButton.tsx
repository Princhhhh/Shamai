"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const schema = z.object({
  section: z.string().min(1, "בחר קטגוריה"),
  correction: z.string().min(5, "אנא כתוב לפחות 5 תווים"),
  contactEmail: z.string().email("כתובת אימייל לא תקינה").optional().or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

const SECTIONS = [
  "הערכת מחיר",
  "עסקאות השוואה",
  "פרופיל שכונה",
  "נתוני תכנון",
  "שירותים בסביבה",
  "אחר",
];

interface Props {
  reportId: string;
}

export default function FeedbackButton({ reportId }: Props) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setServerError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, reportId }),
      });
      if (!res.ok) {
        const json = await res.json();
        setServerError(json.error || "אירעה שגיאה");
        return;
      }
      setSent(true);
      reset();
    } catch {
      setServerError("בעיית חיבור. אנא נסה שוב.");
    }
  }

  return (
    <>
      <button
        onClick={() => { setOpen(true); setSent(false); }}
        className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
      >
        מצאת טעות? שלח תיקון
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>שלח תיקון לדוח</DialogTitle>
            <DialogDescription>
              נשמח לשפר! תיקונים מועברים לצוות Madland.ai.
            </DialogDescription>
          </DialogHeader>

          {sent ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-2xl">✅</p>
              <p className="font-medium">תודה! קיבלנו את התיקון.</p>
              <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>
                סגור
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
              {/* Section */}
              <div className="space-y-1">
                <label className="text-sm font-medium">קטגוריה *</label>
                <select
                  {...register("section")}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">בחר קטגוריה...</option>
                  {SECTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {errors.section && (
                  <p className="text-xs text-destructive">{errors.section.message}</p>
                )}
              </div>

              {/* Correction text */}
              <div className="space-y-1">
                <label className="text-sm font-medium">תיאור התיקון *</label>
                <textarea
                  {...register("correction")}
                  placeholder="מה לא מדויק? כיצד לשפר?"
                  className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                />
                {errors.correction && (
                  <p className="text-xs text-destructive">{errors.correction.message}</p>
                )}
              </div>

              {/* Optional email */}
              <div className="space-y-1">
                <label className="text-sm font-medium">אימייל (אופציונלי, לתגובה)</label>
                <Input
                  {...register("contactEmail")}
                  type="email"
                  placeholder="you@example.com"
                  dir="ltr"
                />
                {errors.contactEmail && (
                  <p className="text-xs text-destructive">{errors.contactEmail.message}</p>
                )}
              </div>

              {serverError && (
                <p className="text-sm text-destructive">{serverError}</p>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "שולח..." : "שלח תיקון →"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
