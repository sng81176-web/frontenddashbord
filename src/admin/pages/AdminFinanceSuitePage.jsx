import { useMemo, useState, useEffect } from "react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import ConfirmModal from "../../components/ConfirmModal";
import FinanceCharts from "../components/finance/FinanceCharts";
import {
  AccountModal,
  AdvanceModal,
  ExpenseModal,
  IncomeModal,
  ReceivePaymentModal,
  SalaryModal,
} from "../components/finance/FinanceModals";
import {
  CashFlowStatementView,
  FinancialReportsView,
} from "../components/finance/FinanceReportsSection";
import {
  EXPENSE_CATEGORIES,
  INITIAL_ACCOUNTS,
  INITIAL_CLIENT_PROJECTS,
  INITIAL_SALARIES,
  INITIAL_TRANSACTIONS,
  PAYMENT_METHODS,
  computeFinanceMetrics,
  formatINR,
  formatShortDate,
  maskAccountNumber,
  printHtmlReport,
  todayISO,
} from "../components/finance/financeData";

const STORAGE_KEY = "aru_finance_session_v1";

const NAV_TABS = [
  { id: "dashboard", label: "Finance Dashboard" },
  { id: "money_flow", label: "Money Flow" },
  { id: "income", label: "Income Management" },
  { id: "expenses", label: "Expenses Management" },
  { id: "transactions", label: "Transactions" },
  { id: "receive_payments", label: "Receive Payments" },
  { id: "salaries", label: "Salary Management" },
  { id: "advances", label: "Advance Management" },
  { id: "accounts", label: "Cash & Bank Accounts" },
  { id: "cash_flow_statement", label: "Cash Flow Statement" },
  { id: "reports", label: "Financial Reports" },
];

export default function AdminFinanceSuitePage({ onSwitchToBackendLedger }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [toast, setToast] = useState({ type: "", text: "" });

  const loadInitialState = () => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  };
  const cached = useMemo(() => loadInitialState(), []);

  const [accounts, setAccounts] = useState(cached?.accounts || INITIAL_ACCOUNTS);
  const [transactions, setTransactions] = useState(cached?.transactions || INITIAL_TRANSACTIONS);
  const [clientProjects, setClientProjects] = useState(cached?.clientProjects || INITIAL_CLIENT_PROJECTS);
  const [salaries, setSalaries] = useState(cached?.salaries || INITIAL_SALARIES);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accounts, transactions, clientProjects, salaries })
      );
    } catch {
      // ignore quota errors
    }
  }, [accounts, transactions, clientProjects, salaries]);

  const notify = (text, type = "success") => {
    setToast({ type, text });
    setTimeout(() => setToast((p) => (p.text === text ? { type: "", text: "" } : p)), 4000);
  };

  const metrics = useMemo(
    () => computeFinanceMetrics({ accounts, transactions, clientProjects, salaries }),
    [accounts, transactions, clientProjects, salaries]
  );

  // Modals State
  const [accountModal, setAccountModal] = useState({ open: false, mode: "add", data: null });
  const [expenseModal, setExpenseModal] = useState({ open: false, mode: "add", data: null });
  const [incomeModal, setIncomeModal] = useState({ open: false, mode: "add", data: null });
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [salaryModal, setSalaryModal] = useState({ open: false, mode: "add", data: null });
  const [advanceModal, setAdvanceModal] = useState({ open: false, mode: "give", advanceTx: null });
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, kind: "", id: "", label: "" });

  // Expense Filters
  const [expSearch, setExpSearch] = useState("");
  const [expCat, setExpCat] = useState("ALL");
  const [expMethod, setExpMethod] = useState("ALL");
  const [expStatus, setExpStatus] = useState("ALL");
  const [expPaidBy, setExpPaidBy] = useState("ALL");
  const [expStart, setExpStart] = useState("");
  const [expEnd, setExpEnd] = useState("");

  // Unified Transactions Filters & Pagination
  const [txSearch, setTxSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState("ALL");
  const [txSortAsc, setTxSortAsc] = useState(false);
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 8;

  // CRUD Handlers
  const handleSaveAccount = (data) => {
    if (data.id) {
      setAccounts((prev) => prev.map((a) => (a.id === data.id ? data : a)));
      notify(`Account "${data.accountName}" updated.`);
    } else {
      const next = { ...data, id: `ACC-${Math.floor(100 + Math.random() * 899)}`, isDemo: false };
      setAccounts((prev) => [...prev, next]);
      notify(`Account "${data.accountName}" added.`);
    }
    setAccountModal({ open: false, mode: "add", data: null });
  };

  const handleSaveExpense = (data) => {
    if (data.id) {
      setTransactions((prev) => prev.map((t) => (t.id === data.id ? { ...t, ...data } : t)));
      notify(`Expense "${data.title}" updated.`);
    } else {
      const next = {
        ...data,
        id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
        type: "Expense",
        direction: "OUT",
        isDemo: false,
      };
      setTransactions((prev) => [next, ...prev]);
      notify(`Expense "${data.title}" recorded (${formatINR(data.amount)}).`);
    }
    setExpenseModal({ open: false, mode: "add", data: null });
  };

  const handleSaveIncome = (data) => {
    if (data.id) {
      setTransactions((prev) => prev.map((t) => (t.id === data.id ? { ...t, ...data } : t)));
      notify(`Income "${data.party}" updated.`);
    } else {
      const next = {
        ...data,
        id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
        type: "Income",
        direction: "IN",
        isDemo: false,
      };
      setTransactions((prev) => [next, ...prev]);
      notify(`Income from "${data.party}" recorded (${formatINR(data.amount)}).`);
    }
    setIncomeModal({ open: false, mode: "add", data: null });
  };

  const handleRecordReceivePayment = (pay) => {
    setClientProjects((prev) =>
      prev.map((p) =>
        p.id === pay.projectId
          ? { ...p, previouslyReceived: Number(p.previouslyReceived || 0) + Number(pay.amount) }
          : p
      )
    );
    const nextTx = {
      id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
      refId: `INC-${Math.floor(1000 + Math.random() * 8999)}`,
      type: "Income",
      direction: "IN",
      title: `Client Payment — ${pay.clientName}`,
      category: "Client Payment",
      party: pay.clientName,
      projectName: pay.projectName,
      invoiceNumber: pay.invoiceNumber,
      amount: pay.amount,
      date: pay.date,
      paymentMethod: pay.paymentMethod,
      reference: pay.reference,
      status: "Completed",
      description: pay.description,
      isDemo: false,
    };
    setTransactions((prev) => [nextTx, ...prev]);
    setReceiveModalOpen(false);
    notify(`Received ${formatINR(pay.amount)} from ${pay.clientName}.`);
  };

  const handleSaveSalary = (sal) => {
    const isEdit = Boolean(sal.id);
    const salId = sal.id || `SAL-${Math.floor(3000 + Math.random() * 6999)}`;
    const record = { ...sal, id: salId };
    if (isEdit) {
      setSalaries((prev) => prev.map((s) => (s.id === salId ? record : s)));
    } else {
      setSalaries((prev) => [record, ...prev]);
    }
    if (sal.status === "Paid") {
      const existingTx = transactions.find((t) => t.refId === salId && t.type === "Salary");
      if (existingTx) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === existingTx.id ? { ...t, amount: sal.netSalary, date: sal.paymentDate, paymentMethod: sal.paymentMethod } : t))
        );
      } else {
        setTransactions((prev) => [
          {
            id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
            refId: salId,
            type: "Salary",
            direction: "OUT",
            title: `Salary — ${sal.employeeName} (${sal.salaryMonth})`,
            category: "Employee Salary",
            party: sal.employeeName,
            employeeId: sal.employeeId,
            amount: sal.netSalary,
            date: sal.paymentDate || todayISO(),
            paymentMethod: sal.paymentMethod,
            status: "Paid",
            description: `Monthly: ${formatINR(sal.monthlySalary)}, Bonus: ${formatINR(sal.bonus)}, Ded: ${formatINR(sal.deductions)}`,
            isDemo: false,
          },
          ...prev,
        ]);
      }
    }
    setSalaryModal({ open: false, mode: "add", data: null });
    notify(`Salary for ${sal.employeeName} saved (${sal.status}).`);
  };

  const handleSaveAdvance = (adv) => {
    if (adv.mode === "recover" && adv.relatedAdvanceId) {
      setTransactions((prev) => {
        const updated = prev.map((t) => {
          if (t.id !== adv.relatedAdvanceId) return t;
          const nextRec = Number(t.recoveredAmount || 0) + Number(adv.amount);
          return {
            ...t,
            recoveredAmount: nextRec,
            status: nextRec >= Number(t.amount || 0) ? "Recovered" : "Partially Recovered",
          };
        });
        const recTx = {
          id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
          refId: `ADVR-${Math.floor(5000 + Math.random() * 4999)}`,
          type: "Advance Recovery",
          direction: "IN",
          title: `Advance Recovery — ${adv.party}`,
          category: "Advance Recovery",
          party: adv.party,
          relatedAdvanceId: adv.relatedAdvanceId,
          amount: adv.amount,
          date: adv.date,
          paymentMethod: adv.paymentMethod,
          status: "Completed",
          description: adv.notes,
          isDemo: false,
        };
        return [recTx, ...updated];
      });
      notify(`Recovered ${formatINR(adv.amount)} from ${adv.party}.`);
    } else {
      const next = {
        id: `TXN-${Math.floor(1000 + Math.random() * 8999)}`,
        refId: `ADV-${Math.floor(4000 + Math.random() * 5999)}`,
        type: "Advance Given",
        direction: "OUT",
        title: `Advance to ${adv.party}`,
        category: "Employee Advances",
        party: adv.party,
        reason: adv.reason,
        expectedRecoveryDate: adv.expectedRecoveryDate,
        amount: adv.amount,
        recoveredAmount: 0,
        date: adv.date,
        paymentMethod: adv.paymentMethod,
        status: "Pending Recovery",
        description: adv.notes || adv.reason,
        isDemo: false,
      };
      setTransactions((prev) => [next, ...prev]);
      notify(`Advance of ${formatINR(adv.amount)} given to ${adv.party}.`);
    }
    setAdvanceModal({ open: false, mode: "give", advanceTx: null });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirm.kind === "TXN") {
      setTransactions((prev) => prev.filter((t) => t.id !== deleteConfirm.id));
      notify(`Deleted "${deleteConfirm.label}".`);
    } else if (deleteConfirm.kind === "ACC") {
      setAccounts((prev) => prev.filter((a) => a.id !== deleteConfirm.id));
      notify(`Removed account "${deleteConfirm.label}".`);
    } else if (deleteConfirm.kind === "SAL") {
      setSalaries((prev) => prev.filter((s) => s.id !== deleteConfirm.id));
      notify(`Removed salary record "${deleteConfirm.label}".`);
    }
    setDeleteConfirm({ open: false, kind: "", id: "", label: "" });
  };

  // Derived lists
  const expenseList = useMemo(() => {
    return transactions.filter((t) => {
      if (t.type !== "Expense") return false;
      if (expCat !== "ALL" && t.category !== expCat) return false;
      if (expMethod !== "ALL" && t.paymentMethod !== expMethod) return false;
      if (expStatus !== "ALL" && t.status !== expStatus) return false;
      if (expPaidBy !== "ALL" && t.paidBy !== expPaidBy) return false;
      if (expStart && t.date < expStart) return false;
      if (expEnd && t.date > expEnd) return false;
      if (expSearch) {
        const q = expSearch.toLowerCase();
        const hay = `${t.refId} ${t.title} ${t.category} ${t.vendorName || ""} ${t.paidBy || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, expCat, expMethod, expStatus, expPaidBy, expStart, expEnd, expSearch]);

  const incomeList = useMemo(() => transactions.filter((t) => t.type === "Income"), [transactions]);
  const advanceList = useMemo(() => transactions.filter((t) => t.type === "Advance Given"), [transactions]);
  const paidByOptions = useMemo(
    () => Array.from(new Set(transactions.filter((t) => t.type === "Expense" && t.paidBy).map((t) => t.paidBy))),
    [transactions]
  );

  const unifiedFilteredTx = useMemo(() => {
    const list = transactions.filter((t) => {
      if (txTypeFilter !== "ALL" && t.type !== txTypeFilter) return false;
      if (txSearch) {
        const q = txSearch.toLowerCase();
        const hay = `${t.id} ${t.refId || ""} ${t.title} ${t.party || ""} ${t.category} ${t.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      txSortAsc ? String(a.date).localeCompare(String(b.date)) : String(b.date).localeCompare(String(a.date))
    );
  }, [transactions, txTypeFilter, txSearch, txSortAsc]);

  const txTotalPages = Math.max(1, Math.ceil(unifiedFilteredTx.length / txPageSize));
  const pagedTx = unifiedFilteredTx.slice((txPage - 1) * txPageSize, txPage * txPageSize);

  return (
    <AdminAppLayout
      title="Finance & Accounts"
      subtitle="Unified view of income, expenses, salaries, advances, cash & bank balances, and money flow."
      headerActions={
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: "4px 10px",
              borderRadius: 999,
              background: "#FEF3C7",
              color: "#92400E",
              border: "1px solid #FDE68A",
            }}
          >
            Frontend Session Ledger (Demo + Local State)
          </span>
          {onSwitchToBackendLedger && (
            <button type="button" className="btn btn-secondary" onClick={onSwitchToBackendLedger}>
              Live Backend Ledger
            </button>
          )}
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {toast.text && (
          <div className={`alert ${toast.type === "error" ? "alert-error" : "alert-success"}`}>
            {toast.text}
          </div>
        )}

        {/* Top 11-Section Navigation Pills */}
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            background: "#FFFFFF",
            border: "1px solid #E9E1D0",
            borderRadius: 12,
            padding: 8,
          }}
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "7px 13px",
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  border: active ? "1px solid #A77B16" : "1px solid transparent",
                  background: active ? "#C49A32" : "transparent",
                  color: active ? "#FFFFFF" : "#475569",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 1. FINANCE DASHBOARD */}
        {activeTab === "dashboard" && (
          <>
            {accounts.length === 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  background: "#FEF3C7",
                  border: "1px solid #F59E0B",
                  borderRadius: 12,
                  padding: "14px 18px",
                }}
              >
                <div>
                  <strong style={{ color: "#92400E" }}>Account Setup Required:</strong>{" "}
                  <span style={{ color: "#78350F", fontSize: 13 }}>
                    No Cash or Bank accounts configured yet. Add an account to track opening and available balances.
                  </span>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setAccountModal({ open: true, mode: "add", data: null })}>
                  + Setup Cash / Bank Account
                </button>
              </div>
            )}

            {/* 8 Summary KPI Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
              {[
                { label: "Total Business Funds", value: metrics.totalBusinessFunds, color: "#0F172A" },
                { label: "Total Amount Received", value: metrics.totalAmountReceived, color: "#16A34A" },
                { label: "Total Receivables", value: metrics.totalReceivables, color: "#B45309" },
                { label: "Total Business Expenses", value: metrics.totalBusinessExpenses, color: "#DC2626" },
                { label: "Employee Salaries Paid", value: metrics.employeeSalariesPaid, color: "#DC2626" },
                { label: "Total Advances Given", value: metrics.totalAdvancesGiven, color: "#B45309" },
                { label: "Total Advances Received", value: metrics.totalAdvancesReceived, color: "#16A34A" },
                { label: "Available Cash & Bank Balance", value: metrics.availableBalance, color: "#8A6D1B" },
              ].map((kpi) => (
                <div key={kpi.label} style={cardStyle}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", marginBottom: 6 }}>{kpi.label}</div>
                  <div style={{ fontSize: 21, fontWeight: 800, color: kpi.color }}>{formatINR(kpi.value)}</div>
                </div>
              ))}
            </div>

            {/* Quick Actions + Payment Overview */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
              <div style={cardStyle}>
                <h3 style={secTitleStyle}>Quick Actions</h3>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-primary" onClick={() => setIncomeModal({ open: true, mode: "add", data: null })}>
                    + Add Transaction / Income
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setExpenseModal({ open: true, mode: "add", data: null })}>
                    + Add Expense
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setReceiveModalOpen(true)}>
                    Receive Payment
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setSalaryModal({ open: true, mode: "add", data: null })}>
                    Pay Salary
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setAdvanceModal({ open: true, mode: "give", advanceTx: null })}>
                    Give Advance
                  </button>
                </div>
              </div>

              <div style={cardStyle}>
                <h3 style={secTitleStyle}>Payment Overview</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, fontSize: 13 }}>
                  <div><span style={{ color: "#64748B" }}>Received Today:</span> <strong style={{ color: "#16A34A", display: "block" }}>{formatINR(metrics.paymentsReceivedToday)}</strong></div>
                  <div><span style={{ color: "#64748B" }}>Received This Month:</span> <strong style={{ color: "#16A34A", display: "block" }}>{formatINR(metrics.paymentsReceivedThisMonth)}</strong></div>
                  <div><span style={{ color: "#64748B" }}>Expenses Today:</span> <strong style={{ color: "#DC2626", display: "block" }}>{formatINR(metrics.expensesToday)}</strong></div>
                  <div><span style={{ color: "#64748B" }}>Expenses This Month:</span> <strong style={{ color: "#DC2626", display: "block" }}>{formatINR(metrics.expensesThisMonth)}</strong></div>
                  <div><span style={{ color: "#64748B" }}>Pending Client Payments:</span> <strong style={{ color: "#B45309", display: "block" }}>{formatINR(metrics.totalReceivables)}</strong></div>
                </div>
              </div>
            </div>

            <FinanceCharts transactions={transactions} />

            {/* Recent Transactions */}
            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ ...secTitleStyle, margin: 0 }}>Recent Transactions</h3>
                <button type="button" className="btn btn-secondary" onClick={() => setActiveTab("transactions")}>
                  View All ({transactions.length}) →
                </button>
              </div>
              <TransactionTable
                rows={transactions.slice(0, 6)}
                onView={(t) => (t.type === "Expense" ? setExpenseModal({ open: true, mode: "view", data: t }) : setIncomeModal({ open: true, mode: "view", data: t }))}
                onDelete={(t) => setDeleteConfirm({ open: true, kind: "TXN", id: t.id, label: t.title })}
              />
            </div>
          </>
        )}

        {/* 2. MONEY FLOW */}
        {activeTab === "money_flow" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
              <div style={cardStyle}><div style={kpiLabel}>Opening Balance</div><div style={kpiVal}>{formatINR(metrics.openingBalance)}</div></div>
              <div style={cardStyle}><div style={kpiLabel}>Total Money In</div><div style={{ ...kpiVal, color: "#16A34A" }}>{formatINR(metrics.totalMoneyIn)}</div></div>
              <div style={cardStyle}><div style={kpiLabel}>Total Money Out</div><div style={{ ...kpiVal, color: "#DC2626" }}>{formatINR(metrics.totalMoneyOut)}</div></div>
              <div style={cardStyle}><div style={kpiLabel}>Net Cash Flow</div><div style={{ ...kpiVal, color: metrics.netCashFlow >= 0 ? "#16A34A" : "#DC2626" }}>{formatINR(metrics.netCashFlow)}</div></div>
              <div style={cardStyle}><div style={kpiLabel}>Closing Balance</div><div style={{ ...kpiVal, color: "#8A6D1B" }}>{formatINR(metrics.closingBalance)}</div></div>
            </div>
            <FinanceCharts transactions={transactions} />
          </div>
        )}

        {/* 3. INCOME MANAGEMENT */}
        {activeTab === "income" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ ...secTitleStyle, margin: 0 }}>Income Management ({incomeList.length})</h3>
              <button type="button" className="btn btn-primary" onClick={() => setIncomeModal({ open: true, mode: "add", data: null })}>
                + Add Income
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Income ID</th>
                    <th style={thStyle}>Client</th>
                    <th style={thStyle}>Project</th>
                    <th style={thStyle}>Invoice #</th>
                    <th style={thStyle}>Amount</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Method</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {incomeList.map((inc) => (
                    <tr key={inc.id} style={trStyle}>
                      <td style={tdStyle}>{inc.refId || inc.id}</td>
                      <td style={tdStyle}><strong>{inc.party}</strong></td>
                      <td style={tdStyle}>{inc.projectName || "—"}</td>
                      <td style={tdStyle}>{inc.invoiceNumber || "—"}</td>
                      <td style={{ ...tdStyle, color: "#16A34A", fontWeight: 700 }}>{formatINR(inc.amount)}</td>
                      <td style={tdStyle}>{formatShortDate(inc.date)}</td>
                      <td style={tdStyle}>{inc.paymentMethod}</td>
                      <td style={tdStyle}><span style={badgeStyle("#DCFCE7", "#166534")}>{inc.status}</span></td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIncomeModal({ open: true, mode: "view", data: inc })}>View</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIncomeModal({ open: true, mode: "edit", data: inc })}>Edit</button>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ color: "#DC2626" }} onClick={() => setDeleteConfirm({ open: true, kind: "TXN", id: inc.id, label: inc.title })}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. EXPENSES MANAGEMENT */}
        {activeTab === "expenses" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <h3 style={{ ...secTitleStyle, margin: 0 }}>Expenses Management ({expenseList.length})</h3>
              <button type="button" className="btn btn-primary" onClick={() => setExpenseModal({ open: true, mode: "add", data: null })}>
                + Add Expense
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginBottom: 14 }}>
              <input className="form-control" placeholder="Search expense..." value={expSearch} onChange={(e) => setExpSearch(e.target.value)} />
              <select className="form-control" value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                <option value="ALL">All Categories</option>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="form-control" value={expMethod} onChange={(e) => setExpMethod(e.target.value)}>
                <option value="ALL">All Methods</option>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <select className="form-control" value={expPaidBy} onChange={(e) => setExpPaidBy(e.target.value)}>
                <option value="ALL">All Employees</option>
                {paidByOptions.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select className="form-control" value={expStatus} onChange={(e) => setExpStatus(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
              <input type="date" className="form-control" value={expStart} onChange={(e) => setExpStart(e.target.value)} title="From Date" />
              <input type="date" className="form-control" value={expEnd} onChange={(e) => setExpEnd(e.target.value)} title="To Date" />
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Expense ID</th>
                    <th style={thStyle}>Title</th>
                    <th style={thStyle}>Category</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Amount</th>
                    <th style={thStyle}>Paid By</th>
                    <th style={thStyle}>Method</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseList.map((exp) => (
                    <tr key={exp.id} style={trStyle}>
                      <td style={tdStyle}>{exp.refId || exp.id}</td>
                      <td style={tdStyle}><strong>{exp.title}</strong></td>
                      <td style={tdStyle}>{exp.category}</td>
                      <td style={tdStyle}>{formatShortDate(exp.date)}</td>
                      <td style={{ ...tdStyle, color: "#DC2626", fontWeight: 700 }}>{formatINR(exp.amount)}</td>
                      <td style={tdStyle}>{exp.paidBy || "—"}</td>
                      <td style={tdStyle}>{exp.paymentMethod}</td>
                      <td style={tdStyle}><span style={badgeStyle(exp.status === "Approved" ? "#DCFCE7" : "#FEF3C7", exp.status === "Approved" ? "#166534" : "#92400E")}>{exp.status}</span></td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setExpenseModal({ open: true, mode: "view", data: exp })}>View</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setExpenseModal({ open: true, mode: "edit", data: exp })}>Edit</button>
                          {exp.receiptDataUrl && (
                            <a href={exp.receiptDataUrl} download={exp.receiptName || "receipt"} className="btn btn-secondary btn-sm">Receipt</a>
                          )}
                          <button type="button" className="btn btn-secondary btn-sm" style={{ color: "#DC2626" }} onClick={() => setDeleteConfirm({ open: true, kind: "TXN", id: exp.id, label: exp.title })}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. TRANSACTIONS */}
        {activeTab === "transactions" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <h3 style={{ ...secTitleStyle, margin: 0 }}>Unified Transactions Ledger ({unifiedFilteredTx.length})</h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className="form-control" style={{ width: 200 }} placeholder="Search ID, party, category..." value={txSearch} onChange={(e) => { setTxSearch(e.target.value); setTxPage(1); }} />
                <select className="form-control" style={{ width: 170 }} value={txTypeFilter} onChange={(e) => { setTxTypeFilter(e.target.value); setTxPage(1); }}>
                  <option value="ALL">All Types</option>
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                  <option value="Salary">Salary</option>
                  <option value="Advance Given">Advance Given</option>
                  <option value="Advance Recovery">Advance Recovery</option>
                  <option value="Refund">Refund</option>
                  <option value="Transfer">Transfer</option>
                </select>
                <button type="button" className="btn btn-secondary" onClick={() => setTxSortAsc((s) => !s)}>
                  Sort Date {txSortAsc ? "↑" : "↓"}
                </button>
              </div>
            </div>
            <TransactionTable
              rows={pagedTx}
              onView={(t) => (t.type === "Expense" ? setExpenseModal({ open: true, mode: "view", data: t }) : setIncomeModal({ open: true, mode: "view", data: t }))}
              onDelete={(t) => setDeleteConfirm({ open: true, kind: "TXN", id: t.id, label: t.title })}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 12 }}>
              <span>Page {txPage} of {txTotalPages}</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={txPage <= 1} onClick={() => setTxPage((p) => p - 1)}>Prev</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={txPage >= txTotalPages} onClick={() => setTxPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </div>
        )}

        {/* 6. RECEIVE PAYMENTS */}
        {activeTab === "receive_payments" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ ...secTitleStyle, margin: 0 }}>Client Projects &amp; Receivables</h3>
              <button type="button" className="btn btn-primary" onClick={() => setReceiveModalOpen(true)}>
                + Receive Payment
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Invoice #</th>
                    <th style={thStyle}>Client</th>
                    <th style={thStyle}>Project</th>
                    <th style={thStyle}>Total Amount</th>
                    <th style={thStyle}>Previously Received</th>
                    <th style={thStyle}>Remaining Amount</th>
                    <th style={thStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {clientProjects.map((p) => {
                    const rem = Math.max(0, Number(p.totalAmount) - Number(p.previouslyReceived));
                    return (
                      <tr key={p.id} style={trStyle}>
                        <td style={tdStyle}>{p.invoiceNumber}</td>
                        <td style={tdStyle}><strong>{p.clientName}</strong></td>
                        <td style={tdStyle}>{p.projectName}</td>
                        <td style={tdStyle}>{formatINR(p.totalAmount)}</td>
                        <td style={{ ...tdStyle, color: "#16A34A", fontWeight: 700 }}>{formatINR(p.previouslyReceived)}</td>
                        <td style={{ ...tdStyle, color: "#B45309", fontWeight: 700 }}>{formatINR(rem)}</td>
                        <td style={tdStyle}>
                          <button type="button" className="btn btn-primary btn-sm" disabled={rem <= 0} onClick={() => setReceiveModalOpen(true)}>
                            {rem <= 0 ? "Settled" : "Receive"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. SALARY MANAGEMENT */}
        {activeTab === "salaries" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3 style={{ ...secTitleStyle, margin: 0 }}>Employee Salary Management</h3>
                <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
                  Paid: <strong style={{ color: "#16A34A" }}>{formatINR(metrics.employeeSalariesPaid)}</strong> • Pending:{" "}
                  <strong style={{ color: "#B45309" }}>{formatINR(metrics.pendingSalaries)}</strong>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setSalaryModal({ open: true, mode: "add", data: null })}>
                + Add / Pay Salary
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Employee</th>
                    <th style={thStyle}>Emp ID</th>
                    <th style={thStyle}>Month</th>
                    <th style={thStyle}>Monthly</th>
                    <th style={thStyle}>Bonus</th>
                    <th style={thStyle}>Deductions</th>
                    <th style={thStyle}>Net Salary</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {salaries.map((s) => (
                    <tr key={s.id} style={trStyle}>
                      <td style={tdStyle}><strong>{s.employeeName}</strong></td>
                      <td style={tdStyle}>{s.employeeId}</td>
                      <td style={tdStyle}>{s.salaryMonth}</td>
                      <td style={tdStyle}>{formatINR(s.monthlySalary)}</td>
                      <td style={tdStyle}>{formatINR(s.bonus)}</td>
                      <td style={tdStyle}>{formatINR(s.deductions)}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{formatINR(s.netSalary)}</td>
                      <td style={tdStyle}><span style={badgeStyle(s.status === "Paid" ? "#DCFCE7" : "#FEF3C7", s.status === "Paid" ? "#166534" : "#92400E")}>{s.status}</span></td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSalaryModal({ open: true, mode: "edit", data: s })}>
                            {s.status === "Paid" ? "Edit" : "Pay / Edit"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              printHtmlReport(
                                `Salary Slip — ${s.employeeName}`,
                                `Salary Month: ${s.salaryMonth}`,
                                ["Employee", "ID", "Monthly", "Bonus", "Deductions", "Net Salary", "Status"],
                                [[s.employeeName, s.employeeId, formatINR(s.monthlySalary), formatINR(s.bonus), formatINR(s.deductions), formatINR(s.netSalary), s.status]]
                              )
                            }
                          >
                            Slip PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 8. ADVANCE MANAGEMENT */}
        {activeTab === "advances" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3 style={{ ...secTitleStyle, margin: 0 }}>Employee &amp; Vendor Advance Management</h3>
                <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
                  Given: <strong>{formatINR(metrics.totalAdvancesGiven)}</strong> • Recovered:{" "}
                  <strong style={{ color: "#16A34A" }}>{formatINR(metrics.totalAdvancesReceived)}</strong> • Remaining:{" "}
                  <strong style={{ color: "#DC2626" }}>{formatINR(metrics.remainingRecoverableAdvance)}</strong>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setAdvanceModal({ open: true, mode: "give", advanceTx: null })}>
                + Give Advance
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Advance ID</th>
                    <th style={thStyle}>Employee / Vendor</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Reason</th>
                    <th style={thStyle}>Given</th>
                    <th style={thStyle}>Recovered</th>
                    <th style={thStyle}>Remaining</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {advanceList.map((a) => {
                    const rem = Math.max(0, Number(a.amount) - Number(a.recoveredAmount || 0));
                    return (
                      <tr key={a.id} style={trStyle}>
                        <td style={tdStyle}>{a.refId || a.id}</td>
                        <td style={tdStyle}><strong>{a.party}</strong></td>
                        <td style={tdStyle}>{formatShortDate(a.date)}</td>
                        <td style={tdStyle}>{a.reason || a.description || "—"}</td>
                        <td style={tdStyle}>{formatINR(a.amount)}</td>
                        <td style={{ ...tdStyle, color: "#16A34A", fontWeight: 700 }}>{formatINR(a.recoveredAmount || 0)}</td>
                        <td style={{ ...tdStyle, color: "#DC2626", fontWeight: 700 }}>{formatINR(rem)}</td>
                        <td style={tdStyle}><span style={badgeStyle("#FEF3C7", "#92400E")}>{a.status}</span></td>
                        <td style={tdStyle}>
                          <button type="button" className="btn btn-primary btn-sm" disabled={rem <= 0} onClick={() => setAdvanceModal({ open: true, mode: "recover", advanceTx: a })}>
                            {rem <= 0 ? "Settled" : "Record Recovery"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. CASH & BANK ACCOUNTS */}
        {activeTab === "accounts" && (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ ...secTitleStyle, margin: 0 }}>Cash &amp; Bank Accounts ({accounts.length})</h3>
              <button type="button" className="btn btn-primary" onClick={() => setAccountModal({ open: true, mode: "add", data: null })}>
                + Add Account
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Account Name</th>
                    <th style={thStyle}>Type</th>
                    <th style={thStyle}>Bank Name</th>
                    <th style={thStyle}>Account Number</th>
                    <th style={thStyle}>Opening Balance</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.id} style={trStyle}>
                      <td style={tdStyle}><strong>{acc.accountName}</strong></td>
                      <td style={tdStyle}>{acc.accountType}</td>
                      <td style={tdStyle}>{acc.bankName}</td>
                      <td style={tdStyle}><code>{maskAccountNumber(acc.accountNumber)}</code></td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{formatINR(acc.openingBalance)}</td>
                      <td style={tdStyle}><span style={badgeStyle(acc.status === "Active" ? "#DCFCE7" : "#F1F5F9", acc.status === "Active" ? "#166534" : "#475569")}>{acc.status}</span></td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAccountModal({ open: true, mode: "view", data: acc })}>View</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAccountModal({ open: true, mode: "edit", data: acc })}>Edit</button>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ color: "#DC2626" }} onClick={() => setDeleteConfirm({ open: true, kind: "ACC", id: acc.id, label: acc.accountName })}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 10. CASH FLOW STATEMENT */}
        {activeTab === "cash_flow_statement" && (
          <CashFlowStatementView transactions={transactions} openingBalance={metrics.openingBalance} />
        )}

        {/* 11. FINANCIAL REPORTS */}
        {activeTab === "reports" && (
          <FinancialReportsView transactions={transactions} salaries={salaries} clientProjects={clientProjects} metrics={metrics} />
        )}
      </div>

      {/* Modals */}
      <AccountModal open={accountModal.open} mode={accountModal.mode} initialData={accountModal.data} onClose={() => setAccountModal({ open: false, mode: "add", data: null })} onSave={handleSaveAccount} />
      <ExpenseModal open={expenseModal.open} mode={expenseModal.mode} initialData={expenseModal.data} accounts={accounts} onClose={() => setExpenseModal({ open: false, mode: "add", data: null })} onSave={handleSaveExpense} />
      <IncomeModal open={incomeModal.open} mode={incomeModal.mode} initialData={incomeModal.data} onClose={() => setIncomeModal({ open: false, mode: "add", data: null })} onSave={handleSaveIncome} />
      <ReceivePaymentModal open={receiveModalOpen} clientProjects={clientProjects} transactions={transactions} onClose={() => setReceiveModalOpen(false)} onSave={handleRecordReceivePayment} />
      <SalaryModal open={salaryModal.open} mode={salaryModal.mode} initialData={salaryModal.data} onClose={() => setSalaryModal({ open: false, mode: "add", data: null })} onSave={handleSaveSalary} />
      <AdvanceModal open={advanceModal.open} mode={advanceModal.mode} advanceTx={advanceModal.advanceTx} onClose={() => setAdvanceModal({ open: false, mode: "give", advanceTx: null })} onSave={handleSaveAdvance} />

      <ConfirmModal
        isOpen={deleteConfirm.open}
        title="Confirm Delete"
        message={`Are you sure you want to delete "${deleteConfirm.label}"?`}
        confirmText="Yes, Delete"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirm({ open: false, kind: "", id: "", label: "" })}
      />
    </AdminAppLayout>
  );
}

function TransactionTable({ rows, onView, onDelete }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={tableStyle}>
        <thead>
          <tr style={theadRowStyle}>
            <th style={thStyle}>Transaction ID</th>
            <th style={thStyle}>Date</th>
            <th style={thStyle}>Type</th>
            <th style={thStyle}>Description</th>
            <th style={thStyle}>Party</th>
            <th style={thStyle}>Category</th>
            <th style={thStyle}>Amount</th>
            <th style={thStyle}>Method</th>
            <th style={thStyle}>Status</th>
            <th style={thStyle}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={10} style={{ padding: 20, textAlign: "center", color: "#64748B" }}>No transactions match your filters.</td></tr>
          ) : (
            rows.map((tx) => {
              const isIn = tx.direction === "IN";
              return (
                <tr key={tx.id} style={trStyle}>
                  <td style={tdStyle}>{tx.id}</td>
                  <td style={tdStyle}>{formatShortDate(tx.date)}</td>
                  <td style={tdStyle}>
                    <span style={badgeStyle(isIn ? "#DCFCE7" : "#FEE2E2", isIn ? "#166534" : "#991B1B")}>
                      {isIn ? "▲ " : "▼ "}{tx.type}
                    </span>
                  </td>
                  <td style={tdStyle}><strong>{tx.title}</strong></td>
                  <td style={tdStyle}>{tx.party || "—"}</td>
                  <td style={tdStyle}>{tx.category}</td>
                  <td style={{ ...tdStyle, fontWeight: 800, color: isIn ? "#16A34A" : "#DC2626" }}>
                    {isIn ? "+" : "-"}{formatINR(tx.amount)}
                  </td>
                  <td style={tdStyle}>{tx.paymentMethod}</td>
                  <td style={tdStyle}>{tx.status}</td>
                  <td style={tdStyle}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onView(tx)}>View</button>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ color: "#DC2626" }} onClick={() => onDelete(tx)}>Delete</button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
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

const secTitleStyle = { margin: "0 0 12px", fontSize: 16, fontWeight: 800, color: "#0F172A" };
const kpiLabel = { fontSize: 12, fontWeight: 700, color: "#64748B", marginBottom: 6 };
const kpiVal = { fontSize: 20, fontWeight: 800, color: "#0F172A" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: 13 };
const theadRowStyle = { background: "#FBF7EE", color: "#8A6D1B" };
const thStyle = { padding: "10px 12px", textAlign: "left", fontSize: 12, fontWeight: 700, borderBottom: "1px solid #E9E1D0", whiteSpace: "nowrap" };
const tdStyle = { padding: "10px 12px", color: "#0F172A", whiteSpace: "nowrap" };
const trStyle = { borderBottom: "1px solid #F1ECE1" };
const badgeStyle = (bg, color) => ({
  display: "inline-block",
  padding: "3px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  background: bg,
  color,
});
