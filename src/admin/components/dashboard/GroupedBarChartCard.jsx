import { memo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from "recharts";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const GroupedBarChartCard = memo(function GroupedBarChartCard({
  title,
  Icon,
  primaryLabel = "Target",
  secondaryLabel = "Achievement",
  data = [],
  valueSuffix = "",
}) {
  const chartData = data.map((d) => ({
    label: d.label,
    primary: Number(d.primary) || 0,
    secondary: Number(d.secondary) || 0,
    primaryDisplay: `${d.primary}${valueSuffix}`,
    secondaryDisplay: `${d.secondary}${valueSuffix}`,
  }));

  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 14,
        padding: "16px 20px",
        boxShadow: shadows.card,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          paddingBottom: 12,
          marginBottom: 10,
          borderBottom: `1px solid ${colors.borderSoft}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: colors.goldPale,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {Icon ? <Icon size={15} color={colors.goldDark} /> : null}
          </span>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
            {title}
          </h3>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontSize: 12,
            fontWeight: 600,
            color: colors.textSecondary,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: colors.goldSoft }} />
            {primaryLabel}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: colors.gold }} />
            {secondaryLabel}
          </span>
        </div>
      </div>

      <div style={{ width: "100%", height: 210 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 22, right: 10, left: -16, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={colors.borderSoft} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: colors.textSecondary, fontSize: 12, fontWeight: 600 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: colors.textMuted, fontSize: 11 }}
              tickFormatter={(v) => `${v}${valueSuffix}`}
            />
            <Tooltip
              cursor={{ fill: "rgba(212, 155, 40, 0.08)" }}
              contentStyle={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                fontSize: 12,
              }}
            />
            <Bar dataKey="primary" name={primaryLabel} fill={colors.goldSoft} radius={[5, 5, 0, 0]} maxBarSize={26}>
              <LabelList dataKey="primaryDisplay" position="top" fill={colors.textMuted} fontSize={10.5} fontWeight={600} />
            </Bar>
            <Bar dataKey="secondary" name={secondaryLabel} fill={colors.gold} radius={[5, 5, 0, 0]} maxBarSize={26}>
              <LabelList dataKey="secondaryDisplay" position="top" fill={colors.textPrimary} fontSize={10.5} fontWeight={700} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

export default GroupedBarChartCard;
