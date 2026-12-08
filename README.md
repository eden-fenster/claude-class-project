# Bubble Shooter 🫧

משחק באבלס (Bubble Shooter) לדפדפן, כתוב ב-HTML, CSS ו-JavaScript נקיים, ללא תלויות.

## איך משחקים
- מזינים כינוי במסך הפתיחה (רק הכינוי נשמר, בלי מידע אישי).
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

### הכנה חד-פעמית ב-[Firebase Console](https://console.firebase.google.com/project/bubble-shooter-5c2bd)
1. **Project settings → Your apps:** לוודא שיש אפליקציית Web (אם אין, ללחוץ על `</>` ולהוסיף). ממנה נטענות ההגדרות אוטומטית.
2. **Firestore Database:** ליצור database (במצב production). הכללים מגיעים מ-`firestore.rules`.
3. **Authentication → Sign-in method:** להפעיל **Anonymous** (`firebase deploy` מנסה להפעיל את זה אוטומטית דרך `firebase.json`).

### פריסה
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
| `public/` | קובצי המשחק (`index.html`, `style.css`, `game.js`, `leaderboard.js`) |
| `firebase.json`, `firestore.rules` | הגדרות Firebase |

## לוח מובילים ואבטחה
- כל שחקן מתחבר אוטומטית ב-Firebase Anonymous Authentication.
- התוצאה (כינוי, ניקוד, שלב) נשמרת ב-Cloud Firestore באוסף `scores`, ולוח המובילים מציג את 10 הגבוהות.
- `firestore.rules`: קריאה לכולם, יצירה רק למשתמש מחובר ובשדות ובטווחים מוגדרים, בלי עדכון או מחיקה.
- בהרצה מקומית לוח המובילים לא זמין (צריך את Firebase Hosting), אבל המשחק עובד.
