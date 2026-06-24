# KNIME Live Dashboard

A real-time dashboard that receives metrics from KNIME workflows via HTTP and displays them as live charts and stat cards.

```
KNIME Workflow
  └─ HTTP Request node (POST /api/data)
        └─ FastAPI backend  ←WebSocket→  React dashboard
```

## Quick Start (local)

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

### 3. Docker Compose (both at once)

```bash
docker compose up --build
# backend  → http://localhost:8000
# frontend → http://localhost:5173
```

---

## Sending Data from KNIME

In KNIME, add an **HTTP Request** node and configure it:

| Field | Value |
|---|---|
| URL | `http://localhost:8000/api/data` |
| Method | `POST` |
| Content-Type | `application/json` |

**Request body:**

```json
{
  "source": "my-workflow",
  "metrics": {
    "accuracy": 0.934,
    "f1_score": 0.921,
    "rows_processed": 12500
  }
}
```

For **periodic sending**, wrap the HTTP Request node inside a **Loop Start / Loop End** pair and add a **Wait** node (or use a Timer Loop) to control the interval.

A Python Script node example is provided in [`knime/send_data_example.py`](knime/send_data_example.py).

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/data` | Ingest a data payload from KNIME |
| `GET` | `/api/data?limit=N` | Fetch last N records (default 200) |
| `DELETE` | `/api/data` | Clear all stored records |
| `GET` | `/health` | Health check |
| `WS` | `/ws` | WebSocket — streams live records to the dashboard |

### Payload schema

```json
{
  "source": "string (optional, default: knime)",
  "metrics": { "key": number_or_string },
  "timestamp": "unix float (optional, auto-filled)"
}
```

The dashboard auto-discovers metric keys and renders a line per numeric metric.
