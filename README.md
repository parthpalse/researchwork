# Trust-First AI Nutrition Risk System

**TY Mini Project (EXCP, K. J. Somaiya)**  
*Scope: Ages 4–10, Parent-facing meal guidance with clinical risk flagging and auditable fuzzy logic.*

---

## 🌟 Core Architecture & Novelty

```
[Child Intake Form] ────┐
(Age, Weight, Height,   │
 MUAC, Growth Trend)    ▼
                   [WHO Z-Score Engine] (LMS Method)
                        │
[20,000 Indian Dishes] ─┼───────────────► [Fuzzification Layer]
 (Meal logs, Nutrients, │                  (Triangular & Trapezoidal MFs)
  GI, NOVA Class)       ▼                           │
                   [Dietary Engine]                 ▼
                  (ICMR RDA Comparison)    [Fuzzy Rule Engine]
                                           (MYCIN Certainty Factors)
                                                    │
                                                    ▼
                                            [Trace Object] ◄── Auditable JSON Artifact
                                                    │
                                                    ├──► [Clinician Audit View + Override]
                                                    │
                                                    ▼
                                         [LLM Explanation Layer]
                                         (Claude API with Fallback)
                                                    │
                                                    ▼
                                           [Warm Parent View]
```

### Key Engineering Principles
1. **The LLM Explanation Layer NEVER receives raw scores or raw inputs** — only the structured, validated **Trace Object**.
2. **Hand-Rolled Explainable Fuzzy Inference**: Transparent triangular and trapezoidal membership functions and MYCIN combination rule instead of black-box ML.
3. **Dual Risk Evaluation**:
   - **Anthropometric Risk**: WHO Weight-for-Height Z-score + Mid-Upper Arm Circumference (MUAC) + Growth Trend.
   - **Dietary Risk**: Actual consumed dishes mapped against a **20,000 Indian Dishes database** and ICMR 2020 Recommended Dietary Allowances (RDA).
4. **Non-Punitive Communication**: LLM prompt strictly enforces warm, supportive tone without red/green blaming or confidence numbers shown to parents.
5. **Full Clinical Traceability**: Clinicians can inspect every rule fired, firing strength, antecedent membership, and record overrides with justification logging.

---

## 📁 Repository Structure

```
research/
├── backend/
│   ├── config/
│   │   ├── thresholds.yaml        # Fuzzy boundaries & expert Certainty Factors (no magic numbers)
│   │   └── rda_children.yaml      # ICMR 2020 RDA tables for ages 4-10
│   ├── data/
│   │   └── indian_dishes.csv      # Master database of 20,000 Indian dishes
│   ├── db/
│   │   └── migrations/            # Raw SQL forward-only migrations
│   ├── src/
│   │   ├── api/                   # FastAPI endpoints (assess, history, clinician, meals, trace)
│   │   ├── db/                    # SQLite (local) or Supabase Postgres connection manager
│   │   ├── engine/                # Pure logic: fuzzy, rules, WHO z-score, dietary, trace_builder
│   │   ├── llm/                   # Claude API integration with exponential backoff & template fallback
│   │   ├── models/                # Pydantic v2 data models
│   │   └── main.py                # App entrypoint with batch dataset loading
│   └── tests/                     # Comprehensive pytest test suite (100% passing)
│
└── frontend/
    ├── src/
    │   ├── components/            # RiskBadge, NutrientChart, DishSearch, TraceViewer
    │   ├── lib/                   # API client and TypeScript interfaces
    │   ├── pages/                 # IntakeForm, MealLogger, ParentView, ClinicianView
    │   ├── App.tsx                # Main view router
    │   └── main.tsx
    ├── package.json
    └── vite.config.ts
```

---

## 🚀 Quickstart Guide

### 1. Backend Setup & Testing

```bash
cd backend

# Run all pure-logic & integration tests
python -m pytest tests/ -v

# Run the backend server
python -m uvicorn src.main:app --reload --port 8000
```

API docs will be available at: `http://localhost:8000/docs`

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

Dashboard will be live at: `http://localhost:5173`

### 3. Deploy (free, installable on phones)

**Live:** https://nutriscan-jlp1.onrender.com (Render free plan — first open after a quiet
period takes ~30–60 s). On a phone, open it and choose *Install app / Add to Home Screen*.

One Docker service on Render serves both the API and the app, and phones can install
it from the browser (PWA). Every push to `main` redeploys. Step-by-step: [DEPLOY.md](DEPLOY.md).

---

## 👪 One App, Three Modes: Child, Parent, Clinic

The app answers one question: **how much is this child eating, and is it enough?** Every meal logged
on a day is added up and compared with the ICMR 2020 daily needs for the child's age
(`backend/config/rda_children.yaml`).

```
Sign up ─► Setup (child's name + animal → age, height, weight, MUAC → parent PIN)
        │
        ├─► 🧒 KID MODE (opens by default)
        │     📸 Snap my food  /  🍽️ Pick my food  →  "How much did you eat?"  →  powers grow, stars unlock
        │     power forms ⚡→🔥→🌩️→🌪️→🌌→🧘 Zen Master (balanced day) · my week
        │     tap a superpower to learn which foods give it · 🔊 reads aloud · 🔒 grown-ups
        │                       │ parent PIN
        │                       ▼
        ├─► 👩 PARENT MODE    Today · Add food · Growth      (switch child, add child, back to Kid mode)
        │                       │ "Clinic" button
        │                       ▼
        └─► 🩺 CLINIC MODE    one-page summary for the doctor, printable
Doctor accounts (invite code) open straight into Clinic with a patient list.
```

| Mode | Who | What it does |
|---|---|---|
| **Kid** (default) | The child, 4–10 y | No numbers, no scolding. An energy tank, four meal pictures, five **superpowers** (protein = strong muscles, calcium = strong bones, iron = super energy, vitamin C = germ shield, fibre = happy tummy). The child logs food by **photo** or by tapping one of 12 everyday foods, then says how much they ate (all / half / a little). The app shows which powers that food grew, and any new star. Tapping a power explains it and shows the foods that give it. 🔊 reads every screen aloud. Entries are saved as "added by child". If the photo scanner is unavailable, the child is sent to *Pick my food*. **Power forms:** the child's animal powers up one form per superpower unlocked (Spark ⚡ → Blaze 🔥 → Thunder 🌩️ → Storm 🌪️ → Cosmic 🌌), with an original glow, ring and sparks, and a transform screen read aloud. The top form, **Zen Master 🧘**, is earned by a *balanced* day, not by eating the most: all five powers, energy within 90–130 % of the day's need and added sugar within the limit (`kid_mode.zen` in `intake.yaml`). A hint names the next form, and *My week* shows the form reached each day. **Languages:** kid mode (screens, foods and read-aloud) in English, हिन्दी or मराठी, chosen in parent mode. **Meal reminders:** when a meal's time has passed with nothing logged, kid mode shows a friendly nudge. |
| **Parent** (behind a 4-digit PIN) | Mother / caregiver | **Today:** what was eaten at each meal vs the day's need, nutrient status in words (tap a nutrient for *why*: the ICMR target, the band rules and how much each meal gave), **What to add next** (everyday foods that fill today's lowest nutrients without going over energy or added sugar, one tap to log), every entry (with who added it) and delete. **Week:** 7-day chart and a printable **weekly report** (days each need was met, what to work on, what is going well). **Add food:** photo scan with calories, macros and alerts; barcode; search of 20,000 dishes. **Growth:** the latest check in warm words, **Why this result?** (the full expert-system trace), and "Check now" (measurements + today's food) or "Update measurements". **Menu:** switch, add or remove a child, add a **sample child** with a week of meals, change name or animal, kid-mode language, **meal reminders** (times, a calendar file with daily alarms, notifications while the app is open), change PIN. |
| **Clinic** (from parent mode) | Doctor, via the parent's phone or a doctor account | Patient details, WHO weight-for-height z-score and MUAC band, latest assessment and rule-derived note, dietary risk, 7-day intake vs RDA, weekly report, assessment history, meal log, full fuzzy-rule trace. Print / save as PDF. Only doctor accounts can override (enforced by the server). |

- The PIN is a child lock stored (hashed) on the device; the account itself is protected by the
  Supabase password. Parent or clinic mode left in the background for 3 minutes locks back to kid
  mode. "Forgot PIN?" signs out; signing in again sets a new PIN.
- Endpoints: `GET /api/child/{id}/intake?today=YYYY-MM-DD&days=7`, `DELETE /api/meal-log/{id}`;
  `POST /api/meal-log` takes `meal_slot` and `source` (`child` / `parent`); children have an optional
  `nickname` and `avatar`. Kid foods, portions, tracked nutrients and status bands live in
  `backend/config/intake.yaml`.
- Days with nothing logged are shown as "no log" and left out of averages.
- `GET /intake` also returns `suggestions` (rules and candidate foods in `backend/config/suggestions.yaml`) and,
  per day, `slot_amounts` (each meal's share of every nutrient). `POST /api/demo-child` creates the sample
  child from `backend/config/demo.yaml`; `DELETE /api/child/{id}` removes a child with their meals and checks.
- Age groups follow ICMR completed years (4–6 y = 48–83 months, 7–9 y = 84–119 months).
- Without a Claude key, the explanation falls back to a template that follows the risk level and the
  meals (it no longer tells every child they need attention).

---

## 📷 Food Scanner (photo → dishes → nutrients)

In the **Meal Logger** tab, *Scan a Meal Photo* lets a parent take or upload a photo.
Gemini (free tier) describes each food as a base ingredient + cooking method + fat +
grams, chosen from the dataset's own lists; the backend matches each part to one of the
20,000 dishes (blocked by ingredient, `rapidfuzz`), then returns calories, macros and
child-specific alerts (added sugar, sodium, low protein, allergens). The parent checks
and edits the portions before adding them to the meal log. Photos are never stored.

- Setup: put a free key from https://aistudio.google.com/ in `backend/.env` as `GEMINI_API_KEY=`.
- Endpoints: `POST /api/identify-food`, `POST /api/scan-summary`.
- Settings, limits and allergen map: `backend/config/food_scanner.yaml`.
- Free tier quota is small (`gemini-2.5-flash`: 20 requests/day); the scanner falls back
  to `gemini-2.5-flash-lite` automatically when rate-limited.
- Packaged food: the *Packaged Food (Barcode)* card looks up a barcode in Open Food Facts
  (free, no key) via `GET /api/packaged/{barcode}`, caches it in `packaged_products`, and
  logs it like any dish. Settings and allergen-tag map: `backend/config/packaged_food.yaml`.
- Measured on 15 real photos: main dish named correctly 15/15, median latency ~5 s.
  Details, limitations and roadmap: [FOOD_SCANNER_PROGRESS.md](FOOD_SCANNER_PROGRESS.md).

---

## 🔬 Evaluation & Testing Summary

Run `pytest` in `backend/` to verify:
- `test_fuzzy.py`: Triangular, trapezoidal, left-shoulder, right-shoulder, and categorical fuzzification.
- `test_rules.py`: Firing strengths, antecedent evaluation, MYCIN CF combination.
- `test_zscore.py`: WHO LMS weight-for-height z-score calculation and MUAC classification.
- `test_dietary.py`: Multi-dish nutrient aggregation, ICMR RDA percentages, weighted GI, and NOVA classification.
- `test_trace.py`: End-to-end trace assembly for healthy vs. severe risk children.
- `test_api.py`: FastAPI endpoints for health check, assessment, trace history, and clinician override.
- `test_food_match.py`: Ingredient blocking, fuzzy ingredient match, cooking-method fallback, real-dataset roti match.
- `test_food_alerts.py`: Meal totals, added-sugar vs natural sugar, age-specific sodium/sugar/protein alerts, allergens.
- `test_food_vision.py`: Gemini client with mocked HTTP — retries, backoff, model fallback on 429, key handling.
- `test_identify.py`: Food scanner endpoints with mocked Gemini and dish DB — validation, matching, alerts.
- `test_intake.py`: Daily totals across meals, meal slots, % of RDA and status bands, averages over logged days, family privacy.
- `test_profiles.py`: Child nickname/avatar, who logged a meal, deleting a log (own family only), kid food list exists in the dataset.
- `test_auth.py`, `test_child_api.py`, `test_packaged_*.py`, `test_explainer.py`: login roles and access, child records, barcode lookup, Claude explainer fallback.
