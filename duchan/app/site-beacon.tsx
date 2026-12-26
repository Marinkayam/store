"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { detectSource } from "@/lib/stats";

/**
 * סופר כניסות לדפי השיווק (0083): מאיפה הגיעו, וכמה התחילו לבנות דוכן.
 * רק מונים. מקור ההגעה והדפים שכבר נספרו נשמרים ללשונית בלבד (sessionStorage).
 */
const KEY = "duchan-site";
export default function SiteBeacon({ pages, build }: { pages: string[]; build: string }) {
  const path = usePathname();
  useEffect(() => {
    if (!path || navigator.webdriver && !window.location.search.includes("beacon")) return;
    const isBuild = path === build;
    if (!isBuild && !pages.includes(path)) return;
    let s: { src: string; seen: string[] } | null = null;
    try { s = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { s = null; }
    const first = !s;
    if (!s) {
      const src = detectSource(navigator.userAgent, document.referrer, location.hostname);
      s = { src: src === "stall" ? "whatsapp_or_direct" : src, seen: [] };
    }
    if (s.seen.includes(path)) return;
    s.seen.push(path);
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { return; /* בלי זיכרון ללשונית היינו סופרים כל רענון */ }
    const body = JSON.stringify({ page: path, src: s.src, land: first });
    if (!navigator.sendBeacon?.("/api/visit", new Blob([body], { type: "application/json" }))) fetch("/api/visit", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  }, [path, pages, build]);
  return null;
}
