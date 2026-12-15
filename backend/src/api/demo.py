"""
POST /api/demo-child: a sample child with a realistic week of meals, for demos and first looks.

The child belongs to the signed-in parent like any other child (and can be removed the same
way), so nothing is shared between families. Everything comes from config/demo.yaml.
"""
import json
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Body, Depends, HTTPException

from src.api.intake import _load_yaml
from src.api.meals import load_dish_lookup
from src.auth.users import CurrentUser, get_current_user
from src.db.connection import get_db
from src.engine.dietary import calculate_nutrient_summary
from src.engine.suggest import candidate_foods
from src.models.child import ChildInput

router = APIRouter(prefix="/api", tags=["demo"])


def demo_logs(week: list, foods_by_key: Dict[str, Dict[str, Any]], today: date) -> list:
    """Config week (oldest first, last = today) -> meal logs with dates, slots and meal entries."""
    logs = []
    start = today - timedelta(days=len(week) - 1)
    for offset, day in enumerate(week):
        for slot, items in (day or {}).items():
            meals = []
            for key, grams in items:
                food = foods_by_key.get(key)
                if food is None:
                    raise ValueError(f"demo.yaml: unknown food '{key}'")
                meals.append({"dish_id": food["dish_id"], "dish_name": food["label"], "servings": 1, "serving_size_g": grams})
            logs.append({"log_date": (start + timedelta(days=offset)).isoformat(), "meal_slot": slot, "meals": meals})
    return logs


@router.post("/demo-child")
async def create_demo_child(payload: Optional[Dict[str, Any]] = Body(None), user: CurrentUser = Depends(get_current_user)):
    payload = payload or {}
    try:
        today = date.fromisoformat(payload["today"]) if payload.get("today") else datetime.now(timezone.utc).date()
    except (TypeError, ValueError):
        raise HTTPException(status_code=422, detail="today must be YYYY-MM-DD")

    demo_cfg = _load_yaml("demo.yaml")
    foods = candidate_foods(_load_yaml("suggestions.yaml"), _load_yaml("intake.yaml"))
    foods += [f for f in _load_yaml("intake.yaml")["kid_mode"]["foods"] if f["key"] not in {x["key"] for x in foods}]
    logs = demo_logs(demo_cfg["week"], {f["key"]: f for f in foods}, today)

    child = ChildInput(child_id=f"CH-{uuid.uuid4().hex[:8].upper()}", **demo_cfg["child"])
    now = datetime.now(timezone.utc).isoformat()
    async with get_db() as db:
        await db.execute("""
            INSERT INTO children (child_id, age_months, sex, weight_kg, height_cm, muac_cm, growth_trend, updated_at, owner_id,
                                  nickname, avatar)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (child.child_id, child.age_months, child.sex, child.weight_kg, child.height_cm, child.muac_cm,
              child.growth_trend.value, now, user.user_id, child.nickname, child.avatar))
        dish_lookup = await load_dish_lookup(db, [m["dish_id"] for log in logs for m in log["meals"]])
        for log in logs:
            await db.execute("""
                INSERT INTO meal_logs (child_id, log_date, meal_slot, source, meals_json, nutrient_summary_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (child.child_id, log["log_date"], log["meal_slot"], "parent", json.dumps(log["meals"]),
                  json.dumps(calculate_nutrient_summary(log["meals"], dish_lookup)), now))
        await db.commit()

    return {"child": child.model_dump(mode="json", exclude={"recent_weight_history"}), "meal_logs": len(logs)}
