"""
Technical Analysis Module
-------------------------
Calculates standard price & volume indicators from daily OHLCV bars:
  - SMA 20, SMA 50, SMA 200 (Simple Moving Averages)
  - EMA 12 & EMA 26 (Exponential Moving Averages)
  - RSI 14 (Relative Strength Index)
  - MACD (12, 26, 9)
  - Bollinger Bands (20-day, 2 standard deviations)
  - ATR 14 (Average True Range)
  - 52-Week Price Range Position & Volume Ratio
"""

import math
from typing import Any, Optional


def calculate_sma(prices: list[float], days: int) -> Optional[float]:
    """Simple Moving Average of the last N closing prices."""
    if len(prices) < days:
        return None
    recent_prices = prices[-days:]
    return sum(recent_prices) / days


def calculate_ema_list(prices: list[float], days: int) -> list[float]:
    """Exponential Moving Average series starting from the first N-day average."""
    if len(prices) < days:
        return []

    multiplier = 2.0 / (days + 1)
    first_ema = sum(prices[:days]) / days
    ema_values = [first_ema]

    for price in prices[days:]:
        prev_ema = ema_values[-1]
        new_ema = (price * multiplier) + (prev_ema * (1.0 - multiplier))
        ema_values.append(new_ema)

    return ema_values


def calculate_rsi(prices: list[float], period: int = 14) -> Optional[float]:
    """Relative Strength Index (0 to 100). Above 70 = overbought, below 30 = oversold."""
    if len(prices) <= period:
        return None

    # Step 1: Daily price changes
    changes = []
    for i in range(1, len(prices)):
        changes.append(prices[i] - prices[i - 1])

    # Step 2: Initial average gain and loss over the first 14 days
    first_gains = [max(c, 0.0) for c in changes[:period]]
    first_losses = [abs(min(c, 0.0)) for c in changes[:period]]
    avg_gain = sum(first_gains) / period
    avg_loss = sum(first_losses) / period

    # Step 3: Wilder's smoothing for remaining days
    for change in changes[period:]:
        gain = max(change, 0.0)
        loss = abs(min(change, 0.0))
        avg_gain = (avg_gain * (period - 1) + gain) / period
        avg_loss = (avg_loss * (period - 1) + loss) / period

    if avg_loss == 0:
        return 100.0

    rs = avg_gain / avg_loss
    return 100.0 - (100.0 / (1.0 + rs))


def calculate_atr(bars: list[dict[str, Any]], period: int = 14) -> Optional[float]:
    """Average True Range measures average daily price movement (volatility)."""
    if len(bars) <= period:
        return None

    true_ranges = []
    for i in range(1, len(bars)):
        high = bars[i]["high"]
        low = bars[i]["low"]
        prev_close = bars[i - 1]["close"]

        tr = max(
            high - low,
            abs(high - prev_close),
            abs(low - prev_close),
        )
        true_ranges.append(tr)

    if len(true_ranges) < period:
        return None
    return sum(true_ranges[-period:]) / period


def make_indicator(
    name: str,
    value: Optional[float],
    unit: str,
    signal: str,
    interpretation: str,
    required_bars: int,
    available_bars: int,
) -> dict[str, Any]:
    """Build a uniform dictionary for one technical indicator row."""
    if value is None:
        return {
            "name": name,
            "value": None,
            "display_value": "Insufficient History",
            "signal": "unavailable",
            "interpretation": (
                f"Requires at least {required_bars} trading sessions "
                f"({available_bars} available)."
            ),
        }

    return {
        "name": name,
        "value": round(value, 2),
        "display_value": f"{value:,.2f}{unit}",
        "signal": signal,
        "interpretation": interpretation,
    }


def get_moving_average_signal(
    latest_close: float, ma_value: Optional[float], good_msg: str, weak_msg: str
) -> tuple[str, str]:
    """Price above moving average = bullish, below = bearish."""
    if ma_value is not None and latest_close > ma_value:
        return "bullish", good_msg
    return "bearish", weak_msg


def get_rsi_signal(rsi: Optional[float]) -> tuple[str, str]:
    """Interpret 14-day RSI into a simple signal and explanation."""
    if rsi is None:
        return "unavailable", "Insufficient data."
    if rsi >= 70:
        return "bearish", "Overbought zone (>= 70)."
    if rsi <= 30:
        return "neutral", "Oversold zone (<= 30)."
    if rsi >= 45:
        return "bullish", "Constructive neutral-to-bullish momentum."
    return "neutral", "Muted momentum below midpoint (45)."


def analyze_technicals(bars: list[dict[str, Any]]) -> dict[str, Any]:
    """Run all technical indicators on historical daily OHLCV bars."""
    total_bars = len(bars)
    if total_bars == 0:
        return {
            "available_bars": 0,
            "indicators": [],
            "chart_overlays": {},
        }

    closes = [bar["close"] for bar in bars]
    volumes = [bar["volume"] for bar in bars]
    latest_close = closes[-1]

    # 1. Moving averages
    sma_20 = calculate_sma(closes, 20)
    sma_50 = calculate_sma(closes, 50)
    sma_200 = calculate_sma(closes, 200)

    ema_12_list = calculate_ema_list(closes, 12)
    ema_26_list = calculate_ema_list(closes, 26)
    ema_12 = ema_12_list[-1] if ema_12_list else None
    ema_26 = ema_26_list[-1] if ema_26_list else None

    # 2. Momentum & volatility
    rsi_14 = calculate_rsi(closes, 14)
    atr_14 = calculate_atr(bars, 14)
    avg_volume_20 = calculate_sma(volumes, 20)

    # 3. MACD (EMA 12 - EMA 26, and 9-day signal EMA)
    macd_val = None
    macd_signal = None
    macd_hist = None
    if len(ema_26_list) >= 9:
        offset = len(ema_12_list) - len(ema_26_list)
        macd_series = []
        for idx in range(len(ema_26_list)):
            macd_series.append(ema_12_list[offset + idx] - ema_26_list[idx])

        signal_series = calculate_ema_list(macd_series, 9)
        if signal_series:
            macd_val = macd_series[-1]
            macd_signal = signal_series[-1]
            macd_hist = macd_val - macd_signal

    # 4. Bollinger Bands (20-day SMA +/- 2 standard deviations)
    bb_upper = None
    bb_lower = None
    if len(closes) >= 20 and sma_20 is not None:
        last_20 = closes[-20:]
        variance = sum((price - sma_20) ** 2 for price in last_20) / 20.0
        std_dev = math.sqrt(variance)
        bb_upper = sma_20 + (2.0 * std_dev)
        bb_lower = sma_20 - (2.0 * std_dev)

    # 5. 52-week high/low range position (0% = at low, 100% = at high)
    last_year_bars = bars[-252:] if total_bars >= 252 else bars
    high_52w = max(bar["high"] for bar in last_year_bars)
    low_52w = min(bar["low"] for bar in last_year_bars)
    if high_52w > low_52w:
        range_position = ((latest_close - low_52w) / (high_52w - low_52w)) * 100.0
    else:
        range_position = 50.0

    # --- Build readable indicator list ---
    sma20_sig, sma20_msg = get_moving_average_signal(
        latest_close, sma_20, "Price above 20-day moving average.", "Price below 20-day short-term trend."
    )
    sma50_sig, sma50_msg = get_moving_average_signal(
        latest_close, sma_50, "Medium-term trend remains positive.", "Trading below 50-day average."
    )
    sma200_sig, sma200_msg = get_moving_average_signal(
        latest_close, sma_200, "Above 200-day long-term bull threshold.", "Below 200-day long-term moving average."
    )

    if ema_12 is not None and ema_26 is not None and ema_12 > ema_26:
        ema_sig, ema_msg = "bullish", "Short EMA leads long EMA (positive momentum)."
    else:
        ema_sig, ema_msg = "bearish", "Short EMA trails long EMA."

    rsi_sig, rsi_msg = get_rsi_signal(rsi_14)

    if macd_hist is None:
        macd_sig, macd_msg = "unavailable", "Insufficient data."
    elif macd_hist > 0:
        macd_sig, macd_msg = "bullish", f"MACD histogram positive ({macd_hist:.2f})."
    else:
        macd_sig, macd_msg = "bearish", f"MACD histogram negative ({macd_hist:.2f})."

    if range_position >= 60:
        range_sig = "bullish"
    elif range_position <= 30:
        range_sig = "bearish"
    else:
        range_sig = "neutral"

    vol_ratio = None
    vol_sig = "neutral"
    vol_msg = "Normal daily turnover."
    if avg_volume_20 and avg_volume_20 > 0:
        vol_ratio = volumes[-1] / avg_volume_20
        if vol_ratio >= 1.2:
            vol_sig = "bullish"
            vol_msg = "Above-average trading participation."

    atr_msg = ""
    if atr_14 and latest_close > 0:
        atr_pct = (atr_14 / latest_close) * 100.0
        atr_msg = f"Average daily volatility ~{atr_pct:.2f}%."

    indicators = [
        make_indicator("SMA 20", sma_20, "", sma20_sig, sma20_msg, 20, total_bars),
        make_indicator("SMA 50", sma_50, "", sma50_sig, sma50_msg, 50, total_bars),
        make_indicator("SMA 200", sma_200, "", sma200_sig, sma200_msg, 200, total_bars),
        make_indicator("EMA 12 / EMA 26", ema_12, "", ema_sig, ema_msg, 26, total_bars),
        make_indicator("RSI (14)", rsi_14, "", rsi_sig, rsi_msg, 15, total_bars),
        make_indicator("MACD (12, 26, 9)", macd_val, "", macd_sig, macd_msg, 35, total_bars),
        make_indicator(
            "Bollinger Upper (20, 2)",
            bb_upper,
            "",
            "neutral",
            f"Lower band at {bb_lower:.2f}." if bb_lower is not None else "",
            20,
            total_bars,
        ),
        make_indicator("ATR (14)", atr_14, "", "neutral", atr_msg, 15, total_bars),
        make_indicator(
            "52-Week Range Position",
            range_position,
            "%",
            range_sig,
            f"52W Low {low_52w:,.2f} to 52W High {high_52w:,.2f}.",
            1,
            total_bars,
        ),
        make_indicator("Volume vs 20D Avg", vol_ratio, "x", vol_sig, vol_msg, 20, total_bars),
    ]

    return {
        "available_bars": total_bars,
        "latest_close": round(latest_close, 2),
        "week_52_high": round(high_52w, 2),
        "week_52_low": round(low_52w, 2),
        "indicators": indicators,
        "chart_overlays": {
            "sma_20": round(sma_20, 2) if sma_20 is not None else None,
            "sma_50": round(sma_50, 2) if sma_50 is not None else None,
            "sma_200": round(sma_200, 2) if sma_200 is not None else None,
            "rsi_14": round(rsi_14, 2) if rsi_14 is not None else None,
            "macd": round(macd_val, 2) if macd_val is not None else None,
            "macd_signal": round(macd_signal, 2) if macd_signal is not None else None,
        },
    }
