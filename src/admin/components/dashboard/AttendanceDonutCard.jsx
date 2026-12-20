import { memo } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { CheckCircle2 } from "lucide-react";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const AttendanceDonutCard = memo(function AttendanceDonutCard({
  rate = 92,
  present = 23,
  absent = 2,
  onLeave = 1,
  onClick,
}) {
  const pieData = [
    { name: "Present", value: Math.max(0, Number(present) || 0), color: colors.gold },
    { name: "Absent", value: Math.max(0, Number(absent) || 0), color: colors.goldLight },
    { name: "On Leave", value: Math.max(0, Number(onLeave) || 0), color: colors.border },
  ];

  return (
    <div
      onClick={onClick}
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 14,
        padding: "16px 18px",
        boxShadow: shadows.card,
        cursor: onClick ? "pointer" : "default",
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
        <CheckCircle2 size={16} color={colors.goldDark} />
        <h3 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
          Employee Attendance
        </h3>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ width: 112, height: 112, position: "relative", flexShrink: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                cx="50%"
                cy="50%"
                innerRadius={36}
                outerRadius={50}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                isAnimationActive={false}
              >
                {pieData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <span style={{ fontSize: 19, fontWeight: 800, color: colors.textPrimary, lineHeight: 1 }}>
              {rate}%
            </span>
            <span style={{ fontSize: 9.5, fontWeight: 600, color: colors.textMuted, marginTop: 2 }}>
              Attendance Rate
            </span>
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
          {pieData.map((row) => (
            <div
              key={row.name}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12.5,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  color: colors.textSecondary,
                  fontWeight: 500,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: row.color }} />
                {row.name}
              </span>
              <strong style={{ color: colors.textPrimary }}>{row.value}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export default AttendanceDonutCard;
