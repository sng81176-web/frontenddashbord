import { useMemo, useState } from "react";
import {
  formatINR,
  formatShortDate,
  exportRowsToCSV,
  exportRowsToExcel,
  printHtmlReport,
  todayISO,
} from "./financeData";

export function CashFlowStatementView({ transactions, openingBalance }) {
  const [period, setPeriod] = useState("monthly"); // daily, monthly, yearly
  const [selectedPeriodKey, setSelectedPeriodKey] = useState(() => todayISO().slice(0, 7));

  const periodFiltered = useMemo(() => {
    const today = todayISO();
    const curMonth = today.slice(0, 7);
    const curYear = today.slice(0, 4);
    return transactions.filter((t) => {
      const d = String(t.date || "");
      if (period === "daily") return d === (selectedPeriodKey.length === 10 ? selectedPeriodKey : today);
      if (period === "monthly") return d.startsWith(selectedPeriodKey.length === 7 ? selectedPeriodKey : curMonth);
      return d.startsWith(selectedPeriodKey.length === 4 ? selectedPeriodKey : curYear);
    });
  }, [transactions, period, selectedPeriodKey]);

  const stmt = useMemo(() => {
    let operatingIncome = 0;
    let otherIncome = 0;
    let operatingExpenses = 0;
    let employeeSalaries = 0;
    let vendorPayments = 0;
    let advancesGiven = 0;

    for (const tx of periodFiltered) {
      const amt = Number(tx.amount || 0);
      if (tx.direction === "IN") {
        if (tx.category === "Other Income" || tx.type === "Advance Recovery") otherIncome += amt;
        else operatingIncome += amt;
      } else {
        if (tx.type === "Salary") employeeSalaries += amt;
        else if (tx.type === "Advance Given") advancesGiven += amt;
        else if (tx.vendorName && tx.category === "Vendor Payments") vendorPayments += amt;
        else operatingExpenses += amt;
      }
    }
    const totalIn = operatingIncome + otherIncome;
    const totalOut = operatingExpenses + employeeSalaries + vendorPayments + advancesGiven;
    const net = totalIn - totalOut;
    const closing = Number(openingBalance || 0) + net;
    return {
      opening: Number(openingBalance || 0),
      operatingIncome,
      otherIncome,
      totalIn,
      operatingExpenses,
      employeeSalaries,
      vendorPayments,
      advancesGiven,
      totalOut,
      net,
      closing,
    };
  }, [periodFiltered, openingBalance]);

  const rows = [
    ["Opening Balance", formatINR(stmt.opening), ""],
    ["Operating Income (Client / Project / Quotation)", formatINR(stmt.operatingIncome), "IN"],
    ["Other Income & Advance Recoveries", formatINR(stmt.otherIncome), "IN"],
    ["Total Money In", formatINR(stmt.totalIn), "TOTAL_IN"],
    ["Operating Expenses", formatINR(stmt.operatingExpenses), "OUT"],
    ["Employee Salaries", formatINR(stmt.employeeSalaries), "OUT"],
    ["Vendor Payments", formatINR(stmt.vendorPayments), "OUT"],
    ["Advances Given", formatINR(stmt.advancesGiven), "OUT"],
    ["Total Money Out", formatINR(stmt.totalOut), "TOTAL_OUT"],
    ["Net Cash Flow", formatINR(stmt.net), "NET"],
    ["Closing Balance", formatINR(stmt.closing), "CLOSING"],
  ];

  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Cash Flow Statement</h3>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
            Daily, monthly, and yearly statement dynamically computed from session ledger.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {["daily", "monthly", "yearly"].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPeriod(p);
                const t = todayISO();
                setSelectedPeriodKey(p === "daily" ? t : p === "monthly" ? t.slice(0, 7) : t.slice(0, 4));
              }}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                textTransform: "capitalize",
                border: period === p ? "1px solid #A77B16" : "1px solid #E2E8F0",
                background: period === p ? "#FBF7EE" : "#FFFFFF",
                color: period === p ? "#8A6D1B" : "#475569",
              }}
            >
              {p}
            </button>
          ))}
          {period === "daily" && (
            <input type="date" className="form-control" style={{ width: 145, padding: "4px 8px", fontSize: 12 }} value={selectedPeriodKey} onChange={(e) => setSelectedPeriodKey(e.target.value)} />
          )}
          {period === "monthly" && (
            <input type="month" className="form-control" style={{ width: 145, padding: "4px 8px", fontSize: 12 }} value={selectedPeriodKey} onChange={(e) => setSelectedPeriodKey(e.target.value)} />
          )}
          {period === "yearly" && (
            <input type="number" min="2020" max="2035" className="form-control" style={{ width: 95, padding: "4px 8px", fontSize: 12 }} value={selectedPeriodKey} onChange={(e) => setSelectedPeriodKey(e.target.value)} />
          )}
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ background: "#FBF7EE", color: "#8A6D1B" }}>
            <th style={thStyle}>Line Item</th>
            <th style={{ ...thStyle, textAlign: "right" }}>Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, val, tag]) => {
            const isBold = ["TOTAL_IN", "TOTAL_OUT", "NET", "CLOSING", ""].includes(tag);
            const color =
              tag === "IN" || tag === "TOTAL_IN"
                ? "#16A34A"
                : tag === "OUT" || tag === "TOTAL_OUT"
                  ? "#DC2626"
                  : tag === "NET"
                    ? stmt.net >= 0 ? "#16A34A" : "#DC2626"
                    : "#0F172A";
            return (
              <tr key={label} style={{ borderBottom: "1px solid #F1ECE1", background: tag === "CLOSING" ? "#FFFDF7" : "transparent" }}>
                <td style={{ padding: "10px 12px", fontWeight: isBold ? 800 : 500 }}>{label}</td>
                <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: isBold ? 800 : 600, color }}>{val}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const REPORT_TYPES = [
  { id: "monthly_income", label: "Monthly Income Report" },
  { id: "monthly_expense", label: "Monthly Expense Report" },
  { id: "annual_summary", label: "Annual Financial Summary" },
  { id: "employee_salary", label: "Employee Salary Report" },
  { id: "client_payment", label: "Client Payment Report" },
  { id: "vendor_payment", label: "Vendor Payment Report" },
  { id: "cash_flow", label: "Cash Flow Report" },
  { id: "outstanding_receivables", label: "Outstanding Receivables Report" },
];

export function FinancialReportsView({ transactions, salaries, clientProjects, metrics }) {
  const [selectedReport, setSelectedReport] = useState("monthly_income");

  const reportPayload = useMemo(() => {
    switch (selectedReport) {
      case "monthly_income": {
        const list = transactions.filter((t) => t.type === "Income");
        return {
          title: "Monthly Income Report",
          headers: ["Income ID", "Date", "Client", "Project", "Category", "Method", "Amount"],
          rows: list.map((t) => [t.refId || t.id, formatShortDate(t.date), t.party, t.projectName || "—", t.category, t.paymentMethod, formatINR(t.amount)]),
        };
      }
      case "monthly_expense": {
        const list = transactions.filter((t) => t.type === "Expense");
        return {
          title: "Monthly Expense Report",
          headers: ["Expense ID", "Date", "Title", "Category", "Paid By", "Status", "Amount"],
          rows: list.map((t) => [t.refId || t.id, formatShortDate(t.date), t.title, t.category, t.paidBy || "—", t.status, formatINR(t.amount)]),
        };
      }
      case "annual_summary":
        return {
          title: "Annual Financial Summary",
          headers: ["Metric", "Amount"],
          rows: [
            ["Opening Balance", formatINR(metrics.openingBalance)],
            ["Total Money In", formatINR(metrics.totalMoneyIn)],
            ["Total Business Expenses", formatINR(metrics.totalBusinessExpenses)],
            ["Employee Salaries Paid", formatINR(metrics.employeeSalariesPaid)],
            ["Total Advances Given", formatINR(metrics.totalAdvancesGiven)],
            ["Total Advances Recovered", formatINR(metrics.totalAdvancesReceived)],
            ["Net Cash Flow", formatINR(metrics.netCashFlow)],
            ["Closing Balance", formatINR(metrics.closingBalance)],
          ],
        };
      case "employee_salary":
        return {
          title: "Employee Salary Report",
          headers: ["Salary ID", "Employee", "Emp ID", "Month", "Base", "Bonus", "Deductions", "Net Salary", "Status"],
          rows: salaries.map((s) => [s.id, s.employeeName, s.employeeId, s.salaryMonth, formatINR(s.monthlySalary), formatINR(s.bonus), formatINR(s.deductions), formatINR(s.netSalary), s.status]),
        };
      case "client_payment": {
        const list = transactions.filter((t) => t.type === "Income");
        return {
          title: "Client Payment Report",
          headers: ["Invoice #", "Client", "Project", "Date", "Method", "Reference", "Amount"],
          rows: list.map((t) => [t.invoiceNumber || "—", t.party, t.projectName || "—", formatShortDate(t.date), t.paymentMethod, t.reference || "—", formatINR(t.amount)]),
        };
      }
      case "vendor_payment": {
        const list = transactions.filter((t) => t.type === "Expense" && (t.vendorName || t.party));
        return {
          title: "Vendor Payment Report",
          headers: ["Expense ID", "Vendor", "Description", "Date", "Method", "Status", "Amount"],
          rows: list.map((t) => [t.refId || t.id, t.vendorName || t.party, t.title, formatShortDate(t.date), t.paymentMethod, t.status, formatINR(t.amount)]),
        };
      }
      case "cash_flow":
        return {
          title: "Cash Flow Report",
          headers: ["Txn ID", "Date", "Type", "Direction", "Party", "Category", "Method", "Amount"],
          rows: transactions.map((t) => [t.id, formatShortDate(t.date), t.type, t.direction, t.party || "—", t.category, t.paymentMethod, formatINR(t.amount)]),
        };
      case "outstanding_receivables":
      default:
        return {
          title: "Outstanding Receivables Report",
          headers: ["Project ID", "Client", "Project", "Invoice #", "Total Value", "Received", "Remaining"],
          rows: clientProjects.map((p) => [
            p.id,
            p.clientName,
            p.projectName,
            p.invoiceNumber,
            formatINR(p.totalAmount),
            formatINR(p.previouslyReceived),
            formatINR(Math.max(0, p.totalAmount - p.previouslyReceived)),
          ]),
        };
    }
  }, [selectedReport, transactions, salaries, clientProjects, metrics]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Financial Reports &amp; Exports</h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
              Select a report and export to CSV, Excel (.xls), or PDF.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-secondary" onClick={() => exportRowsToCSV(selectedReport, reportPayload.headers, reportPayload.rows)}>
              Export CSV
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => exportRowsToExcel(selectedReport, reportPayload.title, reportPayload.headers, reportPayload.rows)}>
              Export Excel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                printHtmlReport(reportPayload.title, "ARU Home Solutions Financial Report", reportPayload.headers, reportPayload.rows, [
                  { label: "Total Money In", value: formatINR(metrics.totalMoneyIn) },
                  { label: "Total Money Out", value: formatINR(metrics.totalMoneyOut) },
                  { label: "Closing Balance", value: formatINR(metrics.closingBalance) },
                ])
              }
            >
              Export PDF
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          {REPORT_TYPES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedReport(r.id)}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                border: selectedReport === r.id ? "1px solid #A77B16" : "1px solid #E2E8F0",
                background: selectedReport === r.id ? "#FBF7EE" : "#FFFFFF",
                color: selectedReport === r.id ? "#8A6D1B" : "#475569",
              }}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#FBF7EE", color: "#8A6D1B" }}>
                {reportPayload.headers.map((h) => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportPayload.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportPayload.headers.length} style={{ padding: 20, textAlign: "center", color: "#64748B" }}>
                    No records available for this report.
                  </td>
                </tr>
              ) : (
                reportPayload.rows.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid #F1ECE1" }}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} style={{ padding: "9px 12px", color: "#0F172A" }}>{cell}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const cardStyle = {
  background: "#FFFFFF",
  border: "1px solid #E9E1D0",
  borderRadius: 12,
  padding: 18,
  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
};

const thStyle = {
  padding: "10px 12px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  borderBottom: "1px solid #E9E1D0",
};
