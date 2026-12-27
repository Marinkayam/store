/**
 * האם השגיאה אומרת "המיגרציה עוד לא רצה" (עמודה או פונקציה חסרה), או שזו
 * תקלה אמיתית (רשת, עומס). רק בראשונה נכון לנסות שוב בלי השדה החדש: בתקלה,
 * ניסיון חוזר עלול לשמור פעמיים, או לשמור בלי חלק מהפרטים ולא לומר.
 */
export function missingInDb(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  return ["42703", "42883", "PGRST202", "PGRST204", "42P01", "PGRST205"].includes(e.code ?? "") || /does not exist|schema cache|could not find the/i.test(e.message ?? "");
}
