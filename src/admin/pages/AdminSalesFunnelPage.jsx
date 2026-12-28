import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  Upload,
  FileText,
  Download,
  Mail,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Presentation,
  Award,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import ConfirmModal from "../../components/ConfirmModal";
import api from "../../services/api";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;

const STAGES = [
  { key: "NEW", slug: "new-lead", label: "New Lead" },
  { key: "QUALIFIED", slug: "qualified", label: "Qualified Lead" },
  { key: "NOT_QUALIFIED", slug: "not-qualified", label: "Not Qualified Lead" },
  { key: "FLOOR_PLAN_UPDATED", slug: "floor-plan-updated", label: "Floor Plan Updated" },
  { key: "BOQ_SHARED", slug: "boq-presentation", label: "BOQ Shared / Presentation" },
  { key: "NEGOTIATION", slug: "negotiation", label: "Negotiation" },
  { key: "WON", slug: "won", label: "Won" },
  { key: "LOST", slug: "lost", label: "Lost" },
];

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/api\/?$/, "");

function formatINR(val) {
  return "₹" + Math.round(Number(val || 0)).toLocaleString("en-IN");
}

function formatDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
  }
}

function resolveFileUrl(u) {
  if (!u) return "";
  return u.startsWith("http") ? u : `${API_ORIGIN}${u}`;
}

export default function AdminSalesFunnelPage({ initialStage = "NEW" }) {
  const navigate = useNavigate();
  const [activeStage, setActiveStage] = useState(initialStage);

  useEffect(() => {
    setActiveStage(initialStage);
  }, [initialStage]);
  const [leads, setLeads] = useState([]);
  const [stageCounts, setStageCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // Modals
  const [leadModal, setLeadModal] = useState({ open: false, mode: "create", id: null });
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    email: "",
    propertyDetails: "",
    requirement: "",
    estimatedValue: "",
  });
  const [viewLead, setViewLead] = useState(null);
  const [deleteModal, setDeleteModal] = useState({ open: false, lead: null, loading: false });
  const [floorPlanModal, setFloorPlanModal] = useState({ open: false, lead: null, file: null, loading: false });
  const [presentationModal, setPresentationModal] = useState({
    open: false,
    lead: null,
    file: null,
    presentationName: "",
    presentationNotes: "",
    loading: false,
  });
  const [wonModal, setWonModal] = useState({ open: false, lead: null, finalValue: "", loading: false });

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type: "success" }), 4500);
  };

  const fetchFunnelLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(
        `/sales-funnel/leads?stage=${encodeURIComponent(activeStage)}&search=${encodeURIComponent(search.trim())}`
      );
      setLeads(res.data?.leads || res.data?.data || []);
      setStageCounts(res.data?.stageCounts || {});
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load sales funnel leads.", "error");
    } finally {
      setLoading(false);
    }
  }, [activeStage, search]);

  useEffect(() => {
    fetchFunnelLeads();
  }, [fetchFunnelLeads]);

  const openCreateModal = () => {
    setLeadForm({ name: "", phone: "", email: "", propertyDetails: "", requirement: "", estimatedValue: "" });
    setLeadModal({ open: true, mode: "create", id: null });
  };

  const openEditModal = (lead) => {
    setLeadForm({
      name: lead.name || lead.fullName || "",
      phone: lead.phone || "",
      email: lead.email || "",
      propertyDetails: lead.propertyDetails || "",
      requirement: lead.requirement || "",
      estimatedValue: lead.estimatedValue || "",
    });
    setLeadModal({ open: true, mode: "edit", id: lead.id || lead._id });
  };

  const handleSaveLead = async (e) => {
    e.preventDefault();
    try {
      if (leadModal.mode === "edit" && leadModal.id) {
        await api.put(`/sales-funnel/leads/${leadModal.id}`, leadForm);
        showToast("Lead updated successfully.");
      } else {
        await api.post("/sales-funnel/leads", leadForm);
        showToast("New lead added to Sales Funnel.");
      }
      setLeadModal({ open: false, mode: "create", id: null });
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save lead.", "error");
    }
  };

  const handleDeleteLead = async () => {
    if (!deleteModal.lead) return;
    setDeleteModal((p) => ({ ...p, loading: true }));
    try {
      await api.delete(`/sales-funnel/leads/${deleteModal.lead.id || deleteModal.lead._id}`);
      showToast("Lead deleted.");
      setDeleteModal({ open: false, lead: null, loading: false });
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete lead.", "error");
      setDeleteModal((p) => ({ ...p, loading: false }));
    }
  };

  const handleStatusChange = async (lead, nextStatus, extra = {}) => {
    try {
      await api.patch(`/sales-funnel/leads/${lead.id || lead._id}/status`, {
        status: nextStatus,
        ...extra,
      });
      const stageLabel = STAGES.find((s) => s.key === nextStatus)?.label || nextStatus;
      showToast(`${lead.name} moved to ${stageLabel}.`);
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update lead stage.", "error");
    }
  };

  const handleUploadFloorPlan = async (e) => {
    e.preventDefault();
    if (!floorPlanModal.lead || !floorPlanModal.file) return;
    setFloorPlanModal((p) => ({ ...p, loading: true }));
    try {
      const form = new FormData();
      form.append("file", floorPlanModal.file);
      await api.post(`/sales-funnel/leads/${floorPlanModal.lead.id || floorPlanModal.lead._id}/floor-plan`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showToast("Floor plan uploaded. Lead automatically moved to Floor Plan Updated.");
      setFloorPlanModal({ open: false, lead: null, file: null, loading: false });
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Floor plan upload failed.", "error");
      setFloorPlanModal((p) => ({ ...p, loading: false }));
    }
  };

  const handleCreateBoq = (lead) => {
    const lid = lead.id || lead._id;
    const cid = lead.customer?.id || "";
    navigate(`/admin/quotations?leadId=${encodeURIComponent(lid)}&customerId=${encodeURIComponent(cid)}`);
  };

  const handleSavePresentation = async (e) => {
    e.preventDefault();
    if (!presentationModal.lead) return;
    setPresentationModal((p) => ({ ...p, loading: true }));
    try {
      const form = new FormData();
      if (presentationModal.file) form.append("file", presentationModal.file);
      form.append("presentationName", presentationModal.presentationName);
      form.append("presentationNotes", presentationModal.presentationNotes);
      await api.post(
        `/sales-funnel/leads/${presentationModal.lead.id || presentationModal.lead._id}/presentation`,
        form,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      showToast("Presentation saved.");
      setPresentationModal({
        open: false,
        lead: null,
        file: null,
        presentationName: "",
        presentationNotes: "",
        loading: false,
      });
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save presentation.", "error");
      setPresentationModal((p) => ({ ...p, loading: false }));
    }
  };

  const handleShareBoq = async (lead) => {
    try {
      const res = await api.post(`/sales-funnel/leads/${lead.id || lead._id}/share-boq`);
      showToast(res.data?.message || "BOQ shared with customer.");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to share BOQ.", "error");
    }
  };

  const handleSharePresentation = async (lead) => {
    try {
      const res = await api.post(`/sales-funnel/leads/${lead.id || lead._id}/share-presentation`);
      showToast(res.data?.message || "Presentation shared with customer.");
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to share presentation.", "error");
    }
  };

  const handleMoveToDip = async (lead) => {
    try {
      const res = await api.post(`/sales-funnel/leads/${lead.id || lead._id}/move-to-dip`);
      showToast(res.data?.message || `${lead.name} moved to DIP.`);
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to move to DIP.", "error");
    }
  };

  const handleConfirmWon = async (e) => {
    e.preventDefault();
    if (!wonModal.lead) return;
    const wonLead = wonModal.lead;
    const lid = wonLead.id || wonLead._id;
    setWonModal((p) => ({ ...p, loading: true }));
    try {
      const res = await api.patch(`/sales-funnel/leads/${lid}/status`, {
        status: "WON",
        finalValue: Number(wonModal.finalValue || 0),
      });
      const updatedLead = res.data?.lead || res.data?.data || wonLead;
      const cid = updatedLead.customer?.id || wonLead.customer?.id || "";
      const boqId = updatedLead.boqDetails?.id || wonLead.boqDetails?.id || "";
      setWonModal({ open: false, lead: null, finalValue: "", loading: false });
      showToast(`${wonLead.name} marked as WON! Redirecting to Quotations...`);
      if (boqId) {
        navigate(`/admin/quotations/${encodeURIComponent(boqId)}`);
      } else {
        navigate(`/admin/quotations?leadId=${encodeURIComponent(lid)}&customerId=${encodeURIComponent(cid)}`);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to mark lead as WON.", "error");
      setWonModal((p) => ({ ...p, loading: false }));
    }
  };

  const activeStageMeta = STAGES.find((s) => s.key === activeStage) || STAGES[0];

  return (
    <AdminAppLayout
      title="Sales Funnel"
      subtitle="Track every lead from New Lead through Floor Plan, BOQ, Presentation, Negotiation, and Won/Lost."
      headerActions={
        <button className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={15} /> Add New Lead
        </button>
      }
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

      {/* 8-Stage Navigation Tabs */}
      <div style={styles.stageTabsBar}>
        {STAGES.map((st, idx) => {
          const isActive = activeStage === st.key;
          const count = stageCounts[st.key] ?? 0;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => {
                setActiveStage(st.key);
                navigate(`/admin/sales-funnel/${st.slug}`);
              }}
              style={{
                ...styles.stageTab,
                background: isActive ? "linear-gradient(135deg, #F6DC8D 0%, #C49A32 100%)" : "#FFFFFF",
                color: isActive ? "#292929" : "#716B60",
                borderColor: isActive ? "#A77B16" : "#E9E1D0",
                fontWeight: isActive ? 700 : 600,
              }}
            >
              <span>
                {idx + 1}. {st.label}
              </span>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: 999,
                  fontSize: 11,
                  background: isActive ? "#FFFFFF" : "#FBF4E3",
                  color: "#8A6D1B",
                  fontWeight: 700,
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Stage Header */}
      <div style={styles.controlsBar}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.textPrimary }}>
            {activeStageMeta.label} ({leads.length})
          </h3>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ position: "relative", minWidth: 250 }}>
            <Search size={14} color="#716B60" style={{ position: "absolute", left: 10, top: 11 }} />
            <input
              type="text"
              placeholder="Search name, phone, email, property..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ ...styles.input, paddingLeft: 32, marginBottom: 0 }}
            />
          </div>
          {activeStage === "NEW" && (
            <button className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={14} /> Add New Lead
            </button>
          )}
        </div>
      </div>

      {/* Stage Table */}
      <div style={styles.card}>
        {loading ? (
          <p style={{ color: colors.textMuted, padding: 20 }}>Loading {activeStageMeta.label}...</p>
        ) : leads.length === 0 ? (
          <p style={{ color: colors.textMuted, textAlign: "center", padding: 28 }}>
            No leads currently in <strong>{activeStageMeta.label}</strong>.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Lead</th>
                  <th style={styles.th}>Contact</th>
                  <th style={styles.th}>Property &amp; Requirement</th>
                  {(activeStage === "NEW" || activeStage === "NEGOTIATION" || activeStage === "LOST") && (
                    <th style={styles.th}>Est. Business Value</th>
                  )}
                  {activeStage === "WON" && <th style={styles.th}>Final Project Value</th>}
                  {activeStage === "FLOOR_PLAN_UPDATED" && <th style={styles.th}>Floor Plan</th>}
                  {(activeStage === "BOQ_SHARED" || activeStage === "NEGOTIATION" || activeStage === "WON") && (
                    <>
                      <th style={styles.th}>BOQ Details</th>
                      <th style={styles.th}>Presentation</th>
                    </>
                  )}
                  <th style={styles.th}>
                    {activeStage === "WON" ? "Conversion Date" : activeStage === "LOST" ? "Lost Date" : "Created Date"}
                  </th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => {
                  const lid = l.id || l._id;
                  const fpUrl = resolveFileUrl(l.floorPlanUrl);
                  const presUrl = resolveFileUrl(l.presentationUrl);
                  return (
                    <tr key={lid} style={styles.tr}>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 700, color: "#8A6D1B" }}>{l.leadNumber || lid.slice(0, 8)}</div>
                        <div style={{ fontWeight: 600 }}>{l.name}</div>
                      </td>
                      <td style={styles.td}>
                        <div>{l.phone}</div>
                        <div style={{ fontSize: 12, color: colors.textMuted }}>{l.email || "—"}</div>
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 600 }}>{l.propertyDetails || "—"}</div>
                        <div style={{ fontSize: 12, color: colors.textMuted }}>{l.requirement || "—"}</div>
                      </td>

                      {(activeStage === "NEW" || activeStage === "NEGOTIATION" || activeStage === "LOST") && (
                        <td style={{ ...styles.td, fontWeight: 700 }}>{formatINR(l.estimatedValue)}</td>
                      )}

                      {activeStage === "WON" && (
                        <td style={{ ...styles.td, fontWeight: 700, color: "#15803D" }}>
                          {formatINR(l.finalValue ?? l.estimatedValue)}
                        </td>
                      )}

                      {activeStage === "FLOOR_PLAN_UPDATED" && (
                        <td style={styles.td}>
                          {fpUrl ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <a href={fpUrl} target="_blank" rel="noreferrer" className="btn btn-secondary" style={styles.smBtn}>
                                <Eye size={13} /> View
                              </a>
                              <a href={fpUrl} download={l.floorPlanName || "floor-plan"} className="btn btn-secondary" style={styles.smBtn}>
                                <Download size={13} /> Download
                              </a>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}

                      {(activeStage === "BOQ_SHARED" || activeStage === "NEGOTIATION" || activeStage === "WON") && (
                        <>
                          <td style={styles.td}>
                            {l.boqDetails ? (
                              <div>
                                <div style={{ fontWeight: 700 }}>{l.boqDetails.quoteNumber}</div>
                                <div style={{ fontSize: 12, color: "#8A6D1B", fontWeight: 600 }}>
                                  {formatINR(l.boqDetails.amount)}
                                </div>
                                {activeStage === "BOQ_SHARED" && (
                                  <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                                    <button type="button" className="btn btn-secondary" style={styles.xsBtn} onClick={() => navigate("/admin/quotations")}>
                                      <Eye size={12} /> View/DL
                                    </button>
                                    <button type="button" className="btn btn-secondary" style={styles.xsBtn} onClick={() => handleShareBoq(l)}>
                                      <Mail size={12} /> Share BOQ
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span style={{ color: colors.textMuted, fontSize: 12 }}>No BOQ</span>
                                {activeStage === "BOQ_SHARED" && (
                                  <div style={{ marginTop: 4 }}>
                                    <button type="button" className="btn btn-secondary" style={styles.xsBtn} onClick={() => handleCreateBoq(l)}>
                                      <FileText size={12} /> + Create BOQ
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td style={styles.td}>
                            {l.presentationDetails ? (
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 12 }}>{l.presentationDetails.name || "Presentation"}</div>
                                {activeStage === "BOQ_SHARED" && (
                                  <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                                    {presUrl && (
                                      <>
                                        <a href={presUrl} target="_blank" rel="noreferrer" className="btn btn-secondary" style={styles.xsBtn}>
                                          <Eye size={12} /> View
                                        </a>
                                        <a href={presUrl} download={l.presentationDetails.name || "presentation"} className="btn btn-secondary" style={styles.xsBtn}>
                                          <Download size={12} /> DL
                                        </a>
                                      </>
                                    )}
                                    <button type="button" className="btn btn-secondary" style={styles.xsBtn} onClick={() => handleSharePresentation(l)}>
                                      <Mail size={12} /> Share
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : activeStage === "BOQ_SHARED" ? (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={styles.xsBtn}
                                onClick={() =>
                                  setPresentationModal({
                                    open: true,
                                    lead: l,
                                    file: null,
                                    presentationName: `${l.name} Design Presentation`,
                                    presentationNotes: "",
                                    loading: false,
                                  })
                                }
                              >
                                <Presentation size={12} /> Create / Upload
                              </button>
                            ) : (
                              "—"
                            )}
                          </td>
                        </>
                      )}

                      <td style={styles.td}>
                        {activeStage === "WON"
                          ? formatDate(l.wonAt || l.convertedAt || l.updatedAt)
                          : activeStage === "LOST"
                          ? formatDate(l.lostAt || l.updatedAt)
                          : formatDate(l.createdAt)}
                      </td>

                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => setViewLead(l)} title="View">
                            <Eye size={13} />
                          </button>
                          {activeStage !== "WON" && activeStage !== "LOST" && (
                            <>
                              <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => openEditModal(l)} title="Edit">
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ ...styles.smBtn, color: "#DC2626" }}
                                onClick={() => setDeleteModal({ open: true, lead: l, loading: false })}
                                title="Delete"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}

                          {/* Stage-Specific Manual & Automation Buttons */}
                          {activeStage === "NEW" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={styles.smBtn}
                                onClick={() => handleStatusChange(l, "QUALIFIED")}
                              >
                                <CheckCircle2 size={13} /> Qualified
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ ...styles.smBtn, color: "#B91C1C", borderColor: "#FECACA" }}
                                onClick={() => handleStatusChange(l, "NOT_QUALIFIED")}
                              >
                                <XCircle size={13} /> Not Qualified
                              </button>
                            </>
                          )}

                          {activeStage === "QUALIFIED" && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={styles.smBtn}
                              onClick={() => setFloorPlanModal({ open: true, lead: l, file: null, loading: false })}
                            >
                              <Upload size={13} /> Upload Floor Plan
                            </button>
                          )}

                          {activeStage === "FLOOR_PLAN_UPDATED" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={styles.smBtn}
                                onClick={() => handleCreateBoq(l)}
                              >
                                <FileText size={13} /> Create BOQ
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={styles.smBtn}
                                onClick={() => handleStatusChange(l, "BOQ_SHARED")}
                              >
                                Move to BOQ Shared <ArrowRight size={13} />
                              </button>
                            </>
                          )}

                          {activeStage === "BOQ_SHARED" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={styles.smBtn}
                                onClick={() =>
                                  setPresentationModal({
                                    open: true,
                                    lead: l,
                                    file: null,
                                    presentationName: l.presentationDetails?.name || `${l.name} Design Presentation`,
                                    presentationNotes: l.presentationDetails?.notes || "",
                                    loading: false,
                                  })
                                }
                              >
                                <Presentation size={13} /> Presentation
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={styles.smBtn}
                                onClick={() => handleStatusChange(l, "NEGOTIATION")}
                              >
                                Move to Negotiation <ArrowRight size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ ...styles.smBtn, background: "#15803D", borderColor: "#15803D", color: "#FFFFFF" }}
                                onClick={() =>
                                  setWonModal({
                                    open: true,
                                    lead: l,
                                    finalValue: String(l.boqDetails?.amount || l.estimatedValue || ""),
                                    loading: false,
                                  })
                                }
                              >
                                <Award size={13} /> WON
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ ...styles.smBtn, color: "#B91C1C", borderColor: "#FECACA" }}
                                onClick={() => handleStatusChange(l, "LOST")}
                              >
                                <XCircle size={13} /> LOST
                              </button>
                            </>
                          )}

                          {activeStage === "WON" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={styles.smBtn}
                                onClick={() => {
                                  if (l.boqDetails?.id) {
                                    navigate(`/admin/quotations/${encodeURIComponent(l.boqDetails.id)}`);
                                  } else {
                                    navigate(`/admin/quotations?leadId=${encodeURIComponent(lid)}&customerId=${encodeURIComponent(l.customer?.id || "")}`);
                                  }
                                }}
                              >
                                <FileText size={13} /> {l.boqDetails?.id ? "Open Quotation" : "Create Quotation"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ ...styles.smBtn, borderColor: "#A77B16", color: "#8A6D1B", background: "#FBF4E3" }}
                                onClick={() => handleMoveToDip(l)}
                              >
                                <ArrowRight size={13} /> Move to DIP
                              </button>
                            </>
                          )}

                          {activeStage === "NEGOTIATION" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ ...styles.smBtn, background: "#15803D", borderColor: "#15803D", color: "#FFFFFF" }}
                                onClick={() =>
                                  setWonModal({
                                    open: true,
                                    lead: l,
                                    finalValue: String(l.boqDetails?.amount || l.estimatedValue || ""),
                                    loading: false,
                                  })
                                }
                              >
                                <Award size={13} /> WON
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ ...styles.smBtn, color: "#B91C1C", borderColor: "#FECACA" }}
                                onClick={() => handleStatusChange(l, "LOST")}
                              >
                                <XCircle size={13} /> LOST
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Lead Modal */}
      {leadModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleSaveLead} style={styles.modalCard}>
            <h3 style={styles.modalTitle}>{leadModal.mode === "edit" ? "Edit Lead" : "Add New Lead"}</h3>
            <div style={styles.grid2}>
              <input
                type="text"
                placeholder="Lead Name *"
                value={leadForm.name}
                onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                style={styles.input}
                required
              />
              <input
                type="text"
                placeholder="Phone Number *"
                value={leadForm.phone}
                onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                style={styles.input}
                required
              />
              <input
                type="email"
                placeholder="Email Address"
                value={leadForm.email}
                onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                style={styles.input}
              />
              <input
                type="number"
                placeholder="Estimated Business Value (₹)"
                value={leadForm.estimatedValue}
                onChange={(e) => setLeadForm({ ...leadForm, estimatedValue: e.target.value })}
                style={styles.input}
              />
            </div>
            <input
              type="text"
              placeholder="Property Details (Society / Flat / Address)"
              value={leadForm.propertyDetails}
              onChange={(e) => setLeadForm({ ...leadForm, propertyDetails: e.target.value })}
              style={styles.input}
            />
            <textarea
              rows={3}
              placeholder="Lead Requirement (e.g., Full Home Interior, Modular Kitchen...)"
              value={leadForm.requirement}
              onChange={(e) => setLeadForm({ ...leadForm, requirement: e.target.value })}
              style={styles.input}
            />
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setLeadModal({ open: false, mode: "create", id: null })}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {leadModal.mode === "edit" ? "Save Changes" : "Create Lead"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Lead Details Modal */}
      {viewLead && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={styles.modalTitle}>{viewLead.name} ({viewLead.leadNumber || "Lead"})</h3>
              <button type="button" onClick={() => setViewLead(null)} style={{ border: "none", background: "none", fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Stage:</strong> {STAGES.find((s) => s.key === viewLead.status)?.label || viewLead.status}</div>
              <div><strong>Phone:</strong> {viewLead.phone}</div>
              <div><strong>Email:</strong> {viewLead.email || "—"}</div>
              <div><strong>Property Details:</strong> {viewLead.propertyDetails || "—"}</div>
              <div><strong>Requirement:</strong> {viewLead.requirement || "—"}</div>
              <div><strong>Estimated Value:</strong> {formatINR(viewLead.estimatedValue)}</div>
              {viewLead.finalValue !== null && <div><strong>Final Project Value:</strong> {formatINR(viewLead.finalValue)}</div>}
              {viewLead.boqDetails && (
                <div><strong>BOQ:</strong> {viewLead.boqDetails.quoteNumber} ({formatINR(viewLead.boqDetails.amount)})</div>
              )}
              {viewLead.presentationDetails && (
                <div><strong>Presentation:</strong> {viewLead.presentationDetails.name}</div>
              )}
            </div>
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setViewLead(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Floor Plan Modal */}
      {floorPlanModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleUploadFloorPlan} style={styles.modalCard}>
            <h3 style={styles.modalTitle}>Upload Floor Plan — {floorPlanModal.lead?.name}</h3>
            <p style={{ fontSize: 12.5, color: colors.textMuted, margin: "0 0 10px 0" }}>
              Supported formats: PDF, JPG, JPEG, PNG. Lead will automatically move to <strong>Floor Plan Updated</strong>.
            </p>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFloorPlanModal((p) => ({ ...p, file: e.target.files?.[0] || null }))}
              style={styles.input}
              required
            />
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setFloorPlanModal({ open: false, lead: null, file: null, loading: false })}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={floorPlanModal.loading}>
                {floorPlanModal.loading ? "Uploading..." : "Upload & Move Stage"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Upload Presentation Modal */}
      {presentationModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleSavePresentation} style={styles.modalCard}>
            <h3 style={styles.modalTitle}>Create / Upload Presentation — {presentationModal.lead?.name}</h3>
            <input
              type="text"
              placeholder="Presentation Title"
              value={presentationModal.presentationName}
              onChange={(e) => setPresentationModal((p) => ({ ...p, presentationName: e.target.value }))}
              style={styles.input}
              required
            />
            <textarea
              rows={3}
              placeholder="Presentation summary / design concepts..."
              value={presentationModal.presentationNotes}
              onChange={(e) => setPresentationModal((p) => ({ ...p, presentationNotes: e.target.value }))}
              style={styles.input}
            />
            <label style={{ fontSize: 12, fontWeight: 600, color: colors.textMuted }}>
              Upload Presentation File (PDF, PPT, PPTX, DOC, DOCX)
            </label>
            <input
              type="file"
              accept=".pdf,.ppt,.pptx,.doc,.docx"
              onChange={(e) => setPresentationModal((p) => ({ ...p, file: e.target.files?.[0] || null }))}
              style={styles.input}
            />
            <div style={styles.modalFooter}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setPresentationModal({ open: false, lead: null, file: null, presentationName: "", presentationNotes: "", loading: false })
                }
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={presentationModal.loading}>
                {presentationModal.loading ? "Saving..." : "Save Presentation"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* WON Final Value Modal */}
      {wonModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleConfirmWon} style={styles.modalCard}>
            <h3 style={styles.modalTitle}>Mark Lead as WON — {wonModal.lead?.name}</h3>
            <p style={{ fontSize: 12.5, color: colors.textMuted, margin: "0 0 8px 0" }}>
              Enter the final closed project value. This lead will move to <strong>Won</strong> and update Sales Reports.
            </p>
            <input
              type="number"
              placeholder="Final Project Value (₹) *"
              value={wonModal.finalValue}
              onChange={(e) => setWonModal((p) => ({ ...p, finalValue: e.target.value }))}
              style={styles.input}
              required
            />
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setWonModal({ open: false, lead: null, finalValue: "", loading: false })}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" style={{ background: "#15803D", borderColor: "#15803D", color: "#FFFFFF" }}>
                Confirm WON
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModal.open}
        title="Delete Lead"
        message={`Are you sure you want to delete "${deleteModal.lead?.name}"?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        danger={true}
        loading={deleteModal.loading}
        onConfirm={handleDeleteLead}
        onCancel={() => setDeleteModal({ open: false, lead: null, loading: false })}
      />
    </AdminAppLayout>
  );
}

const styles = {
  stageTabsBar: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 16,
  },
  stageTab: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 10,
    border: "1px solid #E9E1D0",
    fontSize: 12.5,
    cursor: "pointer",
  },
  controlsBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 14,
  },
  card: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderRadius: 14,
    padding: 16,
    boxShadow: shadows.card,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: "10px 12px",
    background: "#FBF4E3",
    color: "#716B60",
    fontSize: 11.5,
    fontWeight: 700,
    textTransform: "uppercase",
    borderBottom: "1px solid #E9E1D0",
  },
  tr: {
    borderBottom: "1px solid #F3EDE0",
  },
  td: {
    padding: "10px 12px",
    verticalAlign: "middle",
    color: "#292929",
  },
  smBtn: {
    padding: "5px 9px",
    fontSize: 12,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  xsBtn: {
    padding: "3px 7px",
    fontSize: 11,
    display: "inline-flex",
    alignItems: "center",
    gap: 3,
  },
  input: {
    width: "100%",
    padding: "9px 12px",
    borderRadius: 8,
    border: "1px solid #E9E1D0",
    fontSize: 13,
    marginBottom: 10,
    boxSizing: "border-box",
    background: "#FFFFFF",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    padding: 16,
  },
  modalCard: {
    background: "#FFFFFF",
    borderRadius: 14,
    border: "1px solid #E9E1D0",
    padding: 22,
    width: "100%",
    maxWidth: 560,
    boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
  },
  modalTitle: {
    margin: "0 0 14px 0",
    fontSize: 16,
    fontWeight: 700,
    color: "#292929",
  },
  grid2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },
  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
  },
};
