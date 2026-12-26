/** סימונים במכשיר בלבד. הקוד עצמו לעולם לא נשמר במכשיר. */
export const PIN_DEVICE_KEY = "duchan-has-pin";
/** שם הדוכן שנכנסו איתו במכשיר הזה */
export const NAME_DEVICE_KEY = "duchan-last-name";
export const PIN_LATER_KEY = "duchan-pin-later";

/** רק נתיב פנימי. "//evil.com" ו-"/\evil.com" הם כתובות חיצוניות בדפדפן. */
export function safeNext(raw: string | null | undefined): string {
  return raw && /^\/(?![/\\])/.test(raw) && !/[\\\n\r\t]/.test(raw) ? raw : "/dashboard";
}
