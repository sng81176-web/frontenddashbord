import { memo } from "react";
import { HardHat, CheckCircle2 } from "lucide-react";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const CompletedSitesCard = memo(function CompletedSitesCard({
  completedCount = 124,
  growth = "+15%",
  completionRate = 95,
  locationLabel = "Faridabad",
}) {
  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 14,
        padding: "16px 18px",
        boxShadow: shadows.card,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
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
        <HardHat size={16} color={colors.goldDark} />
        <h3 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
          Completed Sites
        </h3>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div style={{ fontSize: 11.5, color: colors.textMuted, fontWeight: 600 }}>{locationLabel}</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: colors.textPrimary, lineHeight: 1.15, marginTop: 2 }}>
            {completedCount}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: colors.success, marginTop: 2 }}>
            ↑ {growth}
          </div>
        </div>

        <img
          src="/backgrounds/interior_1.jpg"
          alt="Completed Real Estate Site"
          style={{
            width: 112,
            height: 76,
            objectFit: "cover",
            borderRadius: 10,
            border: `1px solid ${colors.border}`,
          }}
        />
      </div>

      <div
        style={{
          marginTop: 12,
          padding: "7px 10px",
          borderRadius: 8,
          background: colors.goldPale,
          border: `1px solid ${colors.border}`,
          fontSize: 11.5,
          fontWeight: 700,
          color: colors.textPrimary,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <CheckCircle2 size={14} color={colors.goldDark} />
        Project Completion Rate: {completionRate}%
      </div>
    </div>
  );
});

export default CompletedSitesCard;
