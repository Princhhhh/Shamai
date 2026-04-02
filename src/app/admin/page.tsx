import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAllReports } from "@/lib/storage";
import { formatILS } from "@/lib/utils";

function isAuthenticated(): boolean {
  const cookieStore = cookies();
  const token = cookieStore.get("madland-admin")?.value;
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return false;
  return token === password;
}

export default async function AdminPage() {
  if (!isAuthenticated()) {
    redirect("/admin/login");
  }

  const reports = await getAllReports();

  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

  const todayCount = reports.filter((r) => r.createdAt > oneDayAgo).length;
  const weekCount = reports.filter((r) => r.createdAt > oneWeekAgo).length;
  const totalLeads = reports.filter((r) => r.hasLead).length;
  const conversionRate =
    reports.length > 0
      ? ((totalLeads / reports.length) * 100).toFixed(1)
      : "0";

  return (
    <main dir="rtl" className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold">Madland.ai — דוח ניהול</h1>
          <a
            href="/admin/logout"
            className="text-sm text-muted-foreground underline"
          >
            התנתק
          </a>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <StatCard label="סה״כ דוחות" value={reports.length} />
          <StatCard label="היום" value={todayCount} />
          <StatCard label="השבוע" value={weekCount} />
          <StatCard label="המרת לידים" value={`${conversionRate}%`} />
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">תאריך</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">עיר</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">סוג</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">חדרים</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">מחיר אמצע</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">ליד</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">דוח</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-gray-400">
                      אין דוחות עדיין
                    </td>
                  </tr>
                )}
                {reports.map((r) => (
                  <tr key={r.reportId} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleDateString("he-IL")}
                    </td>
                    <td className="px-4 py-3">{r.city || "—"}</td>
                    <td className="px-4 py-3">{r.propertyType || "—"}</td>
                    <td className="px-4 py-3">{r.rooms}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.priceMid ? formatILS(r.priceMid) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {r.hasLead ? (
                        <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                          ✓ ליד
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`/report/${r.reportId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 underline text-xs"
                      >
                        צפה
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-xl border shadow-sm p-4 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-gray-500 mt-1">{label}</div>
    </div>
  );
}
