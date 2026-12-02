"""
Recommendation Engine
---------------------
Converts scores into a clear BUY, HOLD, AVOID, or INSUFFICIENT DATA verdict
with explicit reasons, Pros, Cons, and Risks.

To change rating cutoffs, edit the 3 numbers below.
"""

from typing import Any

# Rating thresholds (easy to adjust for stricter or looser recommendations)
MIN_DATA_COVERAGE = 55.0
BUY_MIN_SCORE = 66.0
HOLD_MIN_SCORE = 48.0


def decide_verdict(
    company_name: str, scoring: dict[str, Any]
) -> tuple[str, str, str]:
    """Return (verdict, confidence, summary) based on data coverage and overall score."""
    coverage = scoring["data_coverage"]
    overall = scoring["overall_score"]
    fund_score = scoring["fundamental_score"]
    tech_score = scoring["technical_score"]

    if coverage < MIN_DATA_COVERAGE:
        summary = (
            f"Verified Alpha Vantage data coverage for {company_name} is {coverage:.1f}%, "
            f"below the {MIN_DATA_COVERAGE:.0f}% minimum required to issue a BUY/HOLD/AVOID rating."
        )
        return "INSUFFICIENT DATA", "Low", summary

    if overall >= BUY_MIN_SCORE:
        confidence = "High" if coverage >= 80.0 else "Moderate"
        summary = (
            f"{company_name} scores {overall:.1f}/100 with solid fundamentals "
            f"({fund_score:.1f}/100) and supportive technical trend ({tech_score:.1f}/100)."
        )
        return "BUY", confidence, summary

    if overall >= HOLD_MIN_SCORE:
        confidence = "High" if coverage >= 80.0 else "Moderate"
        summary = (
            f"{company_name} scores {overall:.1f}/100, showing mixed strengths and "
            "valuation or momentum trade-offs that favor a HOLD stance."
        )
        return "HOLD", confidence, summary

    confidence = "High" if coverage >= 75.0 else "Moderate"
    summary = (
        f"{company_name} scores {overall:.1f}/100 due to weak fundamental ratios "
        "and/or bearish price momentum compared with sector benchmarks."
    )
    return "AVOID", confidence, summary


def build_recommendation(
    company: dict[str, str],
    fundamentals: dict[str, Any],
    technicals: dict[str, Any],
    scoring: dict[str, Any],
) -> dict[str, Any]:
    """Assemble the complete recommendation report including Pros, Cons, Risks, and Reasons."""
    verdict, confidence, summary = decide_verdict(company["name"], scoring)

    # 1. Collect Pros (positive fundamentals) and Cons (negative fundamentals)
    pros = []
    cons = []
    for metric in fundamentals.get("metrics", []):
        line = f"{metric['name']}: {metric['display_value']} — {metric['interpretation']}"
        if metric["status"] == "positive":
            pros.append(line)
        elif metric["status"] == "negative":
            cons.append(line)

    pros = pros[:6]
    cons = cons[:6]

    # 2. Collect fundamental, technical, and data-completeness risks
    risks = []
    high_risk_keys = ("debt_to_equity", "interest_coverage", "net_profit_growth")

    for metric in fundamentals.get("metrics", []):
        if metric["status"] == "negative":
            severity = "High" if metric["key"] in high_risk_keys else "Medium"
            risks.append(
                {
                    "category": "Fundamental Risk",
                    "severity": severity,
                    "detail": (
                        f"{metric['name']} is {metric['display_value']} "
                        f"(benchmark: {metric['benchmark']})."
                    ),
                }
            )

    for indicator in technicals.get("indicators", []):
        if indicator["signal"] == "bearish":
            risks.append(
                {
                    "category": "Technical / Trend Risk",
                    "severity": "Medium",
                    "detail": (
                        f"{indicator['name']}: {indicator['display_value']} — "
                        f"{indicator['interpretation']}"
                    ),
                }
            )

    coverage = scoring["data_coverage"]
    if coverage < 75.0:
        risks.append(
            {
                "category": "Data Completeness Risk",
                "severity": "High" if coverage < MIN_DATA_COVERAGE else "Medium",
                "detail": (
                    f"Only {coverage:.1f}% of fundamental and technical metrics "
                    "were available from Alpha Vantage."
                ),
            }
        )

    # 3. Explain clearly WHY to Buy, Hold, or Avoid
    overall = scoring["overall_score"]
    reasons = []

    if verdict == "BUY":
        headline = f"Actionable BUY — {company['name']} meets fundamental and technical benchmarks"
        reasons.append(
            f"Overall score is {overall:.1f}/100 "
            f"(Fundamental {scoring['fundamental_score']:.1f}, Technical {scoring['technical_score']:.1f})."
        )
        reasons.extend(pros[:3])
    elif verdict == "HOLD":
        headline = f"Why HOLD {company['symbol']} instead of buying immediately"
        reasons.append(
            f"Overall score of {overall:.1f}/100 is in the HOLD range "
            f"({HOLD_MIN_SCORE:.0f}–{BUY_MIN_SCORE - 0.1:.1f}), showing mixed signals."
        )
        if cons:
            reasons.extend(cons[:3])
        else:
            reasons.append(
                "Wait for stronger earnings growth or a better entry price before adding fresh capital."
            )
    elif verdict == "AVOID":
        headline = f"Why AVOID buying {company['symbol']} right now"
        reasons.append(
            f"Overall score of {overall:.1f}/100 is below the {HOLD_MIN_SCORE:.0f}-point minimum "
            "due to weak fundamentals or bearish price trend."
        )
        if cons:
            reasons.extend(cons[:3])
        if risks:
            reasons.append(risks[0]["detail"])
    else:
        headline = f"Insufficient verified data to rate {company['symbol']}"
        reasons.append(
            f"Verified Alpha Vantage data coverage is {coverage:.1f}% "
            f"(minimum {MIN_DATA_COVERAGE:.0f}% required)."
        )

    return {
        "verdict": verdict,
        "decision_headline": headline,
        "decision_reasons": reasons,
        "confidence": confidence,
        "summary": summary,
        "pros": pros,
        "cons": cons,
        "risks": risks[:8],
    }
