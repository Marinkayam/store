import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // כל המדיה מוגשת מ-R2 דרך דומיין ציבורי; אין צורך באופטימיזציית תמונות של Next
    unoptimized: true,
  },
  // דף הנחיתה הפך לדף הבית (28.12.2026). לינקים שכבר נשלחו ל-/start ממשיכים לעבוד, עם ההפניה
  redirects: async () => [{ source: "/start", destination: "/", permanent: true }],
};

export default nextConfig;
