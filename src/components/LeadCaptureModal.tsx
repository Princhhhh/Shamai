"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

const schema = z.object({
  name: z.string().min(2, "שם חייב להכיל לפחות 2 תווים"),
  phone: z
    .string()
    .regex(/^0(5[0-9]|7[0-9])-?\d{7}$/, "מספר טלפון ישראלי לא תקין"),
  consent: z.literal(true, { message: "יש לאשר קבלת מידע" }),
});

type FormData = z.infer<typeof schema>;

interface Props {
  reportId: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function LeadCaptureModal({ reportId, onSuccess, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(data: FormData) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, reportId }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "אירעה שגיאה. אנא נסה שוב.");
        return;
      }

      onSuccess();
      // Don't reset loading state — navigation will unmount this component
    } catch {
      setError("בעיית חיבור. אנא בדוק את האינטרנט ונסה שוב.");
      setLoading(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-xl">הדוח שלך מוכן! 🎉</DialogTitle>
          <DialogDescription>
            השאר פרטים כדי לראות את הניתוח המלא. חינם לגמרי, ללא התחייבות.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
          {/* Name */}
          <div className="space-y-1">
            <label className="text-sm font-medium">שם מלא *</label>
            <Input
              {...register("name")}
              placeholder="ישראל ישראלי"
              className={errors.name ? "border-destructive" : ""}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          {/* Phone */}
          <div className="space-y-1">
            <label className="text-sm font-medium">טלפון *</label>
            <Input
              {...register("phone")}
              type="tel"
              placeholder="050-1234567"
              dir="ltr"
              className={errors.phone ? "border-destructive" : ""}
            />
            {errors.phone && (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            )}
          </div>

          {/* Consent */}
          <div className="flex items-start gap-2">
            <Checkbox
              id="consent"
              onCheckedChange={(checked) => {
                if (checked === true) setValue("consent", true);
              }}
              className={errors.consent ? "border-destructive" : ""}
            />
            <label htmlFor="consent" className="text-xs leading-relaxed cursor-pointer">
              אני מסכים/ה לקבל מידע ועדכוני שוק מ-Madland.ai ולאפשר יצירת קשר
            </label>
          </div>
          {errors.consent && (
            <p className="text-xs text-destructive">{errors.consent.message}</p>
          )}

          {error && (
            <div className="bg-destructive/10 text-destructive text-sm rounded p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full py-6" disabled={loading}>
            {loading ? "שומר..." : "שלח לי את הדוח →"}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            הדוח יוצג מיד לאחר אישור. מעת לעת נשלח עדכוני שוק רלוונטיים.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
