-- 0084 — לחפש דוכן לפי שם.
--
-- מרינה, 12.2026: "תוסיף גם בדוכן אופציה לחפש דוכנים לפי שם, ותן תוצאות של דוכנים".
--
-- searchable: true = הדוכן מופיע בחיפוש לפי שם ב-duchan.app/find.
--             null או false = לא מופיע. זה המצב של כל הדוכנים הקיימים:
--             להורים הובטח שמגיעים לדוכן רק עם לינק או מילת קוד.
-- הדלקה עוברת בשרת (/api/stores/searchable), עם סימון שההורים יודעים.
-- תוספתית בלבד: עמודה nullable אחת.
alter table stores add column if not exists searchable boolean;
comment on column stores.searchable is 'מופיע בחיפוש דוכנים לפי שם. null/false = לא (0084)';
create index if not exists stores_searchable_idx on stores (display_name) where searchable;
