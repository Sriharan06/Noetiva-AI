"""
Alpha Vantage Market Data Service
---------------------------------
Fetches Indian stock data (NSE / BSE) from Alpha Vantage and caches
responses in Redis to stay fast and avoid hitting API rate limits.

To add a new Indian company, simply append one dictionary to INDIAN_STOCK_CATALOGUE.
"""

import asyncio
import json
import os
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from database.connection import get_redis_client

ALPHA_VANTAGE_URL = "https://www.alphavantage.co/query"

# Cache durations (in seconds) - easy to adjust
QUOTE_CACHE_SECONDS = 60          # 1 minute
NEWS_CACHE_SECONDS = 900          # 15 minutes
HISTORY_CACHE_SECONDS = 1800      # 30 minutes
SEARCH_CACHE_SECONDS = 3600       # 1 hour
STATEMENT_CACHE_SECONDS = 86400   # 24 hours

# Verified NSE/BSE Indian companies supported out of the box.
# Add more companies by copying one block below.
INDIAN_STOCK_CATALOGUE: list[dict[str, str]] = [
    {
        "symbol": "WIPRO",
        "name": "Wipro Limited",
        "exchange": "NSE",
        "bse_code": "507685",
        "sector": "Information Technology",
        "industry": "IT Consulting & Software Services",
        "alpha_vantage_symbol": "WIPRO.BSE",
        "website": "https://www.wipro.com",
    },
    {
        "symbol": "TCS",
        "name": "Tata Consultancy Services Limited",
        "exchange": "NSE",
        "bse_code": "532540",
        "sector": "Information Technology",
        "industry": "IT Consulting & Software Services",
        "alpha_vantage_symbol": "TCS.BSE",
        "website": "https://www.tcs.com",
    },
    {
        "symbol": "INFY",
        "name": "Infosys Limited",
        "exchange": "NSE",
        "bse_code": "500209",
        "sector": "Information Technology",
        "industry": "IT Consulting & Software Services",
        "alpha_vantage_symbol": "INFY.BSE",
        "website": "https://www.infosys.com",
    },
    {
        "symbol": "HCLTECH",
        "name": "HCL Technologies Limited",
        "exchange": "NSE",
        "bse_code": "532281",
        "sector": "Information Technology",
        "industry": "IT Consulting & Software Services",
        "alpha_vantage_symbol": "HCLTECH.BSE",
        "website": "https://www.hcltech.com",
    },
    {
        "symbol": "TECHM",
        "name": "Tech Mahindra Limited",
        "exchange": "NSE",
        "bse_code": "532755",
        "sector": "Information Technology",
        "industry": "IT Consulting & Software Services",
        "alpha_vantage_symbol": "TECHM.BSE",
        "website": "https://www.techmahindra.com",
    },
    {
        "symbol": "RELIANCE",
        "name": "Reliance Industries Limited",
        "exchange": "NSE",
        "bse_code": "500325",
        "sector": "Energy & Conglomerates",
        "industry": "Refining, Petrochemicals & Digital Services",
        "alpha_vantage_symbol": "RELIANCE.BSE",
        "website": "https://www.ril.com",
    },
    {
        "symbol": "ONGC",
        "name": "Oil and Natural Gas Corporation Limited",
        "exchange": "NSE",
        "bse_code": "500312",
        "sector": "Energy & Conglomerates",
        "industry": "Oil & Gas Exploration",
        "alpha_vantage_symbol": "ONGC.BSE",
        "website": "https://www.ongcindia.com",
    },
    {
        "symbol": "HDFCBANK",
        "name": "HDFC Bank Limited",
        "exchange": "NSE",
        "bse_code": "500180",
        "sector": "Financial Services",
        "industry": "Private Sector Bank",
        "alpha_vantage_symbol": "HDFCBANK.BSE",
        "website": "https://www.hdfcbank.com",
    },
    {
        "symbol": "ICICIBANK",
        "name": "ICICI Bank Limited",
        "exchange": "NSE",
        "bse_code": "532174",
        "sector": "Financial Services",
        "industry": "Private Sector Bank",
        "alpha_vantage_symbol": "ICICIBANK.BSE",
        "website": "https://www.icicibank.com",
    },
    {
        "symbol": "SBIN",
        "name": "State Bank of India",
        "exchange": "NSE",
        "bse_code": "500112",
        "sector": "Financial Services",
        "industry": "Public Sector Bank",
        "alpha_vantage_symbol": "SBIN.BSE",
        "website": "https://www.sbi.co.in",
    },
    {
        "symbol": "KOTAKBANK",
        "name": "Kotak Mahindra Bank Limited",
        "exchange": "NSE",
        "bse_code": "500247",
        "sector": "Financial Services",
        "industry": "Private Sector Bank",
        "alpha_vantage_symbol": "KOTAKBANK.BSE",
        "website": "https://www.kotak.com",
    },
    {
        "symbol": "TATAMOTORS",
        "name": "Tata Motors Limited",
        "exchange": "NSE",
        "bse_code": "500570",
        "sector": "Automobiles",
        "industry": "Passenger & Commercial Vehicles",
        "alpha_vantage_symbol": "TATAMOTORS.BSE",
        "website": "https://www.tatamotors.com",
    },
    {
        "symbol": "MARUTI",
        "name": "Maruti Suzuki India Limited",
        "exchange": "NSE",
        "bse_code": "532500",
        "sector": "Automobiles",
        "industry": "Passenger Vehicles",
        "alpha_vantage_symbol": "MARUTI.BSE",
        "website": "https://www.marutisuzuki.com",
    },
    {
        "symbol": "M&M",
        "name": "Mahindra & Mahindra Limited",
        "exchange": "NSE",
        "bse_code": "500520",
        "sector": "Automobiles",
        "industry": "SUVs & Farm Equipment",
        "alpha_vantage_symbol": "M&M.BSE",
        "website": "https://www.mahindra.com",
    },
    {
        "symbol": "ITC",
        "name": "ITC Limited",
        "exchange": "NSE",
        "bse_code": "500875",
        "sector": "Consumer Goods (FMCG)",
        "industry": "FMCG & Agribusiness",
        "alpha_vantage_symbol": "ITC.BSE",
        "website": "https://www.itcportal.com",
    },
    {
        "symbol": "HINDUNILVR",
        "name": "Hindustan Unilever Limited",
        "exchange": "NSE",
        "bse_code": "500696",
        "sector": "Consumer Goods (FMCG)",
        "industry": "Personal & Home Care",
        "alpha_vantage_symbol": "HINDUNILVR.BSE",
        "website": "https://www.hul.co.in",
    },
    {
        "symbol": "LT",
        "name": "Larsen & Toubro Limited",
        "exchange": "NSE",
        "bse_code": "500510",
        "sector": "Infrastructure & Capital Goods",
        "industry": "Engineering & Construction",
        "alpha_vantage_symbol": "LT.BSE",
        "website": "https://www.larsentoubro.com",
    },
    {
        "symbol": "BHARTIARTL",
        "name": "Bharti Airtel Limited",
        "exchange": "NSE",
        "bse_code": "532454",
        "sector": "Telecommunications",
        "industry": "Telecom Services",
        "alpha_vantage_symbol": "BHARTIARTL.BSE",
        "website": "https://www.airtel.in",
    },
    {
        "symbol": "SUNPHARMA",
        "name": "Sun Pharmaceutical Industries Limited",
        "exchange": "NSE",
        "bse_code": "524715",
        "sector": "Pharmaceuticals",
        "industry": "Specialty & Generic Pharmaceuticals",
        "alpha_vantage_symbol": "SUNPHARMA.BSE",
        "website": "https://sunpharma.com",
    },
    {
        "symbol": "TATASTEEL",
        "name": "Tata Steel Limited",
        "exchange": "NSE",
        "bse_code": "500470",
        "sector": "Metals & Mining",
        "industry": "Integrated Steel",
        "alpha_vantage_symbol": "TATASTEEL.BSE",
        "website": "https://www.tatasteel.com",
    },
]


class AlphaVantageError(Exception):
    """Simple error raised when an Alpha Vantage request or stock lookup fails."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def clean_symbol(raw_symbol: str) -> str:
    """Remove exchange suffixes like .NS or .BSE so 'TCS.BSE' becomes 'TCS'."""
    text = raw_symbol.strip().upper()
    for suffix in (".NS", ".NSE", ".BO", ".BSE"):
        if text.endswith(suffix):
            return text[: -len(suffix)]
    return text


def validate_indian_listing(query_or_symbol: str) -> dict[str, str]:
    """Find a verified NSE/BSE company by symbol, BSE code, or exact company name."""
    symbol = clean_symbol(query_or_symbol)
    upper_input = query_or_symbol.strip().upper()

    for company in INDIAN_STOCK_CATALOGUE:
        if (
            company["symbol"] == symbol
            or company["bse_code"] == symbol
            or company["name"].upper() == upper_input
        ):
            return company

    raise AlphaVantageError(
        f"'{query_or_symbol}' was not found in the verified NSE/BSE company list.",
        status_code=404,
    )


def search_indian_companies(query: str) -> list[dict[str, str]]:
    """Search the local NSE/BSE catalogue and rank exact/prefix matches first."""
    q = query.strip().lower()
    if not q:
        return []

    exact_matches = []
    starts_with_matches = []
    contains_matches = []

    for company in INDIAN_STOCK_CATALOGUE:
        sym = company["symbol"].lower()
        name = company["name"].lower()
        bse = company["bse_code"].lower()
        industry = company["industry"].lower()

        if sym == q or bse == q:
            exact_matches.append(company)
        elif sym.startswith(q) or name.startswith(q):
            starts_with_matches.append(company)
        elif q in sym or q in name or q in industry:
            contains_matches.append(company)

    return exact_matches + starts_with_matches + contains_matches


def get_sector_peers(symbol: str) -> list[dict[str, str]]:
    """Return other Indian companies in the same sector."""
    company = validate_indian_listing(symbol)
    peers = []
    for item in INDIAN_STOCK_CATALOGUE:
        if item["sector"] == company["sector"] and item["symbol"] != company["symbol"]:
            peers.append(item)
    return peers


def to_float(value: Any) -> Optional[float]:
    """Safely convert a string (including percentages like '1.25%') to float."""
    if value is None:
        return None
    text = str(value).strip().rstrip("%")
    if text in ("", "None", "null", "-", "N/A", "nan", "NaN"):
        return None
    try:
        num = float(text)
        return num if num == num else None
    except ValueError:
        return None


class AlphaVantageService:
    """Wrapper around Alpha Vantage REST API with Redis caching."""

    def __init__(self) -> None:
        self.api_key = os.getenv("ALPHA_VANTAGE_API_KEY", "").strip()

    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key != "your_alpha_vantage_api_key")

    async def call_api(
        self,
        params: dict[str, str],
        cache_key: str,
        ttl_seconds: int,
        force_refresh: bool = False,
    ) -> dict[str, Any]:
        """Check Redis first; if not cached, call Alpha Vantage and save to Redis."""
        redis_client = get_redis_client()

        if not force_refresh:
            cached_json = await redis_client.get(cache_key)
            if cached_json:
                return json.loads(cached_json)

        if not self.is_configured():
            raise AlphaVantageError(
                "ALPHA_VANTAGE_API_KEY is missing in backend/.env.",
                status_code=503,
            )

        query_params = dict(params)
        query_params["apikey"] = self.api_key

        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.get(ALPHA_VANTAGE_URL, params=query_params)

        if response.status_code != 200:
            raise AlphaVantageError(
                f"Alpha Vantage returned HTTP {response.status_code}.",
                status_code=502,
            )

        data = response.json()
        if "Error Message" in data:
            raise AlphaVantageError(data["Error Message"], status_code=404)
        if "Note" in data or "Information" in data:
            notice = data.get("Note") or data.get("Information")
            raise AlphaVantageError(f"Alpha Vantage rate limit: {notice}", status_code=429)

        await redis_client.setex(cache_key, ttl_seconds, json.dumps(data))
        return data

    async def search_stocks(self, query: str) -> list[dict[str, str]]:
        """Search local Indian stocks first; if none match, query Alpha Vantage SYMBOL_SEARCH."""
        q = query.strip()
        if not q:
            return []

        local_results = search_indian_companies(q)
        if local_results or not self.is_configured():
            return local_results

        try:
            data = await self.call_api(
                params={"function": "SYMBOL_SEARCH", "keywords": q},
                cache_key=f"av:search:{q.lower()}",
                ttl_seconds=SEARCH_CACHE_SECONDS,
            )
        except AlphaVantageError:
            return local_results

        results = []
        seen_symbols = set()

        for match in data.get("bestMatches") or []:
            av_sym = str(match.get("1. symbol", "")).upper()
            region = str(match.get("4. region", ""))
            currency = str(match.get("8. currency", ""))

            # Only keep Indian stocks (BSE / NSE / INR)
            is_indian = (
                av_sym.endswith(".BSE")
                or av_sym.endswith(".NS")
                or "India" in region
                or currency == "INR"
            )
            if not is_indian:
                continue

            base_symbol = clean_symbol(av_sym)
            if base_symbol in seen_symbols:
                continue
            seen_symbols.add(base_symbol)

            results.append(
                {
                    "symbol": base_symbol,
                    "name": str(match.get("2. name", base_symbol)),
                    "exchange": "BSE" if av_sym.endswith(".BSE") else "NSE",
                    "bse_code": "",
                    "sector": "Indian Equity",
                    "industry": str(match.get("3. type", "Equity")),
                    "alpha_vantage_symbol": av_sym,
                    "website": "",
                }
            )

        return results

    async def get_quote(self, symbol: str, force_refresh: bool = False) -> dict[str, Any]:
        """Get latest price, day high/low, and volume from Alpha Vantage GLOBAL_QUOTE."""
        company = validate_indian_listing(symbol)
        av_symbol = company["alpha_vantage_symbol"]

        raw = await self.call_api(
            params={"function": "GLOBAL_QUOTE", "symbol": av_symbol},
            cache_key=f"av:quote:{av_symbol}",
            ttl_seconds=QUOTE_CACHE_SECONDS,
            force_refresh=force_refresh,
        )
        quote = raw.get("Global Quote") or {}
        if not quote:
            raise AlphaVantageError(
                f"No quote data returned by Alpha Vantage for {av_symbol}.",
                status_code=502,
            )

        return {
            "symbol": company["symbol"],
            "alpha_vantage_symbol": av_symbol,
            "price": to_float(quote.get("05. price")),
            "open": to_float(quote.get("02. open")),
            "high": to_float(quote.get("03. high")),
            "low": to_float(quote.get("04. low")),
            "previous_close": to_float(quote.get("08. previous close")),
            "change": to_float(quote.get("09. change")),
            "change_percent": to_float(quote.get("10. change percent")),
            "volume": to_float(quote.get("06. volume")),
            "latest_trading_day": quote.get("07. latest trading day"),
            "currency": "INR",
            "data_source": "Alpha Vantage GLOBAL_QUOTE",
            "freshness_status": "Live / Latest Market Quote",
            "fetched_at": datetime.now(timezone.utc).isoformat(),
        }

    async def get_daily_history(
        self, symbol: str, outputsize: str = "full"
    ) -> list[dict[str, Any]]:
        """Get historical daily OHLCV bars sorted oldest -> newest."""
        company = validate_indian_listing(symbol)
        av_symbol = company["alpha_vantage_symbol"]

        raw = await self.call_api(
            params={
                "function": "TIME_SERIES_DAILY",
                "symbol": av_symbol,
                "outputsize": outputsize,
            },
            cache_key=f"av:daily:{av_symbol}:{outputsize}",
            ttl_seconds=HISTORY_CACHE_SECONDS,
        )
        series = raw.get("Time Series (Daily)") or {}
        if not series:
            raise AlphaVantageError(
                f"No historical OHLCV data returned for {av_symbol}.",
                status_code=502,
            )

        bars = []
        for date_str, row in series.items():
            open_p = to_float(row.get("1. open"))
            high_p = to_float(row.get("2. high"))
            low_p = to_float(row.get("3. low"))
            close_p = to_float(row.get("4. close"))
            volume = to_float(row.get("5. volume")) or 0.0

            if None in (open_p, high_p, low_p, close_p):
                continue

            bars.append(
                {
                    "date": date_str,
                    "open": open_p,
                    "high": high_p,
                    "low": low_p,
                    "close": close_p,
                    "volume": volume,
                }
            )

        bars.sort(key=lambda bar: bar["date"])
        return bars

    async def get_fundamentals_raw(self, symbol: str) -> dict[str, Any]:
        """Fetch OVERVIEW, INCOME_STATEMENT, BALANCE_SHEET, and CASH_FLOW in parallel."""
        company = validate_indian_listing(symbol)
        av_symbol = company["alpha_vantage_symbol"]

        overview, income, balance, cash_flow = await asyncio.gather(
            self._optional_call("OVERVIEW", av_symbol, f"av:overview:{av_symbol}"),
            self._optional_call("INCOME_STATEMENT", av_symbol, f"av:income:{av_symbol}"),
            self._optional_call("BALANCE_SHEET", av_symbol, f"av:balance:{av_symbol}"),
            self._optional_call("CASH_FLOW", av_symbol, f"av:cashflow:{av_symbol}"),
        )

        return {
            "overview": overview,
            "income_statement": income,
            "balance_sheet": balance,
            "cash_flow": cash_flow,
        }

    async def get_news(self, symbol: str, limit: int = 6) -> list[dict[str, Any]]:
        """Get recent company news articles and sentiment via NEWS_SENTIMENT."""
        company = validate_indian_listing(symbol)
        av_symbol = company["alpha_vantage_symbol"]

        try:
            raw = await self.call_api(
                params={
                    "function": "NEWS_SENTIMENT",
                    "tickers": av_symbol,
                    "sort": "LATEST",
                    "limit": str(limit),
                },
                cache_key=f"av:news:{company['symbol']}",
                ttl_seconds=NEWS_CACHE_SECONDS,
            )
        except AlphaVantageError:
            return []

        articles = []
        for item in (raw.get("feed") or [])[:limit]:
            title = str(item.get("title", "")).strip()
            url = str(item.get("url", "")).strip()
            if not title or not url:
                continue

            articles.append(
                {
                    "title": title,
                    "publisher": str(item.get("source", "Alpha Vantage News")),
                    "url": url,
                    "published_at": str(item.get("time_published", "")),
                    "summary": str(item.get("summary", ""))[:260],
                    "sentiment": str(item.get("overall_sentiment_label", "Neutral")),
                }
            )

        return articles

    async def _optional_call(
        self, function_name: str, av_symbol: str, cache_key: str
    ) -> dict[str, Any]:
        """Helper that returns {} if a statement endpoint has no data, but still raises rate-limit errors."""
        try:
            return await self.call_api(
                params={"function": function_name, "symbol": av_symbol},
                cache_key=cache_key,
                ttl_seconds=STATEMENT_CACHE_SECONDS,
            )
        except AlphaVantageError as exc:
            if exc.status_code in (429, 503):
                raise
            return {}
