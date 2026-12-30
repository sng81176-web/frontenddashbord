import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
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
  Calendar,
  PlayCircle,
  Trash2,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import ConfirmModal from "../../components/ConfirmModal";
import api from "../../services/api";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;
const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/api\/?$/, "");

function resolveFileUrl(u) {
  if (!u) return "";
  return u.startsWith("http") || u.startsWith("data:") || u.startsWith("blob:") ? u : `${API_ORIGIN}${u}`;
}

function urlToBlobSync(dataUri) {
  const [header, b64] = String(dataUri).split(",");
  const mime = (header.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
  const bin = atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function fetchAsBlob(url) {
  if (String(url).startsWith("data:")) return urlToBlobSync(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error("File not found on server storage — please delete and re-upload.");
  return res.blob();
}

async function viewFile(url, onError) {
  if (!url) return;
  try {
    const blob = await fetchAsBlob(url);
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    if (onError) onError(err?.message || "Unable to open file.");
  }
}

async function downloadFile(url, filename = "document", onError) {
  if (!url) return;
  try {
    const blob = await fetchAsBlob(url);
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  } catch (err) {
    if (onError) onError(err?.message || "Unable to download file.");
  }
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

function formatShortDate(d) {
  if (!d) return "Not set";
  try {
    return new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Not set";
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
  { key: "FOLLOW_UP", label: "Follow Up Schedule" },
];

export default function AdminDipPage() {
  const navigate = useNavigate();
  const stageRowRefs = useRef({});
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
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, type: null, id: null, label: "", loading: false });
  const [assignedToName, setAssignedToName] = useState("");
  const [measurementDate, setMeasurementDate] = useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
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
    setMeasurementDate(card.measurementDate ? new Date(card.measurementDate).toISOString().split("T")[0] : "");
    setNextFollowUpAt(card.nextFollowUpAt ? new Date(card.nextFollowUpAt).toISOString().split("T")[0] : "");
  };

  const handleToggleWalkthrough = async (e, card) => {
    e.stopPropagation();
    try {
      await api.patch(`/dip/projects/${card.id}/stage`, {
        action: "WALKTHROUGH",
        walkthroughDone: !card.walkthroughDone,
      });
      showToast(!card.walkthroughDone ? "Walkthrough marked complete." : "Walkthrough unmarked.");
      fetchBoard();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update walkthrough.", "error");
    }
  };

  const handleStageAction = async (action, cardOverride = null) => {
    const targetCard = cardOverride || selectedCard;
    if (!targetCard) return;
    setActionLoading(true);
    try {
      await api.patch(`/dip/projects/${targetCard.id}/stage`, {
        action,
        remarks: cardOverride ? "" : remarks,
        assignedToName: cardOverride ? targetCard.assignedToName : assignedToName,
        measurementDate: cardOverride ? targetCard.measurementDate : (measurementDate || null),
        nextFollowUpAt: cardOverride ? targetCard.nextFollowUpAt : (nextFollowUpAt || null),
      });
      const msgMap = {
        DATES: "Measurement & Follow Up dates saved.",
        SUBMIT: "Submitted for approval.",
        APPROVE: "Stage approved! Project moved to next stage.",
        REJECT: "Stage rejected and retained in current stage.",
        BACK: "Project moved back to previous stage.",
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

  const handleOrderRaisedAndMove = async (projectId, projectTitle = "") => {
    setActionLoading(true);
    try {
      await api.patch(`/dip/projects/${projectId}/stage`, {
        action: "ORDER_RAISED",
        remarks: "Order Raised & Moved to Projects Management",
      });
      showToast(`${projectTitle || "Project"} — Order Raised & Moved to Projects Management.`);
      setSelectedCard(null);
      navigate(`/admin/sites?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to move project to Projects Management.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm.id || !selectedCard) return;
    setDeleteConfirm((p) => ({ ...p, loading: true }));
    try {
      if (deleteConfirm.type === "DOC") {
        await api.delete(`/dip/projects/${selectedCard.id}/documents/${deleteConfirm.id}`);
        setSelectedCard((prev) =>
          prev
            ? { ...prev, documents: (prev.documents || []).filter((d) => d.id !== deleteConfirm.id) }
            : prev
        );
        showToast("Document deleted.");
        fetchBoard();
      } else if (deleteConfirm.type === "PROJECT") {
        await api.delete(`/dip/projects/${deleteConfirm.id}`);
        showToast("DIP project deleted.");
        setSelectedCard(null);
        fetchBoard();
      }
      setDeleteConfirm({ open: false, type: null, id: null, label: "", loading: false });
    } catch (err) {
      showToast(err.response?.data?.message || "Delete failed.", "error");
      setDeleteConfirm((p) => ({ ...p, loading: false }));
    }
  };

  const handleUploadDoc = async (file) => {
    if (!selectedCard || !file) return;
    if (
      selectedCard.currentStageName === "3D Renders" &&
      file.type !== "application/pdf" &&
      !/\.pdf$/i.test(file.name)
    ) {
      showToast("Only PDF documents are allowed in 3D Renders (no video uploads).", "error");
      return;
    }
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

      {/* 1. Top Summary Counters */}
      <div style={styles.summaryGrid}>
        {[
          { label: "Total Leads", value: summary.totalLeads ?? 0 },
          { label: "Space Planning", value: summary.spacePlanning ?? 0 },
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
        <div
          onClick={() => setStatusFilter((prev) => (prev === "FOLLOW_UP" ? "ALL" : "FOLLOW_UP"))}
          style={{
            ...styles.kpiCard,
            background: "linear-gradient(135deg, #FFFDF7 0%, #FBF4E3 100%)",
            borderColor: statusFilter === "FOLLOW_UP" ? "#A77B16" : "#E8C96D",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: 11.5, color: "#8A6D1B", fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
            <Calendar size={13} /> Follow Up Schedule
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#292929", marginTop: 4 }}>
            {summary.followUpSchedule ?? 0}
          </div>
        </div>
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

      {/* 3. Side-by-Side: 8-Stage Timeline (Left) + Follow Up Scheduled Leads (Right) */}
      {loading ? (
        <div style={styles.card}>Loading Design In Progress (DIP) workflow...</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(290px, 1fr)", gap: 16, alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {stages.map((st) => (
              <div key={st.stageNumber} style={styles.stageCard}>
                <div style={styles.stageHeader}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={styles.stageNum}>{st.stageNumber}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5, color: colors.textPrimary }}>{st.stageName}</div>
                      <div style={{ fontSize: 11.5, color: colors.textMuted }}>
                        Stage {st.stageNumber} of {stages.length || 8}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() =>
                        stageRowRefs.current[st.stageNumber]?.scrollBy({ left: -320, behavior: "smooth" })
                      }
                      disabled={st.projects.length === 0}
                      title="Scroll Left"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        border: "1px solid #E9E1D0",
                        background: "#FFFFFF",
                        color: "#8A6D1B",
                        opacity: st.projects.length === 0 ? 0.45 : 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: st.projects.length === 0 ? "default" : "pointer",
                      }}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        stageRowRefs.current[st.stageNumber]?.scrollBy({ left: 320, behavior: "smooth" })
                      }
                      disabled={st.projects.length === 0}
                      title="Scroll Right"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        border: "1px solid #E9E1D0",
                        background: "#FFFFFF",
                        color: "#8A6D1B",
                        opacity: st.projects.length === 0 ? 0.45 : 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: st.projects.length === 0 ? "default" : "pointer",
                      }}
                    >
                      <ChevronRight size={15} />
                    </button>
                    <span style={styles.countPill}>{st.projects.length} Project(s)</span>
                  </div>
                </div>

                {st.projects.length === 0 ? (
                  <div style={{ padding: "12px 16px", fontSize: 12.5, color: colors.textMuted }}>
                    No projects currently in {st.stageName}.
                  </div>
                ) : (
                  <div
                    ref={(el) => {
                      stageRowRefs.current[st.stageNumber] = el;
                    }}
                    style={styles.projectCardsGrid}
                  >
                    {st.projects.map((card) => (
                      <div
                        key={card.id}
                        onClick={() => openProjectModal(card)}
                        style={styles.projectCard}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: colors.textPrimary }}>{card.name}</div>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                              <span style={{ fontSize: 11, color: "#8A6D1B", fontWeight: 600 }}>ID: {card.displayId || card.id.slice(0, 8)}</span>
                              {st.stageName === "3D Renders" && (
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleWalkthrough(e, card)}
                                  title={card.walkthroughDone ? "Walkthrough completed (click to toggle)" : "Mark Walkthrough complete"}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 5,
                                    padding: "2px 8px",
                                    borderRadius: 999,
                                    border: `1px solid ${card.walkthroughDone ? "#16A34A" : "#C49A32"}`,
                                    background: card.walkthroughDone ? "#ECFDF5" : "#FFFDF7",
                                    color: card.walkthroughDone ? "#15803D" : "#292929",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  <PlayCircle size={12} color={card.walkthroughDone ? "#16A34A" : "#8A6D1B"} />
                                  <span>Walkthrough</span>
                                  <CheckCircle2 size={13} color={card.walkthroughDone ? "#16A34A" : "#9CA3AF"} />
                                </button>
                              )}
                            </div>
                          </div>
                          <DipStatusBadge status={card.status} />
                        </div>
                        {card.currentStageNumber === 1 && card.measurementDate && (
                          <div style={{ marginBottom: 6 }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 6, background: "#FEF3C7", color: "#92400E", fontSize: 11, fontWeight: 700 }}>
                              <Calendar size={11} /> Measurement Date (Scheduled): {formatShortDate(card.measurementDate)}
                            </span>
                          </div>
                        )}
                        <div style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.7 }}>
                          <div><User size={12} style={{ verticalAlign: "middle" }} /> <strong>Client:</strong> {card.customerName}</div>
                          <div><MapPin size={12} style={{ verticalAlign: "middle" }} /> <strong>Location:</strong> {card.location}</div>
                          <div><Layers size={12} style={{ verticalAlign: "middle" }} /> <strong>Assigned:</strong> {card.assignedToName}</div>
                          <div><Clock size={12} style={{ verticalAlign: "middle" }} /> <strong>Time in Stage:</strong> {formatDuration(card.durationMinutes)}</div>
                          {card.submittedAt && (
                            <div><strong>Submitted:</strong> {formatDateTime(card.submittedAt)}</div>
                          )}
                        </div>
                        {card.nextFollowUpAt && (
                          <div style={{ marginTop: 8, padding: "6px 10px", borderRadius: 8, background: "#FBF4E3", border: "1px solid #E9E1D0", display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, color: "#8A6D1B" }}>
                            <Calendar size={12} /> Next Follow Up: {formatShortDate(card.nextFollowUpAt)}
                          </div>
                        )}
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #F3EDE0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 11.5, color: "#8A6D1B", fontWeight: 700 }}>
                          <span>{card.documents?.length || 0} Document(s)</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {card.currentStageNumber > 1 && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: "3px 8px", fontSize: 11, fontWeight: 700 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStageAction("BACK", card);
                                }}
                                disabled={actionLoading}
                              >
                                ← Back
                              </button>
                            )}
                            <span style={{ whiteSpace: "nowrap" }}>Open Actions →</span>
                          </div>
                        </div>
                        {card.currentStageNumber === 8 && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{
                              width: "100%",
                              marginTop: 10,
                              padding: "8px 10px",
                              fontSize: 11,
                              fontWeight: 700,
                              lineHeight: 1.3,
                              whiteSpace: "normal",
                              textAlign: "center",
                              justifyContent: "center",
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOrderRaisedAndMove(card.id, card.projectName);
                            }}
                          >
                            Order Raised &amp; Move to Projects Management →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Right Panel: Follow Up Scheduled Leads */}
          <div style={styles.stageCard}>
            <div style={styles.stageHeader}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={styles.stageNum}><Calendar size={14} /></span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5, color: colors.textPrimary }}>
                    Follow Up Scheduled Leads ({(board.followUpProjects || []).length})
                  </div>
                  <div style={{ fontSize: 11.5, color: colors.textMuted }}>
                    Leads with upcoming follow up dates
                  </div>
                </div>
              </div>
            </div>
            {(board.followUpProjects || []).length === 0 ? (
              <div style={{ padding: "16px", fontSize: 12.5, color: colors.textMuted }}>
                No projects have a follow up date scheduled yet. Open any project card to set a Next Follow Up date.
              </div>
            ) : (
              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                {(board.followUpProjects || []).map((card) => (
                  <div
                    key={`fu-${card.id}`}
                    onClick={() => openProjectModal(card)}
                    style={styles.projectCard}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: colors.textPrimary }}>{card.name}</div>
                        <div style={{ fontSize: 11, color: "#8A6D1B", fontWeight: 600 }}>ID: {card.displayId || card.id.slice(0, 8)}</div>
                      </div>
                      <span style={{ padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: "#FEF3C7", color: "#92400E" }}>
                        Follow Up
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.65 }}>
                      <div><User size={12} style={{ verticalAlign: "middle" }} /> <strong>Client:</strong> {card.customerName}</div>
                      <div><MapPin size={12} style={{ verticalAlign: "middle" }} /> <strong>Location:</strong> {card.location}</div>
                    </div>
                    <div style={{ marginTop: 8, padding: "6px 10px", borderRadius: 8, background: "#FBF4E3", border: "1px solid #E9E1D0", display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, color: "#8A6D1B" }}>
                      <Calendar size={12} /> Next Follow Up: {formatShortDate(card.nextFollowUpAt)}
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
                  Stage {selectedCard.currentStageNumber}/{stages.length || 8}: <strong>{selectedCard.currentStageName}</strong> • Client:{" "}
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

            {/* Measurement Date (Stage 1 only) & Next Follow Up Date (all stages) */}
            <div style={{ display: "grid", gridTemplateColumns: selectedCard.currentStageNumber === 1 ? "1fr 1fr auto" : "1fr auto", gap: 10, alignItems: "end", marginBottom: 12, padding: 10, borderRadius: 10, background: "#FFFDF7", border: "1px solid #E9E1D0" }}>
              {selectedCard.currentStageNumber === 1 && (
                <div>
                  <label style={styles.label}>Measurement Date (Scheduled)</label>
                  <input
                    type="date"
                    value={measurementDate}
                    onChange={(e) => setMeasurementDate(e.target.value)}
                    style={{ ...styles.input, marginBottom: 0 }}
                  />
                </div>
              )}
              <div>
                <label style={styles.label}>Next Follow Up Date</label>
                <input
                  type="date"
                  value={nextFollowUpAt}
                  onChange={(e) => setNextFollowUpAt(e.target.value)}
                  style={{ ...styles.input, marginBottom: 0 }}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleStageAction("DATES")}
                disabled={actionLoading}
              >
                Save Dates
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                <strong style={{ fontSize: 13, color: "#8A6D1B" }}>
                  Stage {selectedCard.currentStageNumber} Documents ({selectedCard.documents?.length || 0})
                </strong>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {selectedCard.currentStageName === "3D Renders" && (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          borderRadius: 999,
                          background: "#FFFFFF",
                          border: "1px solid #E9E1D0",
                          fontSize: 12,
                          fontWeight: 700,
                          color: colors.textPrimary,
                        }}
                      >
                        <PlayCircle size={13} color="#8A6D1B" /> Walkthrough
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleToggleWalkthrough({ stopPropagation: () => {} }, { ...selectedCard, walkthroughDone: false });
                          setSelectedCard((prev) => (prev ? { ...prev, walkthroughDone: true } : prev));
                        }}
                        title="Mark Walkthrough Complete"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 7,
                          border: `1.5px solid ${selectedCard.walkthroughDone ? "#16A34A" : "#D1D5DB"}`,
                          background: selectedCard.walkthroughDone ? "#ECFDF5" : "#FFFFFF",
                          color: "#16A34A",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <CheckCircle2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleToggleWalkthrough({ stopPropagation: () => {} }, { ...selectedCard, walkthroughDone: true });
                          setSelectedCard((prev) => (prev ? { ...prev, walkthroughDone: false } : prev));
                        }}
                        title="Mark Walkthrough Pending / Not Done"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 7,
                          border: `1.5px solid ${!selectedCard.walkthroughDone ? "#EF4444" : "#FECACA"}`,
                          background: !selectedCard.walkthroughDone ? "#FEF2F2" : "#FFFFFF",
                          color: "#DC2626",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <XCircle size={14} />
                      </button>
                    </div>
                  )}
                  <label className="btn btn-primary" style={{ padding: "5px 10px", fontSize: 12, cursor: "pointer" }}>
                    <Upload size={13} /> Upload Document
                    <input
                      type="file"
                      accept={selectedCard.currentStageName === "3D Renders" ? ".pdf,application/pdf" : undefined}
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadDoc(f);
                      }}
                    />
                  </label>
                </div>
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
                          <button
                            type="button"
                            onClick={() => viewFile(url, (msg) => showToast(msg, "error"))}
                            className="btn btn-secondary"
                            style={styles.xsBtn}
                          >
                            <Eye size={12} /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadFile(url, doc.fileName || "document", (msg) => showToast(msg, "error"))}
                            className="btn btn-secondary"
                            style={styles.xsBtn}
                          >
                            <Download size={12} /> Download
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                open: true,
                                type: "DOC",
                                id: doc.id,
                                label: doc.fileName || "this document",
                                loading: false,
                              })
                            }
                            className="btn btn-secondary"
                            style={{ ...styles.xsBtn, color: "#DC2626", borderColor: "#FECACA", background: "#FEF2F2" }}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Manual Approval Workflow Actions */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ color: "#DC2626", borderColor: "#FECACA", background: "#FEF2F2" }}
                  onClick={() =>
                    setDeleteConfirm({
                      open: true,
                      type: "PROJECT",
                      id: selectedCard.id,
                      label: selectedCard.projectName || "this DIP project",
                      loading: false,
                    })
                  }
                  disabled={actionLoading}
                >
                  <Trash2 size={13} /> Delete Project
                </button>
                {selectedCard.currentStageNumber > 1 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleStageAction("BACK")}
                    disabled={actionLoading}
                  >
                    <ArrowLeft size={13} /> Back
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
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
              {selectedCard.currentStageNumber === 8 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleOrderRaisedAndMove(selectedCard.id, selectedCard.projectName)}
                  disabled={actionLoading}
                >
                  Order Raised &amp; Move to Projects Management →
                </button>
              )}
              </div>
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

      <ConfirmModal
        isOpen={deleteConfirm.open}
        title={deleteConfirm.type === "DOC" ? "Delete Document" : "Delete DIP Project"}
        message={`Are you sure you want to delete "${deleteConfirm.label}"?`}
        confirmText="Yes, Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirm({ open: false, type: null, id: null, label: "", loading: false })}
        loading={deleteConfirm.loading}
      />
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
    display: "flex",
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 12,
    padding: "12px 14px 14px 14px",
    overflowX: "auto",
    scrollBehavior: "smooth",
  },
  projectCard: {
    flex: "0 0 300px",
    minWidth: 300,
    maxWidth: 320,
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
