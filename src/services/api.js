import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001/api";

export const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace("/api", "")
  : "http://localhost:5001";

export const isAdminPortalPath = (pathname = "") =>
  pathname === "/admin" ||
  pathname.startsWith("/admin/") ||
  pathname === "/designer/login" ||
  pathname === "/supervisor/login" ||
  pathname === "/sales/login";

export const isStaffPortalPath = (pathname = "") =>
  pathname === "/staff-portal" ||
  pathname.startsWith("/staff-portal/") ||
  pathname === "/manager-portal" ||
  pathname.startsWith("/manager-portal/") ||
  pathname === "/employee" ||
  pathname.startsWith("/employee/") ||
  pathname === "/staff" ||
  pathname.startsWith("/staff/");

export const getPortalScopeFromPath = (pathname = "") => {
  if (isAdminPortalPath(pathname)) return "admin";
  if (isStaffPortalPath(pathname)) return "staff";
  return "super";
};

const isPublicAuthEndpoint = (url = "") =>
  url.includes("/auth/login") ||
  url.includes("/auth/register") ||
  url.includes("/auth/refresh") ||
  url.includes("/auth/logout") ||
  url.includes("/auth/forgot-password") ||
  url.includes("/auth/verify-otp") ||
  url.includes("/auth/reset-password") ||
  url.includes("/auth/google") ||
  url.includes("/auth/superadmin/");

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 45000,
});

// ── Request interceptor: attach JWT token ─────────────────────────────────
api.interceptors.request.use(
  (config) => {
    if (!isPublicAuthEndpoint(config.url)) {
      const pathname =
        typeof window !== "undefined" ? window.location.pathname : "";
      const scope = getPortalScopeFromPath(pathname);
      let token = null;
      if (scope === "admin") {
        const tabAdminToken =
          typeof sessionStorage !== "undefined"
            ? sessionStorage.getItem("ems_admin_token")
            : null;
        const isSuperTab =
          typeof sessionStorage !== "undefined" &&
          sessionStorage.getItem("ems_super_tab") === "1";
        const superToken = localStorage.getItem("ems_super_token");
        if (tabAdminToken) {
          token = tabAdminToken;
        } else if (isSuperTab && superToken) {
          token = superToken;
        } else {
          token = localStorage.getItem("ems_admin_token") || superToken;
        }
      } else if (scope === "staff") {
        const tabStaffToken =
          typeof sessionStorage !== "undefined"
            ? sessionStorage.getItem("ems_staff_token")
            : null;
        token = tabStaffToken || localStorage.getItem("ems_staff_token");
      } else {
        token = localStorage.getItem("ems_super_token");
      }
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // CRITICAL: Let browser set Content-Type and boundary automatically for FormData
    // and extend request timeout to 10 minutes for large (up to 100MB) uploads
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      config.timeout = Math.max(config.timeout || 0, 600000);
    }

    return config;
  },
  (error) => Promise.reject(error),
);

const portalRefreshPromises = { admin: null, staff: null, super: null };
let isRedirectingToLogin = false;

export function getPortalKeys(portalOrBool) {
  const scope =
    portalOrBool === true || portalOrBool === "admin"
      ? "admin"
      : portalOrBool === "staff"
        ? "staff"
        : "super";

  if (scope === "admin") {
    return {
      scope: "admin",
      isAdmin: true,
      isStaff: false,
      tokenKey: "ems_admin_token",
      refreshKey: "ems_admin_refresh_token",
      userKey: "ems_admin_user",
      loginPath: "/admin/login",
    };
  }
  if (scope === "staff") {
    return {
      scope: "staff",
      isAdmin: false,
      isStaff: true,
      tokenKey: "ems_staff_token",
      refreshKey: "ems_staff_refresh_token",
      userKey: "ems_staff_user",
      loginPath: "/login",
    };
  }
  return {
    scope: "super",
    isAdmin: false,
    isStaff: false,
    tokenKey: "ems_super_token",
    refreshKey: "ems_super_refresh_token",
    userKey: "ems_super_user",
    loginPath: "/super-admin/login",
  };
}

async function performWebTokenRefresh(scope) {
  let keys = getPortalKeys(scope);
  const getItem = (k) =>
    (typeof sessionStorage !== "undefined" ? sessionStorage.getItem(k) : null) ||
    localStorage.getItem(k);
  const hasTabSession =
    typeof sessionStorage !== "undefined" &&
    Boolean(sessionStorage.getItem(keys.tokenKey) || sessionStorage.getItem(keys.refreshKey));

  if (keys.scope === "admin" && !getItem(keys.refreshKey)) {
    const superKeys = getPortalKeys("super");
    if (localStorage.getItem(superKeys.refreshKey)) {
      keys = superKeys;
    }
  }
  if (portalRefreshPromises[keys.scope]) {
    return portalRefreshPromises[keys.scope];
  }

  portalRefreshPromises[keys.scope] = (async () => {
    try {
      const refreshToken = getItem(keys.refreshKey);
      if (!refreshToken) return null;

      const res = await axios.post(
        `${API_URL}/auth/refresh`,
        { refreshToken },
        {
          headers: { "Content-Type": "application/json" },
          timeout: 30000,
        },
      );

      const newToken = res.data?.token;
      const newRefreshToken = res.data?.refreshToken;
      if (newToken) {
        const targetStore = hasTabSession ? sessionStorage : localStorage;
        targetStore.setItem(keys.tokenKey, newToken);
        if (newRefreshToken) {
          targetStore.setItem(keys.refreshKey, newRefreshToken);
        }
        return newToken;
      }
      return null;
    } catch (refreshErr) {
      const status = refreshErr?.response?.status;
      if (status === 401 || status === 403) {
        return null;
      }
      throw refreshErr;
    } finally {
      portalRefreshPromises[keys.scope] = null;
    }
  })();

  return portalRefreshPromises[keys.scope];
}

// ── Response interceptor: retry cold-starts + silent token refresh on 401 ──
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    const isTransientGatewayOrNetworkError =
      originalRequest &&
      error?.code !== "ERR_CANCELED" &&
      !(originalRequest.data instanceof FormData) &&
      (!error?.response || status === 502 || status === 503 || status === 504);

    if (isTransientGatewayOrNetworkError) {
      originalRequest._networkRetryCount =
        (originalRequest._networkRetryCount || 0) + 1;
      if (originalRequest._networkRetryCount <= 2) {
        const delayMs = originalRequest._networkRetryCount * 1500;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return api(originalRequest);
      }
    }

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isPublicAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;
      const pathname =
        typeof window !== "undefined" ? window.location.pathname : "";
      const scope = getPortalScopeFromPath(pathname);

      try {
        const newToken = await performWebTokenRefresh(scope);
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        }

        // Refresh failed or missing -> expire only the active portal session
        const keys = getPortalKeys(scope);
        const hasTabSession =
          typeof sessionStorage !== "undefined" &&
          Boolean(sessionStorage.getItem(keys.tokenKey));
        if (hasTabSession) {
          sessionStorage.removeItem(keys.tokenKey);
          sessionStorage.removeItem(keys.refreshKey);
          sessionStorage.removeItem(keys.userKey);
        } else {
          localStorage.removeItem(keys.tokenKey);
          localStorage.removeItem(keys.refreshKey);
          localStorage.removeItem(keys.userKey);
          if (keys.scope === "super") {
            localStorage.removeItem("ems_token");
            localStorage.removeItem("ems_user");
          }
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("ems_session_expired", {
              detail: { isAdmin: keys.scope === "admin", scope: keys.scope },
            }),
          );
          if (
            !window.location.pathname.includes("/login") &&
            !isRedirectingToLogin
          ) {
            isRedirectingToLogin = true;
            window.location.href = keys.loginPath;
          }
        }
      } catch (networkErr) {
        // Network offline/timeout during refresh — preserve existing local session
        console.warn(
          "Token refresh skipped due to network error:",
          networkErr?.message,
        );
      }
    }

    return Promise.reject(error);
  },
);

export default api;
