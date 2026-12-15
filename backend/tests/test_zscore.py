import pytest
from src.engine.zscore import (
    classify_muac,
    compute_bmi_for_age_z,
    compute_growth_z,
    compute_weight_for_height_z,
)

# Reference values from WHO's official LMS tables (backend/data/who/).


def test_weight_for_height_at_who_median_is_zero():
    # WHO 2006 weight-for-height, boys 100.0 cm: M = 15.3576 kg
    assert compute_weight_for_height_z(15.3576, 100.0, "M") == pytest.approx(0.0, abs=0.01)
    # girls 110.0 cm: M = 18.6043 kg
    assert compute_weight_for_height_z(18.6043, 110.0, "F") == pytest.approx(0.0, abs=0.01)


def test_weight_for_height_interpolates_between_tenths():
    lo = compute_weight_for_height_z(14.0, 100.0, "M")
    mid = compute_weight_for_height_z(14.0, 100.05, "M")
    hi = compute_weight_for_height_z(14.0, 100.1, "M")
    assert hi <= mid <= lo


def test_weight_for_height_underweight_and_severe():
    assert compute_weight_for_height_z(13.0, 100.0, "M") < -2
    # Beyond -3 SD WHO's restricted adjustment applies
    assert compute_weight_for_height_z(13.0, 108.0, "M") == pytest.approx(-3.77, abs=0.02)


def test_bmi_for_age_2007_median_is_zero():
    # WHO 2007 BMI-for-age, girls 120 months: M = 16.6133
    h = 1.30
    w = 16.6133 * h * h
    assert compute_bmi_for_age_z(w, 130.0, 120, "F") == pytest.approx(0.0, abs=0.01)


def test_bmi_for_age_2006_by_days():
    # WHO 2006 BMI-for-age, boys day 1461 (48 months): M = 15.3326
    h = 1.02
    assert compute_bmi_for_age_z(15.3326 * h * h, 102.0, 48, "M") == pytest.approx(0.0, abs=0.01)


def test_growth_z_picks_the_age_appropriate_indicator():
    assert compute_growth_z(14.0, 104.0, 52, "M")[1] == "weight_for_height"
    # over 5 years -> BMI-for-age even when the height fits the WFH table
    assert compute_growth_z(19.5, 115.0, 72, "F")[1] == "bmi_for_age"
    # under 5 but taller than 120 cm -> BMI-for-age (2006)
    assert compute_growth_z(25.0, 121.0, 58, "F")[1] == "bmi_for_age"
    # 8-year-old at 128 cm used to raise an error; now it gets a real z
    z, indicator, bmi = compute_growth_z(18.0, 128.0, 100, "M")
    assert indicator == "bmi_for_age" and bmi == 11.0 and z < -3


def test_growth_z_rejects_bad_input():
    with pytest.raises(ValueError):
        compute_growth_z(14.0, 104.0, 52, "X")
    with pytest.raises(ValueError):
        compute_growth_z(60.0, 180.0, 240, "M")  # beyond the 2007 table (228 months)


def test_classify_muac():
    assert classify_muac(11.0) == "severe"
    assert classify_muac(11.4) == "severe"
    assert classify_muac(11.5) == "moderate"
    assert classify_muac(12.0) == "moderate"
    assert classify_muac(12.5) == "moderate"
    assert classify_muac(12.6) == "normal"
    assert classify_muac(14.0) == "normal"
