import os
import json
import logging

import anthropic

logger = logging.getLogger(__name__)

from src.llm.prompts import SYSTEM_PROMPT

EXPLAINER_MODEL = "claude-haiku-5-5"

# Structured output: the API guarantees the reply is JSON matching this schema
EXPLANATION_SCHEMA = {
    "type": "object",
    "properties": {
        "parent_message": {"type": "string"},
        "suggested_next_step": {"type": "string"},
        "clinician_note": {"type": "string"},
    },
    "required": ["parent_message", "suggested_next_step", "clinician_note"],
    "additionalProperties": False,
}


async def explain_trace(trace: dict) -> dict:
    api_key = os.getenv("CLAUDE_API_KEY")
    if not api_key:
        return _fallback_explanation(trace)

    # The SDK retries connection errors, 429 and 5xx with exponential backoff + jitter
    client = anthropic.AsyncAnthropic(api_key=api_key, timeout=30.0, max_retries=3)

    try:
        response = await client.messages.create(
            model=EXPLAINER_MODEL,
            max_tokens=2048,
            system=SYSTEM_PROMPT,
            messages=[
                {"role": "user", "content": f"Here is the trace:\n{json.dumps(trace)}"}
            ],
            output_config={
                "effort": "low",
                "format": {"type": "json_schema", "schema": EXPLANATION_SCHEMA},
            },
        )
    except anthropic.APIStatusError as e:
        logger.error(f"Claude API error (HTTP {e.status_code}), using fallback.")
        return _fallback_explanation(trace)
    except anthropic.APIConnectionError as e:
        logger.error(f"Claude API unreachable ({type(e).__name__}), using fallback.")
        return _fallback_explanation(trace)
    finally:
        await client.close()

    if response.stop_reason != "end_turn":
        logger.warning(f"Claude stopped with '{response.stop_reason}', using fallback.")
        return _fallback_explanation(trace)

    text = next((b.text for b in response.content if b.type == "text"), None)
    try:
        return json.loads(text) if text else _fallback_explanation(trace)
    except json.JSONDecodeError:
        logger.error("Claude returned invalid JSON, using fallback.")
        return _fallback_explanation(trace)

# Used when Claude is unavailable (no key, error, refusal). Built only from the trace, like the
# Claude path: warm wording for parents, no scores or confidence numbers in the parent text.
_PARENT_MESSAGES = {
    "low": "Your child's growth looks on track. Keep offering a variety of home-cooked foods.",
    "moderate": ("Your child's growth needs a little extra care right now. Small changes to everyday meals "
                 "can help, and a check-up with your doctor is a good idea."),
    "high": ("Your child may need some extra support with growth and nutrition. Please show the clinic "
             "summary to your doctor or anganwadi worker soon. You are doing the right thing by checking."),
}
_GAP_STEPS = {
    "protein": "Add a bowl of dal, curd or an egg to one meal today.",
    "iron": "Add green leafy vegetables, ragi or rajma to one meal today.",
}
_EXCESS_STEPS = {
    "sugar": "Swap one sweet snack or drink for a fruit today.",
    "gi": "Choose whole wheat roti, dalia or millets instead of white bread or sweets for one meal today.",
    "nova": "Swap one packaged snack for fruit, roasted chana or a home-made snack today.",
}


def _fallback_explanation(trace: dict) -> dict:
    risk = str(trace.get("final_risk_level") or "unknown").lower()
    rule_ids = [r.get("rule_id") for r in trace.get("rules_fired", [])]
    dietary = trace.get("dietary_risk") or {}
    gaps = dietary.get("nutrient_gaps") or []
    excess = dietary.get("excess_nutrients") or []
    meta = trace.get("_metadata") or {}

    step = "Offer one extra serving of vegetables or fruit today."
    for gap in gaps:
        key = next((k for k in _GAP_STEPS if k in gap), None)
        if key:
            step = _GAP_STEPS[key]
            break
    else:
        for item in excess:
            key = next((k for k in _EXCESS_STEPS if k in item), None)
            if key:
                step = _EXCESS_STEPS[key]
                break

    whz = meta.get("growth_z", meta.get("weight_for_height_z"))
    indicator = {"weight_for_height": "WHZ", "bmi_for_age": "BAZ"}.get(meta.get("growth_indicator") or "", "Growth z")
    whz_text = f"{indicator} {whz:.2f}" if isinstance(whz, (int, float)) else "Growth z n/a"
    confidence = float(trace.get("final_confidence") or 0)
    note = (
        f"Fallback summary (AI explanation unavailable). Risk {risk}, CF {confidence:.2f}. "
        f"Rules fired: {', '.join(map(str, rule_ids)) or 'none'}. {whz_text}"
    )
    note += f", MUAC band {meta.get('muac_risk_band', 'n/a')}."
    if dietary:
        note += f" Dietary gaps: {', '.join(gaps) or 'none'}; excess: {', '.join(excess) or 'none'}."
    else:
        note += " No meals included."

    return {
        "parent_message": _PARENT_MESSAGES.get(risk, "Thank you for checking. Keep offering a variety of home-cooked foods."),
        "suggested_next_step": step,
        "clinician_note": note,
    }
