import { useState, useEffect, useMemo, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Home,
  Users,
  FileText,
  Building2,
  MapPin,
  UserCheck,
  ShieldCheck,
  CalendarCheck,
  ClipboardList,
  FileSignature,
  Receipt,
  BarChart3,
  Settings,
  Headphones,
  Bell,
  ChevronDown,
  Menu,
  LogOut,
  User,
  Layers,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { ERP_THEME } from "../../constants/theme";

const { colors, shadows } = ERP_THEME;

const ADMIN_NAV_ITEMS = [
  { to: "/admin/dashboard", label: "Dashboard", key: "dashboard", Icon: Home },
  { to: "/super-admin/admins", label: "Admin Management", key: "admins", superAdminOnly: true, Icon: ShieldCheck },
  { to: "/admin/sales-funnel", label: "Sales Funnel", key: "crm_leads", Icon: Users },
  { to: "/admin/dip", label: "Design In Progress (DIP)", key: "projects", altKey: "sites", Icon: Layers },
  { to: "/admin/sites", label: "Projects Management", key: "sites", altKey: "crm_customers", Icon: MapPin },
  { to: "/admin/quotations", label: "Quotations", key: "quotations", altKey: "quotation", Icon: FileText },
  { to: "/admin/tasks", label: "Tasks", key: "tasks", Icon: ClipboardList },
  { to: "/admin/employees", label: "Employees", key: "employees", altKey: "administration", Icon: UserCheck },
  { to: "/admin/attendance", label: "Attendance", key: "attendance", Icon: CalendarCheck },
  { to: "/admin/offer-letters", label: "Offer Letters", key: "offer_letters", altKey: "offerLetters", Icon: FileSignature },
  { to: "/admin/transactions", label: "Expenses", key: "transactions", Icon: Receipt },
  { to: "/admin/reports", label: "Reports", key: "reports", Icon: BarChart3 },
  { to: "/admin/settings", label: "Settings", key: "profile", Icon: Settings },
];

const DEFAULT_NOTIFICATIONS = [
  { id: "n1", title: "New Lead Received", time: "2 min ago" },
  { id: "n2", title: "Quotation #QT-518 Approved", time: "5 min ago" },
  { id: "n3", title: "Payment Received – ₹2,00,000", time: "18 min ago" },
];

export default function AdminAppLayout({
  children,
  title = "Dashboard",
  subtitle = "Welcome back! Here's what's happening with your business today.",
  headerActions = null,
}) {
  const { user, logout, isSuperAdmin } = useAuth();
  const { modules } = useConfig();
  const navigate = useNavigate();

  const [windowWidth, setWindowWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1200
  );
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isTablet = windowWidth >= 768 && windowWidth < 1200;
  const isMobile = windowWidth < 768;
  const isCompactTablet = isTablet && !tabletExpanded;

  const dynamicNavItems = useMemo(() => {
    const items = [...ADMIN_NAV_ITEMS];
    if (modules && modules.length > 0) {
      modules
        .filter((m) => {
          if (m.enabled === false || m.webVisible === false) return false;
          const meta = `${m.id || ""} ${m.label || ""} ${m.webPath || ""}`.toLowerCase();
          return !meta.includes("bike") && !meta.includes("tracking");
        })
        .forEach((m) => {
          const exists = items.some((it) => it.key === m.id || it.to === m.webPath);
          if (!exists && m.id !== "attendance" && m.id !== "payroll" && m.id !== "offer_letters" && m.id !== "notifications" && m.id !== "crm_followups") {
            items.push({
              to: m.webPath || `/admin/${m.id}`,
              label: m.label,
              key: m.id,
              allowedRoles: m.allowedRoles,
              Icon: Building2,
            });
          }
        });
    }
    return items;
  }, [modules]);

  const hasPermission = (item) => {
    if (item.superAdminOnly) return isSuperAdmin || user?.role === "SUPER_ADMIN";
    if (isSuperAdmin || user?.role === "SUPER_ADMIN") return true;

    if (item.allowedRoles && item.allowedRoles.length > 0) {
      const uRole = (user?.role || "EMPLOYEE").toUpperCase();
      if (!item.allowedRoles.includes(uRole)) return false;
    }

    if (user?.isAdminPanelEnabled !== true || user?.status !== "ACTIVE") return false;
    if (!user?.permissions || Object.keys(user.permissions).length === 0) return false;

    const key = item.key;
    const altKey = item.altKey;

    const checkKey = (k) => {
      if (!k) return undefined;
      const perm = user.permissions[k];
      if (typeof perm === "boolean") return perm;
      if (typeof perm === "object" && perm !== null) {
        if (perm.view === false) return false;
        if (perm.view === true) return true;
        if (Object.values(perm).some((v) => v === true)) return true;
        if (Object.values(perm).every((v) => v === false)) return false;
      }
      return undefined;
    };

    if (key === "dashboard") return checkKey("dashboard") !== false;
    if (key === "profile") return true;

    if (key === "crm_leads") {
      const p = checkKey("crm_leads");
      return p !== undefined ? p === true : checkKey("crm") === true;
    }
    if (key === "crm_customers") {
      const p = checkKey("crm_customers") !== undefined ? checkKey("crm_customers") : checkKey("crm_clients");
      return p !== undefined ? p === true : checkKey("crm") === true;
    }
    if (key === "crm") return checkKey("crm") === true;

    const res1 = checkKey(key);
    if (res1 === true) return true;
    if (res1 === false) return false;

    if (altKey) {
      const res2 = checkKey(altKey);
      if (res2 === true) return true;
      if (res2 === false) return false;
    }
    return false;
  };

  const filteredNavItems = dynamicNavItems.filter(hasPermission);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to sign out from Admin Portal?")) {
      logout();
      navigate("/admin/login");
    }
  };

  const toggleHamburger = () => {
    if (isMobile) setMobileDrawerOpen(!mobileDrawerOpen);
    else if (isTablet) setTabletExpanded(!tabletExpanded);
  };

  const closeMobileDrawer = () => {
    if (isMobile) setMobileDrawerOpen(false);
  };

  return (
    <div style={styles.root}>
      {isMobile && mobileDrawerOpen && (
        <div style={styles.overlay} onClick={closeMobileDrawer} />
      )}

      {/* Left Vertical Sidebar */}
      <aside
        style={{
          ...styles.sidebar,
          ...(isCompactTablet ? styles.sidebarCompact : {}),
          ...(isMobile
            ? {
                ...styles.sidebarMobile,
                transform: mobileDrawerOpen ? "translateX(0)" : "translateX(-100%)",
              }
            : {}),
        }}
      >
        <div style={{ ...styles.sidebarLogo, ...(isCompactTablet ? styles.sidebarLogoCompact : {}) }}>
          <div style={styles.logoBadge}>
            <img
              src="/company-logo.png"
              alt="ARU Home Solutions"
              style={styles.logoImg}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          </div>
          {!isCompactTablet && (
            <div style={styles.logoTextWrap}>
              <div style={styles.logoTitle}>{ERP_THEME.brandShort}</div>
              <div style={styles.logoSub}>{ERP_THEME.tagline}</div>
            </div>
          )}
        </div>

        <style>{`
          .erp-nav-link {
            display: flex;
            align-items: center;
            gap: 11px;
            padding: 10px 14px;
            color: ${colors.textSecondary};
            font-weight: 600;
            font-size: 13.5px;
            border-radius: 10px;
            text-decoration: none;
            transition: all 0.18s ease;
          }
          .erp-nav-link:hover {
            background: ${colors.goldPale} !important;
            color: ${colors.textPrimary} !important;
          }
          .erp-nav-link.active {
            color: ${colors.textPrimary} !important;
            background: linear-gradient(135deg, ${colors.goldLight} 0%, #E7BE5D 100%) !important;
            font-weight: 700 !important;
            box-shadow: ${shadows.activePill} !important;
          }
          .erp-nav-link-compact {
            justify-content: center;
            padding: 11px 8px;
          }
        `}</style>

        <nav style={{ ...styles.nav, ...(isCompactTablet ? { padding: "12px 6px" } : {}) }}>
          {filteredNavItems.map((item) => {
            const IconComp = item.Icon || Home;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCompactTablet ? item.label : undefined}
                onClick={closeMobileDrawer}
                className={({ isActive }) =>
                  `erp-nav-link ${isActive ? "active" : ""} ${isCompactTablet ? "erp-nav-link-compact" : ""}`
                }
              >
                <IconComp size={17} strokeWidth={2.1} color={colors.goldDark} style={{ flexShrink: 0 }} />
                {!isCompactTablet && <span style={styles.navLabel}>{item.label}</span>}
              </NavLink>
            );
          })}
          <button
            type="button"
            title={isCompactTablet ? "Logout" : undefined}
            onClick={() => {
              closeMobileDrawer();
              logout("/admin/login");
            }}
            className={`erp-nav-link ${isCompactTablet ? "erp-nav-link-compact" : ""}`}
            style={{
              width: "100%",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              textAlign: "left",
              color: "#DC2626",
            }}
          >
            <LogOut size={17} strokeWidth={2.1} color="#DC2626" style={{ flexShrink: 0 }} />
            {!isCompactTablet && <span style={styles.navLabel}>Logout</span>}
          </button>
        </nav>

        {/* Bottom Need Help? Support Card */}
        {!isCompactTablet && (
          <div style={styles.sidebarFooter}>
            <div style={styles.supportCard}>
              <div style={styles.supportIcon}>
                <Headphones size={18} color={colors.goldDark} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: colors.textPrimary }}>Need Help?</div>
                <div style={{ fontSize: 11, color: colors.textMuted }}>Call Support</div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: colors.goldDark, marginTop: 1 }}>
                  {ERP_THEME.supportPhone}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div style={styles.main}>
        <header style={styles.header}>
          <div style={styles.headerLeft}>
            {(isMobile || isTablet) && (
              <button style={styles.hamburger} onClick={toggleHamburger} aria-label="Toggle navigation">
                <Menu size={18} color={colors.textPrimary} />
              </button>
            )}
            <div>
              <h1 style={styles.pageTitle}>{title}</h1>
              <div style={styles.headerSubtitle}>{subtitle}</div>
            </div>
          </div>

          <div style={styles.headerRight}>
            {headerActions}

            {/* Notification Bell Dropdown */}
            <div ref={notifRef} style={{ position: "relative" }}>
              <button
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setProfileOpen(false);
                }}
                style={styles.iconBtn}
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell size={17} color={colors.textPrimary} />
                <span style={styles.notifBadge}>3</span>
              </button>

              {notifOpen && (
                <div style={styles.dropdownMenu}>
                  <div style={styles.dropdownHeader}>Notifications</div>
                  {DEFAULT_NOTIFICATIONS.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/admin/notifications");
                      }}
                      style={styles.dropdownItem}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: colors.textPrimary }}>{n.title}</div>
                      <div style={{ fontSize: 11, color: colors.textMuted }}>{n.time}</div>
                    </div>
                  ))}
                  <div
                    onClick={() => {
                      setNotifOpen(false);
                      navigate("/admin/notifications");
                    }}
                    style={styles.dropdownFooterLink}
                  >
                    View all notifications
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Picture & Dropdown */}
            <div ref={profileRef} style={{ position: "relative" }}>
              <button
                onClick={() => {
                  setProfileOpen((p) => !p);
                  setNotifOpen(false);
                }}
                style={styles.userPill}
              >
                <div style={styles.avatarCircle}>
                  {(user?.name || "A").slice(0, 1).toUpperCase()}
                </div>
                <span style={styles.userPillName}>{user?.name || "Admin"}</span>
                <ChevronDown size={14} color={colors.textSecondary} />
              </button>

              {profileOpen && (
                <div style={{ ...styles.dropdownMenu, width: 190 }}>
                  <div
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/admin/profile");
                    }}
                    style={{ ...styles.dropdownItem, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <User size={14} color={colors.goldDark} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>My Profile</span>
                  </div>
                  <div
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/admin/settings");
                    }}
                    style={{ ...styles.dropdownItem, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Settings size={14} color={colors.goldDark} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Settings</span>
                  </div>
                  <div
                    onClick={() => {
                      setProfileOpen(false);
                      handleLogout();
                    }}
                    style={{
                      ...styles.dropdownItem,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      color: colors.danger,
                      borderTop: `1px solid ${colors.borderSoft}`,
                    }}
                  >
                    <LogOut size={14} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Sign Out</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main style={styles.content}>{children}</main>
      </div>
    </div>
  );
}

const styles = {
  root: {
    display: "flex",
    minHeight: "100vh",
    background: colors.canvas,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    overflowX: "hidden",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(44, 34, 21, 0.45)",
    backdropFilter: "blur(3px)",
    zIndex: 999,
  },
  sidebar: {
    width: 236,
    minHeight: "100vh",
    background: colors.surface,
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    position: "sticky",
    top: 0,
    height: "100vh",
    overflowY: "auto",
    zIndex: 100,
    borderRight: `1px solid ${colors.border}`,
    boxShadow: "4px 0 20px rgba(44, 34, 21, 0.04)",
  },
  sidebarCompact: { width: 72 },
  sidebarMobile: {
    position: "fixed",
    top: 0,
    left: 0,
    bottom: 0,
    width: 260,
    maxWidth: "85vw",
    zIndex: 1000,
  },
  sidebarLogo: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: 8,
    padding: "20px 16px 14px",
    borderBottom: `1px solid ${colors.borderSoft}`,
    background: `linear-gradient(180deg, ${colors.goldPale} 0%, ${colors.surface} 100%)`,
  },
  sidebarLogoCompact: { padding: "16px 8px" },
  logoBadge: {
    width: 66,
    height: 66,
    borderRadius: "50%",
    background: colors.surface,
    border: `2px solid ${colors.gold}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    boxShadow: "0 4px 12px rgba(212, 155, 40, 0.2)",
  },
  logoImg: { width: 58, height: 58, objectFit: "contain" },
  logoTextWrap: { minWidth: 0 },
  logoTitle: {
    color: colors.textPrimary,
    fontWeight: 800,
    fontSize: 13.5,
    letterSpacing: "0.04em",
    fontFamily: "'Outfit', sans-serif",
  },
  logoSub: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: 600,
    marginTop: 2,
  },
  nav: { flex: 1, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4 },
  navLabel: { flex: 1 },
  sidebarFooter: {
    padding: "12px",
    borderTop: `1px solid ${colors.borderSoft}`,
  },
  supportCard: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 12,
    background: colors.goldPale,
    border: `1px solid ${colors.border}`,
  },
  supportIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    background: colors.surface,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  main: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0 },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    padding: "12px 26px",
    minHeight: 72,
    background: `linear-gradient(90deg, ${colors.surface} 0%, ${colors.goldPale} 100%)`,
    borderBottom: `1px solid ${colors.border}`,
    position: "sticky",
    top: 0,
    zIndex: 50,
    flexWrap: "wrap",
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  hamburger: {
    cursor: "pointer",
    padding: "7px 9px",
    borderRadius: 8,
    background: colors.surface,
    border: `1px solid ${colors.border}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: 800,
    color: colors.textPrimary,
    fontFamily: "'Outfit', sans-serif",
    lineHeight: 1.15,
    margin: 0,
  },
  headerSubtitle: { fontSize: 12.5, fontWeight: 500, color: colors.textMuted, marginTop: 2 },
  headerRight: { display: "flex", alignItems: "center", justifyContent: "flex-end", marginLeft: "auto", gap: 10, flexWrap: "wrap" },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    background: colors.surface,
    border: `1px solid ${colors.border}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    position: "relative",
  },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 17,
    height: 17,
    borderRadius: "50%",
    background: "#DC2626",
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: 800,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid #FFFFFF",
  },
  userPill: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 12px 4px 5px",
    background: colors.surface,
    border: `1px solid ${colors.border}`,
    borderRadius: 22,
    cursor: "pointer",
  },
  avatarCircle: {
    width: 28,
    height: 28,
    borderRadius: "50%",
    background: `linear-gradient(135deg, ${colors.gold} 0%, ${colors.goldDark} 100%)`,
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: 800,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  userPillName: { fontSize: 13, fontWeight: 700, color: colors.textPrimary },
  dropdownMenu: {
    position: "absolute",
    top: "calc(100% + 8px)",
    right: 0,
    width: 250,
    background: colors.surface,
    border: `1px solid ${colors.border}`,
    borderRadius: 12,
    boxShadow: "0 12px 28px rgba(44, 34, 21, 0.12)",
    zIndex: 200,
    overflow: "hidden",
  },
  dropdownHeader: {
    padding: "10px 14px",
    fontSize: 12,
    fontWeight: 700,
    color: colors.textMuted,
    borderBottom: `1px solid ${colors.borderSoft}`,
    background: colors.surfaceWarm,
  },
  dropdownItem: {
    padding: "10px 14px",
    cursor: "pointer",
    borderBottom: `1px solid ${colors.borderSoft}`,
  },
  dropdownFooterLink: {
    padding: "9px 14px",
    textAlign: "center",
    fontSize: 12,
    fontWeight: 700,
    color: colors.goldDark,
    cursor: "pointer",
    background: colors.goldPale,
  },
  content: { flex: 1, padding: "20px 26px", maxWidth: 1440, width: "100%", margin: "0 auto" },
};
