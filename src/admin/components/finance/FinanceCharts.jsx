import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatINR } from "./financeData";

const CHART_COLORS = ["#16A34A", "#DC2626", "#C49A32", "#0284C7", "#7C3AED", "#EA580C", "#0D9488"];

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

  const monthlyData = useMemo(() => {
    const map = {};
    for (const tx of filteredTx) {
      const m = String(tx.date || "").slice(0, 7) || "Unknown";
      if (!map[m]) map[m] = { month: m, income: 0, expense: 0, net: 0 };
      const amt = Number(tx.amount || 0);
      if (tx.direction === "IN") map[m].income += amt;
      else map[m].expense += amt;
      map[m].net = map[m].income - map[m].expense;
    }
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [filteredTx]);

  const flowSplit = useMemo(() => {
    let inAmt = 0;
    let outAmt = 0;
    for (const tx of filteredTx) {
      if (tx.direction === "IN") inAmt += Number(tx.amount || 0);
      else outAmt += Number(tx.amount || 0);
    }
    return [
      { name: "Money In", value: inAmt, color: "#16A34A" },
      { name: "Money Out", value: outAmt, color: "#DC2626" },
    ];
  }, [filteredTx]);

  const categoryExpenses = useMemo(() => {
    const map = {};
    for (const tx of filteredTx) {
      if (tx.direction !== "OUT") continue;
      const cat = tx.category || "Other Expenses";
      map[cat] = (map[cat] || 0) + Number(tx.amount || 0);
    }
    return Object.entries(map)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 7);
  }, [filteredTx]);

  const paymentMethods = useMemo(() => {
    const map = {};
    for (const tx of filteredTx) {
      const m = tx.paymentMethod || "Other";
      map[m] = (map[m] || 0) + Number(tx.amount || 0);
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredTx]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Filter Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          background: "#FFFFFF",
          border: "1px solid #E9E1D0",
          borderRadius: 12,
          padding: "12px 16px",
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 14, color: "#0F172A" }}>
          Money Flow &amp; Analytics ({filteredTx.length} transactions)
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
                style={{ width: 135, padding: "4px 8px", fontSize: 12 }}
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 135, padding: "4px 8px", fontSize: 12 }}
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </>
          )}
        </div>
      </div>

      {/* Charts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        {/* 1. Monthly Income vs Expenses */}
        <div style={cardStyle}>
          <h4 style={titleStyle}>Monthly Income vs Expenses</h4>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1ECE1" />
                <XAxis dataKey="month" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
                <Bar dataKey="income" name="Money In" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Money Out" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Cash Flow Trend */}
        <div style={cardStyle}>
          <h4 style={titleStyle}>Cash Flow Trend (Net)</h4>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1ECE1" />
                <XAxis dataKey="month" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
                <Line type="monotone" dataKey="net" name="Net Cash Flow" stroke="#C49A32" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Money In vs Money Out */}
        <div style={cardStyle}>
          <h4 style={titleStyle}>Money In vs Money Out</h4>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={flowSplit} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={82} paddingAngle={3}>
                  {flowSplit.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Category-wise Expenses */}
        <div style={cardStyle}>
          <h4 style={titleStyle}>Category-wise Expenses</h4>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={categoryExpenses} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1ECE1" />
                <XAxis type="number" fontSize={11} />
                <YAxis dataKey="name" type="category" width={115} fontSize={11} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="amount" name="Amount" fill="#DC2626" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Payment Method Distribution */}
        <div style={cardStyle}>
          <h4 style={titleStyle}>Payment Method Distribution</h4>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={paymentMethods} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}>
                  {paymentMethods.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

const cardStyle = {
  background: "#FFFFFF",
  border: "1px solid #E9E1D0",
  borderRadius: 12,
  padding: 16,
  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
};

const titleStyle = {
  margin: "0 0 12px",
  fontSize: 14,
  fontWeight: 700,
  color: "#0F172A",
};
