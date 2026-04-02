import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";

const FeedbackSchema = z.object({
  reportId: z.string().min(1),
  section: z.string().min(1),
  correction: z.string().min(5, "אנא כתוב לפחות 5 תווים"),
  contactEmail: z.string().email().optional().or(z.literal("")),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = FeedbackSchema.parse(body);

    const leadEmail = process.env.LEAD_EMAIL;

    if (leadEmail && process.env.SMTP_HOST) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || "587"),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: leadEmail,
        subject: `[Madland.ai] תיקון דוח ${data.reportId}`,
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif;">
            <h2>תיקון לדוח ${data.reportId}</h2>
            <p><strong>קטגוריה:</strong> ${data.section}</p>
            <p><strong>תיקון:</strong></p>
            <blockquote style="background: #f5f5f5; padding: 12px; border-radius: 4px;">
              ${data.correction}
            </blockquote>
            ${data.contactEmail ? `<p><strong>דוא"ל ליצירת קשר:</strong> ${data.contactEmail}</p>` : ""}
            <p style="color: #888; font-size: 12px;">
              <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/report/${data.reportId}">
                קישור לדוח
              </a>
            </p>
          </div>
        `,
      });
    } else {
      console.log("[Feedback]", JSON.stringify(data, null, 2));
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Feedback error:", err);
    const message =
      err instanceof z.ZodError
        ? "נתוני הטופס שגויים"
        : "אירעה שגיאה. אנא נסה שוב.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
