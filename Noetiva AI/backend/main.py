from __future__ import annotations

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.ai_routes import router as ai_router
from api.stock_routes import router as stock_router
from database.connection import (
    close_connections,
    get_db_pool,
    get_redis_client,
    init_connections,
)

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_connections()
    try:
        yield
    finally:
        await close_connections()


app = FastAPI(
    title="Noetiva AI API",
    description="Indian Stock Market (NSE & BSE) Analysis Platform powered by FastAPI, Alpha Vantage, Google Gemini, PostgreSQL, and Redis.",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stock_router)
app.include_router(ai_router)


@app.get("/api/health")
async def health_check():
    pool = get_db_pool()
    redis_client = get_redis_client()
    async with pool.acquire() as conn:
        await conn.fetchval("SELECT 1")
    await redis_client.ping()
    return {
        "status": "ok",
        "backend": "Python FastAPI",
        "database": "PostgreSQL",
        "cache": "Redis",
        "market_data": "Alpha Vantage",
        "ai": "Google Gemini",
    }
