"""East Money (东方财富) API adapter — fetches full ETF/LOF/FEEDER list

数据源: ``fund.eastmoney.com/js/fundcode_search.js``
  该文件包含全部公募基金（约 27000 只），我们按代码前缀过滤出
  场内交易品种：ETF（51/56/58/159 开头）、LOF（16 开头）、
  联接基金（ETF联接）。

行情数据仍由 akshare_adapter.py 通过新浪财经获取。
"""
from __future__ import annotations
import logging
import urllib.request
from cache import MemoryCache
from adapters.etf_index_map import enrich_etf_info

logger = logging.getLogger(__name__)

_cache = MemoryCache(ttl_seconds=86400)  # 24-hour cache

# ──────── 代码前缀 ────────
_SH_ETF_PREFIXES = ("51", "56", "58")    # 上海：ETF
_SZ_ETF_PREFIXES = ("159", "16")         # 深圳：159=ETF, 16=LOF
_NON_ETF_3RD_DIGIT = {"9"}              # 519xxx = 普通场外公募基金

# ──────── 非A股关键词 ────────
NON_A_SHARE_KEYWORDS = [
    "恒生", "港股", "纳斯达克", "标普", "日经", "德国",
    "法国", "韩国", "印度", "越南", "MSCI", "中概互联",
    "H股", "国企指数", "美股", "海外", "全球", "亚太",
    "新兴市场", "欧洲", "美国",
]

# ──────── 非权益类基金 — 名称关键词 ────────
# 货币基金、债券基金不适合 A 股 ETF 估算场景
NON_EQUITY_NAME_KEYWORDS = [
    "货币", "保证金", "短融", "债", "转债", "固收",
    "添益", "日利", "理财", "现金",
]

# ──────── 非权益类基金 — 东方财富类型字段 ────────
NON_EQUITY_TYPE_KEYWORDS = [
    "货币型", "债券型",
]

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Referer": "http://fund.eastmoney.com/",
    "Accept": "*/*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}


# ──────── Utility ────────

def _infer_exchange(code: str) -> str:
    if code.startswith(_SH_ETF_PREFIXES):
        return "sh"
    if code.startswith(_SZ_ETF_PREFIXES):
        return "sz"
    return "sh"


def _is_non_a_share(fund_name: str) -> bool:
    text = fund_name.lower()
    for kw in NON_A_SHARE_KEYWORDS:
        if kw.lower() in text:
            return True
    return False


def _is_non_equity(fund_name: str, fund_type_raw: str) -> bool:
    """检查是否为非权益类基金（货币型、债券型等），不适合 A 股 ETF 估算。
    
    Args:
        fund_name: 基金名称
        fund_type_raw: 东方财富返回的类型字段（如 "指数型-股票"、"货币型"）
    """
    # 按东方财富类型字段过滤
    type_clean = fund_type_raw.strip().strip('"')
    for kw in NON_EQUITY_TYPE_KEYWORDS:
        if kw in type_clean:
            return True

    # 按名称关键词过滤
    name_lower = fund_name.lower()
    for kw in NON_EQUITY_NAME_KEYWORDS:
        if kw in name_lower:
            return True

    return False


def _resolve_etf_type(code: str, name: str) -> str:
    if "联接" in name or "ETF联接" in name:
        return "FEEDER"
    if code.startswith("16"):
        return "LOF"
    return "ETF"


def _is_etf_like(code: str) -> bool:
    """场内可交易品种（ETF / LOF / FEEDER）。排除 519xxx 场外基金。"""
    if code.startswith(_SH_ETF_PREFIXES):
        if len(code) >= 3 and code[2] in _NON_ETF_3RD_DIGIT:
            return False
        return True
    if code.startswith(_SZ_ETF_PREFIXES):
        return True
    return False


# ──────── 主解析逻辑 ────────

def _download_and_parse() -> list[dict]:
    """下载 fundcode_search.js 并解析出所有场内交易基金。

    该 JS 文件的格式为：
        var r = [["CODE","ABBR","NAME","TYPE","PINYIN"], ...]

    返回统一的 ETF 字典列表。
    """
    url = "http://fund.eastmoney.com/js/fundcode_search.js"
    req = urllib.request.Request(url, headers=_HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read().decode("utf-8", errors="replace")

    # 定位数组主体 "var r = [...];"
    start_marker = "var r = ["
    idx = raw.index(start_marker) + len(start_marker)
    content = raw[idx:-2]  # 去掉末尾 "];"

    # 每个元素格式：["CODE","ABBR","NAME","TYPE","PINYIN"]
    # 按 "],[" 切分会得到轻微污染的片段，需要清理首尾方括号
    entries_raw = content.split("],[")
    logger.info(f"fundcode_search.js: {len(entries_raw)} raw entries")

    seen: set[str] = set()
    result: list[dict] = []

    for i, entry_str in enumerate(entries_raw):
        if i == 0:
            entry_str = entry_str[1:]   # 去掉首个 "["
        if i == len(entries_raw) - 1:
            entry_str = entry_str[:-1]  # 去掉末个 "]"

        parts = entry_str.split('","')
        if len(parts) < 4:
            continue

        code = parts[0].strip('"')
        name = parts[2].strip('"') if len(parts) > 2 else ""
        fund_type_raw = parts[3].strip('"') if len(parts) > 3 else ""

        if not code or not name:
            continue
        if not _is_etf_like(code):
            continue
        if code in seen:
            continue
        if _is_non_equity(name, fund_type_raw):
            continue
        seen.add(code)

        exchange = _infer_exchange(code)
        fund_type = _resolve_etf_type(code, name)
        is_a = not _is_non_a_share(name)

        # 从名称中提取跟踪指数名和行业分类
        tracking, industry = enrich_etf_info(code, name, "")

        result.append({
            "code": code,
            "name": name,
            "exchange": exchange,
            "tracking": tracking,
            "industry": industry,
            "fund_type": fund_type,
            "fund_size": None,
            "management_company": "",
            "establishment_date": None,
            "nav": None,
            "is_a_share": is_a,
        })

    logger.info(
        f"Parsed {len(result)} ETF-like funds from fundcode_search.js "
        f"({sum(1 for e in result if e['is_a_share'])} A-share)"
    )
    return result


# ──────── Public API ────────

def fetch_full_etf_list(enrich: bool = True) -> list[dict]:
    """获取全部场内交易基金列表。

    主数据源：fundcode_search.js（东方财富全量基金代码）。
    失败时回退到 akshare 硬编码列表。

    Args:
        enrich: 保留参数，当前版本不再调用 pingzhongdata 充实。
    """
    cache_key = "full_etf_list"
    cached = _cache.get(cache_key)
    if cached is not None:
        return cached

    result: list[dict] = []

    try:
        result = _download_and_parse()
    except Exception as e:
        logger.warning(f"fundcode_search.js download/parse failed: {e}")

    if not result:
        logger.warning("Primary source returned empty; using hardcoded fallback")
        result = _fallback_etf_list()

    _cache.set(cache_key, result)

    a_count = sum(1 for e in result if e["is_a_share"])
    logger.info(f"ETF list ready: {len(result)} total, {a_count} A-share")
    return result


def fetch_etf_by_keyword(keyword: str, limit: int = 50) -> list[dict]:
    """按代码或名称关键词搜索 ETF。"""
    all_etfs = fetch_full_etf_list()
    q = keyword.strip().lower()
    if not q:
        return all_etfs[:limit]

    results = []
    for etf in all_etfs:
        if q in etf["code"].lower() or q in etf["name"].lower():
            results.append(etf)
    return results[:limit]


def fetch_fund_detail(code: str) -> dict | None:
    """获取单只基金的详细信息（东方财富实时净值 API）。

    使用 ``http://fundgz.1234567.com.cn/js/{code}.js``
    """
    import json
    import re

    url = f"http://fundgz.1234567.com.cn/js/{code}.js"
    try:
        req = urllib.request.Request(url, headers=_HEADERS)
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8")
    except Exception as e:
        logger.warning(f"fetch_fund_detail({code}) failed: {e}")
        return None

    match = re.search(r"\{[\s\S]*\}", raw)
    if not match:
        return None

    try:
        data = json.loads(match.group())
    except json.JSONDecodeError:
        return None

    name = data.get("name", "")
    nav_str = data.get("dwjz", "")
    nav = None
    if nav_str and nav_str != "-":
        try:
            nav = float(nav_str)
        except ValueError:
            pass

    tracking, industry = enrich_etf_info(code, name, "")

    return {
        "code": code,
        "name": name,
        "exchange": _infer_exchange(code),
        "tracking": tracking,
        "industry": industry,
        "fund_type": _resolve_etf_type(code, name),
        "fund_size": None,
        "management_company": "",
        "establishment_date": None,
        "nav": nav,
        "is_a_share": not _is_non_a_share(name),
    }


# ──────── 回退 ────────

def _fallback_etf_list() -> list[dict]:
    """硬编码回退列表（来自 akshare_adapter）。"""
    try:
        from adapters.akshare_adapter import fetch_full_etf_list as _ak_fetch

        ak_list = _ak_fetch()
        if not ak_list:
            return []
        logger.info("Using akshare_adapter hardcoded list as fallback")
        return [
            {
                "code": e["code"],
                "name": e["name"],
                "exchange": e.get("exchange", _infer_exchange(e["code"])),
                "tracking": e.get("tracking", ""),
                "industry": "",
                "fund_type": "ETF",
                "fund_size": None,
                "management_company": "",
                "establishment_date": None,
                "nav": None,
                "is_a_share": not _is_non_a_share(e.get("name", "")),
            }
            for e in ak_list
        ]
    except ImportError:
        logger.warning("aks share_adapter not available for fallback")
    except Exception as e:
        logger.warning(f"Fallback error: {e}")
    return []
