"""Child profile (nickname, avatar), who logged a meal, deleting a log, kid-mode food list."""
import csv
import uuid
from pathlib import Path

import pytest
import yaml
from httpx import AsyncClient, ASGITransport

from src.main import app
from src.auth.users import CurrentUser, get_current_user
from src.db.connection import get_db

BACKEND = Path(__file__).parent.parent
INTAKE_CFG = yaml.safe_load((BACKEND / "config" / "intake.yaml").read_text(encoding="utf-8"))


def _child(child_id, **extra):
    return {"child_id": child_id, "age_months": 72, "sex": "F", "weight_kg": 19.0,
            "height_cm": 112.0, "muac_cm": 14.2, "growth_trend": "stable", **extra}


def _client():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


async def _seed_dish():
    async with get_db() as db:
        await db.execute("""
            INSERT INTO dishes (record_id, base_ingredient, dish_name, category, cooking_method, fat_medium,
                                energy_kcal, protein_g, total_fat_g, carbohydrate_g, sugars_g, iron_mg,
                                glycemic_index, nova_group)
            VALUES ('IND-000001', 'Bajra (Pearl Millet)', 'Bajra (Pearl Millet) (Boiled)', 'Cereals/Millets',
                    'Boiled', 'No Added Fat', 135.4, 4.01, 1.95, 25.45, 0.39, 2.78, 69, 1)
            ON CONFLICT(record_id) DO NOTHING
        """)
        await db.commit()


def _log(child_id, **extra):
    return {"child_id": child_id, "meal_slot": "lunch", "date": "2026-12-04", "meals": [
        {"dish_id": "IND-000001", "dish_name": "Bajra", "servings": 1, "serving_size_g": 100}], **extra}


@pytest.mark.anyio
async def test_nickname_and_avatar_are_saved_and_listed():
    child_id = f"CH-P{uuid.uuid4().hex[:6]}"
    async with _client() as ac:
        assert (await ac.post("/api/child", json=_child(child_id, nickname="  Aarav ", avatar="🦁"))).status_code == 200
        overview = (await ac.get(f"/api/child/{child_id}")).json()
        listed = [c for c in (await ac.get("/api/children")).json() if c["child_id"] == child_id]
        # Blank nickname is stored as "no nickname"
        await ac.post("/api/child", json=_child(child_id, nickname="   ", avatar="🐼"))
        cleared = (await ac.get(f"/api/child/{child_id}")).json()
    assert overview["child"]["nickname"] == "Aarav"
    assert overview["child"]["avatar"] == "🦁"
    assert listed[0]["nickname"] == "Aarav"
    assert cleared["child"]["nickname"] is None
    assert cleared["child"]["avatar"] == "🐼"


@pytest.mark.anyio
async def test_nickname_length_is_limited():
    async with _client() as ac:
        res = await ac.post("/api/child", json=_child(f"CH-P{uuid.uuid4().hex[:6]}", nickname="x" * 31))
    assert res.status_code == 422


@pytest.mark.anyio
async def test_log_source_is_recorded_and_checked():
    await _seed_dish()
    child_id = f"CH-P{uuid.uuid4().hex[:6]}"
    async with _client() as ac:
        await ac.post("/api/child", json=_child(child_id))
        by_child = await ac.post("/api/meal-log", json=_log(child_id, source="child"))
        by_default = await ac.post("/api/meal-log", json=_log(child_id))
        bad = await ac.post("/api/meal-log", json=_log(child_id, source="robot"))
        logs = (await ac.get(f"/api/child/{child_id}")).json()["meal_logs"]
    assert by_child.status_code == 200 and by_child.json()["source"] == "child"
    assert isinstance(by_child.json()["id"], int)
    assert by_default.json()["source"] == "parent"
    assert bad.status_code == 422
    assert {log["source"] for log in logs} == {"child", "parent"}


@pytest.mark.anyio
async def test_delete_meal_log_only_for_own_family():
    await _seed_dish()
    child_id = f"CH-P{uuid.uuid4().hex[:6]}"
    owner = CurrentUser("profile-parent-a", "a@test.local", "parent")
    other = CurrentUser("profile-parent-b", "b@test.local", "parent")
    async with _client() as ac:
        app.dependency_overrides[get_current_user] = lambda: owner
        await ac.post("/api/child", json=_child(child_id))
        log_id = (await ac.post("/api/meal-log", json=_log(child_id))).json()["id"]

        app.dependency_overrides[get_current_user] = lambda: other
        theirs = await ac.delete(f"/api/meal-log/{log_id}")

        app.dependency_overrides[get_current_user] = lambda: owner
        mine = await ac.delete(f"/api/meal-log/{log_id}")
        again = await ac.delete(f"/api/meal-log/{log_id}")
        logs = (await ac.get(f"/api/child/{child_id}")).json()["meal_logs"]
    assert theirs.status_code == 404
    assert mine.status_code == 200
    assert again.status_code == 404
    assert logs == []


def test_kid_foods_exist_in_the_dish_dataset():
    foods = INTAKE_CFG["kid_mode"]["foods"]
    with open(BACKEND / "data" / "indian_dishes.csv", encoding="utf-8") as f:
        ids = {row["Record_ID"] for row in csv.DictReader(f)}
    assert len(foods) >= 8
    assert len({f["key"] for f in foods}) == len(foods)
    for food in foods:
        assert food["dish_id"] in ids, food
        assert 5 <= food["grams"] <= 300, food
    factors = [p["factor"] for p in INTAKE_CFG["kid_mode"]["portions"]]
    assert factors == sorted(factors, reverse=True) and all(0 < x <= 1 for x in factors)


def test_zen_form_needs_a_sensible_energy_range():
    zen = INTAKE_CFG["kid_mode"]["zen"]
    assert 50 <= zen["energy_min_pct"] < 100 < zen["energy_max_pct"] <= 150
