import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatINR, formatShortDate } from "./financeData";

function formatCompactAxis(v) {
  const n = Number(v || 0);
  if (n === 0) return "0";
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
  if (Math.abs(n) >= 1000) return `₹${Math.round(n / 1000)}k`;
  return `₹${n}`;
}

function formatBarLabel(v) {
  const n = Number(v || 0);
  if (n <= 0) return "";
  if (n >= 100000) return `${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n)}`;
}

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
        padding: "14px 12px",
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
            <span style={pillStyle("#DCFCE7", "#0F172A")}>
              Money In: {formatINR(totalIn)}
            </span>
            <span style={pillStyle("#FEE2E2", "#0F172A")}>
              Money Out: {formatINR(totalOut)}
            </span>
            <span style={pillStyle("#FBF7EE", "#0F172A", "#E9E1D0")}>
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

      {/* Clean Grouped Bar Chart matching ARU Gold / Cream UI */}
      {chartData.length === 0 ? (
        <div style={{ padding: "48px 16px", textAlign: "center", color: "#64748B", fontSize: 13 }}>
          No transaction records found for the selected date range.
        </div>
      ) : (
        <div style={{ width: "100%", height: 290 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 22, right: 4, left: 0, bottom: 0 }} barGap={4} barCategoryGap="12%">
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E9E1D0" />
              <XAxis
                dataKey="label"
                fontSize={12}
                axisLine={false}
                tickLine={false}
                padding={{ left: 0, right: 0 }}
                tick={{ fill: "#0F172A", fontWeight: 500 }}
              />
              <YAxis
                width={42}
                fontSize={11.5}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#0F172A" }}
                tickFormatter={formatCompactAxis}
              />
              <Tooltip
                cursor={{ fill: "rgba(197, 142, 30, 0.06)" }}
                formatter={(value, name) => [formatINR(value), name]}
                contentStyle={{
                  background: "#FFFFFF",
                  border: "1px solid #E9E1D0",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "#0F172A",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6, color: "#0F172A" }} />
              <Bar dataKey="moneyOut" name="Money Out" fill="#E8DFC8" radius={[6, 6, 0, 0]} maxBarSize={52}>
                <LabelList dataKey="moneyOut" position="top" formatter={formatBarLabel} style={{ fill: "#0F172A", fontSize: 11, fontWeight: 600 }} />
              </Bar>
              <Bar dataKey="moneyIn" name="Money In" fill="#C58E1E" radius={[6, 6, 0, 0]} maxBarSize={52}>
                <LabelList dataKey="moneyIn" position="top" formatter={formatBarLabel} style={{ fill: "#0F172A", fontSize: 11, fontWeight: 700 }} />
              </Bar>
            </BarChart>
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
