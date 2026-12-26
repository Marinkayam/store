-- 0085 — כל הדוכנים בחיפוש לפי שם, וכל דוכן יכול לכבות.
--
-- מרינה, 12.2026: "שתמיד יהיה אפשר להיות נגיש" → "כל הדוכנים בחיפוש", "אבל
-- יופיעו רק אם מחפשים". stores.searchable: null או true = מופיע, false = כבוי.
-- אין שינוי בנתונים: רק המשמעות של null (בקוד) והאינדקס.
drop index if exists stores_searchable_idx;
create index if not exists stores_name_search_idx on stores (display_name) where searchable is distinct from false;
comment on column stores.searchable is 'מופיע בחיפוש דוכנים לפי שם. null/true = כן, false = כיבו (0085)';
