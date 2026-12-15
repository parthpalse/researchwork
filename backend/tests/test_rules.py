import pytest
from src.engine.rules import Rule, check_danger_signs, fire_rules, combine_conclusions, determine_final_risk

def test_fire_rules_single_and_multi():
    rules = [
        Rule(
            rule_id="R1",
            antecedents=[("growth_z", "severely_low"), ("muac_cm", "severe_risk")],
            conclusion_category="risk",
            conclusion_level="high",
            expert_cf=0.9
        ),
        Rule(
            rule_id="R2",
            antecedents=[("growth_z", "low"), ("growth_trend", "declining")],
            conclusion_category="risk",
            conclusion_level="moderate",
            expert_cf=0.7
        )
    ]

    fuzzified = {
        "growth_z": {"severely_low": 0.6, "low": 0.4},
        "muac_cm": {"severe_risk": 0.5},
        "growth_trend": {"declining": 1.0}
    }

    fired = fire_rules(fuzzified, rules)
    assert len(fired) == 2

    # R1: min(0.6, 0.5) * 0.9 = 0.5 * 0.9 = 0.45
    r1 = next(r for r in fired if r["rule_id"] == "R1")
    assert r1["strength"] == pytest.approx(0.45)

    # R2: min(0.4, 1.0) * 0.7 = 0.4 * 0.7 = 0.28
    r2 = next(r for r in fired if r["rule_id"] == "R2")
    assert r2["strength"] == pytest.approx(0.28)

def test_combine_conclusions_mycin():
    # CF_combined = CF1 + CF2 * (1 - CF1)
    fired_rules = [
        {
            "rule_id": "R1",
            "conclusion_category": "risk",
            "conclusion_level": "high",
            "strength": 0.54,
            "expert_cf": 0.9
        },
        {
            "rule_id": "R4",
            "conclusion_category": "risk",
            "conclusion_level": "high",
            "strength": 0.40,
            "expert_cf": 0.75
        }
    ]

    combined = combine_conclusions(fired_rules)
    expected_high = 0.54 + 0.40 * (1.0 - 0.54) # 0.54 + 0.184 = 0.724
    assert combined["risk"]["high"] == pytest.approx(expected_high, abs=1e-4)

def test_determine_final_risk():
    combined = {
        "risk": {
            "high": 0.72,
            "moderate": 0.4
        }
    }
    level, conf, chosen_by = determine_final_risk(combined)
    assert level == "high"
    assert conf == pytest.approx(0.72)
    assert chosen_by == "severity"


def test_severity_priority_beats_a_stronger_milder_level():
    # Old max-CF rule would pick moderate (0.86); a well-supported high must win.
    combined = {"risk": {"high": 0.6, "moderate": 0.86}}
    assert determine_final_risk(combined)[:2] == ("high", 0.6)
    assert determine_final_risk(combined, {"method": "max_cf"})[0] == "moderate"


def test_below_min_cf_falls_back_to_highest_cf():
    combined = {"risk": {"high": 0.3, "low": 0.45}}
    level, conf, chosen_by = determine_final_risk(combined)
    assert (level, chosen_by) == ("low", "max_cf") and conf == pytest.approx(0.45)


def test_levels_are_mycin_combined_across_categories():
    combined = {"risk": {"moderate": 0.4}, "micronutrient_risk": {"moderate": 0.3}}
    level, conf, _ = determine_final_risk(combined)
    assert level == "moderate" and conf == pytest.approx(0.4 + 0.3 * 0.6)


def test_check_danger_signs():
    config = {"danger_signs": [
        {"id": "D1", "field": "muac_cm", "below": 11.5, "level": "high", "cf": 0.95, "reason": "r1"},
        {"id": "D2", "field": "growth_z", "below": -3.0, "level": "high", "cf": 0.95, "reason": "r2"},
    ]}
    assert [d["id"] for d in check_danger_signs({"muac_cm": 11.3, "growth_z": -3.4}, config)] == ["D1", "D2"]
    assert check_danger_signs({"muac_cm": 11.5, "growth_z": -3.0}, config) == []
    assert check_danger_signs({"muac_cm": 14.0, "growth_z": None}, config) == []
