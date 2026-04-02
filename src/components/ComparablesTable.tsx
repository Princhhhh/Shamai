"use client";

import type { Transaction } from "@/lib/utils";
import { formatILS } from "@/lib/utils";

interface Props {
  transactions: Transaction[];
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("he-IL", { month: "short", year: "numeric" });
  } catch {
    return dateStr;
  }
}

export default function ComparablesTable({ transactions }: Props) {
  const top5 = transactions.slice(0, 5);

  if (top5.length === 0) {
    return (
      <p className="text-muted-foreground text-sm text-center py-4">
        לא נמצאו עסקאות השוואה
      </p>
    );
  }

  return (
    <div className="overflow-x-auto -mx-2">
      <table className="w-full text-sm min-w-[500px]">
        <thead>
          <tr className="border-b">
            <th className="text-right pb-2 pr-2 font-medium text-muted-foreground">כתובת</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">מחיר</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">מ"ר</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">חד'</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">קומה</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">תאריך</th>
            <th className="text-right pb-2 font-medium text-muted-foreground">₪/מ"ר</th>
          </tr>
        </thead>
        <tbody>
          {top5.map((t, i) => (
            <tr key={i} className="border-b last:border-0 hover:bg-muted/50 transition-colors">
              <td className="py-2 pr-2 max-w-[160px]">
                <div className="truncate text-sm" title={t.address}>{t.address}</div>
                {t.adjustmentNote && (
                  <div className="text-xs text-muted-foreground mt-0.5 leading-tight">{t.adjustmentNote}</div>
                )}
              </td>
              <td className="py-2 font-medium whitespace-nowrap">
                {formatILS(t.price)}
              </td>
              <td className="py-2">{t.sqm}</td>
              <td className="py-2">{t.rooms}</td>
              <td className="py-2">{t.floor ?? "–"}</td>
              <td className="py-2 text-muted-foreground whitespace-nowrap">
                {formatDate(t.date)}
              </td>
              <td className="py-2 text-muted-foreground whitespace-nowrap">
                {t.pricePerSqm ? `${t.pricePerSqm.toLocaleString("he-IL")} ₪` : "–"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
