"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseUrl } from "./url";

/* בקשה שנתקעת בלי תשובה (קליטה חלשה) הייתה משאירה כפתור על "שומרים…" לנצח.
   אחרי 25 שניות היא נכשלת, והמסך אומר שאפשר לנסות שוב. */
const LIMIT = 25_000;
const limited: typeof fetch = (input, init) => {
  if (init?.signal || typeof AbortController === "undefined") return fetch(input, init);
  const c = new AbortController();
  const t = setTimeout(() => c.abort(new DOMException("timeout", "TimeoutError")), LIMIT);
  return fetch(input, { ...init, signal: c.signal }).finally(() => clearTimeout(t));
};

export function supabaseBrowser() {
  return createBrowserClient(
    supabaseUrl(),
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { fetch: limited } }
  );
}
