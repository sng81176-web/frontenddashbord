import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

function EyeIcon({ visible }) {
  return visible ? (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#64748B"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#64748B"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

const PORTAL_META = {
  DESIGNER: {
    title: "Designer Portal",
    subtitle: "Sign in with your Designer credentials to access DIP & design workflows",
    label: "Designer Email / Phone / ID",
    defaultRoute: "/admin/dip",
  },
  SUPERVISOR: {
    title: "Supervisor Portal",
    subtitle: "Sign in with your Supervisor credentials to manage projects & sites",
    label: "Supervisor Email / Phone / ID",
    defaultRoute: "/admin/sites",
  },
  SALES: {
    title: "Sales Portal",
    subtitle: "Sign in with your Sales credentials to manage Sales Funnel & leads",
    label: "Sales Email / Phone / ID",
    defaultRoute: "/admin/sales-funnel",
  },
};

export default function AdminLoginPage({ portalRole = null }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const meta = portalRole ? PORTAL_META[portalRole] : null;

  const [email, setEmail] = useState(import.meta.env.DEV && !portalRole ? "admin@aruhomesolutions.com" : "");
  const [password, setPassword] = useState(import.meta.env.DEV && !portalRole ? "Admin@123" : "");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/health").catch(() => {});
    const params = new URLSearchParams(window.location.search);
    const invite = params.get("invite");
    if (invite) {
      try {
        setEmail(atob(invite));
      } catch (e) {
        // invalid base64
      }
    }
  }, []);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please provide both email and password.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const user = await login(email, password, "/admin/login");
      const role = (user?.role || "").toUpperCase();

      // Admin login validation
      if (role === "EMPLOYEE") {
        setError("Employee accounts are not permitted in this portal.");
        setLoading(false);
        return;
      }

      if (portalRole && role !== "SUPER_ADMIN" && role !== portalRole) {
        setError(`This login portal is restricted to ${portalRole} accounts.`);
        setLoading(false);
        return;
      }

      if (role !== "SUPER_ADMIN" && user?.isAdminPanelEnabled !== true) {
        setError(
          "Your account has not been authorized by Super Admin. Please contact Super Admin.",
        );
        setLoading(false);
        return;
      }

      if (user?.status !== "ACTIVE") {
        setError(
          "Your account has not been authorized by Super Admin. Please contact Super Admin.",
        );
        setLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const redirectParam = params.get("redirect");
      if (redirectParam && redirectParam.startsWith("/admin/")) {
        navigate(redirectParam);
        return;
      }

      if (role === "SUPER_ADMIN") {
        navigate("/super-admin/dashboard");
        return;
      }

      const perms = user?.permissions || {};
      const canView = (k) => {
        const mod = perms[k];
        if (mod === undefined) return true;
        if (typeof mod === "boolean") return mod;
        return mod?.view !== false;
      };

      const routePriority = [
        { key: "crm_leads", path: "/admin/sales-funnel" },
        { key: "projects", path: "/admin/dip" },
        { key: "sites", path: "/admin/sites" },
        { key: "quotations", path: "/admin/quotations" },
        { key: "quotation", path: "/admin/quotations" },
        { key: "tasks", path: "/admin/tasks" },
        { key: "employees", path: "/admin/employees" },
        { key: "attendance", path: "/admin/attendance" },
        { key: "offer_letters", path: "/admin/offer-letters" },
        { key: "transactions", path: "/admin/transactions" },
        { key: "reports", path: "/admin/reports" },
        { key: "profile", path: "/admin/settings" },
      ];

      const roleDefaults = {
        DESIGNER: "/admin/dip",
        SUPERVISOR: "/admin/sites",
        SALES: "/admin/sales-funnel",
      };
      if (roleDefaults[role] && routePriority.find((r) => r.path === roleDefaults[role] && canView(r.key))) {
        navigate(roleDefaults[role]);
        return;
      }

      if (canView("dashboard")) {
        navigate("/admin/dashboard");
        return;
      }

      const firstAllowed = routePriority.find((r) => canView(r.key));
      navigate(firstAllowed ? firstAllowed.path : "/admin/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Login failed. Please check credentials.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Background Image */}
      <div
        style={{
          ...styles.bgImage,
          backgroundImage: "url('/assets/interior-login-bg.jpg')",
          transform: "scale(1.03)",
        }}
      />

      {/* Light Overlay */}
      <div style={styles.overlay} />

      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.badge}>
            <img
              src="/company-logo.png?v=aru4"
              alt="ARU Home Solutions"
              style={{ width: 84, height: 84, objectFit: "contain", borderRadius: "50%" }}
            />
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: "#A77B16", textTransform: "uppercase", marginBottom: 4 }}>
            ARU Home Solutions
          </div>
          <h1 style={styles.title}>{meta ? meta.title : "Super Admin Portal"}</h1>
          <p style={styles.subtitle}>
            {meta ? meta.subtitle : "Sign in with your Super Admin credentials to access management controls"}
          </p>
        </div>

        {error && (
          <div style={styles.errorAlert}>
            <span>⚠️</span> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>{meta ? meta.label : "Super Admin Email / Phone / ID"}</label>
            <input
              type="text"
              placeholder="e.g. admin@aruhomesolutions.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  ...styles.input,
                  paddingRight: 42,
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#64748B",
                }}
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? "Authenticating..." : "Sign In to Dashboard"}
          </button>

          {/* Forgot Password link */}
          <div style={{ textAlign: "right", marginTop: -4 }}>
            <a
              href="/admin/forgot-password"
              style={{
                fontSize: 13,
                color: "#A77B16",
                textDecoration: "none",
                fontWeight: 600,
              }}
            >
              Forgot Password?
            </a>
          </div>
        </form>

        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: "1px solid #E2E8F0",
            textAlign: "center",
            fontSize: 12,
            color: "#64748B",
          }}
        >
          <div style={{ marginBottom: 6, fontWeight: 600 }}>Role Login Portals:</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            {[
              { label: "Super Admin / Admin", path: "/admin/login", roleKey: null },
              { label: "Designer", path: "/designer/login", roleKey: "DESIGNER" },
              { label: "Supervisor", path: "/supervisor/login", roleKey: "SUPERVISOR" },
              { label: "Sales", path: "/sales/login", roleKey: "SALES" },
            ].map((item) => {
              const isCurrent = (portalRole || null) === item.roleKey;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  style={{
                    color: isCurrent ? "#8A6D1B" : "#A77B16",
                    fontWeight: isCurrent ? 800 : 600,
                    textDecoration: isCurrent ? "underline" : "none",
                  }}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#FFFFFF",
    padding: 20,
    fontFamily: "'Inter', system-ui, sans-serif",
    position: "relative",
    overflow: "hidden",
  },
  bgImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    backgroundSize: "cover",
    backgroundPosition: "center",
    transition: "opacity 1.5s ease-in-out, transform 1.5s ease-in-out",
    zIndex: 1,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(248, 250, 252, 0.45)", // Semi-transparent overlay to reveal bg
    zIndex: 2,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    background: "#FFFFFF",
    border: "1px solid #E2E8F0",
    borderRadius: 24,
    padding: "40px 32px",
    boxShadow: "0 10px 40px rgba(0,0,0,0.08)",
    position: "relative",
    zIndex: 10,
  },
  header: {
    textAlign: "center",
    marginBottom: 28,
  },
  badge: {
    width: 84,
    height: 84,
    borderRadius: "50%",
    background: "transparent",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: 800,
    color: "#0F172A",
    margin: "0 0 6px 0",
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    margin: 0,
    lineHeight: 1.5,
  },
  errorAlert: {
    background: "#FEF2F2",
    border: "1px solid #FCA5A5",
    color: "#991B1B",
    padding: "12px 14px",
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 20,
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 18,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: 600,
    color: "#0F172A",
  },
  input: {
    padding: "11px 14px",
    borderRadius: 8,
    border: "1px solid #E2E8F0",
    background: "#F8FAFC",
    color: "#0F172A",
    fontSize: 14,
    outline: "none",
    transition: "all 0.2s",
  },
  button: {
    marginTop: 8,
    padding: "12px",
    borderRadius: 8,
    background: "linear-gradient(135deg, #A77B16 0%, #C49A32 100%)",
    color: "#FFFFFF",
    border: "none",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(159, 11, 34, 0.3)",
  },

  footer: {
    marginTop: 24,
    textAlign: "center",
    fontSize: 13,
    color: "#64748B",
  },
};
