"use client";

import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PropertyFormData } from "@/lib/utils";

// Helper: convert empty string to undefined for optional numeric fields
const optionalNumber = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
  z.number().optional()
);
const optionalNumberRange = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number().min(min).max(max).optional()
  );

const schema = z.object({
  address: z.string({ error: "אנא הזן כתובת מלאה" }).min(5, "אנא הזן כתובת מלאה"),
  city: z.string().default(""),
  street: z.string().default(""),
  houseNumber: z.string().default(""),
  neighborhood: z.string().optional(),
  propertyType: z.enum(["דירה", "בית פרטי", "קוטג'", "פנטהאוז", "דירת גן", "נחלה", "משק חקלאי"], {
    error: "אנא בחר סוג נכס",
  }),
  purpose: z.enum(["מוכר", "קונה", "משקיע"], {
    error: "אנא בחר מטרה",
  }),
  rooms: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number({ error: "אנא בחר מספר חדרים" }).min(1).max(20)
  ),
  sqm: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number({ error: "אנא הזן שטח תקין" }).min(10, 'שטח מינימלי 10 מ"ר').max(2000)
  ),
  floor: optionalNumber,
  totalFloors: optionalNumber,
  buildYear: optionalNumberRange(1900, new Date().getFullYear() + 5),
  condition: z.enum(["חדש מקבלן", "משופץ לאחרונה", "מצב טוב", "דורש שיפוץ"]).optional(),
  parking: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number().min(0).max(3).optional()
  ),
  elevator: z.boolean().optional(),
  storage: z.boolean().optional(),
  balcony: z.enum(["אין", "יש", "מרפסת שמש"]).optional(),
  safeRoom: z.boolean().optional(),
  shelter: z.boolean().optional(),
  view: z.enum(["רגיל", "גינה", "עיר", "ים/נהר"]).optional(),
  notes: z.string().optional(),
  plotSize: optionalNumberRange(0.1, 1000),
  gush: z.string().optional(),
  helka: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface Props {
  onSubmit: (data: PropertyFormData) => void;
  loading?: boolean;
}

const ROOM_OPTIONS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 9, 10];

const OPTIONAL_FIELDS = [
  { label: "קומה", accuracy: "+8%" },
  { label: "שנת בנייה", accuracy: "+6%" },
  { label: "מצב הנכס", accuracy: "+10%" },
  { label: "חניה", accuracy: "+5%" },
  { label: "מעלית", accuracy: "+4%" },
  { label: "מחסן", accuracy: "+3%" },
  { label: "מרפסת", accuracy: "+4%" },
  { label: 'ממ"ד', accuracy: "+3%" },
  { label: "נוף", accuracy: "+5%" },
];

export default function PropertyForm({ onSubmit, loading = false }: Props) {
  const [step, setStep] = useState(1);
  const [step1Errors, setStep1Errors] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<FormData>({ resolver: zodResolver(schema) as any, defaultValues: { houseNumber: "", city: "", street: "" } });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleFormSubmit = useCallback((data: any) => {
    // If city/street not set by autocomplete, parse from address
    if (!data.city || !data.street) {
      const parts = data.address.split(",");
      if (parts.length >= 2) {
        data.city = data.city || parts[parts.length - 1].trim();
        const streetParts = parts[0].trim().split(" ");
        data.street = data.street || streetParts.slice(0, -1).join(" ") || parts[0].trim();
      } else {
        data.city = data.city || data.address;
        data.street = data.street || data.address;
      }
    }
    onSubmit(data as PropertyFormData);
  }, [onSubmit]);

  const address = watch("address");
  const propertyType = watch("propertyType");
  const purpose = watch("purpose");
  const rooms = watch("rooms");
  const sqm = watch("sqm");

  async function goToStep2() {
    // Validate only step 1 fields
    const valid = await trigger(["address", "propertyType", "purpose", "rooms", "sqm"]);
    if (valid) {
      setStep1Errors([]);
      setStep(2);
    } else {
      // Collect Hebrew error messages
      const errs: string[] = [];
      if (!address || address.length < 5) errs.push("כתובת מלאה");
      if (!propertyType) errs.push("סוג נכס");
      if (!purpose) errs.push("מטרת בדיקה");
      if (!rooms) errs.push("מספר חדרים");
      if (!sqm || Number(sqm) < 10) errs.push("שטח");
      setStep1Errors(errs);
    }
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-3 mb-6">
        <StepBadge number={1} active={step === 1} done={step === 2} label="פרטים עיקריים" />
        <div className="h-px flex-1 bg-border" />
        <StepBadge number={2} active={step === 2} done={false} label="פרטים נוספים (מגדיל דיוק)" />
      </div>

      {step === 1 && (
        <div className="space-y-4">
          {/* Address — plain text input, no autocomplete interference */}
          <div className="space-y-1">
            <label className="text-sm font-medium">כתובת מלאה *</label>
            <Input
              {...register("address")}
              placeholder="לדוגמה: רחוב הרצל 15, תל אביב"
              className={cn(errors.address && "border-destructive")}
              autoComplete="off"
            />
            {errors.address && (
              <p className="text-xs text-destructive">{errors.address.message}</p>
            )}
            <input type="hidden" {...register("city")} />
            <input type="hidden" {...register("street")} />
            <input type="hidden" {...register("houseNumber")} />
            <input type="hidden" {...register("neighborhood")} />
          </div>

          {/* Property Type */}
          <div className="space-y-1">
            <label className="text-sm font-medium">סוג נכס *</label>
            <Select onValueChange={(v) => setValue("propertyType", v as PropertyFormData["propertyType"], { shouldValidate: true })}>
              <SelectTrigger className={errors.propertyType ? "border-destructive" : ""}>
                <SelectValue placeholder="בחר סוג נכס" />
              </SelectTrigger>
              <SelectContent>
                {["דירה", "בית פרטי", "קוטג'", "פנטהאוז", "דירת גן", "נחלה", "משק חקלאי"].map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.propertyType && (
              <p className="text-xs text-destructive">{errors.propertyType.message}</p>
            )}
          </div>

          {/* Purpose */}
          <div className="space-y-1">
            <label className="text-sm font-medium">מטרת הבדיקה *</label>
            <Select onValueChange={(v) => setValue("purpose", v as PropertyFormData["purpose"], { shouldValidate: true })}>
              <SelectTrigger className={errors.purpose ? "border-destructive" : ""}>
                <SelectValue placeholder="אני..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="מוכר">אני מוכר</SelectItem>
                <SelectItem value="קונה">אני קונה</SelectItem>
                <SelectItem value="משקיע">אני משקיע</SelectItem>
              </SelectContent>
            </Select>
            {errors.purpose && (
              <p className="text-xs text-destructive">{errors.purpose.message}</p>
            )}
          </div>

          {/* Rooms */}
          <div className="space-y-1">
            <label className="text-sm font-medium">מספר חדרים *</label>
            <Select onValueChange={(v) => setValue("rooms", parseFloat(String(v)), { shouldValidate: true })}>
              <SelectTrigger className={errors.rooms ? "border-destructive" : ""}>
                <SelectValue placeholder="בחר מספר חדרים" />
              </SelectTrigger>
              <SelectContent>
                {ROOM_OPTIONS.map((r) => (
                  <SelectItem key={r} value={String(r)}>{r} חדרים</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.rooms && (
              <p className="text-xs text-destructive">{errors.rooms.message}</p>
            )}
          </div>

          {/* Sqm */}
          <div className="space-y-1">
            <label className="text-sm font-medium">שטח ברוטו (מ&quot;ר) *</label>
            <Input
              type="number"
              {...register("sqm")}
              placeholder="85"
              className={errors.sqm ? "border-destructive" : ""}
            />
            {errors.sqm && (
              <p className="text-xs text-destructive">{errors.sqm.message}</p>
            )}
          </div>

          {/* Plot size — only for house/farm/estate types */}
          {(propertyType === "בית פרטי" || propertyType === "נחלה" || propertyType === "משק חקלאי") && (
            <div className="space-y-1">
              <label className="text-sm font-medium">שטח מגרש (דונם)</label>
              <Input
                type="number"
                step="0.1"
                {...register("plotSize")}
                placeholder="0.5"
              />
            </div>
          )}

          {step1Errors.length > 0 && (
            <div className="bg-destructive/10 text-destructive text-sm rounded p-3">
              אנא מלא את השדות: {step1Errors.join(", ")}
            </div>
          )}

          <Button
            type="button"
            className="w-full text-base py-6"
            onClick={goToStep2}
          >
            המשך לפרטים נוספים ←
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            כל שדה שתמלא מגדיל את דיוק הניתוח. כולם אופציונליים.
          </p>

          {/* Accuracy hints */}
          <div className="flex flex-wrap gap-2 mb-4">
            {OPTIONAL_FIELDS.map((f) => (
              <Tooltip key={f.label}>
                <TooltipTrigger>
                  <Badge variant="secondary" className="cursor-help">
                    {f.label} {f.accuracy}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>מילוי שדה זה מגדיל את דיוק הניתוח ב-{f.accuracy}</p>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Floor */}
            <div className="space-y-1">
              <label className="text-sm font-medium">קומה</label>
              <Input type="number" {...register("floor")} placeholder="3" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">קומות בבניין</label>
              <Input type="number" {...register("totalFloors")} placeholder="8" />
            </div>
          </div>

          {/* Build year */}
          <div className="space-y-1">
            <label className="text-sm font-medium">שנת בנייה משוערת</label>
            <Input type="number" {...register("buildYear")} placeholder="1995" />
          </div>

          {/* Condition */}
          <div className="space-y-1">
            <label className="text-sm font-medium">מצב הנכס</label>
            <Select onValueChange={(v) => setValue("condition", v as PropertyFormData["condition"])}>
              <SelectTrigger>
                <SelectValue placeholder="בחר מצב" />
              </SelectTrigger>
              <SelectContent>
                {["חדש מקבלן", "משופץ לאחרונה", "מצב טוב", "דורש שיפוץ"].map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Parking */}
          <div className="space-y-1">
            <label className="text-sm font-medium">חניה (מספר מקומות)</label>
            <Select onValueChange={(v) => setValue("parking", Number(v) as PropertyFormData["parking"])}>
              <SelectTrigger>
                <SelectValue placeholder="מספר מקומות חניה" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">אין חניה</SelectItem>
                <SelectItem value="1">מקום חניה אחד</SelectItem>
                <SelectItem value="2">שני מקומות חניה</SelectItem>
                <SelectItem value="3">שלושה מקומות ומעלה</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* View */}
          <div className="space-y-1">
            <label className="text-sm font-medium">נוף</label>
            <Select onValueChange={(v) => setValue("view", v as PropertyFormData["view"])}>
              <SelectTrigger>
                <SelectValue placeholder="סוג נוף" />
              </SelectTrigger>
              <SelectContent>
                {["רגיל", "גינה", "עיר", "ים/נהר"].map((v) => (
                  <SelectItem key={v} value={v}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Balcony */}
          <div className="space-y-1">
            <label className="text-sm font-medium">מרפסת</label>
            <Select onValueChange={(v) => setValue("balcony", v as PropertyFormData["balcony"])}>
              <SelectTrigger>
                <SelectValue placeholder="מרפסת" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="אין">אין</SelectItem>
                <SelectItem value="יש">יש</SelectItem>
                <SelectItem value="מרפסת שמש">מרפסת שמש</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Checkboxes */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { name: "elevator" as const, label: "מעלית" },
              { name: "storage" as const, label: "מחסן" },
              { name: "safeRoom" as const, label: 'ממ"ד' },
              { name: "shelter" as const, label: "מקלט בבניין" },
            ].map((field) => (
              <div key={field.name} className="flex items-center gap-2">
                <Checkbox
                  id={field.name}
                  onCheckedChange={(checked) =>
                    setValue(field.name, checked === true)
                  }
                />
                <label htmlFor={field.name} className="text-sm cursor-pointer">
                  {field.label}
                </label>
              </div>
            ))}
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-sm font-medium">הערות נוספות</label>
            <textarea
              {...register("notes")}
              placeholder="כל מידע נוסף שתרצה לציין..."
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
            />
          </div>

          {/* Gush + Helka — optional, improves accuracy */}
          <div className="space-y-2 border rounded-lg p-3 bg-muted/30">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">גוש וחלקה</span> — אופציונלי. מופיע בנסח טאבו. מגדיל דיוק הניתוח משמעותית.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">גוש</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  {...register("gush")}
                  placeholder="לדוגמה: 6650"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">חלקה</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  {...register("helka")}
                  placeholder="לדוגמה: 123"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setStep(1)}
            >
              ← חזור
            </Button>
            <Button
              type="submit"
              className="flex-1 text-base py-6"
              style={{ flexGrow: 2 }}
              disabled={loading}
            >
              {loading ? "מנתח..." : "נתחו את הנכס שלי →"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

function StepBadge({
  number,
  active,
  done,
  label,
}: {
  number: number;
  active: boolean;
  done: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          "w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold",
          active && "bg-primary text-primary-foreground",
          done && "bg-green-500 text-white",
          !active && !done && "bg-muted text-muted-foreground"
        )}
      >
        {done ? "✓" : number}
      </div>
      <span className={cn("text-xs hidden sm:block", active ? "font-medium" : "text-muted-foreground")}>
        {label}
      </span>
    </div>
  );
}
