import { memo } from "react";
import { ListChecks } from "lucide-react";
import { ERP_THEME } from "../../../constants/theme";

const { colors, shadows } = ERP_THEME;

const DEFAULT_ACTIVITIES = [
  { id: "a1", title: "New Lead Received – 2 min ago" },
  { id: "a2", title: "Quotation Approved – 5 min ago" },
  { id: "a3", title: "Site Visit Completed – 15 min ago" },
  { id: "a4", title: "Payment Received – ₹2,00,000" },
  { id: "a5", title: "New Sale Confirmed – 30 min ago" },
];

const RecentActivityCard = memo(function RecentActivityCard({ activities = [] }) {
  const list = activities.length > 0 ? activities.slice(0, 5) : DEFAULT_ACTIVITIES;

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
        <ListChecks size={16} color={colors.goldDark} />
        <h3 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, margin: 0 }}>
          Recent Activities
        </h3>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {list.map((act, idx) => (
          <div key={act.id || idx} style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: colors.gold,
                flexShrink: 0,
              }}
            />
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: colors.textPrimary,
                lineHeight: 1.3,
              }}
            >
              {act.title || act.details}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export default RecentActivityCard;
