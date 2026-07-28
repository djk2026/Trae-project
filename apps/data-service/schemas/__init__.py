"""Pydantic schemas for the data service"""
from __future__ import annotations
from pydantic import BaseModel, Field
from typing import Literal, Optional


class SymbolRequest(BaseModel):
    symbol: str
    type: Literal["INDEX", "ETF"]


class SnapshotRequest(BaseModel):
    symbols: list[SymbolRequest]


class SymbolSnapshot(BaseModel):
    symbol: str
    symbol_name: str
    symbol_type: str
    price: float | None = None
    change_percent: float | None = None
    open_price: float | None = None
    high: float | None = None
    low: float | None = None
    volume: float | None = None
    amount: float | None = None
    data_timestamp: str | None = None
    source_name: str = "demo"
    source_description: str = ""
    is_delayed: bool = True
    is_mock: bool = False
    fetch_status: Literal["ok", "failed", "unsupported"] = "ok"
    error_message: str | None = None


class SnapshotResponse(BaseModel):
    snapshots: list[SymbolSnapshot]


class EtfInfo(BaseModel):
    code: str
    name: str
    exchange: str
    tracking: str
    industry: str = ""                   # 行业/板块分类（如 金融、科技、医药、新能源 等）
    # 新增字段（全部设为 Optional + 默认值，保证向后兼容）
    fund_type: str = "ETF"              # ETF / LOF / FEEDER
    fund_size: float | None = None       # 基金规模（亿元）
    management_company: str = ""         # 基金管理人
    establishment_date: str | None = None # 成立日期
    nav: float | None = None             # 最新净值
    is_a_share: bool = True              # 是否 A 股相关


class EtfListResponse(BaseModel):
    total: int
    etfs: list[EtfInfo]


class HistoricalDataPoint(BaseModel):
    date: str
    open: float | None = None
    high: float | None = None
    low: float | None = None
    close: float | None = None
    volume: float | None = None
    amount: float | None = None
    change_percent: float | None = None


class HistoricalDataResponse(BaseModel):
    fund_code: str
    fund_name: str = ""
    days: int
    data: list[HistoricalDataPoint]
    source: str = "新浪财经"
    fetch_status: str = "ok"
    error_message: str | None = None


class QualityCheckResult(BaseModel):
    check_type: str
    severity: Literal["low", "medium", "high"]
    description: str
    affected_symbols: list[str] = []


class QualityCheckResponse(BaseModel):
    timestamp: str
    total_checks: int
    checks: list[QualityCheckResult]


class FundNavResponse(BaseModel):
    fund_code: str
    fund_name: str
    nav: float | None = None
    nav_date: str | None = None
    source: str = "demo"
    fetch_status: str = "ok"


class MarketBreadthItem(BaseModel):
    """单个交易所的涨跌家数"""
    exchange: str                      # "sh" / "sz"
    exchange_name: str                 # "上证" / "深证"
    up_count: int = 0                  # 上涨家数
    down_count: int = 0                # 下跌家数
    flat_count: int = 0                # 平盘家数


class MarketBreadthResponse(BaseModel):
    """市场广度数据"""
    timestamp: str
    items: list[MarketBreadthItem]
    total_up: int = 0
    total_down: int = 0
    total_flat: int = 0
    breadth_ratio: float | None = None  # 涨跌比 = up / down，下跌为0时返回None
    fetch_status: str = "ok"
    error_message: str | None = None


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "fund-explainer-data-service"
    version: str = "0.1.0"
    akshare_version: str = ""
    supported_etf_count: int = 0
