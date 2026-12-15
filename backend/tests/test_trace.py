import pytest
import yaml
from pathlib import Path
from src.engine.trace_builder import build_trace

CONFIG_DIR = Path(__file__).parent.parent / "config"

@pytest.fixture
def configs():
    with open(CONFIG_DIR / "thresholds.yaml", "r", encoding="utf-8") as f:
        thresholds_cfg = yaml.safe_load(f)
    with open(CONFIG_DIR / "rda_children.yaml", "r", encoding="utf-8") as f:
        rda_cfg = yaml.safe_load(f)
    return thresholds_cfg, rda_cfg

def test_build_trace_healthy_child(configs):
    thresholds_cfg, rda_cfg = configs
    child_input = {
        "child_id": "CH-001",
        "age_months": 60,
        "sex": "M",
        "height_cm": 110.0,
        "weight_kg": 18.7,  # normal weight for 110cm
        "muac_cm": 14.5,    # normal MUAC
        "growth_trend": "stable"
    }

    trace = build_trace(child_input, None, thresholds_cfg, rda_cfg)
    assert trace["child_id"] == "CH-001"
    assert "timestamp" in trace
    assert "fuzzification" in trace
    assert "rules_fired" in trace
    assert "combined_confidence" in trace
    assert trace["final_risk_level"] in ["low", "normal"]

def test_build_trace_severe_risk_child(configs):
    thresholds_cfg, rda_cfg = configs
    child_input = {
        "child_id": "CH-002",
        "age_months": 60,
        "sex": "M",
        "height_cm": 100.0,
        "weight_kg": 9.5,   # severely underweight (z < -3)
        "muac_cm": 11.2,    # severe risk MUAC (< 11.5)
        "growth_trend": "declining"
    }

    trace = build_trace(child_input, None, thresholds_cfg, rda_cfg)
    assert trace["final_risk_level"] == "high"
    assert trace["final_confidence"] > 0.5
    # Should have fired R1
    fired_ids = [r["rule_id"] for r in trace["rules_fired"]]
    assert "R1" in fired_ids


def test_school_age_child_gets_bmi_for_age_not_a_fake_zero(configs):
    """An 8-year-old at 128 cm is outside weight-for-height; the old code set z = 0
    and fired R3 ('normal growth') on fabricated evidence."""
    thresholds_cfg, rda_cfg = configs
    child = {"child_id": "CH-C", "age_months": 96, "sex": "M", "height_cm": 128.0,
             "weight_kg": 25.0, "muac_cm": 16.0, "growth_trend": "stable"}
    trace = build_trace(child, None, thresholds_cfg, rda_cfg)
    meta = trace["_metadata"]
    assert meta["growth_indicator"] == "bmi_for_age"
    assert meta["zscore_error"] is None
    # BMI 15.26 vs WHO 2007 boys 96 m median 15.7368 (L -1.4629, S 0.09526)
    assert meta["growth_z"] == pytest.approx(-0.33, abs=0.01)


def test_missing_z_fires_no_z_rule(configs):
    thresholds_cfg, rda_cfg = configs
    child = {"child_id": "CH-X", "age_months": 240, "sex": "M", "height_cm": 175.0,
             "weight_kg": 65.0, "muac_cm": 16.0, "growth_trend": "stable"}
    trace = build_trace(child, None, thresholds_cfg, rda_cfg)
    assert trace["_metadata"]["growth_z"] is None and trace["_metadata"]["zscore_error"]
    assert "growth_z" not in trace["fuzzification"]
    assert not any("growth_z" in r["antecedents"] for r in trace["rules_fired"])


def test_severe_muac_is_never_outvoted(configs):
    """MUAC 11.3 cm is severe acute malnutrition; with a declining trend and a poor
    diet the old max-CF choice returned 'moderate'."""
    thresholds_cfg, rda_cfg = configs
    child = {"child_id": "CH-B", "age_months": 60, "sex": "M", "height_cm": 105.0,
             "weight_kg": 15.5, "muac_cm": 11.3, "growth_trend": "declining"}
    diet = {"protein": 9.0, "iron": 3.0, "sugar_g": 20.0, "gi_score": 60.0}
    trace = build_trace(child, diet, thresholds_cfg, rda_cfg)
    assert trace["final_risk_level"] == "high"
    assert [d["id"] for d in trace["danger_signs"]] == ["D1"]
    assert trace["decision"]["chosen_by"] in ("danger_sign", "severity")
    assert trace["final_confidence"] >= 0.95


def test_no_danger_signs_for_healthy_child(configs):
    thresholds_cfg, rda_cfg = configs
    child = {"child_id": "CH-A", "age_months": 72, "sex": "F", "height_cm": 115.0,
             "weight_kg": 19.5, "muac_cm": 15.0, "growth_trend": "stable"}
    trace = build_trace(child, None, thresholds_cfg, rda_cfg)
    assert trace["danger_signs"] == []
    assert trace["final_risk_level"] == "low"
    assert trace["_metadata"]["growth_indicator"] == "bmi_for_age"
