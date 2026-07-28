"""Main entry point for the data service

Extended with:
- Dynamic ETF list and historical data endpoints
- Background scheduler for periodic data refresh
- Data quality monitoring
"""
from __future__ import annotations
import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone, timedelta

import uvicorn
from fastapi import FastAPI

from api.routes import router
from services.snapshot_service import get_etf_list, check_data_quality

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ──────── Background Refresh Scheduler ────────

class DataRefreshScheduler:
    """Simple background scheduler that periodically refreshes data.

    Runs quality checks every 5 minutes during market hours.
    Logs results for monitoring purposes.
    """

    def __init__(self, interval_minutes: int = 5):
        self.interval = interval_minutes
        self._task: asyncio.Task | None = None
        self._running = False

    async def start(self):
        """Start the background refresh loop."""
        self._running = True
        self._task = asyncio.create_task(self._loop())
        logger.info(f"DataRefreshScheduler started (interval={self.interval}min)")

    async def stop(self):
        """Stop the background refresh loop."""
        self._running = False
        if self._task:
            self._task.cancel()
            self._task = None
        logger.info("DataRefreshScheduler stopped")

    async def _loop(self):
        """Main loop: run quality checks periodically."""
        while self._running:
            try:
                await self._run_quality_check()
            except Exception as e:
                logger.warning(f"Quality check failed: {e}")
            await asyncio.sleep(self.interval * 60)

    async def _run_quality_check(self):
        """Run data quality checks and log results.
        Run in a thread to avoid blocking the event loop."""
        loop = asyncio.get_event_loop()
        checks = await loop.run_in_executor(None, check_data_quality)
        for check in checks:
            if check["severity"] in ("high", "medium"):
                logger.warning(
                    f"[Quality] {check['severity'].upper()}: {check['description']}"
                )
            else:
                logger.info(
                    f"[Quality] {check['severity'].upper()}: {check['description']}"
                )


scheduler = DataRefreshScheduler(interval_minutes=5)


# ──────── App Lifespan ────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start and stop background tasks with the app."""
    # Preload ETF list from East Money in a thread to avoid blocking the event loop
    # This ensures the first API call returns quickly
    logger.info("Preloading ETF list from East Money...")
    from adapters import eastmoney_adapter

    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, lambda: eastmoney_adapter.fetch_full_etf_list(enrich=False))
    logger.info("ETF list preloaded successfully")

    await scheduler.start()
    yield
    await scheduler.stop()


app = FastAPI(
    title="Fund Explainer Data Service",
    version="0.2.0",
    description="Public network data proxy for A-share ETF/index snapshots, "
                "historical data, and data quality monitoring.",
    lifespan=lifespan,
)

app.include_router(router)


def main():
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)


if __name__ == "__main__":
    main()
