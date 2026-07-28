"""Service for fetching historical ETF/stock price data.

Uses Sina Finance's daily K-line API JSON endpoint for historical data.
Supports any A-share ETF or stock code with automatic exchange prefix resolution.
"""
from __future__ import annotations
import logging
import urllib.request
import json
from datetime import datetime, timezone, timedelta
from cache import MemoryCache

logger = logging.getLogger(__name__)

_cache = MemoryCache(ttl_seconds=600)  # 10 min cache for historical data


def _beijing_now() -> datetime:
    utc_dt = datetime.now(timezone.utc).replace(tzinfo=timezone.utc)
    return utc_dt.astimezone(timezone(timedelta(hours=8)))


def _resolve_kline_symbol(code: str) -> str:
    """Resolve ETF code to Sina K-line symbol.
    
    Sina K-line API uses format:
    - Shanghai: sh510300
    - Shenzhen: sz159915
    """
    if code.startswith(("51", "56", "58")):
        return f"sh{code}"
    if code.startswith(("15", "16", "00", "30")):
        return f"sz{code}"
    # Index
    if code.startswith(("000", "001")):
        return f"sh{code}"
    if code.startswith("399"):
        return f"sz{code}"
    return f"sh{code}"


def get_historical_data(code: str, days: int = 30) -> dict:
    """Fetch historical daily data for a given fund code.
    
    Uses Sina Finance's daily K-line API (JSON endpoint).
    Returns daily open, high, low, close, volume, and change_percent.
    change_percent is day-over-day (vs previous close), not intraday.
    
    Args:
        code: Fund/ETF code (e.g. '510300', '159915')
        days: Number of trading days to fetch (default 30, max 365)
    
    Returns:
        dict with keys: fund_name, data (list of dicts), error (optional)
    """
    cache_key = f"hist_{code}_{days}"
    cached = _cache.get(cache_key)
    if cached is not None:
        return cached

    kline_symbol = _resolve_kline_symbol(code)
    
    # Sina daily K-line JSON API (money.finance.sina.com.cn works; quotes.sina.com.cn is deprecated)
    url = (
        f"http://money.finance.sina.com.cn/quotes_service/api/json_v2.php/"
        f"CN_MarketData.getKLineData?symbol={kline_symbol}&scale=240&datalen={days}"
    )
    
    headers = {
        "Referer": "https://finance.sina.com.cn",
        "User-Agent": "Mozilla/5.0",
    }

    try:
        req = urllib.request.Request(url, headers=headers)
        resp = urllib.request.urlopen(req, timeout=15)
        raw = resp.read().decode("gbk")
        data = json.loads(raw)

        if not isinstance(data, list) or len(data) == 0:
            logger.warning(f"get_historical_data({code}): empty response from API")
            return {"fund_name": code, "data": [], "error": "No data returned"}

        # Parse data points and extract fund name from last entry (if available)
        fund_name = code
        historical_points = []
        prev_close = None

        for point in data:
            if not isinstance(point, dict):
                continue
            try:
                date_str = point.get("day", "")
                open_p = float(point["open"]) if point.get("open") else None
                high = float(point["high"]) if point.get("high") else None
                low = float(point["low"]) if point.get("low") else None
                close = float(point["close"]) if point.get("close") else None
                volume_str = point.get("volume", "0")
                volume = float(volume_str) if volume_str else None

                # Calculate day-over-day change_percent (vs previous close)
                change_pct = None
                if prev_close is not None and prev_close != 0 and close is not None:
                    change_pct = round((close - prev_close) / prev_close, 6)

                historical_points.append({
                    "date": date_str,
                    "open": open_p,
                    "high": high,
                    "low": low,
                    "close": close,
                    "volume": volume,
                    "amount": None,
                    "change_percent": change_pct,
                })

                if close is not None:
                    prev_close = close
            except (ValueError, TypeError, KeyError):
                continue

        result = {
            "fund_name": fund_name,
            "data": historical_points[-days:],
        }
        _cache.set(cache_key, result)
        return result

    except Exception as e:
        logger.warning(f"get_historical_data({code}) failed: {e}")
        return {
            "fund_name": code,
            "data": [],
            "error": str(e),
        }
