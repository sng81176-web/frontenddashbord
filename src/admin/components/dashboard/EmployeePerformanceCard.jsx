import { memo } from "react";
import { TrendingUp } from "lucide-react";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const DEFAULT_PERFORMERS = [
  { id: "p1", name: "Rahul Sharma", score: 98 },
  { id: "p2", name: "Priya Singh", score: 95 },
  { id: "p3", name: "Amit Verma", score: 92 },
  { id: "p4", name: "Neha Gupta", score: 90 },
];

const EmployeePerformanceCard = memo(function EmployeePerformanceCard({ performers = [] }) {
  const items = performers.length > 0 ? performers.slice(0, 4) : DEFAULT_PERFORMERS;

  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 14,
        padding: "16px 18px",
        boxShadow: shadows.card,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          paddingBottom: 10,
          marginBottom: 12,
          borderBottom: `1px solid ${colors.borderSoft}`,
        }}
      >
        <TrendingUp size={16} color={colors.goldDark} />
        <h3 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
          Employee Performance
        </h3>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map((emp, idx) => {
          const pct = Math.min(100, Math.max(0, Number(emp.score) || 0));
          const initials = (emp.name || "E")
            .split(" ")
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

          return (
            <div key={emp.id || idx} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: colors.goldPale,
                  border: `1px solid ${colors.border}`,
                  color: colors.goldDark,
                  fontSize: 11,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                  <span
                    style={{
                      fontWeight: 600,
                      color: colors.textPrimary,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {emp.name}
                  </span>
                  <span style={{ fontWeight: 700, color: colors.textSecondary }}>{pct}%</span>
                </div>
                <div style={{ height: 6, borderRadius: 4, background: colors.borderSoft, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: "100%",
                      borderRadius: 4,
                      background: `linear-gradient(90deg, ${colors.gold} 0%, ${colors.goldDark} 100%)`,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default EmployeePerformanceCard;
