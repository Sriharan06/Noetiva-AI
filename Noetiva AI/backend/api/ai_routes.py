"""
AI Reasoning Routes (FastAPI + Google Gemini)
---------------------------------------------
POST /api/ai/explain
  1. Checks Redis cache for an existing Gemini summary.
  2. Loads the stock's computed analysis.
  3. Calls Google Gemini for plain-English financial reasoning & risk summary.
  4. Saves the response to Redis for 30 minutes.
"""

import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.stock_routes import build_full_analysis
from database.connection import get_redis_client
from services.alpha_vantage import AlphaVantageError, validate_indian_listing
from services.gemini_service import GeminiAnalysisError, GeminiService

router = APIRouter(prefix="/api/ai", tags=["AI Analysis"])
gemini_service = GeminiService()

AI_CACHE_SECONDS = 1800  # 30 minutes


class ExplainRequest(BaseModel):
    symbol: str
    fundamental_weight: float = 0.60
    technical_weight: float = 0.40
    force_refresh: bool = False


@router.post("/explain")
async def explain_stock(body: ExplainRequest):
    """Generate or fetch a cached Google Gemini explanation for an Indian stock."""
    try:
        company = validate_indian_listing(body.symbol)
        redis_client = get_redis_client()
        cache_key = (
            f"ai:explain:{company['symbol']}:"
            f"{body.fundamental_weight:.2f}:{body.technical_weight:.2f}"
        )

        if not body.force_refresh:
            cached = await redis_client.get(cache_key)
            if cached:
                return json.loads(cached)

        analysis = await build_full_analysis(
            company["symbol"],
            fundamental_weight=body.fundamental_weight,
            technical_weight=body.technical_weight,
        )
        ai_result = await gemini_service.generate_equity_explanation(analysis)
        await redis_client.setex(cache_key, AI_CACHE_SECONDS, json.dumps(ai_result))
        return ai_result

    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except GeminiAnalysisError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
