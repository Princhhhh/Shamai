"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  ResponsiveContainer,
} from "recharts";
import type { HousingPriceIndex } from "@/lib/utils";

interface Props {
  priceIndex: HousingPriceIndex;
  propertyMidPrice: number;
  propertyPricePerSqm: number;
}

const HEBREW_MONTHS: Record<string, string> = {
  "01": "ינו",
  "02": "פבר",
  "03": "מרץ",
  "04": "אפר",
  "05": "מאי",
  "06": "יונ",
  "07": "יול",
  "08": "אוג",
  "09": "ספט",
  "10": "אוק",
  "11": "נוב",
  "12": "דצמ",
};

function formatDate(dateStr: string): string {
  const [year, month] = dateStr.split("-");
  return `${HEBREW_MONTHS[month] || month} ${year.slice(2)}`;
}

export default function PriceTrendChart({ priceIndex }: Props) {
  const data = priceIndex.monthlyData.map((d) => ({
    date: formatDate(d.date),
    index: d.index,
    rawDate: d.date,
  }));

  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
        נתוני מגמה אינם זמינים
      </div>
    );
  }

  const latestIndex = data[data.length - 1];
  const minVal = Math.min(...data.map((d) => d.index)) * 0.99;
  const maxVal = Math.max(...data.map((d) => d.index)) * 1.01;

  const trendUp = priceIndex.changePercent12m > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">מדד מחירי דיור — 24 חודשים</span>
        <span
          className={`font-medium ${trendUp ? "text-green-600" : "text-red-600"}`}
        >
          {trendUp ? "▲" : "▼"} {Math.abs(priceIndex.changePercent12m)}% ב-12 חודשים
        </span>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "#888" }}
            interval={3}
          />
          <YAxis
            domain={[minVal, maxVal]}
            tick={{ fontSize: 10, fill: "#888" }}
            tickFormatter={(v) => v.toFixed(0)}
          />
          <Tooltip
            formatter={(value) => [Number(value).toFixed(2), "מדד"]}
            labelStyle={{ direction: "rtl" }}
          />
          <Line
            type="monotone"
            dataKey="index"
            stroke="#1a1a2e"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          {latestIndex && (
            <ReferenceDot
              x={latestIndex.date}
              y={latestIndex.index}
              r={5}
              fill="#1a1a2e"
              stroke="white"
              strokeWidth={2}
              label={{ value: "היום", position: "top", fontSize: 10 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
