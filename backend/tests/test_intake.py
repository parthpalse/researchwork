"""Daily intake: engine (pure) and GET /api/child/{id}/intake."""
import uuid
from datetime import date
from pathlib import Path

import pytest
import yaml
from httpx import AsyncClient, ASGITransport

from src.main import app
from src.auth.users import CurrentUser, get_current_user
from src.db.connection import get_db
from src.engine.intake import age_group_for, build_intake, compare, daily_targets, status_for

CONFIG = Path(__file__).parent.parent / "config"
INTAKE_CFG = yaml.safe_load((CONFIG / "intake.yaml").read_text(encoding="utf-8"))
RDA_CFG = yaml.safe_load((CONFIG / "rda_children.yaml").read_text(encoding="utf-8"))
BANDS = INTAKE_CFG["status_bands"]

# 100 kcal, 5 g protein, 1 mg iron, 10 g sugar per 100 g
DISH = {"energy_kcal": 100.0, "protein_g": 5.0, "iron_mg": 1.0, "sugars_g": 10.0, "carbohydrate_g": 20.0,
        "glycemic_index": 50, "nova_group": 1}
LOOKUP = {"D1": DISH}


def _meal(grams=100.0, dish_id="D1"):
    return {"dish_id": dish_id, "dish_name": "Test dish", "servings": 1, "serving_size_g": grams}


# ---------- engine ----------

def test_sugar_limit_counts_added_sugar_not_fruit_or_milk():
    """The WHO free-sugar limit ignores sugar inside whole fruit and plain milk (NOVA 1)."""
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)
    sweet = {**DISH, "sugars_g": 50.0, "nova_group": 3}
    lookup = {"FRUIT": DISH, "SWEET": sweet}
    fruit_day = [{"log_date": "2026-12-04", "meal_slot": "snack", "meals": [_meal(400, "FRUIT")]}]
    result = build_intake(fruit_day, lookup, date(2026, 12, 4), 1, targets, INTAKE_CFG)
    assert result["today"]["nutrients"]["sugar"]["amount"] == 0.0  # 40 g of fruit sugar, none added
    sweet_day = [{"log_date": "2026-12-04", "meal_slot": "snack", "meals": [_meal(100, "SWEET")]}]
    result = build_intake(sweet_day, lookup, date(2026, 12, 4), 1, targets, INTAKE_CFG)
    assert result["today"]["nutrients"]["sugar"]["amount"] == 50.0
    assert result["today"]["nutrients"]["sugar"]["status"] == "over"


def test_age_group_and_targets_follow_rda_yaml():
    assert age_group_for(60, RDA_CFG) == "age_4_6"
    assert age_group_for(100, RDA_CFG) == "age_7_9"
    assert age_group_for(20, RDA_CFG) == "age_4_6"  # outside every group -> youngest (most cautious)
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)
    assert targets["energy"]["target"] == 1360
    assert targets["protein"]["target"] == 16.0
    assert targets["sugar"]["kind"] == "limit"


def test_status_bands():
    assert status_for(40, "need", BANDS) == "low"
    assert status_for(90, "need", BANDS) == "good"
    assert status_for(150, "need", BANDS) == "high"
    assert status_for(99, "limit", BANDS) == "ok"
    assert status_for(120, "limit", BANDS) == "over"


def test_compare_gives_amount_pct_status():
    targets = {"energy": {"target": 1000.0, "unit": "kcal", "kind": "need", "label": "Energy"}}
    result = compare({"energy": 250.0}, targets, BANDS)
    assert result["energy"] == {"amount": 250.0, "pct": 25.0, "status": "low"}


def test_meals_on_one_day_are_added_up_and_grouped_by_slot():
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)
    logs = [
        {"log_date": "2026-12-04", "meal_slot": "breakfast", "meals": [_meal(200)]},
        {"log_date": "2026-12-04", "meal_slot": "lunch", "meals": [_meal(300)]},
        {"log_date": "2026-12-02", "meal_slot": None, "meals": [_meal(100)]},
    ]
    result = build_intake(logs, LOOKUP, date(2026, 12, 4), 7, targets, INTAKE_CFG)

    assert [d["date"] for d in result["days"]][0] == "2026-11-28"
    assert len(result["days"]) == 7
    today = result["today"]
    assert today["date"] == "2026-12-04"
    assert today["nutrients"]["energy"]["amount"] == 500.0  # breakfast 200 + lunch 300
    assert today["nutrients"]["protein"]["amount"] == 25.0
    assert today["slots"]["breakfast"] == ["Test dish"]
    assert today["slots"]["dinner"] == []
    assert today["nutrient_summary"]["total_energy_kcal"] == 500.0

    old = next(d for d in result["days"] if d["date"] == "2026-12-02")
    assert old["slots"]["other"] == ["Test dish"]  # no slot given -> "other"

    period = result["period"]
    assert period["days_logged"] == 2
    # Average over logged days only: (500 + 100) / 2
    assert period["average"]["energy"]["amount"] == 300.0


def test_empty_history_has_no_average():
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)
    result = build_intake([], LOOKUP, date(2026, 12, 4), 3, targets, INTAKE_CFG)
    assert result["today"]["logged"] is False
    assert result["today"]["nutrient_summary"] is None
    assert result["today"]["nutrients"]["energy"]["amount"] == 0.0
    assert result["period"] == {"days": 3, "days_logged": 0, "average": None}


def test_sugar_is_a_limit():
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)  # sugar limit 25 g
    logs = [{"log_date": "2026-12-04", "meal_slot": "snack", "meals": [_meal(300, "P1")]}]  # 30 g added sugar
    processed = {"P1": {**DISH, "nova_group": 3}}
    result = build_intake(logs, processed, date(2026, 12, 4), 1, targets, INTAKE_CFG)
    assert result["today"]["nutrients"]["sugar"]["status"] == "over"


# ---------- API ----------

def _child(child_id):
    return {"child_id": child_id, "age_months": 72, "sex": "F", "weight_kg": 19.0,
            "height_cm": 112.0, "muac_cm": 14.2, "growth_trend": "stable"}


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


def _client():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


def _log(child_id, slot, grams, day):
    return {"child_id": child_id, "meal_slot": slot, "date": day, "meals": [
        {"dish_id": "IND-000001", "dish_name": "Bajra (Boiled)", "servings": 1, "serving_size_g": grams}]}


@pytest.mark.anyio
async def test_intake_endpoint_adds_up_the_day():
    await _seed_dish()
    child_id = f"CH-I{uuid.uuid4().hex[:6]}"
    async with _client() as ac:
        await ac.post("/api/child", json=_child(child_id))
        assert (await ac.post("/api/meal-log", json=_log(child_id, "breakfast", 100, "2026-12-04"))).status_code == 200
        assert (await ac.post("/api/meal-log", json=_log(child_id, "lunch", 200, "2026-12-04"))).status_code == 200
        assert (await ac.post("/api/meal-log", json=_log(child_id, "dinner", 100, "2026-12-01"))).status_code == 200
        res = await ac.get(f"/api/child/{child_id}/intake", params={"today": "2026-12-04"})

    assert res.status_code == 200
    data = res.json()
    assert data["age_group"] == "age_4_6"
    assert data["targets"]["energy"]["target"] == 1360
    assert len(data["days"]) == INTAKE_CFG["history_days"]
    today = data["today"]
    assert today["date"] == "2026-12-04"
    assert today["nutrients"]["energy"]["amount"] == pytest.approx(135.4 * 3, abs=0.1)
    assert today["slots"]["breakfast"] == ["Bajra (Boiled)"]
    assert today["slots"]["lunch"] == ["Bajra (Boiled)"]
    assert data["period"]["days_logged"] == 2


@pytest.mark.anyio
async def test_meal_log_rejects_bad_slot_and_date():
    await _seed_dish()
    child_id = f"CH-I{uuid.uuid4().hex[:6]}"
    async with _client() as ac:
        await ac.post("/api/child", json=_child(child_id))
        bad_slot = await ac.post("/api/meal-log", json=_log(child_id, "brunch", 100, "2026-12-04"))
        bad_date = await ac.post("/api/meal-log", json=_log(child_id, "lunch", 100, "04/12/2026"))
        bad_today = await ac.get(f"/api/child/{child_id}/intake", params={"today": "yesterday"})
    assert bad_slot.status_code == 422
    assert bad_date.status_code == 422
    assert bad_today.status_code == 422


@pytest.mark.anyio
async def test_intake_is_private_to_the_family():
    child_id = f"CH-I{uuid.uuid4().hex[:6]}"
    owner = CurrentUser("intake-parent-a", "a@test.local", "parent")
    other = CurrentUser("intake-parent-b", "b@test.local", "parent")
    async with _client() as ac:
        app.dependency_overrides[get_current_user] = lambda: owner
        await ac.post("/api/child", json=_child(child_id))
        mine = await ac.get(f"/api/child/{child_id}/intake")
        app.dependency_overrides[get_current_user] = lambda: other
        theirs = await ac.get(f"/api/child/{child_id}/intake")
    assert mine.status_code == 200
    assert theirs.status_code == 404


def test_each_meal_s_share_of_the_day_is_given():
    targets = daily_targets(60, RDA_CFG, INTAKE_CFG)
    logs = [
        {"log_date": "2026-12-04", "meal_slot": "breakfast", "meals": [_meal(100)]},
        {"log_date": "2026-12-04", "meal_slot": "dinner", "meals": [_meal(300)]},
    ]
    today = build_intake(logs, LOOKUP, date(2026, 12, 4), 1, targets, INTAKE_CFG)["today"]
    assert today["slot_amounts"]["breakfast"]["protein"] == 5.0
    assert today["slot_amounts"]["dinner"]["protein"] == 15.0
    assert "lunch" not in today["slot_amounts"]


def test_age_groups_follow_completed_years():
    assert age_group_for(83, RDA_CFG) == "age_4_6"  # 6 years 11 months
    assert age_group_for(84, RDA_CFG) == "age_7_9"  # 7th birthday
    assert age_group_for(120, RDA_CFG) == "age_10_12"
