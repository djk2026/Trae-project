"""Tests for data service API - uses mock AKShare adapter"""
from __future__ import annotations
from fastapi.testclient import TestClient
from unittest.mock import patch

MOCK_INDEX_DATA = {
    "symbol": "000300",
    "symbol_name": "沪深300",
    "symbol_type": "INDEX",
    "price": 3980.5,
    "change_percent": 0.0052,
    "data_timestamp": "2026-07-14T14:30:00",
    "source_name": "东方财富",
    "source_description": "公开网络数据，可能存在延迟。",
}


def _mock_fetch_success(symbol: str) -> dict | None:
    """Mock that returns success for known symbols, None for unknown."""
    if symbol in ("000300", "399006"):
        data = dict(MOCK_INDEX_DATA)
        data["symbol"] = symbol
        return data
    return None


def test_health():
    """Health check returns ok with AKShare version."""
    from main import app

    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "akshare_version" in data


@patch(
    "services.snapshot_service.akshare_adapter.fetch_index_snapshot",
    side_effect=_mock_fetch_success,
)
def test_batch_snapshots(_mock_fetch):
    """Single known symbol returns ok."""
    from main import app

    client = TestClient(app)
    resp = client.post("/v1/market/snapshots", json={
        "symbols": [{"symbol": "000300", "type": "INDEX"}]
    })
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["snapshots"]) == 1
    assert data["snapshots"][0]["fetch_status"] == "ok"
    assert data["snapshots"][0]["symbol"] == "000300"


@patch(
    "services.snapshot_service.akshare_adapter.fetch_index_snapshot",
    side_effect=_mock_fetch_success,
)
def test_partial_failure(_mock_fetch):
    """Known symbol succeeds, unsupported symbol gets 'unsupported'."""
    from main import app

    client = TestClient(app)
    resp = client.post("/v1/market/snapshots", json={
        "symbols": [
            {"symbol": "000300", "type": "INDEX"},
            {"symbol": "HSTECH", "type": "INDEX"},
        ]
    })
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["snapshots"]) == 2
    statuses = {s["symbol"]: s["fetch_status"] for s in data["snapshots"]}
    assert statuses["000300"] == "ok"
    assert statuses["HSTECH"] == "unsupported"
