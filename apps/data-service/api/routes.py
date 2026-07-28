"""API routes - extended with ETF list, historical data, and quality check endpoints"""
from __future__ import annotations
import asyncio
from fastapi import APIRouter, HTTPException, Query
from services.snapshot_service import get_snapshot, get_etf_list, check_data_quality, get_supported_symbol_count, get_market_breadth
from services.historical_service import get_historical_data
from schemas import (
    SnapshotRequest, SnapshotResponse, HealthResponse,
    EtfListResponse, EtfInfo,
    HistoricalDataResponse,
    QualityCheckResponse, QualityCheckResult,
    MarketBreadthResponse,
)
from adapters.akshare_adapter import AKSHARE_VERSION

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="ok",
        akshare_version=AKSHARE_VERSION,
        supported_etf_count=get_supported_symbol_count(),
    )


@router.post("/v1/market/snapshots", response_model=SnapshotResponse)
async def market_snapshots(req: SnapshotRequest):
    """Fetch real-time snapshots for given symbols.
    
    Uses batch新浪 requests (400 symbols per call) to minimize HTTP overhead.
    Supports any valid A-share index or ETF code.
    Dynamic symbol resolution - no prior registration needed.
    """
    from services.snapshot_service import get_snapshots_batch

    items = [{"symbol": item.symbol, "type": item.type} for item in req.symbols]
    raw_results = await asyncio.to_thread(get_snapshots_batch, items)

    from schemas import SymbolSnapshot
    snapshots = []
    for item in req.symbols:
        data = raw_results.get(item.symbol)
        if data is None:
            snapshots.append(SymbolSnapshot(
                symbol=item.symbol,
                symbol_name=item.symbol,
                symbol_type=item.type,
                fetch_status="failed",
                error_message="No data returned from source (symbol may be invalid or market closed)",
                is_delayed=True,
                is_mock=False,
            ))
        else:
            snapshots.append(SymbolSnapshot(
                fetch_status="ok",
                is_delayed=True,
                is_mock=False,
                **data,
            ))

    return SnapshotResponse(snapshots=snapshots)


@router.get("/v1/market/etf-list", response_model=EtfListResponse)
async def get_etf_list_endpoint(
    keyword: str | None = Query(None, description="Search by code or name"),
    limit: int = Query(3000, description="Max results"),
    a_share_only: bool = Query(True, description="Only return A-share related ETFs"),
):
    """Get the full ETF list, optionally filtered by keyword.
    
    Returns comprehensive ETF info including code, name, exchange, tracking index,
    fund type, fund size, management company, and more.
    Covers all A-share ETFs, LOFs, and feeder funds sourced from East Money.
    
    Set a_share_only=false to include cross-market funds (e.g. HK, US, JP).
    """
    etfs = get_etf_list(keyword, limit, a_share_only=a_share_only)
    return EtfListResponse(
        total=len(etfs),
        etfs=[EtfInfo(**e) for e in etfs],
    )


@router.get("/v1/market/historical/{code}", response_model=HistoricalDataResponse)
async def get_historical_data_endpoint(
    code: str,
    days: int = Query(30, description="Number of days of historical data", ge=1, le=365),
):
    """Fetch historical daily data for a fund/ETF.
    
    Returns open, high, low, close, volume, and change_percent for each trading day.
    Data is cached to reduce external API calls.
    """
    try:
        data = get_historical_data(code, days)
        return HistoricalDataResponse(
            fund_code=code,
            fund_name=data.get("fund_name", ""),
            days=days,
            data=data.get("data", []),
            source="新浪财经/东方财富",
            fetch_status="ok" if data.get("data") else "failed",
            error_message=data.get("error"),
        )
    except ValueError as e:
        return HistoricalDataResponse(
            fund_code=code,
            days=days,
            data=[],
            fetch_status="failed",
            error_message=str(e),
        )


@router.get("/v1/market/quality-check", response_model=QualityCheckResponse)
async def quality_check():
    """Run data quality checks on the ETF data pipeline.
    
    Checks include:
    - Data availability for sampled ETFs
    - Stale data detection
    - Abnormal price movement detection
    
    Returns a list of issues with severity levels (low/medium/high).
    """
    from datetime import datetime, timezone, timedelta
    utc_dt = datetime.now(timezone.utc)
    beijing_dt = utc_dt.astimezone(timezone(timedelta(hours=8)))
    
    checks = check_data_quality()
    return QualityCheckResponse(
        timestamp=beijing_dt.isoformat(),
        total_checks=len(checks),
        checks=[QualityCheckResult(**c) for c in checks],
    )


@router.get("/v1/market/breadth", response_model=MarketBreadthResponse)
async def market_breadth():
    """获取沪深两市涨跌家数（市场广度）。

    返回上证和深证各自的涨/跌/平家数，以及综合涨跌比。
    涨跌比 > 2.0 → 偏热，0.5~2.0 → 常温，< 0.5 → 偏冷。
    """
    from services.snapshot_service import get_market_breadth as _breadth
    return _breadth()
