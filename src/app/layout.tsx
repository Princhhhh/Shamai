import type { Metadata } from "next";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "ניתוח שוק חכם לנכסים | Madland.ai",
  description: "קבל ניתוח שוק מבוסס נתונים לכל נכס בישראל — חינם",
  openGraph: {
    title: "ניתוח שוק חכם לנכסים | Madland.ai",
    description: "קבל ניתוח שוק מבוסס נתונים לכל נכס בישראל — חינם",
    locale: "he_IL",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl">
      <body className="font-assistant antialiased bg-background text-foreground">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
