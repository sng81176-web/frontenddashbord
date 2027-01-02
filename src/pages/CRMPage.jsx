import { useEffect, useMemo, useState } from "react";
import { getSharedSocket } from "../services/socket";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import AdminLayout from "../layouts/AdminLayout";
import api, { SOCKET_URL } from "../services/api";
import { openDriveFileAuthenticated } from "../services/pdfHtmlRenderer";
import { exportLeadsToCsv } from "../utils/csvExport";

const CRM_SALES_STAGES = [
  "New Lead",
  "Contacted",
  "Qualified",
  "Consultation",
  "Site Visit",
  "Design",
  "Quotation",
  "Negotiation",
  "Approved",
  "Converted",
  "Not Converted",
];

export default function CRMPage() {
  const { user, isSuperAdmin } = useAuth();

  const hasPerm = (moduleKey, action = "view") => {
    if (isSuperAdmin || user?.role === "SUPER_ADMIN") return true;
    if (!user?.permissions || Object.keys(user.permissions).length === 0)
      return true;

    const mod = user.permissions[moduleKey];
    if (mod !== undefined) {
      if (typeof mod === "boolean") return mod;
      if (typeof mod === "object" && mod !== null) {
        if (mod[action] !== undefined) return Boolean(mod[action]);
        if (action === "view") {
          return (
            mod.view === true || Object.values(mod).some((v) => v === true)
          );
        }
        return false;
      }
    }

    const crm = user.permissions.crm;
    if (crm !== undefined) {
      if (typeof crm === "boolean") return crm;
      if (typeof crm === "object" && crm !== null) {
        if (crm[action] !== undefined) return Boolean(crm[action]);
        if (action === "view") {
          return (
            crm.view === true || Object.values(crm).some((v) => v === true)
          );
        }
        return false;
      }
    }

    return false;
  };

  const canViewLeads = hasPerm("crm_leads", "view");
  const canCreateLead = hasPerm("crm_leads", "create");
  const canEditLead = hasPerm("crm_leads", "edit");
  const canDeleteLead = hasPerm("crm_leads", "delete");

  const canViewClients =
    hasPerm("crm_customers", "view") || hasPerm("crm_clients", "view");
  const canCreateClient =
    hasPerm("crm_customers", "create") || hasPerm("crm_clients", "create");
  const canEditClient =
    hasPerm("crm_customers", "edit") || hasPerm("crm_clients", "edit");
  const canDeleteClient =
    hasPerm("crm_customers", "delete") || hasPerm("crm_clients", "delete");

  const canViewFollowUps = hasPerm("crm_followups", "view");
  const canCreateFollowUp = hasPerm("crm_followups", "create");
  const canEditFollowUp = hasPerm("crm_followups", "edit");

  const canViewConsultations = hasPerm("crm_consultations", "view");
  const canCreateConsultation = hasPerm("crm_consultations", "create");
  const canEditConsultation = hasPerm("crm_consultations", "edit");

  const canViewPipeline = hasPerm("crm_pipeline", "view");
  const canManagePipeline =
    hasPerm("crm_pipeline", "manage") || hasPerm("crm_pipeline", "edit");

  const hasAnyCrmAccess =
    canViewLeads ||
    canViewClients ||
    canViewFollowUps ||
    canViewConsultations ||
    canViewPipeline;

  const allowedTabs = useMemo(() => {
    const list = [];
    if (canViewLeads) list.push("leads");
    if (canViewClients) list.push("clients");
    if (canViewFollowUps) list.push("followups");
    if (canViewConsultations) list.push("consultations");
    return list;
  }, [canViewLeads, canViewClients, canViewFollowUps, canViewConsultations]);

  const [activeTab, setActiveTab] = useState(() => allowedTabs[0] || "leads"); // 'leads', 'clients', 'followups', 'consultations'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeTab]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Data states
  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stageSummary, setStageSummary] = useState({});
  const [totalLeadsCount, setTotalLeadsCount] = useState(0);
  const [totalLeadsValue, setTotalLeadsValue] = useState(0);
  const [leadCounts, setLeadCounts] = useState({
    facebook: 0,
    instagram: 0,
    today: 0,
    newLeads: 0,
    assignedLeads: 0,
    convertedLeads: 0,
  });
  const [campaignsList, setCampaignsList] = useState([]);

  // Filters
  const [leadStatusFilter, setLeadStatusFilter] = useState("All");
  const [leadSourceFilter, setLeadSourceFilter] = useState("All");
  const [assignedEmployeeFilter, setAssignedEmployeeFilter] = useState("All");
  const [campaignFilter, setCampaignFilter] = useState("All");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Meta (Facebook & Instagram Lead Ads) Connection Modal
  const [showMetaModal, setShowMetaModal] = useState(false);
  const [metaAccounts, setMetaAccounts] = useState([]);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [metaWebhookUrl, setMetaWebhookUrl] = useState("");
  const [metaSyncingId, setMetaSyncingId] = useState("");

  // Modals
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [addLeadError, setAddLeadError] = useState("");
  const [showAddFollowUpModal, setShowAddFollowUpModal] = useState(false);
  const [showAddConsultationModal, setShowAddConsultationModal] =
    useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [showLeadFilesModal, setShowLeadFilesModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [leadFilesSubmitting, setLeadFilesSubmitting] = useState(false);
  const [newLeadFiles, setNewLeadFiles] = useState([]);
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [remarksLead, setRemarksLead] = useState(null);
  const [remarkInput, setRemarkInput] = useState("");
  const [remarkSaving, setRemarkSaving] = useState(false);

  const openRemarksModal = (lead) => {
    setRemarksLead(lead);
    setRemarkInput(lead?.remarks || lead?.notes || "");
    setShowRemarksModal(true);
  };

  const handleSaveRemark = async (e) => {
    e.preventDefault();
    if (!remarksLead?._id) return;
    const trimmed = remarkInput.trim();
    if (!trimmed) {
      setError("Please enter a remark before saving.");
      return;
    }
    try {
      setRemarkSaving(true);
      setError("");
      const res = await api.put(`/crm/leads/${remarksLead._id}`, {
        remarks: trimmed,
      });
      const updatedLead = res.data?.data || {
        ...remarksLead,
        remarks: trimmed,
      };
      setRemarksLead(updatedLead);
      setSuccess(`Remark saved for ${remarksLead.name}.`);
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to save remark.");
    } finally {
      setRemarkSaving(false);
    }
  };

  // Form states
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    email: "",
    propertyType: "3BHK",
    requirement: "Full Home Interior",
    budget: 800000,
    location: "",
    leadSource: "Website",
    assignedEmployee: "",
    assignedEmployeeName: "",
    notes: "",
  });

  const [followUpForm, setFollowUpForm] = useState({
    targetId: "",
    targetType: "Lead",
    targetName: "",
    targetPhone: "",
    followUpDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    followUpTime: "11:00 AM",
    type: "Phone Call",
    notes: "",
  });

  const [consultationForm, setConsultationForm] = useState({
    clientName: "",
    phone: "",
    date: new Date(Date.now() + 172800000).toISOString().split("T")[0],
    time: "03:00 PM",
    meetingType: "Initial Consultation",
    locationType: "Design Studio / Office",
    notes: "",
  });

  const [convertWithProject, setConvertWithProject] = useState(true);

  const fetchCRMData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError("");
    try {
      if (activeTab === "leads") {
        let url = `/crm/leads?status=${encodeURIComponent(leadStatusFilter)}&source=${encodeURIComponent(leadSourceFilter)}`;
        if (assignedEmployeeFilter && assignedEmployeeFilter !== "All") {
          url += `&assignedEmployee=${encodeURIComponent(assignedEmployeeFilter)}`;
        }
        if (campaignFilter && campaignFilter !== "All") {
          url += `&campaignId=${encodeURIComponent(campaignFilter)}`;
        }
        if (startDateFilter) {
          url += `&startDate=${encodeURIComponent(startDateFilter)}`;
        }
        if (endDateFilter) {
          url += `&endDate=${encodeURIComponent(endDateFilter)}`;
        }
        if (searchTerm) url += `&search=${encodeURIComponent(searchTerm)}`;
        const res = await api.get(url);
        setLeads(res.data.data || []);
        if (res.data.campaigns) {
          setCampaignsList(res.data.campaigns);
        }
        if (res.data.counts) {
          setLeadCounts({
            facebook: res.data.counts.facebook || 0,
            instagram: res.data.counts.instagram || 0,
            today: res.data.counts.today || 0,
            newLeads: res.data.counts.newLeads || 0,
            assignedLeads: res.data.counts.assignedLeads || 0,
            convertedLeads: res.data.counts.convertedLeads || 0,
          });
        }
        if (res.data.stageSummary) {
          setStageSummary(res.data.stageSummary);
        } else if (leadStatusFilter === "All") {
          const fallbackSummary = {};
          for (const item of res.data.data || []) {
            const st = item.status || "New Lead";
            if (!fallbackSummary[st])
              fallbackSummary[st] = { count: 0, value: 0 };
            fallbackSummary[st].count += 1;
            fallbackSummary[st].value += Number(item.budget || 0);
          }
          setStageSummary(fallbackSummary);
        }
        if (res.data.counts?.total !== undefined) {
          setTotalLeadsCount(res.data.counts.total);
        } else if (leadStatusFilter === "All") {
          setTotalLeadsCount((res.data.data || []).length);
        }
        if (res.data.totalValueAll !== undefined) {
          setTotalLeadsValue(res.data.totalValueAll);
        } else if (leadStatusFilter === "All") {
          setTotalLeadsValue(
            (res.data.data || []).reduce(
              (sum, item) => sum + Number(item.budget || 0),
              0,
            ),
          );
        }
      } else if (activeTab === "clients") {
        const res = await api.get("/clients");
        setClients(res.data.data || res.data.clients || []);
      } else if (activeTab === "followups") {
        const res = await api.get("/crm/follow-ups");
        setFollowUps(res.data.data || []);
      } else if (activeTab === "consultations") {
        const res = await api.get("/crm/consultations");
        setConsultations(res.data.data || []);
      }
    } catch (err) {
      setError("Failed to fetch CRM records.");
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    api
      .get("/employees")
      .then((r) => setEmployees(r.data?.employees || []))
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const metaStatus = params.get("meta_status");
    const metaMsg = params.get("meta_msg");
    if (metaStatus && metaMsg) {
      if (metaStatus === "success") setSuccess(metaMsg);
      else setError(metaMsg);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const fetchMetaAccounts = async () => {
    try {
      setMetaLoading(true);
      const res = await api.get("/crm/meta/accounts");
      if (res.data?.success) {
        setMetaAccounts(res.data.data || []);
        setMetaConfigured(Boolean(res.data.configured));
        setMetaWebhookUrl(res.data.webhookUrl || "");
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load Meta connected accounts.");
    } finally {
      setMetaLoading(false);
    }
  };

  const handleConnectMetaOAuth = async () => {
    try {
      setMetaLoading(true);
      const res = await api.get("/crm/meta/oauth-url");
      if (res.data?.authUrl) {
        window.location.href = res.data.authUrl;
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Meta OAuth is not configured on the backend.");
      setMetaLoading(false);
    }
  };

  const handleSyncMetaAccount = async (accountId) => {
    try {
      setMetaSyncingId(accountId);
      const res = await api.post(`/crm/meta/accounts/${accountId}/sync`);
      setSuccess(res.data?.message || "Meta leads synced.");
      fetchCRMData(false);
      fetchMetaAccounts();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to sync Meta leads.");
    } finally {
      setMetaSyncingId("");
    }
  };

  const handleUpdateMetaAssignee = async (accountId, empId) => {
    try {
      await api.patch(`/crm/meta/accounts/${accountId}`, {
        defaultAssignedEmployee: empId || null,
      });
      setSuccess("Default assignee updated for Meta Page.");
      fetchMetaAccounts();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to update default assignee.");
    }
  };

  const handleDisconnectMetaAccount = async (accountId) => {
    try {
      await api.delete(`/crm/meta/accounts/${accountId}`);
      setSuccess("Meta Page disconnected.");
      fetchMetaAccounts();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to disconnect Meta Page.");
    }
  };

  useEffect(() => {
    fetchCRMData(true);

    const socket = getSharedSocket();
    const onCrmUpdated = () => fetchCRMData(false);

    socket.on("crm_updated", onCrmUpdated);

    const interval = setInterval(() => {
      fetchCRMData(false);
    }, 30000);

    return () => {
      socket.off("crm_updated", onCrmUpdated);
      clearInterval(interval);
    };
  }, [activeTab, leadStatusFilter, leadSourceFilter, assignedEmployeeFilter, campaignFilter, startDateFilter, endDateFilter]);

  const handleCreateLead = async (e) => {
    e.preventDefault();
    setAddLeadError("");
    try {
      const payload = { ...leadForm };
      if (!payload.assignedEmployee) {
        delete payload.assignedEmployee;
      }

      const rawBudget = payload.estimatedBudget !== undefined ? payload.estimatedBudget : payload.budget;
      if (rawBudget === "" || rawBudget === null || rawBudget === undefined || String(rawBudget).trim() === "") {
        payload.budget = null;
        payload.estimatedBudget = null;
      } else {
        const numericBudget = Number(String(rawBudget).trim());
        if (!Number.isFinite(numericBudget) || numericBudget < 0) {
          setAddLeadError("Please enter a valid numeric estimated budget.");
          return;
        }
        payload.budget = numericBudget;
        payload.estimatedBudget = numericBudget;
      }
      if (newLeadFiles.length > 0) {
        const form = new FormData();
        form.append("data", JSON.stringify(payload));
        newLeadFiles.forEach((f) => form.append("attachments", f));
        await api.post("/crm/leads", form, {
          timeout: 600000,
          headers: { "Content-Type": undefined },
        });
      } else {
        await api.post("/crm/leads", payload);
      }
      setSuccess("Lead created successfully!");
      setShowAddLeadModal(false);
      setAddLeadError("");
      setNewLeadFiles([]);
      setLeadForm({
        name: "",
        phone: "",
        email: "",
        propertyType: "3BHK",
        requirement: "Full Home Interior",
        budget: 800000,
        location: "",
        leadSource: "Website",
        assignedEmployee: "",
        assignedEmployeeName: "",
        notes: "",
      });
      fetchCRMData();
    } catch (err) {
      const msg = err?.response?.data?.message || "Failed to create lead.";
      setAddLeadError(msg);
      setError(msg);
    }
  };

  const handleUploadMoreLeadFiles = async (fileList) => {
    if (!selectedLead || !fileList || fileList.length === 0) return;
    setLeadFilesSubmitting(true);
    try {
      const form = new FormData();
      Array.from(fileList).forEach((f) => form.append("attachments", f));
      const res = await api.post(
        `/crm/leads/${selectedLead._id}/attachments`,
        form,
        {
          timeout: 600000,
          headers: { "Content-Type": undefined },
        },
      );
      if (res.data?.data) {
        setSelectedLead(res.data.data);
      }
      setSuccess("Files uploaded to Google Drive (CRM Files)!");
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to upload CRM files.");
    } finally {
      setLeadFilesSubmitting(false);
    }
  };

  const handleDeleteLeadFile = async (attachmentId) => {
    if (!selectedLead) return;
    try {
      const res = await api.delete(
        `/crm/leads/${selectedLead._id}/attachments/${attachmentId}`,
      );
      if (res.data?.data) {
        setSelectedLead(res.data.data);
      }
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete CRM file.");
    }
  };

  const handleMoveLeadStage = async (lead, nextStage) => {
    if (!lead?._id || !nextStage || nextStage === lead.status) return;
    try {
      setError("");
      await api.put(`/crm/leads/${lead._id}`, {
        status: nextStage,
        stageNote: `Moved stage from ${lead.status} to ${nextStage}`,
      });
      if (nextStage === "Converted") {
        await api
          .post(`/crm/leads/${lead._id}/convert-to-client`, {
            createProject: false,
          })
          .catch(() => {});
      }
      setSuccess(
        `Lead ${lead.leadNumber || lead.name} moved to "${nextStage}".`,
      );
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to move lead stage.");
    }
  };

  const handleAssignLeadEmployee = async (lead, empId) => {
    if (!lead?._id) return;
    const emp = employees.find((e) => e._id === empId);
    try {
      setError("");
      await api.put(`/crm/leads/${lead._id}`, {
        assignedEmployee: emp ? emp._id : null,
        assignedEmployeeName: emp ? emp.name : "",
      });
      setSuccess(
        emp
          ? `Lead ${lead.leadNumber || lead.name} assigned to ${emp.name}.`
          : `Lead ${lead.leadNumber || lead.name} unassigned.`,
      );
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to assign lead.");
    }
  };

  const handleDeleteLead = async (lead) => {
    if (!lead?._id) return;
    if (
      !window.confirm(
        `Delete lead ${lead.leadNumber || ""} (${lead.name})? This action cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      setError("");
      await api.delete(`/crm/leads/${lead._id}`);
      setLeads((prev) => prev.filter((item) => item._id !== lead._id));
      setSuccess(`Lead ${lead.name} deleted successfully!`);
      fetchCRMData(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete lead.");
    }
  };

  const handleConvertLead = async () => {
    if (!selectedLead) return;
    try {
      await api.post(`/crm/leads/${selectedLead._id}/convert-to-client`, {
        createProject: convertWithProject,
      });
      setSuccess(`Lead ${selectedLead.name} successfully converted to Client!`);
      setShowConvertModal(false);
      setSelectedLead(null);
      fetchCRMData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to convert lead.");
    }
  };

  const handleCreateFollowUp = async (e) => {
    e.preventDefault();
    try {
      await api.post("/crm/follow-ups", followUpForm);
      setSuccess("Follow-up scheduled successfully!");
      setShowAddFollowUpModal(false);
      fetchCRMData();
    } catch (err) {
      setError("Failed to schedule follow-up.");
    }
  };

  const handleCompleteFollowUp = async (id) => {
    try {
      await api.patch(`/crm/follow-ups/${id}/status`, { status: "Completed" });
      setSuccess("Follow-up marked as completed!");
      fetchCRMData();
    } catch (err) {
      setError("Failed to update follow-up.");
    }
  };

  const handleCreateConsultation = async (e) => {
    e.preventDefault();
    try {
      await api.post("/crm/consultations", consultationForm);
      setSuccess("Consultation appointment booked successfully!");
      setShowAddConsultationModal(false);
      fetchCRMData();
    } catch (err) {
      setError("Failed to book consultation.");
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  return (
    <AdminLayout title="CRM & Client Acquisition">
      {/* ── LUXURY HERO / BANNER SECTION ──────────────────────── */}
      <div style={styles.heroBanner}>
        <div style={styles.heroGlow} />
        <div style={styles.heroContent}>
          <div style={styles.heroHeader}>
            <div style={styles.heroBadge}>
              <img
                src="/company-logo.png"
                alt="ARU HOME SOLUTIONS Logo"
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  objectFit: "contain",
                }}
              />
              <span>ARU HOME SOLUTIONS • CRM</span>
            </div>
            <h2 style={styles.heroTitle}>Executive CRM & Client Lifecycle</h2>
            <p style={styles.heroSub}>
              Track homeowner inquiries, schedule design consultations, and
              convert architectural leads into active projects.
            </p>
          </div>

          <div style={styles.heroActions}>
            {canCreateLead && (
              <button
                className="btn"
                style={styles.heroBtnPrimary}
                onClick={() => setShowAddLeadModal(true)}
              >
                <span>➕</span>
                <span>Create New Lead</span>
              </button>
            )}
            {canCreateConsultation && (
              <button
                className="btn"
                style={styles.heroBtnSecondary}
                onClick={() => setShowAddConsultationModal(true)}
              >
                <span>📅</span>
                <span>Book Consultation</span>
              </button>
            )}
            <button
              className="btn"
              style={styles.heroBtnGhost}
              onClick={fetchCRMData}
              title="Refresh CRM Data"
            >
              <span>🔄</span>
            </button>
          </div>
        </div>

        {/* Hero Quick KPI Strip */}
        <div style={styles.heroKpiStrip}>
          {canViewLeads && (
            <div style={styles.kpiPill}>
              <div style={styles.kpiPillIcon}>🎯</div>
              <div>
                <div style={styles.kpiPillNum}>{leads.length}</div>
                <div style={styles.kpiPillLabel}>Active Leads</div>
              </div>
            </div>
          )}
          {canViewClients && (
            <div style={styles.kpiPill}>
              <div style={styles.kpiPillIcon}>👤</div>
              <div>
                <div style={styles.kpiPillNum}>{clients.length}</div>
                <div style={styles.kpiPillLabel}>Converted Clients</div>
              </div>
            </div>
          )}
          {canViewFollowUps && (
            <div style={styles.kpiPill}>
              <div style={styles.kpiPillIcon}>📞</div>
              <div>
                <div style={styles.kpiPillNum}>
                  {followUps.filter((f) => f.status !== "Completed").length}
                </div>
                <div style={styles.kpiPillLabel}>Pending Follow-ups</div>
              </div>
            </div>
          )}
          {canViewConsultations && (
            <div style={styles.kpiPill}>
              <div style={styles.kpiPillIcon}>📅</div>
              <div>
                <div style={styles.kpiPillNum}>{consultations.length}</div>
                <div style={styles.kpiPillLabel}>Consultations</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Access Denied Banner if no sub-modules allowed */}
      {!loading && !hasAnyCrmAccess && (
        <div
          style={{
            padding: 36,
            textAlign: "center",
            background: "#FFFFFF",
            borderRadius: 12,
            border: "1px solid #E2E8F0",
            margin: "20px 0",
          }}
        >
          <div style={{ fontSize: 42, marginBottom: 12 }}>🔒</div>
          <h3
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: "#0F172A",
              marginBottom: 6,
            }}
          >
            Access Denied — No CRM Permissions
          </h3>
          <p style={{ color: "#64748B", fontSize: 13, margin: 0 }}>
            Your Admin account does not currently have permission to access CRM
            modules (Leads, Clients, Follow-ups, Consultations, or Pipeline).
            Please request access from the Super Administrator.
          </p>
        </div>
      )}

      {/* ── STAGE NAVIGATION TABS ONLY (Top Leads/Clients/Follow-ups/Consultations bar removed) ── */}

      {/* Notifications */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          ⚠️ {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" style={{ marginBottom: 20 }}>
          ✅ {success}
        </div>
      )}

      {/* ── TAB 1: LEADS ─────────────────────────────────────── */}
      {activeTab === "leads" && (
        <div>
          {/* 10 Clickable Stage Navigation Tabs (Clean Sequence & Responsive Scroll) */}
          <div
            className="card"
            style={{
              padding: "10px 12px",
              marginBottom: 14,
              display: "flex",
              gap: 6,
              overflowX: "auto",
              flexWrap: "wrap",
              alignItems: "center",
              WebkitOverflowScrolling: "touch",
            }}
          >
            <button
              type="button"
              onClick={() => setLeadStatusFilter("All")}
              style={{
                ...(leadStatusFilter === "All"
                  ? styles.tabBtnActive
                  : styles.tabBtn),
                padding: "7px 12px",
                fontSize: 12.5,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              <span>All Stages</span>
              <span
                style={
                  leadStatusFilter === "All"
                    ? styles.tabCountActive
                    : styles.tabCount
                }
              >
                {totalLeadsCount}
              </span>
            </button>
            {CRM_SALES_STAGES.map((stage, idx) => {
              const isStageActive = leadStatusFilter === stage;
              const stageCount = stageSummary[stage]?.count || 0;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setLeadStatusFilter(stage)}
                  style={{
                    ...(isStageActive ? styles.tabBtnActive : styles.tabBtn),
                    padding: "7px 12px",
                    fontSize: 12.5,
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  <span>
                    {idx + 1}. {stage}
                  </span>
                  <span
                    style={
                      isStageActive ? styles.tabCountActive : styles.tabCount
                    }
                  >
                    {stageCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Stage Summary Banner (Count + Estimated Deal Value) */}
          <div
            className="card"
            style={{
              padding: "14px 18px",
              marginBottom: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              borderLeft: "4px solid #A77B16",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#A77B16",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                {leadStatusFilter === "All"
                  ? "All CRM Pipeline Stages"
                  : `Stage ${CRM_SALES_STAGES.indexOf(leadStatusFilter) + 1} of ${CRM_SALES_STAGES.length}`}
              </div>
              <div
                style={{
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#0F172A",
                  marginTop: 2,
                }}
              >
                {leadStatusFilter === "All"
                  ? "All Interior Leads"
                  : leadStatusFilter}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 10,
              }}
            >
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
                    Total Leads
                  </div>
                  <div
                    style={{ fontSize: 18, fontWeight: 800, color: "#0F172A" }}
                  >
                    {leadStatusFilter === "All"
                      ? totalLeadsCount
                      : stageSummary[leadStatusFilter]?.count || 0}
                  </div>
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}
                  >
                    Estimated Deal Value
                  </div>
                  <div
                    style={{ fontSize: 18, fontWeight: 800, color: "#A77B16" }}
                  >
                    {formatCurrency(
                      leadStatusFilter === "All"
                        ? totalLeadsValue
                        : stageSummary[leadStatusFilter]?.value || 0,
                    )}
                  </div>
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowMetaModal(true);
                    fetchMetaAccounts();
                  }}
                  style={{ height: 36 }}
                  title="Connect Facebook & Instagram Lead Ads"
                >
                  <span>🔗</span>
                  <span>Meta Lead Ads</span>
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const exported = exportLeadsToCsv(leads);
                    if (!exported) setError("No leads available to download.");
                    else
                      setSuccess(`Downloaded ${leads.length} lead(s) as CSV.`);
                  }}
                  disabled={loading || leads.length === 0}
                  style={{ height: 36 }}
                  title="Download current leads as Excel-compatible CSV"
                >
                  <span>📥</span>
                  <span>Download CSV</span>
                </button>
                {canCreateLead && (
                  <button
                    className="btn btn-primary"
                    onClick={() => setShowAddLeadModal(true)}
                    style={{ height: 36 }}
                  >
                    <span>➕</span>
                    <span>New Lead</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Meta & CRM Lead KPI Strip */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 10,
              marginBottom: 14,
            }}
          >
            {[
              { label: "Facebook Leads", value: leadCounts.facebook, color: "#1877F2", bg: "#FBF4E3" },
              { label: "Instagram Leads", value: leadCounts.instagram, color: "#E1306C", bg: "#FDF2F8" },
              { label: "Today's Leads", value: leadCounts.today, color: "#0F766E", bg: "#F0FDFA" },
              { label: "New Leads", value: leadCounts.newLeads, color: "#A77B16", bg: "#FEF2F2" },
              { label: "Assigned Leads", value: leadCounts.assignedLeads, color: "#4338CA", bg: "#EEF2FF" },
              { label: "Converted Leads", value: leadCounts.convertedLeads, color: "#15803D", bg: "#F0FDF4" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                style={{
                  background: kpi.bg,
                  border: "1px solid #E2E8F0",
                  borderRadius: 10,
                  padding: "10px 14px",
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>{kpi.label}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: kpi.color, marginTop: 2 }}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Action & Filter Bar */}
          <div className="card" style={styles.filterCard}>
            <div style={styles.filterLeft}>
              <div style={styles.searchWrap}>
                <span style={styles.searchIcon}>🔍</span>
                <input
                  type="text"
                  placeholder="Search leads by name, phone, society..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchCRMData()}
                  style={styles.searchInput}
                />
              </div>

              <select
                value={leadStatusFilter}
                onChange={(e) => setLeadStatusFilter(e.target.value)}
                style={styles.selectInput}
              >
                <option value="All">All Stages</option>
                {CRM_SALES_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
                <option value="Lost">Lost</option>
              </select>

              <select
                value={leadSourceFilter}
                onChange={(e) => setLeadSourceFilter(e.target.value)}
                style={styles.selectInput}
              >
                <option value="All">All Sources</option>
                <option value="Website">Website</option>
                <option value="Mobile App">Mobile App</option>
                <option value="Instagram">Instagram</option>
                <option value="Facebook">Facebook</option>
                <option value="Referral">Referral</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Architect / Broker">Architect / Broker</option>
                <option value="Other">Other</option>
              </select>

              <select
                value={assignedEmployeeFilter}
                onChange={(e) => setAssignedEmployeeFilter(e.target.value)}
                style={styles.selectInput}
              >
                <option value="All">All Assignees</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.employeeId || emp.role})
                  </option>
                ))}
              </select>

              {campaignsList.length > 0 && (
                <select
                  value={campaignFilter}
                  onChange={(e) => setCampaignFilter(e.target.value)}
                  style={styles.selectInput}
                >
                  <option value="All">All Campaigns</option>
                  {campaignsList.map((c) => (
                    <option key={c.id || c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                title="Start Date"
                style={{ ...styles.selectInput, width: 135 }}
              />
              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                title="End Date"
                style={{ ...styles.selectInput, width: 135 }}
              />

              <button
                className="btn btn-secondary btn-sm"
                onClick={fetchCRMData}
                style={{ height: 38 }}
              >
                Filter
              </button>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : leads.length === 0 ? (
            <div className="card" style={styles.emptyCard}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🛋️</div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: "0 0 6px",
                }}
              >
                No Interior Leads Found
              </h3>
              <p
                style={{
                  color: "#6F6960",
                  fontSize: 13,
                  margin: "0 0 16px",
                  maxWidth: 420,
                }}
              >
                There are no leads matching your current search criteria. Click
                below to add a new homeowner inquiry.
              </p>
              {canCreateLead && (
                <button
                  className="btn btn-primary"
                  onClick={() => setShowAddLeadModal(true)}
                >
                  ➕ Create First Lead
                </button>
              )}
            </div>
          ) : (
            <div className="card" style={styles.tableCard}>
              <div style={styles.tableHeaderInfo}>
                <span style={styles.tableTitle}>
                  Active Inquiries ({leads.length})
                </span>
                <span style={styles.tableSub}>
                  Click Convert to onboard inquiry as active client profile
                </span>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th>Lead #</th>
                      <th>Client Name & Contact</th>
                      <th>Property & Scope</th>
                      <th>Estimated Budget</th>
                      <th>Source</th>
                      <th>Assigned To</th>
                      <th>Stage / Status</th>
                      <th>Next Follow-up</th>
                      <th>Remarks</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead) => (
                      <tr key={lead._id} style={styles.trRow}>
                        <td>
                          <span style={styles.leadIdBadge}>
                            {lead.leadNumber}
                          </span>
                        </td>
                        <td>
                          <div style={styles.leadName}>{lead.name}</div>
                          <div style={styles.leadContact}>📞 {lead.phone}</div>
                          {lead.location && (
                            <div style={styles.leadLocation}>
                              📍 {lead.location}
                            </div>
                          )}
                        </td>
                        <td>
                          <span style={styles.badgeRequirement}>
                            {lead.propertyType}
                          </span>
                          <div style={styles.leadRequirement}>
                            {lead.requirement}
                          </div>
                        </td>
                        <td>
                          <span style={styles.leadBudget}>
                            {formatCurrency(lead.budget)}
                          </span>
                        </td>
                        <td>
                          <span style={styles.badgeSource}>
                            {lead.leadSource}
                          </span>
                        </td>
                        <td>
                          {canEditLead ? (
                            <select
                              value={lead.assignedEmployee || ""}
                              onChange={(e) =>
                                handleAssignLeadEmployee(lead, e.target.value)
                              }
                              style={{
                                ...styles.selectInput,
                                minWidth: 130,
                                padding: "5px 8px",
                                fontSize: 12,
                              }}
                            >
                              <option value="">Unassigned</option>
                              {employees.map((emp) => (
                                <option key={emp._id} value={emp._id}>
                                  {emp.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span style={{ fontSize: 12.5, color: "#334155" }}>
                              {lead.assignedEmployeeName || "Unassigned"}
                            </span>
                          )}
                        </td>
                        <td>
                          {canEditLead ? (
                            <select
                              value={lead.status}
                              onChange={(e) =>
                                handleMoveLeadStage(lead, e.target.value)
                              }
                              style={{
                                ...getStatusBadgeStyle(lead.status),
                                border: "1px solid #CBD5E1",
                                cursor: "pointer",
                                fontSize: 12,
                                padding: "5px 8px",
                              }}
                            >
                              {CRM_SALES_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                              <option value="Lost">Lost</option>
                            </select>
                          ) : (
                            <span style={getStatusBadgeStyle(lead.status)}>
                              {lead.status}
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: 12.5, color: "#4F4A42" }}>
                          {lead.nextFollowUpDate ? (
                            <span>
                              📅{" "}
                              {new Date(
                                lead.nextFollowUpDate,
                              ).toLocaleDateString("en-IN")}
                            </span>
                          ) : (
                            <span style={{ color: "#9E978C" }}>—</span>
                          )}
                        </td>
                        <td style={{ minWidth: 240, maxWidth: 340, fontSize: 12.5, color: "#334155", verticalAlign: "top" }}>
                          <div
                            style={{
                              background: lead.remarks || lead.notes ? "#F8FAFC" : "#FAFAFA",
                              border: "1px solid #E2E8F0",
                              borderRadius: 8,
                              padding: "8px 10px",
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <div
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                display: "-webkit-box",
                                WebkitLineClamp: 3,
                                WebkitBoxOrient: "vertical",
                                lineHeight: 1.45,
                                color: lead.remarks || lead.notes ? "#1E293B" : "#94A3B8",
                                fontWeight: lead.remarks || lead.notes ? 500 : 400,
                                wordBreak: "break-word",
                              }}
                              title={lead.remarks || lead.notes || "No remarks added yet"}
                            >
                              {lead.remarks || lead.notes || "No remarks added yet"}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                              <span style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>
                                {Array.isArray(lead.remarksHistory) && lead.remarksHistory.length > 0
                                  ? `${lead.remarksHistory.length} ${lead.remarksHistory.length === 1 ? "entry" : "entries"}`
                                  : "History"}
                              </span>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{
                                  padding: "4px 10px",
                                  fontSize: 11.5,
                                  fontWeight: 600,
                                  borderRadius: 6,
                                  flexShrink: 0,
                                }}
                                title="View & Add Remarks"
                                onClick={() => openRemarksModal(lead)}
                              >
                                {canEditLead ? "💬 Add / Edit Remark" : "💬 View Remarks"}
                              </button>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button
                              className="btn btn-secondary"
                              style={styles.actionBtnIcon}
                              onClick={() => {
                                setSelectedLead(lead);
                                setShowLeadFilesModal(true);
                              }}
                              title="CRM Files / Floor Plans / Site Docs"
                            >
                              📁{" "}
                              {Array.isArray(lead.attachments) &&
                              lead.attachments.length > 0
                                ? lead.attachments.length
                                : ""}
                            </button>
                            {lead.status !== "Converted" && canEditLead && (
                              <button
                                className="btn btn-primary"
                                style={styles.actionBtnConvert}
                                onClick={() => {
                                  setSelectedLead(lead);
                                  setShowConvertModal(true);
                                }}
                              >
                                <span>Convert</span>
                                <span>➔</span>
                              </button>
                            )}
                            {canCreateFollowUp && (
                              <button
                                className="btn btn-secondary"
                                style={styles.actionBtnIcon}
                                onClick={() => {
                                  setFollowUpForm((f) => ({
                                    ...f,
                                    targetId: lead._id,
                                    targetName: lead.name,
                                    targetPhone: lead.phone,
                                  }));
                                  setShowAddFollowUpModal(true);
                                }}
                                title="Schedule Follow-up"
                              >
                                📞
                              </button>
                            )}
                            {canDeleteLead && (
                              <button
                                className="btn btn-secondary"
                                style={{
                                  ...styles.actionBtnIcon,
                                  color: "#B91C1C",
                                  borderColor: "#FECACA",
                                  background: "#FEF2F2",
                                }}
                                onClick={() => handleDeleteLead(lead)}
                                title="Delete Lead"
                              >
                                🗑️
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: CLIENTS ────────────────────────────────────── */}
      {activeTab === "clients" && (
        <div>
          {loading ? (
            <LoadingSpinner />
          ) : clients.length === 0 ? (
            <div className="card" style={styles.emptyCard}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>👤</div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: "0 0 6px",
                }}
              >
                No Converted Clients Yet
              </h3>
              <p style={{ color: "#6F6960", fontSize: 13, margin: 0 }}>
                Convert qualified leads from the Leads tab to view active client
                profiles and payment accounts here.
              </p>
            </div>
          ) : (
            <div className="card" style={styles.tableCard}>
              <div style={styles.tableHeaderInfo}>
                <span style={styles.tableTitle}>
                  Active Homeowners & Commercial Clients ({clients.length})
                </span>
                <span style={styles.tableSub}>
                  Client profile directory, contact records & property details
                </span>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th>Client Profile</th>
                      <th>Contact Details</th>
                      <th>Project / Site Address</th>
                      <th>Client Type</th>
                      <th>Onboarded Date</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c) => (
                      <tr key={c._id} style={styles.trRow}>
                        <td>
                          <div style={styles.leadName}>{c.name}</div>
                          <div style={{ fontSize: 12, color: "#6F6960" }}>
                            {c.company || "Residential Interior"}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>
                            📞 {c.phone || "—"}
                          </div>
                          {c.email && (
                            <div style={{ fontSize: 12, color: "#6F6960" }}>
                              ✉️ {c.email}
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: 13, color: "#4F4A42" }}>
                          {c.address || "Site address on file"}
                        </td>
                        <td>
                          <span style={styles.propertyBadge}>
                            {c.type || "Client"}
                          </span>
                        </td>
                        <td style={{ fontSize: 12.5, color: "#6F6960" }}>
                          {c.createdAt
                            ? new Date(c.createdAt).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )
                            : "—"}
                        </td>
                        <td>
                          <span
                            style={{
                              ...styles.badgeStatus,
                              background: "#ECFDF5",
                              color: "#065F46",
                              border: "1px solid #A7F3D0",
                            }}
                          >
                            {c.status || "Active"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: FOLLOW-UPS ─────────────────────────────────── */}
      {activeTab === "followups" && (
        <div>
          <div style={styles.actionHeader}>
            <div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: 0,
                }}
              >
                Scheduled Reminders & Client Follow-ups
              </h3>
              <p
                style={{ fontSize: 12.5, color: "#6F6960", margin: "3px 0 0" }}
              >
                Never miss an inquiry callback, quotation review, or design site
                visit.
              </p>
            </div>
            {canCreateFollowUp && (
              <button
                className="btn btn-primary"
                onClick={() => setShowAddFollowUpModal(true)}
              >
                ➕ Schedule Follow-up
              </button>
            )}
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : followUps.length === 0 ? (
            <div className="card" style={styles.emptyCard}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📞</div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: "0 0 6px",
                }}
              >
                No Follow-ups Scheduled
              </h3>
              <p style={{ color: "#6F6960", fontSize: 13, margin: "0 0 16px" }}>
                Schedule a phone call, WhatsApp touchpoint, or site visit with
                your prospective clients.
              </p>
              {canCreateFollowUp && (
                <button
                  className="btn btn-primary"
                  onClick={() => setShowAddFollowUpModal(true)}
                >
                  ➕ Schedule First Call
                </button>
              )}
            </div>
          ) : (
            <div style={styles.gridFollowups}>
              {followUps.map((f) => (
                <div
                  key={f._id}
                  className="card"
                  style={{
                    ...styles.followUpCard,
                    borderLeft:
                      f.status === "Completed"
                        ? "4px solid #0D9488"
                        : "4px solid #A77B16",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <div>
                      <div style={styles.followUpName}>{f.targetName}</div>
                      <div style={styles.followUpPhone}>
                        📞 {f.targetPhone || "No phone"}
                      </div>
                    </div>
                    <span
                      style={{
                        ...styles.badgeStatus,
                        background:
                          f.status === "Completed" ? "#ECFDF5" : "#FFFBEB",
                        color: f.status === "Completed" ? "#065F46" : "#B45309",
                        border:
                          f.status === "Completed"
                            ? "1px solid #A7F3D0"
                            : "1px solid #FDE68A",
                      }}
                    >
                      {f.status}
                    </span>
                  </div>

                  <div style={styles.followUpMeta}>
                    <div>
                      📅 <strong>Date:</strong>{" "}
                      {new Date(f.followUpDate).toLocaleDateString("en-IN")} at{" "}
                      {f.followUpTime}
                    </div>
                    <div style={{ marginTop: 2 }}>
                      🏷️ <strong>Channel:</strong> {f.type}{" "}
                      {f.assignedEmployeeName &&
                        `• Assigned: ${f.assignedEmployeeName}`}
                    </div>
                  </div>

                  {f.notes && (
                    <div style={styles.followUpNotes}>"{f.notes}"</div>
                  )}

                  {f.status !== "Completed" && (
                    <button
                      className="btn btn-primary"
                      style={styles.followUpCompleteBtn}
                      onClick={() => handleCompleteFollowUp(f._id)}
                    >
                      ✓ Mark Follow-up Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: CONSULTATIONS / APPOINTMENTS ───────────────── */}
      {activeTab === "consultations" && (
        <div>
          <div style={styles.actionHeader}>
            <div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: 0,
                }}
              >
                Design Consultations & Studio Meetings
              </h3>
              <p
                style={{ fontSize: 12.5, color: "#6F6960", margin: "3px 0 0" }}
              >
                Booked homeowner sessions with interior architects and 3D
                visualizers.
              </p>
            </div>
            {canCreateConsultation && (
              <button
                className="btn btn-primary"
                onClick={() => setShowAddConsultationModal(true)}
              >
                ➕ Book Consultation
              </button>
            )}
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : consultations.length === 0 ? (
            <div className="card" style={styles.emptyCard}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📅</div>
              <h3
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#1A1A1E",
                  margin: "0 0 6px",
                }}
              >
                No Consultations Booked
              </h3>
              <p style={{ color: "#6F6960", fontSize: 13, margin: "0 0 16px" }}>
                Book an initial studio meeting, moodboard review, or site
                inspection with your clients.
              </p>
              {canCreateConsultation && (
                <button
                  className="btn btn-primary"
                  onClick={() => setShowAddConsultationModal(true)}
                >
                  ➕ Book First Consultation
                </button>
              )}
            </div>
          ) : (
            <div className="card" style={styles.tableCard}>
              <div style={{ overflowX: "auto" }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th>Client Name</th>
                      <th>Meeting Schedule</th>
                      <th>Agenda / Session Type</th>
                      <th>Meeting Venue</th>
                      <th>Lead Designer</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consultations.map((c) => (
                      <tr key={c._id} style={styles.trRow}>
                        <td>
                          <div style={styles.leadName}>{c.clientName}</div>
                          <div style={styles.leadContact}>📞 {c.phone}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: "#1A1A1E" }}>
                            📅 {new Date(c.date).toLocaleDateString("en-IN")}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: "#A77B16",
                              fontWeight: 600,
                              marginTop: 2,
                            }}
                          >
                            ⏰ {c.time}
                          </div>
                        </td>
                        <td>
                          <span style={styles.badgeRequirement}>
                            {c.meetingType}
                          </span>
                        </td>
                        <td style={{ fontSize: 13, color: "#4F4A42" }}>
                          🏛️ {c.locationType}
                        </td>
                        <td style={{ fontSize: 13, fontWeight: 500 }}>
                          {c.designerName || "Senior Architect"}
                        </td>
                        <td>
                          <span
                            style={{
                              ...styles.badgeStatus,
                              background:
                                c.status === "Completed"
                                  ? "#ECFDF5"
                                  : "#FAF0D7",
                              color:
                                c.status === "Completed"
                                  ? "#065F46"
                                  : "#A77B16",
                              border:
                                c.status === "Completed"
                                  ? "1px solid #A7F3D0"
                                  : "1px solid #FECDD3",
                            }}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── MODAL: CREATE LEAD ────────────────────────────────── */}
      {showAddLeadModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSub}>ARU HOME SOLUTIONS CRM</span>
                <h3 style={styles.modalTitle}>Create New Interior Lead</h3>
              </div>
              <button
                onClick={() => setShowAddLeadModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateLead} style={styles.modalForm}>
              {addLeadError && (
                <div
                  style={{
                    backgroundColor: "#FEF2F2",
                    border: "1px solid #FECACA",
                    color: "#B91C1C",
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {addLeadError}
                </div>
              )}
              <div style={styles.formRow2}>
                <div>
                  <label className="form-label">
                    Client / Lead Name <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={leadForm.name}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, name: e.target.value })
                    }
                    placeholder="e.g. Vikram Malhotra"
                  />
                </div>
                <div>
                  <label className="form-label">
                    Phone Number <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={leadForm.phone}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, phone: e.target.value })
                    }
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div style={styles.formRow2}>
                <div>
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-input"
                    value={leadForm.email}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, email: e.target.value })
                    }
                    placeholder="vikram@example.com"
                  />
                </div>
                <div>
                  <label className="form-label">Property Configuration</label>
                  <select
                    className="form-select"
                    value={leadForm.propertyType}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, propertyType: e.target.value })
                    }
                  >
                    <option value="1BHK">1BHK Apartment</option>
                    <option value="2BHK">2BHK Apartment</option>
                    <option value="3BHK">3BHK Apartment</option>
                    <option value="4BHK+">4BHK+ Luxury Residence</option>
                    <option value="Villa / Bungalow">
                      Villa / Independent Bungalow
                    </option>
                    <option value="Penthouse">Penthouse</option>
                    <option value="Office">Commercial Office Space</option>
                  </select>
                </div>
              </div>

              <div style={styles.formRow2}>
                <div>
                  <label className="form-label">Estimated Budget (₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={leadForm.budget}
                    onChange={(e) =>
                      setLeadForm({
                        ...leadForm,
                        budget: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="form-label">Lead Acquisition Source</label>
                  <select
                    className="form-select"
                    value={leadForm.leadSource}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, leadSource: e.target.value })
                    }
                  >
                    <option value="Website">Official Website</option>
                    <option value="Mobile App">Mobile App</option>
                    <option value="Instagram">Instagram Campaign</option>
                    <option value="Facebook">Facebook Ads</option>
                    <option value="Referral">Client Referral</option>
                    <option value="Walk-in">Studio Walk-in</option>
                    <option value="Google Ads">Google Ads</option>
                    <option value="Architect / Broker">
                      Architect / Broker
                    </option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Assign Lead To (Employee)</label>
                <select
                  className="form-select"
                  value={leadForm.assignedEmployee}
                  onChange={(e) => {
                    const emp = employees.find(
                      (item) => item._id === e.target.value,
                    );
                    setLeadForm({
                      ...leadForm,
                      assignedEmployee: e.target.value,
                      assignedEmployeeName: emp ? emp.name : "",
                    });
                  }}
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.employeeId || emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label">
                  Project Location / Apartment Address
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={leadForm.location}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, location: e.target.value })
                  }
                  placeholder="e.g. Sobha Dream Acres, Tower 4, Flat 1204"
                />
              </div>

              <div>
                <label className="form-label">
                  Interior Scope & Custom Notes
                </label>
                <textarea
                  rows={3}
                  className="form-input"
                  value={leadForm.notes}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, notes: e.target.value })
                  }
                  placeholder="e.g. Modular kitchen with island, Italian marble flooring, living room false ceiling with profile lighting"
                />
              </div>

              <div>
                <label className="form-label">
                  CRM Files / Floor Plans / Client Documents (Google Drive)
                </label>
                <input
                  type="file"
                  multiple
                  className="form-input"
                  onChange={(e) =>
                    setNewLeadFiles(Array.from(e.target.files || []))
                  }
                />
                {newLeadFiles.length > 0 && (
                  <div style={{ fontSize: 12, color: "#15803D", marginTop: 4 }}>
                    ✅ {newLeadFiles.length} file(s) ready to upload to Drive
                    (CRM Files)
                  </div>
                )}
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddLeadModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save & Qualify Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: LEAD CRM FILES ─────────────────────────────── */}
      {showLeadFilesModal && selectedLead && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSub}>GOOGLE DRIVE • CRM FILES</span>
                <h3 style={styles.modalTitle}>
                  Files for {selectedLead.name} ({selectedLead.leadNumber})
                </h3>
              </div>
              <button
                onClick={() => setShowLeadFilesModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                marginTop: 16,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              {canEditLead && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: "#F8FAFC",
                    border: "1px dashed #CBD5E1",
                  }}
                >
                  <label className="form-label" style={{ marginBottom: 6 }}>
                    ☁️ Upload Floor Plan / Measurements / BOQ / Client Photos
                    (up to 100MB/file)
                  </label>
                  <input
                    type="file"
                    multiple
                    disabled={leadFilesSubmitting}
                    onChange={(e) => {
                      handleUploadMoreLeadFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {leadFilesSubmitting && (
                    <div
                      style={{ fontSize: 12, color: "#A77B16", marginTop: 6 }}
                    >
                      Uploading to Google Drive (CRM Files)...
                    </div>
                  )}
                </div>
              )}

              {!selectedLead.attachments ||
              selectedLead.attachments.length === 0 ? (
                <div
                  style={{
                    padding: 24,
                    textAlign: "center",
                    color: "#64748B",
                    fontSize: 13,
                  }}
                >
                  No CRM files uploaded for this lead yet.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    maxHeight: 320,
                    overflowY: "auto",
                  }}
                >
                  {selectedLead.attachments.map((att) => (
                    <div
                      key={att._id || att.driveFileId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 12px",
                        borderRadius: 8,
                        border: "1px solid #E2E8F0",
                        background: "#FFFFFF",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            color: "#0F172A",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          📄 {att.originalName || att.fileName}
                        </div>
                        <div style={{ fontSize: 11, color: "#64748B" }}>
                          {att.fileSize
                            ? `${(att.fileSize / 1024).toFixed(1)} KB • `
                            : ""}
                          Stored in Drive: {att.folderType || "CRM Files"}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            openDriveFileAuthenticated({
                              url: att.fileUrl || att.driveUrl,
                              driveFileId: att.driveFileId,
                              fileName: att.originalName || att.fileName,
                            })
                          }
                        >
                          View ↗
                        </button>
                        {canEditLead && att._id && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ color: "#DC2626" }}
                            onClick={() => handleDeleteLeadFile(att._id)}
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: CONVERT LEAD TO CLIENT ────────────────────── */}
      {showConvertModal && selectedLead && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSub}>CLIENT ONBOARDING</span>
                <h3 style={styles.modalTitle}>Convert Lead to Active Client</h3>
              </div>
              <button
                onClick={() => setShowConvertModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <div style={{ marginTop: 20 }}>
              <p style={{ fontSize: 14, color: "#36322C", margin: "0 0 16px" }}>
                You are about to onboard <strong>{selectedLead.name}</strong> (
                {selectedLead.leadNumber}) into an active client relationship.
              </p>

              <div style={styles.leadSummaryBox}>
                <div style={styles.leadSummaryRow}>
                  <span style={styles.leadSummaryLabel}>Client Contact:</span>
                  <span style={styles.leadSummaryVal}>
                    {selectedLead.phone}
                  </span>
                </div>
                <div style={styles.leadSummaryRow}>
                  <span style={styles.leadSummaryLabel}>Property Type:</span>
                  <span style={styles.leadSummaryVal}>
                    {selectedLead.propertyType} — {selectedLead.requirement}
                  </span>
                </div>
                <div style={styles.leadSummaryRow}>
                  <span style={styles.leadSummaryLabel}>Estimated Budget:</span>
                  <span
                    style={{
                      ...styles.leadSummaryVal,
                      color: "#A77B16",
                      fontWeight: 700,
                    }}
                  >
                    {formatCurrency(selectedLead.budget)}
                  </span>
                </div>
                <div style={styles.leadSummaryRow}>
                  <span style={styles.leadSummaryLabel}>Site Address:</span>
                  <span style={styles.leadSummaryVal}>
                    {selectedLead.location || "Not provided"}
                  </span>
                </div>
              </div>

              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={convertWithProject}
                  onChange={(e) => setConvertWithProject(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "#A77B16" }}
                />
                <span
                  style={{ fontSize: 13.5, fontWeight: 500, color: "#1A1A1E" }}
                >
                  Provision active client profile and design record
                </span>
              </label>

              <div style={styles.modalActions}>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowMetaModal(true);
                    fetchMetaAccounts();
                  }}
                  style={{ height: 36 }}
                  title="Connect Facebook & Instagram Lead Ads"
                >
                  <span>🔗</span>
                  <span>Meta Lead Ads</span>
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowConvertModal(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleConvertLead}>
                  Confirm & Convert to Client ➔
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: SCHEDULE FOLLOW-UP ────────────────────────── */}
      {showAddFollowUpModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSub}>ENGAGEMENT REMINDER</span>
                <h3 style={styles.modalTitle}>Schedule Client Follow-up</h3>
              </div>
              <button
                onClick={() => setShowAddFollowUpModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateFollowUp} style={styles.modalForm}>
              <div>
                <label className="form-label">
                  Client / Lead Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={followUpForm.targetName}
                  onChange={(e) =>
                    setFollowUpForm({
                      ...followUpForm,
                      targetName: e.target.value,
                    })
                  }
                />
              </div>

              <div style={styles.formRow2}>
                <div>
                  <label className="form-label">
                    Follow-up Date <span className="required">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    className="form-input"
                    value={followUpForm.followUpDate}
                    onChange={(e) =>
                      setFollowUpForm({
                        ...followUpForm,
                        followUpDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="form-label">Time</label>
                  <input
                    type="text"
                    className="form-input"
                    value={followUpForm.followUpTime}
                    onChange={(e) =>
                      setFollowUpForm({
                        ...followUpForm,
                        followUpTime: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="form-label">
                  Action / Communication Channel
                </label>
                <select
                  className="form-select"
                  value={followUpForm.type}
                  onChange={(e) =>
                    setFollowUpForm({ ...followUpForm, type: e.target.value })
                  }
                >
                  <option value="Phone Call">Direct Phone Call</option>
                  <option value="WhatsApp">WhatsApp Conversation</option>
                  <option value="Office Meeting">
                    Studio / Office Meeting
                  </option>
                  <option value="Site Visit">Site Inspection Visit</option>
                  <option value="Email">Official Email Follow-up</option>
                </select>
              </div>

              <div>
                <label className="form-label">
                  Discussion Agenda / Key Notes
                </label>
                <textarea
                  rows={3}
                  className="form-input"
                  value={followUpForm.notes}
                  onChange={(e) =>
                    setFollowUpForm({ ...followUpForm, notes: e.target.value })
                  }
                  placeholder="e.g. Present revised 3D renders for living room and finalize hardware quotation"
                />
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddFollowUpModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Reminder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: BOOK CONSULTATION ─────────────────────────── */}
      {showAddConsultationModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalSub}>DESIGN APPOINTMENT</span>
                <h3 style={styles.modalTitle}>Book Designer Consultation</h3>
              </div>
              <button
                onClick={() => setShowAddConsultationModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateConsultation} style={styles.modalForm}>
              <div>
                <label className="form-label">
                  Client Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={consultationForm.clientName}
                  onChange={(e) =>
                    setConsultationForm({
                      ...consultationForm,
                      clientName: e.target.value,
                    })
                  }
                  placeholder="e.g. Ananya Roy"
                />
              </div>

              <div style={styles.formRow2}>
                <div>
                  <label className="form-label">
                    Appointment Date <span className="required">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    className="form-input"
                    value={consultationForm.date}
                    onChange={(e) =>
                      setConsultationForm({
                        ...consultationForm,
                        date: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="form-label">Appointment Time</label>
                  <input
                    type="text"
                    className="form-input"
                    value={consultationForm.time}
                    onChange={(e) =>
                      setConsultationForm({
                        ...consultationForm,
                        time: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Meeting Type & Agenda</label>
                <select
                  className="form-select"
                  value={consultationForm.meetingType}
                  onChange={(e) =>
                    setConsultationForm({
                      ...consultationForm,
                      meetingType: e.target.value,
                    })
                  }
                >
                  <option value="Initial Consultation">
                    Initial Consultation & Requirement Gathering
                  </option>
                  <option value="Concept & Moodboard Review">
                    Concept & Moodboard Design Review
                  </option>
                  <option value="Material & Finish Selection">
                    Material, Veneer & Finish Selection
                  </option>
                  <option value="Budget & Quotation Discussion">
                    Budget & Quotation Discussion
                  </option>
                  <option value="Site Inspection Meeting">
                    On-site Measurement & Inspection
                  </option>
                </select>
              </div>

              <div>
                <label className="form-label">Meeting Location</label>
                <select
                  className="form-select"
                  value={consultationForm.locationType}
                  onChange={(e) =>
                    setConsultationForm({
                      ...consultationForm,
                      locationType: e.target.value,
                    })
                  }
                >
                  <option value="Design Studio / Office">
                    ARU HOME SOLUTIONS Studio / Office
                  </option>
                  <option value="Client Site">Client Site / Apartment</option>
                  <option value="Virtual / Zoom Meeting">
                    Virtual Conference / Zoom Call
                  </option>
                </select>
              </div>

              <div>
                <label className="form-label">Special Consultation Notes</label>
                <textarea
                  rows={2}
                  className="form-input"
                  value={consultationForm.notes}
                  onChange={(e) =>
                    setConsultationForm({
                      ...consultationForm,
                      notes: e.target.value,
                    })
                  }
                  placeholder="e.g. Bring samples of fluted panels and matte brass hardware"
                />
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddConsultationModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Meta (Facebook & Instagram Lead Ads) Modal */}
      {showMetaModal && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: 720 }}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>Facebook & Instagram Lead Ads</h2>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748B" }}>
                  Connect your Meta Business Pages & Instagram accounts to automatically capture Instant Form leads.
                </p>
              </div>
              <button
                style={styles.modalClose}
                onClick={() => setShowMetaModal(false)}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                }}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A" }}>
                    Meta OAuth Status:{" "}
                    <span style={{ color: metaConfigured ? "#15803D" : "#B45309" }}>
                      {metaConfigured ? "Configured" : "Pending Backend Env Setup"}
                    </span>
                  </div>
                  {metaWebhookUrl && (
                    <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                      Webhook URL: <code>{metaWebhookUrl}</code>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConnectMetaOAuth}
                  disabled={metaLoading}
                >
                  🔗 Connect Facebook & Instagram
                </button>
              </div>

              {metaLoading ? (
                <div style={{ padding: 24, textAlign: "center", color: "#64748B", fontSize: 13 }}>
                  Loading connected Meta Pages...
                </div>
              ) : metaAccounts.length === 0 ? (
                <div style={{ padding: 24, textAlign: "center", color: "#64748B", fontSize: 13, border: "1px dashed #CBD5E1", borderRadius: 10 }}>
                  No Facebook Pages connected yet. Click "Connect Facebook & Instagram" to authorize your Pages.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {metaAccounts.map((acc) => (
                    <div
                      key={acc._id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        border: "1px solid #E2E8F0",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#0F172A" }}>
                          {acc.pageName}{" "}
                          <span
                            style={{
                              fontSize: 11,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: acc.status === "CONNECTED" ? "#DCFCE7" : "#FEE2E2",
                              color: acc.status === "CONNECTED" ? "#166534" : "#991B1B",
                            }}
                          >
                            {acc.status}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                          Page ID: {acc.pageId}
                          {acc.instagramUsername ? ` • IG: @${acc.instagramUsername}` : ""}
                          {acc.webhookSubscribed ? " • Webhook Active" : ""}
                        </div>
                        {acc.lastError && (
                          <div style={{ fontSize: 11, color: "#DC2626", marginTop: 2 }}>
                            {acc.lastError}
                          </div>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <select
                          value={acc.defaultAssignedEmployee?._id || acc.defaultAssignedEmployee || ""}
                          onChange={(e) => handleUpdateMetaAssignee(acc._id, e.target.value)}
                          style={{ ...styles.selectInput, fontSize: 12, padding: "5px 8px" }}
                          title="Default Employee for incoming leads"
                        >
                          <option value="">Auto-assign: Unassigned</option>
                          {employees.map((emp) => (
                            <option key={emp._id} value={emp._id}>
                              Assign: {emp.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={metaSyncingId === acc._id || acc.status !== "CONNECTED"}
                          onClick={() => handleSyncMetaAccount(acc._id)}
                        >
                          {metaSyncingId === acc._id ? "Syncing..." : "Sync Leads"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: "#DC2626", borderColor: "#FECACA" }}
                          onClick={() => handleDisconnectMetaAccount(acc._id)}
                        >
                          Disconnect
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Professional Remarks & Activity History Modal */}
      {showRemarksModal && remarksLead && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: 680 }}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  💬 Lead Remarks & Activity History
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                  <strong>{remarksLead.leadNumber}</strong> • {remarksLead.name} ({remarksLead.phone}) • Stage:{" "}
                  <span style={{ fontWeight: 700, color: "#A77B16" }}>{remarksLead.status}</span>
                </p>
              </div>
              <button
                style={styles.modalClose}
                onClick={() => {
                  setShowRemarksModal(false);
                  setRemarksLead(null);
                }}
              >
                ✕
              </button>
            </div>

            {canEditLead && (
              <form onSubmit={handleSaveRemark} style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
                <label className="form-label" style={{ fontWeight: 700, color: "#0F172A" }}>
                  Add / Update Latest Remark
                </label>
                <textarea
                  rows={4}
                  className="form-input"
                  value={remarkInput}
                  onChange={(e) => setRemarkInput(e.target.value)}
                  placeholder="Write detailed call summary, client requirement, budget feedback, or next action..."
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    fontSize: 13.5,
                    lineHeight: 1.5,
                    borderRadius: 10,
                    border: "1px solid #CBD5E1",
                    resize: "vertical",
                  }}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowRemarksModal(false);
                      setRemarksLead(null);
                    }}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={remarkSaving}
                  >
                    {remarkSaving ? "Saving Remark..." : "Save Remark"}
                  </button>
                </div>
              </form>
            )}

            <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 14 }}>
              <h4 style={{ margin: "0 0 10px", fontSize: 13.5, fontWeight: 700, color: "#0F172A" }}>
                Previous Remarks History ({Array.isArray(remarksLead.remarksHistory) ? remarksLead.remarksHistory.length : 0})
              </h4>
              {!Array.isArray(remarksLead.remarksHistory) || remarksLead.remarksHistory.length === 0 ? (
                <div
                  style={{
                    padding: 18,
                    textAlign: "center",
                    fontSize: 12.5,
                    color: "#64748B",
                    background: "#F8FAFC",
                    borderRadius: 8,
                    border: "1px dashed #CBD5E1",
                  }}
                >
                  No previous remark history recorded for this lead yet.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 260, overflowY: "auto" }}>
                  {[...remarksLead.remarksHistory].reverse().map((entry, idx) => (
                    <div
                      key={entry._id || idx}
                      style={{
                        padding: "10px 12px",
                        borderRadius: 8,
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                      }}
                    >
                      <div style={{ fontSize: 13, color: "#0F172A", fontWeight: 500, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
                        {entry.text}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B", marginTop: 4, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                        <span>
                          By <strong>{entry.addedByName || "Admin"}</strong>
                          {entry.addedByEmployeeId ? ` (${entry.addedByEmployeeId})` : ""}
                        </span>
                        <span>
                          {entry.createdAt ? new Date(entry.createdAt).toLocaleString("en-IN") : ""}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

// ── Status badge color helper ───────────────────────────────────────────────
function getStatusBadgeStyle(status) {
  const base = {
    padding: "3px 10px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    display: "inline-block",
    letterSpacing: "0.02em",
  };

  switch (status) {
    case "Converted":
      return {
        ...base,
        background: "#ECFDF5",
        color: "#065F46",
        border: "1px solid #A7F3D0",
      };
    case "New Lead":
      return {
        ...base,
        background: "#FAF0D7",
        color: "#A77B16",
        border: "1px solid #FECDD3",
      };
    case "Qualified":
      return {
        ...base,
        background: "#FAF5EA",
        color: "#92400E",
        border: "1px solid #FDE68A",
      };
    case "Consultation":
    case "Site Visit":
      return {
        ...base,
        background: "#F5F3FF",
        color: "#6D28D9",
        border: "1px solid #DDD6FE",
      };
    case "Design":
    case "Quotation":
      return {
        ...base,
        background: "#F0F9FF",
        color: "#0369A1",
        border: "1px solid #BAE6FD",
      };
    case "Lost":
      return {
        ...base,
        background: "#FEF2F2",
        color: "#991B1B",
        border: "1px solid #FECACA",
      };
    default:
      return {
        ...base,
        background: "#F3EFEA",
        color: "#4F4A42",
        border: "1px solid #E7E2D8",
      };
  }
}

// ── Luxury Aru Design Styles ─────────────────────────────────────────────
const styles = {
  // Hero Banner
  heroBanner: {
    background:
      "linear-gradient(135deg, #121316 0%, #2B1218 55%, #18191E 100%)",
    borderRadius: 18,
    padding: "32px 32px 26px",
    marginBottom: 24,
    color: "#FFFFFF",
    position: "relative",
    overflow: "hidden",
    boxShadow: "0 12px 36px rgba(18, 19, 22, 0.15)",
    border: "1px solid rgba(255, 255, 255, 0.08)",
  },
  heroGlow: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 260,
    height: 260,
    borderRadius: "50%",
    background:
      "radial-gradient(circle, rgba(159, 11, 34, 0.4) 0%, transparent 70%)",
    pointerEvents: "none",
  },
  heroContent: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 20,
    flexWrap: "wrap",
    position: "relative",
    zIndex: 2,
  },
  heroHeader: {
    maxWidth: 620,
  },
  heroBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 12px",
    borderRadius: 20,
    background: "rgba(197, 160, 89, 0.15)",
    border: "1px solid rgba(197, 160, 89, 0.35)",
    color: "#C5A059",
    fontSize: 10.5,
    fontWeight: 700,
    letterSpacing: "0.08em",
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: 800,
    color: "#FFFFFF",
    margin: "0 0 8px",
    fontFamily: "'Outfit', sans-serif",
    lineHeight: 1.2,
  },
  heroSub: {
    fontSize: 13.5,
    color: "#C8CBD4",
    margin: 0,
    lineHeight: 1.5,
  },
  heroActions: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  heroBtnPrimary: {
    background: "linear-gradient(135deg, #A77B16 0%, #C49A32 100%)",
    color: "#FFFFFF",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    boxShadow: "0 4px 16px rgba(159, 11, 34, 0.4)",
    padding: "10px 18px",
    fontSize: 13.5,
    fontWeight: 700,
    borderRadius: 10,
    cursor: "pointer",
  },
  heroBtnSecondary: {
    background: "rgba(255, 255, 255, 0.08)",
    color: "#FFFFFF",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    padding: "10px 16px",
    fontSize: 13.5,
    fontWeight: 600,
    borderRadius: 10,
    cursor: "pointer",
  },
  heroBtnGhost: {
    background: "rgba(255, 255, 255, 0.06)",
    color: "#FFFFFF",
    border: "1px solid rgba(255, 255, 255, 0.12)",
    padding: "10px 14px",
    fontSize: 14,
    borderRadius: 10,
    cursor: "pointer",
  },
  heroKpiStrip: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    marginTop: 24,
    paddingTop: 20,
    borderTop: "1px solid rgba(255, 255, 255, 0.1)",
    position: "relative",
    zIndex: 2,
  },
  kpiPill: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "10px 16px",
    borderRadius: 12,
    background: "rgba(255, 255, 255, 0.05)",
    border: "1px solid rgba(255, 255, 255, 0.07)",
  },
  kpiPillIcon: {
    fontSize: 20,
    width: 38,
    height: 38,
    borderRadius: 10,
    background: "rgba(159, 11, 34, 0.25)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  kpiPillNum: {
    fontSize: 18,
    fontWeight: 800,
    color: "#FFFFFF",
    fontFamily: "'Outfit', sans-serif",
    lineHeight: 1.1,
  },
  kpiPillLabel: {
    fontSize: 11,
    color: "#C8CBD4",
    fontWeight: 500,
    marginTop: 2,
  },

  // Tab switcher
  tabContainer: {
    marginBottom: 24,
  },
  tabBar: {
    display: "flex",
    gap: 8,
    padding: 6,
    background: "#FFFFFF",
    border: "1px solid #E8E3DA",
    borderRadius: 14,
    boxShadow: "0 2px 8px rgba(28, 20, 16, 0.03)",
    overflowX: "auto",
  },
  tabBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "10px 18px",
    background: "transparent",
    border: "none",
    borderRadius: 10,
    fontWeight: 600,
    fontSize: 13.5,
    color: "#6F6960",
    cursor: "pointer",
    whiteSpace: "nowrap",
    transition: "all 0.15s ease",
  },
  tabBtnActive: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "10px 18px",
    background: "#0f172a",
    border: "1px solid #0f172a",
    borderRadius: 10,
    fontWeight: 700,
    fontSize: 13.5,
    color: "#FFFFFF",
    cursor: "pointer",
    whiteSpace: "nowrap",
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.15)",
  },
  tabIcon: {
    fontSize: 15,
  },
  tabCount: {
    fontSize: 11,
    fontWeight: 700,
    padding: "2px 7px",
    borderRadius: 10,
    background: "#F3EFEA",
    color: "#6F6960",
  },
  tabCountActive: {
    fontSize: 11,
    fontWeight: 700,
    padding: "2px 7px",
    borderRadius: 10,
    background: "rgba(255, 255, 255, 0.25)",
    color: "#FFFFFF",
  },

  // Filters
  filterCard: {
    padding: 16,
    marginBottom: 20,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  filterLeft: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  searchWrap: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "#FAF8F5",
    border: "1px solid #E8E3DA",
    borderRadius: 10,
    padding: "8px 14px",
    width: 280,
  },
  searchIcon: {
    fontSize: 13,
    opacity: 0.5,
  },
  searchInput: {
    border: "none",
    background: "transparent",
    outline: "none",
    fontSize: 13,
    color: "#201E1A",
    width: "100%",
    fontFamily: "inherit",
  },
  selectInput: {
    padding: "9px 12px",
    border: "1px solid #E8E3DA",
    borderRadius: 10,
    fontSize: 13,
    background: "#FAF8F5",
    color: "#36322C",
    outline: "none",
    cursor: "pointer",
  },

  // Empty state card
  emptyCard: {
    padding: "60px 24px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },

  // Table card & content
  tableCard: {
    overflow: "hidden",
    padding: 0,
  },
  tableHeaderInfo: {
    padding: "18px 24px",
    borderBottom: "1px solid #E8E3DA",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    background: "#FFFFFF",
  },
  tableTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: "#1A1A1E",
    fontFamily: "'Outfit', sans-serif",
  },
  tableSub: {
    fontSize: 12,
    color: "#9E978C",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left",
  },
  thRow: {
    borderBottom: "1px solid #E8E3DA",
    background: "#FAF8F5",
    fontSize: 11.5,
    color: "#6F6960",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    fontWeight: 700,
  },
  trRow: {
    borderBottom: "1px solid #F3EFEA",
    transition: "background 0.15s ease",
  },
  leadIdBadge: {
    fontWeight: 700,
    color: "#0f172a",
    fontFamily: "monospace",
    fontSize: 13,
  },
  leadName: {
    fontWeight: 700,
    color: "#1A1A1E",
    fontSize: 14,
  },
  leadContact: {
    fontSize: 12,
    color: "#6F6960",
    marginTop: 2,
  },
  leadLocation: {
    fontSize: 11,
    color: "#9E978C",
    marginTop: 2,
  },
  badgeRequirement: {
    background: "#f1f5f9",
    color: "#334155",
    border: "1px solid #cbd5e1",
    padding: "3px 8px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 700,
    display: "inline-block",
  },
  leadRequirement: {
    fontSize: 12,
    color: "#4F4A42",
    marginTop: 4,
  },
  leadBudget: {
    fontWeight: 800,
    color: "#0f172a",
    fontSize: 13.5,
  },
  badgeSource: {
    background: "#f8fafc",
    color: "#475569",
    border: "1px solid #e2e8f0",
    padding: "3px 8px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    display: "inline-block",
  },
  actionBtnConvert: {
    padding: "6px 12px",
    fontSize: 12,
    borderRadius: 8,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  actionBtnIcon: {
    padding: "6px 10px",
    fontSize: 12,
    borderRadius: 8,
  },

  // Action header
  actionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    flexWrap: "wrap",
    gap: 12,
  },

  // Follow-ups Grid
  gridFollowups: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
    gap: 18,
  },
  followUpCard: {
    padding: 20,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  followUpName: {
    fontWeight: 700,
    fontSize: 15,
    color: "#1A1A1E",
  },
  followUpPhone: {
    fontSize: 12.5,
    color: "#6F6960",
    marginTop: 2,
  },
  followUpMeta: {
    fontSize: 12,
    color: "#4F4A42",
    background: "#FAF8F5",
    padding: "8px 12px",
    borderRadius: 8,
    border: "1px solid #E8E3DA",
  },
  followUpNotes: {
    background: "#FFFFFF",
    border: "1px dashed #D3CCC0",
    padding: "8px 12px",
    borderRadius: 8,
    fontSize: 12,
    color: "#4F4A42",
    fontStyle: "italic",
  },
  followUpCompleteBtn: {
    marginTop: 4,
    width: "100%",
    padding: "8px 14px",
    fontSize: 12.5,
    borderRadius: 8,
    justifyContent: "center",
  },

  // Pipeline styling
  pipelineHeaderWrap: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 20,
  },
  pipelineTag: {
    fontSize: 10.5,
    fontWeight: 700,
    letterSpacing: "0.1em",
    color: "#0f172a",
  },
  pipelineConversionStat: {
    textAlign: "right",
    background: "rgba(255, 255, 255, 0.08)",
    padding: "14px 20px",
    borderRadius: 14,
    border: "1px solid rgba(255, 255, 255, 0.12)",
  },
  pipelineGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 16,
    marginBottom: 24,
  },
  pipelineCard: {
    padding: 20,
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  stageTopRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stageNumber: {
    fontSize: 10.5,
    fontWeight: 700,
    color: "#9E978C",
    letterSpacing: "0.06em",
  },
  stagePercent: {
    fontSize: 11,
    fontWeight: 700,
    color: "#0f172a",
    background: "#f1f5f9",
    padding: "2px 6px",
    borderRadius: 6,
    border: "1px solid #cbd5e1",
  },
  stageTitle: {
    fontSize: 14.5,
    fontWeight: 700,
    color: "#1A1A1E",
    fontFamily: "'Outfit', sans-serif",
  },
  stageCountWrap: {
    display: "flex",
    alignItems: "baseline",
    gap: 6,
    margin: "4px 0",
  },
  stageCount: {
    fontSize: 26,
    fontWeight: 800,
    color: "#1A1A1E",
    fontFamily: "'Outfit', sans-serif",
  },
  stageCountUnit: {
    fontSize: 12,
    color: "#6F6960",
    fontWeight: 500,
  },
  stageValue: {
    fontSize: 12,
    fontWeight: 700,
    color: "#0D9488",
  },
  stageProgressBar: {
    height: 6,
    background: "#F3EFEA",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 4,
  },
  stageProgressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #A77B16 0%, #C49A32 100%)",
    borderRadius: 10,
  },

  // Modals
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(18, 19, 22, 0.65)",
    backdropFilter: "blur(4px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 200,
    padding: 20,
  },
  modalCard: {
    background: "#FFFFFF",
    borderRadius: 18,
    maxWidth: 620,
    width: "100%",
    padding: 28,
    boxShadow: "0 20px 48px rgba(18, 19, 22, 0.25)",
    maxHeight: "90vh",
    overflowY: "auto",
    border: "1px solid #E8E3DA",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottom: "1px solid #E8E3DA",
    paddingBottom: 16,
  },
  modalSub: {
    fontSize: 10.5,
    fontWeight: 700,
    color: "#C5A059",
    letterSpacing: "0.08em",
  },
  modalTitle: {
    margin: "3px 0 0",
    fontSize: 19,
    fontWeight: 800,
    color: "#1A1A1E",
    fontFamily: "'Outfit', sans-serif",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: 20,
    cursor: "pointer",
    color: "#9E978C",
    padding: "2px 8px",
    borderRadius: 6,
  },
  modalForm: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    marginTop: 20,
  },
  formRow2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 14,
  },
  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTop: "1px solid #E8E3DA",
  },
  leadSummaryBox: {
    background: "#FAF8F5",
    padding: "14px 18px",
    borderRadius: 12,
    margin: "16px 0",
    border: "1px solid #E8E3DA",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  leadSummaryRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13,
  },
  leadSummaryLabel: {
    color: "#6F6960",
    fontWeight: 500,
  },
  leadSummaryVal: {
    color: "#1A1A1E",
    fontWeight: 600,
  },
  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    cursor: "pointer",
    padding: "12px 14px",
    background: "#FAF0D7",
    borderRadius: 10,
    border: "1px solid #FECDD3",
  },
};
