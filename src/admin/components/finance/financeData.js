// Shared data, constants, calculations, and export helpers for ARU Finance & Accounts (Frontend Session State)

export const EXPENSE_CATEGORIES = [
  "Office Rent",
  "Electricity & Utilities",
  "Employee Salary",
  "Travel & Transportation",
  "Marketing & Advertising",
  "Software & Subscriptions",
  "Office Supplies",
  "Client Meetings",
  "Maintenance & Repairs",
  "Internet & Telephone",
  "Other Expenses",
];

export const INCOME_CATEGORIES = [
  "Project Advance",
  "Client Payment",
  "Final Project Payment",
  "Quotation Payment",
  "Other Income",
];

export const PAYMENT_METHODS = [
  "Bank Transfer",
  "UPI",
  "Cash",
  "Cheque",
  "Credit / Debit Card",
];

export const MONEY_OUT_GROUPS = [
  "Office Expenses",
  "Employee Salaries",
  "Vendor Payments",
  "Employee Advances",
  "Marketing Expenses",
  "Travel Expenses",
  "Software Subscriptions",
  "Maintenance",
  "Other Expenses",
];

export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function maskAccountNumber(num = "") {
  const clean = String(num || "").replace(/\s+/g, "");
  if (!clean) return "—";
  if (clean.length <= 4) return clean;
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function todayISO() {
  return new Date().toISOString().split("T")[0];
}

export function daysAgoISO(days) {
  return new Date(Date.now() - days * 86400000).toISOString().split("T")[0];
}

export const INITIAL_ACCOUNTS = [
  {
    id: "ACC-001",
    accountName: "ARU Operating Current A/C",
    accountType: "Bank Account",
    bankName: "HDFC Bank",
    accountNumber: "50200048193421",
    openingBalance: 450000,
    status: "Active",
    isDemo: true,
  },
  {
    id: "ACC-002",
    accountName: "Noida Office Petty Cash",
    accountType: "Cash Account",
    bankName: "Office Cash Safe",
    accountNumber: "CASH-01",
    openingBalance: 65000,
    status: "Active",
    isDemo: true,
  },
];

export const INITIAL_CLIENT_PROJECTS = [
  {
    id: "PRJ-101",
    clientName: "Harsh Grover",
    projectName: "Bandhav garh colony — Interior Project",
    invoiceNumber: "INV-2026-101",
    totalAmount: 1450000,
    previouslyReceived: 580000,
  },
  {
    id: "PRJ-102",
    clientName: "Rohan Mehta",
    projectName: "Sector 62 Noida — Modular Kitchen & Wardrobes",
    invoiceNumber: "INV-2026-102",
    totalAmount: 820000,
    previouslyReceived: 410000,
  },
  {
    id: "PRJ-103",
    clientName: "Ananya Verma",
    projectName: "Greater Noida West — 3BHK Turnkey",
    invoiceNumber: "INV-2026-103",
    totalAmount: 1920000,
    previouslyReceived: 1200000,
  },
];

export const INITIAL_TRANSACTIONS = [
  {
    id: "TXN-1001",
    refId: "INC-1001",
    type: "Income",
    direction: "IN",
    title: "Project Advance — Harsh Grover",
    category: "Project Advance",
    party: "Harsh Grover",
    projectName: "Bandhav garh colony — Interior Project",
    invoiceNumber: "INV-2026-101",
    amount: 580000,
    date: daysAgoISO(12),
    paymentMethod: "Bank Transfer",
    reference: "UTR982341120",
    paidBy: "Client",
    status: "Completed",
    description: "Initial 40% design & execution advance",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1002",
    refId: "INC-1002",
    type: "Income",
    direction: "IN",
    title: "Quotation Milestone — Rohan Mehta",
    category: "Quotation Payment",
    party: "Rohan Mehta",
    projectName: "Sector 62 Noida — Modular Kitchen & Wardrobes",
    invoiceNumber: "INV-2026-102",
    amount: 410000,
    date: daysAgoISO(5),
    paymentMethod: "UPI",
    reference: "UPI-55219834",
    paidBy: "Client",
    status: "Completed",
    description: "50% production release payment",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1003",
    refId: "INC-1003",
    type: "Income",
    direction: "IN",
    title: "Client Payment Today — Ananya Verma",
    category: "Client Payment",
    party: "Ananya Verma",
    projectName: "Greater Noida West — 3BHK Turnkey",
    invoiceNumber: "INV-2026-103",
    amount: 250000,
    date: todayISO(),
    paymentMethod: "Bank Transfer",
    reference: "NEFT-7741290",
    paidBy: "Client",
    status: "Completed",
    description: "Woodwork completion tranche",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1004",
    refId: "EXP-2001",
    type: "Expense",
    direction: "OUT",
    title: "Noida Studio Office Rent",
    category: "Office Rent",
    moneyOutGroup: "Office Expenses",
    party: "Apex Commercial Estates",
    vendorName: "Apex Commercial Estates",
    paidBy: "ARU Super Admin",
    amount: 65000,
    date: daysAgoISO(10),
    paymentMethod: "Bank Transfer",
    reference: "RENT-DEC-26",
    status: "Approved",
    description: "Monthly studio & showroom rent",
    accountId: "ACC-001",
    receiptName: "Studio_Rent_Receipt.pdf",
    isDemo: true,
  },
  {
    id: "TXN-1005",
    refId: "EXP-2002",
    type: "Expense",
    direction: "OUT",
    title: "Meta & Google Lead Ads",
    category: "Marketing & Advertising",
    moneyOutGroup: "Marketing Expenses",
    party: "Meta Platforms",
    vendorName: "Meta Platforms",
    paidBy: "Preeti Pre-sales",
    amount: 28500,
    date: daysAgoISO(3),
    paymentMethod: "Credit / Debit Card",
    reference: "META-88341",
    status: "Approved",
    description: "Interior lead generation campaign",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1006",
    refId: "EXP-2003",
    type: "Expense",
    direction: "OUT",
    title: "Site Visit Fuel & Cab",
    category: "Travel & Transportation",
    moneyOutGroup: "Travel Expenses",
    party: "Site Supervisors",
    vendorName: "Local Conveyance",
    paidBy: "Amit Supervisor",
    amount: 4200,
    date: todayISO(),
    paymentMethod: "Cash",
    reference: "CASH-VOUCH-18",
    status: "Pending",
    description: "Noida & Greater Noida site inspections",
    accountId: "ACC-002",
    isDemo: true,
  },
  {
    id: "TXN-1007",
    refId: "SAL-3001",
    type: "Salary",
    direction: "OUT",
    title: "December Salary — Preeti Pre-sales",
    category: "Employee Salary",
    moneyOutGroup: "Employee Salaries",
    party: "Preeti Pre-sales",
    employeeId: "EMP003",
    salaryMonth: "2026-12",
    monthlySalary: 42000,
    bonus: 3000,
    deductions: 0,
    amount: 45000,
    date: daysAgoISO(2),
    paymentMethod: "Bank Transfer",
    reference: "SAL-DEC-003",
    paidBy: "ARU Super Admin",
    status: "Paid",
    description: "December 2026 payroll settlement",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1008",
    refId: "ADV-4001",
    type: "Advance Given",
    direction: "OUT",
    title: "Advance to Amit Supervisor",
    category: "Employee Advances",
    moneyOutGroup: "Employee Advances",
    party: "Amit Supervisor",
    reason: "Site hardware urgent purchase",
    expectedRecoveryDate: daysAgoISO(-15),
    amount: 20000,
    recoveredAmount: 8000,
    date: daysAgoISO(6),
    paymentMethod: "UPI",
    reference: "UPI-ADV-901",
    paidBy: "ARU Super Admin",
    status: "Partially Recovered",
    description: "Hardware procurement float",
    accountId: "ACC-001",
    isDemo: true,
  },
  {
    id: "TXN-1009",
    refId: "ADVR-5001",
    type: "Advance Recovery",
    direction: "IN",
    title: "Advance Recovery — Amit Supervisor",
    category: "Advance Recovery",
    party: "Amit Supervisor",
    relatedAdvanceId: "TXN-1008",
    amount: 8000,
    date: daysAgoISO(1),
    paymentMethod: "Cash",
    reference: "REC-ADV-901",
    paidBy: "Amit Supervisor",
    status: "Completed",
    description: "Partial cash return from site float",
    accountId: "ACC-002",
    isDemo: true,
  },
];

export const INITIAL_SALARIES = [
  {
    id: "SAL-3001",
    employeeName: "Preeti Pre-sales",
    employeeId: "EMP003",
    monthlySalary: 42000,
    salaryMonth: "2026-12",
    paymentDate: daysAgoISO(2),
    paymentMethod: "Bank Transfer",
    bonus: 3000,
    deductions: 0,
    netSalary: 45000,
    status: "Paid",
  },
  {
    id: "SAL-3002",
    employeeName: "Riya Designer",
    employeeId: "EMP004",
    monthlySalary: 55000,
    salaryMonth: "2026-12",
    paymentDate: "",
    paymentMethod: "Bank Transfer",
    bonus: 2500,
    deductions: 1500,
    netSalary: 56000,
    status: "Pending",
  },
  {
    id: "SAL-3003",
    employeeName: "Amit Supervisor",
    employeeId: "EMP005",
    monthlySalary: 38000,
    salaryMonth: "2026-12",
    paymentDate: "",
    paymentMethod: "UPI",
    bonus: 0,
    deductions: 1000,
    netSalary: 37000,
    status: "Pending",
  },
];

export function computeFinanceMetrics({ accounts, transactions, clientProjects, salaries }) {
  const openingBalance = accounts.reduce(
    (sum, acc) => sum + Number(acc.openingBalance || 0),
    0
  );

  let totalMoneyIn = 0;
  let totalMoneyOut = 0;
  let totalAmountReceived = 0;
  let totalBusinessExpenses = 0;
  let employeeSalariesPaid = 0;
  let totalAdvancesGiven = 0;
  let totalAdvancesReceived = 0;
  let paymentsReceivedToday = 0;
  let paymentsReceivedThisMonth = 0;
  let expensesToday = 0;
  let expensesThisMonth = 0;

  const today = todayISO();
  const currentMonth = today.slice(0, 7);

  for (const tx of transactions) {
    const amt = Number(tx.amount || 0);
    const isToday = tx.date === today;
    const isThisMonth = String(tx.date || "").startsWith(currentMonth);

    if (tx.direction === "IN") {
      totalMoneyIn += amt;
      if (tx.type === "Income") {
        totalAmountReceived += amt;
        if (isToday) paymentsReceivedToday += amt;
        if (isThisMonth) paymentsReceivedThisMonth += amt;
      }
      if (tx.type === "Advance Recovery") {
        totalAdvancesReceived += amt;
      }
    } else {
      totalMoneyOut += amt;
      if (tx.type === "Expense") {
        totalBusinessExpenses += amt;
        if (isToday) expensesToday += amt;
        if (isThisMonth) expensesThisMonth += amt;
      } else if (tx.type === "Salary") {
        employeeSalariesPaid += amt;
      } else if (tx.type === "Advance Given") {
        totalAdvancesGiven += amt;
      }
    }
  }

  const totalReceivables = clientProjects.reduce(
    (sum, p) => sum + Math.max(0, Number(p.totalAmount || 0) - Number(p.previouslyReceived || 0)),
    0
  );

  const netCashFlow = totalMoneyIn - totalMoneyOut;
  const availableBalance = openingBalance + netCashFlow;
  const pendingSalaries = salaries
    .filter((s) => s.status !== "Paid")
    .reduce((sum, s) => sum + Number(s.netSalary || 0), 0);

  return {
    openingBalance,
    totalBusinessFunds: availableBalance,
    totalAmountReceived,
    totalReceivables,
    totalBusinessExpenses,
    employeeSalariesPaid,
    pendingSalaries,
    totalAdvancesGiven,
    totalAdvancesReceived,
    remainingRecoverableAdvance: Math.max(0, totalAdvancesGiven - totalAdvancesReceived),
    availableBalance,
    totalMoneyIn,
    totalMoneyOut,
    netCashFlow,
    closingBalance: availableBalance,
    paymentsReceivedToday,
    paymentsReceivedThisMonth,
    expensesToday,
    expensesThisMonth,
  };
}

export function exportRowsToCSV(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(filename, sheetTitle, headers, rows) {
  const th = headers.map((h) => `<th style="background:#f8f3e6;font-weight:bold;border:1px solid #d4c5a0;padding:6px;">${h}</th>`).join("");
  const trs = rows
    .map(
      (r) =>
        `<tr>${r
          .map((c) => `<td style="border:1px solid #e2e8f0;padding:6px;">${String(c ?? "")}</td>`)
          .join("")}</tr>`
    )
    .join("");
  const html = `<html><head><meta charset="UTF-8"/></head><body><h3>${sheetTitle}</h3><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

export function printHtmlReport(title, subtitle, headers, rows, summaryLines = []) {
  const w = window.open("", "_blank", "width=960,height=720");
  if (!w) return;
  const th = headers.map((h) => `<th>${h}</th>`).join("");
  const trs = rows
    .map((r) => `<tr>${r.map((c) => `<td>${String(c ?? "")}</td>`).join("")}</tr>`)
    .join("");
  const summaryHtml = summaryLines
    .map((s) => `<div class="sum-item"><span>${s.label}:</span> <strong>${s.value}</strong></div>`)
    .join("");
  w.document.write(`<!doctype html><html><head><title>${title}</title><style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
    h1 { margin: 0 0 4px; color: #8A6D1B; font-size: 20px; }
    p { margin: 0 0 16px; color: #64748b; font-size: 12px; }
    .sum { display: flex; gap: 18px; flex-wrap: wrap; background: #FFFDF7; border: 1px solid #E9E1D0; padding: 12px; border-radius: 8px; margin-bottom: 16px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
    th { background: #FBF7EE; color: #8A6D1B; }
  </style></head><body>
    <h1>ARU Home Solutions — ${title}</h1>
    <p>${subtitle} • Generated ${new Date().toLocaleString("en-IN")}</p>
    ${summaryHtml ? `<div class="sum">${summaryHtml}</div>` : ""}
    <table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>
  </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
