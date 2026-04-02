import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center space-y-4">
        <p className="text-4xl">🔍</p>
        <h1 className="text-xl font-bold">הדוח לא נמצא</h1>
        <p className="text-muted-foreground text-sm">
          הדוח אולי פג תוקף (תוקף שעה) או שהקישור שגוי.
        </p>
        <Link href="/" className="inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors">
          חזור לדף הראשי
        </Link>
      </div>
    </div>
  );
}
