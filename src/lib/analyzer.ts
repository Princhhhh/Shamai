import { z } from "zod";
import path from "path";
import type {
  PropertyFormData,
  Transaction,
  PriceStats,
  HousingPriceIndex,
  LocalityData,
  PlanningData,
  NearbyAmenities,
  AnalysisResult,
} from "./utils";
import type { DeterministicEstimate } from "./pricingEngine";

/**
 * Call the Anthropic API via a child process (anthropic-runner.js) to bypass
 * Next.js dev-mode global fetch patching that causes TLS connection failures.
 */
async function callAnthropicViaChildProcess(systemPrompt: string, userPrompt: string): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { spawnSync } = require("child_process");
  const apiKey = process.env.MADLAND_ANTHROPIC_KEY;
  if (!apiKey) throw new Error("MADLAND_ANTHROPIC_KEY is not set");

  const runnerPath = path.join(process.cwd(), "src/lib/anthropic-runner.js");
  const input = JSON.stringify({ apiKey, systemPrompt, userPrompt, model: "claude-sonnet-4-5" });

  const result = spawnSync(process.execPath, [runnerPath], {
    input,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 20, // 20 MB
    timeout: 150_000,
  });

  if (result.error) throw new Error(`Runner process error: ${result.error.message}`);
  if (result.status !== 0) {
    const errMsg = result.stderr ? result.stderr.slice(0, 500) : "unknown error";
    throw new Error(`Runner exited with code ${result.status}: ${errMsg}`);
  }

  const parsed = JSON.parse(result.stdout) as { text?: string; error?: string };
  if (parsed.error) throw new Error(`Anthropic API error: ${parsed.error}`);
  if (!parsed.text) throw new Error("Runner returned no text");
  return parsed.text;
}

const ComparableSchema = z.object({
  address: z.string(),
  price: z.number(),
  sqm: z.number(),
  rooms: z.number(),
  floor: z.number().nullable().optional(),
  date: z.string(),
  dealType: z.string().optional(),
  pricePerSqm: z.number().nullable().optional(),
  adjustmentNote: z.string().optional(),
});

const AnalysisResultSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  priceRange: z.object({
    low: z.number(),
    mid: z.number(),
    high: z.number(),
    explanation: z.string(),
  }),
  pricePerSqm: z.object({
    value: z.number(),
    vsAreaAverage: z.number(),
    explanation: z.string(),
  }),
  priceTrend: z.object({
    direction: z.enum(["up", "down", "stable"]),
    percentage12m: z.number(),
    explanation: z.string(),
  }),
  plusFactors: z.array(
    z.object({
      factor: z.string(),
      impact: z.string(),
      explanation: z.string(),
    })
  ),
  minusFactors: z.array(
    z.object({
      factor: z.string(),
      impact: z.string(),
      explanation: z.string(),
    })
  ),
  valuationMethod: z.string().optional(),
  planningInsight: z.string(),
  bettermentLevyNote: z.string().optional(),
  neighborhoodProfile: z.string(),
  neighborhoodBorders: z.string().optional(),
  investmentPotential: z.string().optional(),
  assumptionsList: z.array(z.string()).optional(),
  confidenceLevel: z.enum(["high", "medium", "low"]),
  confidenceReason: z.string(),
  dataQuality: z.string(),
  callToAction: z.string(),
  keyWarnings: z.array(z.string()),
  disclaimer: z.string(),
  comparables: z.array(ComparableSchema),
});

/**
 * Repair JSON where Hebrew gershayim (ASCII ") appear unescaped inside string values.
 * Scans character-by-character, tracking string context, and escapes bare " inside strings.
 */
function repairJsonQuotes(text: string): string {
  const out: string[] = [];
  let inString = false;
  let escaped = false;
  // Track whether current position is a JSON key or value quote start
  // We need to decide if a " is a string delimiter or an embedded quote.
  // Heuristic: if we encounter " while inString=true and escaped=false,
  // check if the next non-whitespace char is : , } ] — if not, it's an embedded quote.
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escaped) {
      out.push(ch);
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      out.push(ch);
      escaped = true;
      continue;
    }
    if (ch === '"') {
      if (!inString) {
        inString = true;
        out.push(ch);
      } else {
        // Check if this quote closes the string: next non-space should be : , } ]
        let j = i + 1;
        while (j < text.length && (text[j] === " " || text[j] === "\t" || text[j] === "\n" || text[j] === "\r")) j++;
        const next = text[j];
        if (next === ":" || next === "," || next === "}" || next === "]" || j >= text.length) {
          // This is the closing quote
          inString = false;
          out.push(ch);
        } else {
          // This is an embedded quote (Hebrew gershayim) — escape it
          out.push('\\"');
        }
      }
      continue;
    }
    out.push(ch);
  }
  return out.join("");
}

export async function analyzeProperty(input: {
  propertyData: PropertyFormData;
  transactions: Transaction[];
  priceStats: PriceStats;
  priceIndex: HousingPriceIndex;
  localityData: LocalityData;
  planningData: PlanningData;
  amenities: NearbyAmenities;
  neighborhood?: string;
  deterministicEstimate?: DeterministicEstimate;
}): Promise<AnalysisResult> {
  const {
    propertyData,
    transactions,
    priceStats,
    priceIndex,
    localityData,
    planningData,
    amenities,
    neighborhood,
    deterministicEstimate,
  } = input;

  const isAgricultural = ["נחלה", "משק חקלאי"].includes(propertyData.propertyType);
  const isPlot = ["בית פרטי", "קוטג'"].includes(propertyData.propertyType) && (propertyData.plotSize || 0) > 0;

  // Build deterministic constraint block for system prompt
  const deterministicBlock = deterministicEstimate?.isReliable
    ? `\n\n${deterministicEstimate.constraintText}\n`
    : deterministicEstimate
    ? `\n\nנתוני שוק (אמינות נמוכה): ${deterministicEstimate.constraintText}\n`
    : "";

  const systemPrompt = `אתה מומחה שוק נדלן ישראלי עם 20 שנות ניסיון. תפקידך לכתוב ניתוח שוק מקיף שמרגיש כמו חוות דעת מקצועית אמיתית — מדויק, אמין ומובנה כמו שמאויות מקצועיות, אך בשפה הנגישה לאדם שאינו מומחה.${deterministicBlock}

כלל יסוד: המחיר נגזר מנתוני עסקאות אמיתיות — לא מהנחות של בינה מלאכותית ולא מנתוני אימון ישנים. אם קיבלת עוגן מחיר דטרמיניסטי למעלה, שמור אותו. תפקידך לנתח, להסביר ולהוסיף הקשר — לא לחשב מחיר מחדש.

סגנון ומבנה כמו שמאות מקצועית:
1. כתוב בגוף שני: "הנכס שלך", "כדאי שתדע"
2. ציין שיטת ההערכה בצורה מקצועית: "שיטת ההשוואה נבחרה כיוון ש..."
3. לכל עסקת השוואה ציין בקצרה מה ההתאמה ביחס לנכס (לדוגמה: "קומה גבוהה יותר, ללא חניה, שטח דומה")
4. תאר את השכונה בצורה גיאוגרפית: גבולות, אופי, מרחק מצירים מרכזיים, אוכלוסייה
5. כלול הנחות ומגבלות ברורות — בסיס הבדיקה הפיזי, הסתמכות על מסמכים, תנאי שוק נוכחיים
6. כשיש התחדשות עירונית או מגרש — ציין היטל השבחה כשורת מידע
${isAgricultural ? `7. נחלה/משק חקלאי: ציין זכויות בר-רשות, החלטות מינהל מקרקעי ישראל, אפשרות הפרדת מגרש מגורים, שימושים חקלאיים מותרים לפי התוכניות` : ""}

חוקים טכניים:
- אל תשתמש במילים: שומה, חוות דעת, הערכה שמאית
- השתמש ב: ניתוח שוק, מחיר ייחוס, טווח שוק
- ציין אי-ודאות בכנות כשיש מעט עסקאות
- החזר JSON בלבד, ללא backticks
- חשוב מאוד: אל תשתמש ב-" (גרשיים ASCII) בתוך ערכי JSON — במקום תמ"א כתוב תמא, במקום מ"ר כתוב מר, במקום הלמ"ס כתוב הלמס. גרשיים שוברים את ה-JSON`;

  const userPrompt = buildUserPrompt(
    propertyData,
    transactions,
    priceStats,
    priceIndex,
    localityData,
    planningData,
    amenities,
    neighborhood,
    deterministicEstimate
  );

  const rawText = await callAnthropicViaChildProcess(systemPrompt, userPrompt);

  // Parse JSON — strip potential markdown fences
  let jsonText = rawText.trim();
  // Remove markdown code fences if present
  jsonText = jsonText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  // Extract just the JSON object if there's surrounding text
  const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
  if (jsonMatch) jsonText = jsonMatch[0];

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e) {
    // Log context around the error position to diagnose
    const posMatch = String(e).match(/position (\d+)/);
    if (posMatch) {
      const pos = parseInt(posMatch[1]);
      console.error("JSON error context:", jsonText.slice(Math.max(0, pos - 80), pos + 80));
    }
    console.error("JSON parse error, raw text length:", jsonText.length);
    // Attempt repair: escape Hebrew gershayim (") inside JSON string values
    // Strategy: scan char-by-char, track if we're inside a string, escape bare " inside strings
    const repaired = repairJsonQuotes(jsonText)
      // Also remove trailing commas
      .replace(/,(\s*[}\]])/g, "$1");
    try {
      parsed = JSON.parse(repaired);
      console.log("JSON repaired successfully");
    } catch {
      console.error("Repair failed too. Parse error:", e);
      throw new Error("Claude returned invalid JSON");
    }
  }
  return AnalysisResultSchema.parse(parsed) as AnalysisResult;
}

function buildUserPrompt(
  p: PropertyFormData,
  transactions: Transaction[],
  stats: PriceStats,
  index: HousingPriceIndex,
  locality: LocalityData,
  planning: PlanningData,
  amenities: NearbyAmenities,
  neighborhood?: string,
  deterministicEstimate?: DeterministicEstimate
): string {
  const isPlot = ["בית פרטי", "קוטג'"].includes(p.propertyType) && (p.plotSize || 0) > 0;

  // Only show transactions that have real sqm data (sqm > 0) — don't show empty data
  const realTransactions = transactions.filter((t) => t.sqm > 0 && t.price > 0);
  const topTransactions = realTransactions.slice(0, 10).map((t) => ({
    כתובת: t.address,
    מחיר: `${(t.price / 1_000_000).toFixed(2)} מיליון ₪`,
    "מר": t.sqm,
    חדרים: t.rooms,
    קומה: t.floor || "לא ידוע",
    תאריך: t.date,
    "שח למר": t.pricePerSqm?.toLocaleString("he-IL") || "לא ידוע",
  }));

  const hasNoRealData = stats.count === 0 || realTransactions.length === 0;
  const hasEnoughForComparables = realTransactions.length >= 3;

  return `נתחו את הנכס הבא:

## פרטי הנכס
- כתובת: ${p.address}
${neighborhood ? `- שכונה: ${neighborhood}` : ""}
${p.gush ? `- גוש: ${p.gush}${p.helka ? ` | חלקה: ${p.helka}` : ""}` : ""}
- סוג: ${p.propertyType}
- מטרה: ${p.purpose}
- חדרים: ${p.rooms}
- שטח ברוטו: ${p.sqm} מר
${p.plotSize ? `- שטח מגרש: ${p.plotSize} דונם` : ""}
${p.floor != null ? `- קומה: ${p.floor} מתוך ${p.totalFloors || "לא ידוע"}` : ""}
${p.buildYear ? `- שנת בנייה: ${p.buildYear}` : ""}
${p.condition ? `- מצב: ${p.condition}` : ""}
${p.parking ? `- חניה: ${p.parking}` : ""}
${p.elevator != null ? `- מעלית: ${p.elevator ? "כן" : "לא"}` : ""}
${p.storage != null ? `- מחסן: ${p.storage ? "כן" : "לא"}` : ""}
${p.balcony ? `- מרפסת: ${p.balcony}` : ""}
${p.safeRoom != null ? `- ממד: ${p.safeRoom ? "כן" : "לא"}` : ""}
${p.view ? `- נוף: ${p.view}` : ""}
${p.notes ? `- הערות: ${p.notes}` : ""}

## נתוני עסקאות (${realTransactions.length} עסקאות עם נתוני שטח מלאים${stats.count > realTransactions.length ? `, ${stats.count} סה"כ` : ""}, ${stats.count > 0 ? `${new Date(stats.dateRange.from).getFullYear()}–${new Date(stats.dateRange.to).getFullYear()}` : "אין נתונים"})
${stats.pricePerSqm > 0 ? `- מחיר חציוני למר: ${stats.pricePerSqm.toLocaleString("he-IL")} שח` : "- מחיר למר: לא זמין"}
${stats.median > 0 ? `- מחיר חציוני כולל: ${(stats.median / 1_000_000).toFixed(2)} מיליון שח` : ""}
${stats.p25 > 0 ? `- אחוזון 25: ${(stats.p25 / 1_000_000).toFixed(2)} מיליון שח` : ""}
${stats.p75 > 0 ? `- אחוזון 75: ${(stats.p75 / 1_000_000).toFixed(2)} מיליון שח` : ""}

### עסקאות אחרונות (להשתמש רק בהן ל-comparables):
${topTransactions.length > 0 ? JSON.stringify(topTransactions, null, 2) : "אין עסקאות עם נתוני שטח מלאים"}

## מדד מחירי דיור
- שינוי 12 חודשים: ${index.changePercent12m}%
- שינוי 24 חודשים: ${index.changePercent24m}%

## נתוני יישוב
- אוכלוסייה: ${locality.population.toLocaleString("he-IL")}
- מדד סוציו-אקונומי: ${locality.socialEconomicIndex}/10
- אשכול סוציו-אקונומי: ${locality.socialEconomicCluster}/10

## נתוני תכנון
- התחדשות עירונית: ${planning.hasUrbanRenewal ? `כן — ${planning.urbanRenewalType}` : "לא נמצאה"}
${planning.buildingRights ? `- זכויות בנייה: ${planning.buildingRights}` : ""}
- תכניות פעילות: ${planning.activePlans.length > 0 ? planning.activePlans.map(pl => pl.name + (pl.status ? ` (${pl.status})` : "")).join(", ") : "לא נמצאו"}
${(planning.nearbyTransit ?? []).length > 0 ? `- תשתיות תחבורה בסביבה: ${(planning.nearbyTransit ?? []).join(", ")}` : ""}
${p.propertyType === "נחלה" || p.propertyType === "משק חקלאי" ? `
## הנחיות מיוחדות לנחלה/משק חקלאי
- ציין בplanningInsight: זכויות בר-רשות, אפשרות הסדרת חוזה עם מינהל מקרקעי ישראל, החלטה 979/1155 בדבר הפרדת מגרש מגורים (עד 2.5 דונם), שימושים מותרים (תיירות כפרית, אחסנה, תעשייה קלה)
- bettermentLevyNote: אם יש שינוי ייעוד או הסדרה עתידית — ציין אומדן חשיפה להיטל` : ""}
${isPlot ? `
## הנחיות מיוחדות למגרש עם שטח
- planningInsight: ציין אחוזי בנייה, מספר קומות מותר, מינימום מגרש, אפשרות פיצול, האם ניתן להוסיף יחידת דיור נוספת
- bettermentLevyNote: ציין חשיפה להיטל השבחה בגין ניצול זכויות בנייה` : ""}

## שירותים בסביבה (1 ק"מ)
- בתי ספר: ${amenities.schools.length}${amenities.schools.length > 0 ? ` (קרוב: ${amenities.schools[0].name}, ${amenities.schools[0].distance} מ')` : ""}
- תחנות רכבת: ${amenities.trainStations.length}${amenities.trainStations.length > 0 ? ` (קרוב: ${amenities.trainStations[0].name})` : ""}
- עצרות אוטובוס בטווח 500 מ': ${amenities.busStops}
- קניות: ${amenities.shopping.length > 0 ? amenities.shopping[0].name : "אין"}
- פארקים: ${amenities.parks.length}

## הנחיות לפלט
החזר JSON בדיוק בפורמט הבא (בלבד, ללא טקסט אחר):
{
  "headline": "משפט אחד מסכם מושך תשומת לב",
  "summary": "2-3 משפטי פתיחה",
  "priceRange": { "low": מספר, "mid": מספר, "high": מספר, "explanation": "הסבר קצר על בסיס מה חושב הטווח" },
  "pricePerSqm": { "value": מספר, "vsAreaAverage": מספר_אחוז, "explanation": "השוואה לממוצע האזור" },
  "priceTrend": { "direction": "up"|"down"|"stable", "percentage12m": מספר, "explanation": "הסבר מגמה" },
  "valuationMethod": "פסקה אחת: שיטת ההשוואה נבחרה כיוון ש... על בסיס X עסקאות שנמצאו... מחיר הייחוס נגזר מממוצע משוקלל של...",
  "plusFactors": [{ "factor": "שם", "impact": "השפעה כספית", "explanation": "הסבר" }],
  "minusFactors": [{ "factor": "שם", "impact": "השפעה כספית", "explanation": "הסבר" }],
  "planningInsight": "ניתוח תכנוני מפורט — תוכניות חלות, זכויות בנייה, מה מותר",
  "bettermentLevyNote": "אם רלוונטי (התחדשות עירונית / מגרש): הערה על היטל השבחה — אחרת השמט שדה זה",
  "neighborhoodProfile": "תיאור אופי השכונה, אוכלוסייה, מצב תחזוקתי",
  "neighborhoodBorders": "השכונה גובלת: מצפון ב..., מדרום ב..., ממזרח ב..., ממערב ב...",
  ${p.purpose === "משקיע" ? '"investmentPotential": "תשואה משוערת ופוטנציאל השקעה",' : ""}
  "assumptionsList": [
    "הבדיקה מבוססת על נתונים שהוזנו ידנית ולא על ביקור פיזי בנכס",
    "המצב המשפטי של הנכס הניח כי לא קיימים עיקולים, שעבודים או הגבלות לא ידועים",
    "נתוני העסקאות מתייחסים לתקופה האחרונה ועשויים להשתנות",
    "תנאי השוק מוצגים ביחס לנתוני הלמ"ס הלאומיים ולא נתוני עיר ספציפית"
  ],
  "confidenceLevel": "high"|"medium"|"low",
  "confidenceReason": "הסבר לרמת ביטחון",
  "dataQuality": "כמה עסקאות נמצאו ומה המשמעות",
  "callToAction": "פסקה אחת מותאמת אישית לאזור שמזמינה לקבל ייעוץ מומחה",
  "keyWarnings": ["אזהרה 1"],
  "disclaimer": "ניתוח זה מבוסס על נתוני שוק ומוצג לצרכי מידע בלבד. אינו מהווה חוות דעת שמאית, שומה מקצועית או ייעוץ משפטי. לצרכים משפטיים, מיסוי ומשכנתא יש לפנות לשמאי מקרקעין מוסמך.",
  "comparables": [
    { "address": "רחוב דוגמא 5, עיר", "price": 2500000, "sqm": 70, "rooms": 3, "floor": 2, "date": "2024-11-15", "dealType": "מכירה", "pricePerSqm": 35714, "adjustmentNote": "שטח דומה, קומה גבוהה יותר (+), ללא חניה (-)" },
    { "address": "רחוב אחר 12, עיר", "price": 1950000, "sqm": 55, "rooms": 2, "floor": 1, "date": "2025-01-08", "dealType": "מכירה", "pricePerSqm": 35454, "adjustmentNote": "שטח קטן יותר, מצב טוב, עסקה ישנה יותר" }
  ]
}

חוקים ל-comparables:
${hasEnoughForComparables
  ? `- השתמש אך ורק בעסקאות שסופקו בסעיף "עסקאות אחרונות" למעלה — אל תמציא עסקאות
- בחר עד 6 עסקאות הדומות ביותר (חדרים ±1, שטח ±20%)
- אם יש פחות מ-6 עסקאות מתאימות — כלול כמה שיש, לא יותר
- כתובות: כפי שמופיע בנתונים שסופקו — אל תשנה`
  : `- אין עסקאות אמיתיות — השאר את מערך comparables ריק לחלוטין: "comparables": []
- אל תמציא עסקאות בשום מקרה — גם לא כ"דוגמאות" או "מדגמיות"
- ציין ב-dataQuality: "לא נמצאו עסקאות השוואה אמיתיות לאזור זה"`}
- כל המספרים חייבים להיות numbers בלבד (לא מחרוזות)
- floor יכול להיות null אם לא ידוע
- pricePerSqm = price חלקי sqm (מספר שלם)
- adjustmentNote: משפט קצר (עד 10 מילים) המסביר מה שונה בעסקה זו לעומת הנכס הנדון — קומה, מצב, חניה, שטח, גיל.

${deterministicEstimate?.isReliable
  ? `תזכורת אחרונה לפני הפלט: priceRange.mid = ${(deterministicEstimate.midPrice / 1_000_000).toFixed(2)} מיליון ₪ (±10%). זה לא משא ומתן.`
  : !deterministicEstimate
  ? `אזהרה: אין נתוני שוק אמיתיים. השתמש ב-confidenceLevel = "low" וציין את העדר הנתונים ב-confidenceReason.`
  : ""}`.trim();
}
