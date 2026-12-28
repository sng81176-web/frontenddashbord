import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Upload,
  Eye,
  Download,
  Send,
  User,
  MapPin,
  FileText,
  Layers,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import api from "../../services/api";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;
const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/api\/?$/, "");

function resolveFileUrl(u) {
  if (!u) return "";
  return u.startsWith("http") ? u : `${API_ORIGIN}${u}`;
}

function formatDateTime(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function formatDuration(mins) {
  if (mins === null || mins === undefined) return "—";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  if (hrs < 24) return `${hrs}h ${remM}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

function DipStatusBadge({ status }) {
  const s = String(status || "PENDING").toUpperCase();
  const map = {
    APPROVED: { bg: "#DCFCE7", color: "#15803D", label: "Approved" },
    COMPLETED: { bg: "#DCFCE7", color: "#15803D", label: "Completed" },
    AWAITING_APPROVAL: { bg: "#FEF3C7", color: "#92400E", label: "Awaiting Approval" },
    REJECTED: { bg: "#FEE2E2", color: "#B91C1C", label: "Rejected" },
    PENDING: { bg: "#FBF4E3", color: "#8A6D1B", label: "Pending" },
  };
  const cfg = map[s] || map.PENDING;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 9px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        background: cfg.bg,
        color: cfg.color,
      }}
    >
      {cfg.label}
    </span>
  );
}

const FILTER_TABS = [
  { key: "ALL", label: "Timeline View" },
  { key: "PENDING", label: "Pending" },
  { key: "AWAITING", label: "Awaiting" },
  { key: "COMPLETED", label: "Completed" },
  { key: "REJECTED", label: "Rejected" },
];

export default function AdminDipPage() {
  const [board, setBoard] = useState({ summary: {}, stages: [] });
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [boardError, setBoardError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // Active Project Modal
  const [selectedCard, setSelectedCard] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [assignedToName, setAssignedToName] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type: "success" }), 4500);
  };

  const fetchBoard = useCallback(async () => {
    setLoading(true);
    setBoardError("");
    try {
      const [boardRes, empRes] = await Promise.allSettled([
        api.get(`/dip/board?search=${encodeURIComponent(search.trim())}&status=${statusFilter}`),
        api.get("/employees"),
      ]);
      if (boardRes.status === "fulfilled" && boardRes.value.data?.data) {
        setBoard(boardRes.value.data.data);
      } else if (boardRes.status === "rejected") {
        const msg =
          boardRes.reason?.response?.data?.message ||
          boardRes.reason?.message ||
          "Failed to load DIP board. Please check backend connection.";
        setBoardError(msg);
        showToast(msg, "error");
      }
      if (empRes.status === "fulfilled") {
        setEmployees(empRes.value.data?.data || empRes.value.data?.employees || []);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Failed to load DIP board.";
      setBoardError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  const openProjectModal = (card) => {
    setSelectedCard(card);
    setRemarks(card.remarks || "");
    setAssignedToName(card.assignedToName === "Unassigned" ? "" : card.assignedToName || "");
  };

  const handleStageAction = async (action) => {
    if (!selectedCard) return;
    setActionLoading(true);
    try {
      await api.patch(`/dip/projects/${selectedCard.id}/stage`, {
        action,
        remarks,
        assignedToName,
      });
      const msgMap = {
        SUBMIT: "Submitted for approval.",
        APPROVE: "Stage approved! Project moved to next stage.",
        REJECT: "Stage rejected and retained in current stage.",
        ASSIGN: "Assigned team member updated.",
        REMARKS: "Remarks saved.",
      };
      showToast(msgMap[action] || "Updated.");
      setSelectedCard(null);
      fetchBoard();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update stage.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadDoc = async (file) => {
    if (!selectedCard || !file) return;
    setActionLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("stageNumber", String(selectedCard.currentStageNumber));
      const res = await api.post(`/dip/projects/${selectedCard.id}/documents`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const newDoc = res.data?.data;
      if (newDoc) {
        setSelectedCard((prev) =>
          prev
            ? {
                ...prev,
                documents: [newDoc, ...(prev.documents || [])],
                allDocuments: [newDoc, ...(prev.allDocuments || [])],
              }
            : prev
        );
      }
      showToast("Document uploaded to stage.");
      fetchBoard();
    } catch (err) {
      showToast(err.response?.data?.message || "Document upload failed.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const summary = board.summary || {};
  const stages = board.stages || [];

  return (
    <AdminAppLayout
      title="Design In Progress (DIP)"
      subtitle="Track every project, one step at a time."
    >
      {toast.msg && (
        <div
          style={{
            marginBottom: 14,
            padding: "10px 14px",
            borderRadius: 10,
            background: toast.type === "error" ? "#FEF2F2" : "#ECFDF5",
            border: `1px solid ${toast.type === "error" ? "#FECACA" : "#A7F3D0"}`,
            color: toast.type === "error" ? "#991B1B" : "#065F46",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {toast.msg}
        </div>
      )}

      {boardError && (
        <div
          style={{
            marginBottom: 14,
            padding: "10px 14px",
            borderRadius: 10,
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span>{boardError}</span>
          <button
            type="button"
            onClick={fetchBoard}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: "1px solid #FCA5A5",
              background: "#FFFFFF",
              color: "#991B1B",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Top 7 Summary Counters */}
      <div style={styles.summaryGrid}>
        {[
          { label: "Total Leads", value: summary.totalLeads ?? 0 },
          { label: "Space Planning", value: summary.spacePlanning ?? 0 },
          { label: "Site Measurements", value: summary.siteMeasurements ?? 0 },
          { label: "Awaiting Approval", value: summary.awaitingApproval ?? 0, color: "#92400E" },
          { label: "Rejected", value: summary.rejected ?? 0, color: "#B91C1C" },
          { label: "In Progress", value: summary.inProgress ?? 0, color: "#8A6D1B" },
          { label: "Dockets Ready", value: summary.docketsReady ?? 0, color: "#15803D" },
        ].map((k) => (
          <div key={k.label} style={styles.kpiCard}>
            <div style={{ fontSize: 11.5, color: colors.textMuted, fontWeight: 600 }}>{k.label}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: k.color || colors.textPrimary, marginTop: 4 }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* 2. Search & Status Filters */}
      <div style={styles.controlsBar}>
        <div style={{ position: "relative", minWidth: 260, flex: 1, maxWidth: 380 }}>
          <Search size={14} color="#716B60" style={{ position: "absolute", left: 10, top: 11 }} />
          <input
            type="text"
            placeholder="Search Projects or Clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...styles.input, paddingLeft: 32, marginBottom: 0 }}
          />
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {FILTER_TABS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                style={{
                  padding: "7px 13px",
                  borderRadius: 9,
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 600,
                  cursor: "pointer",
                  border: active ? "1.5px solid #A77B16" : "1px solid #E9E1D0",
                  background: active ? "linear-gradient(135deg, #F6DC8D 0%, #C49A32 100%)" : "#FFFFFF",
                  color: active ? "#292929" : "#716B60",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Vertical 10-Stage Project Workflow Timeline */}
      {loading ? (
        <div style={styles.card}>Loading Design In Progress (DIP) workflow...</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {stages.map((st) => (
            <div key={st.stageNumber} style={styles.stageCard}>
              <div style={styles.stageHeader}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={styles.stageNum}>{st.stageNumber}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5, color: colors.textPrimary }}>{st.stageName}</div>
                    <div style={{ fontSize: 11.5, color: colors.textMuted }}>
                      Stage {st.stageNumber} of 10
                    </div>
                  </div>
                </div>
                <span style={styles.countPill}>{st.projects.length} Project(s)</span>
              </div>

              {st.projects.length === 0 ? (
                <div style={{ padding: "12px 16px", fontSize: 12.5, color: colors.textMuted }}>
                  No projects currently in {st.stageName}.
                </div>
              ) : (
                <div style={styles.projectCardsGrid}>
                  {st.projects.map((card) => (
                    <div
                      key={card.id}
                      onClick={() => openProjectModal(card)}
                      style={styles.projectCard}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: colors.textPrimary }}>{card.name}</div>
                          <div style={{ fontSize: 11, color: "#8A6D1B", fontWeight: 600 }}>ID: {card.id.slice(0, 8)}</div>
                        </div>
                        <DipStatusBadge status={card.status} />
                      </div>
                      <div style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.7 }}>
                        <div><User size={12} style={{ verticalAlign: "middle" }} /> <strong>Client:</strong> {card.customerName}</div>
                        <div><MapPin size={12} style={{ verticalAlign: "middle" }} /> <strong>Location:</strong> {card.location}</div>
                        <div><Layers size={12} style={{ verticalAlign: "middle" }} /> <strong>Assigned:</strong> {card.assignedToName}</div>
                        <div><Clock size={12} style={{ verticalAlign: "middle" }} /> <strong>Time in Stage:</strong> {formatDuration(card.durationMinutes)}</div>
                        {card.submittedAt && (
                          <div><strong>Submitted:</strong> {formatDateTime(card.submittedAt)}</div>
                        )}
                      </div>
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #F3EDE0", display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "#8A6D1B", fontWeight: 700 }}>
                        <span>{card.documents?.length || 0} Document(s)</span>
                        <span>Open Actions →</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 4. Project Stage Action & History Modal */}
      {selectedCard && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid #E9E1D0", paddingBottom: 12, marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: colors.textPrimary }}>{selectedCard.name}</h3>
                <div style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 3 }}>
                  Stage {selectedCard.currentStageNumber}/10: <strong>{selectedCard.currentStageName}</strong> • Client:{" "}
                  <strong>{selectedCard.customerName}</strong> • Duration:{" "}
                  <strong>{formatDuration(selectedCard.durationMinutes)}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                style={{ border: "none", background: "none", fontSize: 18, cursor: "pointer", color: colors.textMuted }}
              >
                ✕
              </button>
            </div>

            {/* Assign Team Member & Remarks */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <div>
                <label style={styles.label}>Assigned Team Member</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <select
                    value={assignedToName}
                    onChange={(e) => setAssignedToName(e.target.value)}
                    style={{ ...styles.input, marginBottom: 0 }}
                  >
                    <option value="">Select Employee...</option>
                    {employees.map((emp) => (
                      <option key={emp.id || emp._id} value={emp.fullName || emp.name}>
                        {emp.fullName || emp.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-secondary" onClick={() => handleStageAction("ASSIGN")} disabled={actionLoading}>
                    Assign
                  </button>
                </div>
              </div>
              <div>
                <label style={styles.label}>Stage Remarks</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    placeholder="Enter stage remarks..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    style={{ ...styles.input, marginBottom: 0 }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={() => handleStageAction("REMARKS")} disabled={actionLoading}>
                    Save
                  </button>
                </div>
              </div>
            </div>

            {/* Documents Upload & List */}
            <div style={{ background: "#FFFDF7", border: "1px solid #E9E1D0", borderRadius: 10, padding: 12, marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <strong style={{ fontSize: 13, color: "#8A6D1B" }}>
                  Stage {selectedCard.currentStageNumber} Documents ({selectedCard.documents?.length || 0})
                </strong>
                <label className="btn btn-primary" style={{ padding: "5px 10px", fontSize: 12, cursor: "pointer" }}>
                  <Upload size={13} /> Upload Document
                  <input
                    type="file"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadDoc(f);
                    }}
                  />
                </label>
              </div>
              {(selectedCard.documents || []).length === 0 ? (
                <div style={{ fontSize: 12, color: colors.textMuted }}>No documents uploaded for this stage yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {selectedCard.documents.map((doc) => {
                    const url = resolveFileUrl(doc.fileUrl);
                    return (
                      <div key={doc.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", background: "#FFFFFF", borderRadius: 8, border: "1px solid #E9E1D0", fontSize: 12 }}>
                        <span>
                          <FileText size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />
                          <strong>{doc.fileName}</strong> • {doc.uploadedBy || "Admin"} ({formatDateTime(doc.createdAt)})
                        </span>
                        <div style={{ display: "flex", gap: 6 }}>
                          <a href={url} target="_blank" rel="noreferrer" className="btn btn-secondary" style={styles.xsBtn}>
                            <Eye size={12} /> View
                          </a>
                          <a href={url} download={doc.fileName} className="btn btn-secondary" style={styles.xsBtn}>
                            <Download size={12} /> Download
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Manual Approval Workflow Actions */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", marginBottom: 16 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleStageAction("SUBMIT")}
                disabled={actionLoading}
              >
                <Send size={13} /> Submit for Approval
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: "#15803D", borderColor: "#15803D", color: "#FFFFFF" }}
                onClick={() => handleStageAction("APPROVE")}
                disabled={actionLoading}
              >
                <CheckCircle2 size={13} /> Approve &amp; Move Next
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ color: "#B91C1C", borderColor: "#FECACA", background: "#FEF2F2" }}
                onClick={() => handleStageAction("REJECT")}
                disabled={actionLoading}
              >
                <XCircle size={13} /> Reject
              </button>
            </div>

            {/* Stage Duration & History Table */}
            <div style={{ borderTop: "1px solid #E9E1D0", paddingTop: 12 }}>
              <strong style={{ fontSize: 13, color: colors.textPrimary }}>Stage Duration &amp; History</strong>
              <div style={{ overflowX: "auto", marginTop: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: "#FBF4E3", textAlign: "left" }}>
                      <th style={styles.th}>Stage</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Started</th>
                      <th style={styles.th}>Submitted</th>
                      <th style={styles.th}>Approved / Rejected</th>
                      <th style={styles.th}>Duration</th>
                      <th style={styles.th}>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedCard.stageHistory || []).map((h) => (
                      <tr key={h.id} style={{ borderBottom: "1px solid #F3EDE0" }}>
                        <td style={styles.td}>{h.stageNumber}. {h.stageName}</td>
                        <td style={styles.td}><DipStatusBadge status={h.status} /></td>
                        <td style={styles.td}>{formatDateTime(h.startedAt)}</td>
                        <td style={styles.td}>{formatDateTime(h.submittedAt)}</td>
                        <td style={styles.td}>
                          {h.approvedAt
                            ? `Approved: ${formatDateTime(h.approvedAt)} (${h.actionBy || ""})`
                            : h.rejectedAt
                            ? `Rejected: ${formatDateTime(h.rejectedAt)} (${h.actionBy || ""})`
                            : "—"}
                        </td>
                        <td style={styles.td}>{formatDuration(h.durationMinutes)}</td>
                        <td style={styles.td}>{h.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminAppLayout>
  );
}

const styles = {
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderLeft: "3px solid #C49A32",
    borderRadius: 12,
    padding: "12px 14px",
    boxShadow: shadows.card,
  },
  controlsBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 16,
  },
  card: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderRadius: 14,
    padding: 18,
    boxShadow: shadows.card,
  },
  stageCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderRadius: 14,
    overflow: "hidden",
    boxShadow: shadows.card,
  },
  stageHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "11px 16px",
    background: "linear-gradient(90deg, #FBF4E3 0%, #FFFDF7 100%)",
    borderBottom: "1px solid #E9E1D0",
  },
  stageNum: {
    width: 28,
    height: 28,
    borderRadius: 8,
    background: "#C49A32",
    color: "#FFFFFF",
    fontWeight: 800,
    fontSize: 13,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },
  countPill: {
    fontSize: 12,
    fontWeight: 700,
    padding: "3px 10px",
    borderRadius: 999,
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    color: "#8A6D1B",
  },
  projectCardsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: 12,
    padding: 14,
  },
  projectCard: {
    border: "1px solid #E9E1D0",
    borderRadius: 10,
    padding: 12,
    background: "#FFFDF7",
    cursor: "pointer",
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #E9E1D0",
    fontSize: 12.5,
    boxSizing: "border-box",
    background: "#FFFFFF",
  },
  label: {
    display: "block",
    fontSize: 11.5,
    fontWeight: 700,
    color: "#716B60",
    marginBottom: 4,
  },
  xsBtn: {
    padding: "4px 8px",
    fontSize: 11.5,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  th: {
    padding: "8px 10px",
    fontSize: 11,
    color: "#716B60",
    fontWeight: 700,
  },
  td: {
    padding: "8px 10px",
    color: "#292929",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    padding: 16,
  },
  modalCard: {
    background: "#FFFFFF",
    borderRadius: 14,
    padding: 20,
    width: "100%",
    maxWidth: 880,
    maxHeight: "90vh",
    overflowY: "auto",
    boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
  },
};
