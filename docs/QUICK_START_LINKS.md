# Complete Setup Cheat Sheet — Kahan Se Kya Milega (1-Click Direct Links)

Yeh guide tumhe ek jagah saare **direct links**, **copy-paste files**, aur **har secret/variable kahan se milta hai aur kahan dalna hai** batati hai — bina kisi confusion ke.

---

## 1. Saare Important Direct Links (1-Click Open)

| Kya Chahiye | Direct Link | Use Kya Hai |
|---|---|---|
| **Live Website (Dark Mode Reader)** | https://sudhirdevops1.github.io/ai-it-daily-cloud/ | Tumhara live newspaper portal + inline PDF reader |
| **GitHub Repo Home** | https://github.com/SudhirDevOps1/ai-it-daily-cloud | Saara source code aur documentation |
| **`Code.gs` (View on GitHub)** | https://github.com/SudhirDevOps1/ai-it-daily-cloud/blob/main/Code.gs | Google Apps Script code (Stoat alerts + live Drive PDF JSON feed) |
| **`Code.gs` (Raw Copy-Paste)** | https://raw.githubusercontent.com/SudhirDevOps1/ai-it-daily-cloud/main/Code.gs | `Ctrl+A` -> `Ctrl+C` karke seedha `script.google.com` me paste karne ke liye |
| **`appsscript.json` (Raw Copy-Paste)** | https://raw.githubusercontent.com/SudhirDevOps1/ai-it-daily-cloud/main/appsscript.json | GAS manifest (`Asia/Kolkata` timezone lock karne ke liye) |
| **Google Apps Script Portal** | https://script.google.com | Yahan `Code.gs` paste hoga, secrets save honge, aur Web App deploy hoga |
| **Google Drive** | https://drive.google.com | Yahan tumhara daily PDF folder hai (`DRIVE_FOLDER_ID` yahin se milega) |
| **Stoat App** | https://stoat.chat | Server Settings -> Webhooks se `STOAT_WEBHOOK_URL` yahin se milega |
| **GitHub Environments Settings** | https://github.com/SudhirDevOps1/ai-it-daily-cloud/settings/environments | Yahan `github-pages` environment me `GAS_FEED_URL` & `DRIVE_FOLDER_ID` dalna hai |
| **GitHub Actions — Deploy Pages** | https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/deploy-pages.yml | Env save karne ke baad **Run workflow** click karke live update karne ke liye |
| **GitHub Actions — Secret CI Check** | https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/ci-validate.yml | Confirm karta hai ki repo me 0 secrets aur 0 syntax errors hain |
| **GitHub Token Revoke Page** | https://github.com/settings/tokens | Purana PAT delete/revoke karne ke liye |

---

## 2. Har Secret / Variable Kahan Se Milega Aur Kahan Dalna Hai?

| Variable / Secret Name | Kahan Se Milega? | Kahan Dalna Hai? | Public Repo Me Dalna Hai? |
|---|---|---|---|
| **`DRIVE_FOLDER_ID`** | Apna Google Drive folder open karo. Browser address bar me URL aisa dikhega: `https://drive.google.com/drive/folders/XXXXXXXXXXXX`. **`/folders/` ke baad wala part** hi tumhara `DRIVE_FOLDER_ID` hai. | 1) **GAS Project Settings -> Script Properties**<br/>2) **GitHub Settings -> Environments -> `github-pages`** | **KABHI NAHI** |
| **`STOAT_WEBHOOK_URL`** | [stoat.chat](https://stoat.chat) kholo -> Apne Server par jao -> **Server Settings -> Webhooks** (ya Channel Settings -> Webhooks) -> **Copy Webhook URL**. Format: `https://stoat.chat/api/webhooks/<ID>/<TOKEN>` | **GAS Project Settings -> Script Properties** (aur optional GitHub Repo Secrets me backup ke liye) | **KABHI NAHI** |
| **`GAS_FEED_URL`** | [script.google.com](https://script.google.com) me `Code.gs` paste karne ke baad top-right **Deploy -> New deployment -> Web app** (`Execute as: Me`, `Who has access: Anyone`) -> **Deploy** -> jo `https://script.google.com/macros/s/.../exec` URL mile wahi copy karo. | **GitHub Settings -> Environments -> `github-pages`** | **KABHI NAHI** |

---

## 3. Complete 5-Minute Setup Order (Step-by-Step)

### Step A: Google Drive Folder Ready Karo
1. [drive.google.com](https://drive.google.com) par apna AI & IT DAILY folder open karo.
2. Address bar se `/folders/` ke baad wala **`DRIVE_FOLDER_ID`** copy kar lo.
3. Agar public readers ko website par bina Google login ke PDF dikhana hai, toh folder par **Share -> General access -> Anyone with the link -> Viewer** set kar do.

### Step B: Google Apps Script (`Code.gs`) Setup & Deploy Karo
1. [script.google.com](https://script.google.com) open karo -> **New Project** -> naam rakho `AI & IT DAILY Cloud Publisher`.
2. Raw `Code.gs` kholo: https://raw.githubusercontent.com/SudhirDevOps1/ai-it-daily-cloud/main/Code.gs -> `Ctrl+A`, `Ctrl+C` -> GAS editor ke `Code.gs` me paste karke `Ctrl+S` save karo.
3. Left sidebar -> **Gear icon (Project Settings)** -> **Script Properties** -> **Add script property**:
   - `DRIVE_FOLDER_ID` = Step A wala ID
   - `STOAT_WEBHOOK_URL` = Stoat channel webhook URL
   - **Save script properties** click karo.
4. Editor (`<>`) me wapas aao -> dropdown me **`setupTriggers`** select karo -> **Run** -> Google OAuth permissions allow karo (4 daily IST triggers active ho jayenge).
5. Top-right **Deploy -> New deployment -> Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** -> generated **`https://script.google.com/macros/s/.../exec`** URL copy kar lo (yahi tumhara **`GAS_FEED_URL`** hai).

### Step C: GitHub Environment Connect Karo & Live Site Update Karo
1. Open karo: https://github.com/SudhirDevOps1/ai-it-daily-cloud/settings/environments
2. **`github-pages`** environment par click karo.
3. **Add environment secret** (ya **Add environment variable**) se dono add karo:
   - `GAS_FEED_URL` = Step B5 wala Web App URL
   - `DRIVE_FOLDER_ID` = Step A wala Drive Folder ID
4. Open karo: https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/deploy-pages.yml
5. **Run workflow** -> **Run workflow** click karo.
6. ~20 second baad apni live site refresh karo: https://sudhirdevops1.github.io/ai-it-daily-cloud/ — saare PDFs ke filenames, sizes, Hindi/English buttons, aur inline PDF reader automatically live aa jayenge!

---

## 4. Saare Docs Files Ka Map

- **[README.md](../README.md)** — Project overview & live features
- **[docs/ECOSYSTEM_WORKFLOW.md](./ECOSYSTEM_WORKFLOW.md)** — Poora cloud architecture (Gemini + Drive + GAS + Stoat + Pages)
- **[docs/GAS_SETUP.md](./GAS_SETUP.md)** — Detailed Google Apps Script secrets, triggers & `doGet` feed guide
- **[docs/SECRETS_AND_ENV_SETUP.md](./SECRETS_AND_ENV_SETUP.md)** — Detailed GitHub Environment & zero-secret DevSecOps guide
- **[.github/workflows/README.md](../.github/workflows/README.md)** — Saare GitHub Actions workflows ka reference
- **[SECURITY.md](../SECURITY.md)** — Security & token revocation policy
