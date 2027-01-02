import { useState, useEffect, useCallback, useRef, Fragment } from "react";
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
  ArrowLeft,
  UserPlus,
  Presentation,
  Award,
  MapPin,
  Calendar,
  Clock,
  Users,
  MessageSquare,
} from "lucide-react";
import AdminAppLayout from "../layouts/AdminAppLayout";
import ConfirmModal from "../../components/ConfirmModal";
import { io } from "socket.io-client";
import api, { SOCKET_URL } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;

function getFollowUpDatePart(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getFollowUpTimePart(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function combineFollowUpDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const combined = new Date(`${dateStr}T${timeStr || "09:00"}`);
  return Number.isNaN(combined.getTime()) ? dateStr : combined.toISOString();
}

function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${getFollowUpDatePart(iso)}T${getFollowUpTimePart(iso)}`;
}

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

const PREVIOUS_STAGE = {
  QUALIFIED: "NEW",
  NOT_QUALIFIED: "NEW",
  FLOOR_PLAN_UPDATED: "QUALIFIED",
  BOQ_SHARED: "FLOOR_PLAN_UPDATED",
  NEGOTIATION: "BOQ_SHARED",
  WON: "NEGOTIATION",
  LOST: "NEGOTIATION",
};

const PROPERTY_TYPES = [
  "1 BHK",
  "2 BHK",
  "3 BHK",
  "4 BHK",
  "Penthouse",
  "Independent Builder Floor",
  "Duplex",
  "Builder Floor",
];

const PROJECT_TYPES = [
  "Full Home Interiors",
  "Modular Kitchen",
  "Wardrobe",
  "Renovation",
  "Commercial Interior",
  "Civil Works",
];

const LEAD_SOURCES = [
  "Facebook Ads",
  "Instagram",
  "Google Ads",
  "Website",
  "Referral",
  "Walk In",
  "Others",
];

const LEAD_SUB_STATUSES = [
  { value: "Active", dot: "#16A34A", bg: "#ECFDF5", color: "#15803D" },
  { value: "CNP (Call Not Picked)", dot: "#D97706", bg: "#FEF3C7", color: "#92400E" },
  { value: "Fake Lead", dot: "#DC2626", bg: "#FEE2E2", color: "#B91C1C" },
  { value: "Duplicate", dot: "#9CA3AF", bg: "#F3F4F6", color: "#4B5563" },
  { value: "Not Interested", dot: "#111827", bg: "#E5E7EB", color: "#111827" },
];

const AVAILABILITY_OPTIONS = [
  "Weekends",
  "Weekdays",
  "Anytime",
  "Morning",
  "Evening",
  "By Appointment",
];

const INDIAN_CITIES = [
  "Agra", "Ahmedabad", "Aizawl", "Ajmer", "Akola", "Aligarh", "Alwar", "Ambala", "Amravati", "Amritsar",
  "Anand", "Anantapur", "Anantnag", "Ankleshwar", "Asansol", "Aurangabad", "Ayodhya", "Azamgarh",
  "Baddi", "Bahadurgarh", "Ballari", "Balasore", "Ballia", "Balrampur", "Banda", "Bankura", "Baramati",
  "Baran", "Baraut", "Bareilly", "Barmer", "Barnala", "Barpeta", "Bathinda", "Beawar", "Begusarai",
  "Belgaum", "Bengaluru", "Berhampur", "Bettiah", "Betul", "Bhagalpur", "Bharatpur", "Bharuch",
  "Bhavnagar", "Bhilai", "Bhilwara", "Bhimavaram", "Bhiwadi", "Bhiwandi", "Bhiwani", "Bhopal",
  "Bhubaneswar", "Bhuj", "Bikaner", "Bilaspur", "Bokaro", "Bongaigaon", "Bulandshahr", "Burhanpur",
  "Calicut", "Chandigarh", "Chandrapur", "Changanassery", "Charkhi Dadri", "Chhindwara", "Chikkamagaluru",
  "Chitradurga", "Chittoor", "Churu", "Coimbatore", "Cooch Behar", "Cuddalore", "Cuttack",
  "Daman", "Darbhanga", "Darjeeling", "Davanagere", "Dehradun", "Dehri", "Delhi", "Deoria", "Dewas",
  "Dhanbad", "Dharamshala", "Dharmapuri", "Dholpur", "Dhule", "Dibrugarh", "Dimapur", "Dindigul",
  "Durg", "Durgapur", "Dwarka",
  "Erode", "Eluru", "Etah", "Etawah",
  "Faridabad", "Fatehabad", "Fatehpur", "Firozabad", "Firozpur", "Forbesganj",
  "Gandhidham", "Gandhinagar", "Gangtok", "Gaya", "Ghaziabad", "Giridih", "Godhra", "Gondia",
  "Gorakhpur", "Greater Noida", "Gudivada", "Guntur", "Gurugram", "Guwahati", "Gwalior",
  "Haldia", "Haldwani", "Hamirpur", "Hanumangarh", "Hapur", "Haridwar", "Hassan", "Hathras",
  "Hazaribagh", "Hisar", "Hoshiarpur", "Hubballi", "Hyderabad",
  "Ichalkaranji", "Imphal", "Indore", "Itanagar",
  "Jabalpur", "Jagdalpur", "Jaipur", "Jaisalmer", "Jalandhar", "Jalgaon", "Jalna", "Jalpaiguri",
  "Jammu", "Jamnagar", "Jamshedpur", "Jaunpur", "Jhansi", "Jhunjhunu", "Jind", "Jodhpur",
  "Jorhat", "Junagadh",
  "Kadapa", "Kakinada", "Kalaburagi", "Kalyan", "Kanchipuram", "Kannur", "Kanpur", "Kapurthala",
  "Karad", "Karimnagar", "Karnal", "Karur", "Kashipur", "Katihar", "Katni", "Khammam", "Khandwa",
  "Khanna", "Kishanganj", "Kochi", "Kohima", "Kolhapur", "Kolkata", "Kollam", "Korba", "Kota",
  "Kottayam", "Kozhikode", "Krishnanagar", "Kullu", "Kurnool", "Kurukshetra",
  "Latur", "Leh", "Lucknow", "Ludhiana",
  "Machilipatnam", "Madurai", "Mahbubnagar", "Malappuram", "Malegaon", "Mandi", "Mangalore",
  "Manesar", "Mandsaur", "Mandya", "Mathura", "Meerut", "Mehsana", "Mirzapur", "Moga", "Mohali",
  "Moradabad", "Morena", "Motihari", "Mumbai", "Munger", "Muzaffarnagar", "Muzaffarpur", "Mysuru",
  "Nadiad", "Nagaon", "Nagapattinam", "Nagaur", "Nagpur", "Nainital", "Nanded", "Nandurbar",
  "Narnaul", "Nashik", "Navi Mumbai", "Navsari", "Nellore", "New Delhi", "Neemuch", "Noida",
  "Ongole", "Ooty",
  "Palakkad", "Palanpur", "Palghar", "Palwal", "Panaji", "Panipat", "Panvel", "Parbhani", "Patiala",
  "Patna", "Pathankot", "Pithoragarh", "Pollachi", "Porbandar", "Port Blair", "Puducherry", "Pune",
  "Puri", "Purnia",
  "Raebareli", "Raichur", "Raigarh", "Raipur", "Rajahmundry", "Rajkot", "Rajnandgaon", "Rajpura",
  "Rampur", "Ranchi", "Ratlam", "Ratnagiri", "Rewa", "Rewari", "Rishikesh", "Rohtak", "Roorkee",
  "Rourkela", "Rudrapur",
  "Sagar", "Saharanpur", "Salem", "Samastipur", "Sambalpur", "Sangli", "Sangrur", "Satara", "Satna",
  "Sehore", "Shahjahanpur", "Shillong", "Shimla", "Shivamogga", "Shivpuri", "Sikar", "Silchar",
  "Siliguri", "Singrauli", "Sirsa", "Sitamarhi", "Sitapur", "Sivakasi", "Solan", "Solapur",
  "Sonipat", "Sri Ganganagar", "Srinagar", "Sultanpur", "Surat", "Surendranagar",
  "Tadepalligudem", "Thane", "Thanjavur", "Thiruvananthapuram", "Thrissur", "Tiruchirappalli",
  "Tirunelveli", "Tirupati", "Tiruppur", "Tumakuru", "Tinsukia", "Tura",
  "Udaipur", "Udgir", "Ujjain", "Ulhasnagar", "Unnao", "Una", "Udupi", "Udhampur",
  "Vadodara", "Valsad", "Vapi", "Varanasi", "Vasai-Virar", "Vellore", "Vijayawada", "Vidisha",
  "Villupuram", "Visakhapatnam", "Vizianagaram",
  "Warangal", "Wardha", "Wayanad",
  "Yamunanagar", "Yavatmal", "Zirakpur",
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

async function downloadFile(url, filename = "download", onError) {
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

export default function AdminSalesFunnelPage({ initialStage = "NEW" }) {
  const navigate = useNavigate();
  const { user, isSuperAdmin } = useAuth();
  const isSuper = isSuperAdmin || String(user?.role || "").toUpperCase() === "SUPER_ADMIN";
  const [activeStage, setActiveStage] = useState(initialStage);
  const autoSelectedStageRef = useRef(false);

  useEffect(() => {
    setActiveStage(initialStage);
    setStageSubFilter("ALL");
    setCurrentPage(1);
  }, [initialStage]);
  const [leads, setLeads] = useState([]);
  const [stageCounts, setStageCounts] = useState({});
  const [followUpCount, setFollowUpCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // Modals
  const [leadModal, setLeadModal] = useState({ open: false, mode: "create", id: null });
  const [leadModalError, setLeadModalError] = useState("");
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    email: "",
    estimatedValue: "",
    propertyType: "",
    projectTypes: [],
    leadSource: "",
    referralName: "",
    city: "",
    propertyDetails: "",
    requirement: "",
    nextFollowUpAt: "",
    leadSubStatus: "Active",
  });
  const [citySearch, setCitySearch] = useState("");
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
  const [employees, setEmployees] = useState([]);
  const [assignedToFilter, setAssignedToFilter] = useState("");
  const [assignModal, setAssignModal] = useState({ open: false, lead: null, assignedToIds: [], search: "", loading: false });
  const [remarksModal, setRemarksModal] = useState({ open: false, lead: null, text: "", loading: false });
  const [stageSubFilter, setStageSubFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeStage, search, assignedToFilter, stageSubFilter, pageSize]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type: "success" }), 4500);
  };

  const fetchFunnelLeads = useCallback(async () => {
    setLoading(true);
    try {
      const baseQuery =
        stageSubFilter === "FOLLOW_UP_SCHEDULED"
          ? `followUpOnly=true`
          : `stage=${encodeURIComponent(activeStage)}`;
      const res = await api.get(
        `/sales-funnel/leads?${baseQuery}&search=${encodeURIComponent(search.trim())}${
          assignedToFilter ? `&assignedToId=${encodeURIComponent(assignedToFilter)}` : ""
        }`
      );
      const fetchedLeads = res.data?.leads || res.data?.data || [];
      const counts = res.data?.stageCounts || {};
      setLeads(fetchedLeads);
      setStageCounts(counts);
      setFollowUpCount(res.data?.followUpCount ?? 0);

      if (
        !isSuper &&
        !autoSelectedStageRef.current &&
        stageSubFilter !== "FOLLOW_UP_SCHEDULED" &&
        !search.trim() &&
        fetchedLeads.length === 0
      ) {
        autoSelectedStageRef.current = true;
        const firstNonEmpty = STAGES.find((s) => (counts[s.key] || 0) > 0);
        if (firstNonEmpty && firstNonEmpty.key !== activeStage) {
          setActiveStage(firstNonEmpty.key);
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load sales funnel leads.", "error");
    } finally {
      setLoading(false);
    }
  }, [activeStage, stageSubFilter, search, assignedToFilter, isSuper]);

  useEffect(() => {
    fetchFunnelLeads();
  }, [fetchFunnelLeads]);

  useEffect(() => {
    let socket;
    try {
      socket = io(SOCKET_URL, { autoConnect: true, transports: ["polling", "websocket"], reconnectionAttempts: 5 });
      const handleSync = () => fetchFunnelLeads();
      socket.on("lead_assigned", handleSync);
      socket.on("sales_funnel_updated", handleSync);
    } catch {
      // ignore socket errors
    }
    return () => {
      if (socket) socket.disconnect();
    };
  }, [fetchFunnelLeads]);

  useEffect(() => {
    if (!isSuper) return;
    api
      .get("/sales-funnel/assignees")
      .then((res) => {
        setEmployees(res.data?.assignees || res.data?.data || []);
      })
      .catch(() => {});
  }, [isSuper]);

  const openCreateModal = () => {
    setLeadModalError("");
    setLeadForm({
      name: "",
      phone: "",
      email: "",
      estimatedValue: "",
      propertyType: "",
      projectTypes: [],
      leadSource: "",
      referralName: "",
      city: "",
      propertyDetails: "",
      requirement: "",
      nextFollowUpAt: "",
      leadSubStatus: "Active",
    });
    setCitySearch("");
    setLeadModal({ open: true, mode: "create", id: null });
  };

  const openEditModal = (lead) => {
    const parsedProjectTypes = Array.isArray(lead.projectTypes)
      ? lead.projectTypes
      : lead.projectScope
        ? String(lead.projectScope).split(",").map((s) => s.trim()).filter(Boolean)
        : [];
    setLeadForm({
      name: lead.name || lead.fullName || "",
      phone: lead.phone || "",
      email: lead.email || "",
      estimatedValue: lead.estimatedValue || "",
      propertyType: lead.propertyType || "",
      projectTypes: parsedProjectTypes,
      leadSource: lead.leadSource || lead.source?.name || "",
      referralName: lead.referralName || "",
      city: lead.city || lead.location || "",
      propertyDetails: lead.propertyDetails || "",
      requirement: lead.notes || lead.requirement || "",
      nextFollowUpAt: toLocalDateTimeInput(lead.nextFollowUpAt),
      leadSubStatus: lead.leadSubStatus || "Active",
    });
    setCitySearch("");
    setLeadModalError("");
    setLeadModal({ open: true, mode: "edit", id: lead.id || lead._id });
  };

  const toggleProjectType = (pt) => {
    setLeadForm((prev) => {
      const exists = prev.projectTypes.includes(pt);
      return {
        ...prev,
        projectTypes: exists
          ? prev.projectTypes.filter((item) => item !== pt)
          : [...prev.projectTypes, pt],
      };
    });
  };

  const handleSaveLead = async (e) => {
    e.preventDefault();
    setLeadModalError("");
    if (!leadForm.city || !leadForm.city.trim()) {
      const msg = "Please select or enter a City.";
      setLeadModalError(msg);
      showToast(msg, "error");
      return;
    }
    try {
      if (leadModal.mode === "edit" && leadModal.id) {
        const res = await api.put(`/sales-funnel/leads/${leadModal.id}`, leadForm);
        const updatedLead = res.data?.lead || res.data?.data;
        if (updatedLead) {
          setLeads((prev) =>
            prev.map((item) => ((item.id || item._id) === leadModal.id ? updatedLead : item))
          );
        }
        showToast("Lead updated successfully.");
      } else {
        const res = await api.post("/sales-funnel/leads", leadForm);
        const createdLead = res.data?.lead || res.data?.data;
        if (createdLead) {
          if (activeStage !== "NEW") {
            setActiveStage("NEW");
          } else {
            setLeads((prev) => [createdLead, ...prev]);
          }
          setStageCounts((prev) => ({ ...prev, NEW: (prev.NEW || 0) + 1 }));
        }
        showToast("New lead added to Sales Funnel.");
      }
      setLeadModalError("");
      setLeadModal({ open: false, mode: "create", id: null });
      fetchFunnelLeads();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to save lead.";
      setLeadModalError(msg);
      showToast(msg, "error");
    }
  };

  const handleInlineMetaUpdate = async (lead, patch) => {
    const lid = lead.id || lead._id;
    try {
      await api.put(`/sales-funnel/leads/${lid}`, patch);
      setLeads((prev) =>
        prev.map((item) => ((item.id || item._id) === lid ? { ...item, ...patch } : item))
      );
      showToast("Lead updated.");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update lead.", "error");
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

  const handleBackStage = async (lead) => {
    const prevStage = PREVIOUS_STAGE[activeStage];
    if (!prevStage) return;
    try {
      await api.patch(`/sales-funnel/leads/${lead.id || lead._id}/status`, {
        status: prevStage,
        notes: `Moved back from ${activeStage} to ${prevStage}`,
      });
      const prevMeta = STAGES.find((s) => s.key === prevStage);
      showToast(`${lead.name} moved back to ${prevMeta?.label || prevStage}.`);
      setActiveStage(prevStage);
      setStageSubFilter("ALL");
      if (prevMeta?.slug) {
        navigate(`/admin/sales-funnel/${prevMeta.slug}`);
      } else {
        fetchFunnelLeads();
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to move lead back.", "error");
    }
  };

  const handleAssignLead = async (e) => {
    e.preventDefault();
    if (!assignModal.lead) return;
    setAssignModal((p) => ({ ...p, loading: true }));
    try {
      const lid = assignModal.lead.id || assignModal.lead._id;
      const ids = Array.isArray(assignModal.assignedToIds) ? assignModal.assignedToIds : [];
      await api.patch(`/sales-funnel/leads/${lid}/assign`, {
        assignedToIds: ids,
      });
      const assignedNames = employees
        .filter((x) => ids.includes(x.id))
        .map((x) => x.fullName);
      showToast(
        assignedNames.length > 0
          ? `${assignModal.lead.name} assigned to ${assignedNames.join(", ")}.`
          : `Assignment cleared for ${assignModal.lead.name}.`
      );
      setAssignModal({ open: false, lead: null, assignedToIds: [], search: "", loading: false });
      fetchFunnelLeads();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to assign lead.", "error");
      setAssignModal((p) => ({ ...p, loading: false }));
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
                setStageSubFilter("ALL");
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
      {(() => {
        const scheduledLeadsCount = followUpCount || leads.filter((l) => Boolean(l.nextFollowUpAt)).length;
        const q = search.trim().toLowerCase();
        const displayedLeads = leads.filter((l) => {
          if (stageSubFilter === "FOLLOW_UP_SCHEDULED" && !l.nextFollowUpAt) {
            return false;
          }
          if (
            stageSubFilter !== "ALL" &&
            stageSubFilter !== "FOLLOW_UP_SCHEDULED" &&
            (l.leadSubStatus || "Active") !== stageSubFilter
          ) {
            return false;
          }
          if (!q) return true;
          const haystack = [
            l.leadNumber,
            l.name,
            l.fullName,
            l.phone,
            l.email,
            l.city,
            l.location,
            l.propertyType,
            l.propertyDetails,
            l.requirement,
            l.projectScope,
            Array.isArray(l.projectTypes) ? l.projectTypes.join(" ") : "",
            l.leadSubStatus,
            l.referralName,
            l.leadSource,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        });
        const totalPages = Math.max(1, Math.ceil(displayedLeads.length / pageSize));
        const safePage = Math.min(currentPage, totalPages);
        const startIdx = (safePage - 1) * pageSize;
        const paginatedLeads = displayedLeads.slice(startIdx, startIdx + pageSize);

        return (
          <>
            <div style={styles.controlsBar}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.textPrimary }}>
                  {stageSubFilter === "FOLLOW_UP_SCHEDULED"
                    ? "Follow Up Scheduled Leads"
                    : activeStageMeta.label}{" "}
                  ({displayedLeads.length})
                </h3>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setStageSubFilter("ALL")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      border: stageSubFilter === "ALL" ? "1px solid #A77B16" : `1px solid ${colors.border}`,
                      background:
                        stageSubFilter === "ALL"
                          ? "linear-gradient(135deg, #C49A32 0%, #A77B16 100%)"
                          : "#FFFDF7",
                      color: stageSubFilter === "ALL" ? "#FFFFFF" : colors.textPrimary,
                    }}
                  >
                    <Users size={12} /> All ({leads.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageSubFilter("FOLLOW_UP_SCHEDULED")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      border:
                        stageSubFilter === "FOLLOW_UP_SCHEDULED"
                          ? "1px solid #A77B16"
                          : `1px solid ${colors.border}`,
                      background:
                        stageSubFilter === "FOLLOW_UP_SCHEDULED"
                          ? "linear-gradient(135deg, #C49A32 0%, #A77B16 100%)"
                          : "#FFFDF7",
                      color: stageSubFilter === "FOLLOW_UP_SCHEDULED" ? "#FFFFFF" : colors.textPrimary,
                    }}
                  >
                    <Calendar size={12} /> Follow Up Scheduled Leads ({scheduledLeadsCount})
                  </button>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                {!isSuper && (
                  <span
                    style={{
                      padding: "6px 12px",
                      borderRadius: 999,
                      background: "#FFFDF7",
                      border: "1px solid #E9E1D0",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#8A6D1B",
                    }}
                  >
                    Assigned View: {user?.name || user?.email} ({user?.role || "TEAM"})
                  </span>
                )}
                {isSuper && (
                  <select
                    value={assignedToFilter}
                    onChange={(e) => setAssignedToFilter(e.target.value)}
                    style={{ ...styles.input, width: "auto", minWidth: 185, marginBottom: 0 }}
                    title="Filter by assigned team member"
                  >
                    <option value="">All Assignees</option>
                    <option value="UNASSIGNED">Unassigned Only</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName}{emp.role ? ` (${emp.role})` : ""}
                      </option>
                    ))}
                  </select>
                )}
                <div style={{ position: "relative", minWidth: 270 }}>
                  <Search size={14} color="#716B60" style={{ position: "absolute", left: 10, top: 11 }} />
                  <input
                    type="text"
                    placeholder="Search name, phone, email, city, configuration..."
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
              ) : displayedLeads.length === 0 ? (
                <p style={{ color: colors.textMuted, textAlign: "center", padding: 28 }}>
                  {stageSubFilter === "FOLLOW_UP_SCHEDULED"
                    ? <>No leads in <strong>{activeStageMeta.label}</strong> have a Next Follow Up Date scheduled yet.</>
                    : stageSubFilter !== "ALL"
                      ? <>No leads with status <strong>{stageSubFilter}</strong> in <strong>{activeStageMeta.label}</strong>.</>
                      : <>No leads currently in <strong>{activeStageMeta.label}</strong>.</>}
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Lead</th>
                        <th style={styles.th}>Contact</th>
                        <th style={styles.th}>City</th>
                        <th style={styles.th}>
                          {(activeStage === "NEW" || activeStage === "QUALIFIED") ? "Scope of Work" : "Property & Requirement"}
                        </th>
                        {(activeStage === "NEW" || activeStage === "QUALIFIED") && (
                          <th style={styles.th}>Config</th>
                        )}
                        {(activeStage === "NEW" || activeStage === "NEGOTIATION" || activeStage === "LOST") && (
                          <th style={styles.th}>Budget</th>
                        )}
                        {activeStage === "NEW" && (
                          <>
                            <th style={styles.th}>Next Follow Up Date</th>
                            <th style={styles.th}>Status</th>
                          </>
                        )}
                        {activeStage === "QUALIFIED" && (
                          <>
                            <th style={styles.th}>Exp. Move In Date</th>
                            <th style={styles.th}>Availability</th>
                            <th style={styles.th}>Next Follow Up Date</th>
                          </>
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
                        {!(activeStage === "NEW" || activeStage === "QUALIFIED") && (
                          <th style={styles.th}>Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedLeads.map((l) => {
                  const lid = l.id || l._id;
                  const fpUrl = resolveFileUrl(l.floorPlanUrl);
                  const presUrl = resolveFileUrl(l.presentationUrl);
                  const isCardRowStage = activeStage === "NEW" || activeStage === "QUALIFIED";
                  return (
                    <Fragment key={lid}>
                    <tr style={{ ...styles.tr, ...(isCardRowStage ? { borderBottom: "none" } : {}) }}>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 700, color: "#8A6D1B" }}>{l.leadNumber || lid.slice(0, 8)}</div>
                        <div style={{ fontWeight: 600 }}>{l.name}</div>
                        {stageSubFilter === "FOLLOW_UP_SCHEDULED" && (
                          <div style={{ fontSize: 11, color: "#A77B16", fontWeight: 700, marginTop: 2 }}>
                            Stage: {STAGES.find((s) => s.key === l.status)?.label || l.status}
                          </div>
                        )}
                        {l.assignedToName && (
                          <div style={{ fontSize: 11, color: "#6D5410", fontWeight: 600, marginTop: 2 }}>
                            Assigned: {l.assignedToName}{l.assignedToRole ? ` (${l.assignedToRole})` : ""}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>
                        <div>{l.phone}</div>
                        <div style={{ fontSize: 12, color: colors.textMuted }}>{l.email || "—"}</div>
                      </td>
                      <td style={styles.td}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600, color: colors.textPrimary }}>
                          <MapPin size={13} color="#A77B16" /> {l.city || l.location || "—"}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 600 }}>
                          {(l.projectTypes?.length ? l.projectTypes.join(", ") : l.requirement) || l.propertyDetails || "—"}
                        </div>
                        {!(activeStage === "NEW" || activeStage === "QUALIFIED") && (
                          <div style={{ fontSize: 12, color: colors.textMuted }}>
                            {[l.propertyType, l.propertyDetails].filter(Boolean).join(" · ") || "—"}
                          </div>
                        )}
                      </td>

                      {(activeStage === "NEW" || activeStage === "QUALIFIED") && (
                        <td style={styles.td}>
                          {l.propertyType ? (
                            <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}`, fontSize: 12, fontWeight: 700, color: colors.textPrimary, whiteSpace: "nowrap" }}>
                              {l.propertyType}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}

                      {(activeStage === "NEW" || activeStage === "NEGOTIATION" || activeStage === "LOST") && (
                        <td style={{ ...styles.td, fontWeight: 700 }}>{formatINR(l.estimatedValue)}</td>
                      )}

                      {activeStage === "NEW" && (() => {
                        const subMeta = LEAD_SUB_STATUSES.find((s) => s.value === (l.leadSubStatus || "Active")) || LEAD_SUB_STATUSES[0];
                        const followDateVal = getFollowUpDatePart(l.nextFollowUpAt);
                        const followTimeVal = getFollowUpTimePart(l.nextFollowUpAt);
                        return (
                          <>
                            <td style={styles.td}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 8px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}` }}>
                                <Calendar size={13} color="#A77B16" />
                                <input
                                  type="date"
                                  value={followDateVal}
                                  onChange={(e) => handleInlineMetaUpdate(l, { nextFollowUpAt: combineFollowUpDateTime(e.target.value, followTimeVal) })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: colors.textPrimary, outline: "none", cursor: "pointer" }}
                                />
                                <span style={{ color: "#CBD5E1" }}>|</span>
                                <Clock size={12} color="#A77B16" />
                                <input
                                  type="time"
                                  value={followTimeVal}
                                  disabled={!followDateVal}
                                  title={followDateVal ? "Follow-up Time" : "Select a date first"}
                                  onChange={(e) => handleInlineMetaUpdate(l, { nextFollowUpAt: combineFollowUpDateTime(followDateVal, e.target.value) })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: followDateVal ? colors.textPrimary : "#94A3B8", outline: "none", cursor: followDateVal ? "pointer" : "not-allowed" }}
                                />
                              </div>
                            </td>
                            <td style={styles.td}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px", borderRadius: 999, background: subMeta.bg, border: `1px solid ${colors.border}` }}>
                                <span style={{ width: 8, height: 8, borderRadius: "50%", background: subMeta.dot, flexShrink: 0 }} />
                                <select
                                  value={l.leadSubStatus || "Active"}
                                  onChange={(e) => handleInlineMetaUpdate(l, { leadSubStatus: e.target.value })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 700, color: subMeta.color, outline: "none", cursor: "pointer" }}
                                >
                                  {LEAD_SUB_STATUSES.map((st) => (
                                    <option key={st.value} value={st.value}>{st.value}</option>
                                  ))}
                                </select>
                              </div>
                            </td>
                          </>
                        );
                      })()}

                      {activeStage === "QUALIFIED" && (() => {
                        const moveInVal = l.expectedMoveInDate ? new Date(l.expectedMoveInDate).toISOString().split("T")[0] : "";
                        const followDateVal = getFollowUpDatePart(l.nextFollowUpAt);
                        const followTimeVal = getFollowUpTimePart(l.nextFollowUpAt);
                        return (
                          <>
                            <td style={styles.td}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 8px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}` }}>
                                <Calendar size={13} color="#A77B16" />
                                <input
                                  type="date"
                                  value={moveInVal}
                                  onChange={(e) => handleInlineMetaUpdate(l, { expectedMoveInDate: e.target.value || null })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: colors.textPrimary, outline: "none", cursor: "pointer" }}
                                />
                              </div>
                            </td>
                            <td style={styles.td}>
                              <div style={{ display: "inline-flex", alignItems: "center", padding: "4px 8px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}` }}>
                                <select
                                  value={l.availability || "Weekends"}
                                  onChange={(e) => handleInlineMetaUpdate(l, { availability: e.target.value })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: colors.textPrimary, outline: "none", cursor: "pointer" }}
                                >
                                  {AVAILABILITY_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td style={styles.td}>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 8px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}` }}>
                                <Calendar size={13} color="#A77B16" />
                                <input
                                  type="date"
                                  value={followDateVal}
                                  onChange={(e) => handleInlineMetaUpdate(l, { nextFollowUpAt: combineFollowUpDateTime(e.target.value, followTimeVal) })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: colors.textPrimary, outline: "none", cursor: "pointer" }}
                                />
                                <span style={{ color: "#CBD5E1" }}>|</span>
                                <Clock size={12} color="#A77B16" />
                                <input
                                  type="time"
                                  value={followTimeVal}
                                  disabled={!followDateVal}
                                  title={followDateVal ? "Follow-up Time" : "Select a date first"}
                                  onChange={(e) => handleInlineMetaUpdate(l, { nextFollowUpAt: combineFollowUpDateTime(followDateVal, e.target.value) })}
                                  style={{ border: "none", background: "transparent", fontSize: 12, fontWeight: 600, color: followDateVal ? colors.textPrimary : "#94A3B8", outline: "none", cursor: followDateVal ? "pointer" : "not-allowed" }}
                                />
                              </div>
                            </td>
                          </>
                        );
                      })()}

                      {activeStage === "WON" && (
                        <td style={{ ...styles.td, fontWeight: 700, color: "#15803D" }}>
                          {formatINR(l.finalValue ?? l.estimatedValue)}
                        </td>
                      )}

                      {activeStage === "FLOOR_PLAN_UPDATED" && (
                        <td style={styles.td}>
                          {fpUrl ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                onClick={() => viewFile(fpUrl, (msg) => showToast(msg, "error"))}
                                className="btn btn-secondary"
                                style={styles.smBtn}
                              >
                                <Eye size={13} /> View
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadFile(fpUrl, l.floorPlanName || "floor-plan", (msg) => showToast(msg, "error"))}
                                className="btn btn-secondary"
                                style={styles.smBtn}
                              >
                                <Download size={13} /> Download
                              </button>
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
                                        <button
                                          type="button"
                                          onClick={() => viewFile(presUrl, (msg) => showToast(msg, "error"))}
                                          className="btn btn-secondary"
                                          style={styles.xsBtn}
                                        >
                                          <Eye size={12} /> View
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => downloadFile(presUrl, l.presentationDetails.name || "presentation", (msg) => showToast(msg, "error"))}
                                          className="btn btn-secondary"
                                          style={styles.xsBtn}
                                        >
                                          <Download size={12} /> DL
                                        </button>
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

                      {!isCardRowStage && (
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => setViewLead(l)} title="View">
                            <Eye size={13} />
                          </button>
                          {activeStage !== "WON" && activeStage !== "LOST" && (
                            <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => openEditModal(l)} title="Edit">
                              <Edit3 size={13} />
                            </button>
                          )}
                          {(activeStage !== "LOST" || activeStage === "WON") && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ ...styles.smBtn, color: "#DC2626" }}
                              onClick={() => setDeleteModal({ open: true, lead: l, loading: false })}
                              title="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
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

                          {isSuper && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={styles.smBtn}
                              onClick={() =>
                                setAssignModal({
                                  open: true,
                                  lead: l,
                                  assignedToIds: Array.isArray(l.assignedToIds) && l.assignedToIds.length > 0
                                    ? l.assignedToIds
                                    : l.assignedToId
                                      ? [l.assignedToId]
                                      : [],
                                  search: "",
                                  loading: false,
                                })
                              }
                              title={l.assignedToName ? `Assigned to ${l.assignedToName}` : "Assign Lead"}
                            >
                              <UserPlus size={13} />{" "}
                              {Array.isArray(l.assignedToList) && l.assignedToList.length > 1
                                ? `Assigned (${l.assignedToList[0].fullName.split(" ")[0]} +${l.assignedToList.length - 1})`
                                : l.assignedToName
                                  ? `Assigned (${l.assignedToName.split(" ")[0]})`
                                  : "Assign"}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{
                              ...styles.smBtn,
                              ...(l.notes || l.requirement
                                ? { background: "#FEF9EC", borderColor: "#D4AF37", color: "#8A6D1B" }
                                : {}),t
                            }}
                            onClick={() =>
                              setRemarksModal({
                                open: true,
                                lead: l,
                                text: "",
                                loading: false,
                              })
                            }
                            title={l.notes || l.requirement || "Add / View Remarks"}
                          >
                            <MessageSquare size={13} />{" "}
                            {Array.isArray(l.remarksHistory) && l.remarksHistory.length > 0
                              ? `Remarks (${l.remarksHistory.length})`
                              : l.notes || l.requirement
                                ? "Remarks ✓"
                                : "Remarks"}
                          </button>
                          {PREVIOUS_STAGE[activeStage] && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={styles.smBtn}
                              onClick={() => handleBackStage(l)}
                              title={`Move back to ${STAGES.find((s) => s.key === PREVIOUS_STAGE[activeStage])?.label || PREVIOUS_STAGE[activeStage]}`}
                            >
                              <ArrowLeft size={13} /> Back
                            </button>
                          )}
                        </div>
                      </td>
                      )}
                    </tr>
                    {isCardRowStage && (
                      <tr>
                        <td
                          colSpan={9}
                          style={{
                            padding: "8px 14px 14px 14px",
                            borderBottom: `1px solid ${colors.border}`,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              flexWrap: "wrap",
                              padding: "8px 12px",
                              borderRadius: 10,
                              background: "#FBF4E3",
                              border: `1px solid ${colors.border}`,
                            }}
                          >
                            <span style={{ fontSize: 12, fontWeight: 700, color: colors.textMuted, marginRight: 4 }}>
                              Actions:
                            </span>
                            <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => setViewLead(l)}>
                              <Eye size={13} /> View
                            </button>
                            <button type="button" className="btn btn-secondary" style={styles.smBtn} onClick={() => openEditModal(l)}>
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ ...styles.smBtn, color: "#DC2626", borderColor: "#FECACA" }}
                              onClick={() => setDeleteModal({ open: true, lead: l, loading: false })}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                            <span style={{ width: 1, height: 18, background: colors.border, margin: "0 4px" }} />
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
                            {isSuper && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={styles.smBtn}
                                onClick={() =>
                                  setAssignModal({
                                    open: true,
                                    lead: l,
                                    assignedToIds: Array.isArray(l.assignedToIds) && l.assignedToIds.length > 0
                                      ? l.assignedToIds
                                      : l.assignedToId
                                        ? [l.assignedToId]
                                        : [],
                                    search: "",
                                    loading: false,
                                  })
                                }
                                title={l.assignedToName ? `Assigned to ${l.assignedToName}` : "Assign Lead"}
                              >
                                <UserPlus size={13} />{" "}
                                {Array.isArray(l.assignedToList) && l.assignedToList.length > 1
                                  ? `Assigned (${l.assignedToList[0].fullName.split(" ")[0]} +${l.assignedToList.length - 1})`
                                  : l.assignedToName
                                    ? `Assigned (${l.assignedToName.split(" ")[0]})`
                                    : "Assign"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{
                                ...styles.smBtn,
                                ...(l.notes || l.requirement
                                  ? { background: "#FEF9EC", borderColor: "#D4AF37", color: "#8A6D1B" }
                                  : {}),
                              }}
                              onClick={() =>
                                setRemarksModal({
                                  open: true,
                                  lead: l,
                                  text: "",
                                  loading: false,
                                })
                              }
                              title={l.notes || l.requirement || "Add / View Remarks"}
                            >
                              <MessageSquare size={13} />{" "}
                              {Array.isArray(l.remarksHistory) && l.remarksHistory.length > 0
                                ? `Remarks (${l.remarksHistory.length})`
                                : l.notes || l.requirement
                                  ? "Remarks ✓"
                                  : "Remarks"}
                            </button>
                            {PREVIOUS_STAGE[activeStage] && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={styles.smBtn}
                                onClick={() => handleBackStage(l)}
                                title={`Move back to ${STAGES.find((s) => s.key === PREVIOUS_STAGE[activeStage])?.label || PREVIOUS_STAGE[activeStage]}`}
                              >
                                <ArrowLeft size={13} /> Back
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && displayedLeads.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              padding: "12px 16px",
              borderTop: `1px solid ${colors.border}`,
              background: "#FFFDF7",
            }}
          >
            <div style={{ fontSize: 12.5, color: colors.textMuted, fontWeight: 600 }}>
              Showing <strong>{startIdx + 1}</strong>–<strong>{Math.min(startIdx + pageSize, displayedLeads.length)}</strong> of{" "}
              <strong>{displayedLeads.length}</strong> leads
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                style={{ ...styles.input, width: "auto", padding: "5px 10px", fontSize: 12, marginBottom: 0 }}
                aria-label="Rows per page"
              >
                <option value={10}>10 / page</option>
                <option value={15}>15 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                style={styles.smBtn}
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: colors.textPrimary, padding: "0 4px" }}>
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                style={styles.smBtn}
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
          </>
        );
      })()}

      {/* Add / Edit Lead Modal */}
      {leadModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleSaveLead} style={{ ...styles.modalCard, maxWidth: 620, maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={styles.modalTitle}>{leadModal.mode === "edit" ? "Edit Lead" : "Add New Lead"}</h3>
            {leadModalError && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#FEF2F2",
                  border: "1px solid #FECACA",
                  color: "#B91C1C",
                  fontSize: 12.5,
                  fontWeight: 600,
                  marginBottom: 12,
                }}
              >
                {leadModalError}
              </div>
            )}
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
                placeholder="Contact No *"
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
                placeholder="Estimated Budget (₹)"
                value={leadForm.estimatedValue}
                onChange={(e) => setLeadForm({ ...leadForm, estimatedValue: e.target.value })}
                style={styles.input}
              />
              <select
                value={leadForm.propertyType}
                onChange={(e) => setLeadForm({ ...leadForm, propertyType: e.target.value })}
                style={styles.input}
              >
                <option value="">Select Property Type</option>
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt} value={pt}>{pt}</option>
                ))}
              </select>
              <select
                value={leadForm.leadSource}
                onChange={(e) => setLeadForm({ ...leadForm, leadSource: e.target.value })}
                style={styles.input}
              >
                <option value="">Select Lead Source</option>
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>

            {leadForm.leadSource === "Referral" && (
              <input
                type="text"
                placeholder="Referral Name"
                value={leadForm.referralName}
                onChange={(e) => setLeadForm({ ...leadForm, referralName: e.target.value })}
                style={styles.input}
              />
            )}

            {/* City Section — Type 2-3 letters to filter + Native Select Dropdown (338 Cities) */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: colors.textMuted, marginBottom: 6 }}>
                City * (Type 2–3 letters to filter or select from list)
              </div>
              <div style={styles.grid2}>
                <input
                  type="text"
                  placeholder="Type 2–3 letters (e.g. Gur, Noi, Del...)"
                  value={citySearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCitySearch(val);
                    const q = val.trim().toLowerCase();
                    if (q.length >= 2) {
                      const firstMatch =
                        INDIAN_CITIES.find((c) => c.toLowerCase().startsWith(q)) ||
                        INDIAN_CITIES.find((c) => c.toLowerCase().includes(q));
                      if (firstMatch) {
                        setLeadForm((prev) => ({ ...prev, city: firstMatch }));
                      }
                    }
                  }}
                  style={styles.input}
                />
                <select
                  value={leadForm.city}
                  onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })}
                  style={styles.input}
                  required
                >
                  <option value="">Select City * ({INDIAN_CITIES.length})</option>
                  {leadForm.city && !INDIAN_CITIES.includes(leadForm.city) && (
                    <option value={leadForm.city}>{leadForm.city}</option>
                  )}
                  {(citySearch.trim().length >= 1
                    ? [
                        ...INDIAN_CITIES.filter((c) => c.toLowerCase().startsWith(citySearch.trim().toLowerCase())),
                        ...INDIAN_CITIES.filter(
                          (c) =>
                            !c.toLowerCase().startsWith(citySearch.trim().toLowerCase()) &&
                            c.toLowerCase().includes(citySearch.trim().toLowerCase())
                        ),
                      ]
                    : INDIAN_CITIES
                  ).map((cityName) => (
                    <option key={cityName} value={cityName}>{cityName}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Project Type Multi-Select */}
            <div style={{ marginTop: 4, marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: colors.textMuted, marginBottom: 6 }}>
                Project Type (Select one or more)
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {PROJECT_TYPES.map((pt) => {
                  const selected = leadForm.projectTypes.includes(pt);
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => toggleProjectType(pt)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        border: selected ? "1px solid #A77B16" : `1px solid ${colors.border}`,
                        background: selected ? "linear-gradient(135deg, #C49A32 0%, #A77B16 100%)" : "#FFFDF7",
                        color: selected ? "#FFFFFF" : colors.textPrimary,
                      }}
                    >
                      {selected ? "✓ " : ""}{pt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={styles.grid2}>
              <input
                type="text"
                placeholder="Property Details (Society / Flat / Address)"
                value={leadForm.propertyDetails}
                onChange={(e) => setLeadForm({ ...leadForm, propertyDetails: e.target.value })}
                style={styles.input}
              />
              <input
                type="datetime-local"
                title="Next Follow-up Date & Time"
                value={leadForm.nextFollowUpAt}
                onChange={(e) => setLeadForm({ ...leadForm, nextFollowUpAt: e.target.value })}
                style={styles.input}
              />
            </div>
            <textarea
              rows={2}
              placeholder="Additional Requirement / Notes"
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
              <div>
                <strong>Assigned To:</strong>{" "}
                {viewLead.assignedToName
                  ? `${viewLead.assignedToName}${viewLead.assignedToRole ? ` (${viewLead.assignedToRole})` : ""}`
                  : "Unassigned"}
              </div>
              <div><strong>Phone:</strong> {viewLead.phone}</div>
              <div><strong>Email:</strong> {viewLead.email || "—"}</div>
              <div><strong>City:</strong> {viewLead.city || viewLead.location || "—"}</div>
              <div><strong>Property Type:</strong> {viewLead.propertyType || "—"}</div>
              <div><strong>Project Type:</strong> {(viewLead.projectTypes?.length ? viewLead.projectTypes.join(", ") : viewLead.projectScope) || "—"}</div>
              <div><strong>Lead Source:</strong> {viewLead.leadSource || viewLead.source?.name || "—"}</div>
              {viewLead.referralName && <div><strong>Referral Name:</strong> {viewLead.referralName}</div>}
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
              {Array.isArray(viewLead.remarksHistory) && viewLead.remarksHistory.length > 0 && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${colors.border}` }}>
                  <strong style={{ display: "block", marginBottom: 6 }}>Remarks &amp; Activity History:</strong>
                  <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                    {viewLead.remarksHistory.map((h, idx) => (
                      <div key={h.id || idx} style={{ padding: "6px 10px", borderRadius: 8, background: "#FFFDF7", border: `1px solid ${colors.border}`, fontSize: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 700, color: "#0F172A" }}>
                          <span>{h.changedBy || "Team Member"}</span>
                          <span style={{ color: "#8A6D1B" }}>
                            {STAGES.find((s) => s.key === h.toStage)?.label || h.toStage}
                          </span>
                        </div>
                        <div style={{ color: "#334155", marginTop: 2 }}>{h.notes || "—"}</div>
                        <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                          {h.createdAt ? new Date(h.createdAt).toLocaleString("en-IN") : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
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

      {/* Remarks & History Modal */}
      {remarksModal.open && (
        <div style={styles.modalBackdrop}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!remarksModal.lead || !remarksModal.text.trim()) return;
              setRemarksModal((p) => ({ ...p, loading: true }));
              try {
                const lid = remarksModal.lead.id || remarksModal.lead._id;
                const res = await api.post(`/sales-funnel/leads/${lid}/remarks`, {
                  notes: remarksModal.text.trim(),
                });
                const updatedLead = res.data?.lead || res.data?.data;
                if (updatedLead) {
                  setLeads((prev) =>
                    prev.map((item) => ((item.id || item._id) === lid ? updatedLead : item))
                  );
                }
                showToast("Remark saved with user & stage history.");
                setRemarksModal((p) => ({
                  ...p,
                  lead: updatedLead || p.lead,
                  text: "",
                  loading: false,
                }));
              } catch (err) {
                showToast(err.response?.data?.message || "Failed to save remark.", "error");
                setRemarksModal((p) => ({ ...p, loading: false }));
              }
            }}
            style={{ ...styles.modalCard, maxWidth: 560, width: "94%" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={styles.modalTitle}>Remarks — {remarksModal.lead?.name}</h3>
              <button
                type="button"
                onClick={() => setRemarksModal({ open: false, lead: null, text: "", loading: false })}
                style={{ border: "none", background: "none", fontSize: 18, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
            <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: 4 }}>
              Current Status:{" "}
              <strong>
                {STAGES.find((s) => s.key === remarksModal.lead?.status)?.label || remarksModal.lead?.status}
              </strong>
            </div>
            <textarea
              rows={3}
              required
              placeholder="Add new remark / discussion note..."
              value={remarksModal.text}
              onChange={(e) => setRemarksModal((p) => ({ ...p, text: e.target.value }))}
              style={styles.input}
            />
            <div style={styles.modalFooter}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRemarksModal({ open: false, lead: null, text: "", loading: false })}
              >
                Close
              </button>
              <button type="submit" className="btn btn-primary" disabled={remarksModal.loading}>
                {remarksModal.loading ? "Saving..." : "Add Remark"}
              </button>
            </div>

            <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${colors.border}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
                Remarks History ({remarksModal.lead?.remarksHistory?.length || 0})
              </div>
              {(!remarksModal.lead?.remarksHistory || remarksModal.lead.remarksHistory.length === 0) ? (
                <div style={{ fontSize: 12, color: colors.textMuted, padding: "8px 0" }}>
                  No remarks recorded yet.
                </div>
              ) : (
                <div style={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                  {remarksModal.lead.remarksHistory.map((h, idx) => (
                    <div
                      key={h.id || idx}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        background: "#FFFDF7",
                        border: `1px solid ${colors.border}`,
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <strong style={{ color: "#0F172A" }}>{h.changedBy || "Team Member"}</strong>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "#8A6D1B",
                            background: "#FEF9EC",
                            border: "1px solid #E5D4A0",
                            padding: "2px 8px",
                            borderRadius: 999,
                          }}
                        >
                          {STAGES.find((s) => s.key === h.toStage)?.label || h.toStage}
                        </span>
                      </div>
                      <div style={{ color: "#334155", marginTop: 4 }}>{h.notes || "—"}</div>
                      <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 3 }}>
                        {h.createdAt ? new Date(h.createdAt).toLocaleString("en-IN") : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      {/* Assign Lead Modal (Super Admin Only) */}
      {isSuper && assignModal.open && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleAssignLead} style={{ ...styles.modalCard, maxWidth: 520, width: "94%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={styles.modalTitle}>Assign Lead — {assignModal.lead?.name}</h3>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#8A6D1B", background: "#FEF9EC", border: "1px solid #E5D4A0", borderRadius: 999, padding: "2px 10px" }}>
                {assignModal.assignedToIds.length} selected
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: colors.textMuted, margin: "0 0 8px 0" }}>
              Select one or multiple team members to assign this lead to. Every selected employee will see this lead in their Sales Funnel.
            </p>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <input
                type="text"
                placeholder="Search employee by name or role..."
                value={assignModal.search || ""}
                onChange={(e) => setAssignModal((p) => ({ ...p, search: e.target.value }))}
                style={{ ...styles.input, flex: 1 }}
              />
              {assignModal.assignedToIds.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={styles.smBtn}
                  onClick={() => setAssignModal((p) => ({ ...p, assignedToIds: [] }))}
                >
                  Clear All
                </button>
              )}
            </div>
            <div style={{ maxHeight: 240, overflowY: "auto", border: `1px solid ${colors.border}`, borderRadius: 10, padding: 6, background: "#FFFDF7" }}>
              {employees
                .filter((emp) => {
                  const q = String(assignModal.search || "").trim().toLowerCase();
                  if (!q) return true;
                  return (
                    String(emp.fullName || "").toLowerCase().includes(q) ||
                    String(emp.role || "").toLowerCase().includes(q) ||
                    String(emp.designation || "").toLowerCase().includes(q)
                  );
                })
                .map((emp) => {
                  const checked = assignModal.assignedToIds.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "7px 10px",
                        borderRadius: 8,
                        cursor: "pointer",
                        background: checked ? "#FEF3C7" : "transparent",
                        marginBottom: 2,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const isChecked = e.target.checked;
                            setAssignModal((p) => ({
                              ...p,
                              assignedToIds: isChecked
                                ? [...new Set([...p.assignedToIds, emp.id])]
                                : p.assignedToIds.filter((id) => id !== emp.id),
                            }));
                          }}
                        />
                        <span>
                          <strong>{emp.fullName}</strong>
                          {emp.role ? ` — ${emp.role}` : ""}
                          {emp.designation ? ` (${emp.designation})` : ""}
                        </span>
                      </span>
                      {emp.email && checked && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={styles.xsBtn}
                          onClick={(ev) => {
                            ev.preventDefault();
                            const accessLink = `${window.location.origin}/admin/login?invite=${btoa(emp.email)}&redirect=/admin/sales-funnel`;
                            navigator.clipboard?.writeText(accessLink);
                            showToast(`Access link copied for ${emp.fullName}.`);
                          }}
                        >
                          Copy Link
                        </button>
                      )}
                    </label>
                  );
                })}
            </div>
            <div style={styles.modalFooter}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAssignModal({ open: false, lead: null, assignedToIds: [], search: "", loading: false })}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={assignModal.loading}>
                {assignModal.loading ? "Saving..." : "Save Assignment"}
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
