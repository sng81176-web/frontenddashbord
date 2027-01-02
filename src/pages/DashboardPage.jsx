import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSharedSocket } from "../services/socket";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import AdminLayout from "../layouts/AdminLayout";
import api, { SOCKET_URL } from "../services/api";
import CreateUserWidget from "../components/CreateUserWidget";

export default function DashboardPage() {
  const { user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const isSuper = isSuperAdmin || user?.role === "SUPER_ADMIN";

  const [stats, setStats] = useState(null);
  const [txnSummary, setTxnSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError("");
    try {
      const [statsRes, txnRes] = await Promise.allSettled([
        api.get("/dashboard/stats"),
        api.get("/transactions/summary"),
      ]);

      if (statsRes.status === "fulfilled") {
        setStats(statsRes.value.data?.data || statsRes.value.data);
      } else {
        setError("Failed to load dashboard data.");
      }

      if (txnRes.status === "fulfilled") {
        setTxnSummary(txnRes.value.data?.data || null);
      }
    } catch (err) {
      setError("Failed to load dashboard data.");
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(true);

    const socket = getSharedSocket();
    const onRefresh = () => fetchDashboardData(false);

    socket.on("dashboard_updated", onRefresh);
    socket.on("transaction_created", onRefresh);
    socket.on("crm_updated", onRefresh);
    socket.on("attendance_updated", onRefresh);
    socket.on("quotation_updated", onRefresh);
    socket.on("user_logged_in", onRefresh);
    socket.on("employee_updated", onRefresh);

    const interval = setInterval(() => {
      fetchDashboardData(false);
    }, 30000);

    return () => {
      socket.off("dashboard_updated", onRefresh);
      socket.off("transaction_created", onRefresh);
      socket.off("crm_updated", onRefresh);
      socket.off("attendance_updated", onRefresh);
      socket.off("quotation_updated", onRefresh);
      socket.off("user_logged_in", onRefresh);
      socket.off("employee_updated", onRefresh);
      clearInterval(interval);
    };
  }, []);

  const formatCurrency = (amt) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amt || 0);
  };

  return (
    <AdminLayout title="Executive Interior Business Dashboard">

      {/* ── Welcome Banner ───────────────────────────────────── */}
      <div style={styles.welcomeBanner}>
        <div>
          <h2 style={styles.welcomeTitle}>
            Welcome back, {user?.name || "Administrator"} 👋
          </h2>
          <p style={styles.welcomeSub}>
            Complete overview of Interior Design CRM, Sales Pipeline, Team &
            Client Operations.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-secondary" onClick={fetchDashboardData}>
            🔄 Refresh
          </button>
          <button className="btn btn-primary" onClick={() => navigate("/crm")}>
            ➕ Add Lead / Client
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : stats ? (
        <div>
          {/* ── 1. TOP CRM & SALES KPI CARDS ─────────────────── */}
          <div style={styles.kpiGrid}>
            {/* CRM & Pipeline */}
            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Total Leads</div>
              <div style={styles.kpiVal}>{stats.totalLeads || 0}</div>
              <div style={styles.kpiSub}>
                New Inquiries:{" "}
                <strong style={{ color: "#0f172a" }}>
                  {stats.newLeads || 0}
                </strong>
              </div>
            </div>

            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Conversion Rate</div>
              <div style={styles.kpiVal}>{stats.conversionRate || 0}%</div>
              <div style={styles.kpiSub}>Lead ➔ Client converted</div>
            </div>

            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Total Clients</div>
              <div style={styles.kpiVal}>{stats.totalClients || 0}</div>
              <div style={styles.kpiSub}>Active homeowner profiles</div>
            </div>

            {/* Sales & Proposals */}
            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Pending Quotations</div>
              <div style={styles.kpiVal}>{stats.pendingQuotations || 0}</div>
              <div style={styles.kpiSub}>
                Approved:{" "}
                <strong style={{ color: "#0f172a" }}>
                  {stats.approvedQuotations || 0}
                </strong>
              </div>
            </div>

            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Quotation Value</div>
              <div style={{ ...styles.kpiVal, fontSize: 18 }}>
                {formatCurrency(stats.quotationValue)}
              </div>
              <div style={styles.kpiSub}>Total proposals submitted</div>
            </div>

            {isSuper && (
              <div
                className="card"
                style={{
                  padding: 16,
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                }}
              >
                <div style={styles.kpiLabel}>Team &amp; Staff</div>
                <div style={styles.kpiVal}>{stats.employees || 0}</div>
                <div style={styles.kpiSub}>
                  Present:{" "}
                  <strong style={{ color: "#15803D" }}>{stats.todayPresent ?? 0}</strong>
                  {" • "}Late:{" "}
                  <strong style={{ color: "#D97706" }}>{stats.todayLate ?? 0}</strong>
                  {" • "}Half Day:{" "}
                  <strong style={{ color: "#C49A32" }}>{stats.todayHalfDay ?? 0}</strong>
                  {" • "}Not Marked:{" "}
                  <strong style={{ color: "#DC2626" }}>{stats.todayNotMarked ?? stats.todayAbsent ?? 0}</strong>
                </div>
              </div>
            )}

            <div
              className="card"
              style={{
                padding: 16,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div style={styles.kpiLabel}>Pending Tasks</div>
              <div style={styles.kpiVal}>{stats.pendingTasks || 0}</div>
              <div style={styles.kpiSub}>
                Overdue:{" "}
                <strong style={{ color: "#0f172a" }}>
                  {stats.overdueTasks || 0}
                </strong>{" "}
                | Pending Leave: {stats.pendingLeave || 0}
              </div>
            </div>
          </div>


          {isSuper && (
            <div style={{ marginBottom: 20, maxWidth: 500 }}>
              <CreateUserWidget />
            </div>
          )}

          {/* ── 4. RECENT LEADS & UPCOMING TASKS ──────────────── */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 20,
              marginBottom: 20,
            }}
          >
            {/* Recent Leads */}
            <div
              className="card"
              style={{
                padding: 20,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Recent Inquiries & Leads
                </h3>
                <button
                  className="btn btn-secondary"
                  style={{ fontSize: 12, padding: "4px 8px" }}
                  onClick={() => navigate("/crm")}
                >
                  All Leads ➔
                </button>
              </div>
              {!stats.recentLeads || stats.recentLeads.length === 0 ? (
                <div
                  style={{
                    color: "#64748b",
                    fontSize: 13,
                    textAlign: "center",
                    padding: 20,
                  }}
                >
                  No recent leads
                </div>
              ) : (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  {stats.recentLeads.map((l) => (
                    <div
                      key={l._id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 12px",
                        background: "#f8fafc",
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 13,
                            color: "#0f172a",
                          }}
                        >
                          {l.name}
                        </div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {l.propertyType} - {l.requirement}
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: "#0f172a",
                          }}
                        >
                          {formatCurrency(l.budget)}
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            color: "#64748b",
                            fontWeight: 600,
                          }}
                        >
                          {l.leadSource}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Tasks */}
            <div
              className="card"
              style={{
                padding: 20,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Upcoming Tasks & Milestones
                </h3>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#475569",
                    background: "#f1f5f9",
                    padding: "3px 8px",
                    borderRadius: 6,
                    border: "1px solid #e2e8f0",
                  }}
                >
                  Active Queue
                </span>
              </div>
              {!stats.upcomingTasks || stats.upcomingTasks.length === 0 ? (
                <div
                  style={{
                    color: "#64748b",
                    fontSize: 13,
                    textAlign: "center",
                    padding: 20,
                  }}
                >
                  No pending tasks
                </div>
              ) : (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  {stats.upcomingTasks.map((t) => (
                    <div
                      key={t._id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 12px",
                        background: "#f8fafc",
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 13,
                            color: "#0f172a",
                          }}
                        >
                          {t.title}
                        </div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          Due:{" "}
                          {t.dueDate && !isNaN(new Date(t.dueDate).getTime())
                            ? new Date(t.dueDate).toLocaleDateString("en-IN")
                            : "Ongoing"}
                        </div>
                      </div>
                      <span
                        style={{
                          padding: "3px 8px",
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          background: "#f1f5f9",
                          color: "#334155",
                          border: "1px solid #cbd5e1",
                        }}
                      >
                        {t.priority}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── 5. RECENT ACTIVITY AUDIT FEED ─────────────────── */}
          <div
            className="card"
            style={{
              padding: 20,
              border: "1px solid #e2e8f0",
              borderRadius: 10,
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: 15,
                fontWeight: 800,
                color: "#0f172a",
                marginBottom: 12,
              }}
            >
              Live System Activity & Audit Trail
            </h3>
            {!stats.recentActivities || stats.recentActivities.length === 0 ? (
              <div
                style={{
                  color: "#64748b",
                  fontSize: 13,
                  textAlign: "center",
                  padding: 20,
                }}
              >
                No recent activity
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {stats.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 12px",
                      background: "#f8fafc",
                      borderRadius: 6,
                      border: "1px solid #f1f5f9",
                    }}
                  >
                    <span style={{ fontSize: 14, color: "#475569" }}>▪</span>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        {act.title}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        by {act.user}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      {new Date(act.date).toLocaleDateString("en-IN")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}

const styles = {
  welcomeBanner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    padding: "20px 24px",
    background: "#ffffff",
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
    flexWrap: "wrap",
    gap: 12,
  },
  welcomeTitle: { fontSize: 20, fontWeight: 800, color: "#0f172a", margin: 0 },
  welcomeSub: { fontSize: 13, color: "#64748b", margin: "4px 0 0 0" },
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
    letterSpacing: "0.03em",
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
};
