# Promptora

מחולל פרומפטים בעברית: רעיון ← שאלות ← פרומפט של מקצוען.

## קבצים
- `index.html` – האתר
- `prompts.js` – ה"מוח": ההוראות שנשלחות לבינה המלאכותית
- `netlify/edge-functions/promptora.js` – השרת ששומר את המפתח בסוד ומזרים את התשובה
- `netlify.toml` – הגדרות Netlify

## הגדרה (פעם אחת)
1. ב-build.nvidia.com: מתחברים ויוצרים API Key.
2. ב-GitHub: יוצרים repo חדש בשם promptora ומעלים אליו את כל הקבצים (כולל התיקייה netlify).
3. ב-Netlify: Add new project ← Import an existing project ← GitHub ← בוחרים את promptora ← Deploy.
4. ב-Netlify: Project configuration ← Environment variables ← Add a variable:
   - Key: `NVIDIA_API_KEY`
   - Value: המפתח מ-NVIDIA
5. Deploys ← Trigger deploy ← Deploy site.

אופציונלי: `NVIDIA_MODEL` כדי לבחור מודל אחר מ-build.nvidia.com (ברירת מחדל: meta/llama-3.3-70b-instruct).

## עדכון
כל שינוי שמעלים ל-GitHub עולה לאתר אוטומטית.
