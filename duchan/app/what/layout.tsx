import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "מה זה דוכן? · חנות קטנה לילדים מהטלפון · duchan.app",
  description:
    "מה זה דוכן ואיך זה עובד: בונים חנות קטנה מהטלפון, מעלים מוצרים, שולחים לינק לחברים, ומקבלים הזמנות בוואטסאפ. מה אפשר למכור, כמה זה עולה ומה עם הבטיחות.",
  alternates: { canonical: "/what" },
};

export default function WhatLayout({ children }: { children: React.ReactNode }) {
  return children;
}
