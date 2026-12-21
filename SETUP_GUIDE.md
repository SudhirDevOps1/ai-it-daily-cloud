# AI & IT DAILY — Google Apps Script Setup Guide (Hinglish + English)

Ye guide **100% cloud setup** ke liye hai (zero local cron, zero PC running required).  
Gemini Cloud Schedules subah ~09:00 AM aur raat ~09:00 PM IST par PDFs Drive folder mein upload karenge, aur Google Apps Script (~09:20 AM & ~09:20 PM IST) un dono ke clickable links Stoat mein post karega.

---

## Step 1: Google Apps Script Project Open Karo
1. Browser mein [script.google.com](https://script.google.com) open karo (usi Google account se login raho jisme aapka Google Drive folder (e.g. `AI_IT_DAILY`) hai).
2. **New project** par click karo.
3. Upar project ka naam change karke rakho: `AI & IT DAILY - Stoat Delivery`.

## Step 2: Timezone IST Set Karo
1. Left sidebar mein **Project Settings** (gear icon ⚙️) par click karo.
2. **Time zone** dropdown se select karo: `(GMT+05:30) India Standard Time - Kolkata`.

## Step 3: `Code.gs` Paste Karo
1. Left sidebar mein **Editor** (`< >`) par jao.
2. Default `Code.gs` ka purana code delete karo.
3. Is project ki [Code.gs](./Code.gs) file ka **poora code** copy karke paste karo.
4. `Ctrl + S` dabakar save karo.

## Step 4: Secrets & Folder ID Add Karo (MANDATORY)
> ⚠️ Webhook URL ya personal Folder ID ko `Code.gs` code ke andar paste mat karna.

1. Left sidebar mein **Project Settings** (⚙️) open karo.
2. Neeche scroll karke **Script Properties** section par jao.
3. **Add script property** par click karke ye properties add karo:
   - **Property 1:** `STOAT_WEBHOOK_URL` → Apna Stoat webhook URL (https:// hone chahiye) *(required)*
   - **Property 2:** `GDRIVE_FOLDER_ID` → Apna Google Drive Folder ID (URL ke `/folders/` ke baad wala ID) *(required)*
   - **Property 3:** `ALERT_EMAIL` → Email address jahan failure alerts aayenge *(optional, recommended)*
4. **Save script properties** par click karo.

> **Note (new OAuth scope):** `appsscript.json` mein `script.send_mail` scope add hua hai (optional email alerts ke liye). Pehli baar `testLatestPdf`/`setupTriggers` chalane par Google phir se permission maangega — **Review permissions → Allow** karo.

## Step 5: Pehli Baar Permission Approve & Test Run Karo
1. Wapas **Editor** par aao.
2. Upar function dropdown mein **`testLatestPdf`** select karo.
3. **Run** button dabao.
4. Google **Authorization required** popup aayega:
   - **Review permissions** → Apna Google account choose karo
   - Agar "Google hasn't verified this app" dikhe: **Advanced** → **Go to AI & IT DAILY - Stoat Delivery (unsafe)** → **Allow**
   - (Ye aapka apna private script hai jo sirf aapke Drive folder se PDF metadata padhta hai aur Stoat webhook par JSON POST bhejta hai.)
5. **Execution log** mein dekho: `Test delivery succeeded (HTTP 200)! Check your Stoat channel.`
6. Stoat channel open karke verify karo ki Morning/Night message dono clickable Drive links ke saath aa gaya hai.

> **Note:** `testLatestPdf()` test karne par `POSTED_FILE_IDS` update **nahi** hota, isliye normal duplicate-protection tracking clean rehta hai.

## Step 6: Daily Cloud Triggers Sirf EK BAAR Set Karo
1. Editor ke function dropdown mein **`setupTriggers`** select karo.
2. **Run** par click karo.
3. Left sidebar mein **Triggers** (alarm clock icon ⏰) open karke check karo ki 2 daily triggers dikh rahe hain:
   - `checkAndPublishMorning` — Day timer, ~09:00–10:00 AM IST (targeted near 09:20 AM IST)
   - `checkAndPublishNight` — Day timer, ~09:00–10:00 PM IST (targeted near 09:20 PM IST)

> **Done!** Ab aapka PC/phone band bhi rahe to delivery cloud mein automatically chalegi.  
> Google Apps Script ka `nearMinute(20)` Google ke cloud jitter ke saath ~09:20 AM / ~09:20 PM IST ke aas-paas run hota hai.

---

## Drive Folder Sharing Setting (Important Note)
Folder URL: `https://drive.google.com/drive/folders/<YOUR_GOOGLE_DRIVE_FOLDER_ID>` (apna ID use karo — kisi aur ka ID paste mat karo)

- **Private / Restricted (Sirf aapke liye):**  
  Agar Stoat channel sirf aap khud use karte hain, to folder ko **Restricted** hi rakho. Aap apne Google account se links seedhe open kar paoge.
- **Anyone with the link → Viewer (Public readers ke liye):**  
  Agar Stoat channel mein aur students/dost bhi hain, to folder par **Share → General access → Anyone with the link → Viewer** set karo (Editor nahi!).

---

## Delivery Behaviour (Kya Expect Karein)

- **Ek edition = ek full announcement.** Morning/Night edition pehli baar milne par poora message jaata hai; dobara nahi.
- **Late PDF = short "Update" message.** Agar English PDF Hindi ke baad aaye (ya corrected PDF upload ho), to sirf ek chhota Update message naya link ke saath jaata hai — poora announcement duplicate nahi hota.
- **Purani editions skip.** 1 din se purani unposted edition announce nahi hoti (downtime ke baad channel spam nahi).
- **Failure par alert.** Webhook fail hone ya aaj ki expected edition Drive mein na milne par `[ALERT]` log hota hai, `ALERT_EMAIL` set ho to email jaata hai, aur ek best-effort Stoat alert bhi post hota hai.
- **Overlap protection.** Script lock ki wajah se do runs ek saath overlap ho kar double-post nahi kar sakte.
- **Fast scan.** Drive query sirf last 4 din mein modified PDFs dekhti hai; query fail/empty ho to full scan fallback chalta hai.

---

## Useful Helper Functions (Editor Dropdown)
| Function | Kaam |
| :--- | :--- |
| `listDrivePdfsStatus` | Read-only check: kaunsi PDFs folder mein hain, `[POSTED]`/`[NEW]`, `[ANNOUNCED]`, `[STALE]` |
| `testLatestPdf` | Latest edition ka test message bhejta hai (history change nahi karta) |
| `checkAndPublishNewEditions` | Abhi turant unposted PDFs check karke Stoat mein bhejta hai |
| `setupTriggers` | Purane duplicate triggers hata kar fresh Morning/Night triggers set karta hai |
| `removeTriggers` | Sare automation triggers band/delete karta hai |
| `resetPostedHistory` | `POSTED_FILE_IDS` + `POSTED_EDITION_KEYS` clear karta hai (sirf tab use karo jab dobara announce karna ho) |

---

## Quick Troubleshooting
- **`Missing Script Property "STOAT_WEBHOOK_URL"`:** Project Settings → Script Properties mein exact spelling check karo (`STOAT_WEBHOOK_URL`).
- **Duplicate message aa gaya?** `setupTriggers()` dobara run karo — ye pehle purane duplicate triggers delete kar deta hai.
- **PDF nahi dikh rahi?** `listDrivePdfsStatus()` run karo aur filename check karo:
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_English.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Night_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Night_English.pdf`
- **HTTP 429 / 5xx error:** Script automatically exponential backoff ke saath 3 baar retry karta hai.
- **Future direct PDF upload:** Agar kabhi `STOAT_BOT_TOKEN` add karna ho, to optional backup script [scripts/publish_to_stoat.py](./scripts/publish_to_stoat.py) aur [.github/workflows/README.md](./.github/workflows/README.md) ready hain.
- **Aur detail / incident playbook:** [docs/OPERATIONS.md](./docs/OPERATIONS.md) · **Architecture:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) · **Testing:** [docs/TESTING.md](./docs/TESTING.md) · **Landing site:** [site/index.html](./site/index.html)
