import { useState, useEffect } from "react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  formatINR,
  formatShortDate,
  maskAccountNumber,
  todayISO,
} from "./financeData";

const backdropStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 23, 42, 0.55)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 10020,
  padding: 16,
};

const cardStyle = {
  background: "#FFFFFF",
  borderRadius: 14,
  width: "100%",
  maxWidth: 640,
  maxHeight: "90vh",
  overflowY: "auto",
  border: "1px solid #E9E1D0",
  boxShadow: "0 20px 45px rgba(15, 23, 42, 0.2)",
};

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "16px 20px",
  borderBottom: "1px solid #F1ECE1",
  background: "#FFFDF7",
};

const bodyStyle = { padding: 20 };
const footerStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 10,
  padding: "14px 20px",
  borderTop: "1px solid #F1ECE1",
  background: "#FFFDF7",
};

const labelStyle = {
  display: "block",
  fontSize: 12,
  fontWeight: 700,
  color: "#475569",
  marginBottom: 4,
};

const grid2 = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
  marginBottom: 12,
};

export function AccountModal({ open, mode = "add", initialData, onClose, onSave }) {
  const [form, setForm] = useState({
    accountName: "",
    accountType: "Bank Account",
    bankName: "",
    accountNumber: "",
    openingBalance: 0,
    status: "Active",
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (initialData) {
      setForm({ ...initialData });
    } else {
      setForm({
        accountName: "",
        accountType: "Bank Account",
        bankName: "",
        accountNumber: "",
        openingBalance: 0,
        status: "Active",
      });
    }
  }, [open, initialData]);

  if (!open) return null;
  const isView = mode === "view";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.accountName.trim()) return setErr("Account Name is required.");
    if (!form.bankName.trim()) return setErr("Bank / Cash Location Name is required.");
    if (Number(form.openingBalance) < 0) return setErr("Opening Balance cannot be negative.");
    onSave({ ...form, openingBalance: Number(form.openingBalance || 0) });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
            {isView ? "Account Details" : mode === "edit" ? "Edit Cash / Bank Account" : "Add Cash / Bank Account"}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Account Name *</label>
                <input className="form-control" disabled={isView} value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Account Type *</label>
                <select className="form-control" disabled={isView} value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })}>
                  <option value="Bank Account">Bank Account</option>
                  <option value="Cash Account">Cash Account</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Bank Name *</label>
                <input className="form-control" disabled={isView} value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Account Number</label>
                <input
                  className="form-control"
                  disabled={isView}
                  value={isView ? maskAccountNumber(form.accountNumber) : form.accountNumber}
                  onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                />
              </div>
              <div>
                <label style={labelStyle}>Opening Balance (₹)</label>
                <input type="number" className="form-control" disabled={isView} value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Account Status</label>
                <select className="form-control" disabled={isView} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
            {!isView && <button type="submit" className="btn btn-primary">Save Account</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExpenseModal({ open, mode = "add", initialData, accounts, onClose, onSave }) {
  const [form, setForm] = useState({
    refId: "",
    title: "",
    category: EXPENSE_CATEGORIES[0],
    amount: "",
    date: todayISO(),
    paymentMethod: PAYMENT_METHODS[0],
    paidBy: "ARU Super Admin",
    vendorName: "",
    reference: "",
    description: "",
    receiptName: "",
    receiptDataUrl: "",
    status: "Approved",
    accountId: accounts[0]?.id || "",
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (initialData) {
      setForm({ ...initialData });
    } else {
      setForm({
        refId: `EXP-${Math.floor(2000 + Math.random() * 7999)}`,
        title: "",
        category: EXPENSE_CATEGORIES[0],
        amount: "",
        date: todayISO(),
        paymentMethod: PAYMENT_METHODS[0],
        paidBy: "ARU Super Admin",
        vendorName: "",
        reference: "",
        description: "",
        receiptName: "",
        receiptDataUrl: "",
        status: "Approved",
        accountId: accounts[0]?.id || "",
      });
    }
  }, [open, initialData, accounts]);

  if (!open) return null;
  const isView = mode === "view";

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((p) => ({ ...p, receiptName: file.name, receiptDataUrl: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setErr("Expense Title is required.");
    if (!form.amount || Number(form.amount) <= 0) return setErr("Valid Expense Amount is required.");
    onSave({ ...form, amount: Number(form.amount), party: form.vendorName || form.paidBy });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
            {isView ? `Expense Details (${form.refId || form.id})` : mode === "edit" ? "Edit Expense" : "Add Expense"}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Expense ID</label>
                <input className="form-control" disabled value={form.refId} />
              </div>
              <div>
                <label style={labelStyle}>Expense Title *</label>
                <input className="form-control" disabled={isView} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Expense Category *</label>
                <select className="form-control" disabled={isView} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Expense Amount (₹) *</label>
                <input type="number" className="form-control" disabled={isView} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Expense Date *</label>
                <input type="date" className="form-control" disabled={isView} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Payment Method</label>
                <select className="form-control" disabled={isView} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Paid By</label>
                <input className="form-control" disabled={isView} value={form.paidBy} onChange={(e) => setForm({ ...form, paidBy: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Vendor Name</label>
                <input className="form-control" disabled={isView} value={form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Transaction Reference</label>
                <input className="form-control" disabled={isView} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Approval Status</label>
                <select className="form-control" disabled={isView} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Description</label>
              <textarea className="form-control" rows={2} disabled={isView} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Receipt / Invoice Upload</label>
              {!isView && <input type="file" accept="image/*,.pdf" className="form-control" onChange={handleFile} />}
              {form.receiptName && (
                <div style={{ marginTop: 8, fontSize: 12, color: "#0F172A", display: "flex", alignItems: "center", gap: 10 }}>
                  <span>📎 {form.receiptName}</span>
                  {form.receiptDataUrl && (
                    <a href={form.receiptDataUrl} download={form.receiptName} style={{ color: "#A77B16", fontWeight: 700 }}>
                      Download Receipt
                    </a>
                  )}
                </div>
              )}
              {form.receiptDataUrl && form.receiptDataUrl.startsWith("data:image") && (
                <img src={form.receiptDataUrl} alt="Receipt preview" style={{ marginTop: 8, maxHeight: 160, borderRadius: 8, border: "1px solid #E2E8F0" }} />
              )}
            </div>
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
            {!isView && <button type="submit" className="btn btn-primary">Save Expense</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

export function IncomeModal({ open, mode = "add", initialData, onClose, onSave }) {
  const [form, setForm] = useState({
    refId: "",
    party: "",
    projectName: "",
    invoiceNumber: "",
    category: INCOME_CATEGORIES[0],
    amount: "",
    date: todayISO(),
    paymentMethod: PAYMENT_METHODS[0],
    reference: "",
    description: "",
    status: "Completed",
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (initialData) {
      setForm({ ...initialData });
    } else {
      setForm({
        refId: `INC-${Math.floor(1000 + Math.random() * 8999)}`,
        party: "",
        projectName: "",
        invoiceNumber: `INV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
        category: INCOME_CATEGORIES[0],
        amount: "",
        date: todayISO(),
        paymentMethod: PAYMENT_METHODS[0],
        reference: "",
        description: "",
        status: "Completed",
      });
    }
  }, [open, initialData]);

  if (!open) return null;
  const isView = mode === "view";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.party.trim()) return setErr("Client Name is required.");
    if (!form.amount || Number(form.amount) <= 0) return setErr("Valid Amount is required.");
    onSave({
      ...form,
      amount: Number(form.amount),
      title: `${form.category} — ${form.party}`,
    });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
            {isView ? `Income Details (${form.refId || form.id})` : mode === "edit" ? "Edit Income" : "Add Income"}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Income ID</label>
                <input className="form-control" disabled value={form.refId} />
              </div>
              <div>
                <label style={labelStyle}>Client Name *</label>
                <input className="form-control" disabled={isView} value={form.party} onChange={(e) => setForm({ ...form, party: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Project Name</label>
                <input className="form-control" disabled={isView} value={form.projectName} onChange={(e) => setForm({ ...form, projectName: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Invoice Number</label>
                <input className="form-control" disabled={isView} value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Income Category</label>
                <select className="form-control" disabled={isView} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Amount (₹) *</label>
                <input type="number" className="form-control" disabled={isView} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Received Date</label>
                <input type="date" className="form-control" disabled={isView} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Payment Method</label>
                <select className="form-control" disabled={isView} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Transaction Reference</label>
                <input className="form-control" disabled={isView} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Payment Status</label>
                <select className="form-control" disabled={isView} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Completed">Completed</option>
                  <option value="Pending">Pending</option>
                  <option value="Partial">Partial</option>
                </select>
              </div>
            </div>
            <div>
              <label style={labelStyle}>Description</label>
              <textarea className="form-control" rows={2} disabled={isView} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
            {!isView && <button type="submit" className="btn btn-primary">Save Income</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

export function ReceivePaymentModal({ open, clientProjects, transactions, onClose, onSave }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [receivedNow, setReceivedNow] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentMode, setPaymentMode] = useState(PAYMENT_METHODS[0]);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    setSelectedProjectId(clientProjects[0]?.id || "");
    setReceivedNow("");
    setPaymentDate(todayISO());
    setPaymentMode(PAYMENT_METHODS[0]);
    setReference("");
    setNotes("");
  }, [open, clientProjects]);

  if (!open) return null;

  const project = clientProjects.find((p) => p.id === selectedProjectId) || clientProjects[0];
  const totalAmount = Number(project?.totalAmount || 0);
  const prevReceived = Number(project?.previouslyReceived || 0);
  const newPay = Number(receivedNow || 0);
  const remaining = Math.max(0, totalAmount - prevReceived - newPay);

  const history = transactions.filter(
    (t) => t.direction === "IN" && project && (t.projectName === project.projectName || t.party === project.clientName)
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!project) return setErr("Select a client project.");
    if (!newPay || newPay <= 0) return setErr("Enter a valid payment amount.");
    if (newPay > totalAmount - prevReceived) return setErr("Payment exceeds remaining project balance.");
    onSave({
      projectId: project.id,
      clientName: project.clientName,
      projectName: project.projectName,
      invoiceNumber: project.invoiceNumber,
      amount: newPay,
      date: paymentDate,
      paymentMethod: paymentMode,
      reference,
      description: notes || `Payment received for ${project.projectName}`,
    });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Receive Client Payment</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Select Client &amp; Project</label>
                <select className="form-control" value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
                  {clientProjects.map((p) => (
                    <option key={p.id} value={p.id}>{p.clientName} — {p.projectName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Invoice Number</label>
                <input className="form-control" disabled value={project?.invoiceNumber || "—"} />
              </div>
              <div>
                <label style={labelStyle}>Total Project Amount</label>
                <input className="form-control" disabled value={formatINR(totalAmount)} />
              </div>
              <div>
                <label style={labelStyle}>Previously Received Amount</label>
                <input className="form-control" disabled value={formatINR(prevReceived)} />
              </div>
              <div>
                <label style={labelStyle}>Payment Received Now (₹) *</label>
                <input type="number" className="form-control" value={receivedNow} onChange={(e) => setReceivedNow(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Remaining Amount (Auto-Calculated)</label>
                <input className="form-control" disabled style={{ fontWeight: 700, color: "#B45309", background: "#FFFDF7" }} value={formatINR(remaining)} />
              </div>
              <div>
                <label style={labelStyle}>Payment Date</label>
                <input type="date" className="form-control" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Payment Mode</label>
                <select className="form-control" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Transaction Reference</label>
                <input className="form-control" value={reference} onChange={(e) => setReference(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Payment Notes</label>
                <input className="form-control" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>

            {history.length > 0 && (
              <div style={{ marginTop: 14, background: "#FFFDF7", border: "1px solid #E9E1D0", borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#8A6D1B", marginBottom: 6 }}>
                  Payment History ({project?.clientName})
                </div>
                {history.map((h) => (
                  <div key={h.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", borderBottom: "1px dashed #E9E1D0" }}>
                    <span>{formatShortDate(h.date)} • {h.paymentMethod} {h.reference ? `(${h.reference})` : ""}</span>
                    <strong style={{ color: "#16A34A" }}>{formatINR(h.amount)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Record Payment</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SalaryModal({ open, mode = "add", initialData, onClose, onSave }) {
  const [form, setForm] = useState({
    employeeName: "",
    employeeId: "",
    monthlySalary: 0,
    salaryMonth: todayISO().slice(0, 7),
    paymentDate: todayISO(),
    paymentMethod: "Bank Transfer",
    bonus: 0,
    deductions: 0,
    status: "Paid",
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (initialData) {
      setForm({ ...initialData, paymentDate: initialData.paymentDate || todayISO() });
    } else {
      setForm({
        employeeName: "",
        employeeId: `EMP0${Math.floor(10 + Math.random() * 89)}`,
        monthlySalary: 35000,
        salaryMonth: todayISO().slice(0, 7),
        paymentDate: todayISO(),
        paymentMethod: "Bank Transfer",
        bonus: 0,
        deductions: 0,
        status: "Paid",
      });
    }
  }, [open, initialData]);

  if (!open) return null;

  const netSalary = Math.max(0, Number(form.monthlySalary || 0) + Number(form.bonus || 0) - Number(form.deductions || 0));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.employeeName.trim()) return setErr("Employee Name is required.");
    if (Number(form.monthlySalary) <= 0) return setErr("Monthly Salary must be greater than 0.");
    onSave({
      ...form,
      monthlySalary: Number(form.monthlySalary),
      bonus: Number(form.bonus || 0),
      deductions: Number(form.deductions || 0),
      netSalary,
    });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
            {mode === "edit" ? "Edit / Pay Salary" : "Pay / Add Employee Salary"}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Employee Name *</label>
                <input className="form-control" value={form.employeeName} onChange={(e) => setForm({ ...form, employeeName: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Employee ID</label>
                <input className="form-control" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Monthly Salary (₹) *</label>
                <input type="number" className="form-control" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Salary Month</label>
                <input type="month" className="form-control" value={form.salaryMonth} onChange={(e) => setForm({ ...form, salaryMonth: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Bonus (₹)</label>
                <input type="number" className="form-control" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Deductions (₹)</label>
                <input type="number" className="form-control" value={form.deductions} onChange={(e) => setForm({ ...form, deductions: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Net Salary (Auto)</label>
                <input className="form-control" disabled style={{ fontWeight: 700, color: "#16A34A", background: "#F0FDF4" }} value={formatINR(netSalary)} />
              </div>
              <div>
                <label style={labelStyle}>Payment Method</label>
                <select className="form-control" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Payment Date</label>
                <input type="date" className="form-control" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Payment Status</label>
                <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            </div>
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Salary</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdvanceModal({ open, mode = "give", advanceTx = null, onClose, onSave }) {
  const [form, setForm] = useState({
    party: "",
    amount: "",
    date: todayISO(),
    reason: "",
    paymentMethod: "UPI",
    expectedRecoveryDate: "",
    notes: "",
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (mode === "recover" && advanceTx) {
      const remaining = Math.max(0, Number(advanceTx.amount || 0) - Number(advanceTx.recoveredAmount || 0));
      setForm({
        party: advanceTx.party || "",
        amount: String(remaining),
        date: todayISO(),
        reason: "Advance partial/full recovery",
        paymentMethod: "Cash",
        expectedRecoveryDate: "",
        notes: `Recovery against ${advanceTx.refId || advanceTx.id}`,
      });
    } else {
      setForm({
        party: "",
        amount: "",
        date: todayISO(),
        reason: "",
        paymentMethod: "UPI",
        expectedRecoveryDate: "",
        notes: "",
      });
    }
  }, [open, mode, advanceTx]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.party.trim()) return setErr("Employee / Vendor Name is required.");
    if (!form.amount || Number(form.amount) <= 0) return setErr("Valid amount is required.");
    onSave({ ...form, amount: Number(form.amount), mode, relatedAdvanceId: advanceTx?.id || null });
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
            {mode === "recover" ? `Recover Advance (${advanceTx?.party})` : "Give Employee / Vendor Advance"}
          </h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={bodyStyle}>
            {err && <div className="alert alert-error" style={{ marginBottom: 12 }}>{err}</div>}
            <div style={grid2}>
              <div>
                <label style={labelStyle}>Employee / Vendor Name *</label>
                <input className="form-control" disabled={mode === "recover"} value={form.party} onChange={(e) => setForm({ ...form, party: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>{mode === "recover" ? "Recovery Amount (₹) *" : "Advance Amount (₹) *"}</label>
                <input type="number" className="form-control" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Date</label>
                <input type="date" className="form-control" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>Payment Method</label>
                <select className="form-control" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              {mode === "give" && (
                <>
                  <div>
                    <label style={labelStyle}>Reason</label>
                    <input className="form-control" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
                  </div>
                  <div>
                    <label style={labelStyle}>Expected Recovery Date</label>
                    <input type="date" className="form-control" value={form.expectedRecoveryDate} onChange={(e) => setForm({ ...form, expectedRecoveryDate: e.target.value })} />
                  </div>
                </>
              )}
            </div>
            <div>
              <label style={labelStyle}>Notes</label>
              <textarea className="form-control" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <div style={footerStyle}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">{mode === "recover" ? "Record Recovery" : "Give Advance"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const closeBtnStyle = {
  background: "none",
  border: "none",
  fontSize: 18,
  cursor: "pointer",
  color: "#64748B",
};
