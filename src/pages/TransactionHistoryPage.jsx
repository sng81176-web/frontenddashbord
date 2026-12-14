import { useEffect, useMemo, useState } from "react";
import AdminLayout from "../layouts/AdminLayout";
import { printTransactionRecordsReport } from "../services/quotationWebPdf";
import {
  createEmployeeAdvance,
  createTransaction,
  deleteTransaction,
  exportTransactions,
  getClientPaymentDetails,
  getClientWiseSummary,
  getEmployeeAdvanceSummary,
  getEmployeePaymentDetails,
  getEmployeesForAdvance,
  getEmployeeWiseSummary,
  getTransactionById,
  getTransactions,
  getTransactionSummary,
  refundTransaction,
  updateAdvanceRecoverySettings,
  updateTransaction,
} from "../services/transactionApi";

function formatINR(val) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function formatDate(dStr) {
  if (!dStr) return "—";
  try {
    return new Date(dStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dStr;
  }
}

export default function TransactionHistoryPage({
  LayoutComponent = AdminLayout,
}) {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [txLimit, setTxLimit] = useState(15);
  const [empSummaryPage, setEmpSummaryPage] = useState(1);
  const [clientSummaryPage, setClientSummaryPage] = useState(1);
  const summaryPageSize = 10;
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [transactionType, setTransactionType] = useState("ALL");
  const [directionTab, setDirectionTab] = useState("ALL");
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState("");
  const [employeeStats, setEmployeeStats] = useState(null);
  const [employeeTotals, setEmployeeTotals] = useState({});
  const [directionCounts, setDirectionCounts] = useState({
    all: 0,
    paid: 0,
    unpaid: 0,
    received: 0,
  });
  const [employeeSummary, setEmployeeSummary] = useState([]);
  const [empSummaryLoading, setEmpSummaryLoading] = useState(false);
  const [selectedEmpDetails, setSelectedEmpDetails] = useState(null);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [empDetailLoading, setEmpDetailLoading] = useState(false);
  const [selectedTxMap, setSelectedTxMap] = useState({});

  const selectedTxList = useMemo(
    () => Object.values(selectedTxMap),
    [selectedTxMap],
  );

  const toggleTxSelection = (tx) => {
    if (!tx?._id) return;
    setSelectedTxMap((prev) => {
      const next = { ...prev };
      if (next[tx._id]) {
        delete next[tx._id];
      } else {
        next[tx._id] = tx;
      }
      return next;
    });
  };

  const allVisibleSelected =
    transactions.length > 0 &&
    transactions.every((tx) => Boolean(selectedTxMap[tx._id]));

  const toggleSelectAllVisible = () => {
    setSelectedTxMap((prev) => {
      const next = { ...prev };
      if (allVisibleSelected) {
        transactions.forEach((tx) => {
          if (tx?._id) delete next[tx._id];
        });
      } else {
        transactions.forEach((tx) => {
          if (tx?._id) next[tx._id] = tx;
        });
      }
      return next;
    });
  };

  const clearTxSelection = () => setSelectedTxMap({});

  const displayedEmployeeSummary = useMemo(() => {
    if (selectedTxList.length === 0) return employeeSummary;

    const groups = new Map();
    for (const tx of selectedTxList) {
      const rawEmpId =
        (typeof tx.employeeId === "object"
          ? tx.employeeId?._id
          : tx.employeeId) ||
        (typeof tx.adminId === "object" ? tx.adminId?._id : tx.adminId) ||
        (typeof tx.userId === "object" ? tx.userId?._id : tx.userId) ||
        "";
      const empName =
        tx.employeeName ||
        (typeof tx.employeeId === "object" ? tx.employeeId?.name : "") ||
        tx.adminName ||
        "Unassigned";
      const empCode =
        (typeof tx.employeeId === "object" ? tx.employeeId?.employeeId : "") ||
        "";
      const key = rawEmpId || `name:${empName}`;

      if (!groups.has(key)) {
        groups.set(key, {
          employeeId: rawEmpId || null,
          employeeCode: empCode,
          employeeName: empName,
          totalTransactions: 0,
          totalPaymentAmount: 0,
          salaryPaid: 0,
          totalAdvancePayments: 0,
          totalPaymentReceived: 0,
          recoverableAmount: 0,
          nonRecoverableAmount: 0,
          refundAmount: 0,
          outstandingAmount: 0,
        });
      }

      const row = groups.get(key);
      const amt = Number(tx.amount || 0);
      const isFailed = tx.status === "Failed" || tx.status === "Cancelled";
      row.totalTransactions += 1;

      if (!isFailed) {
        row.totalPaymentAmount += amt;
        if (tx.transactionType === "Salary Payment") {
          row.salaryPaid += amt;
        }
        if (tx.transactionType === "Advance Payment") {
          row.totalAdvancePayments += amt;
          if (tx.advanceRecoveryType === "RECOVERABLE") {
            row.recoverableAmount += amt;
            if (tx.recoveryStatus !== "RECOVERED") {
              row.outstandingAmount += Math.max(
                0,
                amt - Number(tx.recoveredAmount || 0),
              );
            }
          } else if (tx.advanceRecoveryType === "NON_RECOVERABLE") {
            row.nonRecoverableAmount += amt;
          }
        }
        if (
          ["Completed", "PAID", "Partially Paid"].includes(tx.status) &&
          ["Payment Received", "Quotation Payment", "Invoice Payment"].includes(
            tx.transactionType,
          )
        ) {
          row.totalPaymentReceived += amt;
        }
      }

      if (
        tx.status === "Refunded" ||
        (tx.transactionType === "Refund" &&
          ["Completed", "Refunded"].includes(tx.status))
      ) {
        row.refundAmount += amt;
      }
    }

    return Array.from(groups.values()).sort(
      (a, b) =>
        b.totalPaymentAmount - a.totalPaymentAmount ||
        b.totalTransactions - a.totalTransactions,
    );
  }, [selectedTxList, employeeSummary]);

  const employeeGrandTotals = useMemo(() => {
    return displayedEmployeeSummary.reduce(
      (acc, emp) => {
        acc.totalTransactions += Number(emp.totalTransactions || 0);
        acc.totalPaymentAmount += Number(emp.totalPaymentAmount || 0);
        acc.salaryPaid += Number(emp.salaryPaid || 0);
        acc.totalAdvancePayments += Number(emp.totalAdvancePayments || 0);
        acc.totalPaymentReceived += Number(emp.totalPaymentReceived || 0);
        acc.recoverableAmount += Number(emp.recoverableAmount || 0);
        acc.nonRecoverableAmount += Number(emp.nonRecoverableAmount || 0);
        acc.refundAmount += Number(emp.refundAmount || 0);
        acc.outstandingAmount += Number(emp.outstandingAmount || 0);
        return acc;
      },
      {
        totalTransactions: 0,
        totalPaymentAmount: 0,
        salaryPaid: 0,
        totalAdvancePayments: 0,
        totalPaymentReceived: 0,
        recoverableAmount: 0,
        nonRecoverableAmount: 0,
        refundAmount: 0,
        outstandingAmount: 0,
      },
    );
  }, [displayedEmployeeSummary]);

  const [clientSummary, setClientSummary] = useState([]);
  const [clientSummaryLoading, setClientSummaryLoading] = useState(false);
  const [selectedClientDetails, setSelectedClientDetails] = useState(null);
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientDetailLoading, setClientDetailLoading] = useState(false);

  const displayedClientSummary = useMemo(() => {
    if (selectedTxList.length === 0) return clientSummary;

    const groups = new Map();
    for (const tx of selectedTxList) {
      const rawCustId =
        typeof tx.customerId === "object" ? tx.customerId?._id : tx.customerId;
      const custName =
        tx.customerName ||
        (typeof tx.customerId === "object" ? tx.customerId?.name : "") ||
        "";
      if (!rawCustId && !custName) continue;

      const key = rawCustId ? String(rawCustId) : custName.trim();
      if (!groups.has(key)) {
        groups.set(key, {
          clientKey: key,
          customerId: rawCustId || null,
          clientName: custName || "Client",
          phone: tx.mobileNumber || "",
          totalTransactions: 0,
          totalAmount: 0,
          totalReceived: 0,
          totalAdvances: 0,
          pendingAmount: 0,
          refundAmount: 0,
        });
      }
      const row = groups.get(key);
      const amt = Number(tx.amount || 0);
      const isFailed = tx.status === "Failed" || tx.status === "Cancelled";
      row.totalTransactions += 1;

      if (!isFailed) {
        row.totalAmount += amt;
        if (tx.transactionType === "Advance Payment") {
          row.totalAdvances += amt;
        }
        if (
          ["Completed", "PAID", "Partially Paid", "completed", "paid"].includes(
            tx.status,
          ) &&
          [
            "Payment Received",
            "Quotation Payment",
            "Invoice Payment",
            "Advance Payment",
          ].includes(tx.transactionType)
        ) {
          row.totalReceived += amt;
        }
        if (
          ["Pending", "PENDING", "Partially Paid", "PARTIALLY_PAID"].includes(
            tx.status,
          )
        ) {
          row.pendingAmount +=
            Number(tx.remainingBalance || 0) > 0
              ? Number(tx.remainingBalance)
              : amt;
        }
      }
      if (
        tx.status === "Refunded" ||
        (tx.transactionType === "Refund" &&
          ["Completed", "Refunded"].includes(tx.status))
      ) {
        row.refundAmount += amt;
      }
    }

    return Array.from(groups.values()).sort(
      (a, b) =>
        b.totalAmount - a.totalAmount ||
        b.totalTransactions - a.totalTransactions,
    );
  }, [selectedTxList, clientSummary]);

  const clientGrandTotals = useMemo(() => {
    return displayedClientSummary.reduce(
      (acc, c) => {
        acc.totalTransactions += Number(c.totalTransactions || 0);
        acc.totalAmount += Number(c.totalAmount || 0);
        acc.totalReceived += Number(c.totalReceived || 0);
        acc.totalAdvances += Number(c.totalAdvances || 0);
        acc.pendingAmount += Number(c.pendingAmount || 0);
        acc.refundAmount += Number(c.refundAmount || 0);
        return acc;
      },
      {
        totalTransactions: 0,
        totalAmount: 0,
        totalReceived: 0,
        totalAdvances: 0,
        pendingAmount: 0,
        refundAmount: 0,
      },
    );
  }, [displayedClientSummary]);

  const fetchClientSummary = async () => {
    try {
      setClientSummaryLoading(true);
      const res = await getClientWiseSummary({
        dateRange: dateRange || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        transactionType:
          transactionType !== "ALL" ? transactionType : undefined,
        paymentMethod: paymentMethod !== "ALL" ? paymentMethod : undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: search || undefined,
      });
      if (res?.success) {
        setClientSummary(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch client-wise payment summary:", err);
    } finally {
      setClientSummaryLoading(false);
    }
  };

  const handleOpenClientDetails = async (clientKey) => {
    if (!clientKey) return;
    try {
      setClientDetailLoading(true);
      setShowClientModal(true);
      const res = await getClientPaymentDetails(clientKey, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res?.success) {
        setSelectedClientDetails(res.data || res);
      }
    } catch (err) {
      console.error("Failed to load client payment details:", err);
      setError("Failed to load client payment details.");
      setShowClientModal(false);
    } finally {
      setClientDetailLoading(false);
    }
  };

  const handleExportClientCsv = () => {
    if (!displayedClientSummary.length) {
      setError("No client summary data to export.");
      return;
    }
    const headers = [
      "Client Name",
      "Phone",
      "Total Transactions",
      "Total Amount",
      "Client Received",
      "Client Advances",
      "Pending Amount",
      "Refund Amount",
    ];
    const rows = displayedClientSummary.map((c) => [
      `"${(c.clientName || "Client").replace(/"/g, '""')}"`,
      c.phone || "",
      c.totalTransactions || 0,
      c.totalAmount || 0,
      c.totalReceived || 0,
      c.totalAdvances || 0,
      c.pendingAmount || 0,
      c.refundAmount || 0,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `client-payment-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fetchEmployeeSummary = async () => {
    try {
      setEmpSummaryLoading(true);
      const res = await getEmployeeWiseSummary({
        dateRange: dateRange || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        transactionType:
          transactionType !== "ALL" ? transactionType : undefined,
        paymentMethod: paymentMethod !== "ALL" ? paymentMethod : undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: search || undefined,
      });
      if (res?.success) {
        setEmployeeSummary(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch employee-wise payment summary:", err);
    } finally {
      setEmpSummaryLoading(false);
    }
  };

  const handleOpenEmployeeDetails = async (employeeId) => {
    if (!employeeId) return;
    try {
      setEmpDetailLoading(true);
      setShowEmpModal(true);
      const res = await getEmployeePaymentDetails(employeeId, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res?.success) {
        setSelectedEmpDetails(res.data || res);
      }
    } catch (err) {
      console.error("Failed to load employee payment details:", err);
      setError("Failed to load employee payment details.");
      setShowEmpModal(false);
    } finally {
      setEmpDetailLoading(false);
    }
  };

  const handleExportEmployeeCsv = () => {
    if (!displayedEmployeeSummary.length) {
      setError("No employee summary data to export.");
      return;
    }
    const headers = [
      "Employee ID",
      "Employee Name",
      "Total Transactions",
      "Total Payment Amount",
      "Salary Paid",
      "Total Advance Payments",
      "Total Payment Received",
      "Recoverable Amount",
      "Non-Recoverable Amount",
      "Refund Amount",
      "Outstanding Amount",
    ];
    const rows = displayedEmployeeSummary.map((emp) => [
      emp.employeeCode || emp.employeeId || "",
      `"${(emp.employeeName || "Unknown").replace(/"/g, '""')}"`,
      emp.totalTransactions || 0,
      emp.totalPaymentAmount || 0,
      emp.salaryPaid || 0,
      emp.totalAdvancePayments || 0,
      emp.totalPaymentReceived || 0,
      emp.recoverableAmount || 0,
      emp.nonRecoverableAmount || 0,
      emp.refundAmount || 0,
      emp.outstandingAmount || 0,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `employee-payment-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  const [paymentMethod, setPaymentMethod] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modals
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    transactionType: "Payment Received",
    paymentMethod: "UPI",
    amount: "",
    referenceId: "",
    customerName: "",
    employeeName: "",
    quotationRef: "",
    invoiceRef: "",
    description: "",
    notes: "",
    status: "Completed",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundTx, setRefundTx] = useState(null);
  const [refundReason, setRefundReason] = useState("");

  // Employee Advance Modal & Recovery Settings
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [employeesList, setEmployeesList] = useState([]);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [selectedEmpAdvSummary, setSelectedEmpAdvSummary] = useState(null);
  const [advanceForm, setAdvanceForm] = useState({
    employeeId: "",
    amount: "",
    transactionDate: new Date().toISOString().split("T")[0],
    paymentMethod: "Cash",
    advanceRecoveryType: "RECOVERABLE",
    recoveryMode: "CURRENT_PAYROLL",
    targetPayrollMonth: new Date().toISOString().slice(0, 7),
    customRecoveryAmount: "",
    remarks: "",
  });
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryTx, setRecoveryTx] = useState(null);
  const [recoveryForm, setRecoveryForm] = useState({
    advanceRecoveryType: "RECOVERABLE",
    recoveryMode: "CURRENT_PAYROLL",
    targetPayrollMonth: "",
    customRecoveryAmount: "",
    remarks: "",
  });

  // Edit Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [editForm, setEditForm] = useState({
    transactionType: "Payment Received",
    paymentMethod: "UPI",
    amount: "",
    referenceId: "",
    customerName: "",
    employeeName: "",
    quotationRef: "",
    invoiceRef: "",
    description: "",
    notes: "",
    status: "Completed",
    reason: "",
  });

  // Delete Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);

  // PDF Export
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const fetchSummaryData = async () => {
    try {
      const res = await getTransactionSummary({
        dateRange,
        startDate,
        endDate,
        transactionType,
        direction: directionTab,
        employeeId: selectedEmployeeFilter || undefined,
        paymentMethod,
        status: statusFilter,
        search,
      });
      if (res.success) {
        setSummary(res.summary);
      }
    } catch (err) {
      console.error("Summary fetch error:", err);
    }
  };

  const fetchTransactions = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getTransactions({
        page,
        limit: txLimit,
        dateRange,
        startDate,
        endDate,
        transactionType,
        direction: directionTab,
        employeeId: selectedEmployeeFilter || undefined,
        paymentMethod,
        status: statusFilter,
        search,
      });

      if (res.success) {
        setTransactions(res.data || []);
        setTotal(res.total || 0);
        setPages(res.pages || 1);
        setEmployeeStats(res.employeeStats || null);
        setEmployeeTotals(res.employeeTotals || {});
        if (res.directionCounts) {
          setDirectionCounts(res.directionCounts);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to fetch transaction history.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (
      directionTab !== "EMPLOYEE_SUMMARY" &&
      directionTab !== "CLIENT_SUMMARY"
    ) {
      fetchTransactions();
    }
    fetchEmployeeSummary();
    fetchClientSummary();
    fetchSummaryData();
  }, [
    page,
    txLimit,
    dateRange,
    startDate,
    endDate,
    transactionType,
    directionTab,
    selectedEmployeeFilter,
    paymentMethod,
    statusFilter,
    search,
  ]);

  useEffect(() => {
    if (employeesList.length === 0) {
      getEmployeesForAdvance()
        .then((res) => {
          const list = res?.employees || res?.data || [];
          setEmployeesList(Array.isArray(list) ? list : []);
        })
        .catch(() => {});
    }
  }, [employeesList.length]);

  useEffect(() => {
    const handleLiveSync = (e) => {
      const ent = e?.detail?.entity;
      if (["transaction", "advance", "payroll"].includes(ent)) {
        fetchTransactions();
        fetchSummaryData();
      }
    };
    window.addEventListener("ems_entity_changed", handleLiveSync);
    return () =>
      window.removeEventListener("ems_entity_changed", handleLiveSync);
  }, []);

  useEffect(() => {
    if (showAdvanceModal && advanceForm.employeeId) {
      getEmployeeAdvanceSummary(advanceForm.employeeId)
        .then((res) => {
          if (res?.success) setSelectedEmpAdvSummary(res.summary || null);
        })
        .catch(() => setSelectedEmpAdvSummary(null));
    } else {
      setSelectedEmpAdvSummary(null);
    }
  }, [showAdvanceModal, advanceForm.employeeId]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchTransactions();
    fetchSummaryData();
  };

  const handleResetFilters = () => {
    setSearch("");
    setDateRange("");
    setStartDate("");
    setEndDate("");
    setTransactionType("ALL");
    setDirectionTab("ALL");
    setSelectedEmployeeFilter("");
    setPaymentMethod("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  const handleViewDetails = async (txId) => {
    setDetailLoading(true);
    setShowDetailModal(true);
    try {
      const res = await getTransactionById(txId);
      if (res.success) {
        setSelectedTransaction(res.data);
      }
    } catch (err) {
      alert("Failed to load transaction details.");
      setShowDetailModal(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await exportTransactions({
        dateRange,
        startDate,
        endDate,
        transactionType,
        paymentMethod,
        status: statusFilter,
        search,
      });

      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `Transactions_${new Date().toISOString().split("T")[0]}.csv`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert("Failed to export transactions.");
    }
  };

  const handleExportPDF = async () => {
    setIsExportingPdf(true);
    try {
      // 1. Fetch ALL matching transaction records from actual database (beyond 15-item limit)
      const res = await getTransactions({
        limit: 0, // fetch all matching records
        dateRange,
        startDate,
        endDate,
        transactionType,
        paymentMethod,
        status: statusFilter,
        search,
      });

      const allRecords = res.success ? res.data || [] : transactions;

      // 2. Open / Download the existing branded multi-page PDF
      printTransactionRecordsReport({
        transactions: allRecords,
        summary,
        filters: {
          dateRange: dateRange || "All Records",
          startDate,
          endDate,
          transactionType,
          paymentMethod,
          statusFilter,
          search,
          totalCount: res.total || allRecords.length,
        },
      });
    } catch (err) {
      console.error("PDF export error:", err);
      alert("Failed to generate Transaction Records PDF.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.amount || Number(createForm.amount) <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...createForm,
        idempotencyKey: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      };
      const res = await createTransaction(payload);
      if (res.success) {
        const smsNote = res.smsResult
          ? res.smsResult.smsStatus === "SENT"
            ? " SMS notification sent."
            : res.smsResult.smsStatus === "NOT_CONFIGURED"
              ? " (SMS not sent: provider not configured.)"
              : res.smsResult.smsStatus === "FAILED"
                ? ` (SMS failed: ${res.smsResult.smsError})`
                : ""
          : "";
        setSuccess(
          `Transaction ${res.data.transactionId} created successfully.${smsNote}`,
        );
        setShowCreateModal(false);
        setCreateForm({
          transactionType: "Payment Received",
          paymentMethod: "UPI",
          amount: "",
          referenceId: "",
          customerName: "",
          employeeName: "",
          quotationRef: "",
          invoiceRef: "",
          description: "",
          notes: "",
          status: "Completed",
        });
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create transaction.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAdvanceModal = () => {
    setAdvanceForm({
      employeeId: "",
      amount: "",
      transactionDate: new Date().toISOString().split("T")[0],
      paymentMethod: "Cash",
      advanceRecoveryType: "RECOVERABLE",
      recoveryMode: "CURRENT_PAYROLL",
      targetPayrollMonth: new Date().toISOString().slice(0, 7),
      customRecoveryAmount: "",
      remarks: "",
      idempotencyKey: `ADV-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    setEmployeeSearchQuery("");
    setSelectedEmpAdvSummary(null);
    setShowAdvanceModal(true);
  };

  const handleAdvanceSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!advanceForm.employeeId) {
      alert("Please select an employee.");
      return;
    }
    if (!advanceForm.amount || Number(advanceForm.amount) <= 0) {
      alert("Please enter a valid advance amount.");
      return;
    }
    if (!advanceForm.advanceRecoveryType) {
      alert("Please choose Recoverable Advance or Non-Recoverable Payment.");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...advanceForm,
        amount: Number(advanceForm.amount),
        customRecoveryAmount:
          advanceForm.advanceRecoveryType === "RECOVERABLE" &&
          (advanceForm.recoveryMode === "PARTIAL" ||
            advanceForm.recoveryMode === "CUSTOM") &&
          advanceForm.customRecoveryAmount !== ""
            ? Number(advanceForm.customRecoveryAmount)
            : undefined,
      };
      const res = await createEmployeeAdvance(payload);
      if (res.success) {
        setSuccess(res.message || `Employee advance recorded successfully.`);
        setShowAdvanceModal(false);
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to save employee advance.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenRecoverySettings = (tx) => {
    setRecoveryTx(tx);
    setRecoveryForm({
      advanceRecoveryType: tx.advanceRecoveryType || "RECOVERABLE",
      recoveryMode:
        tx.recoveryMode === "NONE"
          ? "CURRENT_PAYROLL"
          : tx.recoveryMode || "CURRENT_PAYROLL",
      targetPayrollMonth: tx.targetPayrollMonth || "",
      customRecoveryAmount:
        tx.customRecoveryAmount !== null &&
        tx.customRecoveryAmount !== undefined
          ? String(tx.customRecoveryAmount)
          : "",
      remarks: tx.notes || "",
    });
    setShowRecoveryModal(true);
  };

  const handleSaveRecoverySettings = async (e) => {
    e.preventDefault();
    if (!recoveryTx?._id) return;
    setIsSubmitting(true);
    try {
      const res = await updateAdvanceRecoverySettings(recoveryTx._id, {
        ...recoveryForm,
        customRecoveryAmount:
          recoveryForm.advanceRecoveryType === "RECOVERABLE" &&
          (recoveryForm.recoveryMode === "PARTIAL" ||
            recoveryForm.recoveryMode === "CUSTOM") &&
          recoveryForm.customRecoveryAmount !== ""
            ? Number(recoveryForm.customRecoveryAmount)
            : null,
      });
      if (res.success) {
        setSuccess(res.message || "Recovery settings updated.");
        setShowRecoveryModal(false);
        setRecoveryTx(null);
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to update recovery settings.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmRefund = async () => {
    if (!refundTx) return;
    setIsSubmitting(true);
    try {
      const res = await refundTransaction(refundTx._id, refundReason);
      if (res.success) {
        setSuccess(
          `Transaction ${refundTx.transactionId} refunded successfully.`,
        );
        setShowRefundModal(false);
        setRefundTx(null);
        setRefundReason("");
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to execute refund.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (tx) => {
    setEditingTx(tx);
    setEditForm({
      transactionType: tx.transactionType || "Payment Received",
      paymentMethod: tx.paymentMethod || "UPI",
      amount: tx.amount !== undefined && tx.amount !== null ? tx.amount : "",
      referenceId: tx.referenceId || "",
      customerName:
        tx.customerName ||
        (typeof tx.customerId === "object" ? tx.customerId?.name : "") ||
        "",
      employeeName:
        tx.employeeName ||
        (typeof tx.employeeId === "object" ? tx.employeeId?.name : "") ||
        tx.adminName ||
        "",
      quotationRef:
        tx.quotationRef ||
        (typeof tx.quotationId === "object"
          ? tx.quotationId?.quotationNumber
          : tx.quotationId) ||
        "",
      invoiceRef:
        tx.invoiceRef ||
        (typeof tx.invoiceId === "object"
          ? tx.invoiceId?.invoiceNumber
          : tx.invoiceId) ||
        "",
      description: tx.description || "",
      notes: tx.notes || "",
      status: tx.status || "Completed",
      reason: "",
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.amount || Number(editForm.amount) <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateTransaction(editingTx._id, editForm);
      if (res.success) {
        setSuccess(
          `Transaction ${editingTx.transactionId} updated successfully.`,
        );
        setShowEditModal(false);
        setEditingTx(null);
        if (selectedTransaction && selectedTransaction._id === editingTx._id) {
          setSelectedTransaction(res.data);
        }
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update transaction.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDelete = (tx) => {
    setDeletingTx(tx);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setIsSubmitting(true);
    try {
      const res = await deleteTransaction(deletingTx._id);
      if (res.success) {
        setSuccess(
          `Transaction ${deletingTx.transactionId} deleted successfully.`,
        );
        setShowDeleteModal(false);
        setDeletingTx(null);
        fetchTransactions();
        fetchSummaryData();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete transaction.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadgeClass = (st) => {
    switch (st) {
      case "Completed":
        return "bg-red-100 text-red-800 border-red-300";
      case "Pending":
        return "bg-amber-100 text-amber-800 border-amber-300";
      case "Failed":
      case "Cancelled":
        return "bg-rose-100 text-rose-800 border-rose-300";
      case "Refunded":
        return "bg-red-100 text-red-800 border-red-300";
      default:
        return "bg-slate-100 text-slate-800 border-slate-300";
    }
  };

  return (
    <LayoutComponent activeItem="transactions">
      <div
        style={{
          padding: "20px 24px",
          background: "#f8fafc",
          minHeight: "100vh",
        }}
      >
        {/* Page Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <div>
            <h1
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                margin: 0,
              }}
            >
              Transaction History &amp; Accounting
            </h1>
            <p style={{ fontSize: 13, color: "#64748b", margin: "4px 0 0 0" }}>
              Centralized financial transactions, audit records, and payment
              tracking.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              onClick={handleExport}
              style={{
                padding: "8px 16px",
                background: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 600,
                color: "#334155",
                cursor: "pointer",
              }}
            >
              📥 Export CSV
            </button>
            <button
              onClick={handleExportPDF}
              disabled={isExportingPdf}
              style={{
                padding: "8px 16px",
                background: "#7A131A",
                border: "none",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 700,
                color: "#ffffff",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {isExportingPdf ? "⏳ Generating PDF..." : "📄 Export PDF"}
            </button>
            <button
              onClick={handleOpenAdvanceModal}
              style={{
                padding: "8px 16px",
                background: "#0f766e",
                border: "none",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 700,
                color: "#ffffff",
                cursor: "pointer",
              }}
            >
              💰 + Add Employee Advance
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              style={{
                padding: "8px 16px",
                background: "#C8102E",
                border: "none",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 700,
                color: "#ffffff",
                cursor: "pointer",
              }}
            >
              + Record Transaction
            </button>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fca5a5",
              color: "#b91c1c",
              padding: 12,
              borderRadius: 6,
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}
        {success && (
          <div
            style={{
              background: "#ecfdf5",
              border: "1px solid #6ee7b7",
              color: "#047857",
              padding: 12,
              borderRadius: 6,
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            {success}
          </div>
        )}

        {/* Summary Metric Cards */}
        {summary && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Total Transactions
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#0f172a",
                  marginTop: 4,
                }}
              >
                {summary.totalTransactions}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Total Amount Received
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#15803d",
                  marginTop: 4,
                }}
              >
                {formatINR(
                  summary.totalAmountReceived ?? summary.totalAmount ?? 0,
                )}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Total Advance Payments
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#7c3aed",
                  marginTop: 4,
                }}
              >
                {formatINR(summary.totalAdvancePayments ?? 0)}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Recoverable Amount
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#0369a1",
                  marginTop: 4,
                }}
              >
                {formatINR(summary.recoverableAmount ?? 0)}
              </div>
              {Number(summary.outstandingRecoverable || 0) > 0 && (
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                  Outstanding: {formatINR(summary.outstandingRecoverable)}
                </div>
              )}
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Non-Recoverable Amount
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#b45309",
                  marginTop: 4,
                }}
              >
                {formatINR(summary.nonRecoverableAmount ?? 0)}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Total Refunds
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#C8102E",
                  marginTop: 4,
                }}
              >
                {formatINR(summary.totalRefunds ?? summary.refundedAmount ?? 0)}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                padding: 14,
                borderRadius: 8,
                border: "1px solid #cbd5e1",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                }}
              >
                Pending Payments
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#d97706",
                  marginTop: 4,
                }}
              >
                {formatINR(
                  summary.pendingPayments ?? summary.pendingAmount ?? 0,
                )}
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div
          style={{
            background: "#ffffff",
            padding: 14,
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            marginBottom: 20,
          }}
        >
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 10,
              alignItems: "center",
            }}
          >
            <div>
              <input
                type="text"
                placeholder="Search TXN ID, Customer, Ref..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <option value="">All Date Ranges</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
                <option value="This Week">This Week</option>
                <option value="This Month">This Month</option>
                <option value="Custom">Custom Date Range</option>
              </select>
            </div>
            {dateRange === "Custom" && (
              <>
                <div>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "6px 8px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                </div>
                <div>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "6px 8px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                </div>
              </>
            )}
            <div>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <option value="ALL">All Types</option>
                <option value="Payment Received">Payment Received</option>
                <option value="Payment Sent">Payment Sent</option>
                <option value="Refund">Refund</option>
                <option value="Advance Payment">Advance Payment</option>
                <option value="Salary Payment">Salary Payment</option>
                <option value="Quotation Payment">Quotation Payment</option>
                <option value="Invoice Payment">Invoice Payment</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <option value="ALL">All Methods</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Online">Online / Net Banking</option>
                <option value="Card">Card</option>
                <option value="Razorpay">Razorpay</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <select
                value={selectedEmployeeFilter}
                onChange={(e) => {
                  setSelectedEmployeeFilter(e.target.value);
                  setPage(1);
                }}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <option value="">All Employees</option>
                {employeesList.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.employeeId || emp.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Refunded">Refunded</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="submit"
                style={{
                  padding: "7px 12px",
                  background: "#0f172a",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                style={{
                  padding: "7px 10px",
                  background: "#e2e8f0",
                  color: "#334155",
                  border: "none",
                  borderRadius: 6,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* Selected Employee Payment Summary Banner */}
        {selectedEmployeeFilter && employeeStats && (
          <div
            style={{
              background: "#FFFDFD",
              border: "1px solid #FECDD3",
              borderLeft: "4px solid #7A131A",
              borderRadius: 8,
              padding: "12px 16px",
              marginBottom: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#7A131A",
                  textTransform: "uppercase",
                }}
              >
                Employee Payment Summary
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A" }}>
                {employeesList.find((e) => e._id === selectedEmployeeFilter)
                  ?.name || "Selected Employee"}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: 24,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div
                  style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}
                >
                  Total Times Paid
                </div>
                <div
                  style={{ fontSize: 16, fontWeight: 800, color: "#0F172A" }}
                >
                  {employeeStats.count} Payment
                  {employeeStats.count === 1 ? "" : "s"}
                </div>
              </div>
              <div>
                <div
                  style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}
                >
                  Total Amount
                </div>
                <div
                  style={{ fontSize: 17, fontWeight: 800, color: "#7A131A" }}
                >
                  {formatINR(employeeStats.totalAmount)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedEmployeeFilter("");
                  setPage(1);
                }}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Show All
              </button>
            </div>
          </div>
        )}

        {/* Separated Navigation Bar: All / Paid / Unpaid / Received */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            padding: "8px 12px",
            marginBottom: 14,
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {[
            {
              id: "ALL",
              label: "All Transactions",
              count: directionCounts.all || total,
            },
            { id: "PAID", label: "Paid", count: directionCounts.paid },
            { id: "UNPAID", label: "Unpaid", count: directionCounts.unpaid },
            {
              id: "RECEIVED",
              label: "Received",
              count: directionCounts.received,
            },
            {
              id: "EMPLOYEE_SUMMARY",
              label: "Employee-wise Summary",
              count: displayedEmployeeSummary.length,
            },
            {
              id: "CLIENT_SUMMARY",
              label: "Client-wise Summary",
              count: displayedClientSummary.length,
            },
          ].map((tab) => {
            const active = directionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setDirectionTab(tab.id);
                  setPage(1);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 14px",
                  borderRadius: 8,
                  border: active
                    ? "1px solid #7A131A"
                    : "1px solid transparent",
                  background: active ? "#7A131A" : "transparent",
                  color: active ? "#ffffff" : "#334155",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                <span>{tab.label}</span>
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 800,
                    background: active ? "rgba(255,255,255,0.22)" : "#f1f5f9",
                    color: active ? "#ffffff" : "#475569",
                  }}
                >
                  {tab.count ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Transactions Table */}
        {directionTab !== "EMPLOYEE_SUMMARY" &&
          directionTab !== "CLIENT_SUMMARY" && (
            <div
              style={{
                background: "#ffffff",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                overflow: "hidden",
              }}
            >
              {loading ? (
                <div
                  style={{ padding: 40, textAlign: "center", color: "#64748b" }}
                >
                  Loading transactions...
                </div>
              ) : transactions.length === 0 ? (
                <div
                  style={{ padding: 40, textAlign: "center", color: "#64748b" }}
                >
                  No transactions found matching criteria.
                </div>
              ) : (
                <div style={{ overflowX: "auto", width: "100%" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    textAlign: "left",
                    fontSize: 12,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: "#f1f5f9",
                        borderBottom: "1px solid #cbd5e1",
                        color: "#475569",
                        textTransform: "uppercase",
                        fontSize: 11,
                      }}
                    >
                      <th
                        style={{
                          padding: "10px 10px",
                          width: 34,
                          textAlign: "center",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAllVisible}
                          title="Select all visible transactions"
                          style={{ cursor: "pointer" }}
                        />
                      </th>
                      <th style={{ padding: "10px 14px" }}>TXN ID</th>
                      <th style={{ padding: "10px 14px" }}>Date</th>
                      <th style={{ padding: "10px 14px" }}>Employee / Admin</th>
                      <th style={{ padding: "10px 14px" }}>Customer</th>
                      <th style={{ padding: "10px 14px" }}>Type</th>
                      <th style={{ padding: "10px 14px" }}>Method</th>
                      <th style={{ padding: "10px 14px" }}>Amount</th>
                      <th style={{ padding: "10px 14px" }}>Status</th>
                      <th style={{ padding: "10px 14px" }}>Total Amount</th>
                      <th
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          minWidth: 210,
                        }}
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => {
                      const custName =
                        tx.customerName ||
                        (typeof tx.customerId === "object"
                          ? tx.customerId?.name
                          : "") ||
                        "";
                      const empAdmin =
                        tx.employeeName ||
                        (typeof tx.employeeId === "object"
                          ? tx.employeeId?.name
                          : "") ||
                        tx.adminName ||
                        "";
                      const qRef =
                        tx.quotationRef ||
                        (typeof tx.quotationId === "object"
                          ? tx.quotationId?.quotationNumber
                          : tx.quotationId) ||
                        "";
                      const invRef =
                        tx.invoiceRef ||
                        (typeof tx.invoiceId === "object"
                          ? tx.invoiceId?.invoiceNumber
                          : tx.invoiceId) ||
                        "";

                      const isSelected = Boolean(selectedTxMap[tx._id]);
                      return (
                        <tr
                          key={tx._id}
                          style={{
                            borderBottom: "1px solid #f1f5f9",
                            background: isSelected ? "#fef2f2" : "transparent",
                          }}
                        >
                          <td
                            style={{
                              padding: "10px 10px",
                              textAlign: "center",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleTxSelection(tx)}
                              title={`Select ${tx.transactionId}`}
                              style={{ cursor: "pointer" }}
                            />
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {tx.transactionId}
                          </td>
                          <td
                            style={{ padding: "10px 14px", color: "#475569" }}
                          >
                            {formatDate(tx.transactionDate || tx.createdAt)}
                          </td>
                          <td
                            style={{ padding: "10px 14px", color: "#334155" }}
                          >
                            {tx.employeeId &&
                            (typeof tx.employeeId === "object"
                              ? tx.employeeId._id
                              : tx.employeeId) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const empId =
                                    typeof tx.employeeId === "object"
                                      ? tx.employeeId._id
                                      : tx.employeeId;
                                  setSelectedEmployeeFilter(empId);
                                  setPage(1);
                                }}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: "#7A131A",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  textDecoration: "underline",
                                  fontSize: 12,
                                  textAlign: "left",
                                }}
                                title="Click to view total payments and total amount for this employee"
                              >
                                {empAdmin || "Employee"}
                              </button>
                            ) : (
                              empAdmin || "—"
                            )}
                          </td>
                          <td
                            style={{ padding: "10px 14px", color: "#334155" }}
                          >
                            <div style={{ fontWeight: 600, color: "#0f172a" }}>
                              {custName || "—"}
                            </div>
                            {(qRef || invRef) && (
                              <div
                                style={{
                                  fontSize: 10,
                                  color: "#64748b",
                                  marginTop: 3,
                                  display: "flex",
                                  gap: 6,
                                  flexWrap: "wrap",
                                }}
                              >
                                {qRef && (
                                  <span
                                    style={{
                                      background: "#f1f5f9",
                                      border: "1px solid #e2e8f0",
                                      padding: "1px 5px",
                                      borderRadius: 4,
                                    }}
                                  >
                                    Q: {qRef}
                                  </span>
                                )}
                                {invRef && (
                                  <span
                                    style={{
                                      background: "#f1f5f9",
                                      border: "1px solid #e2e8f0",
                                      padding: "1px 5px",
                                      borderRadius: 4,
                                    }}
                                  >
                                    Inv: {invRef}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td
                            style={{ padding: "10px 14px", color: "#334155" }}
                          >
                            <div>{tx.transactionType}</div>
                            {tx.transactionType === "Advance Payment" && (
                              <div
                                style={{
                                  marginTop: 3,
                                  display: "flex",
                                  gap: 4,
                                  flexWrap: "wrap",
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    borderRadius: 4,
                                    background:
                                      tx.advanceRecoveryType ===
                                      "NON_RECOVERABLE"
                                        ? "#fef3c7"
                                        : "#e0f2fe",
                                    color:
                                      tx.advanceRecoveryType ===
                                      "NON_RECOVERABLE"
                                        ? "#92400e"
                                        : "#0369a1",
                                  }}
                                >
                                  {tx.advanceRecoveryType === "NON_RECOVERABLE"
                                    ? "Non-Recoverable"
                                    : "Recoverable"}
                                </span>
                                {tx.advanceRecoveryType !==
                                  "NON_RECOVERABLE" && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 600,
                                      padding: "1px 6px",
                                      borderRadius: 4,
                                      background:
                                        tx.recoveryStatus === "RECOVERED"
                                          ? "#dcfce7"
                                          : "#f1f5f9",
                                      color:
                                        tx.recoveryStatus === "RECOVERED"
                                          ? "#15803d"
                                          : "#475569",
                                    }}
                                  >
                                    {tx.recoveryStatus === "RECOVERED"
                                      ? "Recovered"
                                      : `Due: ${formatINR(tx.remainingBalance ?? tx.amount)}`}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td
                            style={{ padding: "10px 14px", color: "#334155" }}
                          >
                            {tx.paymentMethod}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {formatINR(tx.amount)}
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 8px",
                                borderRadius: 12,
                                fontSize: 10,
                                fontWeight: 700,
                                border: "1px solid transparent",
                              }}
                              className={getStatusBadgeClass(tx.status)}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            {(() => {
                              const empId =
                                tx.employeeId &&
                                typeof tx.employeeId === "object"
                                  ? tx.employeeId._id
                                  : tx.employeeId;
                              if (!empId) {
                                return (
                                  <span style={{ color: "#94a3b8" }}>—</span>
                                );
                              }
                              const empTotal = employeeTotals[
                                String(empId)
                              ] || {
                                totalAmount: tx.amount || 0,
                                count: 1,
                              };
                              return (
                                <div>
                                  <div
                                    style={{
                                      fontWeight: 800,
                                      color: "#7A131A",
                                      fontSize: 12.5,
                                    }}
                                  >
                                    {formatINR(empTotal.totalAmount)}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: 10.5,
                                      color: "#64748b",
                                      fontWeight: 600,
                                    }}
                                  >
                                    {empTotal.count} payment
                                    {empTotal.count === 1 ? "" : "s"}
                                  </div>
                                </div>
                              );
                            })()}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <div
                              style={{
                                display: "inline-flex",
                                gap: 6,
                                justifyContent: "flex-end",
                                alignItems: "center",
                              }}
                            >
                              <button
                                onClick={() => handleViewDetails(tx._id)}
                                title="View Details"
                                style={{
                                  padding: "4px 8px",
                                  background: "#eff6ff",
                                  border: "1px solid #bfdbfe",
                                  color: "#1d4ed8",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                View
                              </button>
                              {tx.transactionType === "Advance Payment" &&
                                tx.recoveryStatus !== "RECOVERED" && (
                                  <button
                                    onClick={() =>
                                      handleOpenRecoverySettings(tx)
                                    }
                                    title="Advance Recovery Settings"
                                    style={{
                                      padding: "4px 8px",
                                      background: "#f0fdfa",
                                      border: "1px solid #99f6e4",
                                      color: "#0f766e",
                                      borderRadius: 4,
                                      fontSize: 11,
                                      fontWeight: 600,
                                      cursor: "pointer",
                                    }}
                                  >
                                    Recovery
                                  </button>
                                )}
                              <button
                                onClick={() => handleOpenEdit(tx)}
                                title="Edit Transaction"
                                style={{
                                  padding: "4px 8px",
                                  background: "#f8fafc",
                                  border: "1px solid #cbd5e1",
                                  color: "#334155",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Edit
                              </button>
                              {tx.status === "Completed" && (
                                <button
                                  onClick={() => {
                                    setRefundTx(tx);
                                    setShowRefundModal(true);
                                  }}
                                  title="Refund Transaction"
                                  style={{
                                    padding: "4px 8px",
                                    background: "#fef2f2",
                                    border: "1px solid #fca5a5",
                                    color: "#b91c1c",
                                    borderRadius: 4,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  Refund
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenDelete(tx)}
                                title="Delete Transaction"
                                style={{
                                  padding: "4px 8px",
                                  background: "#fff1f2",
                                  border: "1px solid #fecdd3",
                                  color: "#dc2626",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              )}

              {/* Pagination */}
              {total > 0 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                    padding: "10px 14px",
                    background: "#f8fafc",
                    borderTop: "1px solid #cbd5e1",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      Showing {(page - 1) * txLimit + 1}–
                      {Math.min(page * txLimit, total)} of {total} transactions
                    </span>
                    <select
                      value={txLimit}
                      onChange={(e) => {
                        setTxLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      style={{
                        padding: "3px 8px",
                        fontSize: 12,
                        borderRadius: 4,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                      }}
                    >
                      {[10, 15, 25, 50].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz} / page
                        </option>
                      ))}
                    </select>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                      style={{
                        padding: "4px 10px",
                        fontSize: 12,
                        borderRadius: 4,
                        border: "1px solid #cbd5e1",
                        background: page === 1 ? "#f1f5f9" : "#ffffff",
                        color: page === 1 ? "#94a3b8" : "#0f172a",
                        cursor: page === 1 ? "not-allowed" : "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Previous
                    </button>
                    {Array.from({ length: pages }, (_, i) => i + 1)
                      .filter(
                        (p) =>
                          p === 1 || p === pages || Math.abs(p - page) <= 2,
                      )
                      .map((p, idx, arr) => (
                        <span
                          key={p}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          {idx > 0 && arr[idx - 1] !== p - 1 && (
                            <span style={{ fontSize: 12, color: "#94a3b8" }}>
                              …
                            </span>
                          )}
                          <button
                            onClick={() => setPage(p)}
                            style={{
                              padding: "4px 9px",
                              fontSize: 12,
                              borderRadius: 4,
                              border:
                                p === page
                                  ? "1px solid #7A131A"
                                  : "1px solid #cbd5e1",
                              background: p === page ? "#7A131A" : "#ffffff",
                              color: p === page ? "#ffffff" : "#0f172a",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {p}
                          </button>
                        </span>
                      ))}
                    <button
                      disabled={page >= pages}
                      onClick={() => setPage(page + 1)}
                      style={{
                        padding: "4px 10px",
                        fontSize: 12,
                        borderRadius: 4,
                        border: "1px solid #cbd5e1",
                        background: page >= pages ? "#f1f5f9" : "#ffffff",
                        color: page >= pages ? "#94a3b8" : "#0f172a",
                        cursor: page >= pages ? "not-allowed" : "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        {/* Employee-wise Payment Summary Section */}
        {(directionTab === "EMPLOYEE_SUMMARY" || directionTab === "ALL") && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              overflow: "hidden",
              marginTop: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                background: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 15,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Employee-wise Payment Summary
                  </h3>
                  {selectedTxList.length > 0 && (
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background: "#fee2e2",
                        color: "#991b1b",
                      }}
                    >
                      {selectedTxList.length} TXN Selected • Total{" "}
                      {formatINR(employeeGrandTotals.totalPaymentAmount)}
                    </span>
                  )}
                </div>
                <p
                  style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}
                >
                  {selectedTxList.length > 0
                    ? "Showing calculated totals for selected Transaction IDs. Click any employee for full profile."
                    : "Select transactions above by TXN ID to calculate a custom total, or click any employee to view full history."}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {selectedTxList.length > 0 && (
                  <button
                    type="button"
                    onClick={clearTxSelection}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#b91c1c",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Clear Selection ({selectedTxList.length})
                  </button>
                )}
                <button
                  onClick={handleExportEmployeeCsv}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Export CSV
                </button>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      textAlign: "left",
                    }}
                  >
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                      }}
                    >
                      EMPLOYEE
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      TXNS
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      TOTAL PAYMENT
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      SALARY PAID
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      ADVANCES
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      RECEIVED
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      RECOVERABLE
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      NON-RECOV.
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      REFUNDS
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      OUTSTANDING
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {empSummaryLoading && selectedTxList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        style={{
                          padding: 24,
                          textAlign: "center",
                          color: "#64748b",
                        }}
                      >
                        Loading employee payment summary...
                      </td>
                    </tr>
                  ) : displayedEmployeeSummary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        style={{
                          padding: 24,
                          textAlign: "center",
                          color: "#64748b",
                        }}
                      >
                        No employee transaction records found
                      </td>
                    </tr>
                  ) : (
                    displayedEmployeeSummary
                      .slice(
                        (empSummaryPage - 1) * summaryPageSize,
                        empSummaryPage * summaryPageSize,
                      )
                      .map((emp) => (
                        <tr
                          key={emp.employeeId || emp.employeeName}
                          onClick={() =>
                            emp.employeeId &&
                            handleOpenEmployeeDetails(emp.employeeId)
                          }
                          style={{
                            borderBottom: "1px solid #f1f5f9",
                            cursor: emp.employeeId ? "pointer" : "default",
                          }}
                        >
                          <td style={{ padding: "10px 14px" }}>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>
                              {emp.employeeName || "Unknown"}
                            </div>
                            {emp.employeeCode && (
                              <div style={{ fontSize: 11, color: "#64748b" }}>
                                {emp.employeeCode}
                              </div>
                            )}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              fontWeight: 600,
                            }}
                          >
                            {emp.totalTransactions || 0}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {formatINR(emp.totalPaymentAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#0284c7",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.salaryPaid || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#7c3aed",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.totalAdvancePayments || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#15803d",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.totalPaymentReceived || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#0369a1",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.recoverableAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#b45309",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.nonRecoverableAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#dc2626",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(emp.refundAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#be123c",
                              fontWeight: 700,
                            }}
                          >
                            {formatINR(emp.outstandingAmount || 0)}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
                {displayedEmployeeSummary.length > 0 && (
                  <tfoot>
                    <tr
                      style={{
                        background: "#f8fafc",
                        borderTop: "2px solid #cbd5e1",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      <td style={{ padding: "10px 14px" }}>
                        TOTAL ({displayedEmployeeSummary.length}{" "}
                        {displayedEmployeeSummary.length === 1
                          ? "Employee"
                          : "Employees"}
                        )
                      </td>
                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        {employeeGrandTotals.totalTransactions}
                      </td>
                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        {formatINR(employeeGrandTotals.totalPaymentAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#0284c7",
                        }}
                      >
                        {formatINR(employeeGrandTotals.salaryPaid)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#7c3aed",
                        }}
                      >
                        {formatINR(employeeGrandTotals.totalAdvancePayments)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#15803d",
                        }}
                      >
                        {formatINR(employeeGrandTotals.totalPaymentReceived)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#0369a1",
                        }}
                      >
                        {formatINR(employeeGrandTotals.recoverableAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#b45309",
                        }}
                      >
                        {formatINR(employeeGrandTotals.nonRecoverableAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#dc2626",
                        }}
                      >
                        {formatINR(employeeGrandTotals.refundAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#be123c",
                        }}
                      >
                        {formatINR(employeeGrandTotals.outstandingAmount)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {displayedEmployeeSummary.length > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  padding: "10px 14px",
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <span
                  style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}
                >
                  Showing {(empSummaryPage - 1) * summaryPageSize + 1}–
                  {Math.min(
                    empSummaryPage * summaryPageSize,
                    displayedEmployeeSummary.length,
                  )}{" "}
                  of {displayedEmployeeSummary.length} employees
                </span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    disabled={empSummaryPage === 1}
                    onClick={() => setEmpSummaryPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: "4px 10px",
                      fontSize: 12,
                      borderRadius: 4,
                      border: "1px solid #cbd5e1",
                      background: empSummaryPage === 1 ? "#f1f5f9" : "#ffffff",
                      cursor: empSummaryPage === 1 ? "not-allowed" : "pointer",
                    }}
                  >
                    Previous
                  </button>
                  <span
                    style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}
                  >
                    Page {empSummaryPage} of{" "}
                    {Math.max(
                      1,
                      Math.ceil(
                        displayedEmployeeSummary.length / summaryPageSize,
                      ),
                    )}
                  </span>
                  <button
                    disabled={
                      empSummaryPage >=
                      Math.ceil(
                        displayedEmployeeSummary.length / summaryPageSize,
                      )
                    }
                    onClick={() => setEmpSummaryPage((p) => p + 1)}
                    style={{
                      padding: "4px 10px",
                      fontSize: 12,
                      borderRadius: 4,
                      border: "1px solid #cbd5e1",
                      background:
                        empSummaryPage >=
                        Math.ceil(
                          displayedEmployeeSummary.length / summaryPageSize,
                        )
                          ? "#f1f5f9"
                          : "#ffffff",
                      cursor:
                        empSummaryPage >=
                        Math.ceil(
                          displayedEmployeeSummary.length / summaryPageSize,
                        )
                          ? "not-allowed"
                          : "pointer",
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Client-wise Payment Summary Section */}
        {(directionTab === "CLIENT_SUMMARY" || directionTab === "ALL") && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              overflow: "hidden",
              marginTop: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                background: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 15,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Client-wise Payment Summary
                  </h3>
                  {selectedTxList.length > 0 && (
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background: "#dcfce7",
                        color: "#166534",
                      }}
                    >
                      {selectedTxList.length} TXN Selected • Total{" "}
                      {formatINR(clientGrandTotals.totalAmount)}
                    </span>
                  )}
                </div>
                <p
                  style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}
                >
                  {selectedTxList.length > 0
                    ? "Showing calculated client totals for selected Transaction IDs. Click any client for full history."
                    : "Select transactions above by TXN ID to calculate client totals, or click any client to view full history."}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {selectedTxList.length > 0 && (
                  <button
                    type="button"
                    onClick={clearTxSelection}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#b91c1c",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Clear Selection ({selectedTxList.length})
                  </button>
                )}
                <button
                  onClick={handleExportClientCsv}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Export CSV
                </button>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      textAlign: "left",
                    }}
                  >
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                      }}
                    >
                      CLIENT
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      TXNS
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      TOTAL AMOUNT
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      CLIENT RECEIVED
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      ADVANCES
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      PENDING
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        fontWeight: 700,
                        color: "#475569",
                        textAlign: "right",
                      }}
                    >
                      REFUNDS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {clientSummaryLoading && selectedTxList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          padding: 24,
                          textAlign: "center",
                          color: "#64748b",
                        }}
                      >
                        Loading client payment summary...
                      </td>
                    </tr>
                  ) : displayedClientSummary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          padding: 24,
                          textAlign: "center",
                          color: "#64748b",
                        }}
                      >
                        No client transaction records found
                      </td>
                    </tr>
                  ) : (
                    displayedClientSummary
                      .slice(
                        (clientSummaryPage - 1) * summaryPageSize,
                        clientSummaryPage * summaryPageSize,
                      )
                      .map((c) => (
                        <tr
                          key={c.clientKey || c.clientName}
                          onClick={() =>
                            c.clientKey && handleOpenClientDetails(c.clientKey)
                          }
                          style={{
                            borderBottom: "1px solid #f1f5f9",
                            cursor: c.clientKey ? "pointer" : "default",
                          }}
                        >
                          <td style={{ padding: "10px 14px" }}>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>
                              {c.clientName || "Client"}
                            </div>
                            {c.phone && (
                              <div style={{ fontSize: 11, color: "#64748b" }}>
                                {c.phone}
                              </div>
                            )}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              fontWeight: 600,
                            }}
                          >
                            {c.totalTransactions || 0}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {formatINR(c.totalAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#15803d",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(c.totalReceived || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#7c3aed",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(c.totalAdvances || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#d97706",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(c.pendingAmount || 0)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              color: "#dc2626",
                              fontWeight: 600,
                            }}
                          >
                            {formatINR(c.refundAmount || 0)}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
                {displayedClientSummary.length > 0 && (
                  <tfoot>
                    <tr
                      style={{
                        background: "#f8fafc",
                        borderTop: "2px solid #cbd5e1",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      <td style={{ padding: "10px 14px" }}>
                        TOTAL ({displayedClientSummary.length}{" "}
                        {displayedClientSummary.length === 1
                          ? "Client"
                          : "Clients"}
                        )
                      </td>
                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        {clientGrandTotals.totalTransactions}
                      </td>
                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        {formatINR(clientGrandTotals.totalAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#15803d",
                        }}
                      >
                        {formatINR(clientGrandTotals.totalReceived)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#7c3aed",
                        }}
                      >
                        {formatINR(clientGrandTotals.totalAdvances)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#d97706",
                        }}
                      >
                        {formatINR(clientGrandTotals.pendingAmount)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          color: "#dc2626",
                        }}
                      >
                        {formatINR(clientGrandTotals.refundAmount)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {displayedClientSummary.length > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  padding: "10px 14px",
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <span
                  style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}
                >
                  Showing {(clientSummaryPage - 1) * summaryPageSize + 1}–
                  {Math.min(
                    clientSummaryPage * summaryPageSize,
                    displayedClientSummary.length,
                  )}{" "}
                  of {displayedClientSummary.length} clients
                </span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    disabled={clientSummaryPage === 1}
                    onClick={() =>
                      setClientSummaryPage((p) => Math.max(1, p - 1))
                    }
                    style={{
                      padding: "4px 10px",
                      fontSize: 12,
                      borderRadius: 4,
                      border: "1px solid #cbd5e1",
                      background:
                        clientSummaryPage === 1 ? "#f1f5f9" : "#ffffff",
                      cursor:
                        clientSummaryPage === 1 ? "not-allowed" : "pointer",
                    }}
                  >
                    Previous
                  </button>
                  <span
                    style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}
                  >
                    Page {clientSummaryPage} of{" "}
                    {Math.max(
                      1,
                      Math.ceil(
                        displayedClientSummary.length / summaryPageSize,
                      ),
                    )}
                  </span>
                  <button
                    disabled={
                      clientSummaryPage >=
                      Math.ceil(displayedClientSummary.length / summaryPageSize)
                    }
                    onClick={() => setClientSummaryPage((p) => p + 1)}
                    style={{
                      padding: "4px 10px",
                      fontSize: 12,
                      borderRadius: 4,
                      border: "1px solid #cbd5e1",
                      background:
                        clientSummaryPage >=
                        Math.ceil(
                          displayedClientSummary.length / summaryPageSize,
                        )
                          ? "#f1f5f9"
                          : "#ffffff",
                      cursor:
                        clientSummaryPage >=
                        Math.ceil(
                          displayedClientSummary.length / summaryPageSize,
                        )
                          ? "not-allowed"
                          : "pointer",
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Client Payment Details Modal */}
        {showClientModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 110,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 12,
                maxWidth: 860,
                width: "100%",
                padding: 20,
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 12,
                  marginBottom: 16,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {selectedClientDetails?.client?.name || "Client"} — Payment
                    Profile
                  </h3>
                  {selectedClientDetails?.client && (
                    <div
                      style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}
                    >
                      {selectedClientDetails.client.phone || ""}{" "}
                      {selectedClientDetails.client.email
                        ? `• ${selectedClientDetails.client.email}`
                        : ""}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    setShowClientModal(false);
                    setSelectedClientDetails(null);
                  }}
                  style={{
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    borderRadius: 6,
                    padding: "4px 10px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Close
                </button>
              </div>

              {clientDetailLoading || !selectedClientDetails ? (
                <div
                  style={{ padding: 32, textAlign: "center", color: "#64748b" }}
                >
                  Loading client payment details...
                </div>
              ) : (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 16 }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        Total Transactions
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        {selectedClientDetails.summary?.totalTransactions || 0}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#15803d" }}>
                        Client Received
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#166534",
                        }}
                      >
                        {formatINR(
                          selectedClientDetails.summary?.totalReceived || 0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#f5f3ff",
                        border: "1px solid #ddd6fe",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#7c3aed" }}>
                        Client Advances
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#5b21b6",
                        }}
                      >
                        {formatINR(
                          selectedClientDetails.summary?.totalAdvances || 0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#b45309" }}>
                        Pending Balance
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#92400e",
                        }}
                      >
                        {formatINR(
                          selectedClientDetails.summary?.pendingAmount || 0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#dc2626" }}>
                        Total Refunds
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#991b1b",
                        }}
                      >
                        {formatINR(
                          selectedClientDetails.summary?.refundAmount || 0,
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4
                      style={{
                        margin: "0 0 8px",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Employee / Admin Collection Breakdown
                    </h4>
                    <div
                      style={{
                        overflowX: "auto",
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 12,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: "8px 12px" }}>
                              Employee / Admin
                            </th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Txns
                            </th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Total Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedClientDetails.employeeBreakdown || [])
                            .length === 0 ? (
                            <tr>
                              <td
                                colSpan={3}
                                style={{
                                  padding: 12,
                                  textAlign: "center",
                                  color: "#64748b",
                                }}
                              >
                                No records
                              </td>
                            </tr>
                          ) : (
                            selectedClientDetails.employeeBreakdown.map(
                              (e, idx) => (
                                <tr
                                  key={idx}
                                  style={{ borderBottom: "1px solid #f1f5f9" }}
                                >
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      fontWeight: 600,
                                    }}
                                  >
                                    {e.employeeName || "Admin"}
                                  </td>
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      textAlign: "right",
                                    }}
                                  >
                                    {e.count || 0}
                                  </td>
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      textAlign: "right",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {formatINR(e.totalAmount || 0)}
                                  </td>
                                </tr>
                              ),
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h4
                      style={{
                        margin: "0 0 8px",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Date-wise Transaction History
                    </h4>
                    <div
                      style={{
                        overflowX: "auto",
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 12,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: "8px 12px" }}>TXN ID</th>
                            <th style={{ padding: "8px 12px" }}>Date</th>
                            <th style={{ padding: "8px 12px" }}>
                              Employee / Admin
                            </th>
                            <th style={{ padding: "8px 12px" }}>Type</th>
                            <th style={{ padding: "8px 12px" }}>Status</th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedClientDetails.transactions || []).map(
                            (t) => (
                              <tr
                                key={t._id}
                                style={{ borderBottom: "1px solid #f1f5f9" }}
                              >
                                <td
                                  style={{
                                    padding: "8px 12px",
                                    fontFamily: "monospace",
                                  }}
                                >
                                  {t.transactionId}
                                </td>
                                <td style={{ padding: "8px 12px" }}>
                                  {t.createdAt
                                    ? new Date(t.createdAt).toLocaleDateString(
                                        "en-IN",
                                      )
                                    : "-"}
                                </td>
                                <td style={{ padding: "8px 12px" }}>
                                  {t.employeeName || t.adminName || "-"}
                                </td>
                                <td style={{ padding: "8px 12px" }}>
                                  {t.transactionType || "-"}
                                </td>
                                <td style={{ padding: "8px 12px" }}>
                                  {t.status || "-"}
                                </td>
                                <td
                                  style={{
                                    padding: "8px 12px",
                                    textAlign: "right",
                                    fontWeight: 700,
                                  }}
                                >
                                  {formatINR(t.amount || 0)}
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Employee Payment Details Modal */}
        {showEmpModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 110,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 12,
                maxWidth: 860,
                width: "100%",
                padding: 20,
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 12,
                  marginBottom: 16,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {selectedEmpDetails?.employee?.name || "Employee"} — Payment
                    Profile
                  </h3>
                  {selectedEmpDetails?.employee && (
                    <div
                      style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}
                    >
                      {selectedEmpDetails.employee.employeeId || ""} •{" "}
                      {selectedEmpDetails.employee.email || ""}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    setShowEmpModal(false);
                    setSelectedEmpDetails(null);
                  }}
                  style={{
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    borderRadius: 6,
                    padding: "4px 10px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Close
                </button>
              </div>

              {empDetailLoading || !selectedEmpDetails ? (
                <div
                  style={{ padding: 32, textAlign: "center", color: "#64748b" }}
                >
                  Loading employee payment details...
                </div>
              ) : (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 16 }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        Total Transactions
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        {selectedEmpDetails.summary?.totalTransactions || 0}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#15803d" }}>
                        Total Payment / Collected
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#166534",
                        }}
                      >
                        {formatINR(
                          selectedEmpDetails.summary?.totalPaymentAmount ??
                            selectedEmpDetails.summary?.totalCollected ??
                            0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#1d4ed8" }}>
                        Recoverable Balance
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#1e40af",
                        }}
                      >
                        {formatINR(
                          selectedEmpDetails.summary?.outstandingAmount ??
                            selectedEmpDetails.summary?.recoverableBalance ??
                            0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#b45309" }}>
                        Non-Recoverable
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#92400e",
                        }}
                      >
                        {formatINR(
                          selectedEmpDetails.summary?.nonRecoverableAmount || 0,
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                      }}
                    >
                      <div style={{ fontSize: 11, color: "#dc2626" }}>
                        Total Refunds
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#991b1b",
                        }}
                      >
                        {formatINR(
                          selectedEmpDetails.summary?.refundAmount ??
                            selectedEmpDetails.summary?.totalRefunds ??
                            0,
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4
                      style={{
                        margin: "0 0 8px",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Customer-wise Payment Breakdown
                    </h4>
                    <div
                      style={{
                        overflowX: "auto",
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 12,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: "8px 12px" }}>Customer</th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Txns
                            </th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Total Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedEmpDetails.customerBreakdown || [])
                            .length === 0 ? (
                            <tr>
                              <td
                                colSpan={3}
                                style={{
                                  padding: 12,
                                  textAlign: "center",
                                  color: "#64748b",
                                }}
                              >
                                No customer records
                              </td>
                            </tr>
                          ) : (
                            selectedEmpDetails.customerBreakdown.map(
                              (c, idx) => (
                                <tr
                                  key={idx}
                                  style={{ borderBottom: "1px solid #f1f5f9" }}
                                >
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      fontWeight: 600,
                                    }}
                                  >
                                    {c.customerName || "General"}
                                  </td>
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      textAlign: "right",
                                    }}
                                  >
                                    {c.count || 0}
                                  </td>
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      textAlign: "right",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {formatINR(c.totalAmount || 0)}
                                  </td>
                                </tr>
                              ),
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h4
                      style={{
                        margin: "0 0 8px",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Date-wise Transaction History
                    </h4>
                    <div
                      style={{
                        overflowX: "auto",
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 12,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: "8px 12px" }}>TXN ID</th>
                            <th style={{ padding: "8px 12px" }}>Date</th>
                            <th style={{ padding: "8px 12px" }}>Customer</th>
                            <th style={{ padding: "8px 12px" }}>Type</th>
                            <th style={{ padding: "8px 12px" }}>Status</th>
                            <th
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                              }}
                            >
                              Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedEmpDetails.transactions || []).map((t) => (
                            <tr
                              key={t._id}
                              style={{ borderBottom: "1px solid #f1f5f9" }}
                            >
                              <td
                                style={{
                                  padding: "8px 12px",
                                  fontFamily: "monospace",
                                }}
                              >
                                {t.transactionId}
                              </td>
                              <td style={{ padding: "8px 12px" }}>
                                {t.createdAt
                                  ? new Date(t.createdAt).toLocaleDateString(
                                      "en-IN",
                                    )
                                  : "-"}
                              </td>
                              <td style={{ padding: "8px 12px" }}>
                                {t.customerName || "-"}
                              </td>
                              <td style={{ padding: "8px 12px" }}>
                                {t.transactionType || "-"}
                              </td>
                              <td style={{ padding: "8px 12px" }}>
                                {t.status || "-"}
                              </td>
                              <td
                                style={{
                                  padding: "8px 12px",
                                  textAlign: "right",
                                  fontWeight: 700,
                                }}
                              >
                                {formatINR(t.amount || 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* View Details Modal */}
        {showDetailModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 640,
                width: "100%",
                padding: 20,
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 10,
                  marginBottom: 14,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Transaction Details
                </h3>
                <button
                  onClick={() => setShowDetailModal(false)}
                  style={{
                    border: "none",
                    background: "none",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#64748b",
                  }}
                >
                  ✕
                </button>
              </div>

              {detailLoading || !selectedTransaction ? (
                <div
                  style={{ padding: 20, textAlign: "center", color: "#64748b" }}
                >
                  Loading details...
                </div>
              ) : (
                <div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                      marginBottom: 16,
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <span style={{ color: "#64748b" }}>Transaction ID:</span>{" "}
                      <strong style={{ color: "#0f172a" }}>
                        {selectedTransaction.transactionId}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Reference ID:</span>{" "}
                      <strong>{selectedTransaction.referenceId || "—"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Type:</span>{" "}
                      <strong>{selectedTransaction.transactionType}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Payment Method:</span>{" "}
                      <strong>{selectedTransaction.paymentMethod}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Amount:</span>{" "}
                      <strong style={{ fontSize: 14, color: "#7A131A" }}>
                        {formatINR(selectedTransaction.amount)}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Status:</span>{" "}
                      <strong>{selectedTransaction.status}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Date:</span>{" "}
                      <strong>
                        {formatDate(
                          selectedTransaction.transactionDate ||
                            selectedTransaction.createdAt,
                        )}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Recorded By:</span>{" "}
                      <strong>
                        {selectedTransaction.createdByName || "—"}
                      </strong>
                    </div>
                  </div>

                  <hr
                    style={{
                      border: "none",
                      borderTop: "1px solid #e2e8f0",
                      margin: "14px 0",
                    }}
                  />
                  <h4
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      margin: "0 0 8px 0",
                      color: "#0f172a",
                    }}
                  >
                    Associated Users &amp; References
                  </h4>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 10,
                      fontSize: 12,
                      marginBottom: 16,
                    }}
                  >
                    <div>
                      <span style={{ color: "#64748b" }}>Employee:</span>{" "}
                      <strong>
                        {selectedTransaction.employeeName ||
                          selectedTransaction.employeeId?.name ||
                          selectedTransaction.adminName ||
                          "—"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Customer:</span>{" "}
                      <strong>
                        {selectedTransaction.customerName ||
                          selectedTransaction.customerId?.name ||
                          "—"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Quotation Ref:</span>{" "}
                      <strong>
                        {selectedTransaction.quotationRef ||
                          selectedTransaction.quotationId?.quotationNumber ||
                          (typeof selectedTransaction.quotationId === "string"
                            ? selectedTransaction.quotationId
                            : "") ||
                          "—"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Invoice Ref:</span>{" "}
                      <strong>
                        {selectedTransaction.invoiceRef ||
                          selectedTransaction.invoiceId?.invoiceNumber ||
                          (typeof selectedTransaction.invoiceId === "string"
                            ? selectedTransaction.invoiceId
                            : "") ||
                          "—"}
                      </strong>
                    </div>
                  </div>

                  {selectedTransaction.transactionType ===
                    "Advance Payment" && (
                    <div
                      style={{
                        background: "#f0fdfa",
                        border: "1px solid #99f6e4",
                        borderRadius: 8,
                        padding: 12,
                        marginBottom: 14,
                        fontSize: 12,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 800,
                          color: "#0f766e",
                          marginBottom: 6,
                        }}
                      >
                        Advance Recovery Details
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 8,
                        }}
                      >
                        <div>
                          <span style={{ color: "#64748b" }}>Type:</span>{" "}
                          <strong>
                            {selectedTransaction.advanceRecoveryType ===
                            "NON_RECOVERABLE"
                              ? "Non-Recoverable Payment"
                              : "Recoverable Advance"}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#64748b" }}>
                            Recovery Mode:
                          </span>{" "}
                          <strong>
                            {selectedTransaction.recoveryMode || "—"}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#64748b" }}>Recovered:</span>{" "}
                          <strong style={{ color: "#15803d" }}>
                            {formatINR(
                              selectedTransaction.recoveredAmount || 0,
                            )}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#64748b" }}>
                            Remaining Due:
                          </span>{" "}
                          <strong style={{ color: "#b91c1c" }}>
                            {formatINR(
                              selectedTransaction.remainingBalance ??
                                (selectedTransaction.advanceRecoveryType ===
                                "NON_RECOVERABLE"
                                  ? 0
                                  : selectedTransaction.amount),
                            )}
                          </strong>
                        </div>
                      </div>
                      {Array.isArray(selectedTransaction.recoveryHistory) &&
                        selectedTransaction.recoveryHistory.length > 0 && (
                          <div
                            style={{
                              marginTop: 8,
                              borderTop: "1px solid #ccfbf1",
                              paddingTop: 6,
                            }}
                          >
                            <div style={{ fontWeight: 700, marginBottom: 4 }}>
                              Salary Recovery Ledger:
                            </div>
                            {selectedTransaction.recoveryHistory.map(
                              (rec, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    padding: "2px 0",
                                    color: "#334155",
                                  }}
                                >
                                  <span>
                                    {rec.month} ({rec.payrollReference})
                                  </span>
                                  <span>
                                    -{formatINR(rec.recoveredAmount)} (Bal:{" "}
                                    {formatINR(rec.remainingBalanceAfter)})
                                  </span>
                                </div>
                              ),
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {selectedTransaction.description && (
                    <div style={{ marginBottom: 12, fontSize: 12 }}>
                      <span
                        style={{
                          color: "#64748b",
                          display: "block",
                          marginBottom: 2,
                        }}
                      >
                        Description:
                      </span>
                      <div
                        style={{
                          background: "#f8fafc",
                          padding: 8,
                          borderRadius: 6,
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        {selectedTransaction.description}
                      </div>
                    </div>
                  )}

                  {/* Audit Timeline */}
                  {selectedTransaction.timeline &&
                    selectedTransaction.timeline.length > 0 && (
                      <div style={{ marginTop: 18 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: 10,
                          }}
                        >
                          <h4
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              margin: 0,
                              color: "#0f172a",
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <span>📜</span> Transaction Audit Trail &amp;
                            Activity
                          </h4>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#64748b",
                              background: "#f1f5f9",
                              padding: "2px 8px",
                              borderRadius: 10,
                            }}
                          >
                            {selectedTransaction.timeline.length}{" "}
                            {selectedTransaction.timeline.length === 1
                              ? "event"
                              : "events"}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 10,
                          }}
                        >
                          {selectedTransaction.timeline.map((item, idx) => {
                            const isCreated =
                              item.reason?.toLowerCase().includes("created") ||
                              !item.previousStatus;
                            const isRefunded = item.newStatus === "Refunded";
                            const isCompleted =
                              item.newStatus === "Completed" ||
                              item.newStatus === "PAID";

                            const borderAccent = isRefunded
                              ? "#dc2626"
                              : isCompleted
                                ? "#10b981"
                                : isCreated
                                  ? "#7A131A"
                                  : "#3b82f6";

                            const statusBadgeBg = isRefunded
                              ? "#fef2f2"
                              : isCompleted
                                ? "#ecfdf5"
                                : "#f1f5f9";

                            const statusBadgeColor = isRefunded
                              ? "#991b1b"
                              : isCompleted
                                ? "#065f46"
                                : "#1e293b";

                            return (
                              <div
                                key={idx}
                                style={{
                                  background: "#f8fafc",
                                  border: "1px solid #e2e8f0",
                                  borderLeft: `4px solid ${borderAccent}`,
                                  borderRadius: 8,
                                  padding: "10px 14px",
                                  boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: 6,
                                    marginBottom: 4,
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 6,
                                    }}
                                  >
                                    <span style={{ fontSize: 14 }}>
                                      {isRefunded
                                        ? "↩️"
                                        : isCompleted
                                          ? "✅"
                                          : isCreated
                                            ? "✨"
                                            : "🔄"}
                                    </span>
                                    <span
                                      style={{
                                        background: statusBadgeBg,
                                        color: statusBadgeColor,
                                        fontWeight: 700,
                                        fontSize: 11,
                                        padding: "2px 8px",
                                        borderRadius: 12,
                                        border: "1px solid rgba(0,0,0,0.05)",
                                      }}
                                    >
                                      Status: {item.newStatus}
                                      {item.previousStatus
                                        ? ` (from ${item.previousStatus})`
                                        : ""}
                                    </span>
                                  </div>
                                  <div
                                    style={{ fontSize: 11, color: "#64748b" }}
                                  >
                                    🕒 {formatDate(item.changedAt)}
                                  </div>
                                </div>
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: "#475569",
                                    marginTop: 4,
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: 4,
                                  }}
                                >
                                  <span>
                                    👤 <strong>Logged by:</strong>{" "}
                                    {item.changedByName || "System"}
                                  </span>
                                </div>
                                {item.reason && (
                                  <div
                                    style={{
                                      marginTop: 6,
                                      padding: "6px 10px",
                                      background: "#ffffff",
                                      borderRadius: 6,
                                      border: "1px solid #e2e8f0",
                                      color: "#0f172a",
                                      fontSize: 11.5,
                                      fontWeight: 500,
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 6,
                                    }}
                                  >
                                    <span style={{ color: "#7A131A" }}>💬</span>
                                    <span>{item.reason}</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Action buttons inside View Details */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 8,
                      marginTop: 18,
                      paddingTop: 14,
                      borderTop: "1px solid #e2e8f0",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const tx = selectedTransaction;
                        setShowDetailModal(false);
                        handleOpenEdit(tx);
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#f8fafc",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#334155",
                        cursor: "pointer",
                      }}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tx = selectedTransaction;
                        setShowDetailModal(false);
                        handleOpenDelete(tx);
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#fff1f2",
                        border: "1px solid #fecdd3",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#dc2626",
                        cursor: "pointer",
                      }}
                    >
                      🗑️ Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDetailModal(false)}
                      style={{
                        padding: "6px 14px",
                        background: "#0f172a",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#ffffff",
                        cursor: "pointer",
                      }}
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Record Transaction Modal */}
        {showCreateModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 520,
                width: "100%",
                padding: 20,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 10,
                  marginBottom: 14,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Record New Transaction
                </h3>
                <button
                  onClick={() => setShowCreateModal(false)}
                  style={{
                    border: "none",
                    background: "none",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#64748b",
                  }}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateSubmit}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Transaction Type *
                    </label>
                    <select
                      value={createForm.transactionType}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          transactionType: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="Payment Received">Payment Received</option>
                      <option value="Payment Sent">Payment Sent</option>
                      <option value="Refund">Refund</option>
                      <option value="Advance Payment">Advance Payment</option>
                      <option value="Salary Payment">Salary Payment</option>
                      <option value="Quotation Payment">
                        Quotation Payment
                      </option>
                      <option value="Invoice Payment">Invoice Payment</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Payment Method *
                    </label>
                    <select
                      value={createForm.paymentMethod}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          paymentMethod: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="ONLINE">ONLINE / Net Banking</option>
                      <option value="Card">Card</option>
                      <option value="Razorpay">Razorpay</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 25000"
                      value={createForm.amount}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, amount: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Status *
                    </label>
                    <select
                      value={createForm.status}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, status: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="Completed">Completed</option>
                      <option value="Pending">Pending</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Reference ID / UTR Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI123456789 or BANK-REF-99"
                    value={createForm.referenceId}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        referenceId: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Customer Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Ramesh Sharma"
                      value={createForm.customerName}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          customerName: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Employee / Admin Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Super Admin"
                      value={createForm.employeeName}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          employeeName: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Quotation Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ALT-QUO-2026-001"
                      value={createForm.quotationRef}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          quotationRef: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Invoice Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. INV-2026-001"
                      value={createForm.invoiceRef}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          invoiceRef: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Description / Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Payment details, invoice reference..."
                    value={createForm.description}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        description: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    style={{
                      padding: "8px 14px",
                      background: "#e2e8f0",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      padding: "8px 16px",
                      background: "#C8102E",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isSubmitting ? "Saving..." : "Save Transaction"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Refund Modal */}
        {showRefundModal && refundTx && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 450,
                width: "100%",
                padding: 20,
              }}
            >
              <h3
                style={{
                  margin: "0 0 10px 0",
                  fontSize: 16,
                  fontWeight: 800,
                  color: "#991b1b",
                }}
              >
                Execute Refund
              </h3>
              <p style={{ fontSize: 12, color: "#475569", marginBottom: 12 }}>
                Are you sure you want to refund transaction{" "}
                <strong>{refundTx.transactionId}</strong> for{" "}
                <strong>{formatINR(refundTx.amount)}</strong>?
              </p>
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#334155",
                    marginBottom: 4,
                  }}
                >
                  Refund Reason
                </label>
                <textarea
                  rows={2}
                  placeholder="Enter reason for refund..."
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    fontSize: 12,
                    boxSizing: "border-box",
                  }}
                />
              </div>
              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}
              >
                <button
                  onClick={() => setShowRefundModal(false)}
                  style={{
                    padding: "8px 14px",
                    background: "#e2e8f0",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmRefund}
                  disabled={isSubmitting}
                  style={{
                    padding: "8px 16px",
                    background: "#dc2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {isSubmitting ? "Processing..." : "Confirm Refund"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Transaction Modal */}
        {showEditModal && editingTx && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 540,
                width: "100%",
                padding: 22,
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#0f172a",
                    }}
                  >
                    Edit Transaction
                  </h3>
                  <span style={{ fontSize: 11, color: "#64748b" }}>
                    TXN ID: <strong>{editingTx.transactionId}</strong>
                  </span>
                </div>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingTx(null);
                  }}
                  style={{
                    border: "none",
                    background: "none",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#64748b",
                  }}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleEditSubmit}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Transaction Type *
                    </label>
                    <select
                      value={editForm.transactionType}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          transactionType: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="Payment Received">Payment Received</option>
                      <option value="Payment Sent">Payment Sent</option>
                      <option value="Refund">Refund</option>
                      <option value="Advance Payment">Advance Payment</option>
                      <option value="Salary Payment">Salary Payment</option>
                      <option value="Quotation Payment">
                        Quotation Payment
                      </option>
                      <option value="Invoice Payment">Invoice Payment</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Payment Method *
                    </label>
                    <select
                      value={editForm.paymentMethod}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          paymentMethod: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="ONLINE">ONLINE / Net Banking</option>
                      <option value="Card">Card</option>
                      <option value="Razorpay">Razorpay</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 25000"
                      value={editForm.amount}
                      onChange={(e) =>
                        setEditForm({ ...editForm, amount: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Status *
                    </label>
                    <select
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm({ ...editForm, status: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="Completed">Completed</option>
                      <option value="Pending">Pending</option>
                      <option value="Failed">Failed</option>
                      <option value="Cancelled">Cancelled</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Reference ID / UTR Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI123456789 or BANK-REF-99"
                    value={editForm.referenceId}
                    onChange={(e) =>
                      setEditForm({ ...editForm, referenceId: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Customer Name
                    </label>
                    <input
                      type="text"
                      placeholder="Customer Name"
                      value={editForm.customerName}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          customerName: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Employee / Admin Name
                    </label>
                    <input
                      type="text"
                      placeholder="Employee Name"
                      value={editForm.employeeName}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          employeeName: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Quotation Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ALT-QUO-2026-001"
                      value={editForm.quotationRef}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          quotationRef: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Invoice Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. INV-2026-001"
                      value={editForm.invoiceRef}
                      onChange={(e) =>
                        setEditForm({ ...editForm, invoiceRef: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Description / Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Payment details, invoice reference..."
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Reason for Update (Audit Log)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Corrected payment method or amount"
                    value={editForm.reason}
                    onChange={(e) =>
                      setEditForm({ ...editForm, reason: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingTx(null);
                    }}
                    style={{
                      padding: "8px 14px",
                      background: "#e2e8f0",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      padding: "8px 16px",
                      background: "#0f172a",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isSubmitting ? "Updating..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Employee Advance Modal */}
        {showAdvanceModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 560,
                width: "100%",
                padding: 22,
                maxHeight: "92vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#0f172a",
                    }}
                  >
                    💰 Issue Employee Advance
                  </h3>
                  <div style={{ fontSize: 11, color: "#64748b" }}>
                    Supports multiple advances per employee & automatic payroll
                    recovery
                  </div>
                </div>
                <button
                  onClick={() => setShowAdvanceModal(false)}
                  style={{
                    border: "none",
                    background: "none",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#64748b",
                  }}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAdvanceSubmit}>
                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Search &amp; Select Employee *
                  </label>
                  <input
                    type="text"
                    placeholder="Filter employee by name or ID..."
                    value={employeeSearchQuery}
                    onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "6px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      marginBottom: 6,
                      boxSizing: "border-box",
                    }}
                  />
                  <select
                    value={advanceForm.employeeId}
                    onChange={(e) =>
                      setAdvanceForm({
                        ...advanceForm,
                        employeeId: e.target.value,
                      })
                    }
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  >
                    <option value="">-- Select Employee --</option>
                    {employeesList
                      .filter((emp) => {
                        if (!employeeSearchQuery.trim()) return true;
                        const q = employeeSearchQuery.toLowerCase();
                        return (
                          (emp.name || "").toLowerCase().includes(q) ||
                          (emp.employeeId || "").toLowerCase().includes(q)
                        );
                      })
                      .map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} ({emp.employeeId || "NO-ID"}) —{" "}
                          {emp.department || "Staff"}
                        </option>
                      ))}
                  </select>
                </div>

                {selectedEmpAdvSummary && (
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: 10,
                      marginBottom: 12,
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr 1fr",
                      gap: 8,
                      fontSize: 11,
                    }}
                  >
                    <div>
                      <div style={{ color: "#64748b" }}>
                        Total Advance Given
                      </div>
                      <strong style={{ fontSize: 13, color: "#0f172a" }}>
                        {formatINR(selectedEmpAdvSummary.totalAdvanceReceived)}
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: "#64748b" }}>Total Recovered</div>
                      <strong style={{ fontSize: 13, color: "#15803d" }}>
                        {formatINR(selectedEmpAdvSummary.totalRecovered)}
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: "#64748b" }}>
                        Outstanding Balance
                      </div>
                      <strong style={{ fontSize: 13, color: "#b91c1c" }}>
                        {formatINR(selectedEmpAdvSummary.outstandingBalance)}
                      </strong>
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Advance Amount (₹) *
                  </label>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                    {[500, 1000, 2000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setAdvanceForm({
                            ...advanceForm,
                            amount: String(preset),
                          })
                        }
                        style={{
                          padding: "4px 10px",
                          borderRadius: 6,
                          border:
                            String(advanceForm.amount) === String(preset)
                              ? "1px solid #0f766e"
                              : "1px solid #cbd5e1",
                          background:
                            String(advanceForm.amount) === String(preset)
                              ? "#ccfbf1"
                              : "#f8fafc",
                          color: "#0f172a",
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ₹{preset.toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="1"
                    placeholder="Enter custom amount e.g. 1500"
                    value={advanceForm.amount}
                    onChange={(e) =>
                      setAdvanceForm({ ...advanceForm, amount: e.target.value })
                    }
                    required
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Transaction Date *
                    </label>
                    <input
                      type="date"
                      value={advanceForm.transactionDate}
                      onChange={(e) =>
                        setAdvanceForm({
                          ...advanceForm,
                          transactionDate: e.target.value,
                        })
                      }
                      required
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#334155",
                        marginBottom: 4,
                      }}
                    >
                      Payment Mode *
                    </label>
                    <select
                      value={advanceForm.paymentMethod}
                      onChange={(e) =>
                        setAdvanceForm({
                          ...advanceForm,
                          paymentMethod: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 6,
                    }}
                  >
                    Advance Recovery Type * (Mandatory)
                  </label>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 8,
                    }}
                  >
                    <label
                      style={{
                        border:
                          advanceForm.advanceRecoveryType === "RECOVERABLE"
                            ? "2px solid #0369a1"
                            : "1px solid #cbd5e1",
                        background:
                          advanceForm.advanceRecoveryType === "RECOVERABLE"
                            ? "#f0f9ff"
                            : "#fff",
                        borderRadius: 8,
                        padding: 10,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      <input
                        type="radio"
                        name="advanceRecoveryType"
                        value="RECOVERABLE"
                        checked={
                          advanceForm.advanceRecoveryType === "RECOVERABLE"
                        }
                        onChange={(e) =>
                          setAdvanceForm({
                            ...advanceForm,
                            advanceRecoveryType: e.target.value,
                          })
                        }
                        style={{ marginRight: 6 }}
                      />
                      <strong>1. Recoverable Advance</strong>
                      <div
                        style={{ fontSize: 10, color: "#475569", marginTop: 2 }}
                      >
                        Amount will be deducted from employee salary.
                      </div>
                    </label>
                    <label
                      style={{
                        border:
                          advanceForm.advanceRecoveryType === "NON_RECOVERABLE"
                            ? "2px solid #b45309"
                            : "1px solid #cbd5e1",
                        background:
                          advanceForm.advanceRecoveryType === "NON_RECOVERABLE"
                            ? "#fffbeb"
                            : "#fff",
                        borderRadius: 8,
                        padding: 10,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      <input
                        type="radio"
                        name="advanceRecoveryType"
                        value="NON_RECOVERABLE"
                        checked={
                          advanceForm.advanceRecoveryType === "NON_RECOVERABLE"
                        }
                        onChange={(e) =>
                          setAdvanceForm({
                            ...advanceForm,
                            advanceRecoveryType: e.target.value,
                          })
                        }
                        style={{ marginRight: 6 }}
                      />
                      <strong>2. Non-Recoverable Payment</strong>
                      <div
                        style={{ fontSize: 10, color: "#475569", marginTop: 2 }}
                      >
                        Will NOT be deducted from salary.
                      </div>
                    </label>
                  </div>
                </div>

                {advanceForm.advanceRecoveryType === "RECOVERABLE" && (
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #cbd5e1",
                      borderRadius: 8,
                      padding: 10,
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#0369a1",
                        marginBottom: 8,
                      }}
                    >
                      Advance Recovery Settings
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 10,
                      }}
                    >
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontSize: 11,
                            fontWeight: 600,
                            color: "#334155",
                            marginBottom: 4,
                          }}
                        >
                          Recovery Schedule
                        </label>
                        <select
                          value={advanceForm.recoveryMode}
                          onChange={(e) =>
                            setAdvanceForm({
                              ...advanceForm,
                              recoveryMode: e.target.value,
                            })
                          }
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            border: "1px solid #cbd5e1",
                            borderRadius: 6,
                            fontSize: 12,
                          }}
                        >
                          <option value="CURRENT_PAYROLL">
                            Recover in Current Payroll
                          </option>
                          <option value="NEXT_SALARY">
                            Recover from Next Salary
                          </option>
                          <option value="PARTIAL">Recover Partially</option>
                          <option value="CUSTOM">
                            Set Custom Recovery Amount
                          </option>
                        </select>
                      </div>
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontSize: 11,
                            fontWeight: 600,
                            color: "#334155",
                            marginBottom: 4,
                          }}
                        >
                          Target Payroll Month
                        </label>
                        <input
                          type="month"
                          value={advanceForm.targetPayrollMonth}
                          onChange={(e) =>
                            setAdvanceForm({
                              ...advanceForm,
                              targetPayrollMonth: e.target.value,
                            })
                          }
                          style={{
                            width: "100%",
                            padding: "6px 10px",
                            border: "1px solid #cbd5e1",
                            borderRadius: 6,
                            fontSize: 12,
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>
                    {(advanceForm.recoveryMode === "PARTIAL" ||
                      advanceForm.recoveryMode === "CUSTOM") && (
                      <div style={{ marginTop: 8 }}>
                        <label
                          style={{
                            display: "block",
                            fontSize: 11,
                            fontWeight: 600,
                            color: "#334155",
                            marginBottom: 4,
                          }}
                        >
                          Monthly / Custom Recovery Amount (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={advanceForm.amount || undefined}
                          placeholder={`Max ₹${advanceForm.amount || 0}`}
                          value={advanceForm.customRecoveryAmount}
                          onChange={(e) =>
                            setAdvanceForm({
                              ...advanceForm,
                              customRecoveryAmount: e.target.value,
                            })
                          }
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            border: "1px solid #cbd5e1",
                            borderRadius: 6,
                            fontSize: 12,
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div style={{ marginBottom: 14 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#334155",
                      marginBottom: 4,
                    }}
                  >
                    Remarks
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Reason for advance or special payment instructions..."
                    value={advanceForm.remarks}
                    onChange={(e) =>
                      setAdvanceForm({
                        ...advanceForm,
                        remarks: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowAdvanceModal(false)}
                    style={{
                      padding: "8px 14px",
                      background: "#e2e8f0",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      padding: "8px 16px",
                      background: "#0f766e",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isSubmitting ? "Saving..." : "Save Employee Advance"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Advance Recovery Settings Modal */}
        {showRecoveryModal && recoveryTx && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 460,
                width: "100%",
                padding: 20,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: 10,
                  marginBottom: 14,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Advance Recovery Settings — {recoveryTx.transactionId}
                </h3>
                <button
                  onClick={() => setShowRecoveryModal(false)}
                  style={{
                    border: "none",
                    background: "none",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#64748b",
                  }}
                >
                  ✕
                </button>
              </div>
              <form onSubmit={handleSaveRecoverySettings}>
                <div
                  style={{
                    background: "#f8fafc",
                    padding: 10,
                    borderRadius: 8,
                    marginBottom: 12,
                    fontSize: 12,
                  }}
                >
                  <div>
                    Employee:{" "}
                    <strong>
                      {recoveryTx.employeeName || recoveryTx.employeeId?.name}
                    </strong>
                  </div>
                  <div>
                    Amount: <strong>{formatINR(recoveryTx.amount)}</strong> |
                    Recovered:{" "}
                    <strong>
                      {formatINR(recoveryTx.recoveredAmount || 0)}
                    </strong>{" "}
                    | Due:{" "}
                    <strong style={{ color: "#b91c1c" }}>
                      {formatINR(
                        recoveryTx.remainingBalance ?? recoveryTx.amount,
                      )}
                    </strong>
                  </div>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Recovery Type
                  </label>
                  <select
                    value={recoveryForm.advanceRecoveryType}
                    onChange={(e) =>
                      setRecoveryForm({
                        ...recoveryForm,
                        advanceRecoveryType: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  >
                    <option value="RECOVERABLE">Recoverable Advance</option>
                    <option value="NON_RECOVERABLE">
                      Non-Recoverable Payment
                    </option>
                  </select>
                </div>
                {recoveryForm.advanceRecoveryType === "RECOVERABLE" && (
                  <>
                    <div style={{ marginBottom: 10 }}>
                      <label
                        style={{
                          display: "block",
                          fontSize: 11,
                          fontWeight: 700,
                          marginBottom: 4,
                        }}
                      >
                        Recovery Mode
                      </label>
                      <select
                        value={recoveryForm.recoveryMode}
                        onChange={(e) =>
                          setRecoveryForm({
                            ...recoveryForm,
                            recoveryMode: e.target.value,
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          fontSize: 12,
                        }}
                      >
                        <option value="CURRENT_PAYROLL">
                          Recover in Current Payroll
                        </option>
                        <option value="NEXT_SALARY">
                          Recover from Next Salary
                        </option>
                        <option value="PARTIAL">Recover Partially</option>
                        <option value="CUSTOM">Custom Recovery Amount</option>
                      </select>
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <label
                        style={{
                          display: "block",
                          fontSize: 11,
                          fontWeight: 700,
                          marginBottom: 4,
                        }}
                      >
                        Target Payroll Month
                      </label>
                      <input
                        type="month"
                        value={recoveryForm.targetPayrollMonth}
                        onChange={(e) =>
                          setRecoveryForm({
                            ...recoveryForm,
                            targetPayrollMonth: e.target.value,
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          fontSize: 12,
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                    {(recoveryForm.recoveryMode === "PARTIAL" ||
                      recoveryForm.recoveryMode === "CUSTOM") && (
                      <div style={{ marginBottom: 10 }}>
                        <label
                          style={{
                            display: "block",
                            fontSize: 11,
                            fontWeight: 700,
                            marginBottom: 4,
                          }}
                        >
                          Custom Recovery Amount (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={recoveryTx.remainingBalance ?? recoveryTx.amount}
                          value={recoveryForm.customRecoveryAmount}
                          onChange={(e) =>
                            setRecoveryForm({
                              ...recoveryForm,
                              customRecoveryAmount: e.target.value,
                            })
                          }
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            border: "1px solid #cbd5e1",
                            borderRadius: 6,
                            fontSize: 12,
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    )}
                  </>
                )}
                <div style={{ marginBottom: 14 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Remarks
                  </label>
                  <input
                    type="text"
                    value={recoveryForm.remarks}
                    onChange={(e) =>
                      setRecoveryForm({
                        ...recoveryForm,
                        remarks: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      fontSize: 12,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowRecoveryModal(false)}
                    style={{
                      padding: "8px 14px",
                      background: "#e2e8f0",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      padding: "8px 16px",
                      background: "#0f766e",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isSubmitting ? "Saving..." : "Update Settings"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && deletingTx && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                maxWidth: 450,
                width: "100%",
                padding: 22,
                boxShadow:
                  "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: "#fee2e2",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#dc2626",
                    fontSize: 20,
                    flexShrink: 0,
                  }}
                >
                  🗑️
                </div>
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#991b1b",
                    }}
                  >
                    Delete Transaction
                  </h3>
                  <p
                    style={{
                      margin: "2px 0 0 0",
                      fontSize: 12,
                      color: "#64748b",
                    }}
                  >
                    Permanently remove this transaction record.
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  padding: 12,
                  marginBottom: 14,
                  fontSize: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: "#64748b" }}>Transaction ID:</span>
                  <strong style={{ color: "#0f172a" }}>
                    {deletingTx.transactionId}
                  </strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: "#64748b" }}>Amount:</span>
                  <strong style={{ color: "#7A131A" }}>
                    {formatINR(deletingTx.amount)}
                  </strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: "#64748b" }}>Type &amp; Method:</span>
                  <span>
                    {deletingTx.transactionType} ({deletingTx.paymentMethod})
                  </span>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span style={{ color: "#64748b" }}>Status:</span>
                  <span>{deletingTx.status}</span>
                </div>
              </div>

              <p
                style={{
                  fontSize: 12,
                  color: "#b91c1c",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: 6,
                  padding: "8px 10px",
                  marginBottom: 16,
                }}
              >
                ⚠️ <strong>Warning:</strong> This action cannot be undone. The
                transaction will be permanently removed from all reports.
              </p>

              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeletingTx(null);
                  }}
                  disabled={isSubmitting}
                  style={{
                    padding: "8px 14px",
                    background: "#e2e8f0",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isSubmitting}
                  style={{
                    padding: "8px 16px",
                    background: "#dc2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {isSubmitting ? "Deleting..." : "Delete Transaction"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LayoutComponent>
  );
}
