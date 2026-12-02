"""
Stock API Routes (FastAPI)
--------------------------
Exposes clean REST endpoints for:
  - GET /api/stocks/search              -> Search Indian NSE/BSE stocks
  - GET /api/stocks/{symbol}/analysis   -> Full price + fundamental + technical + verdict report
  - GET /api/stocks/{symbol}/history    -> Historical OHLCV chart bars
  - GET /api/stocks/{symbol}/news       -> Company news & sentiment
  - GET /api/stocks/reports/history     -> Saved recommendation reports from PostgreSQL
"""

import asyncio
import json
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from analysis.fundamental import analyze_fundamentals
from analysis.recommendation import build_recommendation
from analysis.scoring import compute_scores
from analysis.technical import analyze_technicals
from database.connection import (
    get_recent_reports,
    get_recommendation_history,
    get_redis_client,
    list_watchlist,
    remove_watchlist_item,
    save_analysis_snapshot,
    upsert_watchlist_item,
)
from services.alpha_vantage import (
    AlphaVantageError,
    AlphaVantageService,
    get_sector_peers,
    validate_indian_listing,
)

router = APIRouter(prefix="/api/stocks", tags=["Stocks"])
av_service = AlphaVantageService()

# Number of trading days for each chart range button
RANGE_DAY_LIMITS = {
    "1M": 22,
    "6M": 126,
    "1Y": 252,
    "3Y": 756,
    "5Y": 1260,
    "10Y": 2520,
}

ANALYSIS_CACHE_SECONDS = 900  # 15 minutes in Redis


class WatchlistRequest(BaseModel):
    symbol: str
    target_price: Optional[float] = None
    notes: str = ""


def slice_bars_for_range(
    bars: list[dict[str, Any]], range_key: str
) -> tuple[list[dict[str, Any]], bool]:
    """Return the last N trading days for the requested chart range."""
    key = range_key.upper()
    if key == "MAX":
        return bars, False

    day_limit = RANGE_DAY_LIMITS.get(key, 252)
    is_partial = len(bars) < day_limit
    return bars[-day_limit:], is_partial


async def build_full_analysis(
    symbol: str,
    fundamental_weight: float = 0.60,
    technical_weight: float = 0.40,
    force_refresh: bool = False,
) -> dict[str, Any]:
    """
    Core backend pipeline:
      1. Validate Indian company
      2. Check Redis cache
      3. Fetch quote, history, statements, and news from Alpha Vantage in parallel
      4. Run fundamental, technical, scoring, and recommendation engines
      5. Save report to PostgreSQL and cache result in Redis
    """
    company = validate_indian_listing(symbol)
    redis_client = get_redis_client()
    cache_key = (
        f"analysis:full:{company['symbol']}:"
        f"{fundamental_weight:.2f}:{technical_weight:.2f}"
    )

    if not force_refresh:
        cached = await redis_client.get(cache_key)
        if cached:
            return json.loads(cached)

    # Fetch all 4 Alpha Vantage feeds at the same time for faster loading
    quote, bars, fundamentals_raw, news = await asyncio.gather(
        av_service.get_quote(company["symbol"], force_refresh=force_refresh),
        av_service.get_daily_history(company["symbol"], outputsize="full"),
        av_service.get_fundamentals_raw(company["symbol"]),
        av_service.get_news(company["symbol"]),
    )

    fundamentals = analyze_fundamentals(company, quote, fundamentals_raw)
    technicals = analyze_technicals(bars)
    scoring = compute_scores(
        fundamentals,
        technicals,
        fundamental_weight=fundamental_weight,
        technical_weight=technical_weight,
    )
    recommendation = build_recommendation(company, fundamentals, technicals, scoring)
    peers = get_sector_peers(company["symbol"])

    result = {
        "company": company,
        "quote": quote,
        "fundamentals": fundamentals,
        "technicals": technicals,
        "scoring": scoring,
        "recommendation": recommendation,
        "peers": peers,
        "news": news,
        "history": bars[-252:],
    }

    await save_analysis_snapshot(company, result)
    await redis_client.setex(cache_key, ANALYSIS_CACHE_SECONDS, json.dumps(result))
    return result


@router.get("/search")
async def search_stocks(q: str = Query(default="", description="Company name or NSE/BSE symbol")):
    """Search verified Indian companies."""
    results = await av_service.search_stocks(q)
    return {"query": q, "count": len(results), "results": results}


@router.get("/reports/history")
async def list_recent_reports(limit: int = Query(default=30, ge=1, le=100)):
    """Return recently saved stock reports from PostgreSQL."""
    reports = await get_recent_reports(limit=limit)
    return {"count": len(reports), "reports": reports}


@router.get("/{symbol}/analysis")
async def get_stock_analysis(
    symbol: str,
    fundamental_weight: float = Query(default=0.60, ge=0.1, le=0.9),
    technical_weight: float = Query(default=0.40, ge=0.1, le=0.9),
    refresh: bool = Query(default=False),
):
    """Run or fetch the complete stock dashboard report."""
    try:
        return await build_full_analysis(
            symbol,
            fundamental_weight=fundamental_weight,
            technical_weight=technical_weight,
            force_refresh=refresh,
        )
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{symbol}/history")
async def get_stock_history(
    symbol: str,
    range: str = Query(default="1Y", pattern="^(1M|6M|1Y|3Y|5Y|10Y|MAX)$"),
):
    """Return historical daily OHLCV bars for the chart."""
    try:
        company = validate_indian_listing(symbol)
        bars = await av_service.get_daily_history(company["symbol"], outputsize="full")
        sliced, is_partial = slice_bars_for_range(bars, range)
        return {
            "symbol": company["symbol"],
            "range": range,
            "partial_history": is_partial,
            "available_bars": len(sliced),
            "source": "Alpha Vantage TIME_SERIES_DAILY",
            "bars": sliced,
        }
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{symbol}/news")
async def get_stock_news(symbol: str, limit: int = Query(default=6, ge=1, le=20)):
    """Return latest company news articles and sentiment."""
    try:
        company = validate_indian_listing(symbol)
        news = await av_service.get_news(company["symbol"], limit=limit)
        return {"symbol": company["symbol"], "count": len(news), "news": news}
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/{symbol}/recommendations")
async def get_stock_recommendation_history(symbol: str):
    """Return historical verdicts saved in PostgreSQL for one stock."""
    try:
        company = validate_indian_listing(symbol)
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    history = await get_recommendation_history(company["symbol"])
    return {"symbol": company["symbol"], "history": history}


@router.get("/compare/batch")
async def compare_stocks(
    symbols: str = Query(..., description="Comma-separated NSE symbols (2 to 4)")
):
    """Compare 2 to 4 Indian stocks side by side."""
    symbol_list = [s.strip() for s in symbols.split(",") if s.strip()]
    if len(symbol_list) < 2 or len(symbol_list) > 4:
        raise HTTPException(
            status_code=400,
            detail="Provide between 2 and 4 NSE/BSE symbols to compare.",
        )

    try:
        tasks = [build_full_analysis(sym) for sym in symbol_list]
        stocks = list(await asyncio.gather(*tasks))
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return {"count": len(stocks), "stocks": stocks}


@router.get("/watchlist")
async def get_watchlist():
    """Optional API endpoint to read saved watchlist items from PostgreSQL."""
    items = await list_watchlist()
    return {"items": items}


@router.post("/watchlist")
async def add_watchlist(body: WatchlistRequest):
    """Optional API endpoint to save a stock to PostgreSQL."""
    try:
        company = validate_indian_listing(body.symbol)
    except AlphaVantageError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    item = await upsert_watchlist_item(company, body.target_price, body.notes)
    return {"item": item}


@router.delete("/watchlist/{symbol}")
async def delete_watchlist(symbol: str):
    """Optional API endpoint to delete a stock from PostgreSQL."""
    removed = await remove_watchlist_item(symbol)
    if not removed:
        raise HTTPException(status_code=404, detail=f"{symbol.upper()} is not in watchlist.")
    return {"deleted": True, "symbol": symbol.upper()}
