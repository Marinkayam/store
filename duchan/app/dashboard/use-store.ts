"use client";

import { useCallback, useEffect, useState } from "react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import { LOAD_AGAIN, loadFailed, withLimit } from "@/lib/load-failed";
import type { Store } from "@/lib/types";

/**
 * הדוכן שעובדים עליו עכשיו. RLS מסנן: דוכנים שאני ראש שלהם, ומאז 0057 גם
 * דוכנים שאני שותף/ה בהם.
 *
 * מי שיש לו/ה יותר מדוכן אחד בוחר/ת בראש הדשבורד (StoreSwitcher), והבחירה
 * נשמרת בטלפון. בלי בחירה — הדוכן הראשון שנפתח, כמו תמיד.
 */
export const STORE_PICK_KEY = "duchan-store-id";

export type StoreRole = "owner" | "partner";

export function pickStore(id: string) {
  try {
    localStorage.setItem(STORE_PICK_KEY, id);
  } catch {}
}

/* כמה רכיבים באותו מסך קוראים ל-useStore יחד: בקשה אחת לכולם, ואם היא
   נכשלת היא נכשלת לכולם, בלי מסך שחצי ממנו נטען. */
let inflight: Promise<{ list: Store[]; me: string | null }> | null = null;
function fetchStores() {
  inflight ??= withLimit(
    (async () => {
      const supa = supabaseBrowser();
      const [{ data, error }, { data: auth, error: authError }] = await Promise.all([
        supa.from("stores").select("*").order("created_at", { ascending: true }),
        // מהטלפון ולא מהשרת: "של מי הדוכן" הוא תצוגה בלבד, ה-RLS הוא שמגן
        supa.auth.getSession(),
      ]);
      if (error) throw new Error(error.message);
      // הכניסה לא חודשה כי אין רשת: זו תקלה, לא "לא מחוברים"
      if (!auth.session && isAuthRetryableFetchError(authError)) throw new Error("auth-unreachable");
      return { list: (data as Store[] | null) ?? [], me: auth.session?.user.id ?? null };
    })()
  ).finally(() => {
    inflight = null;
  });
  return inflight;
}

export function useStore() {
  const [store, setStore] = useState<Store | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [role, setRole] = useState<StoreRole | null>(null);
  const [loading, setLoading] = useState(true);
  /** לא נטען (רשת, שרת). loading נשאר true, כדי ששום מסך לא יחשוב ש"אין דוכן" */
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    fetchStores().then(
      ({ list, me }) => {
        /* הכניסה פגה בזמן שהמסך היה פתוח: בלי משתמש המסד מחזיר רשימה ריקה,
           וזה נראה כמו "אין דוכן". הולכים להיכנס שוב, וחוזרים לאותו מסך. */
        if (!me && /^\/(dashboard|activate)/.test(window.location.pathname)) {
          window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        let picked: string | null = null;
        try {
          picked = localStorage.getItem(STORE_PICK_KEY);
        } catch {}
        // בחירה שכבר לא קיימת (יצאתי מהדוכן, הוציאו אותי) — חוזרים לראשון
        const s = list.find((x) => x.id === picked) ?? list[0] ?? null;
        setStores(list);
        setStore(s);
        setRole(s ? (s.owner_id === me ? "owner" : "partner") : null);
        setLoading(false);
      },
      (e: Error) => {
        setFailed(true);
        loadFailed("stores", e.message);
      }
    );
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(LOAD_AGAIN, load);
    return () => window.removeEventListener(LOAD_AGAIN, load);
  }, [load]);

  return { store, setStore, stores, role, loading, failed };
}

export function confettiBurst(x: number, y: number) {
  const cols = ["#FF6FA5", "#6FF0BC", "#FFC53D", "#7CA9F5", "#C77DFF"];
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("div");
    s.className = "confetti";
    s.style.background = cols[i % cols.length];
    s.style.left = `${x + (Math.random() * 50 - 25)}px`;
    s.style.top = `${y}px`;
    s.style.animationDelay = `${Math.random() * 0.12}s`;
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1100);
  }
}
