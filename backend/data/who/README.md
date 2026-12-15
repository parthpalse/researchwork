# WHO growth reference tables (LMS parameters)

Official files from the World Health Organization's own repositories, unchanged except for the file name.
Downloaded 15 Dec 2026.

| File | Indicator | Covers | Source |
|---|---|---|---|
| `wfh_who2006.txt` | Weight-for-height (standing height), WHO Child Growth Standards 2006 | 65–120 cm, by 0.1 cm | https://github.com/WorldHealthOrganization/anthro (`data-raw/growthstandards/wfhanthro.txt`) |
| `bfa_who2006.txt` | BMI-for-age, WHO Child Growth Standards 2006 | 0–1856 days (0–5 y), by day | https://github.com/WorldHealthOrganization/anthro (`data-raw/growthstandards/bmianthro.txt`) |
| `bfa_who2007.txt` | BMI-for-age, WHO Growth Reference 2007 | 60–228 months (5–19 y), by month | https://github.com/WorldHealthOrganization/anthroplus (`data-raw/growthstandards/bfawho2007.txt`) |

Columns: `sex` (1 = boy, 2 = girl), age or height, `l`, `m`, `s` (Box-Cox power, median, coefficient of
variation). Used by `src/engine/zscore.py`.
