import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatINR, formatShortDate } from "./financeData";

export default function FinanceCharts({ transactions }) {
  const [range, setRange] = useState("30D");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const filteredTx = useMemo(() => {
    const now = new Date();
    let cutoff = null;
    if (range === "7D") cutoff = new Date(now.getTime() - 7 * 86400000);
    else if (range === "30D") cutoff = new Date(now.getTime() - 30 * 86400000);
    else if (range === "6M") cutoff = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    else if (range === "1Y") cutoff = new Date(now.getFullYear(), 0, 1);

    return transactions.filter((t) => {
      if (!t.date) return true;
      const d = new Date(t.date);
      if (range === "CUSTOM") {
        if (customStart && t.date < customStart) return false;
        if (customEnd && t.date > customEnd) return false;
        return true;
      }
      return cutoff ? d >= cutoff : true;
    });
  }, [transactions, range, customStart, customEnd]);

  const { chartData, totalIn, totalOut, netCashFlow } = useMemo(() => {
    const useDaily = range === "7D" || range === "30D";
    const map = {};
    let inSum = 0;
    let outSum = 0;

    for (const tx of filteredTx) {
      const rawDate = String(tx.date || "");
      const key = useDaily ? (rawDate.slice(0, 10) || "Unknown") : (rawDate.slice(0, 7) || "Unknown");
      const label = useDaily ? formatShortDate(key) : key;
      if (!map[key]) {
        map[key] = { key, label, moneyIn: 0, moneyOut: 0, netCashFlow: 0 };
      }
      const amt = Number(tx.amount || 0);
      if (tx.direction === "IN") {
        map[key].moneyIn += amt;
        inSum += amt;
      } else {
        map[key].moneyOut += amt;
        outSum += amt;
      }
      map[key].netCashFlow = map[key].moneyIn - map[key].moneyOut;
    }

    const sorted = Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
    return {
      chartData: sorted,
      totalIn: inSum,
      totalOut: outSum,
      netCashFlow: inSum - outSum,
    };
  }, [filteredTx, range]);

  return (
    <div
      style={{
        width: "100%",
        background: "#FFFFFF",
        border: "1px solid #E9E1D0",
        borderRadius: 12,
        padding: "16px 18px",
        boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
        boxSizing: "border-box",
      }}
    >
      {/* Single-Frame Header: Title + Inline Totals + Date Filters */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "#0F172A" }}>
              Money Flow &amp; Analytics
            </h3>
            <span style={{ fontSize: 11.5, color: "#64748B" }}>
              {filteredTx.length} transaction(s) in selected period
            </span>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span style={pillStyle("#DCFCE7", "#166534")}>
              Money In: {formatINR(totalIn)}
            </span>
            <span style={pillStyle("#FEE2E2", "#991B1B")}>
              Money Out: {formatINR(totalOut)}
            </span>
            <span style={pillStyle("#FBF7EE", "#8A6D1B", "#E9E1D0")}>
              Net Cash Flow: {formatINR(netCashFlow)}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {[
            { id: "7D", label: "Last 7 Days" },
            { id: "30D", label: "Last 30 Days" },
            { id: "6M", label: "Last 6 Months" },
            { id: "1Y", label: "This Year" },
            { id: "CUSTOM", label: "Custom Range" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              style={{
                padding: "5px 11px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                border: range === opt.id ? "1px solid #A77B16" : "1px solid #E2E8F0",
                background: range === opt.id ? "#FBF7EE" : "#FFFFFF",
                color: range === opt.id ? "#8A6D1B" : "#475569",
              }}
            >
              {opt.label}
            </button>
          ))}
          {range === "CUSTOM" && (
            <>
              <input
                type="date"
                className="form-control"
                style={{ width: 132, padding: "4px 8px", fontSize: 12 }}
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 132, padding: "4px 8px", fontSize: 12 }}
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </>
          )}
        </div>
      </div>

      {/* Unified Combined Chart: Bars (Money In, Money Out) + Line (Net Cash Flow) */}
      {chartData.length === 0 ? (
        <div style={{ padding: "48px 16px", textAlign: "center", color: "#64748B", fontSize: 13 }}>
          No transaction records found for the selected date range.
        </div>
      ) : (
        <div style={{ width: "100%", height: 290 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1ECE1" />
              <XAxis dataKey="label" fontSize={11} tick={{ fill: "#475569" }} />
              <YAxis fontSize={11} tick={{ fill: "#475569" }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
              <Tooltip
                formatter={(value, name) => [formatINR(value), name]}
                contentStyle={{
                  background: "#FFFFFF",
                  border: "1px solid #E9E1D0",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="moneyIn" name="Money In" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Bar dataKey="moneyOut" name="Money Out" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Line
                type="monotone"
                dataKey="netCashFlow"
                name="Net Cash Flow"
                stroke="#C49A32"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#C49A32", strokeWidth: 1.5, stroke: "#FFFFFF" }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function pillStyle(bg, color, borderColor = "transparent") {
  return {
    display: "inline-flex",
    alignItems: "center",
    padding: "4px 10px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    background: bg,
    color,
    border: `1px solid ${borderColor}`,
  };
}
