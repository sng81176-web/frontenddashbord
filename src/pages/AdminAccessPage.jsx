import { useEffect, useMemo, useDeferredValue, useState } from "react";
import { getSharedSocket } from "../services/socket";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import AdminAppLayout from "../admin/layouts/AdminAppLayout";
import api, { SOCKET_URL } from "../services/api";

const GRANULAR_MODULES = [
  { key: "dashboard", label: "Dashboard", actions: ["view"] },
  {
    key: "crm_leads",
    label: "Sales Funnel",
    actions: ["view", "create", "edit", "delete", "assign"],
  },
  {
    key: "projects",
    label: "Design In Progress (DIP)",
    actions: ["view", "create", "edit", "delete", "approve"],
  },
  {
    key: "sites",
    label: "Projects Management",
    actions: ["view", "create", "edit", "delete", "export"],
  },
  {
    key: "quotations",
    label: "Quotations",
    actions: ["view", "create", "edit", "delete", "export"],
  },
  {
    key: "tasks",
    label: "Tasks",
    actions: ["view", "create", "edit", "delete", "assign"],
  },
  {
    key: "employees",
    label: "Employees",
    actions: ["view", "create", "edit", "delete"],
  },
  {
    key: "attendance",
    label: "Attendance",
    actions: ["view", "create", "edit", "delete", "export"],
  },
  {
    key: "offer_letters",
    label: "Offer Letters",
    actions: ["view", "create", "edit", "delete", "export"],
  },
  {
    key: "transactions",
    label: "Expenses",
    actions: ["view", "create", "edit", "delete", "export"],
  },
  { key: "reports", label: "Reports", actions: ["view", "export"] },
  { key: "profile", label: "Settings", actions: ["view", "edit"] },
];

const getRoleLoginPath = (role = "") => {
  const r = String(role || "").toUpperCase();
  if (r === "SUPER_ADMIN") return "/super-admin/login";
  if (r === "DESIGNER") return "/designer/login";
  if (r === "SUPERVISOR") return "/supervisor/login";
  if (r === "SALES") return "/sales/login";
  return "/admin/login";
};

const generateStrongPassword = () =>
  `Aru#${Math.random().toString(36).slice(-6).toUpperCase()}9!`;

const getDefaultFullPermissions = () => {
  const p = {};
  GRANULAR_MODULES.forEach((mod) => {
    p[mod.key] = {};
    mod.actions.forEach((act) => {
      p[mod.key][act] = true;
    });
  });
  return p;
};

const getDefaultViewOnlyPermissions = () => {
  const p = {};
  GRANULAR_MODULES.forEach((mod) => {
    p[mod.key] = {};
    mod.actions.forEach((act) => {
      p[mod.key][act] = act === "view";
    });
  });
  return p;
};

export default function AdminAccessPage() {
  const { user, isSuperAdmin } = useAuth();
  const userRole = (user?.role || "").toUpperCase();
  const isAdminUser =
    isSuperAdmin || userRole === "ADMIN" || userRole.includes("ADMIN");

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [adminLink, setAdminLink] = useState("");
  const [createdCredentials, setCreatedCredentials] = useState(null);

  // Modals state
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [viewUser, setViewUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [resetPassUser, setResetPassUser] = useState(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState(null);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [newPassword, setNewPassword] = useState("");
  const [modalError, setModalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [adminForm, setAdminForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "ADMIN",
    department: "Administration",
    designation: "System Administrator",
    isAdminPanelEnabled: true,
    permissions: getDefaultFullPermissions(),
  });

  const fetchAdminUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/employees");
      const allUsers = res.data.employees || res.data.data || [];
      setUsers(allUsers);
    } catch {
      setError("Failed to fetch admin users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdminUser) {
      fetchAdminUsers();

      let socket;
      const handleUpdate = () => fetchAdminUsers();
      try {
        socket = getSharedSocket();
        socket.on("user_registered", handleUpdate);
        socket.on("dashboard_updated", handleUpdate);
        socket.on("employee_updated", handleUpdate);
      } catch (err) {
        console.warn("Socket connection error on AdminAccessPage:", err);
      }

      return () => {
        if (socket) {
          socket.off("user_registered", handleUpdate);
          socket.off("dashboard_updated", handleUpdate);
          socket.off("employee_updated", handleUpdate);
        }
      };
    }
  }, [isAdminUser]);

  if (!isAdminUser) {
    return (
      <AdminAppLayout title="Admin Access Control">
        <div style={{ padding: 40, textAlign: "center" }}>
          <h2 style={{ color: "#A77B16", fontWeight: 800 }}>
            Access Restricted
          </h2>
          <p
            style={{
              color: "#64748b",
              fontSize: 14,
              maxWidth: 480,
              margin: "8px auto 0",
            }}
          >
            This page is restricted to Administrator accounts.
          </p>
        </div>
        {/* ── MODAL: VIEW USER DETAILS ─────────────────────────── */}
      {viewUser && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: 560 }}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                User Details — {viewUser.name || viewUser.fullName}
              </h3>
              <button
                type="button"
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#64748b" }}
                onClick={() => setViewUser(null)}
              >
                ✕
              </button>
            </div>
            <div style={{ ...styles.modalBody, fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Full Name:</strong> {viewUser.name || viewUser.fullName}</div>
              <div><strong>Email:</strong> {viewUser.email || "—"}</div>
              <div><strong>Mobile:</strong> {viewUser.phone || "—"}</div>
              <div><strong>Role:</strong> {viewUser.role || "EMPLOYEE"}</div>
              <div><strong>Account Status:</strong> {viewUser.status || "ACTIVE"}</div>
              <div>
                <strong>Login Portal URL:</strong>{" "}
                {viewUser.email
                  ? `${window.location.origin}${getRoleLoginPath(viewUser.role)}?invite=${btoa(viewUser.email)}`
                  : `${window.location.origin}${getRoleLoginPath(viewUser.role)}`}
              </div>
              <div style={{ marginTop: 10 }}>
                <strong>Assigned Module Permissions:</strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {GRANULAR_MODULES.filter((m) => {
                    const p = viewUser.permissions?.[m.key];
                    return typeof p === "boolean" ? p : p?.view === true;
                  }).map((m) => (
                    <span
                      key={m.key}
                      style={{
                        padding: "3px 8px",
                        borderRadius: 6,
                        background: "#FFFDF7",
                        border: "1px solid #E9E1D0",
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: "#8A6D1B",
                      }}
                    >
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setViewUser(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminAppLayout>
    );
  }

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!adminForm.name.trim() || !adminForm.email.trim()) {
      setModalError("Name and email are required.");
      return;
    }

    const finalPassword = adminForm.password.trim() || generateStrongPassword();
    setModalError("");
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.post("/employees", { ...adminForm, password: finalPassword });
      const creds = res.data?.credentials || {
        email: adminForm.email.trim(),
        password: finalPassword,
        role: adminForm.role,
      };
      const loginPath = getRoleLoginPath(creds.role || adminForm.role);
      const url = `${window.location.origin}${loginPath}?invite=${btoa(creds.email)}`;

      setSuccess(`Account for ${adminForm.name} (${creds.role}) created successfully!`);
      setCreatedCredentials({
        name: adminForm.name.trim(),
        email: creds.email,
        password: creds.password,
        role: creds.role,
        loginUrl: url,
      });
      if (adminForm.isAdminPanelEnabled) {
        setAdminLink(url);
      } else {
        setAdminLink("");
      }
      setShowAddAdminModal(false);
      setAdminForm({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: "ADMIN",
        department: "Administration",
        designation: "System Administrator",
        isAdminPanelEnabled: true,
        permissions: getDefaultFullPermissions(),
      });
      fetchAdminUsers();
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Failed to create user account. Please use a stronger password (e.g. Aru@123).",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser || submitting) return;
    setModalError("");
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const payload = {
        name: editingUser.name,
        email: editingUser.email,
        phone: editingUser.phone,
        role: editingUser.role,
        department: editingUser.department,
        designation: editingUser.designation,
        status: editingUser.status,
        isAdminPanelEnabled: editingUser.isAdminPanelEnabled,
        permissions: editingUser.permissions,
      };
      await api.put(`/employees/${editingUser._id}`, payload);
      setSuccess(`Updated permissions & account for ${editingUser.name}.`);
      setEditingUser(null);
      fetchAdminUsers();
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Failed to update user permissions.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetPassUser || !newPassword || newPassword.length < 6) {
      setModalError("Password must be at least 6 characters.");
      return;
    }
    setModalError("");
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api.patch(`/employees/${resetPassUser._id}/reset-password`, {
        password: newPassword,
      });
      setSuccess(`Password for ${resetPassUser.name} reset successfully!`);
      setResetPassUser(null);
      setNewPassword("");
      fetchAdminUsers();
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Failed to reset password. Please choose a stronger password (e.g. AruPass#2026).",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePanelAccess = async (userId, targetStatus) => {
    setError("");
    setSuccess("");
    try {
      await api.patch(`/employees/${userId}/panel-access`, {
        isAdminPanelEnabled: targetStatus,
      });
      setSuccess(
        `Admin Panel access updated to ${targetStatus ? "ENABLED" : "DISABLED"}.`,
      );
      fetchAdminUsers();
    } catch {
      setError("Failed to update Admin Panel access.");
    }
  };

  const handleToggleStatus = async (userId, targetStatus) => {
    setError("");
    setSuccess("");
    try {
      await api.patch(`/employees/${userId}/status`, { status: targetStatus });
      setSuccess(`Account status updated successfully.`);
      fetchAdminUsers();
    } catch {
      setError("Failed to update account status.");
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setError("");
    setSuccess("");
    try {
      await api.put(`/employees/${userId}`, { role: newRole });
      setSuccess("User role updated successfully.");
      fetchAdminUsers();
    } catch {
      setError("Failed to update user role.");
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!userId) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      try {
        await api.delete(`/employees/${userId}`);
      } catch (err) {
        if (err?.response?.status === 404) {
          await api.post(`/employees/${userId}/delete`);
        } else {
          throw err;
        }
      }
      setSuccess(`User account '${userName}' has been deleted successfully.`);
      setDeleteConfirmUser(null);
      fetchAdminUsers();
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Failed to delete user account.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const adminUsers = useMemo(() => {
    const q = (deferredSearchTerm || "").toLowerCase();
    return users.filter((u) => {
      const r = (u.role || "").toUpperCase();
      const isPanelAllowed =
        u.isAdminPanelEnabled === true ||
        r === "SUPER_ADMIN" ||
        u.email === "admin@aruhomessolution.com";

      if (activeFilter === "ADMIN_ACCESS_ONLY" && !isPanelAllowed) {
        return false;
      }
      if (
        activeFilter === "ADMINS_ONLY" &&
        r !== "ADMIN" &&
        r !== "SUPER_ADMIN"
      ) {
        return false;
      }
      if (
        activeFilter === "STAFF_ONLY" &&
        (r === "ADMIN" || r === "SUPER_ADMIN" || isPanelAllowed)
      ) {
        return false;
      }

      if (roleFilter !== "ALL" && r !== roleFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && String(u.status || "ACTIVE").toUpperCase() !== statusFilter) {
        return false;
      }

      if (!q) return true;
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.department?.toLowerCase().includes(q)
      );
    });
  }, [users, activeFilter, roleFilter, statusFilter, deferredSearchTerm]);

  const {
    totalAdminsOnly,
    totalDesigners,
    totalSupervisors,
    totalSales,
    totalActiveUsers,
    totalInactiveUsers,
  } = useMemo(() => {
    let admins = 0;
    let designers = 0;
    let supervisors = 0;
    let sales = 0;
    let active = 0;
    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      const r = (u.role || "").toUpperCase();
      if (r === "ADMIN") admins++;
      else if (r === "DESIGNER") designers++;
      else if (r === "SUPERVISOR") supervisors++;
      else if (r === "SALES") sales++;
      if (String(u.status || "ACTIVE").toUpperCase() === "ACTIVE") active++;
    }
    return {
      totalAdminsOnly: admins,
      totalDesigners: designers,
      totalSupervisors: supervisors,
      totalSales: sales,
      totalActiveUsers: active,
      totalInactiveUsers: users.length - active,
    };
  }, [users]);

  const getRoleBadge = (role) => {
    const r = (role || "").toUpperCase();
    if (r === "SUPER_ADMIN")
      return { bg: "#f3e8ff", color: "#6d28d9", label: "SUPER ADMIN" };
    if (r === "ADMIN")
      return { bg: "#e0f2fe", color: "#C49A32", label: "ADMIN" };
    if (r === "SALES")
      return { bg: "#fef3c7", color: "#d97706", label: "SALES" };
    if (r === "MANAGER")
      return { bg: "#d1fae5", color: "#A77B16", label: "MANAGER" };
    return { bg: "#f1f5f9", color: "#475569", label: r || "STAFF" };
  };

  const renderPermissionGrid = (permissionsObj, setPermissionsFn) => {
    return (
      <div
        style={{
          marginTop: 16,
          padding: 18,
          background: "#f8fafc",
          borderRadius: 12,
          border: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <label
            style={{
              fontSize: 14,
              fontWeight: 800,
              color: "#0f172a",
              margin: 0,
            }}
          >
            Granular Module Action Permissions
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              style={{
                fontSize: 12,
                padding: "4px 12px",
                background: "#e0f2fe",
                color: "#C49A32",
                border: "none",
                borderRadius: 16,
                cursor: "pointer",
                fontWeight: 700,
              }}
              onClick={() => setPermissionsFn(getDefaultFullPermissions())}
            >
              Full Access
            </button>
            <button
              type="button"
              style={{
                fontSize: 12,
                padding: "4px 12px",
                background: "#fef3c7",
                color: "#b45309",
                border: "none",
                borderRadius: 16,
                cursor: "pointer",
                fontWeight: 700,
              }}
              onClick={() => setPermissionsFn(getDefaultViewOnlyPermissions())}
            >
              View Only
            </button>
            <button
              type="button"
              style={{
                fontSize: 12,
                padding: "4px 12px",
                background: "#f1f5f9",
                color: "#475569",
                border: "none",
                borderRadius: 16,
                cursor: "pointer",
                fontWeight: 700,
              }}
              onClick={() => {
                const empty = {};
                GRANULAR_MODULES.forEach((m) => {
                  empty[m.key] = {};
                  m.actions.forEach((a) => {
                    empty[m.key][a] = false;
                  });
                });
                setPermissionsFn(empty);
              }}
            >
              Clear All
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 12,
          }}
        >
          {GRANULAR_MODULES.map((mod) => (
            <div
              key={mod.key}
              style={{
                padding: 14,
                background: "#ffffff",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                boxShadow: "0 1px 2px rgba(0,0,0,0.02)",
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 13,
                  color: "#0f172a",
                  marginBottom: 8,
                }}
              >
                {mod.label}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                {mod.actions.map((action) => {
                  const currentVal =
                    typeof permissionsObj?.[mod.key] === "boolean"
                      ? permissionsObj[mod.key]
                      : !!permissionsObj?.[mod.key]?.[action];

                  return (
                    <label
                      key={action}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11,
                        cursor: "pointer",
                        color: "#475569",
                      }}
                    >
                      <input
                        type="checkbox"
                        style={{
                          width: 14,
                          height: 14,
                          accentColor: "#0f172a",
                          cursor: "pointer",
                        }}
                        checked={currentVal}
                        onChange={(e) => {
                          const nextPerms = { ...permissionsObj };
                          if (typeof nextPerms[mod.key] !== "object") {
                            nextPerms[mod.key] = {};
                          }
                          nextPerms[mod.key] = {
                            ...nextPerms[mod.key],
                            [action]: e.target.checked,
                          };
                          setPermissionsFn(nextPerms);
                        }}
                      />
                      <span
                        style={{
                          textTransform: "uppercase",
                          fontWeight: 700,
                          marginTop: 1,
                        }}
                      >
                        {action}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <AdminAppLayout title="Admin Access Control">
      {/* ── Banner ───────────────────────────────────────────── */}
      <div style={styles.banner}>
        <div>
          <h2 style={styles.bannerTitle}>
            Admin Access & Credentials Management
          </h2>
          <p style={styles.bannerSub}>
            Manage administrator accounts, temporary login passwords, panel
            access, and granular module permissions (VIEW, CREATE, EDIT, DELETE,
            ASSIGN, EXPORT).
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setModalError("");
            setShowAddAdminModal(true);
          }}
        >
          Create New Admin / User
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {success}
        </div>
      )}
      {adminLink && (
        <div
          className="alert alert-info"
          style={{
            marginBottom: 16,
            background: "#e0f2fe",
            color: "#0369a1",
            padding: 16,
            borderRadius: 8,
            border: "1px solid #bae6fd",
          }}
        >
          <strong>Login Access Link:</strong>
          <br />
          Provide this link to the user to log in securely:
          <br />
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            <a
              href={adminLink}
              target="_blank"
              rel="noreferrer"
              style={{
                color: "#C49A32",
                fontWeight: "bold",
                textDecoration: "underline",
              }}
            >
              {adminLink}
            </a>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: "4px 10px", fontSize: 11, cursor: "pointer" }}
              onClick={() => {
                navigator.clipboard?.writeText(adminLink);
                setSuccess("Login access link copied to clipboard!");
              }}
            >
              Copy Link
            </button>
          </div>
        </div>
      )}

      {createdCredentials && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            padding: 16,
            background: "#FFFDF7",
            border: "1.5px solid #C49A32",
            borderRadius: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <strong style={{ fontSize: 14, color: "#8A6D1B" }}>
              Generated Login Credentials — {createdCredentials.name} ({createdCredentials.role})
            </strong>
            <button
              type="button"
              onClick={() => setCreatedCredentials(null)}
              style={{ border: "none", background: "none", cursor: "pointer", fontWeight: 700, color: "#64748b" }}
            >
              ✕
            </button>
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.7, color: "#1e293b" }}>
            <div><strong>Email:</strong> {createdCredentials.email}</div>
            <div><strong>Password:</strong> <code>{createdCredentials.password}</code></div>
            <div>
              <strong>Login URL:</strong>{" "}
              <a href={createdCredentials.loginUrl} target="_blank" rel="noreferrer" style={{ color: "#A77B16", fontWeight: 700 }}>
                {createdCredentials.loginUrl}
              </a>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "5px 12px", fontSize: 12 }}
              onClick={() => {
                const txt = `Role: ${createdCredentials.role}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nLogin URL: ${createdCredentials.loginUrl}`;
                navigator.clipboard?.writeText(txt);
                setSuccess("Credentials copied to clipboard!");
              }}
            >
              Copy Credentials
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: "5px 12px", fontSize: 12 }}
              onClick={() => {
                navigator.clipboard?.writeText(createdCredentials.loginUrl);
                setSuccess("Login URL copied to clipboard!");
              }}
            >
              Copy Login Link
            </button>
          </div>
        </div>
      )}

      {/* ── Role Login Portals Quick-Bar ─────────────────────── */}
      <div
        className="card"
        style={{
          padding: "12px 16px",
          marginBottom: 16,
          background: "#FFFDF7",
          border: "1px solid #E9E1D0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <span style={{ fontSize: 12.5, fontWeight: 800, color: "#8A6D1B" }}>
          Role Login Portals:
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { label: "Admin", path: "/admin/login" },
            { label: "Designer", path: "/designer/login" },
            { label: "Supervisor", path: "/supervisor/login" },
            { label: "Sales", path: "/sales/login" },
          ].map((p) => {
            const fullUrl = `${window.location.origin}${p.path}`;
            return (
              <div
                key={p.path}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px",
                  borderRadius: 8,
                  background: "#FFFFFF",
                  border: "1px solid #E9E1D0",
                  fontSize: 12,
                }}
              >
                <a
                  href={fullUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontWeight: 700, color: "#292929", textDecoration: "none" }}
                >
                  {p.label} ({p.path})
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: "2px 8px", fontSize: 11, cursor: "pointer" }}
                  onClick={() => {
                    navigator.clipboard?.writeText(fullUrl);
                    setSuccess(`${p.label} login link copied: ${fullUrl}`);
                  }}
                >
                  Copy
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── KPI Grid ─────────────────────────────────────────── */}
      <div style={styles.kpiGrid}>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #A77B16", background: "#FFFDF7" }}>
          <div style={styles.kpiLabel}>Total Users</div>
          <div style={{ ...styles.kpiVal, color: "#8A6D1B" }}>{users.length}</div>
          <div style={styles.kpiSub}>Active: {totalActiveUsers} · Inactive: {totalInactiveUsers}</div>
        </div>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #C49A32", background: "#f0f9ff" }}>
          <div style={styles.kpiLabel}>Total Admins</div>
          <div style={{ ...styles.kpiVal, color: "#0369a1" }}>{totalAdminsOnly}</div>
          <div style={styles.kpiSub}>Admin Portal (/admin/login)</div>
        </div>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #7c3aed", background: "#f5f3ff" }}>
          <div style={styles.kpiLabel}>Total Designers</div>
          <div style={{ ...styles.kpiVal, color: "#6d28d9" }}>{totalDesigners}</div>
          <div style={styles.kpiSub}>Designer Portal (/designer/login)</div>
        </div>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #0284c7", background: "#e0f2fe" }}>
          <div style={styles.kpiLabel}>Total Supervisors</div>
          <div style={{ ...styles.kpiVal, color: "#0369a1" }}>{totalSupervisors}</div>
          <div style={styles.kpiSub}>Supervisor Portal (/supervisor/login)</div>
        </div>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #d97706", background: "#fffbeb" }}>
          <div style={styles.kpiLabel}>Total Sales</div>
          <div style={{ ...styles.kpiVal, color: "#d97706" }}>{totalSales}</div>
          <div style={styles.kpiSub}>Sales Portal (/sales/login)</div>
        </div>
        <div className="card" style={{ padding: 14, borderLeft: "4px solid #16a34a", background: "#ecfdf5" }}>
          <div style={styles.kpiLabel}>Active / Inactive</div>
          <div style={{ ...styles.kpiVal, color: "#047857" }}>{totalActiveUsers} / {totalInactiveUsers}</div>
          <div style={styles.kpiSub}>Account status overview</div>
        </div>
      </div>

      {/* ── Admin Users Management Table ─────────────────────── */}
      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
              Admin Accounts & Access Control
            </h3>
            <div
              style={{
                display: "flex",
                gap: 6,
                marginTop: 8,
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                style={{
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  cursor: "pointer",
                  fontWeight: 700,
                  background: activeFilter === "ALL" ? "#0f172a" : "#f8fafc",
                  color: activeFilter === "ALL" ? "#ffffff" : "#475569",
                }}
                onClick={() => setActiveFilter("ALL")}
              >
                All Registered ({users.length})
              </button>
              <button
                type="button"
                style={{
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #a7f3d0",
                  cursor: "pointer",
                  fontWeight: 700,
                  background:
                    activeFilter === "ADMIN_ACCESS_ONLY"
                      ? "#047857"
                      : "#ecfdf5",
                  color:
                    activeFilter === "ADMIN_ACCESS_ONLY"
                      ? "#ffffff"
                      : "#047857",
                }}
                onClick={() => setActiveFilter("ADMIN_ACCESS_ONLY")}
              >
                Admin Access Allowed Only
              </button>
              <button
                type="button"
                style={{
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #bae6fd",
                  cursor: "pointer",
                  fontWeight: 700,
                  background:
                    activeFilter === "ADMINS_ONLY" ? "#C49A32" : "#f0f9ff",
                  color: activeFilter === "ADMINS_ONLY" ? "#ffffff" : "#0369a1",
                }}
                onClick={() => setActiveFilter("ADMINS_ONLY")}
              >
                Admins Only ({totalAdminsOnly})
              </button>
              <button
                type="button"
                style={{
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #e2e8f0",
                  cursor: "pointer",
                  fontWeight: 700,
                  background:
                    activeFilter === "STAFF_ONLY" ? "#475569" : "#f1f5f9",
                  color: activeFilter === "STAFF_ONLY" ? "#ffffff" : "#475569",
                }}
                onClick={() => setActiveFilter("STAFF_ONLY")}
              >
                General Staff
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select
              className="form-control"
              style={{ width: 150 }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="DESIGNER">Designer</option>
              <option value="SUPERVISOR">Supervisor</option>
              <option value="SALES">Sales</option>
            </select>
            <select
              className="form-control"
              style={{ width: 140 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <div style={{ width: 240 }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13,
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "#f8fafc",
                    textAlign: "left",
                    color: "#475569",
                    fontWeight: 700,
                    borderBottom: "2px solid #e2e8f0",
                  }}
                >
                  <th style={{ padding: "10px 12px" }}>Name / Designation</th>
                  <th style={{ padding: "10px 12px" }}>
                    Email / Login Username
                  </th>
                  <th style={{ padding: "10px 12px" }}>Role</th>
                  <th style={{ padding: "10px 12px" }}>Admin Panel Access</th>
                  <th style={{ padding: "10px 12px" }}>Account Status</th>
                  <th
                    style={{
                      padding: "10px 12px",
                      textAlign: "right",
                      minWidth: 320,
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((u) => {
                  const badge = getRoleBadge(u.role);
                  const isPanelEnabled = u.isAdminPanelEnabled !== false;
                  const isActive = u.status === "ACTIVE";
                  const isPrimarySuperAdmin =
                    u.role === "SUPER_ADMIN" ||
                    u.email === "admin@aruhomesolution.com";

                  return (
                    <tr
                      key={u._id}
                      style={{ borderBottom: "1px solid #f1f5f9" }}
                    >
                      <td
                        style={{
                          padding: "12px",
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        {u.name || u.fullName}
                        <br />
                        <span
                          style={{
                            fontSize: 11,
                            color: "#64748b",
                            fontWeight: 400,
                          }}
                        >
                          {u.designation || "Staff"}
                        </span>
                      </td>
                      <td style={{ padding: "12px", color: "#475569" }}>
                        {u.email} <br />
                        <span style={{ fontSize: 11, color: "#94a3b8" }}>
                          {u.phone || "No phone"}
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <select
                          className="form-control"
                          style={{
                            width: 115,
                            padding: "3px 6px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                          value={u.role || "EMPLOYEE"}
                          onChange={(e) =>
                            handleRoleChange(u._id, e.target.value)
                          }
                        >
                          <option value="ADMIN">Admin</option>
                          <option value="DESIGNER">Designer</option>
                          <option value="SUPERVISOR">Supervisor</option>
                          <option value="SALES">Sales</option>
                        </select>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <select
                          className="form-control"
                          style={{
                            width: 175,
                            padding: "3px 6px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                            background: isPanelEnabled ? "#ecfdf5" : "#fef2f2",
                            color: isPanelEnabled ? "#047857" : "#b91c1c",
                            borderColor: isPanelEnabled ? "#a7f3d0" : "#fecaca",
                          }}
                          value={isPanelEnabled ? "true" : "false"}
                          onChange={(e) =>
                            handleTogglePanelAccess(
                              u._id,
                              e.target.value === "true",
                            )
                          }
                        >
                          <option value="true">ENABLED (LOGIN ALLOWED)</option>
                          <option value="false">
                            DISABLED (LOGIN BLOCKED)
                          </option>
                        </select>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <select
                          className="form-control"
                          style={{
                            width: 105,
                            padding: "3px 6px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                            background: isActive ? "#e0f2fe" : "#fef2f2",
                            color: isActive ? "#0369a1" : "#b91c1c",
                            borderColor: isActive ? "#bae6fd" : "#fecaca",
                          }}
                          value={u.status || "ACTIVE"}
                          onChange={(e) =>
                            handleToggleStatus(u._id, e.target.value)
                          }
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            justifyContent: "flex-end",
                            alignItems: "center",
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{
                              padding: "4px 10px",
                              fontSize: 11,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => setViewUser(u)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{
                              padding: "4px 10px",
                              fontSize: 11,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => {
                              setModalError("");
                              setEditingUser({
                                _id: u._id,
                                name: u.name || u.fullName || "",
                                email: u.email || "",
                                phone: u.phone || "",
                                role: u.role || "EMPLOYEE",
                                department: u.department || "",
                                designation: u.designation || "",
                                status: u.status || "ACTIVE",
                                isAdminPanelEnabled:
                                  u.isAdminPanelEnabled !== false,
                                permissions: u.permissions
                                  ? {
                                      ...u.permissions,
                                      quotations:
                                        u.permissions.quotations ||
                                        u.permissions.quotation ||
                                        undefined,
                                    }
                                  : getDefaultFullPermissions(),
                              });
                            }}
                          >
                            Edit Access
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{
                              padding: "4px 10px",
                              fontSize: 11,
                              color: "#6d28d9",
                              borderColor: "#ddd6fe",
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => {
                              setModalError("");
                              setNewPassword("");
                              setResetPassUser(u);
                            }}
                          >
                            Reset Pass
                          </button>

                          {isPanelEnabled && u.email && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{
                                padding: "4px 10px",
                                fontSize: 11,
                                color: "#0369a1",
                                borderColor: "#bae6fd",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                background: "#f0f9ff",
                              }}
                              onClick={() => {
                                const loginPath = getRoleLoginPath(u.role);
                                const url = `${window.location.origin}${loginPath}?invite=${btoa(u.email)}`;
                                navigator.clipboard?.writeText(url);
                                setAdminLink(url);
                                setSuccess(`Login access link copied for ${u.name || u.fullName || u.email}!`);
                              }}
                            >
                              Copy Link
                            </button>
                          )}
                          {!isPrimarySuperAdmin && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{
                                padding: "4px 10px",
                                fontSize: 11,
                                color: "#dc2626",
                                borderColor: "#fecaca",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                background: "#fff5f5",
                              }}
                              onClick={() => {
                                setModalError("");
                                setDeleteConfirmUser(u);
                              }}
                            >
                              🗑️ Remove
                            </button>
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

      {/* ── MODAL: CREATE NEW ADMIN ───────────────────────────── */}
      {showAddAdminModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                Create New Admin / User Account
              </h3>
              <button
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                }}
                onClick={() => setShowAddAdminModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAdmin}>
              <div style={styles.modalBody}>
                {modalError && (
                  <div
                    className="alert alert-error"
                    style={{ marginBottom: 12 }}
                  >
                    ⚠️ {modalError}
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={styles.label}>Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="e.g. System Administrator"
                      value={adminForm.name}
                      onChange={(e) =>
                        setAdminForm({ ...adminForm, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label style={styles.label}>Login Email / Username *</label>
                    <input
                      type="email"
                      className="form-control"
                      required
                      placeholder="admin@aruhomesolution.com"
                      value={adminForm.email}
                      onChange={(e) =>
                        setAdminForm({ ...adminForm, email: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={styles.label}>Password (leave blank to auto-generate)</label>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Auto-generated if empty"
                        value={adminForm.password}
                        onChange={(e) =>
                          setAdminForm({ ...adminForm, password: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ whiteSpace: "nowrap", fontSize: 11, padding: "4px 10px" }}
                        onClick={() =>
                          setAdminForm({ ...adminForm, password: generateStrongPassword() })
                        }
                      >
                        Auto-Generate
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={styles.label}>Phone Number</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="+91 98765 43210"
                      value={adminForm.phone}
                      onChange={(e) =>
                        setAdminForm({ ...adminForm, phone: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={styles.label}>Access Level / Role</label>
                    <select
                      className="form-control"
                      value={adminForm.role}
                      onChange={(e) =>
                        setAdminForm({ ...adminForm, role: e.target.value })
                      }
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="DESIGNER">Designer</option>
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="SALES">Sales</option>
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Account Status</label>
                    <select
                      className="form-control"
                      value={adminForm.status || "ACTIVE"}
                      onChange={(e) =>
                        setAdminForm({ ...adminForm, status: e.target.value })
                      }
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Admin Panel Access</label>
                    <select
                      className="form-control"
                      value={adminForm.isAdminPanelEnabled ? "true" : "false"}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          isAdminPanelEnabled: e.target.value === "true",
                        })
                      }
                    >
                      <option value="true">ENABLED (LOGIN ALLOWED)</option>
                      <option value="false">DISABLED (LOGIN BLOCKED)</option>
                    </select>
                  </div>
                </div>

                {renderPermissionGrid(adminForm.permissions, (nextP) => {
                  setAdminForm({ ...adminForm, permissions: nextP });
                })}
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => setShowAddAdminModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT ADMIN & PERMISSIONS ────────────────────── */}
      {editingUser && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                Edit Permissions: {editingUser.name}
              </h3>
              <button
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                }}
                onClick={() => setEditingUser(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateUser}>
              <div style={styles.modalBody}>
                {modalError && (
                  <div
                    className="alert alert-error"
                    style={{ marginBottom: 12 }}
                  >
                    ⚠️ {modalError}
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={styles.label}>Full Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editingUser.name || ""}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label style={styles.label}>Email / Username</label>
                    <input
                      type="email"
                      className="form-control"
                      value={editingUser.email || ""}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          email: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={styles.label}>Role</label>
                    <select
                      className="form-control"
                      value={editingUser.role || "EMPLOYEE"}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, role: e.target.value })
                      }
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="DESIGNER">Designer</option>
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="SALES">Sales</option>
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Account Status</label>
                    <select
                      className="form-control"
                      value={editingUser.status || "ACTIVE"}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          status: e.target.value,
                        })
                      }
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Admin Panel Access</label>
                    <select
                      className="form-control"
                      value={editingUser.isAdminPanelEnabled ? "true" : "false"}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          isAdminPanelEnabled: e.target.value === "true",
                        })
                      }
                    >
                      <option value="true">ENABLED (LOGIN ALLOWED)</option>
                      <option value="false">DISABLED (LOGIN BLOCKED)</option>
                    </select>
                  </div>
                </div>

                {renderPermissionGrid(editingUser.permissions, (nextP) => {
                  setEditingUser({ ...editingUser, permissions: nextP });
                })}
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: RESET PASSWORD ─────────────────────────────── */}
      {resetPassUser && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                Reset Password: {resetPassUser.name}
              </h3>
              <button
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                }}
                onClick={() => setResetPassUser(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit}>
              <div style={styles.modalBody}>
                {modalError && (
                  <div
                    className="alert alert-error"
                    style={{ marginBottom: 12 }}
                  >
                    ⚠️ {modalError}
                  </div>
                )}

                <p style={{ fontSize: 13, color: "#64748b", marginTop: 0 }}>
                  Enter a new temporary password for{" "}
                  <strong>{resetPassUser.email}</strong>. The password will be
                  stored securely using bcrypt hashing.
                </p>
                <div style={{ marginBottom: 12 }}>
                  <label style={styles.label}>New Password *</label>
                  <input
                    type="password"
                    className="form-control"
                    required
                    placeholder="Enter min 6 characters (e.g. AruPass#2026)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => setResetPassUser(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Updating..." : "Set New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── MODAL: DELETE CONFIRMATION ──────────────────────────── */}
      {deleteConfirmUser && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: 450 }}>
            <div style={styles.modalHeader}>
              <h3
                style={{
                  margin: 0,
                  fontSize: 18,
                  fontWeight: 800,
                  color: "#dc2626",
                }}
              >
                🗑️ Delete User Account
              </h3>
              <button
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                }}
                onClick={() => setDeleteConfirmUser(null)}
              >
                ✕
              </button>
            </div>

            <div style={styles.modalBody}>
              {modalError && (
                <div className="alert alert-error" style={{ marginBottom: 12 }}>
                  ⚠️ {modalError}
                </div>
              )}

              <p
                style={{
                  fontSize: 14,
                  color: "#1e293b",
                  marginTop: 0,
                  lineHeight: 1.5,
                }}
              >
                Are you sure you want to permanently delete the account for{" "}
                <strong>
                  {deleteConfirmUser.name || deleteConfirmUser.email}
                </strong>
                ?
              </p>
              <div
                style={{
                  padding: 12,
                  background: "#fff5f5",
                  borderRadius: 8,
                  border: "1px solid #fecaca",
                  fontSize: 12,
                  color: "#991b1b",
                }}
              >
                ⚠️ <strong>Warning:</strong> This will permanently delete the
                user credentials and permissions from the system database. This
                action cannot be undone.
              </div>
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => setDeleteConfirmUser(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                style={{
                  background: "#dc2626",
                  color: "#ffffff",
                  borderColor: "#b91c1c",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
                disabled={submitting}
                onClick={() =>
                  handleDeleteUser(
                    deleteConfirmUser._id,
                    deleteConfirmUser.name || deleteConfirmUser.email,
                  )
                }
              >
                {submitting ? "Deleting..." : "Permanently Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── MODAL: VIEW USER DETAILS ─────────────────────────── */}
      {viewUser && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: 560 }}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                User Details — {viewUser.name || viewUser.fullName}
              </h3>
              <button
                type="button"
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#64748b" }}
                onClick={() => setViewUser(null)}
              >
                ✕
              </button>
            </div>
            <div style={{ ...styles.modalBody, fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Full Name:</strong> {viewUser.name || viewUser.fullName}</div>
              <div><strong>Email:</strong> {viewUser.email || "—"}</div>
              <div><strong>Mobile:</strong> {viewUser.phone || "—"}</div>
              <div><strong>Role:</strong> {viewUser.role || "EMPLOYEE"}</div>
              <div><strong>Account Status:</strong> {viewUser.status || "ACTIVE"}</div>
              <div>
                <strong>Login Portal URL:</strong>{" "}
                {viewUser.email
                  ? `${window.location.origin}${getRoleLoginPath(viewUser.role)}?invite=${btoa(viewUser.email)}`
                  : `${window.location.origin}${getRoleLoginPath(viewUser.role)}`}
              </div>
              <div style={{ marginTop: 10 }}>
                <strong>Assigned Module Permissions:</strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {GRANULAR_MODULES.filter((m) => {
                    const p = viewUser.permissions?.[m.key];
                    return typeof p === "boolean" ? p : p?.view === true;
                  }).map((m) => (
                    <span
                      key={m.key}
                      style={{
                        padding: "3px 8px",
                        borderRadius: 6,
                        background: "#FFFDF7",
                        border: "1px solid #E9E1D0",
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: "#8A6D1B",
                      }}
                    >
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div style={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={() => setViewUser(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminAppLayout>
  );
}

const styles = {
  banner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    padding: "18px 22px",
    background: "#ffffff",
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
    flexWrap: "wrap",
    gap: 12,
  },
  bannerTitle: { fontSize: 20, fontWeight: 800, color: "#0f172a", margin: 0 },
  bannerSub: { fontSize: 13, color: "#64748b", margin: "4px 0 0 0" },

  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
    marginBottom: 20,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: 800,
    color: "#0f172a",
    marginTop: 4,
    marginBottom: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: "#64748b",
  },

  label: {
    fontSize: 12,
    fontWeight: 700,
    color: "#475569",
    marginBottom: 4,
    display: "block",
  },

  modalBackdrop: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    padding: 20,
  },
  modalCard: {
    background: "#ffffff",
    borderRadius: 16,
    width: "100%",
    maxWidth: 720,
    maxHeight: "90vh",
    overflowY: "auto",
    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
  },
  modalHeader: {
    padding: "16px 20px",
    borderBottom: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalBody: {
    padding: 20,
  },
  modalFooter: {
    padding: "14px 20px",
    borderTop: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    background: "#f8fafc",
  },
};
