import { cookies } from "next/headers";
import { NextResponse } from "next/server";

// POST /api/auth/keep — כותב מחדש את עוגיית הכניסה מהשרת.
//
// הדפדפן מחדש את הכניסה לבד כשהדוכן נשאר פתוח, וספארי באייפון מוחק אחרי 7
// ימים עוגייה שג'אווהסקריפט כתב. ה-middleware מטפל בכל פתיחת דף, אבל מי
// שהשאירו לשונית פתוחה ולא חזרו שבוע היו מתנתקים. הדשבורד קורא לכאן אחרי
// כל חידוש. לא בודק ולא משנה את הערך: עוגייה לא תקפה נשארת לא תקפה.
export async function POST() {
  const jar = await cookies();
  for (const c of jar.getAll()) {
    if (!c.name.startsWith("sb-") || !c.name.includes("auth-token")) continue;
    jar.set(c.name, c.value, {
      path: "/", maxAge: 400 * 24 * 60 * 60, sameSite: "lax", httpOnly: false, secure: process.env.NODE_ENV === "production",
      ...(process.env.NEXT_PUBLIC_COOKIE_DOMAIN ? { domain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN } : {}),
    });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
