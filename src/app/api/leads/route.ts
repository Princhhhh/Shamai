import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import { getReport } from "@/lib/storage";
import { markLeadCaptured } from "@/lib/storage";

const LeadSchema = z.object({
  reportId: z.string().min(1),
  name: z.string().min(2, "שם חייב להכיל לפחות 2 תווים"),
  phone: z
    .string()
    .regex(/^0(5[0-9]|7[0-9])-?\d{7}$/, "מספר טלפון ישראלי לא תקין"),
  consent: z.literal(true, { message: "יש לאשר קבלת מידע" }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { reportId, name, phone } = LeadSchema.parse(body);

    const report = await getReport(reportId);
    const address = report?.propertyData?.address ?? "לא ידוע";

    // Send email
    await sendLeadEmail({ name, phone, address, reportId });

    // Mark lead captured in storage
    await markLeadCaptured(reportId);

    return NextResponse.json({ success: true, reportId });
  } catch (err) {
    console.error("Lead error:", err);
    const message =
      err instanceof z.ZodError
        ? err.issues[0].message
        : "אירעה שגיאה בשמירת הפרטים. אנא נסה שוב.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

async function sendLeadEmail(params: {
  name: string;
  phone: string;
  address: string;
  reportId: string;
}) {
  const { name, phone, address, reportId } = params;

  // Skip email if SMTP not configured
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.log(
      `[Lead] ${name} | ${phone} | ${address} | report: ${reportId}`
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const reportUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/report/${reportId}`;
  const now = new Date().toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: process.env.LEAD_EMAIL,
    subject: `ליד חדש מ-Madland.ai — ${name} — ${address}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color: #1a1a2e;">ליד חדש מניתוח הנכסים</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px; background: #f5f5f5; font-weight: bold;">שם:</td><td style="padding: 8px;">${name}</td></tr>
          <tr><td style="padding: 8px; background: #f5f5f5; font-weight: bold;">טלפון:</td><td style="padding: 8px;"><a href="tel:${phone}">${phone}</a></td></tr>
          <tr><td style="padding: 8px; background: #f5f5f5; font-weight: bold;">נכס:</td><td style="padding: 8px;">${address}</td></tr>
          <tr><td style="padding: 8px; background: #f5f5f5; font-weight: bold;">מועד:</td><td style="padding: 8px;">${now}</td></tr>
        </table>
        <p style="margin-top: 20px;">
          <a href="${reportUrl}" style="background: #1a1a2e; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
            צפה בדוח המלא
          </a>
        </p>
      </div>
    `,
  });
}
