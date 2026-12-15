"""
What to add next: pick everyday foods that close today's biggest nutrient gaps.

A small rule-based recommender. For each need nutrient still below its target (lowest
first), it scores every candidate food by how much of the remaining gap one portion
fills, plus a smaller credit for the other gaps it also fills. Foods that would push
added sugar over its limit are skipped, and once the energy target is met only light
foods are allowed. All thresholds come from config/suggestions.yaml.
"""
from typing import Any, Dict, List

from src.engine.dietary import calculate_nutrient_summary


def candidate_foods(suggest_config: Dict[str, Any], intake_config: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Configured foods plus the kid-mode foods (minus the excluded ones), unique by key."""
    foods = list(suggest_config.get("foods", []))
    if suggest_config.get("include_kid_foods"):
        excluded = set(suggest_config.get("exclude_kid_foods", []))
        foods += [f for f in intake_config["kid_mode"]["foods"] if f["key"] not in excluded]
    seen, unique = set(), []
    for f in foods:
        if f["key"] not in seen:
            seen.add(f["key"])
            unique.append(f)
    return unique


def portion_amounts(food: Dict[str, Any], dish_lookup: Dict[str, Dict[str, Any]], intake_config: Dict[str, Any]) -> Dict[str, float]:
    """Tracked nutrient amounts in one portion of a food."""
    summary = calculate_nutrient_summary(
        [{"dish_id": food["dish_id"], "servings": 1, "serving_size_g": food["grams"]}], dish_lookup
    )
    return {name: float(summary.get(spec["field"], 0.0) or 0.0) for name, spec in intake_config["nutrients"].items()}


def suggest_foods(
    today: Dict[str, Dict[str, Any]],
    targets: Dict[str, Dict[str, Any]],
    foods: List[Dict[str, Any]],
    dish_lookup: Dict[str, Dict[str, Any]],
    intake_config: Dict[str, Any],
    suggest_config: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Up to max_suggestions foods, each aimed at one gap nutrient (lowest % first).

    Args:
        today: nutrient -> {amount, pct, status} for today (from build_intake)
        targets: nutrient -> {target, unit, kind, label}
        foods: candidate foods (key, emoji, label, dish_id, grams)
        dish_lookup: dish_id -> dish row (per 100 g)
    """
    gap_below = suggest_config["gap_below_pct"]
    gaps = sorted(
        (n for n, t in targets.items()
         if t["kind"] == "need" and n != "energy" and today.get(n, {}).get("pct", 0.0) < gap_below),
        key=lambda n: today.get(n, {}).get("pct", 0.0),
    )
    if not gaps:
        return []

    # What is still missing per gap; shrinks as suggestions are picked, so two foods are not
    # both credited with filling the same gap
    left = {n: max(targets[n]["target"] - today.get(n, {}).get("amount", 0.0), 0.0) for n in gaps}
    energy_room = (
        max(targets["energy"]["target"] - today.get("energy", {}).get("amount", 0.0), 0.0)
        if "energy" in targets else float("inf")
    )
    sugar_room = (
        max(targets["sugar"]["target"] - today.get("sugar", {}).get("amount", 0.0), 0.0)
        if "sugar" in targets else float("inf")
    )
    kcal_cap = max(energy_room, suggest_config["light_food_kcal"])

    candidates = []
    for food in foods:
        if food["dish_id"] not in dish_lookup:
            continue
        amounts = portion_amounts(food, dish_lookup, intake_config)
        if amounts.get("energy", 0.0) > kcal_cap or amounts.get("sugar", 0.0) > sugar_room:
            continue
        candidates.append((food, amounts))

    def pct_of_target(n: str, amount: float) -> float:
        return amount / targets[n]["target"] * 100.0

    min_fill = suggest_config["min_fill_pct"]
    used, result = set(), []
    for gap in gaps:
        if len(result) >= suggest_config["max_suggestions"]:
            break
        best, best_score = None, 0.0
        for food, amounts in candidates:
            if food["key"] in used:
                continue
            # The food must itself fill a real part of this gap, not just help others
            main = pct_of_target(gap, min(amounts.get(gap, 0.0), left[gap]))
            if main < min_fill:
                continue
            others = sum(pct_of_target(n, min(amounts.get(n, 0.0), left[n])) for n in gaps if n != gap)
            score = main + suggest_config["also_helps_weight"] * others
            if score > best_score:
                best, best_score = (food, amounts), score
        if best is None:
            continue
        food, amounts = best
        used.add(food["key"])
        for n in gaps:
            left[n] = max(left[n] - amounts.get(n, 0.0), 0.0)
        result.append({
            "nutrient": gap,
            "food_key": food["key"],
            "label": food["label"],
            "emoji": food.get("emoji", ""),
            "dish_id": food["dish_id"],
            "grams": food["grams"],
            "kcal": round(amounts.get("energy", 0.0)),
            "gives_pct": round(pct_of_target(gap, amounts.get(gap, 0.0))),
            "also_helps": [
                n for n in gaps
                if n != gap and pct_of_target(n, amounts.get(n, 0.0)) >= suggest_config["also_helps_min_pct"]
            ],
        })
    return result
