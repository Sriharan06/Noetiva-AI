"""
Fundamental Analysis Module
---------------------------
Reads raw Alpha Vantage overview & financial statement data and computes
the core fundamental ratios used by Noetiva AI.

To customize sector P/E limits, edit SECTOR_PE_BENCHMARKS below.
"""

from typing import Any, Optional

# Default P/E ratio limits by Indian market sector.
# If a company's P/E is below or equal to this value, it is marked "positive".
SECTOR_PE_BENCHMARKS = {
    "Information Technology": 28.0,
    "Financial Services": 18.0,
    "Consumer Goods (FMCG)": 42.0,
    "Automobiles": 24.0,
    "Energy & Conglomerates": 20.0,
    "Infrastructure & Capital Goods": 30.0,
    "Pharmaceuticals": 32.0,
    "Telecommunications": 35.0,
    "Metals & Mining": 14.0,
}


def safe_float(value: Any) -> Optional[float]:
    """Convert an Alpha Vantage string or number to float, or return None if missing."""
    if value is None:
        return None
    text = str(value).strip()
    if text in ("", "None", "null", "-", "N/A", "nan", "NaN"):
        return None
    try:
        number = float(text)
        # Check for NaN (a NaN value is never equal to itself)
        if number != number:
            return None
        return number
    except ValueError:
        return None


def safe_divide(numerator: Optional[float], denominator: Optional[float]) -> Optional[float]:
    """Divide two numbers safely without crashing on None or zero."""
    if numerator is None or denominator is None or denominator == 0:
        return None
    return numerator / denominator


def percent_growth(current: Optional[float], previous: Optional[float]) -> Optional[float]:
    """Calculate Year-over-Year percentage growth."""
    if current is None or previous is None or previous == 0:
        return None
    return ((current - previous) / abs(previous)) * 100.0


def rate_higher_is_better(
    value: Optional[float], good_min: float, bad_below: float
) -> str:
    """Rate metrics where higher values are stronger (e.g., ROE, ROCE, Margins)."""
    if value is None:
        return "unavailable"
    if value >= good_min:
        return "positive"
    if value < bad_below:
        return "negative"
    return "neutral"


def rate_lower_is_better(
    value: Optional[float], good_max: float, bad_above: float
) -> str:
    """Rate metrics where lower values are safer (e.g., P/E, P/B, Debt-to-Equity)."""
    if value is None:
        return "unavailable"
    if value <= good_max:
        return "positive"
    if value > bad_above:
        return "negative"
    return "neutral"


def make_metric(
    key: str,
    name: str,
    value: Optional[float],
    unit: str,
    formula: str,
    benchmark: str,
    period: str,
    positive_rule: str,
    status: str,
    good_text: str,
    weak_text: str,
) -> dict[str, Any]:
    """Create a standard dictionary for one fundamental metric card/row."""
    if value is None:
        return {
            "key": key,
            "name": name,
            "value": None,
            "display_value": "N/A",
            "unit": unit,
            "formula": formula,
            "benchmark": benchmark,
            "period": period,
            "positive_rule": positive_rule,
            "status": "unavailable",
            "interpretation": "Metric unavailable in Alpha Vantage fundamental filings.",
            "source": "Alpha Vantage",
        }

    interpretation = good_text if status == "positive" else weak_text
    return {
        "key": key,
        "name": name,
        "value": round(value, 2),
        "display_value": f"{value:,.2f}{unit}",
        "unit": unit,
        "formula": formula,
        "benchmark": benchmark,
        "period": period,
        "positive_rule": positive_rule,
        "status": status,
        "interpretation": interpretation,
        "source": "Alpha Vantage",
    }


def analyze_fundamentals(
    company: dict[str, str],
    quote: dict[str, Any],
    fundamentals_raw: dict[str, Any],
) -> dict[str, Any]:
    """
    Main entry point for fundamental analysis.
    Step 1: Read latest numbers from Alpha Vantage JSON.
    Step 2: Calculate ratios (P/B, ROCE, ROE, Debt/Equity, Margins, Growth).
    Step 3: Score each ratio against clear benchmarks.
    """
    # --- Step 1: Extract latest annual statements ---
    overview = fundamentals_raw.get("overview") or {}
    income_reports = (fundamentals_raw.get("income_statement") or {}).get("annualReports") or []
    balance_reports = (fundamentals_raw.get("balance_sheet") or {}).get("annualReports") or []
    cashflow_reports = (fundamentals_raw.get("cash_flow") or {}).get("annualReports") or []

    latest_income = income_reports[0] if len(income_reports) > 0 else {}
    prev_income = income_reports[1] if len(income_reports) > 1 else {}
    latest_balance = balance_reports[0] if len(balance_reports) > 0 else {}
    latest_cashflow = cashflow_reports[0] if len(cashflow_reports) > 0 else {}

    period = (
        latest_income.get("fiscalDateEnding")
        or latest_balance.get("fiscalDateEnding")
        or overview.get("LatestQuarter")
        or "Latest Reported"
    )

    # Read headline numbers from overview & quote
    price = safe_float(quote.get("price"))
    market_cap = safe_float(overview.get("MarketCapitalization"))
    pe_ratio = safe_float(overview.get("PERatio")) or safe_float(overview.get("TrailingPE"))
    pb_ratio = safe_float(overview.get("PriceToBookRatio"))
    book_value = safe_float(overview.get("BookValue"))
    eps = safe_float(overview.get("EPS"))

    div_yield_raw = safe_float(overview.get("DividendYield"))
    dividend_yield = div_yield_raw * 100.0 if div_yield_raw is not None else None

    roe_raw = safe_float(overview.get("ReturnOnEquityTTM"))
    roe = roe_raw * 100.0 if roe_raw is not None else None

    # Read income statement, balance sheet, and cash flow fields
    revenue_cur = safe_float(latest_income.get("totalRevenue"))
    revenue_prev = safe_float(prev_income.get("totalRevenue"))
    net_income_cur = safe_float(latest_income.get("netIncome"))
    net_income_prev = safe_float(prev_income.get("netIncome"))
    ebit = safe_float(latest_income.get("ebit")) or safe_float(latest_income.get("operatingIncome"))
    interest_expense = safe_float(latest_income.get("interestExpense"))

    total_assets = safe_float(latest_balance.get("totalAssets"))
    current_assets = safe_float(latest_balance.get("totalCurrentAssets"))
    current_liabilities = safe_float(latest_balance.get("totalCurrentLiabilities"))
    inventory = safe_float(latest_balance.get("inventory")) or 0.0
    total_debt = safe_float(latest_balance.get("shortLongTermDebtTotal")) or safe_float(
        latest_balance.get("longTermDebt")
    )
    shareholder_equity = safe_float(latest_balance.get("totalShareholderEquity"))

    operating_cf = safe_float(latest_cashflow.get("operatingCashflow"))
    capex = safe_float(latest_cashflow.get("capitalExpenditures"))

    # --- Step 2: Calculate derived financial ratios ---
    if pb_ratio is None and price is not None and book_value is not None and book_value > 0:
        pb_ratio = price / book_value

    free_cash_flow = None
    if operating_cf is not None and capex is not None:
        free_cash_flow = operating_cf - abs(capex)
    elif operating_cf is not None:
        free_cash_flow = operating_cf

    # ROCE = (EBIT / Capital Employed) * 100
    roce = None
    if total_assets is not None and current_liabilities is not None:
        capital_employed = total_assets - current_liabilities
        if ebit is not None and capital_employed > 0:
            roce = (ebit / capital_employed) * 100.0

    # Fallback ROE from annual statements if overview field is missing
    if roe is None and net_income_cur is not None and shareholder_equity and shareholder_equity > 0:
        roe = (net_income_cur / shareholder_equity) * 100.0

    debt_to_equity = safe_divide(total_debt, shareholder_equity)
    current_ratio = safe_divide(current_assets, current_liabilities)

    quick_ratio = None
    if current_assets is not None and current_liabilities is not None and current_liabilities != 0:
        quick_ratio = (current_assets - inventory) / current_liabilities

    revenue_growth = percent_growth(revenue_cur, revenue_prev)
    net_profit_growth = percent_growth(net_income_cur, net_income_prev)

    # Operating Margin (%)
    operating_margin = None
    if ebit is not None and revenue_cur:
        operating_margin = (ebit / revenue_cur) * 100.0
    else:
        overview_op_margin = safe_float(overview.get("OperatingMarginTTM"))
        if overview_op_margin is not None:
            operating_margin = overview_op_margin * 100.0

    # Net Profit Margin (%)
    net_profit_margin = None
    if net_income_cur is not None and revenue_cur:
        net_profit_margin = (net_income_cur / revenue_cur) * 100.0
    else:
        overview_net_margin = safe_float(overview.get("ProfitMargin"))
        if overview_net_margin is not None:
            net_profit_margin = overview_net_margin * 100.0

    # Interest Coverage = EBIT / |Interest Expense|
    interest_coverage = None
    if ebit is not None and interest_expense is not None and interest_expense != 0:
        interest_coverage = ebit / abs(interest_expense)

    # --- Step 3: Evaluate each metric against clear rules ---
    sector_pe = SECTOR_PE_BENCHMARKS.get(company["sector"], 24.0)
    is_bank_or_finance = company["sector"] == "Financial Services"

    pe_status = "unavailable"
    if pe_ratio is not None:
        if 0 < pe_ratio <= sector_pe:
            pe_status = "positive"
        elif pe_ratio > sector_pe * 1.35 or pe_ratio <= 0:
            pe_status = "negative"
        else:
            pe_status = "neutral"

    debt_status = "neutral" if is_bank_or_finance else rate_lower_is_better(debt_to_equity, 0.75, 1.5)
    eps_status = "unavailable" if eps is None else ("positive" if eps > 0 else "negative")
    div_status = "unavailable" if dividend_yield is None else ("positive" if dividend_yield >= 1.5 else "neutral")
    fcf_in_crores = free_cash_flow / 1e7 if free_cash_flow is not None else None
    fcf_status = "unavailable" if free_cash_flow is None else ("positive" if free_cash_flow > 0 else "negative")

    metrics = [
        make_metric(
            key="pe_ratio",
            name="Price-to-Earnings Ratio (P/E)",
            value=pe_ratio,
            unit="x",
            formula="Share Price / EPS",
            benchmark=f"<= {sector_pe:.1f}x ({company['sector']})",
            period=period,
            positive_rule=f"Below sector benchmark ({sector_pe:.1f}x)",
            status=pe_status,
            good_text="Reasonably valued relative to sector peers.",
            weak_text="Trades at a valuation premium compared with sector peers.",
        ),
        make_metric(
            key="pb_ratio",
            name="Price-to-Book Ratio (P/B)",
            value=pb_ratio,
            unit="x",
            formula="Share Price / Book Value per Share",
            benchmark="<= 4.0x",
            period=period,
            positive_rule="Moderate price relative to book equity",
            status=rate_lower_is_better(pb_ratio, 4.0, 8.0),
            good_text="Valuation backed by tangible net worth.",
            weak_text="Rich price-to-book multiple requires sustained high ROE.",
        ),
        make_metric(
            key="roe",
            name="Return on Equity (ROE)",
            value=roe,
            unit="%",
            formula="(Net Profit / Shareholders' Equity) x 100",
            benchmark=">= 15%",
            period=period,
            positive_rule=">= 15% indicates strong shareholder capital efficiency",
            status=rate_higher_is_better(roe, 15.0, 10.0),
            good_text="Strong return generated on shareholders' equity.",
            weak_text="Moderate or subdued return on shareholders' equity.",
        ),
        make_metric(
            key="roce",
            name="Return on Capital Employed (ROCE)",
            value=roce,
            unit="%",
            formula="(EBIT / Capital Employed) x 100",
            benchmark=">= 15%",
            period=period,
            positive_rule=">= 15% reflects disciplined capital allocation",
            status=rate_higher_is_better(roce, 15.0, 10.0),
            good_text="Efficient capital deployment across debt and equity.",
            weak_text="Capital efficiency trails top-tier benchmarks.",
        ),
        make_metric(
            key="debt_to_equity",
            name="Debt-to-Equity Ratio",
            value=debt_to_equity,
            unit="x",
            formula="Total Debt / Shareholders' Equity",
            benchmark="N/A (Banking)" if is_bank_or_finance else "<= 0.75x",
            period=period,
            positive_rule="Lower leverage reduces solvency risk",
            status=debt_status,
            good_text="Conservative balance-sheet leverage.",
            weak_text="Elevated debt load relative to equity base.",
        ),
        make_metric(
            key="current_ratio",
            name="Current Ratio",
            value=current_ratio,
            unit="x",
            formula="Current Assets / Current Liabilities",
            benchmark=">= 1.5x",
            period=period,
            positive_rule=">= 1.5x indicates healthy short-term liquidity",
            status=rate_higher_is_better(current_ratio, 1.5, 1.0),
            good_text="Adequate working capital buffer for short-term obligations.",
            weak_text="Tight short-term liquidity coverage.",
        ),
        make_metric(
            key="quick_ratio",
            name="Quick Ratio",
            value=quick_ratio,
            unit="x",
            formula="(Current Assets - Inventory) / Current Liabilities",
            benchmark=">= 1.0x",
            period=period,
            positive_rule=">= 1.0x without relying on inventory liquidation",
            status=rate_higher_is_better(quick_ratio, 1.0, 0.8),
            good_text="Solid acid-test liquidity position.",
            weak_text="Liquid assets are lean compared to immediate liabilities.",
        ),
        make_metric(
            key="eps",
            name="Earnings Per Share (EPS)",
            value=eps,
            unit="",
            formula="Net Profit / Diluted Shares",
            benchmark="> 0",
            period=period,
            positive_rule="Positive and expanding per-share earnings",
            status=eps_status,
            good_text="Profitable per-share earnings base.",
            weak_text="Negative or zero per-share earnings.",
        ),
        make_metric(
            key="revenue_growth",
            name="Revenue Growth (YoY)",
            value=revenue_growth,
            unit="%",
            formula="((Current Revenue - Prior Revenue) / Prior Revenue) x 100",
            benchmark=">= 8%",
            period=period,
            positive_rule=">= 8% top-line expansion",
            status=rate_higher_is_better(revenue_growth, 8.0, 0.0),
            good_text="Healthy top-line revenue growth.",
            weak_text="Muted or contracting revenue growth.",
        ),
        make_metric(
            key="net_profit_growth",
            name="Net Profit Growth (YoY)",
            value=net_profit_growth,
            unit="%",
            formula="((Current Net Profit - Prior Net Profit) / |Prior Net Profit|) x 100",
            benchmark=">= 10%",
            period=period,
            positive_rule=">= 10% bottom-line earnings momentum",
            status=rate_higher_is_better(net_profit_growth, 10.0, 0.0),
            good_text="Expanding net earnings year-over-year.",
            weak_text="Earnings growth has slowed or declined.",
        ),
        make_metric(
            key="operating_margin",
            name="Operating Profit Margin",
            value=operating_margin,
            unit="%",
            formula="(EBIT / Total Revenue) x 100",
            benchmark=">= 15%",
            period=period,
            positive_rule=">= 15% demonstrates pricing power and cost control",
            status=rate_higher_is_better(operating_margin, 15.0, 8.0),
            good_text="Strong core operating profitability.",
            weak_text="Moderate core operating margin profile.",
        ),
        make_metric(
            key="net_profit_margin",
            name="Net Profit Margin",
            value=net_profit_margin,
            unit="%",
            formula="(Net Income / Total Revenue) x 100",
            benchmark=">= 10%",
            period=period,
            positive_rule=">= 10% net conversion efficiency",
            status=rate_higher_is_better(net_profit_margin, 10.0, 5.0),
            good_text="Healthy bottom-line margin retention.",
            weak_text="Slim net margin after interest and tax expenses.",
        ),
        make_metric(
            key="dividend_yield",
            name="Dividend Yield",
            value=dividend_yield,
            unit="%",
            formula="(Annual Dividend per Share / Share Price) x 100",
            benchmark=">= 1.0%",
            period=period,
            positive_rule="Consistent cash return to shareholders",
            status=div_status,
            good_text="Provides steady income return alongside equity appreciation.",
            weak_text="Capital allocation leans toward reinvestment over yield.",
        ),
        make_metric(
            key="interest_coverage",
            name="Interest Coverage Ratio",
            value=interest_coverage,
            unit="x",
            formula="EBIT / Interest Expense",
            benchmark=">= 4.0x",
            period=period,
            positive_rule=">= 4.0x comfortably services debt interest",
            status=rate_higher_is_better(interest_coverage, 4.0, 2.0),
            good_text="Comfortable operating buffer to service interest costs.",
            weak_text="Interest burden absorbs a meaningful share of EBIT.",
        ),
        make_metric(
            key="free_cash_flow",
            name="Free Cash Flow",
            value=fcf_in_crores,
            unit=" Cr",
            formula="Operating Cash Flow - Capital Expenditures",
            benchmark="> 0 Cr",
            period=period,
            positive_rule="Positive FCF confirms cash-backed earnings",
            status=fcf_status,
            good_text="Generates positive surplus cash after capital expenditure.",
            weak_text="Negative free cash flow due to capex or working capital.",
        ),
    ]

    available_count = 0
    for item in metrics:
        if item["value"] is not None:
            available_count += 1

    return {
        "metrics": metrics,
        "available_count": available_count,
        "total_count": len(metrics),
        "overview_cards": {
            "market_cap": market_cap,
            "current_price": price,
            "week_52_high": safe_float(overview.get("52WeekHigh")),
            "week_52_low": safe_float(overview.get("52WeekLow")),
            "pe_ratio": pe_ratio,
            "book_value": book_value,
            "dividend_yield": round(dividend_yield, 2) if dividend_yield is not None else None,
            "roce": round(roce, 2) if roce is not None else None,
            "roe": round(roe, 2) if roe is not None else None,
            "eps": eps,
        },
        "annual_statements": income_reports[:5],
    }
