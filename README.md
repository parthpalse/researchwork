# NutriScan: An AI-Based Healthy Nutrition Expert System for Children

**TY Mini Project (EXCP, K. J. Somaiya)**
*Scope: children aged 4–10. How much is this child eating each day, and is it enough?*

**Live:** https://nutriscan-jlp1.onrender.com (Render free plan: the first open after a quiet period takes ~30–60 s).
On a phone, open it and choose *Install app / Add to Home Screen*.

NutriScan adds up everything a child eats in a day (by photo, by tapping a food, by barcode or by search
in 20,000 Indian dishes) and compares it with the ICMR 2020 daily needs for the child's age. An explainable
expert system (WHO growth z-scores + fuzzy rules with certainty factors) flags nutrition risk, and every
result can be traced back to the rules that produced it. One app has three modes: a playful **kid mode**,
an informative **parent mode** behind a PIN, and a printable **clinic mode** for the doctor.

---

## 🌟 Architecture

```
 Child details (age, sex, height, weight, MUAC, growth trend)
        │
        ▼
 [WHO z-score engine] (LMS method) ──────────────┐
                                                 ▼
 Meals ─► [20,000 Indian dishes] ─► [Daily intake engine] ─► [Fuzzification] ─► [Fuzzy rule engine]
 (photo / pick / barcode / search)   totals per day, per meal,   triangular &      MYCIN certainty
                                     % of ICMR RDA, 7-day avg    trapezoidal MFs   factors
                                          │                                            │
                                          ├─► [Food suggestions] (rule-based)          ▼
                                          │                                     [Trace object] ◄─ auditable JSON
                                          ▼                                            │
          🧒 Kid mode  ◄── powers, forms ──┤                     ┌──────────────────────┼─────────────┐
          👩 Parent mode ◄─ today, week, why, growth ────────────┘                      ▼             ▼
          🩺 Clinic mode ◄─ summary, intake table, history, full trace + override   [LLM explainer]  (Claude,
                                                                                   template fallback)
```

### Key engineering principles
1. **The LLM never sees raw scores or raw inputs**, only the validated trace object. It writes the parent's
   message; it never decides the risk.
2. **Hand-rolled explainable fuzzy inference**: transparent membership functions and the MYCIN combination
   rule instead of black-box ML. Every rule fired, its firing strength and certainty are stored.
3. **Two kinds of risk**: anthropometric (age-appropriate WHO growth z-score, MUAC, growth trend) and dietary
   (what was actually eaten vs ICMR 2020 RDA). The z-score is computed from WHO's official LMS tables
   (`backend/data/who/`): weight-for-height (WHO 2006) up to 5 years, BMI-for-age (WHO 2006 / 2007) after.
4. **Danger signs come first**: MUAC < 11.5 cm or z < −3 sets the result to high on its own, and the final
   level is the most severe one with combined CF ≥ 0.5, so a severe sign is never outvoted by milder rules.
5. **No magic numbers**: thresholds, certainty factors, RDA tables, kid-mode foods, suggestion rules and the
   sample week all live in `backend/config/*.yaml`.
6. **Non-punitive communication**: no red/green blaming or confidence numbers for parents or children.
7. **Full clinical traceability**: clinicians see every step and can override a result with a logged reason.

---

## 👪 One app, three modes

```
Sign up ─► Setup (child's name + animal → age, height, weight, MUAC → parent PIN)
        │   or "First, try it with a sample child" (a week of meals, ready to explore)
        │
        ├─► 🧒 KID MODE (opens by default) · English / हिन्दी / मराठी
        │     📸 Snap my food  /  🍽️ Pick my food  →  "How much did you eat?"  →  powers grow, stars unlock
        │     power forms ⚡→🔥→🌩️→🌪️→🌌→🧘 Zen Master (balanced day) · my week · meal reminders
        │     tap a superpower to learn which foods give it · 🔊 reads aloud · 🔒 grown-ups
        │                       │ parent PIN
        │                       ▼
        ├─► 👩 PARENT MODE    Today · Add food · Week · Growth   (children, language, reminders, PIN)
        │                       │ "Clinic" button
        │                       ▼
        └─► 🩺 CLINIC MODE    one-page summary for the doctor, printable
Doctor accounts (invite code) open straight into Clinic with a patient list.
```

| Mode | Who | What it does |
|---|---|---|
| **Kid** (default) | The child, 4–10 y | No numbers, no scolding. An energy tank, four meal pictures and five **superpowers** (protein = strong muscles, calcium = strong bones, iron = super energy, vitamin C = germ shield, fibre = happy tummy). The child logs food by **photo** or by tapping one of 12 everyday foods, then says how much they ate (all / half / a little), and sees which powers grew. **Power forms:** the child's animal powers up one form per superpower (Spark ⚡ → Blaze 🔥 → Thunder 🌩️ → Storm 🌪️ → Cosmic 🌌), with an original glow and a transform screen. The top form, **Zen Master 🧘**, needs a *balanced* day, not the most food: all five powers, energy within 90–130 % of the need and added sugar within the limit. *My week* shows the form reached each day. Screens, food names and read-aloud in **English, Hindi or Marathi**. A friendly **meal reminder** appears when a meal's time has passed with nothing logged. |
| **Parent** (4-digit PIN) | Mother / caregiver | **Today:** each meal vs the day's need, nutrient status in words, and **why** for each nutrient (the ICMR target, the band rules and how much each meal gave). **What to add next:** everyday foods that fill today's lowest nutrients without going over energy or added sugar, logged in one tap. Every entry with who added it, and delete. **Add food:** photo scan, barcode, search of 20,000 dishes. **Week:** 7-day chart and a printable **weekly report** (days each need was met, what to work on, what is going well). **Growth:** the latest check in warm words, **Why this result?** (the expert-system trace), *Check now* and *Update measurements*. **Menu:** switch, add or remove a child, add a sample child, change name or animal, kid-mode language, meal reminders (times, calendar file with daily alarms, notifications while open), change PIN. |
| **Clinic** (from parent mode, or a doctor account) | Doctor | Patient details, WHO growth z-score (weight-for-height or BMI-for-age by age), BMI and MUAC band, danger signs, latest assessment and rule-derived note, dietary risk, weekly report, 7-day intake vs RDA, assessment history, meal log, full fuzzy-rule trace. Print / save as PDF. Only doctor accounts can override (enforced by the server). |

- The PIN is a child lock stored (hashed) on the device; the account is protected by the Supabase password.
  Parent or clinic mode left in the background for 3 minutes locks back to kid mode. *Forgot PIN?* signs out.
- Families see only their own children (other families' children return 404, so IDs cannot be probed).
- Days with nothing logged show as "no log" and are left out of averages.
- Age groups follow ICMR completed years: 4–6 y = 48–83 months, 7–9 y = 84–119 months.
- The daily sugar limit (WHO free sugars, 25–30 g) counts sugar from cooked and packaged dishes (outside
  NOVA group 1), so the natural sugar in whole fruit, plain milk and curd does not count against it.

---

## 🍽️ What to add next (food suggestions)

A small rule-based recommender in `backend/src/engine/suggest.py`, configured in
`backend/config/suggestions.yaml`:

1. A **gap** is a need nutrient (not energy) still below its daily target; gaps are handled lowest first.
2. Candidate foods are 21 everyday Indian foods (the kid-mode foods plus sprouts, kala chana, paneer, ragi,
   poha, guava, papaya, peanuts, moong dal and chaas), each with a usual child portion.
3. A food is skipped if one portion would go over the remaining **energy** (only light foods once energy is
   met) or the remaining **added-sugar** allowance.
4. For each gap, the food must itself fill at least 10 % of that gap's target. It is scored by how much of the
   gap it fills, plus a smaller credit (0.3×) for the other gaps it also fills. After each pick the gaps
   shrink, so two foods are not both credited with filling the same gap.
5. Up to 3 suggestions, each shown with the share of today's need it gives (e.g. *Guava: 347 % of today's
   vitamin C, also fibre*).

---

## 📷 Food scanner (photo → dishes → nutrients)

Used by *Snap my food* in kid mode and *Add food* in parent mode. Gemini (free tier) describes each food as a
base ingredient + cooking method + fat + grams, chosen from the dataset's own lists; the backend matches each
part to one of the 20,000 dishes (blocked by ingredient, `rapidfuzz`) and returns calories, macros and
child-specific alerts (added sugar, sodium, low protein, allergens). Parents check and edit portions before
saving. Photos are never stored. If the scanner is unavailable, kid mode sends the child to *Pick my food*.

- Endpoints: `POST /api/identify-food`, `POST /api/scan-summary`. Settings and allergen map:
  `backend/config/food_scanner.yaml`.
- The free quota is small (`gemini-2.5-flash`: 20 requests/day); it falls back to `gemini-2.5-flash-lite`
  automatically when rate-limited.
- Packaged food: barcode lookup in Open Food Facts (free, no key), `GET /api/packaged/{barcode}`, cached in
  `packaged_products`. Settings: `backend/config/packaged_food.yaml`.
- Measured on 15 real photos: main dish named correctly 15/15, median latency ~5 s
  ([FOOD_SCANNER_PROGRESS.md](FOOD_SCANNER_PROGRESS.md); re-run with `backend/eval/run_eval.py`).

---

## 🚀 Run it locally

### Backend
```bash
cd backend
python -m venv .venv && .venv/Scripts/activate      # macOS/Linux: source .venv/bin/activate
pip install uv && uv pip install -r pyproject.toml --extra dev   # same installer as the Dockerfile
cp .env.example .env                                # then fill in the keys below
python -m pytest -q                                 # 125 tests
python -m uvicorn src.main:app --reload --port 8000  # API docs: http://localhost:8000/docs
```

`backend/.env`:

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Empty = local SQLite file (`backend/data/app.db`). For Supabase use the *pooler* connection string. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Supabase project for sign-in (the app gets them from `GET /api/config`). |
| `CLINICIAN_INVITE_CODE` | Secret a doctor types when creating an account; everyone else is a parent. |
| `GEMINI_API_KEY` | Free key from https://aistudio.google.com/, for the food scanner. |
| `CLAUDE_API_KEY` | Optional: warm explanations. Without it a template explanation is used. |

### Frontend
```bash
cd frontend
npm install
npm run dev     # http://localhost:5173 (proxies /api to port 8000)
```

### Deploy
One Docker service on Render serves the API and the app; every push to `main` redeploys. The free Supabase
project pauses when unused: open it in the Supabase dashboard before a demo. Step by step: [DEPLOY.md](DEPLOY.md).

### Demo in two minutes
1. Sign up as a parent and choose **First, try it with a sample child**. Riya gets a week of meals and a growth check.
2. **Kid mode:** tap *Pick my food* → a food → *All of it* to see powers grow and a form change. 🔊 reads aloud.
3. **🔒 → PIN → parent mode:** *Today* (tap a nutrient for *why*, *What to add next*), *Week* (weekly report),
   *Growth* (*Why this result?*). Menu → language → हिन्दी or मराठी, then back to kid mode.
4. **Clinic:** the printable one-page summary for the doctor.

---

## 📡 Main API endpoints

| Endpoint | Purpose |
|---|---|
| `POST /api/child`, `GET /api/children`, `GET /api/child/{id}`, `DELETE /api/child/{id}` | Child details (nickname, avatar), list, overview, remove |
| `POST /api/meal-log`, `DELETE /api/meal-log/{id}` | Log meals (`meal_slot`, `source` = child / parent), remove an entry |
| `GET /api/child/{id}/intake?today=YYYY-MM-DD&days=7` | Daily totals vs ICMR, per-meal shares, 7-day average, kid-mode config, food suggestions |
| `POST /api/assess` | Growth + diet check: z-score, fuzzy rules, trace, explanation |
| `GET /api/child/{id}/history`, `GET /api/child/{id}/trace/{trace_id}`, `POST /api/override` | Assessment history, full trace, doctor override |
| `POST /api/demo-child` | Sample child with a week of meals (`backend/config/demo.yaml`) |
| `POST /api/identify-food`, `POST /api/scan-summary`, `GET /api/packaged/{barcode}`, `GET /api/dishes/search` | Food scanner, barcode, dish search |

---

## 📁 Repository structure

```
researchwork/
├── backend/
│   ├── config/            # thresholds, rda_children, intake (+ kid mode), suggestions, demo,
│   │                      # food_scanner, packaged_food (all .yaml; no magic numbers in code)
│   ├── data/              # indian_dishes.csv (20,000 dishes)
│   ├── db/                # forward-only SQL migrations (SQLite and Postgres)
│   ├── eval/              # food-photo benchmark (photos.csv, run_eval.py)
│   ├── src/
│   │   ├── api/           # FastAPI routes: assess, child, meals, intake, demo, identify, packaged, clinician, ...
│   │   ├── auth/          # Supabase JWT, roles, family privacy checks
│   │   ├── db/            # SQLite or Supabase Postgres connection
│   │   ├── engine/        # pure logic: fuzzy, rules, zscore, dietary, intake, suggest, food_match, trace_builder
│   │   ├── llm/           # Claude explainer (template fallback), Gemini food vision
│   │   ├── models/        # Pydantic v2 models
│   │   └── main.py
│   └── tests/             # pytest suite (125 tests)
├── frontend/
│   └── src/
│       ├── pages/         # Onboarding, AuthScreen, kid/ (KidHome, KidAddFood), parent/ (ParentMode),
│       │                  # clinic/ (ClinicSummary, ClinicianApp), MealLogger
│       ├── components/    # TodayIntake, NextFoods, WeekChart, WeeklyReport, HeroAvatar, TraceViewer, ...
│       └── lib/           # api, types, intake, kid (powers, forms), i18n (en/hi/mr), reminders, report, pin
├── Dockerfile, render.yaml, DEPLOY.md
└── task.md                # build checklist
```

---

## 🔬 Tests

`cd backend && python -m pytest -q` (125 tests, all passing):
- `test_fuzzy.py`, `test_rules.py`: fuzzification, firing strengths, MYCIN CF combination, severity-priority
  decision, danger signs.
- `test_zscore.py`: WHO weight-for-height and BMI-for-age z-scores against the official tables, indicator
  choice by age and height, MUAC classification.
- `test_dietary.py`: nutrient aggregation, ICMR RDA percentages, weighted GI, NOVA classification.
- `test_trace.py`, `test_api.py`: end-to-end trace (school-age child, missing z-score, severe MUAC never
  outvoted), assessment, history and clinician override endpoints.
- `test_intake.py`: daily totals across meals, meal slots, per-meal shares, status bands, averages over logged
  days, added-sugar limit, ICMR age groups, family privacy.
- `test_suggest_demo.py`: food suggestions (lowest gap first, sugar and energy limits, each food fills its own
  gap), suggestion foods exist in the dataset, the sample week, sample child creation and removal.
- `test_profiles.py`: nickname/avatar, who logged a meal, deleting a log, kid foods exist in the dataset, Zen range.
- `test_food_match.py`, `test_food_alerts.py`, `test_food_vision.py`, `test_identify.py`: food scanner matching,
  alerts and the Gemini client (mocked).
- `test_auth.py`, `test_child_api.py`, `test_packaged_*.py`, `test_explainer.py`: roles and access, child
  records, barcode lookup, explainer fallback.

---

## ⚠️ Limitations

- **Not a medical diagnosis.** It flags risk and explains why; a doctor decides.
- **Expert CFs and fuzzy boundaries** come from WHO cut-offs and the developers' judgement; they have not been
  elicited from or validated with clinicians yet.
- **Portions are estimates**: typical child portions, or grams estimated from a photo; parents can correct them.
- **Added sugar is estimated** from the dish's NOVA group; the dataset has no free-sugar column.
- **Photo recognition** depends on a free Gemini quota (20 requests/day) and on the dish being in the dataset.
- **Reminders when the app is closed** come from a calendar file; there is no push server.
- **Hindi and Marathi** read-aloud uses the phone's voices; phones without a Marathi voice use a Hindi one.

## 🔭 Future work
- Portion size from the photo with object detection / segmentation (YOLO, SAM).
- Push notifications, more Indian languages, and weight/height history charts.
