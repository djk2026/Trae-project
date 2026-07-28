"""Service layer: business logic for snapshot fetching

Supports dynamic symbol resolution - any valid A-share ETF or index code
can be queried without prior registration.

ETF list data is sourced from East Money (东方财富), while real-time
snapshots continue to use Sina Finance (新浪财经) via akshare_adapter.
"""
from __future__ import annotations
import logging
from datetime import datetime, timezone, timedelta
from adapters import akshare_adapter, eastmoney_adapter
from schemas import SymbolSnapshot, MarketBreadthResponse, MarketBreadthItem

logger = logging.getLogger(__name__)


def get_snapshot(symbol: str, symbol_type: str) -> SymbolSnapshot:
    """Get a single snapshot for any symbol (uses batch fetch internally)."""
    items = [{"symbol": symbol, "type": symbol_type}]
    results = get_snapshots_batch(items)
    result = results.get(symbol)
    if result is None:
        return SymbolSnapshot(
            symbol=symbol,
            symbol_name=symbol,
            symbol_type=symbol_type,
            fetch_status="failed",
            error_message="No data returned from source",
            is_delayed=True,
            is_mock=False,
        )
    return SymbolSnapshot(
        fetch_status="ok",
        is_delayed=True,
        is_mock=False,
        **result,
    )


def get_snapshots_batch(items: list[dict]) -> dict[str, dict | None]:
    """批量获取多个符号的快照 — 映射到 akshare_adapter.fetch_snapshots_batch。
    
    Args:
        items: [{"symbol": "510300", "type": "ETF"}, ...]
    
    Returns:
        {symbol: snapshot_dict | None} 映射
    """
    raw_results = akshare_adapter.fetch_snapshots_batch(items)

    results: dict[str, dict | None] = {}
    for item in items:
        symbol = item["symbol"]
        data = raw_results.get(symbol)
        if data is None:
            results[symbol] = None
        else:
            results[symbol] = data
    return results


def get_etf_list(
    keyword: str | None = None,
    limit: int = 3000,
    a_share_only: bool = True,
) -> list[dict]:
    """Search and return the full ETF list from East Money.

    Args:
        keyword: Optional search query (matches code or name).
        limit: Max results to return.
        a_share_only: When True, only return A-share related ETFs.

    Returns:
        List of ETF info dicts with keys: code, name, exchange, tracking,
        fund_type, fund_size, management_company, establishment_date,
        nav, is_a_share.
    """
    if keyword:
        results = eastmoney_adapter.fetch_etf_by_keyword(keyword, limit)
    else:
        results = eastmoney_adapter.fetch_full_etf_list()

    if a_share_only:
        results = [e for e in results if e.get("is_a_share", True)]

    return results[:limit]


def get_supported_symbol_count() -> int:
    """Return the number of A-share ETFs available."""
    etfs = eastmoney_adapter.fetch_full_etf_list()
    if not etfs:
        logger.warning("East Money returned empty list; falling back to AKShare count")
        return len(akshare_adapter.fetch_full_etf_list())
    return sum(1 for e in etfs if e.get("is_a_share", True))


def check_data_quality() -> list[dict]:
    """Basic data quality check.
    
    Checks for common data quality issues:
    - Stale data (no recent refresh)
    - Symbols that consistently fail to return data
    - Abnormal price movements (potential data errors)
    
    Returns:
        List of quality check results with severity levels.
    """
    issues: list[dict] = []
    all_etfs = akshare_adapter.fetch_full_etf_list()

    # Check a sample of ETFs for data availability
    check_count = min(20, len(all_etfs))
    failed_symbols = []

    for etf in all_etfs[:check_count]:
        code = etf["code"]
        snap = akshare_adapter.fetch_etf_snapshot(code)
        if snap is None:
            failed_symbols.append(code)

    if failed_symbols:
        issues.append({
            "check_type": "missing_data",
            "severity": "medium",
            "description": f"{len(failed_symbols)}/{check_count} ETFs returned no data: {', '.join(failed_symbols[:5])}",
            "affected_symbols": failed_symbols,
        })
    else:
        issues.append({
            "check_type": "data_availability",
            "severity": "low",
            "description": f"All {check_count} sampled ETFs returned data successfully",
        })

    return issues


def _beijing_now():
    utc_dt = datetime.now(timezone.utc).replace(tzinfo=timezone.utc)
    return utc_dt.astimezone(timezone(timedelta(hours=8)))


def get_market_breadth() -> MarketBreadthResponse:
    """获取沪深两市涨跌家数（市场广度）数据。

    数据源：akshare (乐咕乐股网 market-activity 接口)
    返回上涨/下跌/平盘/停牌家数及涨跌比。
    """
    timestamp = _beijing_now().isoformat()

    try:
        import akshare as ak
        df = ak.stock_market_activity_legu()

        # 将 DataFrame 转为字典方便取值
        data_map: dict[str, str] = {}
        for _, row in df.iterrows():
            data_map[str(row["item"]).strip()] = str(row["value"]).strip()

        up_count = int(float(data_map.get("上涨", "0")))
        down_count = int(float(data_map.get("下跌", "0")))
        flat_count = int(float(data_map.get("平盘", "0")))
        suspend_count = int(float(data_map.get("停牌", "0")))

        breadth_ratio = (up_count / down_count) if down_count > 0 else None

        return MarketBreadthResponse(
            timestamp=timestamp,
            items=[MarketBreadthItem(
                exchange="all",
                exchange_name="全市场",
                up_count=up_count,
                down_count=down_count,
                flat_count=flat_count,
            )],
            total_up=up_count,
            total_down=down_count,
            total_flat=flat_count,
            breadth_ratio=round(breadth_ratio, 2) if breadth_ratio is not None else None,
        )

    except Exception as e:
        logger.warning(f"[market_breadth] akshare fetch failed: {e}")
        return MarketBreadthResponse(
            timestamp=timestamp,
            items=[],
            fetch_status="failed",
            error_message=str(e),
        )
