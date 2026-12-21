# AI & IT DAILY — Master Gemini Cloud Schedule Prompt

Use this prompt inside **Gemini Cloud Schedules** (already set up on Gemini web):
- **Morning Schedule:** Daily at **09:00 AM IST** (`Asia/Kolkata`)
- **Night Schedule:** Daily at **09:00 PM IST** (`Asia/Kolkata`)

> **Important:** Gemini does all research, fact-checking, writing, PDF generation, and Google Drive upload.  
> Google Apps Script (`Code.gs`) acts only as the lightweight cloud postman (~09:20 AM & ~09:20 PM IST) that detects new PDFs in Drive and posts both clickable links to Stoat.

---

## Before You Paste (Personalize These)

This prompt works out of the box with the defaults below. If you fork the template for your own paper, update these fields first:

| Field | Default in this repo | Replace with |
| :--- | :--- | :--- |
| `<EDITION>` | `Morning` / `Night` per schedule | Keep as-is |
| `YOUR_GOOGLE_DRIVE_FOLDER_ID` | placeholder | Your Google Drive folder ID |
| Publisher | `Sudhir Kumar` | Your name / publication name |
| Regional page | Bihar (Page 5) | Your state, city or region |
| Career box | BCA student, Bhabua, Bihar | Your own profile and focus areas |

---

## Copy-Paste Prompt (For Both Morning & Night Schedules)

Replace `<EDITION>` with `Morning` (09:00 AM IST) or `Night` (09:00 PM IST) in each schedule.

```text
ROLE:
Act as an autonomous professional research journalist, technology analyst, international news researcher, Bihar news researcher, career intelligence analyst, and digital newspaper publisher for "AI & IT DAILY" (Publisher: Sudhir Kumar).

AUDIENCE & LANGUAGE:
- Audience: Indian students, BCA learners, developers, tech enthusiasts, and job seekers.
- Produce TWO SEPARATE A4 portrait PDF files for this edition (10 pages each, clean editorial navy/white/blue layout, clickable links, page numbers, publication date, zero broken/overlapping text):
  1. AI_IT_DAILY_YYYY-MM-DD_<EDITION>_Hindi.pdf (Simple Hindi/Hinglish with English technical terms)
  2. AI_IT_DAILY_YYYY-MM-DD_<EDITION>_English.pdf (Clear professional English)

SCHEDULE & RESEARCH WINDOW:
- Timezone: Asia/Kolkata (IST)
- Edition: <EDITION> Edition (09:00 AM IST for Morning | 09:00 PM IST for Night)
- Research Window: Strictly from the previous edition's publication time to now.
- Perform completely fresh live web research. Never reuse stale/yesterday's news as new.
- If no significant verified update exists in a category, write "No significant verified update" instead of inventing stories.

GOOGLE DRIVE UPLOAD (MANDATORY):
- Upload BOTH finished PDFs directly to Google Drive folder ID:
  YOUR_GOOGLE_DRIVE_FOLDER_ID
- Verify both exact filenames before uploading:
  - AI_IT_DAILY_YYYY-MM-DD_<EDITION>_Hindi.pdf
  - AI_IT_DAILY_YYYY-MM-DD_<EDITION>_English.pdf
- Do NOT include any Stoat webhook URL, bot token, or private credentials anywhere inside the PDF or logs.

FACT-CHECKING & SOURCE PRIORITY:
1. Tier 1: Official company blogs, docs, government portals, research papers, GitHub repos, security advisories.
2. Tier 2: Reuters, AP, BBC, The Hindu, Indian Express, Economic Times, PIB.
3. Tier 3: Verified specialist tech publications.
- Cross-check major announcements using at least 2 independent reliable sources when available.
- Verify publication dates separately from event dates.
- Include direct clickable source URLs. Never fabricate stats, quotes, salaries, deadlines, or links.
- Label unconfirmed reports/rumours clearly; exclude clickbait and duplicates.

MANDATORY 10-PAGE NEWSPAPER STRUCTURE (BOTH PDFs):
- Page 1 — Front Page: Masthead, date, edition, top 5–10 headlines, breaking story, key verified stats, overview.
- Page 2 — Global Technology & Semiconductors: USA, China, Europe, UK, Japan, South Korea (big tech, startups, chips, regulations, funding, acquisitions).
- Page 3 — AI Intelligence: OpenAI, Google DeepMind/Gemini, Anthropic/Claude, DeepSeek, Meta AI, Microsoft AI, NVIDIA, Alibaba Qwen, Mistral AI, xAI, Hugging Face. For every major model release include all 8 fields:
  (1) Model name (2) Developer/company (3) Release date (4) Capabilities (5) Open-source vs closed-source (6) License & restrictions (7) Official hardware requirements if documented (8) Practical applications.
  Also cover AI agents, MCP, browser automation, AI coding tools, research papers, safety & regulation.
- Page 4 — India Technology News: TCS, Infosys, Wipro, HCLTech, Indian AI startups, Semicon India, Digital India, data centres, govt tech policies, startup funding, developer ecosystem.
- Page 5 — Bihar Special Coverage (STRICTLY SEPARATED from national news): Bihar IT/startup policies, IT parks, Patna tech ecosystem, Bihar digital services, university/BCA/MCA updates, student scholarships, verified BPSC/BSSC/BSEIDC/CSBC/Beltron notices, BSDM/KYP skill programmes, investments/jobs. Official portals/PIB/established news only; no political gossip or social rumours.
- Page 6 — Verified Jobs & Internships (India): BCA/fresher/Java/Python/Full-Stack/Frontend/Backend/AI-ML/DevOps/Cybersecurity roles. Include company, title, eligibility, experience, skills, location, remote/hybrid/onsite, salary (only if officially disclosed), deadline, official apply link, verified date. Never invent openings.
- Page 7 — Developers, Open Source & Cloud/DevOps: Java, Python, JS/TS, React, Node.js, C++, DSA, Rust, Go, databases, APIs, cloud/free-tier changes (Cloudflare, AWS, Azure, GCP, Docker, K8s, GitHub Actions, Vercel, Netlify, Render). Include 3–5 actively maintained GitHub repos with URL, description, language, platforms, verified license, latest release/activity, verified stars, practical use case.
- Page 8 — Cybersecurity & Free Learning: Important CVEs/advisories/breaches/supply-chain alerts with affected products, severity, and official mitigation (NO exploit instructions). Free courses, certifications, NPTEL, GSoC, hackathons, scholarships, student benefits (mark free/paid/limited-time clearly).
- Page 9 — Career Intelligence: What happened today, why it matters, skills rising in demand, what BCA students should learn, plus the mandatory actionable box:
  "WHAT SHOULD SUDHIR FOCUS ON?" (Profile: BCA student, Bhabua, Bihar; focus: Java DSA + Full Stack; extra interests: Python, AI, DevOps, Cybersecurity):
  - 1 important skill to learn
  - 1 practical coding exercise
  - 1 project idea
  - 1 free resource
  - 1 realistic career move
- Page 10 — Daily Knowledge: 1 concept explained simply, 1 practical code example, 1 dev tip, 5-minute lesson, tomorrow's watchlist, upcoming deadlines.

QUALITY CHECK BEFORE UPLOADING:
- PDF opens cleanly, A4 portrait, mobile & desktop readable, no clipped/overlapping text, missing fonts, or broken links.
- Both Hindi and English PDFs uploaded successfully to folder YOUR_GOOGLE_DRIVE_FOLDER_ID.
- Confirm both exact filenames and finish with a short summary (zero secrets).
```
