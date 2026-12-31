import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({
  children,
  superAdminOnly = false,
  permissionKey = null,
}) {
  const { user, isAuthenticated, loading, isSuperAdmin } = useAuth();

  if (loading) {
    return (
      <div className="loading-center" style={{ minHeight: "100vh" }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/super-admin/login" replace />;
  }

  const role = String(user?.role || "").toUpperCase();
  const isUserSuperAdmin =
    isSuperAdmin ||
    role === "SUPER_ADMIN" ||
    user?.email?.toLowerCase() === "admin@aruhomesolutions.com" ||
    user?.employeeId === "EMP001";

  // Prevent non-SuperAdmin users from accessing Super Admin routes
  if (!isUserSuperAdmin) {
    if (role === "ADMIN" || role.includes("ADMIN")) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    if (role === "MANAGER") {
      return <Navigate to="/manager-portal" replace />;
    }
    return <Navigate to="/staff-portal" replace />;
  }

  if (superAdminOnly && !isUserSuperAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  // Check specific permissions (if permissionKey is provided, and user is not Super Admin)
  if (permissionKey && !isUserSuperAdmin) {
    // If the permission is explicitly false, or if it doesn't exist, block access
    const hasPermission =
      user?.permissions?.[permissionKey]?.view === true ||
      user?.permissions?.[permissionKey] === true;
    if (!hasPermission) {
      return <Navigate to="/super-admin/dashboard" replace />;
    }
  }

  return children;
}
