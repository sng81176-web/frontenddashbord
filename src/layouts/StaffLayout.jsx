import { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';

/**
 * Separated workspace layout for Employees, Managers, Sales, Designers, and Project Managers.
 * Never links to /super-admin/* or /admin/* routes.
 */
export default function StaffLayout({ children, title = 'Employee Workspace' }) {
  const { user, logout } = useAuth();
  const { socketConnected } = useConfig();

  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200,
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobile = windowWidth < 768;
  const role = String(user?.role || 'EMPLOYEE').toUpperCase();
  const isManager = role === 'MANAGER';
  const appPerms = user?.employeeAppPermissions || {};

  const navItems = [
    {
      to: isManager ? '/manager-portal' : '/staff-portal',
      label: isManager ? 'Manager Dashboard' : 'My Workspace',
      icon: '🏠',
      visible: appPerms.dashboard !== false,
    },
    {
      to: '/employee/attendance',
      label: 'My Attendance',
      icon: '📅',
      visible: appPerms.attendance !== false,
    },
    {
      to: '/employee/tasks',
      label: 'My Tasks',
      icon: '✅',
      visible: appPerms.tasks !== false,
    },
    {
      to: '/employee/projects',
      label: 'My Projects',
      icon: '📁',
      visible: appPerms.projects !== false || isManager,
    },
    {
      to: '/employee/salary',
      label: 'Salary & Payslips',
      icon: '💰',
      visible: appPerms.salary !== false,
    },
    {
      to: '/employee/crm',
      label: 'CRM Leads',
      icon: '👥',
      visible: appPerms.crm === true || isManager || role === 'SALES',
    },
  ].filter((it) => it.visible);

  const handleLogout = () => {
    if (window.confirm('Sign out from your Employee Workspace?')) {
      logout('/login');
    }
  };

  return (
    <div style={s.root}>
      {isMobile && mobileDrawerOpen && (
        <div style={s.overlay} onClick={() => setMobileDrawerOpen(false)} />
      )}

      <aside
        style={{
          ...s.sidebar,
          ...(isMobile
            ? {
                position: 'fixed',
                top: 0,
                left: 0,
                bottom: 0,
                zIndex: 1000,
                transform: mobileDrawerOpen ? 'translateX(0)' : 'translateX(-100%)',
                transition: 'transform 0.25s ease',
              }
            : {}),
        }}
      >
        <div style={s.brand}>
          <div style={s.logoBadge}>
            <img
              src="/company-logo.png"
              alt="ARU Home Solutions"
              style={s.logoImg}
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
          <div>
            <div style={s.brandTitle}>ARU Home Solutions</div>
            <div style={s.brandSub}>EMPLOYEE WORKSPACE</div>
          </div>
        </div>

        <nav style={s.nav}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileDrawerOpen(false)}
              style={({ isActive }) => ({
                ...s.navLink,
                ...(isActive ? s.navLinkActive : {}),
              })}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div style={s.footer}>
          <div style={s.userCard}>
            <div style={s.avatar}>
              {user?.name?.charAt(0)?.toUpperCase() || 'E'}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={s.userName}>{user?.name || 'Employee'}</div>
              <div style={s.userRole}>{user?.designation || role}</div>
            </div>
          </div>
          <button style={s.logoutBtn} onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div style={s.main}>
        <header style={s.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isMobile && (
              <button
                style={s.menuBtn}
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open menu"
              >
                ☰
              </button>
            )}
            <div>
              <div style={s.breadcrumb}>
                ARU Home Solutions • {isManager ? 'Manager Portal' : 'Employee Portal'}
              </div>
              <h1 style={s.title}>{title}</h1>
            </div>
          </div>

          <div
            style={{
              padding: '6px 12px',
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 700,
              background: socketConnected ? '#DCFCE7' : '#FEF3C7',
              color: socketConnected ? '#15803D' : '#B45309',
            }}
          >
            {socketConnected ? '● Live Sync' : '○ Connecting'}
          </div>
        </header>

        <main style={s.content}>{children}</main>
      </div>
    </div>
  );
}

const s = {
  root: {
    display: 'flex',
    minHeight: '100vh',
    background: '#F8FAFC',
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.45)',
    zIndex: 999,
  },
  sidebar: {
    width: 256,
    background: '#0F172A',
    color: '#F8FAFC',
    display: 'flex',
    flexDirection: 'column',
    padding: 16,
    flexShrink: 0,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '8px 6px 18px',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
    marginBottom: 14,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    background: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImg: { width: 32, height: 32, objectFit: 'contain' },
  brandTitle: { fontSize: 15, fontWeight: 800, color: '#FFFFFF' },
  brandSub: { fontSize: 10, fontWeight: 700, color: '#94A3B8', letterSpacing: '0.06em' },
  nav: { display: 'flex', flexDirection: 'column', gap: 6, flex: 1 },
  navLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 10,
    color: '#CBD5E1',
    textDecoration: 'none',
    fontSize: 13.5,
    fontWeight: 500,
  },
  navLinkActive: {
    background: 'linear-gradient(135deg, #A77B16 0%, #C49A32 100%)',
    color: '#FFFFFF',
    fontWeight: 600,
  },
  footer: {
    borderTop: '1px solid rgba(255,255,255,0.08)',
    paddingTop: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  userCard: { display: 'flex', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: '#A77B16',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    flexShrink: 0,
  },
  userName: { fontSize: 13, fontWeight: 700, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  userRole: { fontSize: 11, color: '#94A3B8' },
  logoutBtn: {
    padding: '9px 12px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.14)',
    background: 'rgba(255,255,255,0.06)',
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  main: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 },
  header: {
    background: '#FFFFFF',
    borderBottom: '1px solid #E2E8F0',
    padding: '14px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  menuBtn: {
    background: '#F1F5F9',
    border: '1px solid #E2E8F0',
    borderRadius: 8,
    padding: '6px 10px',
    cursor: 'pointer',
    fontSize: 18,
  },
  breadcrumb: { fontSize: 11, fontWeight: 600, color: '#64748B', textTransform: 'uppercase' },
  title: { fontSize: 20, fontWeight: 800, color: '#0F172A', margin: 0 },
  content: { padding: 24, flex: 1 },
};
