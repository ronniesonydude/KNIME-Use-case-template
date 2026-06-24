"""
KNIME Python Script node — periodic data sender example.

Paste this into a KNIME "Python Script" node.
Runs once per KNIME execution; wrap in a Loop Start/End to call repeatedly.
"""
import json
import time
import urllib.request

DASHBOARD_URL = "http://localhost:8000/api/data"

# --- Replace with your actual KNIME flow variables / table data ---
payload = {
    "source": "knime-workflow",
    "metrics": {
        "accuracy": 0.934,
        "f1_score": 0.921,
        "rows_processed": 12500,
        "execution_time_s": 3.7,
    },
    # timestamp is optional; server fills it in if omitted
}
# ------------------------------------------------------------------

body = json.dumps(payload).encode()
req = urllib.request.Request(
    DASHBOARD_URL,
    data=body,
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req, timeout=10) as resp:
    result = json.loads(resp.read())

print("Dashboard response:", result)
