"""
GET /api/child/{child_id}/intake: how much the child has eaten, day by day.

Feeds the parent's "Today" card and week chart, the clinician's 7-day intake table,
and kid mode. Every meal logged on a date is added up into that date's total.
"""
import json
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Optional

import yaml
from fastapi import APIRouter, Depends, HTTPException, Query

from src.api.meals import load_dish_lookup
from src.auth.users import CurrentUser, check_child_access, get_current_user
from src.db.connection import get_db
from src.engine.intake import build_intake, daily_targets, date_range, age_group_for
from src.engine.suggest import candidate_foods, suggest_foods

router = APIRouter(prefix="/api", tags=["intake"])

CONFIG_DIR = Path(__file__).parent.parent.parent / "config"


def _load_yaml(name: str):
    with open(CONFIG_DIR / name, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


@router.get("/child/{child_id}/intake")
async def get_intake(
    child_id: str,
    today: Optional[str] = Query(None, description="The caller's local date, YYYY-MM-DD (default: today in UTC)"),
    days: Optional[int] = Query(None, ge=1, description="How many days of history, ending today"),
    user: CurrentUser = Depends(get_current_user),
):
    intake_cfg = _load_yaml("intake.yaml")
    rda_cfg = _load_yaml("rda_children.yaml")
    suggest_cfg = _load_yaml("suggestions.yaml")
    foods = candidate_foods(suggest_cfg, intake_cfg)

    try:
        end = date.fromisoformat(today) if today else datetime.now(timezone.utc).date()
    except ValueError:
        raise HTTPException(status_code=422, detail="today must be YYYY-MM-DD")
    days = min(days or intake_cfg["history_days"], intake_cfg["max_history_days"])
    start = date_range(end, days)[0]

    async with get_db() as db:
        await check_child_access(db, child_id, user)
        async with db.execute("SELECT age_months FROM children WHERE child_id = ?", (child_id,)) as cursor:
            age_months = (await cursor.fetchone())["age_months"]
        async with db.execute("""
            SELECT log_date, meal_slot, meals_json FROM meal_logs
            WHERE child_id = ? AND log_date >= ? AND log_date <= ?
            ORDER BY id
        """, (child_id, start.isoformat(), end.isoformat())) as cursor:
            rows = await cursor.fetchall()

        logs = [
            {"log_date": r["log_date"], "meal_slot": r["meal_slot"], "meals": json.loads(r["meals_json"])}
            for r in rows
        ]
        dish_lookup = await load_dish_lookup(
            db, [m.get("dish_id") for log in logs for m in log["meals"]] + [f["dish_id"] for f in foods]
        )

    targets = daily_targets(age_months, rda_cfg, intake_cfg)
    intake = build_intake(logs, dish_lookup, end, days, targets, intake_cfg)
    # What to add next today, from everyday foods (see config/suggestions.yaml)
    suggestions = suggest_foods(intake["today"]["nutrients"], targets, foods, dish_lookup, intake_cfg, suggest_cfg)
    return {
        "child_id": child_id,
        "age_months": age_months,
        "age_group": age_group_for(age_months, rda_cfg),
        "meal_slots": intake_cfg["meal_slots"],
        "targets": targets,
        "status_bands": intake_cfg["status_bands"],
        "kid_mode": intake_cfg["kid_mode"],
        **intake,
        "suggestions": suggestions,
    }
