"""
WHO anthropometric z-scores (LMS method) and MUAC bands.

The z-score used by the risk engine depends on the child's age, as WHO recommends:
  * up to 60 months (5 years): weight-for-height, WHO Child Growth Standards 2006
    (standing height 65-120 cm); if the height is outside that range, BMI-for-age 2006;
  * from 61 months: BMI-for-age, WHO Growth Reference 2007 (5-19 years).
Both indicators share the same cut-offs (below -2 = wasting / thinness, below -3 = severe),
so one set of fuzzy membership functions serves both.

LMS parameters are WHO's official tables in backend/data/who/ (see the README there).
"""
import csv
import math
from functools import lru_cache
from pathlib import Path
from typing import Dict, Optional, Tuple

WHO_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "who"

# Average days per month, as used by WHO to convert age in months to days
DAYS_PER_MONTH = 30.4375
UNDER_FIVE_MAX_MONTHS = 60
WFH_MIN_CM, WFH_MAX_CM = 65.0, 120.0

LMS = Tuple[float, float, float]
SEX_CODE = {"M": 1, "F": 2}


@lru_cache(maxsize=None)
def _load_table(filename: str, key_column: str) -> Dict[Tuple[int, float], LMS]:
    """(sex, age or height) -> (L, M, S) from a WHO table."""
    table: Dict[Tuple[int, float], LMS] = {}
    with open(WHO_DIR / filename, encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            key = (int(row["sex"]), round(float(row[key_column]), 1))
            table[key] = (float(row["l"]), float(row["m"]), float(row["s"]))
    return table


def _sex_code(sex: str) -> int:
    code = SEX_CODE.get(str(sex).upper())
    if code is None:
        raise ValueError(f"Invalid sex: {sex}. Must be 'M' or 'F'.")
    return code


def _lms_by_height(height_cm: float, sex: int) -> LMS:
    """Weight-for-height LMS at a height, interpolated between WHO's 0.1 cm entries."""
    if not (WFH_MIN_CM <= height_cm <= WFH_MAX_CM):
        raise ValueError(
            f"Height {height_cm}cm is outside the weight-for-height range ({WFH_MIN_CM}-{WFH_MAX_CM}cm)."
        )
    table = _load_table("wfh_who2006.txt", "height")
    step = math.floor(height_cm * 10 + 1e-9)
    low, high = round(step / 10, 1), round((step + 1) / 10, 1)
    if abs(height_cm - low) < 1e-9 or (sex, high) not in table:
        return table[(sex, low)]
    frac = (height_cm - low) / (high - low)
    a, b = table[(sex, low)], table[(sex, high)]
    return tuple(x + frac * (y - x) for x, y in zip(a, b))  # type: ignore[return-value]


def _z_from_lms(value: float, lms: LMS) -> float:
    """LMS z-score with WHO's restricted application beyond +/-3 SD (used for weight and BMI)."""
    l, m, s = lms

    def at(sd: float) -> float:
        return m * (1 + l * s * sd) ** (1 / l) if abs(l) > 1e-10 else m * math.exp(s * sd)

    z = math.log(value / m) / s if abs(l) < 1e-10 else ((value / m) ** l - 1) / (l * s)
    if z > 3:
        sd3 = at(3)
        z = 3 + (value - sd3) / (sd3 - at(2))
    elif z < -3:
        sd3 = at(-3)
        z = -3 + (value - sd3) / (at(-2) - sd3)
    return z


def compute_weight_for_height_z(weight_kg: float, height_cm: float, sex: str) -> float:
    """Weight-for-height z-score (WHO Child Growth Standards 2006, 65-120 cm)."""
    return round(_z_from_lms(weight_kg, _lms_by_height(height_cm, _sex_code(sex))), 2)


def compute_bmi_for_age_z(weight_kg: float, height_cm: float, age_months: int, sex: str) -> float:
    """BMI-for-age z-score: WHO 2006 standard up to 60 months, WHO 2007 reference from 61 months."""
    code = _sex_code(sex)
    bmi = weight_kg / (height_cm / 100.0) ** 2
    if age_months <= UNDER_FIVE_MAX_MONTHS:
        table = _load_table("bfa_who2006.txt", "age")
        key = (code, float(round(age_months * DAYS_PER_MONTH)))
    else:
        table = _load_table("bfa_who2007.txt", "age")
        key = (code, float(age_months))
    if key not in table:
        raise ValueError(f"Age {age_months} months is outside the WHO BMI-for-age tables.")
    return round(_z_from_lms(bmi, table[key]), 2)


def compute_growth_z(weight_kg: float, height_cm: float, age_months: int, sex: str) -> Tuple[float, str, float]:
    """The age-appropriate WHO z-score for the risk engine.

    Returns (z, indicator, bmi) where indicator is 'weight_for_height' or 'bmi_for_age'.
    Raises ValueError if no WHO table covers the child.
    """
    bmi = round(weight_kg / (height_cm / 100.0) ** 2, 1)
    if age_months <= UNDER_FIVE_MAX_MONTHS and WFH_MIN_CM <= height_cm <= WFH_MAX_CM:
        return compute_weight_for_height_z(weight_kg, height_cm, sex), "weight_for_height", bmi
    return compute_bmi_for_age_z(weight_kg, height_cm, age_months, sex), "bmi_for_age", bmi


def classify_muac(muac_cm: float) -> str:
    """MUAC band (WHO): < 11.5 cm severe, 11.5-12.5 cm moderate, > 12.5 cm normal."""
    if muac_cm < 11.5:
        return "severe"
    elif muac_cm <= 12.5:
        return "moderate"
    else:
        return "normal"


def growth_indicator_label(indicator: Optional[str]) -> str:
    return {"weight_for_height": "weight-for-height", "bmi_for_age": "BMI-for-age"}.get(indicator or "", "growth")
