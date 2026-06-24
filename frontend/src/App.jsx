import { useEffect, useRef, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const COLORS = [
  "#6366f1", "#10b981", "#f59e0b", "#ef4444",
  "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6",
];

function formatTs(ts) {
  return new Date(ts * 1000).toLocaleTimeString();
}

function flatten(record) {
  const out = { time: formatTs(record.timestamp), _ts: record.timestamp };
  for (const [k, v] of Object.entries(record.metrics)) {
    if (typeof v === "number") out[k] = v;
  }
  return out;
}

export default function App() {
  const [points, setPoints] = useState([]);
  const [metricKeys, setMetricKeys] = useState([]);
  const [status, setStatus] = useState("connecting");
  const [lastRecord, setLastRecord] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => setStatus("connected");
      ws.onclose = () => {
        setStatus("reconnecting");
        setTimeout(connect, 3000);
      };
      ws.onerror = () => ws.close();

      ws.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);

        if (msg.type === "history") {
          const flat = msg.data.map(flatten);
          setPoints(flat);
          const keys = new Set(flat.flatMap((p) => Object.keys(p).filter((k) => k !== "time" && k !== "_ts")));
          setMetricKeys([...keys]);
          if (msg.data.length) setLastRecord(msg.data[msg.data.length - 1]);
          return;
        }

        const flat = flatten(msg);
        setLastRecord(msg);
        setPoints((prev) => [...prev, flat].slice(-200));
        setMetricKeys((prev) => {
          const newKeys = Object.keys(flat).filter((k) => k !== "time" && k !== "_ts");
          return [...new Set([...prev, ...newKeys])];
        });
      };
    }

    connect();
    return () => wsRef.current?.close();
  }, []);

  const statusColor = { connected: "#10b981", reconnecting: "#f59e0b", connecting: "#6366f1" }[status] || "#6b7280";

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "#e2e8f0", fontFamily: "system-ui, sans-serif", padding: "24px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 32 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, color: "#f8fafc" }}>KNIME Live Dashboard</h1>
          <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: 13 }}>Real-time metrics streamed from KNIME workflows</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: statusColor, display: "inline-block" }} />
          <span style={{ fontSize: 13, color: "#94a3b8", textTransform: "capitalize" }}>{status}</span>
        </div>
      </div>

      {lastRecord && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 16, marginBottom: 32 }}>
          {Object.entries(lastRecord.metrics).map(([k, v], i) => (
            <StatCard key={k} label={k} value={v} color={COLORS[i % COLORS.length]} />
          ))}
        </div>
      )}

      <div style={{ background: "#1e293b", borderRadius: 12, padding: "24px 16px", marginBottom: 32 }}>
        <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600, color: "#f1f5f9" }}>Metric Trends</h2>
        {points.length === 0 ? <Empty /> : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={points} margin={{ top: 4, right: 24, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#e2e8f0" }} labelStyle={{ color: "#94a3b8" }} />
              <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
              {metricKeys.map((k, i) => (
                <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24 }}>
        <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600, color: "#f1f5f9" }}>Recent Payloads</h2>
        {points.length === 0 ? <Empty /> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ color: "#64748b", textAlign: "left" }}>
                  <th style={thStyle}>Time</th>
                  {metricKeys.map((k) => <th key={k} style={thStyle}>{k}</th>)}
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().slice(0, 20).map((p, i) => (
                  <tr key={i} style={{ borderTop: "1px solid #334155" }}>
                    <td style={tdStyle}>{p.time}</td>
                    {metricKeys.map((k) => <td key={k} style={tdStyle}>{p[k] ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ background: "#1e293b", borderRadius: 12, padding: 20, borderLeft: "4px solid #6366f1" }}>
        <p style={{ margin: 0, fontWeight: 600, color: "#a5b4fc", fontSize: 13 }}>KNIME HTTP Request node — POST endpoint</p>
        <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 12, fontFamily: "monospace", whiteSpace: "pre" }}>
{`POST ${API_URL}/api/data
Content-Type: application/json

{
  "source": "my-workflow",
  "metrics": { "accuracy": 0.92, "rows_processed": 1500 }
}`}
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={{ background: "#0f172a", borderRadius: 10, padding: "16px 20px", borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: "#f8fafc" }}>
        {typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 4 }) : String(value)}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div style={{ textAlign: "center", padding: "40px 0", color: "#475569" }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>📡</div>
      <div>Waiting for data from KNIME...</div>
    </div>
  );
}

const thStyle = { padding: "8px 12px", fontWeight: 600, fontSize: 12 };
const tdStyle = { padding: "8px 12px", color: "#cbd5e1" };
