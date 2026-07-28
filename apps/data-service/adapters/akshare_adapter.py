"""Market data adapter - fetches A-share index/ETF snapshots from Sina Finance API

Supports dynamic symbol mapping for any A-share ETF or index code.
Auto-discovers the correct Sina prefix (sh/sz) based on the symbol's exchange.
"""
from __future__ import annotations
import logging
import urllib.request
import urllib.error
from datetime import datetime, timezone, timedelta
from cache import MemoryCache
from typing import Optional


def _beijing_now() -> datetime:
    """Return current time in Beijing timezone (UTC+8)."""
    utc_dt = datetime.now(timezone.utc).replace(tzinfo=timezone.utc)
    return utc_dt.astimezone(timezone(timedelta(hours=8)))

logger = logging.getLogger(__name__)

_cache = MemoryCache(ttl_seconds=120)

AKSHARE_VERSION = "sina-adapter-v2-dynamic"

# ──────── Sina prefix rules ────────

# Known index prefixes (hardcoded for commonly used indices)
KNOWN_INDEX_PREFIXES: dict[str, str] = {
    # SSE indices: sh000xxx
    "000300": "s_sh000300",  # 沪深300
    "000905": "s_sh000905",  # 中证500
    "000688": "s_sh000688",  # 科创50
    "000932": "s_sh000932",  # 中证消费
    "000933": "s_sh000933",  # 中证医药
    "000922": "s_sh000922",  # 中证红利
    "000852": "s_sh000852",  # 中证1000
    # SZSE indices: sz399xxx
    "399006": "s_sz399006",  # 创业板指
    "399808": "s_sz399808",  # 中证新能源
    "990001": "s_sz990001",  # 国证半导体芯片
}

# Known hardcoded ETF prefixes for commonly used ETFs
KNOWN_ETF_PREFIXES: dict[str, str] = {
    "588000": "sh588000",  # 科创50ETF华夏
    "510300": "sh510300",  # 华泰柏瑞沪深300ETF
    "510500": "sh510500",  # 南方中证500ETF
    "159845": "sz159845",  # 华夏中证1000ETF
    "159915": "sz159915",  # 易方达创业板ETF
    "159995": "sz159995",  # 华夏半导体芯片ETF
    "516160": "sh516160",  # 华安新能源ETF
    "159928": "sz159928",  # 汇添富中证主要消费ETF
    "512010": "sh512010",  # 易方达医药ETF
    "510880": "sh510880",  # 华泰柏瑞中证红利ETF
    "513180": "sh513180",  # 华夏恒生科技ETF
    "159941": "sz159941",  # 广发纳斯达克100ETF
    "518880": "sh518880",  # 华安黄金ETF
    "510050": "sh510050",  # 华夏上证50ETF
    "159919": "sz159919",  # 嘉实沪深300ETF
    "510310": "sh510310",  # 易方达沪深300ETF
    "159949": "sz159949",  # 华安创业板50ETF
}


def _resolve_sina_symbol(symbol: str, symbol_type: str) -> str | None:
    """Resolve a symbol to its Sina Finance query string.
    
    Rules:
      - If in KNOWN_INDEX_PREFIXES or KNOWN_ETF_PREFIXES, use the known mapping.
      - Otherwise, dynamically determine the exchange prefix:
        - 5xxxxx → Shanghai (sh)
        - 0xxxxx or 3xxxxx → Shenzhen (sz)
        - 1xxxxx → Shenzhen (sz)
    
    Returns the Sina symbol string (e.g. 'sh510300') or None if unresolvable.
    """
    if symbol_type == "INDEX":
        if symbol in KNOWN_INDEX_PREFIXES:
            return KNOWN_INDEX_PREFIXES[symbol]
        # Try to dynamically resolve index
        # SSE indices: 000xxx
        if symbol.startswith("000") or symbol.startswith("001"):
            return f"s_sh{symbol}"
        # SZSE indices: 399xxx
        if symbol.startswith("399"):
            return f"s_sz{symbol}"
        logger.warning(f"resolve_sina_symbol: unknown INDEX symbol {symbol}")
        return None

    if symbol_type == "ETF":
        if symbol in KNOWN_ETF_PREFIXES:
            return KNOWN_ETF_PREFIXES[symbol]
        # Dynamic exchange prefix based on code range:
        # Shanghai: 51xxxx, 56xxxx, 58xxxx
        # Shenzhen: 15xxxx, 16xxxx
        if symbol.startswith(("51", "56", "58")):
            return f"sh{symbol}"
        if symbol.startswith(("15", "16")):
            return f"sz{symbol}"
        logger.warning(f"resolve_sina_symbol: unknown ETF symbol {symbol}")
        return None

    logger.warning(f"resolve_sina_symbol: unsupported type {symbol_type}")
    return None


def _sina_fetch(symbols: list[str]) -> str:
    """Batch-fetch quotes from Sina Finance API."""
    if not symbols:
        return ""
    url = "https://hq.sinajs.cn/list=" + ",".join(symbols)
    req = urllib.request.Request(url, headers={
        "Referer": "https://finance.sina.com.cn",
        "User-Agent": "Mozilla/5.0",
    })
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.read().decode("gbk")


def _parse_index_line(line: str, symbol: str) -> dict | None:
    """Parse a Sina index quote line.
    
    Format: var hq_str_s_sh000300="沪深300,4786.78,-9.72,-0.20,2786926,85831451";
    Fields: name, price, change, change_percent, volume, amount
    """
    try:
        start = line.index('"') + 1
        end = line.rindex('"')
        parts = line[start:end].split(",")
        if len(parts) < 6:
            return None

        name = parts[0]
        price_str = parts[1]
        change_pct_str = parts[3]

        price = float(price_str) if price_str and price_str != "0.0000" else None
        change_percent = float(change_pct_str) / 100.0 if change_pct_str and change_pct_str != "0.0000" else None

        if price is None:
            return None

        return {
            "symbol": symbol,
            "symbol_name": name,
            "symbol_type": "INDEX",
            "price": price,
            "change_percent": change_percent,
            "data_timestamp": _beijing_now().isoformat(),
            "source_name": "新浪财经",
            "source_description": "公开网络数据，可能存在延迟，仅用于产品原型和技术验证。",
        }
    except (ValueError, IndexError) as e:
        logger.warning(f"parse_index_line({symbol}) error: {e}")
        return None


def _parse_etf_line(line: str, symbol: str) -> dict | None:
    """Parse a Sina ETF/stock quote line.
    
    Format: var hq_str_sh588000="科创50ETF华夏,2.133,2.125,2.028,2.141,2.011,...";
    Fields: name, open, prev_close, price, high, low, bid, ask, volume, amount, ...
    """
    try:
        start = line.index('"') + 1
        end = line.rindex('"')
        parts = line[start:end].split(",")
        if len(parts) < 10:
            return None

        name = parts[0]
        prev_close = float(parts[2]) if parts[2] else None
        price = float(parts[3]) if parts[3] else None

        if price is None or prev_close is None or prev_close == 0:
            return None

        change_percent = (price - prev_close) / prev_close

        # ── 数据校验：过滤极端异常值 ──
        # 价格接近 0：停牌/退市基金，新浪可能返回残留数据
        if price <= 0.01:
            logger.info(f"parse_etf_line({symbol}): price={price} too low, treating as no data")
            return None
        # 涨跌幅超过 ±30%：A股ETF单日不可能出现，必为数据异常
        if abs(change_percent) >= 0.30:
            logger.info(f"parse_etf_line({symbol}): change_percent={change_percent:.4f} extreme, treating as no data")
            return None

        # Extract additional fields for richer data
        open_price = float(parts[1]) if parts[1] else None
        high = float(parts[4]) if parts[4] else None
        low = float(parts[5]) if parts[5] else None
        volume = float(parts[8]) if len(parts) > 8 and parts[8] else None  # 成交量(手)
        amount = float(parts[9]) if len(parts) > 9 and parts[9] else None   # 成交额

        return {
            "symbol": symbol,
            "symbol_name": name,
            "symbol_type": "ETF",
            "price": price,
            "change_percent": change_percent,
            "open_price": open_price,
            "high": high,
            "low": low,
            "volume": volume,
            "amount": amount,
            "data_timestamp": _beijing_now().isoformat(),
            "source_name": "新浪财经",
            "source_description": "公开网络数据，可能存在延迟，仅用于产品原型和技术验证。",
        }
    except (ValueError, IndexError) as e:
        logger.warning(f"parse_etf_line({symbol}) error: {e}")
        return None


def fetch_snapshot(symbol: str, symbol_type: str) -> dict | None:
    """Fetch a snapshot for any symbol (index or ETF) from Sina Finance.
    
    Dynamically resolves the Sina prefix for the given symbol.
    This is the unified entry point replacing fetch_index_snapshot and fetch_etf_snapshot.
    """
    cache_key = f"{symbol_type}_{symbol}"
    cached = _cache.get(cache_key)
    if cached is not None:
        return cached

    sina_symbol = _resolve_sina_symbol(symbol, symbol_type)
    if not sina_symbol:
        logger.warning(f"fetch_snapshot: cannot resolve symbol {symbol} (type={symbol_type})")
        return None

    try:
        raw = _sina_fetch([sina_symbol])
        for line in raw.strip().split("\n"):
            if sina_symbol in line:
                if symbol_type == "INDEX":
                    result = _parse_index_line(line, symbol)
                else:
                    result = _parse_etf_line(line, symbol)
                if result:
                    _cache.set(cache_key, result)
                    return result
        return None
    except Exception as e:
        logger.warning(f"fetch_snapshot({symbol}) failed: {e}")
        return None


def fetch_snapshots_batch(items: list[dict]) -> dict[str, dict | None]:
    """批量获取多个符号的快照 — 合并新浪请求，大幅减少 HTTP 调用。
    
    新浪支持单次请求约 800 个符号，将 1800 个符号合并为 3-4 次请求。
    
    Args:
        items: [{"symbol": "510300", "type": "ETF"}, ...]
    
    Returns:
        {symbol: snapshot_dict | None} 映射
    """
    if not items:
        return {}

    # 1. 检查缓存，过滤出需要实际请求的符号
    to_fetch: list[tuple[str, str, str]] = []  # (symbol, type, sina_symbol)
    results: dict[str, dict | None] = {}

    for item in items:
        symbol = item["symbol"]
        symbol_type = item["type"]
        cache_key = f"{symbol_type}_{symbol}"
        cached = _cache.get(cache_key)
        if cached is not None:
            results[symbol] = cached
            continue

        sina_sym = _resolve_sina_symbol(symbol, symbol_type)
        if not sina_sym:
            results[symbol] = None
            continue

        to_fetch.append((symbol, symbol_type, sina_sym))

    if not to_fetch:
        return results

    # 2. 分批次请求新浪（每批最多 400 个符号，留余量）
    BATCH_SIZE = 400
    for batch_start in range(0, len(to_fetch), BATCH_SIZE):
        batch = to_fetch[batch_start:batch_start + BATCH_SIZE]
        sina_list = [s[2] for s in batch]

        try:
            raw = _sina_fetch(sina_list)
        except Exception as e:
            logger.warning(f"Batch fetch failed at offset {batch_start}: {e}")
            for sym, typ, _ in batch:
                _cache.set(f"{typ}_{sym}", None)
                results[sym] = None
            continue

        # 3. 解析每一行
        raw_lines = raw.strip().split("\n")
        line_map: dict[str, str] = {}
        for line in raw_lines:
            for _, _, sina_sym in batch:
                if sina_sym in line:
                    line_map[sina_sym] = line
                    break

        for sym, typ, sina_sym in batch:
            line = line_map.get(sina_sym)
            if not line:
                _cache.set(f"{typ}_{sym}", None)
                results[sym] = None
                continue

            if typ == "INDEX":
                result = _parse_index_line(line, sym)
            else:
                result = _parse_etf_line(line, sym)

            if result:
                _cache.set(f"{typ}_{sym}", result)
            else:
                _cache.set(f"{typ}_{sym}", None)
            results[sym] = result

    return results


def fetch_index_snapshot(symbol: str) -> dict | None:
    """Legacy wrapper - fetches index snapshot."""
    return fetch_snapshot(symbol, "INDEX")


def fetch_etf_snapshot(symbol: str) -> dict | None:
    """Legacy wrapper - fetches ETF snapshot."""
    return fetch_snapshot(symbol, "ETF")


def fetch_fund_nav(code: str) -> dict | None:
    """Fetch fund net asset value - currently limited via Sina API."""
    return None


# ──────── ETF List Discovery ────────

# Known exchange ETF code ranges for domestic A-share ETFs
# Shanghai ETF codes: 510xxx-519xxx, 560xxx-563xxx, 588xxx
# Shenzhen ETF codes: 159xxx, 163xxx, 164xxx
ETF_CODE_RANGES = {
    "sh": [
        (510000, 519999),
        (560000, 563999),
        (588000, 588999),
    ],
    "sz": [
        (159000, 159999),
        (163000, 164999),
    ],
}

# Hardcoded known active ETF codes for preloading
# These are confirmed active ETFs in the Chinese market
KNOWN_ETF_CODES: list[dict] = [
    # ──── Broad Market Indices ────
    {"code": "510050", "name": "上证50ETF", "exchange": "sh", "tracking": "上证50"},
    {"code": "510300", "name": "沪深300ETF", "exchange": "sh", "tracking": "沪深300"},
    {"code": "510500", "name": "中证500ETF", "exchange": "sh", "tracking": "中证500"},
    {"code": "510310", "name": "沪深300ETF易方达", "exchange": "sh", "tracking": "沪深300"},
    {"code": "159919", "name": "沪深300ETF嘉实", "exchange": "sz", "tracking": "沪深300"},
    {"code": "510330", "name": "沪深300ETF华夏", "exchange": "sh", "tracking": "沪深300"},
    {"code": "159845", "name": "中证1000ETF", "exchange": "sz", "tracking": "中证1000"},
    {"code": "512100", "name": "中证1000ETF", "exchange": "sh", "tracking": "中证1000"},
    {"code": "159915", "name": "创业板ETF", "exchange": "sz", "tracking": "创业板指"},
    {"code": "159949", "name": "创业板50ETF", "exchange": "sz", "tracking": "创业板50"},
    {"code": "588000", "name": "科创50ETF", "exchange": "sh", "tracking": "科创50"},
    {"code": "588080", "name": "科创板50ETF", "exchange": "sh", "tracking": "科创50"},
    # ──── Sector/Industry ETFs ────
    {"code": "159995", "name": "芯片ETF", "exchange": "sz", "tracking": "国证半导体芯片"},
    {"code": "512760", "name": "芯片ETF", "exchange": "sh", "tracking": "中华半导体芯片"},
    {"code": "516160", "name": "新能源ETF", "exchange": "sh", "tracking": "中证新能源"},
    {"code": "515790", "name": "光伏ETF", "exchange": "sh", "tracking": "中证光伏产业"},
    {"code": "159928", "name": "消费ETF", "exchange": "sz", "tracking": "中证主要消费"},
    {"code": "512010", "name": "医药ETF", "exchange": "sh", "tracking": "中证医药"},
    {"code": "159865", "name": "养殖ETF", "exchange": "sz", "tracking": "中证畜牧"},
    {"code": "515050", "name": "5GETF", "exchange": "sh", "tracking": "中证5G通信"},
    {"code": "159997", "name": "电子ETF", "exchange": "sz", "tracking": "中证电子"},
    {"code": "515700", "name": "新能源车ETF", "exchange": "sh", "tracking": "中证新能源汽车"},
    {"code": "159806", "name": "新能源车ETF", "exchange": "sz", "tracking": "国证新能源车"},
    {"code": "512880", "name": "证券ETF", "exchange": "sh", "tracking": "中证全指证券"},
    {"code": "512800", "name": "银行ETF", "exchange": "sh", "tracking": "中证银行"},
    {"code": "510880", "name": "红利ETF", "exchange": "sh", "tracking": "中证红利"},
    {"code": "515180", "name": "红利ETF易方达", "exchange": "sh", "tracking": "中证红利"},
    {"code": "159766", "name": "旅游ETF", "exchange": "sz", "tracking": "中证旅游"},
    {"code": "159825", "name": "农业ETF", "exchange": "sz", "tracking": "中证农业"},
    {"code": "512690", "name": "酒ETF", "exchange": "sh", "tracking": "中证酒"},
    {"code": "159766", "name": "旅游ETF", "exchange": "sz", "tracking": "中证旅游"},
    # ──── Cross-market / QDII ETFs ────
    {"code": "513180", "name": "恒生科技ETF", "exchange": "sh", "tracking": "恒生科技"},
    {"code": "513050", "name": "中概互联ETF", "exchange": "sh", "tracking": "中证海外中国互联网50"},
    {"code": "159941", "name": "纳斯达克ETF", "exchange": "sz", "tracking": "纳斯达克100"},
    {"code": "513100", "name": "纳指ETF", "exchange": "sh", "tracking": "纳斯达克100"},
    {"code": "513520", "name": "日经ETF", "exchange": "sh", "tracking": "日经225"},
    {"code": "159920", "name": "恒生ETF", "exchange": "sz", "tracking": "恒生指数"},
    # ──── Bond / Money Market ETFs ────
    {"code": "511880", "name": "银华日利ETF", "exchange": "sh", "tracking": "货币市场"},
    {"code": "511990", "name": "华宝添益ETF", "exchange": "sh", "tracking": "货币市场"},
    # ──── Commodity ETFs ────
    {"code": "518880", "name": "黄金ETF", "exchange": "sh", "tracking": "黄金现货"},
    {"code": "159934", "name": "黄金ETF", "exchange": "sz", "tracking": "黄金现货"},
    # ──── Real Estate / REITs ────
    {"code": "512200", "name": "房地产ETF", "exchange": "sh", "tracking": "中证全指房地产"},
    # ──── Other thematic ETFs ────
    {"code": "516970", "name": "基建ETF", "exchange": "sh", "tracking": "中证基建"},
    {"code": "159936", "name": "可选消费ETF", "exchange": "sz", "tracking": "全指可选"},
    {"code": "512980", "name": "传媒ETF", "exchange": "sh", "tracking": "中证传媒"},
    {"code": "159939", "name": "信息技术ETF", "exchange": "sz", "tracking": "中证全指信息"},
]


def fetch_full_etf_list() -> list[dict]:
    """Return the comprehensive ETF list.
    
    In production, this could be fetched from an external API.
    Currently uses a curated hardcoded list of ~50 confirmed active ETFs
    covering broad market indices, sectors, cross-market, bond, and commodity ETFs.
    
    Returns:
        List of dicts with keys: code, name, exchange, tracking
    """
    cache_key = "full_etf_list"
    cached = _cache.get(cache_key)
    if cached is not None:
        return cached

    # TODO: In production, fetch from Sina Finance or another source dynamically.
    # For now, use the curated list.
    etf_list = KNOWN_ETF_CODES[:]
    _cache.set(cache_key, etf_list)
    return etf_list


def fetch_etf_by_keyword(keyword: str, limit: int = 50) -> list[dict]:
    """Search ETFs by keyword (code or name)."""
    all_etfs = fetch_full_etf_list()
    q = keyword.strip().lower()
    if not q:
        return all_etfs[:limit]

    results = []
    for etf in all_etfs:
        if q in etf["code"].lower() or q in etf["name"].lower():
            results.append(etf)
    return results[:limit]
