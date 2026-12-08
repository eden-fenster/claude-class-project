# Bubble Shooter 🫧

משחק באבלס (Bubble Shooter) לדפדפן, כתוב ב-HTML, CSS ו-JavaScript נקיים, ללא תלויות.

## איך משחקים
- מכוונים עם העכבר (או האצבע במובייל) ולוחצים כדי לירות בועה.
- שלוש בועות או יותר באותו צבע שנוגעות זו בזו מתפוצצות.
- בועות שנשארות "תלויות באוויר" ללא חיבור לתקרה נופלות ומעניקות בונוס.
- כל כמה יריות שלא פוצצו כלום, התקרה יורדת שורה אחת.
- המשחק נגמר כשהבועות מגיעות לקו התחתון. מנקים את כל הלוח כדי לנצח.
- אפשר להחליף בין הבועה הנוכחית לבאה בלחיצה על הבועה הבאה (או מקש רווח).

## הרצה מקומית
```bash
npx serve public
# או
python3 -m http.server 8000 --directory public
```
ואז לפתוח את הכתובת שמוצגת בדפדפן.

## פריסה ל-Firebase Hosting
הפרויקט מחובר לפרויקט Firebase `bubble-shooter-5c2bd` (מוגדר ב-`.firebaserc`).
```bash
npm install -g firebase-tools
firebase login
firebase deploy
```

## מבנה הפרויקט
| קובץ / תיקייה | תפקיד |
|---|---|
| `README.md` | תיאור הפרויקט |
| `PRD.md` | מסמך התכנון לשלב השני |
| `CLAUDE.md` | הנחיות קבועות לסוכן |
| `public/` | קובצי המשחק (`index.html`, `style.css`, `game.js`) |
| `firebase.json`, `firestore.rules` | הגדרות Firebase |
