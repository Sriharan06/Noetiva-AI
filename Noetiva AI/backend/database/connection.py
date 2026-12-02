"""
Database (PostgreSQL) & Cache (Redis) Connections
-------------------------------------------------
Manages the asyncpg PostgreSQL connection pool and Redis client.
Automatically creates tables on FastAPI startup if they do not exist yet.
"""

import json
import os
from typing import Any, Optional

import asyncpg
import redis.asyncio as redis

# Global connection handles initialized when FastAPI starts
_db_pool: Optional[asyncpg.Pool] = None
_redis_client: Optional[redis.Redis] = None

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS companies (
    symbol VARCHAR(20) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    exchange VARCHAR(10) NOT NULL,
    bse_code VARCHAR(20),
    sector VARCHAR(120) NOT NULL,
    industry VARCHAR(120) NOT NULL,
    alpha_vantage_symbol VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_snapshots (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL REFERENCES companies(symbol) ON DELETE CASCADE,
    latest_price NUMERIC(14, 2),
    overall_score NUMERIC(5, 2) NOT NULL,
    fundamental_score NUMERIC(5, 2) NOT NULL,
    technical_score NUMERIC(5, 2) NOT NULL,
    data_coverage NUMERIC(5, 2) NOT NULL,
    verdict VARCHAR(32) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analysis_snapshots_symbol_created
    ON analysis_snapshots (symbol, created_at DESC);

CREATE TABLE IF NOT EXISTS recommendation_history (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL REFERENCES companies(symbol) ON DELETE CASCADE,
    verdict VARCHAR(32) NOT NULL,
    overall_score NUMERIC(5, 2) NOT NULL,
    price_at_verdict NUMERIC(14, 2),
    rationale TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS watchlist (
    symbol VARCHAR(20) PRIMARY KEY REFERENCES companies(symbol) ON DELETE CASCADE,
    target_price NUMERIC(14, 2),
    notes TEXT DEFAULT '',
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
"""


def optional_float(value: Any) -> Optional[float]:
    """Convert PostgreSQL Decimal/Numeric values to float if present."""
    return float(value) if value is not None else None


async def init_connections() -> None:
    """Connect to PostgreSQL and Redis when the FastAPI app starts."""
    global _db_pool, _redis_client

    database_url = os.getenv(
        "DATABASE_URL",
        "postgresql://noetiva:noetiva_pass@localhost:5432/noetiva_ai",
    )
    redis_url = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    _db_pool = await asyncpg.create_pool(dsn=database_url, min_size=1, max_size=10)
    async with _db_pool.acquire() as conn:
        await conn.execute(SCHEMA_SQL)

    _redis_client = redis.from_url(redis_url, encoding="utf-8", decode_responses=True)
    await _redis_client.ping()


async def close_connections() -> None:
    """Gracefully close Redis and PostgreSQL connections on shutdown."""
    global _db_pool, _redis_client

    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None

    if _db_pool is not None:
        await _db_pool.close()
        _db_pool = None


def get_db_pool() -> asyncpg.Pool:
    if _db_pool is None:
        raise RuntimeError("PostgreSQL pool is not ready.")
    return _db_pool


def get_redis_client() -> redis.Redis:
    if _redis_client is None:
        raise RuntimeError("Redis client is not ready.")
    return _redis_client


async def upsert_company(company: dict[str, Any]) -> None:
    """Insert a company row, or update its details if the symbol already exists."""
    pool = get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO companies (
                symbol, name, exchange, bse_code, sector, industry, alpha_vantage_symbol
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (symbol) DO UPDATE SET
                name = EXCLUDED.name,
                exchange = EXCLUDED.exchange,
                bse_code = EXCLUDED.bse_code,
                sector = EXCLUDED.sector,
                industry = EXCLUDED.industry,
                alpha_vantage_symbol = EXCLUDED.alpha_vantage_symbol
            """,
            company["symbol"],
            company["name"],
            company["exchange"],
            company.get("bse_code"),
            company["sector"],
            company["industry"],
            company["alpha_vantage_symbol"],
        )


async def save_analysis_snapshot(
    company: dict[str, Any],
    analysis_payload: dict[str, Any],
) -> None:
    """Save the full analysis snapshot and a recommendation history row in PostgreSQL."""
    pool = get_db_pool()
    await upsert_company(company)

    scoring = analysis_payload["scoring"]
    recommendation = analysis_payload["recommendation"]
    latest_price = analysis_payload.get("quote", {}).get("price")

    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute(
                """
                INSERT INTO analysis_snapshots (
                    symbol, latest_price, overall_score, fundamental_score,
                    technical_score, data_coverage, verdict, payload
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
                """,
                company["symbol"],
                latest_price,
                scoring["overall_score"],
                scoring["fundamental_score"],
                scoring["technical_score"],
                scoring["data_coverage"],
                recommendation["verdict"],
                json.dumps(analysis_payload),
            )
            await conn.execute(
                """
                INSERT INTO recommendation_history (
                    symbol, verdict, overall_score, price_at_verdict, rationale
                ) VALUES ($1, $2, $3, $4, $5)
                """,
                company["symbol"],
                recommendation["verdict"],
                scoring["overall_score"],
                latest_price,
                recommendation["summary"],
            )


async def get_recommendation_history(symbol: str, limit: int = 20) -> list[dict[str, Any]]:
    """Fetch past verdicts for a single stock symbol."""
    pool = get_db_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, symbol, verdict, overall_score, price_at_verdict, rationale, created_at
            FROM recommendation_history
            WHERE symbol = $1
            ORDER BY created_at DESC
            LIMIT $2
            """,
            symbol.upper(),
            limit,
        )

    history = []
    for row in rows:
        history.append(
            {
                "id": row["id"],
                "symbol": row["symbol"],
                "verdict": row["verdict"],
                "overall_score": float(row["overall_score"]),
                "price_at_verdict": optional_float(row["price_at_verdict"]),
                "rationale": row["rationale"],
                "created_at": row["created_at"].isoformat(),
            }
        )
    return history


async def get_recent_reports(limit: int = 30) -> list[dict[str, Any]]:
    """Fetch recent stock analysis reports across all companies for the Reports page."""
    pool = get_db_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT
                r.id,
                r.symbol,
                c.name AS company_name,
                c.sector,
                r.verdict,
                r.overall_score,
                r.price_at_verdict,
                r.rationale,
                r.created_at
            FROM recommendation_history r
            JOIN companies c ON c.symbol = r.symbol
            ORDER BY r.created_at DESC
            LIMIT $1
            """,
            limit,
        )

    reports = []
    for row in rows:
        reports.append(
            {
                "id": row["id"],
                "symbol": row["symbol"],
                "company_name": row["company_name"],
                "sector": row["sector"],
                "verdict": row["verdict"],
                "overall_score": float(row["overall_score"]),
                "price_at_verdict": optional_float(row["price_at_verdict"]),
                "rationale": row["rationale"],
                "created_at": row["created_at"].isoformat(),
            }
        )
    return reports


async def list_watchlist() -> list[dict[str, Any]]:
    """Return saved watchlist items joined with company info and latest snapshot."""
    pool = get_db_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT
                w.symbol,
                c.name,
                c.exchange,
                c.sector,
                w.target_price,
                w.notes,
                w.added_at,
                latest.verdict AS latest_verdict,
                latest.overall_score AS latest_score,
                latest.latest_price AS latest_price
            FROM watchlist w
            JOIN companies c ON c.symbol = w.symbol
            LEFT JOIN LATERAL (
                SELECT verdict, overall_score, latest_price
                FROM analysis_snapshots s
                WHERE s.symbol = w.symbol
                ORDER BY s.created_at DESC
                LIMIT 1
            ) latest ON TRUE
            ORDER BY w.added_at DESC
            """
        )

    items = []
    for row in rows:
        items.append(
            {
                "symbol": row["symbol"],
                "name": row["name"],
                "exchange": row["exchange"],
                "sector": row["sector"],
                "target_price": optional_float(row["target_price"]),
                "notes": row["notes"] or "",
                "added_at": row["added_at"].isoformat(),
                "latest_verdict": row["latest_verdict"],
                "latest_score": optional_float(row["latest_score"]),
                "latest_price": optional_float(row["latest_price"]),
            }
        )
    return items


async def upsert_watchlist_item(
    company: dict[str, Any],
    target_price: Optional[float] = None,
    notes: str = "",
) -> dict[str, Any]:
    await upsert_company(company)
    pool = get_db_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            INSERT INTO watchlist (symbol, target_price, notes)
            VALUES ($1, $2, $3)
            ON CONFLICT (symbol) DO UPDATE SET
                target_price = EXCLUDED.target_price,
                notes = EXCLUDED.notes
            RETURNING symbol, target_price, notes, added_at
            """,
            company["symbol"],
            target_price,
            notes,
        )
    return {
        "symbol": row["symbol"],
        "name": company["name"],
        "exchange": company["exchange"],
        "sector": company["sector"],
        "target_price": optional_float(row["target_price"]),
        "notes": row["notes"] or "",
        "added_at": row["added_at"].isoformat(),
    }


async def remove_watchlist_item(symbol: str) -> bool:
    pool = get_db_pool()
    async with pool.acquire() as conn:
        result = await conn.execute(
            "DELETE FROM watchlist WHERE symbol = $1",
            symbol.upper(),
        )
    return result.endswith("1")
