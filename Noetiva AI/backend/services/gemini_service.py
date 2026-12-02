"""
Google Gemini AI Service
------------------------
Takes the already-calculated stock analysis (fundamentals, technicals,
score, recommendation, and recent news) and asks Google Gemini to write
a clear financial explanation, reasoning, and risk summary.

To change the AI tone or instructions, edit build_system_prompt() below.
"""

import json
import os
from typing import Any

from google import genai
from google.genai import types

# JSON format that Gemini must return so the frontend can display each section cleanly.
GEMINI_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "executive_summary": {"type": "STRING"},
        "business_profile": {"type": "STRING"},
        "fundamental_assessment": {"type": "STRING"},
        "technical_assessment": {"type": "STRING"},
        "risk_summary": {"type": "STRING"},
        "key_strengths": {"type": "ARRAY", "items": {"type": "STRING"}},
        "key_risks": {"type": "ARRAY", "items": {"type": "STRING"}},
        "investor_suitability": {"type": "STRING"},
        "verdict_rationale": {"type": "STRING"},
    },
    "required": [
        "executive_summary",
        "business_profile",
        "fundamental_assessment",
        "technical_assessment",
        "risk_summary",
        "key_strengths",
        "key_risks",
        "investor_suitability",
        "verdict_rationale",
    ],
}


class GeminiAnalysisError(Exception):
    """Error raised when the Google Gemini API key is missing or the request fails."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def build_system_prompt(verdict: str, overall_score: float) -> str:
    """Plain-English instructions that keep Gemini strictly grounded in real numbers."""
    return (
        "You are Noetiva AI, an Indian stock market research assistant. "
        "Explain the stock using ONLY the JSON data provided. "
        "Never guess or invent prices, ratios, or dates. If a metric is null or N/A, say it is unavailable. "
        f"Keep the exact verdict ({verdict}) and overall score ({overall_score}/100). "
        "If the verdict is AVOID or HOLD, clearly explain why an investor should avoid or hold off from buying now. "
        "Write a clear risk_summary covering fundamental, technical, and market risks. "
        "Return valid JSON matching the schema."
    )


class GeminiService:
    """Simple wrapper around the official google-genai SDK."""

    def __init__(self) -> None:
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip()

    async def generate_equity_explanation(
        self, analysis_payload: dict[str, Any]
    ) -> dict[str, Any]:
        """Send computed stock metrics to Google Gemini and return structured JSON reasoning."""
        if not self.api_key or self.api_key == "your_gemini_api_key":
            raise GeminiAnalysisError(
                "GEMINI_API_KEY is missing in backend/.env.",
                status_code=503,
            )

        scoring = analysis_payload["scoring"]
        recommendation = analysis_payload["recommendation"]

        # Only pass the verified facts Gemini needs
        stock_facts = {
            "company": analysis_payload["company"],
            "quote": analysis_payload["quote"],
            "scoring": scoring,
            "recommendation": recommendation,
            "fundamental_metrics": analysis_payload["fundamentals"]["metrics"],
            "technical_indicators": analysis_payload["technicals"]["indicators"],
            "pros": recommendation["pros"],
            "cons": recommendation["cons"],
            "risks": recommendation["risks"],
            "recent_news": analysis_payload.get("news", [])[:5],
        }

        system_prompt = build_system_prompt(
            verdict=recommendation["verdict"],
            overall_score=scoring["overall_score"],
        )
        user_prompt = (
            "Write a structured financial explanation, AI reasoning, and risk summary "
            f"for this Indian stock using only this data:\n{json.dumps(stock_facts)}"
        )

        client = genai.Client(api_key=self.api_key)
        try:
            response = await client.aio.models.generate_content(
                model=self.model,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=GEMINI_RESPONSE_SCHEMA,
                ),
            )
            parsed_json = json.loads(response.text or "{}")
            return {
                "model": self.model,
                "grounded": True,
                "analysis": parsed_json,
            }
        except Exception as exc:
            raise GeminiAnalysisError(
                f"Google Gemini analysis failed: {exc}",
                status_code=502,
            ) from exc
