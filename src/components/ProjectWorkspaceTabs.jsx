import { useState } from "react";
import DriveImage from "./DriveImage";
import { openDriveFileAuthenticated } from "../services/pdfHtmlRenderer";
import api from "../services/api";

const TEAM_ROLES = [
  "Project Manager",
  "Designer",
  "Site Engineer",
  "Supervisor",
  "Carpenter/Execution",
  "Team Member",
];

const PROJECT_TYPES = [
  "Interior",
  "Architecture",
  "Renovation",
  "Commercial",
  "Residential",
  "Modular Kitchen",
  "Modular Wardrobe",
  "Wardrobe/Kitchen",
  "Modular Work",
  "Turnkey Interior",
  "Other",
];

const formatCurrency = (amt) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amt || 0);

export function ProjectCoverThumbnail({ image, name, height = 140, style = {} }) {
  if (!image) {
    return (
      <div
        style={{
          width: "100%",
          height,
          borderRadius: 10,
          background: "linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "#64748B",
          border: "1px dashed #CBD5E1",
          ...style,
        }}
      >
        <span style={{ fontSize: 28 }}>🏢</span>
        <span style={{ fontSize: 11, fontWeight: 600, marginTop: 4 }}>No Cover Image</span>
      </div>
    );
  }
  return (
    <DriveImage
      src={image}
      alt={name || "Project Cover"}
      style={{ width: "100%", height, objectFit: "cover", borderRadius: 10, ...style }}
      fallback={
        <div
          style={{
            width: "100%",
            height,
            borderRadius: 10,
            background: "#F1F5F9",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#64748B",
            fontSize: 12,
          }}
        >
          Loading image...
        </div>
      }
    />
  );
}

export function ProjectOverviewTab({ project, onEditProject }) {
  const approvedBudget = project.budget?.approvedBudget ?? project.value ?? 0;
  const paymentsReceived = project.paymentSummary?.paymentsReceived ?? 0;
  const pendingBalance =
    project.paymentSummary?.pendingPayments !== undefined
      ? project.paymentSummary.pendingPayments
      : Math.max(0, approvedBudget - paymentsReceived);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>
      <div className="card" style={{ padding: 18 }}>
        <ProjectCoverThumbnail image={project.image} name={project.name} height={200} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#A77B16" }}>{project.projectId}</span>
            <h3 style={{ margin: "2px 0 0", fontSize: 18, fontWeight: 800, color: "#0F172A" }}>{project.name}</h3>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onEditProject}>
            ✏️ Edit Project
          </button>
        </div>
        <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Client</span><strong>{project.client}</strong></div>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Type</span><strong>{project.projectType}</strong></div>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Priority</span><strong>{project.priority}</strong></div>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Status</span><strong>{project.status}</strong></div>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Start Date</span><strong>{project.startDate || "—"}</strong></div>
          <div><span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Deadline</span><strong>{project.expectedCompletionDate || project.deadline || "—"}</strong></div>
        </div>
        <div style={{ marginTop: 12, fontSize: 13 }}>
          <span style={{ color: "#64748B", fontSize: 11, display: "block" }}>Site Address</span>
          <strong>{project.projectAddress || "Not Specified"}</strong>
        </div>
      </div>

      <div className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
        <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0F172A" }}>
          📊 Progress & Financial Summary
        </h4>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
            <span>Dynamic Task Progress</span>
            <strong style={{ color: "#A77B16" }}>{project.progress || 0}%</strong>
          </div>
          <div style={{ width: "100%", height: 10, background: "#E2E8F0", borderRadius: 6, overflow: "hidden" }}>
            <div style={{ width: `${project.progress || 0}%`, height: "100%", background: "#A77B16" }} />
          </div>
          <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 6 }}>
            Tasks: {project.tasksCount?.completed || 0} completed / {project.tasksCount?.total || project.tasks || 0} total
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <div style={{ padding: 12, borderRadius: 8, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
            <div style={{ fontSize: 11, color: "#64748B" }}>Approved Budget</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#0F172A", marginTop: 4 }}>{formatCurrency(approvedBudget)}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: "#F0FDF4", border: "1px solid #BBF7D0" }}>
            <div style={{ fontSize: 11, color: "#15803D" }}>Payments Received</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#15803D", marginTop: 4 }}>{formatCurrency(paymentsReceived)}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: "#FFF1F2", border: "1px solid #FECDD3" }}>
            <div style={{ fontSize: 11, color: "#A77B16" }}>Pending Balance</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#A77B16", marginTop: 4 }}>{formatCurrency(pendingBalance)}</div>
          </div>
        </div>

        {project.description && (
          <div style={{ padding: 12, borderRadius: 8, background: "#F8FAFC", fontSize: 13, color: "#334155" }}>
            <strong>Scope Notes:</strong> {project.description}
          </div>
        )}
      </div>
    </div>
  );
}

export function ProjectTeamTab({ project, employees, onRefresh, onError, onSuccess }) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState("Site Engineer");
  const [submitting, setSubmitting] = useState(false);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setSubmitting(true);
    try {
      await api.post(`/projects/${project._id}/team`, { userId: selectedUserId, role: selectedRole });
      setSelectedUserId("");
      onSuccess("Team member assigned/updated!");
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to assign team member.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await api.post(`/projects/${project._id}/team`, { userId, role: newRole });
      onSuccess("Team role updated.");
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to update role.");
    }
  };

  const handleRemove = async (userId) => {
    if (!window.confirm("Remove this member from the project?")) return;
    try {
      await api.delete(`/projects/${project._id}/team/${userId}`);
      onSuccess("Team member removed.");
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to remove team member.");
    }
  };

  const assignedIds = new Set((project.assignedTeam || []).map((m) => String(m.userId)));

  return (
    <div>
      <form onSubmit={handleAssign} className="card" style={{ padding: 16, marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
            Select Employee
          </label>
          <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}>
            <option value="">Choose active employee...</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id} disabled={assignedIds.has(String(emp._id))}>
                {emp.name} ({emp.employeeId || emp.role}) {assignedIds.has(String(emp._id)) ? "• Already Assigned" : ""}
              </option>
            ))}
          </select>
        </div>
        <div style={{ minWidth: 180 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>Role</label>
          <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}>
            {TEAM_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <button type="submit" disabled={submitting || !selectedUserId} className="btn btn-primary">
          {submitting ? "Assigning..." : "➕ Assign Member"}
        </button>
      </form>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
        {(project.assignedTeam || []).map((m) => (
          <div key={m.userId} className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{m.name}</div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{m.email || m.phone || ""}</div>
              </div>
              <button type="button" onClick={() => handleRemove(m.userId)} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer", fontSize: 14 }}>
                🗑️
              </button>
            </div>
            <select
              value={m.role}
              onChange={(e) => handleRoleChange(m.userId, e.target.value)}
              style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: 12, fontWeight: 600 }}
            >
              {TEAM_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProjectPhotosFilesTabs({ mode, project, photos, onRefresh, onError, onSuccess }) {
  const [uploading, setUploading] = useState(false);
  const [photoDesc, setPhotoDesc] = useState("");
  const [fileCategory, setFileCategory] = useState("Design");

  const handleUploadPhotos = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        const form = new FormData();
        form.append("photo", f);
        form.append("description", photoDesc || f.name);
        form.append("category", "Progress");
        await api.post(`/projects/${project._id}/photos`, form, { timeout: 600000, headers: { "Content-Type": undefined } });
      }
      setPhotoDesc("");
      onSuccess(`${files.length} photo(s) uploaded to Google Drive (CRM Files)!`);
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to upload photo.");
    } finally {
      setUploading(false);
    }
  };

  const handleUploadFiles = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      form.append("category", fileCategory);
      await api.post(`/projects/${project._id}/files`, form, { timeout: 600000, headers: { "Content-Type": undefined } });
      onSuccess(`${files.length} document(s) uploaded to Google Drive (CRM Files)!`);
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to upload project document.");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (fileId) => {
    if (!window.confirm("Delete this project document?")) return;
    try {
      await api.delete(`/projects/${project._id}/files/${fileId}`);
      onSuccess("Document deleted.");
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to delete document.");
    }
  };

  if (mode === "photos") {
    return (
      <div>
        <div className="card" style={{ padding: 14, marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="text"
            placeholder="Photo caption / description..."
            value={photoDesc}
            onChange={(e) => setPhotoDesc(e.target.value)}
            style={{ flex: 1, minWidth: 200, padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}
          />
          <label className="btn btn-primary" style={{ cursor: "pointer" }}>
            {uploading ? "Uploading..." : "📸 Upload Photos (Drive)"}
            <input type="file" multiple accept="image/*" style={{ display: "none" }} disabled={uploading} onChange={(e) => { handleUploadPhotos(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
        {photos.length === 0 ? (
          <div className="card" style={{ padding: 36, textAlign: "center", color: "#64748B" }}>No site photos uploaded yet.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 14 }}>
            {photos.map((p) => (
              <div key={p._id} className="card" style={{ overflow: "hidden" }}>
                <DriveImage src={p.photoUrl} alt={p.description} style={{ width: "100%", height: 160, objectFit: "cover" }} />
                <div style={{ padding: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{p.description || "Site Progress Photo"}</div>
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 4 }}>
                    By {p.uploadedByName || "Staff"} • {new Date(p.capturedAt || p.createdAt).toLocaleDateString("en-IN")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="card" style={{ padding: 14, marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <select value={fileCategory} onChange={(e) => setFileCategory(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}>
          {["Design", "Drawing", "Quotation", "Measurement", "Material", "Invoice", "Client Document", "Other"].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <label className="btn btn-primary" style={{ cursor: "pointer" }}>
          {uploading ? "Uploading..." : "📁 Upload Files (PDF/DOC/XLS/Images)"}
          <input type="file" multiple style={{ display: "none" }} disabled={uploading} onChange={(e) => { handleUploadFiles(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {(project.attachments || []).length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: "center", color: "#64748B" }}>No project documents uploaded yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {project.attachments.map((att) => (
            <div key={att._id || att.url} className="card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>📄 {att.name}</div>
                <div style={{ fontSize: 11.5, color: "#64748B" }}>
                  {att.category} {att.size ? `• ${(att.size / 1024).toFixed(1)} KB` : ""} • By {att.uploadedByName || "Staff"} • {att.uploadedAt ? new Date(att.uploadedAt).toLocaleDateString("en-IN") : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDriveFileAuthenticated({ url: att.url, driveFileId: att.driveFileId, fileName: att.name })}>
                  Download / View ↗
                </button>
                {att._id && (
                  <button type="button" className="btn btn-secondary btn-sm" style={{ color: "#DC2626" }} onClick={() => handleDeleteFile(att._id)}>
                    🗑️
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProjectIssuesTimelineAttendanceTabs({ mode, project, issues, timeline, attendance, employees, onRefresh, onError, onSuccess }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("High");
  const [assignedTo, setAssignedTo] = useState("");
  const [deadline, setDeadline] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      await api.post("/issues", {
        projectId: project._id,
        title: title.trim(),
        description: description.trim(),
        priority,
        assignedTo: assignedTo || undefined,
        deadline: deadline || undefined,
      });
      setTitle("");
      setDescription("");
      setAssignedTo("");
      setDeadline("");
      onSuccess("Issue reported & assigned!");
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to create issue.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateIssueStatus = async (issueId, status) => {
    try {
      await api.patch(`/issues/${issueId}`, { status });
      onSuccess(`Issue marked ${status}.`);
      onRefresh();
    } catch (err) {
      onError(err?.response?.data?.message || "Failed to update issue.");
    }
  };

  if (mode === "issues") {
    return (
      <div>
        <form onSubmit={handleCreateIssue} className="card" style={{ padding: 16, marginBottom: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          <input type="text" required placeholder="Issue title *" value={title} onChange={(e) => setTitle(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }} />
          <input type="text" required placeholder="Description *" value={description} onChange={(e) => setDescription(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }} />
          <select value={priority} onChange={(e) => setPriority(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}>
            {["Low", "Medium", "High", "Urgent"].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }}>
            <option value="">Assign employee (optional)</option>
            {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.name}</option>)}
          </select>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1" }} />
          <button type="submit" disabled={submitting} className="btn btn-primary">{submitting ? "Creating..." : "➕ Report Issue"}</button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {issues.length === 0 ? (
            <div className="card" style={{ padding: 36, textAlign: "center", color: "#64748B" }}>No issues logged for this project.</div>
          ) : issues.map((iss) => (
            <div key={iss._id} className="card" style={{ padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>⚠️ {iss.issueId} — {iss.title}</div>
                <div style={{ fontSize: 12.5, color: "#475569", marginTop: 2 }}>{iss.description}</div>
                <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 4 }}>
                  Priority: <strong>{iss.priority}</strong> • Assigned: <strong>{iss.assignedToName || "Unassigned"}</strong> {iss.deadline ? `• Deadline: ${iss.deadline}` : ""}
                </div>
              </div>
              <select
                value={iss.status}
                onChange={(e) => handleUpdateIssueStatus(iss._id, e.target.value)}
                style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #CBD5E1", fontWeight: 700, fontSize: 12 }}
              >
                {["Open", "Assigned", "In Progress", "Resolved", "Closed"].map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "timeline") {
    return (
      <div className="card" style={{ padding: 16 }}>
        {timeline.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "#64748B" }}>No activity recorded yet.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {timeline.map((item) => (
              <div key={item._id} style={{ paddingBottom: 10, borderBottom: "1px solid #F1F5F9" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <strong style={{ color: "#A77B16" }}>{item.action}</strong>
                  <span style={{ color: "#64748B" }}>{new Date(item.createdAt).toLocaleString("en-IN")}</span>
                </div>
                <div style={{ fontSize: 13, color: "#0F172A", marginTop: 2 }}>{item.description}</div>
                <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>By {item.userName || "System"}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="card" style={{ overflowX: "auto" }}>
      {attendance.length === 0 ? (
        <div style={{ padding: 36, textAlign: "center", color: "#64748B" }}>No Site Check-Ins recorded for this project yet.</div>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" }}>
              <th style={{ padding: 12 }}>Employee</th>
              <th style={{ padding: 12 }}>Date</th>
              <th style={{ padding: 12 }}>Check-In / Out</th>
              <th style={{ padding: 12 }}>GPS Location</th>
              <th style={{ padding: 12 }}>Selfie</th>
              <th style={{ padding: 12 }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {attendance.map((rec) => (
              <tr key={rec._id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                <td style={{ padding: 12 }}>
                  <div style={{ fontWeight: 700 }}>{rec.userId?.name || "Employee"}</div>
                  <div style={{ fontSize: 11, color: "#64748B" }}>{rec.userId?.employeeId || ""}</div>
                </td>
                <td style={{ padding: 12 }}>{rec.date}</td>
                <td style={{ padding: 12 }}>
                  <div>In: {rec.checkInTime ? new Date(rec.checkInTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</div>
                  <div>Out: {rec.checkOutTime ? new Date(rec.checkOutTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "On Site"}</div>
                </td>
                <td style={{ padding: 12, fontSize: 12 }}>
                  {rec.checkInLocation?.address || (rec.checkInLocation?.latitude ? `${rec.checkInLocation.latitude}, ${rec.checkInLocation.longitude}` : "—")}
                </td>
                <td style={{ padding: 12 }}>
                  {rec.checkInSelfie ? (
                    <DriveImage src={rec.checkInSelfie} alt="Site Selfie" style={{ width: 40, height: 40, borderRadius: 6, objectFit: "cover" }} />
                  ) : "—"}
                </td>
                <td style={{ padding: 12 }}>
                  <span style={{ padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, background: "#DCFCE7", color: "#15803D" }}>
                    {rec.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export { PROJECT_TYPES, TEAM_ROLES };
