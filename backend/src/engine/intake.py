"""
Daily intake: how much a child has eaten, per day, against their age's daily targets.

Pure functions (no database). The API layer loads the meal logs and dishes and
passes them in; this module groups logs by day and meal slot, totals each day with
the same nutrient calculation used everywhere else (dietary.calculate_nutrient_summary),
and compares the totals with the ICMR targets for the child's age group.
"""
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

from src.engine.dietary import calculate_nutrient_summary

OTHER_SLOT = "other"


def age_group_for(age_months: int, rda_config: Dict[str, Any]) -> str:
    """Age group key in rda_children.yaml; falls back to the youngest group (most cautious)."""
    groups = rda_config.get("age_groups", {})
    for group, (low, high) in groups.items():
        if low <= age_months <= high:
            return group
    return next(iter(groups), "age_4_6")


def daily_targets(age_months: int, rda_config: Dict[str, Any], intake_config: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """Target per tracked nutrient for this child: {name: {target, unit, kind, label}}."""
    rda = rda_config.get("rda_values", {}).get(age_group_for(age_months, rda_config), {})
    targets = {}
    for name, spec in intake_config["nutrients"].items():
        target = rda.get(spec["rda_key"])
        if target:
            targets[name] = {
                "target": float(target),
                "unit": spec["unit"],
                "kind": spec["kind"],
                "label": spec["label"],
            }
    return targets


def status_for(pct: float, kind: str, bands: Dict[str, Any]) -> str:
    """Whole-day status: need -> low / good / high; limit -> ok / over."""
    if kind == "limit":
        return "over" if pct > 100 else "ok"
    if pct < bands["low_below_pct"]:
        return "low"
    if pct > bands["high_above_pct"]:
        return "high"
    return "good"


def compare(amounts: Dict[str, float], targets: Dict[str, Dict[str, Any]], bands: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """Amount, % of target and status for each tracked nutrient."""
    result = {}
    for name, t in targets.items():
        amount = round(float(amounts.get(name, 0.0)), 1)
        pct = round(amount / t["target"] * 100.0, 1) if t["target"] else 0.0
        result[name] = {"amount": amount, "pct": pct, "status": status_for(pct, t["kind"], bands)}
    return result


def _amounts(summary: Dict[str, Any], intake_config: Dict[str, Any]) -> Dict[str, float]:
    return {name: float(summary.get(spec["field"], 0.0) or 0.0) for name, spec in intake_config["nutrients"].items()}


def date_range(end: date, days: int) -> List[date]:
    """The `days` dates ending with `end`, oldest first."""
    return [end - timedelta(days=offset) for offset in range(days - 1, -1, -1)]


def build_intake(
    logs: List[Dict[str, Any]],
    dish_lookup: Dict[str, Dict[str, Any]],
    end: date,
    days: int,
    targets: Dict[str, Dict[str, Any]],
    intake_config: Dict[str, Any],
) -> Dict[str, Any]:
    """Day-by-day intake for the `days` days ending on `end`, plus today and the period average.

    Args:
        logs: meal logs, each {"log_date": "YYYY-MM-DD", "meal_slot": str|None, "meals": [MealEntry dicts]}
        dish_lookup: dish_id -> dish row (per 100 g), dishes and packaged products alike
    """
    bands = intake_config["status_bands"]
    slots = list(intake_config["meal_slots"])

    by_date: Dict[str, List[Dict[str, Any]]] = {}
    for log in logs:
        by_date.setdefault(log["log_date"], []).append(log)

    day_rows = []
    for day in date_range(end, days):
        key = day.isoformat()
        day_logs = by_date.get(key, [])
        meals = [m for log in day_logs for m in log["meals"]]

        slot_dishes: Dict[str, List[str]] = {s: [] for s in slots}
        slot_meals: Dict[str, List[Dict[str, Any]]] = {}
        for log in day_logs:
            slot = log.get("meal_slot") if log.get("meal_slot") in slots else OTHER_SLOT
            slot_dishes.setdefault(slot, []).extend(m.get("dish_name", "") for m in log["meals"])
            slot_meals.setdefault(slot, []).extend(log["meals"])
        # How much of each nutrient each meal of the day gave (the "why" behind a total)
        slot_amounts = {
            slot: {n: round(v, 1) for n, v in _amounts(calculate_nutrient_summary(m, dish_lookup), intake_config).items()}
            for slot, m in slot_meals.items()
        }

        summary = calculate_nutrient_summary(meals, dish_lookup) if meals else None
        amounts = _amounts(summary, intake_config) if summary else {name: 0.0 for name in targets}
        day_rows.append({
            "date": key,
            "logged": bool(meals),
            "slots": slot_dishes,
            "slot_amounts": slot_amounts,
            "nutrients": compare(amounts, targets, bands),
            "nutrient_summary": summary,
        })

    logged_days = [d for d in day_rows if d["logged"]]
    average_amounts = {
        name: sum(d["nutrients"][name]["amount"] for d in logged_days) / len(logged_days) if logged_days else 0.0
        for name in targets
    }

    return {
        "days": day_rows,
        "today": day_rows[-1],
        "period": {
            "days": days,
            "days_logged": len(logged_days),
            # Averages cover logged days only: a day with nothing logged is unknown, not "ate nothing"
            "average": compare(average_amounts, targets, bands) if logged_days else None,
        },
    }
