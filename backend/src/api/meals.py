from fastapi import APIRouter, Body, Depends, HTTPException
from typing import Dict, Any, List, Optional
import json
from src.auth.users import CurrentUser, get_current_user, check_child_access
from src.db.connection import get_db
from src.db.packaged_products import load_products_by_ids
from src.engine.dietary import calculate_nutrient_summary
from datetime import date, datetime, timezone

MEAL_SLOTS = ("breakfast", "lunch", "snack", "dinner")

router = APIRouter(prefix="/api", tags=["meals"], dependencies=[Depends(get_current_user)])

async def load_dish_lookup(db, dish_ids: List[str]) -> Dict[str, Dict[str, Any]]:
    """dish_id -> dish row (per 100 g), from the dishes table and the packaged-food cache."""
    dish_ids = list(dict.fromkeys(d for d in dish_ids if d))
    if not dish_ids:
        return {}
    placeholders = ",".join("?" for _ in dish_ids)
    async with db.execute(f"SELECT * FROM dishes WHERE record_id IN ({placeholders})", dish_ids) as cursor:
        rows = await cursor.fetchall()
    lookup = {r["record_id"]: dict(r) for r in rows}
    # Packaged foods scanned by barcode live in their own table
    lookup.update(await load_products_by_ids([d for d in dish_ids if d not in lookup]))
    return lookup


@router.post("/meal-log")
async def add_meal_log(payload: Dict[str, Any] = Body(...), user: CurrentUser = Depends(get_current_user)):
    """Log meals for a child, calculate full nutritional breakdown from 20k dishes database,
    and persist log to database."""
    child_id = payload.get("child_id")
    meals = payload.get("meals", [])
    # The app sends the parent's local date; UTC would put an early-morning breakfast in India on yesterday
    log_date = payload.get("date") or datetime.now(timezone.utc).date().isoformat()
    meal_slot = payload.get("meal_slot")

    try:
        date.fromisoformat(log_date)
    except (TypeError, ValueError):
        raise HTTPException(status_code=422, detail="date must be YYYY-MM-DD")
    if meal_slot is not None and meal_slot not in MEAL_SLOTS:
        raise HTTPException(status_code=422, detail=f"meal_slot must be one of: {', '.join(MEAL_SLOTS)}")

    if not child_id:
        raise HTTPException(status_code=422, detail="child_id is required")
    if not meals:
        raise HTTPException(status_code=422, detail="Meals list cannot be empty")

    dish_ids = [m.get("dish_id") for m in meals if m.get("dish_id")]

    async with get_db() as db:
        await check_child_access(db, child_id, user)
        dish_lookup = await load_dish_lookup(db, dish_ids)

        # Calculate comprehensive nutrient summary
        nutrients = calculate_nutrient_summary(meals, dish_lookup)

        # Store in database
        await db.execute("""
            INSERT INTO meal_logs (child_id, log_date, meal_slot, meals_json, nutrient_summary_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            child_id,
            log_date,
            meal_slot,
            json.dumps(meals),
            json.dumps(nutrients),
            datetime.now(timezone.utc).isoformat()
        ))
        await db.commit()

    return {
        "child_id": child_id,
        "date": log_date,
        "meal_slot": meal_slot,
        "meals_count": len(meals),
        "nutrient_summary": nutrients
    }

@router.get("/dishes/search")
async def search_dishes(q: str = "", category: Optional[str] = None, limit: int = 25):
    """Search dishes by name or ingredient with optional category filter."""
    async with get_db() as db:
        clauses = []
        params: List[Any] = []

        if q:
            # LOWER() on both sides: case-insensitive on SQLite and Postgres alike
            clauses.append("(LOWER(dish_name) LIKE ? OR LOWER(base_ingredient) LIKE ?)")
            params.extend([f"%{q.lower()}%", f"%{q.lower()}%"])

        if category:
            clauses.append("category = ?")
            params.append(category)

        where_stmt = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        query = f"""
            SELECT record_id, base_ingredient, dish_name, category, cooking_method,
                   energy_kcal, protein_g, total_fat_g, carbohydrate_g, sugars_g,
                   iron_mg, glycemic_index, nova_group
            FROM dishes
            {where_stmt}
            LIMIT ?
        """
        params.append(limit)

        async with db.execute(query, params) as cursor:
            rows = await cursor.fetchall()

    return [dict(r) for r in rows]

@router.get("/dishes/categories")
async def list_categories():
    """List distinct dish categories available in the database."""
    async with get_db() as db:
        async with db.execute("SELECT DISTINCT category FROM dishes ORDER BY category") as cursor:
            rows = await cursor.fetchall()
    return [r["category"] for r in rows if r["category"]]
