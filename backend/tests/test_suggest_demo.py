"""Food suggestions (what to add next), the sample child, and deleting a child."""
import csv
from datetime import date
from pathlib import Path

import pytest
import yaml
from httpx import AsyncClient, ASGITransport

from src.main import app
from src.auth.users import CurrentUser, get_current_user
from src.engine.intake import daily_targets
from src.engine.suggest import candidate_foods, suggest_foods
from src.api.demo import demo_logs

BACKEND = Path(__file__).parent.parent
CONFIG = BACKEND / "config"
INTAKE_CFG = yaml.safe_load((CONFIG / "intake.yaml").read_text(encoding="utf-8"))
RDA_CFG = yaml.safe_load((CONFIG / "rda_children.yaml").read_text(encoding="utf-8"))
SUGGEST_CFG = yaml.safe_load((CONFIG / "suggestions.yaml").read_text(encoding="utf-8"))
DEMO_CFG = yaml.safe_load((CONFIG / "demo.yaml").read_text(encoding="utf-8"))
TARGETS = daily_targets(72, RDA_CFG, INTAKE_CFG)

# Per 100 g
IRON_FOOD = {"energy_kcal": 100.0, "iron_mg": 5.0, "protein_g": 1.0, "sugars_g": 0.0, "nova_group": 1}
PROTEIN_FOOD = {"energy_kcal": 150.0, "protein_g": 12.0, "iron_mg": 1.0, "sugars_g": 0.0, "nova_group": 1}
SWEET_IRON = {"energy_kcal": 300.0, "iron_mg": 10.0, "sugars_g": 80.0, "nova_group": 3}
LOOKUP = {"I": IRON_FOOD, "P": PROTEIN_FOOD, "S": SWEET_IRON}
FOODS = [
    {"key": "iron", "label": "Iron food", "dish_id": "I", "grams": 100},
    {"key": "protein", "label": "Protein food", "dish_id": "P", "grams": 100},
    {"key": "sweet", "label": "Sweet iron food", "dish_id": "S", "grams": 100},
]


def _today(**pcts):
    """Nutrient -> {amount, pct, status} with the given % of target (others at 100 %)."""
    out = {}
    for n, t in TARGETS.items():
        pct = pcts.get(n, 100.0 if t["kind"] == "need" else 0.0)
        out[n] = {"amount": t["target"] * pct / 100.0, "pct": pct, "status": "x"}
    return out


def test_lowest_nutrient_gets_the_first_suggestion():
    result = suggest_foods(_today(iron=20.0, protein=50.0, energy=50.0), TARGETS, FOODS, LOOKUP, INTAKE_CFG, SUGGEST_CFG)
    assert [s["nutrient"] for s in result] == ["iron", "protein"]
    assert result[0]["food_key"] == "iron"
    assert result[1]["food_key"] == "protein"
    assert result[0]["gives_pct"] > 0


def test_food_that_breaks_the_sugar_limit_is_skipped():
    # The sweet food has the most iron, but 80 g added sugar is over the limit
    result = suggest_foods(_today(iron=20.0, energy=50.0), TARGETS, FOODS, LOOKUP, INTAKE_CFG, SUGGEST_CFG)
    assert result and all(s["food_key"] != "sweet" for s in result)


def test_only_light_foods_once_energy_is_met():
    today = _today(iron=20.0, energy=120.0)
    result = suggest_foods(today, TARGETS, FOODS, LOOKUP, INTAKE_CFG, SUGGEST_CFG)
    assert all(s["kcal"] <= SUGGEST_CFG["light_food_kcal"] for s in result)


def test_no_gaps_no_suggestions():
    assert suggest_foods(_today(), TARGETS, FOODS, LOOKUP, INTAKE_CFG, SUGGEST_CFG) == []


def test_configured_foods_exist_in_the_dataset():
    with open(BACKEND / "data" / "indian_dishes.csv", encoding="utf-8") as f:
        ids = {row["Record_ID"] for row in csv.DictReader(f)}
    foods = candidate_foods(SUGGEST_CFG, INTAKE_CFG)
    assert foods and all(f["dish_id"] in ids for f in foods)
    assert all(f["key"] not in SUGGEST_CFG["exclude_kid_foods"] for f in foods)


def test_demo_week_uses_known_foods_and_ends_today():
    foods = {f["key"]: f for f in candidate_foods(SUGGEST_CFG, INTAKE_CFG) + INTAKE_CFG["kid_mode"]["foods"]}
    logs = demo_logs(DEMO_CFG["week"], foods, date(2026, 12, 15))
    dates = sorted({l["log_date"] for l in logs})
    assert dates[-1] == "2026-12-15"
    assert dates[0] == "2026-12-09"
    assert len(dates) == len(DEMO_CFG["week"]) - sum(1 for d in DEMO_CFG["week"] if not d)
    assert all(l["meal_slot"] in INTAKE_CFG["meal_slots"] for l in logs)


@pytest.mark.anyio
async def test_demo_child_is_created_for_the_parent_and_can_be_deleted():
    owner = CurrentUser("demo-owner", "owner@test.local", "parent")
    other = CurrentUser("demo-other", "other@test.local", "parent")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        app.dependency_overrides[get_current_user] = lambda: owner
        res = await ac.post("/api/demo-child", json={"today": "2026-12-15"})
        assert res.status_code == 200
        child_id = res.json()["child"]["child_id"]
        assert res.json()["child"]["nickname"] == DEMO_CFG["child"]["nickname"]
        intake = (await ac.get(f"/api/child/{child_id}/intake?today=2026-12-15")).json()
        assert intake["period"]["days_logged"] == 6
        assert "suggestions" in intake

        # Another family cannot see or delete it
        app.dependency_overrides[get_current_user] = lambda: other
        assert (await ac.delete(f"/api/child/{child_id}")).status_code == 404

        app.dependency_overrides[get_current_user] = lambda: owner
        assert (await ac.delete(f"/api/child/{child_id}")).status_code == 200
        assert (await ac.get(f"/api/child/{child_id}")).status_code == 404


def test_a_food_must_fill_its_own_gap():
    # Vitamin C food with almost no iron must not be suggested for iron
    lookup = {"C": {"energy_kcal": 50.0, "vitamin_c_mg": 50.0, "iron_mg": 0.1, "sugars_g": 0.0, "nova_group": 1}, **LOOKUP}
    foods = FOODS + [{"key": "vitc", "label": "Vitamin C food", "dish_id": "C", "grams": 100}]
    result = suggest_foods(_today(iron=40.0, vitamin_c=5.0, energy=50.0), TARGETS, foods, lookup, INTAKE_CFG, SUGGEST_CFG)
    by_gap = {s["nutrient"]: s["food_key"] for s in result}
    assert by_gap["vitamin_c"] == "vitc"
    assert by_gap["iron"] == "iron"
