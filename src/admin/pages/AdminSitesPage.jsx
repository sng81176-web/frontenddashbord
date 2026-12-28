import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Archive,
  Upload,
  Trash2,
  ArrowLeft,
  Calendar,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import api, { SOCKET_URL } from "../../services/api";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;

const DETAIL_TABS = [
  { key: "overview", label: "Overview" },
  { key: "progress", label: "Work Progress (9)" },
  { key: "updates", label: "Daily Updates" },
  { key: "inspections", label: "Visits & Inspections" },
  { key: "gallery", label: "Gallery" },
  { key: "documents", label: "Documents" },
  { key: "milestones", label: "Timeline & Milestones" },
];

export default function AdminSitesPage() {
  const { id: siteIdParam } = useParams();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState({
    totalSites: 0,
    activeSites: 0,
    completedSites: 0,
    onHoldSites: 0,
    delayedSites: 0,
    upcomingCompletion: 0,
    avgProgress: 0,
  });
  const [sites, setSites] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [clientMode, setClientMode] = useState("existing");
  const [clientSearch, setClientSearch] = useState("");
  const [newClientForm, setNewClientForm] = useState({
    fullName: "",
    phone: "",
    alternatePhone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
  });
  const [duplicateClientMatch, setDuplicateClientMatch] = useState(null);
  const [createError, setCreateError] = useState("");
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Site Detail State
  const [selectedSite, setSelectedSite] = useState(null);
  const [detailTab, setDetailTab] = useState("overview");
  const [galleryFilter, setGalleryFilter] = useState("ALL");

  // Forms
  const [siteForm, setSiteForm] = useState({
    name: "",
    clientId: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    projectType: "Full Home Interior",
    description: "",
    managerId: "",
    supervisorId: "",
    startDate: "",
    expectedCompletionDate: "",
    budget: "",
    status: "ACTIVE",
  });

  const [dailyForm, setDailyForm] = useState({
    updateDate: new Date().toISOString().split("T")[0],
    completedWork: "",
    pendingWork: "",
    progressPercent: 0,
    remarks: "",
    issues: "",
  });
  const [dailyFiles, setDailyFiles] = useState([]);

  const [inspectionForm, setInspectionForm] = useState({
    inspectionDate: new Date().toISOString().split("T")[0],
    inspectorName: "",
    siteCondition: "Good",
    issuesIdentified: "",
    correctiveActions: "",
    nextInspectionDate: "",
  });

  const [galleryForm, setGalleryForm] = useState({
    title: "",
    workCategory: "Civil Work",
    comparisonTag: "GENERAL",
  });
  const [galleryFiles, setGalleryFiles] = useState([]);

  const [docForm, setDocForm] = useState({
    docType: "Floor Plan",
    title: "",
  });
  const [docFile, setDocFile] = useState(null);

  const loadListAndDashboard = useCallback(async () => {
    setLoading(true);
    const [dashRes, sitesRes, clientsRes, empRes] = await Promise.allSettled([
      api.get("/sites/dashboard"),
      api.get(`/sites?status=${statusFilter}&search=${encodeURIComponent(searchTerm)}`),
      api.get("/clients"),
      api.get("/employees"),
    ]);

    if (dashRes.status === "fulfilled" && dashRes.value.data?.data) {
      setDashboard(dashRes.value.data.data);
    }
    if (sitesRes.status === "fulfilled") {
      setSites(sitesRes.value.data?.data || []);
    }
    if (clientsRes.status === "fulfilled") {
      setClients(clientsRes.value.data?.data || clientsRes.value.data?.clients || []);
    }
    if (empRes.status === "fulfilled") {
      setEmployees(empRes.value.data?.data || empRes.value.data?.employees || []);
    }
    setLoading(false);
  }, [statusFilter, searchTerm]);

  const loadSiteDetails = useCallback(async (id) => {
    if (!id) {
      setSelectedSite(null);
      return;
    }
    try {
      const res = await api.get(`/sites/${id}`);
      setSelectedSite(res.data?.data || null);
    } catch {
      setSelectedSite(null);
    }
  }, []);

  useEffect(() => {
    loadListAndDashboard();
  }, [loadListAndDashboard]);

  useEffect(() => {
    loadSiteDetails(siteIdParam);
  }, [siteIdParam, loadSiteDetails]);

  const resetCreateModal = () => {
    setClientMode("existing");
    setClientSearch("");
    setDuplicateClientMatch(null);
    setCreateError("");
    setNewClientForm({
      fullName: "",
      phone: "",
      alternatePhone: "",
      email: "",
      address: "",
      city: "",
      state: "",
      pinCode: "",
    });
    setSiteForm({
      name: "",
      clientId: "",
      address: "",
      city: "",
      state: "",
      pinCode: "",
      projectType: "Full Home Interior",
      description: "",
      managerId: "",
      supervisorId: "",
      startDate: "",
      expectedCompletionDate: "",
      budget: "",
      status: "ACTIVE",
    });
  };

  const filteredClients = clients.filter((c) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.fullName || c.name || "").toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
    );
  });

  const selectedExistingClient = clients.find(
    (c) => (c.id || c._id) === siteForm.clientId
  );

  const handleSelectExistingClient = (client) => {
    if (!client) {
      setSiteForm((prev) => ({ ...prev, clientId: "" }));
      return;
    }
    const cid = client.id || client._id;
    setSiteForm((prev) => ({
      ...prev,
      clientId: cid,
      address: prev.address || client.address || "",
    }));
    setDuplicateClientMatch(null);
    setCreateError("");
  };

  const handleUseDuplicateClient = (dup) => {
    if (!dup) return;
    setClientMode("existing");
    setClientSearch(dup.fullName || "");
    setSiteForm((prev) => ({
      ...prev,
      clientId: dup.id || dup._id,
      address: prev.address || dup.address || "",
    }));
    setDuplicateClientMatch(null);
    setCreateError("");
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    setCreateError("");
    setDuplicateClientMatch(null);

    if (clientMode === "existing" && !siteForm.clientId) {
      setCreateError("Please select an existing CRM client.");
      return;
    }

    if (clientMode === "manual") {
      if (
        !newClientForm.fullName.trim() ||
        !newClientForm.phone.trim() ||
        !newClientForm.city.trim() ||
        !newClientForm.state.trim() ||
        !newClientForm.pinCode.trim()
      ) {
        setCreateError("Please fill all required client fields (Full Name, Mobile, City, State, PIN Code).");
        return;
      }
      if (!/^[0-9+\-\s]{8,15}$/.test(newClientForm.phone.trim())) {
        setCreateError("Please enter a valid client mobile number.");
        return;
      }
      if (newClientForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newClientForm.email.trim())) {
        setCreateError("Please enter a valid client email address.");
        return;
      }

      // Check loaded CRM clients first for immediate duplicate feedback
      const phoneNorm = newClientForm.phone.trim();
      const emailNorm = newClientForm.email.trim().toLowerCase();
      const localDup = clients.find(
        (c) =>
          (c.phone && c.phone.trim() === phoneNorm) ||
          (emailNorm && c.email && c.email.trim().toLowerCase() === emailNorm)
      );
      if (localDup) {
        setDuplicateClientMatch(localDup);
        setCreateError(`Client "${localDup.fullName || localDup.name}" already exists in CRM with this phone or email.`);
        return;
      }
    }

    setCreateSubmitting(true);
    try {
      const payload =
        clientMode === "manual"
          ? { ...siteForm, clientMode: "manual", newClient: newClientForm }
          : { ...siteForm, clientMode: "existing" };

      const res = await api.post("/sites", payload);
      setShowCreateModal(false);
      resetCreateModal();
      setToastMessage(
        res.data?.createdClient
          ? `Site registered and new CRM client "${res.data.createdClient.fullName}" created successfully.`
          : "Site registered successfully."
      );
      setTimeout(() => setToastMessage(""), 5000);
      loadListAndDashboard();
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.duplicateClient) {
        setDuplicateClientMatch(err.response.data.duplicateClient);
      }
      setCreateError(err.response?.data?.message || "Failed to register site.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleUpdateCategoryProgress = async (progressId, progressPercent) => {
    if (!selectedSite) return;
    try {
      await api.patch(`/sites/${selectedSite.id}/progress/${progressId}`, { progressPercent });
      loadSiteDetails(selectedSite.id);
      loadListAndDashboard();
    } catch {
      alert("Failed to update category progress.");
    }
  };

  const handleSubmitDailyUpdate = async (e) => {
    e.preventDefault();
    if (!selectedSite) return;
    try {
      const fd = new FormData();
      Object.entries(dailyForm).forEach(([k, v]) => fd.append(k, v));
      dailyFiles.forEach((f) => fd.append("photos", f));
      await api.post(`/sites/${selectedSite.id}/daily-updates`, fd);
      setDailyForm({
        updateDate: new Date().toISOString().split("T")[0],
        completedWork: "",
        pendingWork: "",
        progressPercent: 0,
        remarks: "",
        issues: "",
      });
      setDailyFiles([]);
      loadSiteDetails(selectedSite.id);
    } catch {
      alert("Failed to submit daily update.");
    }
  };

  const handleSubmitInspection = async (e) => {
    e.preventDefault();
    if (!selectedSite) return;
    try {
      await api.post(`/sites/${selectedSite.id}/inspections`, inspectionForm);
      setInspectionForm({
        inspectionDate: new Date().toISOString().split("T")[0],
        inspectorName: "",
        siteCondition: "Good",
        issuesIdentified: "",
        correctiveActions: "",
        nextInspectionDate: "",
      });
      loadSiteDetails(selectedSite.id);
    } catch {
      alert("Failed to save inspection.");
    }
  };

  const handleUploadGallery = async (e) => {
    e.preventDefault();
    if (!selectedSite || galleryFiles.length === 0) return;
    try {
      const fd = new FormData();
      fd.append("title", galleryForm.title);
      fd.append("workCategory", galleryForm.workCategory);
      fd.append("comparisonTag", galleryForm.comparisonTag);
      galleryFiles.forEach((f) => fd.append("media", f));
      await api.post(`/sites/${selectedSite.id}/gallery`, fd);
      setGalleryFiles([]);
      setGalleryForm({ ...galleryForm, title: "" });
      loadSiteDetails(selectedSite.id);
    } catch {
      alert("Failed to upload gallery media.");
    }
  };

  const handleDeleteGallery = async (mediaId) => {
    if (!selectedSite || !window.confirm("Delete this media item?")) return;
    await api.delete(`/sites/${selectedSite.id}/gallery/${mediaId}`);
    loadSiteDetails(selectedSite.id);
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedSite || !docFile) return;
    try {
      const fd = new FormData();
      fd.append("docType", docForm.docType);
      fd.append("title", docForm.title || docFile.name);
      fd.append("document", docFile);
      await api.post(`/sites/${selectedSite.id}/documents`, fd);
      setDocFile(null);
      setDocForm({ ...docForm, title: "" });
      loadSiteDetails(selectedSite.id);
    } catch {
      alert("Failed to upload document.");
    }
  };

  const handleToggleMilestone = async (m) => {
    if (!selectedSite) return;
    await api.patch(`/sites/${selectedSite.id}/milestones/${m.id}`, { isCompleted: !m.isCompleted });
    loadSiteDetails(selectedSite.id);
  };

  const handleArchiveSite = async (site) => {
    if (!window.confirm(`Archive site "${site.name}"?`)) return;
    await api.patch(`/sites/${site.id}/archive`, { isArchived: true });
    loadListAndDashboard();
  };

  const resolveFileUrl = (url) => (url?.startsWith("http") ? url : `${SOCKET_URL}${url}`);

  // ── SITE DETAILS VIEW ───────────────────────────────────────────────────────
  if (siteIdParam && selectedSite) {
    const filteredGallery = (selectedSite.gallery || []).filter(
      (g) => galleryFilter === "ALL" || g.comparisonTag === galleryFilter || g.workCategory === galleryFilter
    );

    return (
      <AdminAppLayout
        title={`${selectedSite.siteCode} • ${selectedSite.name}`}
        subtitle={`${selectedSite.address}, ${selectedSite.city}, ${selectedSite.state} - ${selectedSite.pinCode}`}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => navigate("/admin/sites")}>
            <ArrowLeft size={15} /> Back to Sites
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={styles.progressPill}>Overall Progress: {selectedSite.overallProgress}%</span>
            <span style={styles.statusPill}>{selectedSite.status}</span>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div style={styles.tabBar}>
          {DETAIL_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setDetailTab(t.key)}
              style={detailTab === t.key ? styles.tabActive : styles.tabIdle}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW */}
        {detailTab === "overview" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Site & Client Details</h3>
              <p style={styles.metaRow}><strong>Client:</strong> {selectedSite.client?.fullName} ({selectedSite.client?.phone})</p>
              <p style={styles.metaRow}><strong>Project Type:</strong> {selectedSite.projectType}</p>
              <p style={styles.metaRow}><strong>Budget:</strong> {selectedSite.budget ? `₹${Number(selectedSite.budget).toLocaleString("en-IN")}` : "TBD"}</p>
              <p style={styles.metaRow}><strong>Site Manager:</strong> {selectedSite.manager?.fullName || "Unassigned"}</p>
              <p style={styles.metaRow}><strong>Site Supervisor:</strong> {selectedSite.supervisor?.fullName || "Unassigned"}</p>
              <p style={styles.metaRow}><strong>Start Date:</strong> {selectedSite.startDate ? new Date(selectedSite.startDate).toLocaleDateString() : "—"}</p>
              <p style={styles.metaRow}><strong>Expected Completion:</strong> {selectedSite.expectedCompletionDate ? new Date(selectedSite.expectedCompletionDate).toLocaleDateString() : "—"}</p>
            </div>

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Linked Tasks ({(selectedSite.tasks || []).length})</h3>
              {(selectedSite.tasks || []).length === 0 ? (
                <p style={{ color: colors.textMuted, fontSize: 13 }}>No tasks linked to this site yet.</p>
              ) : (
                (selectedSite.tasks || []).map((t) => (
                  <div key={t.id} style={styles.listRow}>
                    <span>{t.title}</span>
                    <span style={styles.badgeSoft}>{t.status}</span>
                  </div>
                ))
              )}
              <h3 style={{ ...styles.cardTitle, marginTop: 18 }}>Linked Expenses ({(selectedSite.expenses || []).length})</h3>
              {(selectedSite.expenses || []).length === 0 ? (
                <p style={{ color: colors.textMuted, fontSize: 13 }}>No expenses linked to this site yet.</p>
              ) : (
                (selectedSite.expenses || []).map((ex) => (
                  <div key={ex.id} style={styles.listRow}>
                    <span>{ex.description || "Site Expense"}</span>
                    <strong>₹{Number(ex.amount).toLocaleString("en-IN")}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: WORK PROGRESS (9 CATEGORIES) */}
        {detailTab === "progress" && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Work Category Progress (Auto-calculates Overall Site Progress)</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
              {(selectedSite.progressItems || []).map((item) => (
                <div key={item.id} style={styles.subCard}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <strong style={{ color: colors.textPrimary }}>{item.category}</strong>
                    <span style={styles.badgeSoft}>{item.progressPercent}% • {item.status}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={item.progressPercent}
                    onChange={(e) => handleUpdateCategoryProgress(item.id, Number(e.target.value))}
                    style={{ width: "100%", accentColor: "#C49A32" }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: DAILY UPDATES */}
        {detailTab === "updates" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 16 }}>
            <form onSubmit={handleSubmitDailyUpdate} style={styles.card}>
              <h3 style={styles.cardTitle}>Submit Daily Site Update</h3>
              <input type="date" value={dailyForm.updateDate} onChange={(e) => setDailyForm({ ...dailyForm, updateDate: e.target.value })} style={styles.input} required />
              <textarea placeholder="Completed work today..." value={dailyForm.completedWork} onChange={(e) => setDailyForm({ ...dailyForm, completedWork: e.target.value })} style={styles.input} required />
              <textarea placeholder="Pending work..." value={dailyForm.pendingWork} onChange={(e) => setDailyForm({ ...dailyForm, pendingWork: e.target.value })} style={styles.input} />
              <input type="number" min="0" max="100" placeholder="Progress %" value={dailyForm.progressPercent} onChange={(e) => setDailyForm({ ...dailyForm, progressPercent: e.target.value })} style={styles.input} />
              <input type="text" placeholder="Issues & challenges" value={dailyForm.issues} onChange={(e) => setDailyForm({ ...dailyForm, issues: e.target.value })} style={styles.input} />
              <input type="file" multiple accept="image/*" onChange={(e) => setDailyFiles(Array.from(e.target.files || []))} style={styles.input} />
              <button type="submit" className="btn btn-primary">Save Daily Update</button>
            </form>

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Date-wise Update History</h3>
              {(selectedSite.dailyUpdates || []).map((u) => (
                <div key={u.id} style={styles.subCard}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: colors.textMuted }}>
                    <span>{new Date(u.updateDate).toLocaleDateString()} • {u.submittedBy}</span>
                    <strong>{u.progressPercent}%</strong>
                  </div>
                  <p style={{ margin: "6px 0", fontSize: 13 }}><strong>Completed:</strong> {u.completedWork}</p>
                  {u.issues && <p style={{ margin: 0, fontSize: 12, color: "#DC3545" }}><strong>Issues:</strong> {u.issues}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: VISITS & INSPECTIONS */}
        {detailTab === "inspections" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 16 }}>
            <form onSubmit={handleSubmitInspection} style={styles.card}>
              <h3 style={styles.cardTitle}>Log / Schedule Inspection</h3>
              <input type="date" value={inspectionForm.inspectionDate} onChange={(e) => setInspectionForm({ ...inspectionForm, inspectionDate: e.target.value })} style={styles.input} required />
              <input type="text" placeholder="Inspector Name" value={inspectionForm.inspectorName} onChange={(e) => setInspectionForm({ ...inspectionForm, inspectorName: e.target.value })} style={styles.input} required />
              <select value={inspectionForm.siteCondition} onChange={(e) => setInspectionForm({ ...inspectionForm, siteCondition: e.target.value })} style={styles.input}>
                <option value="Excellent">Condition: Excellent</option>
                <option value="Good">Condition: Good</option>
                <option value="Needs Attention">Condition: Needs Attention</option>
                <option value="Critical">Condition: Critical</option>
              </select>
              <textarea placeholder="Issues identified" value={inspectionForm.issuesIdentified} onChange={(e) => setInspectionForm({ ...inspectionForm, issuesIdentified: e.target.value })} style={styles.input} />
              <textarea placeholder="Corrective actions" value={inspectionForm.correctiveActions} onChange={(e) => setInspectionForm({ ...inspectionForm, correctiveActions: e.target.value })} style={styles.input} />
              <button type="submit" className="btn btn-primary">Save Inspection</button>
            </form>

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Inspection History</h3>
              {(selectedSite.inspections || []).map((ins) => (
                <div key={ins.id} style={styles.subCard}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <strong>{ins.inspectorName}</strong>
                    <span>{new Date(ins.inspectionDate).toLocaleDateString()} • {ins.siteCondition}</span>
                  </div>
                  {ins.issuesIdentified && <p style={{ margin: "6px 0 2px", fontSize: 12.5 }}><strong>Issues:</strong> {ins.issuesIdentified}</p>}
                  {ins.correctiveActions && <p style={{ margin: 0, fontSize: 12.5 }}><strong>Actions:</strong> {ins.correctiveActions}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: GALLERY */}
        {detailTab === "gallery" && (
          <div style={styles.card}>
            <form onSubmit={handleUploadGallery} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
              <input type="text" placeholder="Caption / Title" value={galleryForm.title} onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })} style={{ ...styles.input, width: 180, marginBottom: 0 }} />
              <select value={galleryForm.workCategory} onChange={(e) => setGalleryForm({ ...galleryForm, workCategory: e.target.value })} style={{ ...styles.input, width: 160, marginBottom: 0 }}>
                {["Civil Work", "Electrical", "Plumbing", "Flooring", "Painting", "False Ceiling", "Modular Kitchen", "Furniture Installation", "Final Finishing"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={galleryForm.comparisonTag} onChange={(e) => setGalleryForm({ ...galleryForm, comparisonTag: e.target.value })} style={{ ...styles.input, width: 130, marginBottom: 0 }}>
                <option value="GENERAL">General</option>
                <option value="BEFORE">Before</option>
                <option value="AFTER">After</option>
              </select>
              <input type="file" multiple accept="image/*,video/*" onChange={(e) => setGalleryFiles(Array.from(e.target.files || []))} />
              <button type="submit" className="btn btn-primary"><Upload size={14} /> Upload Media</button>
            </form>

            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {["ALL", "BEFORE", "AFTER", "GENERAL"].map((tag) => (
                <button key={tag} onClick={() => setGalleryFilter(tag)} style={galleryFilter === tag ? styles.tabActive : styles.tabIdle}>
                  {tag}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
              {filteredGallery.map((g) => (
                <div key={g.id} style={styles.subCard}>
                  {g.mediaType === "VIDEO" ? (
                    <video src={resolveFileUrl(g.fileUrl)} controls style={{ width: "100%", height: 140, borderRadius: 8 }} />
                  ) : (
                    <img src={resolveFileUrl(g.fileUrl)} alt={g.title} style={{ width: "100%", height: 140, objectFit: "cover", borderRadius: 8 }} />
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                    <div style={{ fontSize: 12 }}>
                      <strong>{g.comparisonTag}</strong> • {g.workCategory}
                    </div>
                    <button onClick={() => handleDeleteGallery(g.id)} style={{ color: "#DC3545" }} title="Delete">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: DOCUMENTS */}
        {detailTab === "documents" && (
          <div style={styles.card}>
            <form onSubmit={handleUploadDocument} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
              <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} style={{ ...styles.input, width: 190, marginBottom: 0 }}>
                <option value="Floor Plan">Floor Plan</option>
                <option value="Architectural Drawing">Architectural Drawing</option>
                <option value="Site Layout">Site Layout</option>
                <option value="Approved Design">Approved Design</option>
                <option value="Completion Certificate">Completion Certificate</option>
                <option value="Other">Other</option>
              </select>
              <input type="text" placeholder="Document Title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} style={{ ...styles.input, width: 220, marginBottom: 0 }} />
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.docx" onChange={(e) => setDocFile(e.target.files?.[0] || null)} required />
              <button type="submit" className="btn btn-primary"><Upload size={14} /> Upload Document</button>
            </form>

            {(selectedSite.documents || []).map((d) => (
              <div key={d.id} style={styles.listRow}>
                <div>
                  <strong>{d.title}</strong> <span style={styles.badgeSoft}>{d.docType}</span>
                </div>
                <a href={resolveFileUrl(d.fileUrl)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                  View / Download
                </a>
              </div>
            ))}
          </div>
        )}

        {/* TAB 7: TIMELINE & MILESTONES */}
        {detailTab === "milestones" && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Project Milestones (11 Stages)</h3>
            {(selectedSite.milestones || []).map((m) => {
              const isDelayed = !m.isCompleted && m.plannedDate && new Date(m.plannedDate) < new Date();
              return (
                <div key={m.id} style={styles.listRow}>
                  <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                    <input type="checkbox" checked={m.isCompleted} onChange={() => handleToggleMilestone(m)} />
                    <span style={{ fontWeight: 600, textDecoration: m.isCompleted ? "line-through" : "none" }}>{m.title}</span>
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {isDelayed && <span style={{ color: "#DC3545", fontSize: 11.5, fontWeight: 700 }}>DELAYED</span>}
                    <span style={styles.badgeSoft}>{m.isCompleted ? "Completed" : "Pending"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminAppLayout>
    );
  }

  // ── SITE DASHBOARD + DIRECTORY LIST ─────────────────────────────────────────
  return (
    <AdminAppLayout
      title="Projects Management"
      subtitle="Track interior sites, work category progress, daily logs, inspections, gallery, and milestones."
    >
      {/* 7-Card Site Dashboard */}
      <div style={styles.kpiGrid}>
        {[
          { label: "Total Sites", val: dashboard.totalSites, Icon: Building2 },
          { label: "Active Sites", val: dashboard.activeSites, Icon: Clock },
          { label: "Completed Sites", val: dashboard.completedSites, Icon: CheckCircle2 },
          { label: "On Hold Sites", val: dashboard.onHoldSites, Icon: AlertTriangle },
          { label: "Delayed Sites", val: dashboard.delayedSites, Icon: AlertTriangle },
          { label: "Upcoming Completion", val: dashboard.upcomingCompletion, Icon: Calendar },
          { label: "Avg Site Progress", val: `${dashboard.avgProgress}%`, Icon: CheckCircle2 },
        ].map((k) => {
          const IconComp = k.Icon;
          return (
            <div key={k.label} style={styles.kpiCard}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={styles.kpiIcon}><IconComp size={17} color="#A77B16" /></div>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: colors.textSecondary }}>{k.label}</div>
                  <div style={{ fontSize: 21, fontWeight: 800, color: colors.textPrimary }}>{k.val}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {toastMessage && (
        <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 10, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46", fontSize: 13, fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{toastMessage}</span>
          <button type="button" onClick={() => setToastMessage("")} style={{ background: "none", border: "none", color: "#065F46", cursor: "pointer", fontWeight: 700 }}>✕</button>
        </div>
      )}

      {/* Controls Bar */}
      <div style={styles.controlsBar}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", flex: 1 }}>
          <div style={{ position: "relative", minWidth: 240 }}>
            <Search size={14} color="#716B60" style={{ position: "absolute", left: 10, top: 11 }} />
            <input
              type="text"
              placeholder="Search site name, code, city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ ...styles.input, paddingLeft: 32, marginBottom: 0 }}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ ...styles.input, width: 170, marginBottom: 0 }}>
            <option value="ALL">Status: All</option>
            <option value="ACTIVE">Active</option>
            <option value="PLANNING">Planning</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="DELAYED">Delayed</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={15} /> Register New Site
        </button>
      </div>

      {/* Sites Table */}
      <div style={styles.card}>
        {loading ? (
          <p style={{ color: colors.textMuted }}>Loading sites...</p>
        ) : sites.length === 0 ? (
          <p style={{ color: colors.textMuted, textAlign: "center", padding: 24 }}>No sites registered yet. Click "Register New Site" to create one.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Site Code</th>
                  <th>Site Name & Location</th>
                  <th>Client</th>
                  <th>Manager / Supervisor</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700, color: "#A77B16" }}>{s.siteCode}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{s.name}</div>
                      <div style={{ fontSize: 12, color: colors.textMuted }}><MapPin size={11} /> {s.city}, {s.state}</div>
                    </td>
                    <td>{s.client?.fullName || "—"}</td>
                    <td style={{ fontSize: 12.5 }}>
                      <div>Mgr: {s.manager?.fullName || "—"}</div>
                      <div style={{ color: colors.textMuted }}>Sup: {s.supervisor?.fullName || "—"}</div>
                    </td>
                    <td>
                      <div style={{ width: 110 }}>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{s.overallProgress}%</div>
                        <div style={{ height: 6, background: "#FBF4E3", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ width: `${s.overallProgress}%`, height: "100%", background: "#C49A32" }} />
                        </div>
                      </div>
                    </td>
                    <td><span style={styles.badgeSoft}>{s.status}</span></td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/admin/sites/${s.id}`)}>Manage</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleArchiveSite(s)} title="Archive"><Archive size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Site Registration Modal */}
      {showCreateModal && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleCreateSite} style={{ ...styles.modalCard, maxWidth: 740, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={styles.cardTitle}>Register New Site</h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateModal();
                }}
                style={{ background: "none", border: "none", fontSize: 18, color: colors.textMuted, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {createError && (
              <div style={{ padding: "10px 12px", borderRadius: 8, background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: 12.5 }}>
                <div>{createError}</div>
                {duplicateClientMatch && (
                  <div style={{ marginTop: 8, padding: "8px 10px", background: "#FFFDF7", border: "1px solid #E9E1D0", borderRadius: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ color: colors.textPrimary, fontSize: 12 }}>
                      <strong>{duplicateClientMatch.fullName || duplicateClientMatch.name}</strong> • {duplicateClientMatch.phone}
                      {duplicateClientMatch.email ? ` • ${duplicateClientMatch.email}` : ""}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: "5px 10px", fontSize: 12 }}
                      onClick={() => handleUseDuplicateClient(duplicateClientMatch)}
                    >
                      Use Existing Client Instead
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 1. Client Selection Mode */}
            <div style={{ background: "#FFFDF7", border: "1px solid #E9E1D0", borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#716B60", textTransform: "uppercase", marginBottom: 8 }}>
                1. Client Information
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    setClientMode("existing");
                    setCreateError("");
                    setDuplicateClientMatch(null);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 180,
                    padding: "8px 12px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    border: clientMode === "existing" ? "1.5px solid #A77B16" : "1px solid #E9E1D0",
                    background: clientMode === "existing" ? "#FBF4E3" : "#FFFFFF",
                    color: clientMode === "existing" ? "#8A6D1B" : "#716B60",
                  }}
                >
                  Existing CRM Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClientMode("manual");
                    setCreateError("");
                    setDuplicateClientMatch(null);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 180,
                    padding: "8px 12px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    border: clientMode === "manual" ? "1.5px solid #A77B16" : "1px solid #E9E1D0",
                    background: clientMode === "manual" ? "#FBF4E3" : "#FFFFFF",
                    color: clientMode === "manual" ? "#8A6D1B" : "#716B60",
                  }}
                >
                  Add New Client Manually
                </button>
              </div>

              {clientMode === "existing" ? (
                <div>
                  <div style={{ position: "relative", marginBottom: 8 }}>
                    <Search size={14} color="#716B60" style={{ position: "absolute", left: 10, top: 11 }} />
                    <input
                      type="text"
                      placeholder="Search CRM client by name, mobile, or email..."
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      style={{ ...styles.input, paddingLeft: 32, marginBottom: 0 }}
                    />
                  </div>
                  <select
                    value={siteForm.clientId}
                    onChange={(e) => {
                      const found = clients.find((c) => (c.id || c._id) === e.target.value);
                      handleSelectExistingClient(found || null);
                    }}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  >
                    <option value="">
                      {filteredClients.length === 0
                        ? "No matching CRM clients found"
                        : `Select Existing CRM Client * (${filteredClients.length} available)`}
                    </option>
                    {filteredClients.map((c) => (
                      <option key={c.id || c._id} value={c.id || c._id}>
                        {c.fullName || c.name} — {c.phone || "No phone"}
                        {c.email ? ` (${c.email})` : ""}
                      </option>
                    ))}
                  </select>
                  {selectedExistingClient && (
                    <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "#FBF4E3", border: "1px solid #E9E1D0", fontSize: 12, color: colors.textPrimary }}>
                      <strong>Selected Client:</strong> {selectedExistingClient.fullName || selectedExistingClient.name} •{" "}
                      {selectedExistingClient.phone || "—"}
                      {selectedExistingClient.email ? ` • ${selectedExistingClient.email}` : ""}
                      {selectedExistingClient.address ? ` • ${selectedExistingClient.address}` : ""}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
                  <input
                    type="text"
                    placeholder="Client Full Name *"
                    value={newClientForm.fullName}
                    onChange={(e) => setNewClientForm({ ...newClientForm, fullName: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Mobile Number *"
                    value={newClientForm.phone}
                    onChange={(e) => setNewClientForm({ ...newClientForm, phone: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Alternate Mobile Number"
                    value={newClientForm.alternatePhone}
                    onChange={(e) => setNewClientForm({ ...newClientForm, alternatePhone: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                  />
                  <input
                    type="email"
                    placeholder="Email Address"
                    value={newClientForm.email}
                    onChange={(e) => setNewClientForm({ ...newClientForm, email: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                  />
                  <input
                    type="text"
                    placeholder="Complete Address"
                    value={newClientForm.address}
                    onChange={(e) => setNewClientForm({ ...newClientForm, address: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0, gridColumn: "1 / -1" }}
                  />
                  <input
                    type="text"
                    placeholder="City *"
                    value={newClientForm.city}
                    onChange={(e) => setNewClientForm({ ...newClientForm, city: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="State *"
                    value={newClientForm.state}
                    onChange={(e) => setNewClientForm({ ...newClientForm, state: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="PIN Code *"
                    value={newClientForm.pinCode}
                    onChange={(e) => setNewClientForm({ ...newClientForm, pinCode: e.target.value })}
                    style={{ ...styles.input, marginBottom: 0 }}
                    required
                  />
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: 12, padding: "6px 10px" }}
                      onClick={() =>
                        setSiteForm((prev) => ({
                          ...prev,
                          address: newClientForm.address || prev.address,
                          city: newClientForm.city || prev.city,
                          state: newClientForm.state || prev.state,
                          pinCode: newClientForm.pinCode || prev.pinCode,
                        }))
                      }
                    >
                      Copy to Site Address
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Site Information */}
            <div style={{ fontSize: 12, fontWeight: 700, color: "#716B60", textTransform: "uppercase", marginTop: 4 }}>
              2. Site Details
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
              <input type="text" placeholder="Site Name *" value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} required />
              <input type="text" placeholder="Project Type" value={siteForm.projectType} onChange={(e) => setSiteForm({ ...siteForm, projectType: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} />
              <input type="text" placeholder="Site Address *" value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} required />
              <input type="text" placeholder="Site City *" value={siteForm.city} onChange={(e) => setSiteForm({ ...siteForm, city: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} required />
              <input type="text" placeholder="Site State *" value={siteForm.state} onChange={(e) => setSiteForm({ ...siteForm, state: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} required />
              <input type="text" placeholder="Site PIN Code *" value={siteForm.pinCode} onChange={(e) => setSiteForm({ ...siteForm, pinCode: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} required />
              <select value={siteForm.managerId} onChange={(e) => setSiteForm({ ...siteForm, managerId: e.target.value })} style={{ ...styles.input, marginBottom: 0 }}>
                <option value="">Select Site Manager</option>
                {employees.map((emp) => (
                  <option key={emp.id || emp._id} value={emp.id || emp._id}>{emp.fullName || emp.name}</option>
                ))}
              </select>
              <select value={siteForm.supervisorId} onChange={(e) => setSiteForm({ ...siteForm, supervisorId: e.target.value })} style={{ ...styles.input, marginBottom: 0 }}>
                <option value="">Select Site Supervisor</option>
                {employees.map((emp) => (
                  <option key={emp.id || emp._id} value={emp.id || emp._id}>{emp.fullName || emp.name}</option>
                ))}
              </select>
              <input type="date" value={siteForm.startDate} onChange={(e) => setSiteForm({ ...siteForm, startDate: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} />
              <input type="date" value={siteForm.expectedCompletionDate} onChange={(e) => setSiteForm({ ...siteForm, expectedCompletionDate: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} />
              <input type="number" placeholder="Project Budget (₹)" value={siteForm.budget} onChange={(e) => setSiteForm({ ...siteForm, budget: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} />
            </div>
            <textarea placeholder="Project description..." value={siteForm.description} onChange={(e) => setSiteForm({ ...siteForm, description: e.target.value })} style={styles.input} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateModal();
                }}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={createSubmitting}>
                {createSubmitting ? "Saving..." : "Create Site"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminAppLayout>
  );
}

const styles = {
  kpiGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))", gap: 12, marginBottom: 18 },
  kpiCard: { background: "#FFFFFF", border: "1px solid #E9E1D0", borderRadius: 12, padding: "14px 16px", boxShadow: shadows.card },
  kpiIcon: { width: 36, height: 36, borderRadius: 10, background: "#FBF4E3", display: "flex", alignItems: "center", justifyContent: "center" },
  controlsBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 },
  card: { background: "#FFFFFF", border: "1px solid #E9E1D0", borderRadius: 14, padding: 18, boxShadow: shadows.card },
  subCard: { background: "#FFFDF7", border: "1px solid #E9E1D0", borderRadius: 10, padding: 12, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#292929", margin: "0 0 12px 0" },
  metaRow: { fontSize: 13, margin: "6px 0", color: "#292929" },
  listRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: "1px solid #F2EAD9", fontSize: 13 },
  badgeSoft: { padding: "3px 9px", borderRadius: 999, background: "#FBF4E3", color: "#A77B16", fontSize: 11.5, fontWeight: 700 },
  progressPill: { padding: "5px 12px", borderRadius: 999, background: "linear-gradient(135deg, #C49A32 0%, #A77B16 100%)", color: "#FFFFFF", fontSize: 12, fontWeight: 700 },
  statusPill: { padding: "5px 12px", borderRadius: 999, background: "#FBF4E3", border: "1px solid #E8C96D", color: "#292929", fontSize: 12, fontWeight: 700 },
  tabBar: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 },
  tabActive: { padding: "7px 14px", borderRadius: 10, background: "linear-gradient(135deg, #C49A32 0%, #A77B16 100%)", color: "#FFFFFF", fontWeight: 700, fontSize: 12.5 },
  tabIdle: { padding: "7px 14px", borderRadius: 10, background: "#FFFFFF", border: "1px solid #E9E1D0", color: "#292929", fontWeight: 600, fontSize: 12.5 },
  input: { width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid #E9E1D0", fontSize: 13, marginBottom: 10, background: "#FFFFFF" },
  modalBackdrop: { position: "fixed", inset: 0, background: "rgba(41,41,41,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 },
  modalCard: { background: "#FFFFFF", borderRadius: 14, padding: 22, width: "100%", maxWidth: 660, maxHeight: "90vh", overflowY: "auto", border: "1px solid #E9E1D0" },
};
