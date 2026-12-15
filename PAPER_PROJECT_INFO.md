# NutriScan — project information for the research paper

Everything here is taken from the code, configuration and data in this repository (branch
`feature/improvements`, 15 Dec 2026). Numbers were measured or computed from the project itself. Use it as
the factual base; the literature review and citations are yours to do. Items marked **[verify]** are
standards or sources the project relies on, so check and cite the original documents.

---

## 1. Title and one-paragraph summary

**Title (official):** An AI-Based Healthy Nutrition Expert System for Children
**App name:** NutriScan · **Live:** https://nutriscan-jlp1.onrender.com · TY Mini Project, EXCP, K. J. Somaiya

**Summary.** NutriScan is a web/mobile application that estimates how much a child aged 4–10 eats each
day and whether it meets age-specific needs. Meals are logged by photo (a vision–language model maps the
photo onto a 20,000-dish Indian food composition dataset), by tapping one of 12 everyday foods, by barcode
or by search. Daily totals are compared with ICMR 2020 Recommended Dietary Allowances. A rule-based expert
system combines WHO anthropometry (an age-appropriate growth z-score from WHO's official LMS tables: weight-for-height
up to 5 years, BMI-for-age after; MUAC; growth trend) with dietary intake using fuzzy membership functions and
MYCIN certainty factors. WHO danger signs and a severity-priority decision policy make sure a severe sign is never
outvoted by milder rules, and every inference step is stored as an auditable trace. A large language model only rewrites the trace into warm parent-facing language and never decides
the risk. The same data is presented in three modes: a gamified, multilingual kid mode, an informative
parent mode, and a printable clinic summary with clinician override.

---

## 2. Problem and motivation (what the project addresses)

- Parents of young children rarely know whether a day's food meets the child's needs; existing calorie
  apps target adults, Western foods and numeric tracking.
- Indian home cooking is ingredient × cooking method × fat, which generic food databases represent poorly.
- Nutrition risk tools that use black-box ML are hard to trust in a clinical context; clinicians need to see
  *why* a child was flagged and be able to override it.
- Children are the ones eating; involving them (and not just reporting on them) can change behaviour, but
  child-facing tools must avoid numbers, blame and diet culture.

## 3. Contributions you can claim (all implemented)

1. **Explainable hybrid expert system**: age-appropriate WHO LMS z-score (weight-for-height ≤ 5 y, BMI-for-age
   > 5 y, from WHO's official tables) + fuzzy inference (triangular / trapezoidal / shoulder membership
   functions) + MYCIN certainty-factor combination + danger-sign override and severity-priority decision, with
   all thresholds, rules and the decision policy in configuration files (no hard-coded constants).
2. **Trust-first LLM use**: the LLM receives only the structured trace, must return a fixed JSON schema
   (parent message, next step, clinician note), and is replaced by a deterministic template if unavailable.
3. **Photo → dataset mapping for Indian food**: the vision model is constrained (JSON schema with enums) to
   the dataset's own 130 base ingredients, 9 cooking methods and 7 fats; a fuzzy matcher then picks the
   dish row. 15/15 dishes named correctly on a 15-photo benchmark.
4. **Daily intake engine** over multiple meals per day, per-meal contribution, 7-day averages over logged
   days only, and an added-sugar estimate (NOVA-based) for the WHO free-sugar limit.
5. **Rule-based food recommender** that fills the lowest nutrient gaps under energy and added-sugar
   constraints.
6. **Three-audience design**: gamified kid mode (superpowers, power forms, balanced-day goal, read-aloud,
   English/Hindi/Marathi), parent mode behind a PIN, clinic mode with full trace and override.

---

## 4. System architecture

```
 Child details ─► WHO growth z (LMS, by age) ──────┐
                                                   ▼
 Meals ─► 20,000-dish dataset ─► Intake engine ─► Fuzzification ─► Rule base (9 rules) ─► MYCIN ─► danger signs + severity priority
 (photo/pick/     (per 100 g)    day totals, %RDA,                                             │
  barcode/search)                per meal, 7-day avg                                           ▼
                                      │                                               Trace object (JSON, stored)
                                      ├─► Food suggestions                              │            │
                                      ▼                                                 ▼            ▼
                     Kid / Parent / Clinic views  ◄──────────────────────────── LLM explainer   Clinician
                                                                               (schema, fallback)  override
```

**Pipeline of one assessment** (`backend/src/engine/trace_builder.py`):
1. Age-appropriate growth z-score from weight, height, age, sex (WHO LMS; section 5.1).
2. Fuzzify anthropometric inputs: z-score, MUAC, growth trend (categorical). If no WHO table covers the child,
   the z-score is left out (no rule can fire on missing evidence).
3. Fuzzify dietary inputs (if the day's meals are given): protein %RDA, iron %RDA, sugar (g), carbohydrate-weighted
   glycaemic index, weighted NOVA score.
4. Merge memberships → fire rules → combine with MYCIN → check danger signs → pick the final level with the
   severity-priority policy → store the trace.

**Technology stack**

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, pandas, rapidfuzz, PyYAML |
| Database | SQLite (local/tests) or Supabase Postgres via asyncpg; forward-only SQL migrations |
| Auth | Supabase (JWT), roles parent / clinician (invite code), per-family access control |
| LLMs | Claude (`claude-haiku-5-5`) for explanations; Gemini 2.5 Flash (fallback Flash-Lite) for food photos |
| External data | Open Food Facts (barcodes) |
| Frontend | React 18, TypeScript 5, Vite 5, Tailwind CSS 3, installable PWA |
| Deployment | One Docker container on Render (free tier); auto-deploy from `main` |
| Size | ≈ 9,800 lines of application code (backend + frontend), ≈ 2,000 lines of tests, 125 automated tests |

---

## 5. Methods (with the exact parameters)

### 5.1 Anthropometry: age-appropriate WHO growth z-score (`engine/zscore.py`, `data/who/`)
- Indicator chosen by age, as WHO recommends:
  - **≤ 60 months and height 65–120 cm → weight-for-height** (WHO Child Growth Standards 2006);
  - **otherwise → BMI-for-age**: WHO Child Growth Standards 2006 up to 60 months (table by age in days,
    days = months × 30.4375), WHO Growth Reference 2007 from 61 months (table by month, 5–19 y).
  Both indicators use the same cut-offs (< −2 wasting / thinness, < −3 severe), so one set of fuzzy
  functions serves both. **[verify: WHO 2006 standards; de Onis et al. 2007, Bull WHO 85:660–667]**
- L, M, S come from WHO's **official machine-readable tables** (the files used by WHO's own `anthro` and
  `anthroplus` R packages), stored unchanged in `backend/data/who/` with their source. Weight-for-height is
  linearly interpolated between WHO's 0.1 cm entries.
- LMS formula: z = ((X/M)^L − 1) / (L·S) for L ≠ 0; z = ln(X/M)/S for L = 0 (X = weight or BMI).
- Beyond ±3 SD WHO's restricted adjustment is applied: z = 3 + (X − SD3)/(SD3 − SD2) above +3,
  z = −3 + (X − SD3neg)/(SD2neg − SD3neg) below −3 (as in WHO's software).
- If no table covers the child (e.g. over 19 years), the z-score is recorded as missing with the reason and
  left out of inference.
- MUAC bands (crisp, for display): < 11.5 cm severe, 11.5–12.5 cm moderate, > 12.5 cm normal. **[verify: WHO/UNICEF MUAC cut-offs]**
- Correctness note (for your own records): an earlier version used a hand-typed weight-for-height table
  covering 65–120 cm in 1 cm steps; checked against WHO's file, 111 of its 112 rows were wrong (e.g. boy
  100 cm median 13.95 kg vs WHO 15.36 kg). It was replaced by the official tables, and the tests now check
  official medians (z = 0 at WHO's M).

### 5.2 Fuzzy sets (`config/thresholds.yaml`)
Membership functions: triangular (a, b, c), left shoulder (1 at ≤ a, 0 at ≥ b), right shoulder (0 at ≤ a, 1 at ≥ b).

| Input | Set | Type | Parameters |
|---|---|---|---|
| Growth z (WFH or BMI-for-age) | severely_low | left shoulder | −3.0, −2.0 |
| | low | triangular | −3.0, −2.5, −1.0 |
| | normal | triangular | −1.0, 0.0, 1.0 |
| | high | right shoulder | 1.0, 2.0 |
| MUAC (cm) | severe_risk | left shoulder | 11.0, 11.5 |
| | moderate_risk | triangular | 11.0, 12.0, 13.0 |
| | normal | right shoulder | 12.5, 13.5 |
| Protein (% RDA) | deficient | left shoulder | 30, 50 |
| | low | triangular | 40, 65, 80 |
| | adequate | triangular | 70, 100, 130 |
| | excess | right shoulder | 120, 150 |
| Iron (% RDA) | deficient | left shoulder | 30, 50 |
| | low | triangular | 40, 65, 80 |
| | adequate | right shoulder | 75, 100 |
| Sugar (g/day) | normal | left shoulder | 20, 30 |
| | moderate_excess | triangular | 25, 37.5, 50 |
| | high_excess | right shoulder | 45, 55 |
| Glycaemic index (carb-weighted) | low | left shoulder | 45, 55 |
| | medium | triangular | 50, 62.5, 75 |
| | high | right shoulder | 70, 80 |
| NOVA score (serving-weighted mean) | minimally_processed | left shoulder | 1.3, 1.7 |
| | processed | triangular | 1.5, 2.0, 2.5 |
| | ultra_processed | right shoulder | 2.3, 2.7 |
| Growth trend | declining / stable / improving | categorical | 1.0 for the reported value |

### 5.3 Rule base (9 rules)

| Rule | IF | THEN | Expert CF |
|---|---|---|---|
| R1 | z severely_low AND MUAC severe_risk | risk = high | 0.90 |
| R2 | z low AND trend declining | risk = moderate | 0.70 |
| R3 | z normal AND MUAC normal | risk = low | 0.85 |
| R4 | MUAC severe_risk | risk = high | 0.75 |
| R5 | trend declining | risk = moderate | 0.60 |
| R6 | protein deficient AND trend declining | risk = high | 0.80 |
| R7 | sugar high_excess AND GI high | dietary_risk = high | 0.70 |
| R8 | iron deficient | micronutrient_risk = moderate | 0.75 |
| R9 | NOVA ultra_processed | dietary_risk = moderate | 0.65 |

### 5.4 Inference (`engine/rules.py`)
- Firing strength = min(memberships of the antecedents) × expert CF (AND = minimum t-norm). Rules with strength 0 are dropped.
- Rules with the same conclusion are combined with the MYCIN rule for positive evidence:
  CF = CF₁ + CF₂ (1 − CF₁), applied iteratively. **[verify: Shortliffe & Buchanan, MYCIN, 1975]**
- Levels from different categories (risk, dietary_risk, micronutrient_risk) are merged per level with the
  same MYCIN rule.
- **Danger signs** (`danger_signs` in `thresholds.yaml`) are single WHO cut-offs that set the result on their own:

  | Sign | Condition | Level | CF | Reason |
  |---|---|---|---|---|
  | D1 | MUAC < 11.5 cm | high | 0.95 | WHO cut-off for severe acute malnutrition |
  | D2 | growth z < −3 | high | 0.95 | severe wasting / severe thinness |

- **Decision policy** (`final_decision`): *severity priority*: the most severe level (high → moderate → low)
  whose combined CF ≥ 0.5 is chosen; if none reaches 0.5, the level with the highest CF. A danger sign then
  sets a floor: the result is never milder than the sign's level, and its confidence is
  max(combined CF of that level, sign CF). If no rule fires and no sign is present → low, CF 0.
  The trace records which of these decided (`decision.chosen_by`: severity / max_cf / danger_sign / none).
- Why: with a plain "highest CF wins" choice, several mild rules reinforcing each other through MYCIN can
  outvote one severe finding (see example B).
- The trace stores: memberships, every fired rule (antecedents, strength, CF), combined CF per level, dietary
  gaps (membership "deficient" > 0.5) and excesses, danger signs, the decision method, final level and confidence, growth z-score with its indicator and BMI,
  and MUAC band.

### 5.5 LLM explanation layer (`llm/explainer.py`, `llm/prompts.py`)
- Input: the trace JSON only (no raw measurements). Output: JSON schema with `parent_message`,
  `suggested_next_step`, `clinician_note` (structured output enforced by the API).
- System prompt rules: warm, non-punitive, no red/green framing, no numeric confidence for parents, one small
  achievable next step, clinician note references rule IDs.
- Retries with exponential backoff; on any error, missing key or unfinished reply → deterministic template
  that follows the risk level, gaps and excesses (so the system works fully offline from the LLM).

### 5.6 Dietary intake engine (`engine/dietary.py`, `engine/intake.py`, `config/intake.yaml`)
- Nutrients per dish are per 100 g; amount eaten = servings × grams / 100.
- Day total = sum over all meals logged that day (breakfast, lunch, snack, dinner, other); each meal's share is
  kept for explanation.
- Tracked: energy, protein, iron, calcium, fibre, vitamin C (needs) and added sugar (limit).
- Status bands: need < 60 % of RDA = low, 60–130 % = good, > 130 % = high; limit > 100 % = over.
- 7-day average uses **logged days only** (a day with no log is unknown, not "ate nothing").
- Added sugar estimate: sugar from dishes outside NOVA group 1 (NOVA 1 = whole fruit, plain milk/curd,
  vegetables, pulses, whose sugars are intrinsic), compared with the WHO free-sugar limit. **[verify: WHO 2015 sugars guideline; NOVA, Monteiro et al.]**
- Carbohydrate-weighted GI = Σ(GIᵢ × carbsᵢ) / Σ carbsᵢ; NOVA score = Σ(group × share of servings).

**ICMR 2020 RDA used** (`config/rda_children.yaml`) **[verify: ICMR-NIN Nutrient Requirements for Indians, 2020]**

| Per day | 4–6 y (48–83 mo) | 7–9 y (84–119 mo) |
|---|---|---|
| Energy | 1360 kcal | 1700 kcal |
| Protein | 16 g | 23 g |
| Calcium | 550 mg | 650 mg |
| Iron | 11 mg | 15 mg |
| Fibre | 20 g | 25 g |
| Vitamin C | 27 mg | 33 mg |
| Sugar limit (WHO free sugars) | 25 g | 30 g |
| Sodium upper limit (NASEM 2019) | 1500 mg | 1500 mg |

### 5.7 Food photo recognition (`llm/food_vision.py`, `engine/food_match.py`, `config/food_scanner.yaml`)
1. Photo resized to 640 px in the browser; never stored.
2. Gemini 2.5 Flash (temperature 0.1) must answer in a JSON schema whose enums are the dataset's 130 base
   ingredients, 9 cooking methods and 7 fats; each food is split into 1–3 components with estimated grams.
3. Matching: ingredient name fuzzy-matched (rapidfuzz, score ≥ 85) → search only that ingredient's rows →
   score cooking method (weight 3), fat (2), style (1); if the method does not exist for that ingredient,
   similar methods get partial credit (0.6 / 0.4 / 0.2), never a fattier method by accident.
4. Confidence = ingredient match × model confidence × attribute match; < 0.60 is shown as "please check".
   Grams clamped to 5–600 g. The parent reviews and edits before saving.
5. Reliability: retries with backoff, 30 s timeout, ≤ 1 call / 6 s, automatic switch to Flash-Lite on HTTP 429.
6. Meal alerts: added sugar or sodium above ⅓ of the daily limit, protein below half of a meal's share,
   allergens from ingredients and cooking fat.

### 5.8 Food recommender (`engine/suggest.py`, `config/suggestions.yaml`)
- Gaps = need nutrients below 100 % of target today, lowest first. 21 candidate everyday foods with child portions.
- Constraints: portion energy ≤ remaining energy (only foods ≤ 90 kcal once energy is met); portion added
  sugar ≤ remaining allowance.
- A food must fill ≥ 10 % of its own gap; score = fill of main gap + 0.3 × fill of other gaps; gaps shrink
  after each pick; up to 3 suggestions.

### 5.9 Gamification (kid mode)
- Five "superpowers" = nutrients (protein, calcium, iron, vitamin C, fibre); a power unlocks at 70 % of the
  day's target.
- Power forms = number of powers unlocked (levels 1–5). The top form ("Zen Master") requires a *balanced*
  day: all five powers, energy 90–130 % of need, added sugar within the limit, so the game rewards
  balance, not overeating.
- No numbers or scores shown to the child; read-aloud (Web Speech API) in English, Hindi and Marathi.

---

## 6. Dataset (`backend/data/indian_dishes.csv`)

| Property | Value |
|---|---|
| Rows (dish variants) | 20,000 |
| Columns | 23 (ID, ingredient, variant name, category, cooking method, fat, moisture, energy, protein, fat, carbohydrate, fibre, sugars, calcium, iron, zinc, potassium, sodium, vitamin C, thiamin, folate, GI estimate, NOVA group) |
| Base ingredients | 130 |
| Categories | 12 (pulses/legumes 3,504; meats/poultry 2,420; other vegetables 2,420; roots/tubers 2,178; leafy vegetables 1,936; dairy 1,818; cereals/millets 1,786; gourds 1,452; cruciferous 968; fruits 525; spices/condiments 510; snacks/sweets 483) |
| Cooking methods | 9 (boiled, deep-fried, fermented, gravy-stewed, griddled/tava, pressure-cooked, raw, roasted, shallow-fried/tadka) |
| Cooking fats | 7 (coconut oil, ghee, groundnut oil, mustard oil, no added fat, refined oil, sunflower oil) |
| Styles | home-style, low-oil, rich/festive, restaurant-style (≈ 4,920 each) |
| NOVA groups | 1: 640 · 2: 4 · 3: 19,356 |
| Energy per 100 g | mean 232 kcal, median 187, range 8.8–900 |

Note: the dataset is generated as ingredient × method × fat × style, so it describes ingredients as cooked,
not named composite dishes (e.g. "idli" = rice + urad dal, fermented). Its provenance and validation should be
described (and cited) in the paper. **[verify: dataset source]**

---

## 7. Evaluation that exists (real numbers)

### 7.1 Food photo recognition (15 labelled Wikimedia Commons photos, child age 6)
| Measure | Result |
|---|---|
| Main dish named correctly | **15 / 15** (biryani, roti, chole bhature, dal-rice, idli-sambar, jalebi, dalia khichdi, masala dosa, palak paneer, poha, rajma chawal, samosa, upma, poori-aloo, boiled egg) |
| Latency, Gemini 2.5 Flash | min 3.4 s · median 5.3 s · max 17.4 s |
| Latency, Flash-Lite fallback (9 photos) | min 4.4 s · median 5.1 s · max 5.8 s |
| Calorie / portion accuracy | **not measured** (needs weighed reference meals) |

Errors found and fixed during the test: rice with an unavailable method matched deep-fried rows (biryani
1,261 → 678 kcal after the closest-method fallback); sugar alerts on natural sugars (fixed: added sugar only);
Flash-Lite less precise (chole read as black chana). The benchmark is repeatable: `backend/eval/run_eval.py`.

### 7.2 Software verification
125 automated tests (pytest), all passing: membership functions, rule firing and MYCIN combination,
severity-priority decision and danger signs, WHO z-scores checked against the official tables (medians, both
indicators, indicator choice by age and height), nutrient aggregation, trace assembly, API endpoints, access control between families, intake
totals and averages, added-sugar limit, age groups, food matching, alerts, vision client (mocked), barcode
lookup, explainer fallback, recommender constraints, sample data.

### 7.3 Worked examples (real output of the engine)

Inputs are the same as before the fix, so they can be shown as a before/after comparison.

**A: healthy girl, 6 y, 115 cm, 19.5 kg, MUAC 15.5, stable; adequate diet** → BMI 14.7, BMI-for-age z = −0.35
(WHO 2007); z membership normal 0.65; fired R3 (0.55); no danger sign; final **low**, CF 0.55 (severity
priority: no high/moderate evidence).
*Before the fix:* wrong weight-for-height table, z = −0.26, low CF 0.63.

**B: boy, 5 y (60 mo), 108 cm, 13.0 kg, MUAC 11.3 cm, declining; protein 6 g, iron 4 mg, sugar 50 g, GI 78,
mostly ultra-processed** → weight-for-height z = −3.77 (WHO 2006, restricted adjustment below −3), MUAC
band severe; z membership severely_low 1.0; fired R1 0.36, R4 0.30, R5 0.60, R6 0.50, R7 0.35, R8 0.51,
R9 0.65; combined high 0.85, moderate 0.93; danger signs **D1** (MUAC 11.3 < 11.5) and **D2** (z −3.77 < −3);
final **high**, CF 0.95, decided by danger sign (severity priority alone would also give high, 0.85 ≥ 0.5);
gaps: protein, iron.
*Before the fix:* z = −2.38 (wrong table), R2 also fired; highest CF won → **moderate** 0.98 for a child
with severe MUAC.

**C: boy, 8 y (100 mo), 128 cm, 18 kg, MUAC 14, stable** → BMI 11.0, BMI-for-age z = −4.60 (WHO 2007), i.e.
severe thinness; no rule fires (R1 also needs a severe MUAC, R3 needs a normal z); danger sign **D2**; final
**high**, CF 0.95.
*Before the fix:* 128 cm is outside the weight-for-height table → error → z set to 0 → R3 fired as "normal
growth" → **low**, CF 0.85, on evidence that did not exist.

**C′ (control): boy, 8 y, 128 cm, 25 kg, MUAC 16, stable** → BMI 15.3, BMI-for-age z = −0.33; R3 0.57;
final **low**, CF 0.57. (Shows the school-age path also gives normal results for a normal child.)

### 7.4 Evaluation still missing (what a paper reviewer will ask for)
- Clinical validation: agreement with a paediatrician/dietitian on a set of real or vignette cases
  (accuracy, sensitivity for high risk, Cohen's kappa).
- Portion / calorie accuracy against weighed meals.
- Usability: parents (e.g. SUS questionnaire) and children (task completion, engagement over a week).
- Sensitivity analysis of the fuzzy thresholds and expert CFs.
- Recommender evaluation (e.g. how often suggestions close the gap; dietitian rating).

---

## 8. Limitations found in the current system (be honest about these)

1. **Resolved in this version:** z-scores now come from WHO's official tables and use BMI-for-age after
   5 years (previously weight-for-height only, 65–120 cm, from a hand-typed table with wrong values; taller
   children got z = 0). Remaining limit: BMI-for-age does not separate stunting; height-for-age is not used.
2. **Resolved in this version:** danger signs (MUAC < 11.5 cm, z < −3) and severity-priority decision. Remaining
   limit: the min_cf threshold (0.5) and the danger-sign CF (0.95) are design choices, not clinically elicited;
   bilateral oedema (a WHO SAM criterion) is not an input.
3. The risk engine's sugar input uses total sugar, while the intake view uses the added-sugar estimate.
4. Expert CFs and fuzzy boundaries are set by the developers from guidelines, not elicited from or
   validated with clinicians.
5. Added sugar is estimated from NOVA groups (the dataset has no free-sugar column).
6. Portions are typical child portions or estimated from photos; photo recognition depends on a free daily
   quota (20 requests/day on Flash).
7. One day of intake is noisy; the 7-day view helps but no long-term trend model exists.
8. Not a diagnostic device; it flags and explains risk for a clinician to decide.

## 9. Future work (as planned in the project)
- Height-for-age (stunting) and bilateral oedema as further inputs; danger signs for dietary extremes.
- Sensitivity analysis of min_cf and the expert CFs against clinician labels.
- Portion estimation from images with detection/segmentation (YOLO, SAM) and a reference object.
- Clinical validation study and usability study; elicit CFs from clinicians.
- Push notifications, more Indian languages, growth history charts.

---

## 10. Design choices worth describing (HCI / ethics)
- **Three audiences, one data model**: the child sees powers and forms, the parent sees words and gaps, the
  doctor sees numbers, rules and history.
- **Non-punitive language** everywhere; the child never sees numbers or "bad" labels; sweets get a gentle
  "that's enough for today".
- **Balanced-day goal** in the game to avoid rewarding overeating.
- **Privacy**: photos never stored; families see only their own children (other IDs return 404); the parent
  PIN is a device child-lock (hashed), the account uses Supabase authentication; clinicians need an invite
  code; only clinicians can override, and overrides are logged with a reason.
- **Graceful degradation**: works without the LLM (template explanations) and without the photo model
  ("pick my food").
- **Configuration over code**: every threshold, CF, RDA value, kid-mode food and recommender rule lives in YAML,
  so domain experts can change them without touching code.

## 11. Figures and tables you can make from this project
- Architecture diagram (section 4) · membership function plots for growth z and MUAC (parameters in 5.2)
- Rule table (5.3) · RDA table (5.6) · dataset statistics (6) · benchmark table (7.1)
- Worked inference example B as a step-by-step figure (memberships → rules → MYCIN → danger signs → final)
- Before/after table for examples A, B, C (section 7.3): a strong argument for danger signs and BMI-for-age
- Screenshots: kid home (power form), transform screen, parent Today with "why", weekly report, clinic summary
  with trace (use the sample child: "First, try it with a sample child").

## 12. Topics for your literature review (search terms, not citations)
Childhood malnutrition in India (NFHS-5); WHO Child Growth Standards 2006 and WHO Growth Reference 2007
(BMI-for-age); MUAC screening and SAM criteria; ICMR-NIN 2020 RDA;
fuzzy expert systems in nutrition / medical diagnosis; MYCIN certainty factors; explainable AI in healthcare;
image-based dietary assessment and food recognition (Indian food datasets); NOVA food classification; WHO
free sugars guideline; gamification of healthy eating for children; LLMs for patient communication and
their risks.
