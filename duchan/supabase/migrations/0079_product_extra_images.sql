-- 0079: עוד תמונות למוצר (עד 4, נוסף לתמונה הראשית).
--
-- מרינה, 12.2026: "כמה תמונות למוצר אחד". התמונה הראשית נשארת image_key
-- (רשת, קופה, טיקטוק). כאן רק מפתחות R2 נוספים, באותה תיקייה
-- {storeId}/products/, וכל אחד עבר קנבס בדפדפן כמו הראשית (EXIF).
-- רק מוסיף עמודה nullable.
alter table products add column if not exists extra_images text[];
comment on column products.extra_images is
  'תמונות נוספות למוצר (0079), עד 4, מפתחות R2 מתחת ל-{storeId}/products/. הראשית נשארת image_key';
