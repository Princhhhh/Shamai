"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import FullReport from "@/components/FullReport";
import type { ReportData } from "@/lib/utils";

export default function ReportPage() {
  const params = useParams();
  const id = params.id as string;
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/report/${id}`)
      .then((res) => {
        if (res.status === 404) {
          setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) setReport(data as ReportData);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-500 text-sm">טוען את הדוח...</p>
        </div>
      </div>
    );
  }

  if (notFound || !report) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center px-4">
        <div className="text-center space-y-4">
          <p className="text-4xl">🔍</p>
          <h1 className="text-xl font-bold text-slate-900">הדוח לא נמצא</h1>
          <p className="text-slate-500 text-sm">
            הדוח אינו זמין או שפג תוקפו. דוחות נשמרים למשך שעה.
          </p>
          <a
            href="/"
            className="inline-block mt-4 bg-blue-600 text-white rounded-lg px-6 py-3 text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            צור דוח חדש
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-6">
      <div className="text-center mb-6">
        <a
          href="/"
          className="inline-block text-2xl font-black text-slate-900 tracking-tight"
        >
          Mad<span className="text-blue-600">land</span>
          <span className="text-slate-400">.ai</span>
        </a>
        <p className="text-slate-500 text-xs mt-1">
          ניתוח שוק נדל&quot;ן מבוסס בינה מלאכותית
        </p>
      </div>
      <FullReport report={report} />
    </div>
  );
}
