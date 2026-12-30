import { useState, useEffect, useCallback, useRef } from "react";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Upload,
  Eye,
  Download,
  Camera,
  Image as ImageIcon,
  MapPin,
  Presentation,
  Save,
  Calendar,
  Folder,
  Plus,
  Edit3,
  ChevronDown,
  ChevronUp,
  Factory,
  HardHat,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import api from "../../services/api";
import { ERP_THEME } from "../../constants/theme";
import { COMPANY_LOGO_DATA_URL } from "../../constants/companyLogo";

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
  if (!res.ok) throw new Error("File not found on server storage — please re-upload it.");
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

async function downloadFile(url, filename = "attachment", onError) {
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

function formatDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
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

function calcDaysRemaining(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function StatusBadge({ status }) {
  const s = String(status || "PENDING").toUpperCase();
  const palette =
    s === "APPROVED"
      ? { bg: "#DCFCE7", color: "#15803D", dot: "#15803D", label: "Approved" }
      : s === "REJECTED"
      ? { bg: "#FEE2E2", color: "#B91C1C", dot: "#B91C1C", label: "Rejected" }
      : { bg: "#FBF4E3", color: "#8A6D1B", dot: "#C49A32", label: "Pending" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 11.5,
        fontWeight: 700,
        background: palette.bg,
        color: palette.color,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: palette.dot }} />
      {palette.label}
    </span>
  );
}

export default function AdminProjectsManagementPage() {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [workflow, setWorkflow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // Expandable task remarks & site photo tools
  const [expandedTasks, setExpandedTasks] = useState({});
  const [showPhotoTools, setShowPhotoTools] = useState(false);

  // Add / Edit Project Modal
  const [projectModal, setProjectModal] = useState({ open: false, mode: "create" });
  const [projectForm, setProjectForm] = useState({ name: "", customerId: "", location: "", description: "", budget: "" });

  // Local edits for task remarks & dates
  const [remarksMap, setRemarksMap] = useState({});
  const [dateMap, setDateMap] = useState({});

  // Site Progress Photos + Camera + GPS
  const [photoRemarks, setPhotoRemarks] = useState("");
  const [gpsStatus, setGpsStatus] = useState("");
  const [gpsCoords, setGpsCoords] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [showPresentationModal, setShowPresentationModal] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type: "success" }), 4500);
  };

  const fetchProjectsAndClients = useCallback(async () => {
    try {
      const [projRes, clientRes] = await Promise.allSettled([
        api.get("/projects?limit=100"),
        api.get("/clients"),
      ]);
      const list =
        projRes.status === "fulfilled"
          ? projRes.value.data?.data || projRes.value.data?.projects || []
          : [];
      setProjects(list);
      if (clientRes.status === "fulfilled") {
        setClients(clientRes.value.data?.data || clientRes.value.data?.clients || []);
      }
      if (list.length > 0) {
        const params = new URLSearchParams(window.location.search);
        const queryProjectId = params.get("projectId");
        const matched = queryProjectId ? list.find((p) => p.id === queryProjectId) : null;
        setSelectedProjectId((prev) => matched?.id || prev || list[0].id);
      } else {
        setLoading(false);
      }
    } catch {
      setLoading(false);
    }
  }, []);

  const fetchWorkflow = useCallback(async (projectId) => {
    if (!projectId) return;
    setLoading(true);
    try {
      const res = await api.get(`/projects/${projectId}/workflow`);
      const data = res.data?.data;
      setWorkflow(data);
      const nextRemarks = {};
      const nextDates = {};
      [...(data?.productionTasks || []), ...(data?.siteTasks || [])].forEach((t) => {
        nextRemarks[t.id] = t.remarks || "";
        nextDates[t.id] = t.expectedDate ? new Date(t.expectedDate).toISOString().split("T")[0] : "";
      });
      setRemarksMap(nextRemarks);
      setDateMap(nextDates);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load project workflow.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjectsAndClients();
  }, [fetchProjectsAndClients]);

  useEffect(() => {
    if (selectedProjectId) fetchWorkflow(selectedProjectId);
  }, [selectedProjectId, fetchWorkflow]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const handleSaveProject = async (e) => {
    e.preventDefault();
    try {
      if (projectModal.mode === "edit" && selectedProjectId) {
        await api.put(`/projects/${selectedProjectId}`, projectForm);
        showToast("Project updated.");
        setProjectModal({ open: false, mode: "create" });
        await fetchProjectsAndClients();
        await fetchWorkflow(selectedProjectId);
      } else {
        const res = await api.post("/projects", projectForm);
        const createdId = res.data?.data?.id;
        showToast("Project created.");
        setProjectModal({ open: false, mode: "create" });
        await fetchProjectsAndClients();
        if (createdId) setSelectedProjectId(createdId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save project.", "error");
    }
  };

  const handleTaskUpdate = async (taskId, patch) => {
    if (!selectedProjectId) return;
    try {
      await api.patch(`/projects/${selectedProjectId}/workflow/tasks/${taskId}`, patch);
      showToast(patch.status ? `Task marked ${patch.status.toLowerCase()}.` : "Task details saved.");
      fetchWorkflow(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update task.", "error");
    }
  };

  const handleAttachmentUpload = async (taskId, file) => {
    if (!selectedProjectId || !file) return;
    try {
      const form = new FormData();
      form.append("file", file);
      await api.post(`/projects/${selectedProjectId}/workflow/tasks/${taskId}/attachment`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showToast("Attachment uploaded.");
      fetchWorkflow(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || "Attachment upload failed.", "error");
    }
  };

  const requestGpsLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGpsStatus("GPS not supported by browser.");
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setGpsCoords(coords);
          setGpsStatus(`GPS captured (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`);
          resolve(coords);
        },
        () => {
          setGpsStatus("GPS permission denied or unavailable — saved without coordinates.");
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

  const uploadPhotosToProject = async (fileList) => {
    if (!selectedProjectId || !fileList || fileList.length === 0) return;
    setUploadingPhotos(true);
    try {
      const coords = gpsCoords || (await requestGpsLocation());
      const form = new FormData();
      Array.from(fileList).forEach((f) => form.append("photos", f));
      form.append("capturedAt", new Date().toISOString());
      form.append("remarks", photoRemarks);
      form.append("locationLabel", workflow?.project?.location || "");
      if (coords) {
        form.append("latitude", String(coords.latitude));
        form.append("longitude", String(coords.longitude));
      }
      await api.post(`/projects/${selectedProjectId}/workflow/photos`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPhotoRemarks("");
      showToast(`${fileList.length} photo(s) added to Site Progress & Daily Presentation.`);
      fetchWorkflow(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || "Photo upload failed.", "error");
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleOpenCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera API not available in this browser.");
      return;
    }
    try {
      await requestGpsLocation();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 100);
    } catch {
      setCameraError("Camera permission denied or camera unavailable.");
    }
  };

  const handleCloseCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const file = new File([blob], `site-capture-${Date.now()}.jpg`, { type: "image/jpeg" });
        await uploadPhotosToProject([file]);
        handleCloseCamera();
      },
      "image/jpeg",
      0.9
    );
  };

  const buildConsolidatedPresentationHtml = () => {
    const p = workflow?.project || {};
    const photos = workflow?.photos || [];
    const groupedByDate = photos.reduce((acc, ph) => {
      const day = formatDate(ph.capturedAt);
      if (!acc[day]) acc[day] = [];
      acc[day].push(ph);
      return acc;
    }, {});

    const sectionsHtml = Object.entries(groupedByDate)
      .map(
        ([day, items]) => `
        <div style="margin-bottom: 22px; page-break-inside: avoid;">
          <h3 style="color: #8A6D1B; border-bottom: 1.5px solid #C8B07B; padding-bottom: 4px; margin-bottom: 12px;">${day}</h3>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
            ${items
              .map(
                (ph) => `
              <div style="border: 1px solid #E9E1D0; border-radius: 10px; padding: 10px; background: #FFFDF7;">
                <img src="${resolveFileUrl(ph.photoUrl)}" alt="${ph.photoName || "Site Photo"}" style="width: 100%; height: 200px; object-fit: cover; border-radius: 6px; margin-bottom: 8px;" />
                <div style="font-size: 11.5px; color: #292929;"><strong>Time:</strong> ${formatDateTime(ph.capturedAt)}</div>
                <div style="font-size: 11.5px; color: #292929;"><strong>Project:</strong> ${p.name || ""} (${p.id || ""})</div>
                <div style="font-size: 11.5px; color: #292929;"><strong>Location:</strong> ${ph.locationLabel || p.location || "—"}</div>
                ${
                  ph.latitude !== null && ph.longitude !== null
                    ? `<div style="font-size: 11px; color: #716B60;"><strong>GPS:</strong> ${ph.latitude}, ${ph.longitude}</div>`
                    : ""
                }
                ${ph.remarks ? `<div style="font-size: 11.5px; color: #475569; margin-top: 4px;"><strong>Remarks:</strong> ${ph.remarks}</div>` : ""}
              </div>`
              )
              .join("")}
          </div>
        </div>`
      )
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Daily Work Progress Presentation - ${p.name || "Project"}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1A1A1A; margin: 24px; background: #FFFFFF; }
    .header { text-align: center; border-bottom: 2px solid #C49A32; padding-bottom: 14px; margin-bottom: 18px; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12.5px; }
    .meta-table td { border: 1px solid #C8B07B; padding: 7px 10px; }
    .meta-label { background: #FBF4E3; font-weight: 700; width: 22%; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${COMPANY_LOGO_DATA_URL}" alt="ARU HOME SOLUTIONS" style="height: 70px; object-fit: contain;" />
    <h2 style="margin: 6px 0 2px 0;">ARU HOME SOLUTIONS</h2>
    <div style="font-weight: 700; color: #8A6D1B;">DAILY WORK PROGRESS PRESENTATION</div>
  </div>
  <table class="meta-table">
    <tr>
      <td class="meta-label">Project Name</td><td>${p.name || "—"}</td>
      <td class="meta-label">Project ID</td><td>${p.id || "—"}</td>
    </tr>
    <tr>
      <td class="meta-label">Customer Name</td><td>${p.customer?.fullName || "—"}</td>
      <td class="meta-label">Location</td><td>${p.location || "—"}</td>
    </tr>
  </table>
  ${sectionsHtml || "<p>No site progress photos uploaded yet.</p>"}
</body>
</html>`;
  };

  const handleDownloadPresentation = () => {
    const html = buildConsolidatedPresentationHtml();
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Daily_Work_Progress_${(workflow?.project?.name || "Project").replace(/[^a-zA-Z0-9]/g, "_")}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const formatDuration = (start, end) => {
    if (!start || !end) return "—";
    const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs < 24) return `${hrs}h ${remM}m`;
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  };

  const renderTaskCard = (task) => {
    const isOrderReceived = task.section === "PRODUCTION" && task.taskName === "Order Received";
    const isApprovalDrawing = task.section === "SITE" && task.taskName === "Approval Drawing Received";
    const isOnSiteProgress = task.section === "SITE" && task.taskName === "On-Site Work Progress";
    const attUrl = resolveFileUrl(task.attachmentUrl);
    const daysLeft = isOrderReceived ? calcDaysRemaining(dateMap[task.id] || task.expectedDate) : null;
    const isOverdue = daysLeft !== null && daysLeft < 0;
    const isExpanded = Boolean(expandedTasks[task.id]);

    const sectionList =
      task.section === "PRODUCTION"
        ? workflow?.productionTasks || []
        : workflow?.siteTasks || [];
    const prevTask = sectionList.find((t) => t.sortOrder === task.sortOrder - 1);
    const stepStart = prevTask?.actionAt || task.createdAt || workflow?.project?.createdAt || null;
    const stepEnd = task.status === "APPROVED" && task.actionAt ? task.actionAt : new Date();
    const durationLabel = stepStart ? formatDuration(stepStart, stepEnd) : "—";
    const timestampLabel = task.actionAt
      ? formatDateTime(task.actionAt)
      : stepStart
      ? `Pending since ${formatDateTime(stepStart)}`
      : "—";

    return (
      <div key={task.id} style={styles.taskCard}>
        {/* Title Row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={styles.numBadge}>{task.sortOrder}</span>
            <span style={{ fontWeight: 700, fontSize: 13.5, color: colors.textPrimary }}>{task.taskName}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StatusBadge status={task.status} />
            <button
              type="button"
              onClick={() => setExpandedTasks((p) => ({ ...p, [task.id]: !p[task.id] }))}
              style={{ border: "none", background: "none", cursor: "pointer", color: colors.textMuted, padding: 2 }}
              title="Remarks & Details"
            >
              {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <label className="btn btn-secondary" style={{ ...styles.pillBtn, background: "#FFFDF7", borderColor: "#E9E1D0", color: "#8A6D1B", cursor: "pointer" }}>
              <Upload size={12} /> Upload
              <input
                type="file"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAttachmentUpload(task.id, f);
                }}
              />
            </label>
            {attUrl ? (
              <>
                <button type="button" onClick={() => viewFile(attUrl, (msg) => showToast(msg, "error"))} className="btn btn-secondary" style={styles.pillBtn}>
                  <Eye size={12} /> View
                </button>
                <button type="button" onClick={() => downloadFile(attUrl, task.attachmentName || "attachment", (msg) => showToast(msg, "error"))} className="btn btn-secondary" style={styles.pillBtn}>
                  <Download size={12} /> Download
                </button>
              </>
            ) : (
              <span className="btn btn-secondary" style={{ ...styles.pillBtn, opacity: 0.45, pointerEvents: "none" }}>
                <Eye size={12} /> View
              </span>
            )}
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ ...styles.pillBtn, borderColor: "#BBF7D0", background: "#F0FDF4", color: "#15803D" }}
              onClick={() => handleTaskUpdate(task.id, { status: "APPROVED", remarks: remarksMap[task.id] ?? "" })}
            >
              ✓ Approve
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ ...styles.pillBtn, borderColor: "#FECACA", background: "#FEF2F2", color: "#B91C1C" }}
              onClick={() => handleTaskUpdate(task.id, { status: "REJECTED", remarks: remarksMap[task.id] ?? "" })}
            >
              ✕ Reject
            </button>
            {task.status !== "PENDING" && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ ...styles.pillBtn }}
                onClick={() => handleTaskUpdate(task.id, { status: "PENDING", remarks: remarksMap[task.id] ?? "" })}
                title="Reset task back to Pending"
              >
                ↺ Back
              </button>
            )}
          </div>
        </div>

        {/* Special Date Strip */}
        {(isOrderReceived || isApprovalDrawing) && (
          <div
            style={{
              marginTop: 10,
              padding: "8px 10px",
              borderRadius: 8,
              background: isOverdue ? "#FEF2F2" : "#FFFDF7",
              border: `1px solid ${isOverdue ? "#FCA5A5" : "#E9E1D0"}`,
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <Calendar size={14} color={isOverdue ? "#B91C1C" : "#8A6D1B"} />
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {isOrderReceived ? "Expected Delivery Date" : "Expected Handover Date"}
            </span>
            <input
              type="date"
              value={dateMap[task.id] || ""}
              onChange={(e) => {
                const val = e.target.value;
                setDateMap((p) => ({ ...p, [task.id]: val }));
                handleTaskUpdate(task.id, { expectedDate: val });
              }}
              style={{ ...styles.input, width: 145, marginBottom: 0, padding: "4px 8px" }}
            />
            {isOrderReceived && (
              <span
                style={{
                  padding: "3px 8px",
                  borderRadius: 6,
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: isOverdue ? "#FEE2E2" : "#F6DC8D",
                  color: isOverdue ? "#B91C1C" : "#292929",
                }}
              >
                {daysLeft === null
                  ? "Days left: —"
                  : isOverdue
                  ? `Overdue: ${Math.abs(daysLeft)}d`
                  : `Days left: ${daysLeft}`}
              </span>
            )}
          </div>
        )}

        {/* On-Site Work Progress Strip */}
        {isOnSiteProgress && (
          <div style={{ marginTop: 10 }}>
            <div
              onClick={() => setShowPhotoTools(!showPhotoTools)}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                background: "#FFFDF7",
                border: "1px solid #E9E1D0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              <span style={{ color: colors.textMuted, display: "flex", alignItems: "center", gap: 6 }}>
                <Camera size={14} color="#8A6D1B" /> {(workflow?.photos || []).length} photos • Daily progress
              </span>
              <span style={{ fontWeight: 700, color: "#8A6D1B" }}>
                Photo &amp; presentation tools {showPhotoTools ? "▾" : "›"}
              </span>
            </div>

            {showPhotoTools && (
              <div style={{ marginTop: 8, padding: 10, borderRadius: 10, background: "#FFFDF7", border: "1px solid #E9E1D0" }}>
                <input
                  type="text"
                  placeholder="Site progress photo remarks..."
                  value={photoRemarks}
                  onChange={(e) => setPhotoRemarks(e.target.value)}
                  style={{ ...styles.input, marginBottom: 8 }}
                />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                  <button type="button" className="btn btn-primary" style={styles.pillBtn} onClick={handleOpenCamera}>
                    <Camera size={12} /> Open Camera
                  </button>
                  <label className="btn btn-secondary" style={{ ...styles.pillBtn, cursor: "pointer" }}>
                    <ImageIcon size={12} /> {uploadingPhotos ? "Uploading..." : "Upload Photos"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: "none" }}
                      onChange={(e) => {
                        if (e.target.files?.length) uploadPhotosToProject(e.target.files);
                      }}
                    />
                  </label>
                  <button type="button" className="btn btn-secondary" style={styles.pillBtn} onClick={requestGpsLocation}>
                    <MapPin size={12} /> GPS
                  </button>
                  <button type="button" className="btn btn-secondary" style={styles.pillBtn} onClick={() => setShowPresentationModal(true)}>
                    <Presentation size={12} /> View Presentation
                  </button>
                  <button type="button" className="btn btn-secondary" style={styles.pillBtn} onClick={handleDownloadPresentation}>
                    <Download size={12} /> Download Presentation
                  </button>
                </div>
                {gpsStatus && <div style={{ fontSize: 11, color: "#716B60", marginBottom: 6 }}>{gpsStatus}</div>}
                {cameraError && <div style={{ fontSize: 11.5, color: "#B91C1C", marginBottom: 6 }}>{cameraError}</div>}

                {cameraOpen && (
                  <div style={{ marginBottom: 8, padding: 8, background: "#000", borderRadius: 8 }}>
                    <video ref={videoRef} autoPlay playsInline style={{ width: "100%", maxHeight: 220, borderRadius: 6 }} />
                    <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                      <button type="button" className="btn btn-primary" style={styles.pillBtn} onClick={handleCapturePhoto}>
                        <Camera size={12} /> Capture Photo
                      </button>
                      <button type="button" className="btn btn-secondary" style={styles.pillBtn} onClick={handleCloseCamera}>
                        Close Camera
                      </button>
                    </div>
                  </div>
                )}

                {(workflow?.photos || []).length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(115px, 1fr))", gap: 8, marginTop: 8 }}>
                    {workflow.photos.map((ph) => {
                      const pUrl = resolveFileUrl(ph.photoUrl);
                      return (
                        <div key={ph.id} style={{ border: "1px solid #E9E1D0", borderRadius: 8, padding: 6, background: "#FFFFFF" }}>
                          <img src={pUrl} alt={ph.photoName || "Site"} style={{ width: "100%", height: 72, objectFit: "cover", borderRadius: 5 }} />
                          <div style={{ fontSize: 10, color: "#716B60", marginTop: 4 }}>{formatDateTime(ph.capturedAt)}</div>
                          {ph.latitude !== null && ph.longitude !== null && (
                            <div style={{ fontSize: 9.5, color: "#8A6D1B" }}>
                              GPS: {ph.latitude.toFixed(4)}, {ph.longitude.toFixed(4)}
                            </div>
                          )}
                          {ph.remarks && <div style={{ fontSize: 10, color: "#292929" }}>{ph.remarks}</div>}
                          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                            <button type="button" onClick={() => viewFile(pUrl, (msg) => showToast(msg, "error"))} className="btn btn-secondary" style={{ ...styles.pillBtn, padding: "2px 6px" }}>
                              <Eye size={10} />
                            </button>
                            <button type="button" onClick={() => downloadFile(pUrl, ph.photoName || "site-photo", (msg) => showToast(msg, "error"))} className="btn btn-secondary" style={{ ...styles.pillBtn, padding: "2px 6px" }}>
                              <Download size={10} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Timestamp & Duration Footer Strip (shown on every task) */}
        <div
          style={{
            marginTop: 10,
            padding: "7px 10px",
            borderRadius: 8,
            background: "#FFFDF7",
            border: "1px solid #E9E1D0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, color: colors.textMuted, fontWeight: 600 }}>
            <Calendar size={12} color="#8A6D1B" /> {timestampLabel}
          </span>
          <span
            style={{
              padding: "3px 9px",
              borderRadius: 6,
              fontSize: 11.5,
              fontWeight: 700,
              background: task.status === "APPROVED" ? "#DCFCE7" : "#FBF4E3",
              color: task.status === "APPROVED" ? "#15803D" : "#8A6D1B",
            }}
          >
            Duration: {durationLabel}
          </span>
        </div>

        {/* Expandable Remarks & Audit Row */}
        {isExpanded && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #F3EDE0" }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input
                type="text"
                placeholder="Add remarks..."
                value={remarksMap[task.id] ?? ""}
                onChange={(e) => setRemarksMap((p) => ({ ...p, [task.id]: e.target.value }))}
                style={{ ...styles.input, flex: 1, marginBottom: 0, padding: "6px 10px" }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                style={styles.pillBtn}
                onClick={() => handleTaskUpdate(task.id, { remarks: remarksMap[task.id] ?? "" })}
              >
                <Save size={12} /> Save Remarks
              </button>
            </div>
            {task.actionBy && (
              <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 6 }}>
                Updated by <strong>{task.actionBy}</strong> on {formatDateTime(task.actionAt)}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const summary = workflow?.summary || {
    totalTasks: 14,
    approvedTasks: 0,
    pendingTasks: 14,
    rejectedTasks: 0,
    productionApproved: 0,
    siteApproved: 0,
  };
  const project = workflow?.project;
  const overallPct = Math.round((summary.approvedTasks / 14) * 100);
  const prodPct = Math.round((summary.productionApproved / 7) * 100);
  const sitePct = Math.round((summary.siteApproved / 7) * 100);

  return (
    <AdminAppLayout
      title="Projects Management"
      subtitle="Manage project production and on-site work progress."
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

      {/* Top Project Selector Bar (Matches Reference) */}
      <div style={{ ...styles.card, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 260, flexWrap: "wrap" }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "#FBF4E3", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Folder size={18} color="#8A6D1B" />
          </div>
          <div style={{ minWidth: 220 }}>
            <div style={{ fontSize: 11, color: colors.textMuted, fontWeight: 600 }}>Select Project</div>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              style={{ border: "none", outline: "none", fontSize: 13.5, fontWeight: 700, color: colors.textPrimary, background: "transparent", cursor: "pointer", padding: "2px 0" }}
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.customer?.fullName || "Client"})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: colors.textMuted, fontSize: 12.5, borderLeft: "1px solid #E9E1D0", paddingLeft: 14 }}>
            <MapPin size={14} color="#8A6D1B" />
            <span>{project?.location || "Set project location"}</span>
            {project && (
              <span style={{ marginLeft: 10, fontSize: 12 }}>
                • ID: <strong>{project.id.slice(0, 8)}</strong> • Client: <strong>{project.customer?.fullName || "—"}</strong>
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!project}
            onClick={() => {
              if (!project) return;
              setProjectForm({
                name: project.name || "",
                customerId: project.customerId || "",
                location: project.location || "",
                description: project.description || "",
                budget: project.budget || "",
              });
              setProjectModal({ open: true, mode: "edit" });
            }}
          >
            <Edit3 size={14} /> Edit Project
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setProjectForm({
                name: "",
                customerId: clients[0]?.id || clients[0]?._id || "",
                location: "",
                description: "",
                budget: "",
              });
              setProjectModal({ open: true, mode: "create" });
            }}
          >
            <Plus size={14} /> Add Project
          </button>
        </div>
      </div>

      {/* 4 Overall Progress Summary Cards (Matches Reference) */}
      <div style={styles.summaryGrid}>
        <div style={styles.kpiCard}>
          <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, textTransform: "uppercase" }}>OVERALL PROGRESS</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: colors.textPrimary }}>
              {summary.approvedTasks} <span style={{ fontSize: 14, fontWeight: 600, color: colors.textMuted }}>/ 14</span>
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#8A6D1B" }}>{overallPct}%</span>
          </div>
          <div style={{ height: 5, borderRadius: 99, background: "#F3EDE0", marginTop: 8, overflow: "hidden" }}>
            <div style={{ width: `${overallPct}%`, height: "100%", background: "#C49A32" }} />
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, textTransform: "uppercase" }}>APPROVED</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#15803D" }}>{summary.approvedTasks}</div>
            <CheckCircle2 size={20} color="#86EFAC" />
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, textTransform: "uppercase" }}>PENDING</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#8A6D1B" }}>{summary.pendingTasks}</div>
            <Clock size={20} color="#E8C96D" />
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, textTransform: "uppercase" }}>REJECTED</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#B91C1C" }}>{summary.rejectedTasks}</div>
            <XCircle size={20} color="#FCA5A5" />
          </div>
        </div>
      </div>

      <h3 style={{ margin: "4px 0 12px 0", fontSize: 16, fontWeight: 700, color: colors.textPrimary }}>
        Projects Management
      </h3>

      {/* Simultaneous 50 / 50 Side-by-Side Layout */}
      {loading ? (
        <div style={styles.card}>Loading Projects Management workflow...</div>
      ) : !project ? (
        <div style={styles.card}>No project selected. Click <strong>+ Add Project</strong> or move a WON lead from Sales Funnel.</div>
      ) : (
        <div style={styles.splitGrid}>
          {/* LEFT: Production Management (7 Tasks) */}
          <div style={styles.columnCard}>
            <div style={styles.columnHeader}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={styles.sectionIconBox}><Factory size={16} color="#8A6D1B" /></div>
                <div>
                  <div style={styles.columnTitle}>PRODUCTION MANAGEMENT</div>
                  <div style={{ fontSize: 11.5, color: colors.textMuted }}>{summary.productionApproved} of 7 approved</div>
                </div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#8A6D1B" }}>{prodPct}%</span>
            </div>
            <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {(workflow?.productionTasks || []).map(renderTaskCard)}
            </div>
          </div>

          {/* RIGHT: Site Management (7 Tasks) */}
          <div style={styles.columnCard}>
            <div style={styles.columnHeader}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={styles.sectionIconBox}><HardHat size={16} color="#8A6D1B" /></div>
                <div>
                  <div style={styles.columnTitle}>SITE MANAGEMENT</div>
                  <div style={{ fontSize: 11.5, color: colors.textMuted }}>{summary.siteApproved} of 7 approved</div>
                </div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#8A6D1B" }}>{sitePct}%</span>
            </div>
            <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {(workflow?.siteTasks || []).map(renderTaskCard)}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Project Modal */}
      {projectModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleSaveProject} style={{ ...styles.modalCard, maxWidth: 520 }}>
            <h3 style={{ margin: "0 0 14px 0", fontSize: 16, fontWeight: 700 }}>
              {projectModal.mode === "edit" ? "Edit Project" : "Add New Project"}
            </h3>
            <input
              type="text"
              placeholder="Project Name *"
              value={projectForm.name}
              onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
              style={{ ...styles.input, marginBottom: 10 }}
              required
            />
            <select
              value={projectForm.customerId}
              onChange={(e) => setProjectForm({ ...projectForm, customerId: e.target.value })}
              style={{ ...styles.input, marginBottom: 10 }}
              required
            >
              <option value="">Select CRM Customer *</option>
              {clients.map((c) => (
                <option key={c.id || c._id} value={c.id || c._id}>
                  {c.fullName || c.name} ({c.phone || ""})
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Project Location"
              value={projectForm.location}
              onChange={(e) => setProjectForm({ ...projectForm, location: e.target.value })}
              style={{ ...styles.input, marginBottom: 10 }}
            />
            <input
              type="number"
              placeholder="Project Budget (₹)"
              value={projectForm.budget}
              onChange={(e) => setProjectForm({ ...projectForm, budget: e.target.value })}
              style={{ ...styles.input, marginBottom: 10 }}
            />
            <textarea
              rows={2}
              placeholder="Description..."
              value={projectForm.description}
              onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
              style={{ ...styles.input, marginBottom: 12 }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setProjectModal({ open: false, mode: "create" })}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {projectModal.mode === "edit" ? "Save Changes" : "Create Project"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Consolidated Daily Work Progress Presentation Modal */}
      {showPresentationModal && workflow && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                Daily Work Progress Presentation — {workflow.project?.name}
              </h3>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-primary" style={styles.pillBtn} onClick={handleDownloadPresentation}>
                  <Download size={12} /> Download
                </button>
                <button type="button" className="btn btn-secondary" style={styles.pillBtn} onClick={() => setShowPresentationModal(false)}>
                  Close
                </button>
              </div>
            </div>
            <iframe
              title="Daily Work Progress Presentation"
              srcDoc={buildConsolidatedPresentationHtml()}
              style={{ width: "100%", height: "70vh", border: "1px solid #E9E1D0", borderRadius: 10 }}
            />
          </div>
        </div>
      )}
    </AdminAppLayout>
  );
}

const styles = {
  card: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderRadius: 14,
    padding: 16,
    boxShadow: shadows.card,
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 12,
    marginBottom: 18,
  },
  kpiCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderLeft: "3px solid #C49A32",
    borderRadius: 12,
    padding: "14px 16px",
    boxShadow: shadows.card,
  },
  splitGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
    gap: 16,
    alignItems: "start",
  },
  columnCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    borderRadius: 14,
    overflow: "hidden",
    boxShadow: shadows.card,
  },
  columnHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "linear-gradient(90deg, #FBF4E3 0%, #FFFDF7 100%)",
    borderBottom: "1px solid #E9E1D0",
    padding: "12px 16px",
  },
  sectionIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    background: "#FFFFFF",
    border: "1px solid #E9E1D0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  columnTitle: {
    fontSize: 13.5,
    fontWeight: 800,
    color: "#292929",
    letterSpacing: "0.02em",
  },
  taskCard: {
    border: "1px solid #E9E1D0",
    borderRadius: 10,
    padding: "12px 14px",
    background: "#FFFFFF",
  },
  numBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    background: "#FBF4E3",
    border: "1px solid #E9E1D0",
    color: "#8A6D1B",
    fontSize: 12,
    fontWeight: 700,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },
  pillBtn: {
    padding: "5px 11px",
    fontSize: 12,
    borderRadius: 8,
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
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
    padding: 18,
    width: "100%",
    maxWidth: 920,
    boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
  },
};
