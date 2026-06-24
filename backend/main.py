from __future__ import annotations

import asyncio
import json
import time
from collections import deque
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="KNIME Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory ring buffer — last 200 data points per metric
MAX_POINTS = 200
data_store: deque[dict] = deque(maxlen=MAX_POINTS)
connected_clients: list[WebSocket] = []


class DataPayload(BaseModel):
    # KNIME sends whatever key/value pairs it wants; we accept anything.
    # The only required field is a human-readable label for the source.
    source: str = "knime"
    metrics: dict[str, float | int | str]
    timestamp: float | None = None


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/data")
async def receive_data(payload: DataPayload):
    record = {
        "source": payload.source,
        "metrics": payload.metrics,
        "timestamp": payload.timestamp or time.time(),
    }
    data_store.append(record)
    # broadcast to all connected WebSocket clients
    dead: list[WebSocket] = []
    for ws in connected_clients:
        try:
            await ws.send_text(json.dumps(record))
        except Exception:
            dead.append(ws)
    for ws in dead:
        connected_clients.remove(ws)
    return {"status": "ok", "points_stored": len(data_store)}


@app.get("/api/data")
def get_data(limit: int = 200):
    records = list(data_store)[-limit:]
    return {"count": len(records), "data": records}


@app.delete("/api/data")
def clear_data():
    data_store.clear()
    return {"status": "cleared"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)
    # Send historical data on connect so the dashboard isn't blank
    await websocket.send_text(json.dumps({"type": "history", "data": list(data_store)}))
    try:
        while True:
            await websocket.receive_text()  # keep alive
    except WebSocketDisconnect:
        if websocket in connected_clients:
            connected_clients.remove(websocket)
