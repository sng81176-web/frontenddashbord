import { useState } from "react";

export function DeleteEmployeeModal({ employee, loading, onConfirm, onCancel }) {
  const [reason, setReason] = useState("");
  if (!employee) return null;

  const formattedSalary =
    employee.salary !== undefined && employee.salary !== null && Number(employee.salary) > 0
      ? `₹${Math.round(Number(employee.salary)).toLocaleString("en-IN")}/mo`
      : "Not Set";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: 20,
      }}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: 16,
          width: "100%",
          maxWidth: 480,
          padding: 24,
          boxShadow: "0 24px 48px rgba(0, 0, 0, 0.25)",
          border: "1px solid #FECACA",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 24 }}>🗑️</span>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#991B1B" }}>
              Delete Employee (Safe Soft Delete)
            </h3>
            <p style={{ margin: 0, fontSize: 12, color: "#64748B" }}>
              Account access will be revoked immediately. Historical records stay preserved.
            </p>
          </div>
        </div>

        <div
          style={{
            background: "#F8FAFC",
            border: "1px solid #E2E8F0",
            borderRadius: 10,
            padding: 14,
            marginBottom: 14,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            fontSize: 13,
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>Employee Name</div>
            <div style={{ fontWeight: 700, color: "#0F172A" }}>{employee.name}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>Employee ID</div>
            <div style={{ fontWeight: 700, color: "#A77B16" }}>{employee.employeeId || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>Phone Number</div>
            <div style={{ fontWeight: 600, color: "#334155" }}>{employee.phone || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>Current Salary</div>
            <div style={{ fontWeight: 700, color: "#0F172A" }}>{formattedSalary}</div>
          </div>
        </div>

        <div
          style={{
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            borderRadius: 8,
            padding: "10px 12px",
            fontSize: 12,
            color: "#991B1B",
            marginBottom: 14,
            lineHeight: 1.5,
          }}
        >
          <strong>Warning:</strong> This immediately revokes app access, invalidates active login sessions, removes the employee from active listings, and blocks new project/task assignments. Salary, attendance, payment, CRM, and audit history remain safely preserved.
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#334155", marginBottom: 6 }}>
            Deletion Reason (Optional)
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Resigned / Contract completed"
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: 8,
              border: "1px solid #CBD5E1",
              fontSize: 13,
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setReason("");
              onCancel();
            }}
            style={{
              padding: "9px 16px",
              borderRadius: 8,
              border: "1px solid #CBD5E1",
              background: "#FFFFFF",
              color: "#475569",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm(reason)}
            style={{
              padding: "9px 18px",
              borderRadius: 8,
              border: "none",
              background: "#DC2626",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {loading ? "Deleting..." : "Confirm Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
