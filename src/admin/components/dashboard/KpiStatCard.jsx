import { memo } from "react";
import { ResponsiveContainer, AreaChart, Area } from "recharts";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const KpiStatCard = memo(function KpiStatCard({
  Icon,
  title,
  value,
  trend,
  onClick,
  sparkline = [18, 26, 22, 34, 30, 42, 38, 48],
}) {
  const chartData = sparkline.map((v, i) => ({ idx: i, val: v }));

  return (
    <div
      onClick={onClick}
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 14,
        padding: "14px 16px 14px",
        boxShadow: shadows.card,
        cursor: onClick ? "pointer" : "default",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        minHeight: 112,
        transition: "transform 0.18s ease, box-shadow 0.18s ease",
      }}
      onMouseEnter={(e) => {
        if (onClick) {
          e.currentTarget.style.transform = "translateY(-2px)";
          e.currentTarget.style.boxShadow = shadows.cardHover;
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = shadows.card;
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, position: "relative", zIndex: 2 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: `linear-gradient(135deg, ${colors.goldLight} 0%, ${colors.goldPale} 100%)`,
            border: `1px solid ${colors.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: colors.goldDark,
            flexShrink: 0,
          }}
        >
          {Icon ? <Icon size={18} strokeWidth={2.2} color={colors.goldDark} /> : null}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: colors.textSecondary,
              lineHeight: 1.25,
              marginBottom: 5,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: colors.textPrimary,
                fontFamily: "'Outfit', sans-serif",
                lineHeight: 1.15,
              }}
            >
              {value}
            </span>
            {trend && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: colors.success,
                }}
              >
                {trend}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Subtle Recharts sparkline along bottom */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 28,
          pointerEvents: "none",
          zIndex: 1,
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <Area
              type="monotone"
              dataKey="val"
              stroke="rgba(212, 155, 40, 0.5)"
              strokeWidth={1.5}
              fill="rgba(212, 155, 40, 0.14)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

export default KpiStatCard;
