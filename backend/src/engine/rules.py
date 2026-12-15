from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

@dataclass
class Rule:
    rule_id: str
    antecedents: List[Tuple[str, str]]  # [(field, fuzzy_set), ...]
    conclusion_category: str  # 'risk', 'dietary_risk', 'micronutrient_risk'
    conclusion_level: str  # 'high', 'moderate', 'low'
    expert_cf: float

def load_rules(config: Dict) -> List[Rule]:
    """Parse rules from config dict into Rule objects."""
    rules = []
    for r in config.get("rules", []):
        antecedents = [(ant[0], ant[1]) for ant in r.get("antecedents", [])]
        conc = r.get("conclusion", ["unknown", "unknown"])
        rules.append(Rule(
            rule_id=r.get("id", "unknown"),
            antecedents=antecedents,
            conclusion_category=conc[0],
            conclusion_level=conc[1],
            expert_cf=float(r.get("expert_cf", 0.0))
        ))
    return rules

def fire_rules(fuzzified: Dict[str, Dict[str, float]], rules: List[Rule]) -> List[Dict]:
    """Fire all rules. For each rule, compute:
    firing_strength = min(membership values for all antecedents) * expert_cf
    Only include rules with firing_strength > 0.
    Returns list of {rule_id, antecedents, strength, expert_cf, conclusion_category, conclusion_level}"""
    fired_rules = []
    
    for rule in rules:
        min_membership = 1.0
        match_found = True
        
        for field, fuzzy_set in rule.antecedents:
            if field in fuzzified and fuzzy_set in fuzzified[field]:
                membership = fuzzified[field][fuzzy_set]
                min_membership = min(min_membership, membership)
            else:
                match_found = False
                break
                
        if match_found and min_membership > 0:
            firing_strength = min_membership * rule.expert_cf
            if firing_strength > 0:
                fired_rules.append({
                    "rule_id": rule.rule_id,
                    "antecedents": rule.antecedents,
                    "strength": firing_strength,
                    "expert_cf": rule.expert_cf,
                    "conclusion_category": rule.conclusion_category,
                    "conclusion_level": rule.conclusion_level
                })
                
    return fired_rules

def combine_conclusions(fired_rules: List[Dict]) -> Dict[str, Dict[str, float]]:
    """Combine multiple rules pointing to the same conclusion using MYCIN combination:
    CF_combined = CF1 + CF2 * (1 - CF1)
    Applied iteratively. Returns {category: {level: combined_cf}}"""
    combined: Dict[str, Dict[str, float]] = {}
    
    for rule in fired_rules:
        category = rule["conclusion_category"]
        level = rule["conclusion_level"]
        cf = rule["strength"]
        
        if category not in combined:
            combined[category] = {}
            
        if level not in combined[category]:
            combined[category][level] = cf
        else:
            current_cf = combined[category][level]
            # MYCIN combination
            combined[category][level] = current_cf + cf * (1.0 - current_cf)
            
    return combined

def flatten_combined(combined: Dict[str, Dict[str, float]]) -> Dict[str, float]:
    """Merge the per-category CFs into one {level: cf}, MYCIN-combining a level
    that appears in several categories (e.g. risk/high and dietary_risk/high)."""
    flat: Dict[str, float] = {}
    for levels in combined.values():
        for level, cf in levels.items():
            flat[level] = flat[level] + cf * (1 - flat[level]) if level in flat else cf
    return flat


DEFAULT_DECISION = {"method": "severity_priority", "severity_order": ["high", "moderate", "low"], "min_cf": 0.5}


def determine_final_risk(
    combined: Dict[str, Dict[str, float]], policy: Optional[Dict[str, Any]] = None
) -> Tuple[str, float, str]:
    """Choose the final risk level from the combined CFs.

    severity_priority (default): the most severe level whose combined CF reaches
    min_cf wins, so a well-supported 'high' is not outvoted by a stronger 'low'.
    If no level reaches min_cf, the level with the highest CF is taken.
    max_cf: simply the level with the highest CF.
    Returns (risk_level, confidence, chosen_by) where chosen_by is 'severity' or 'max_cf'.
    """
    policy = policy or DEFAULT_DECISION
    flat = flatten_combined(combined)
    if not flat:
        return "low", 0.0, "none"
    if policy.get("method", "severity_priority") == "severity_priority":
        min_cf = float(policy.get("min_cf", 0.5))
        for level in policy.get("severity_order", DEFAULT_DECISION["severity_order"]):
            if flat.get(level, 0.0) >= min_cf:
                return level, flat[level], "severity"
    level = max(flat, key=lambda k: flat[k])
    return level, flat[level], "max_cf"


def check_danger_signs(values: Dict[str, Optional[float]], config: Dict) -> List[Dict[str, Any]]:
    """Single-indicator WHO cut-offs (thresholds.yaml danger_signs) that override the
    fuzzy result. Returns the signs present: {id, field, value, below, level, cf, reason}."""
    present = []
    for sign in config.get("danger_signs", []):
        value = values.get(sign["field"])
        if value is not None and value < float(sign["below"]):
            present.append({
                "id": sign["id"], "field": sign["field"], "value": round(float(value), 2),
                "below": float(sign["below"]), "level": sign["level"],
                "cf": float(sign["cf"]), "reason": sign["reason"],
            })
    return present
