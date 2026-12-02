"""
Scoring Engine
--------------
Combines Fundamental and Technical results into a 0 to 100 Overall Score.

Easy settings you can adjust:
  - POSITIVE_POINTS / NEUTRAL_POINTS / NEGATIVE_POINTS
  - DEFAULT_FUNDAMENTAL_WEIGHT (60%) and DEFAULT_TECHNICAL_WEIGHT (40%)
"""

from typing import Any

# Points awarded to each available metric or technical indicator
POSITIVE_POINTS = 96.0
NEUTRAL_POINTS = 52.0
NEGATIVE_POINTS = 15.0

DEFAULT_FUNDAMENTAL_WEIGHT = 0.60
DEFAULT_TECHNICAL_WEIGHT = 0.40


def average_item_score(
    items: list[dict[str, Any]],
    field_name: str,
    positive_label: str,
) -> tuple[float, float]:
    """
    Calculate the average score (0-100) and data coverage (%) for a list of metrics.
    Only items with an actual value (not None) are counted in the average.
    """
    if not items:
        return 0.0, 0.0

    available = [item for item in items if item["value"] is not None]
    coverage_pct = (len(available) / len(items)) * 100.0

    if not available:
        return 0.0, coverage_pct

    total_points = 0.0
    for item in available:
        label = item[field_name]
        if label == positive_label:
            total_points += POSITIVE_POINTS
        elif label == "neutral":
            total_points += NEUTRAL_POINTS
        else:
            total_points += NEGATIVE_POINTS

    avg_score = total_points / len(available)
    return avg_score, coverage_pct


def compute_scores(
    fundamentals: dict[str, Any],
    technicals: dict[str, Any],
    fundamental_weight: float = DEFAULT_FUNDAMENTAL_WEIGHT,
    technical_weight: float = DEFAULT_TECHNICAL_WEIGHT,
) -> dict[str, Any]:
    """Compute Fundamental Score, Technical Score, Overall Score, and Data Coverage."""
    fund_metrics = fundamentals.get("metrics") or []
    tech_indicators = technicals.get("indicators") or []

    # Step 1: Score fundamental metrics and technical indicators separately
    fundamental_score, fund_coverage = average_item_score(
        fund_metrics, field_name="status", positive_label="positive"
    )
    technical_score, tech_coverage = average_item_score(
        tech_indicators, field_name="signal", positive_label="bullish"
    )

    # Step 2: Normalize weights so they always add up to 1.0 (e.g., 0.60 + 0.40)
    total_weight = fundamental_weight + technical_weight
    if total_weight > 0:
        fw = fundamental_weight / total_weight
        tw = technical_weight / total_weight
    else:
        fw = DEFAULT_FUNDAMENTAL_WEIGHT
        tw = DEFAULT_TECHNICAL_WEIGHT

    # Step 3: Weighted overall score and overall data coverage
    overall_score = (fundamental_score * fw) + (technical_score * tw)
    data_coverage = (fund_coverage * 0.65) + (tech_coverage * 0.35)

    return {
        "overall_score": round(overall_score, 2),
        "fundamental_score": round(fundamental_score, 2),
        "technical_score": round(technical_score, 2),
        "fundamental_weight": round(fw, 2),
        "technical_weight": round(tw, 2),
        "data_coverage": round(data_coverage, 2),
        "fundamental_coverage": round(fund_coverage, 2),
        "technical_coverage": round(tech_coverage, 2),
    }
