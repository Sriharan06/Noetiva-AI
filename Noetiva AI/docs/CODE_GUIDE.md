# Noetiva AI — Easy Code Walkthrough & Customization Guide

This guide explains the codebase in plain English so you can easily present it to a company and edit any rule, formula, or API call.

---

## 1. How a Stock Request Flows (End-to-End)

1. **User searches a company** in `frontend/src/components/SearchBar.tsx`.
2. **Next.js opens** `/stock/[symbol]` (`frontend/src/app/stock/[symbol]/page.tsx`).
3. **Frontend calls FastAPI** `GET /api/stocks/{symbol}/analysis` (`backend/api/stock_routes.py`).
4. **FastAPI checks Redis first** (`backend/database/connection.py`).
   - If cached, it returns the saved JSON immediately.
   - If not cached, `AlphaVantageService` (`backend/services/alpha_vantage.py`) fetches **Quote**, **Daily History**, **Financial Statements**, and **News** in parallel using `asyncio.gather`.
5. **Python analysis modules run in order**:
   - `backend/analysis/fundamental.py` — computes 15 financial ratios (P/E, P/B, ROE, ROCE, Debt/Equity, Margins, Growth, Free Cash Flow) and labels each `positive`, `neutral`, or `negative`.
   - `backend/analysis/technical.py` — computes SMA 20/50/200, EMA 12/26, RSI 14, MACD, Bollinger Bands, ATR 14, 52W range, and volume ratio.
   - `backend/analysis/scoring.py` — averages the scores (`100` for positive/bullish, `55` for neutral, `20` for negative/bearish) and combines them:
     `Overall Score = (0.60 × Fundamental) + (0.40 × Technical)`.
   - `backend/analysis/recommendation.py` — assigns `BUY`, `HOLD`, `AVOID`, or `INSUFFICIENT DATA`, builds explicit reasons *why* to hold/avoid, and lists Pros, Cons, and Risks.
6. **PostgreSQL saves the report** (`save_analysis_snapshot` in `backend/database/connection.py`) so it shows up on the **Reports** page (`/reports`).
7. **Google Gemini explains the result** via `POST /api/ai/explain` (`backend/api/ai_routes.py` -> `backend/services/gemini_service.py`), loaded asynchronously by `AIInsightPanel.tsx` so the dashboard never blocks while waiting for AI text.

---

## 2. How to Make Common Changes Quickly

| What you want to change | File to edit | Exact variable / function |
| --- | --- | --- |
| **Add a new Indian company** | `backend/services/alpha_vantage.py` | Add one dictionary to `INDIAN_STOCK_CATALOGUE` |
| **Change Buy / Hold / Avoid score cutoffs** | `backend/analysis/recommendation.py` | `BUY_MIN_SCORE`, `HOLD_MIN_SCORE`, `MIN_DATA_COVERAGE` |
| **Change 60% / 40% scoring weights** | `backend/analysis/scoring.py` | `DEFAULT_FUNDAMENTAL_WEIGHT`, `DEFAULT_TECHNICAL_WEIGHT` |
| **Change sector P/E benchmarks** | `backend/analysis/fundamental.py` | `SECTOR_PE_BENCHMARKS` |
| **Change Redis cache expiry times** | `backend/services/alpha_vantage.py` | `QUOTE_CACHE_SECONDS`, `HISTORY_CACHE_SECONDS`, `NEWS_CACHE_SECONDS` |
| **Change Gemini tone or explanation style** | `backend/services/gemini_service.py` | `build_system_prompt()` |
| **Change navigation links** | `frontend/src/components/Navbar.tsx` | Links array inside `<nav>` |
