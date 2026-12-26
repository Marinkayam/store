import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * אישור קצר (15 דקות) שהמספר אומת עכשיו, כדי לחבר את החשבון הנוכחי לחשבון של
 * המספר. נוצר רק אחרי קוד נכון, ותקף רק לזוג החשבונות הזה.
 */
const sign = (body: string) => createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(`link:${body}`).digest("base64url");
export function linkToken(from: string, to: string): string {
  const body = `${from}.${to}.${Date.now() + 15 * 60_000}`;
  return `${body}.${sign(body)}`;
}
export function readLinkToken(token: string): { from: string; to: string } | null {
  const [from, to, exp, sig] = token.split(".");
  if (!sig || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const want = Buffer.from(sign(`${from}.${to}.${exp}`)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) && Number(exp) > Date.now() ? { from, to } : null;
}
