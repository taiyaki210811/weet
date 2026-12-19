import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "./Badge";

type Props = {
  label: string;
  value: ReactNode;
  subtext?: ReactNode;
  trend?: {
    label: string;
    tone?: BadgeTone;
  };
  icon?: ReactNode;
  className?: string;
};

export function StatCard({
  label,
  value,
  subtext,
  trend,
  icon,
  className = "",
}: Props) {
  return (
    <article className={`glass-panel cloud-stat-card ${className}`.trim()}>
      <div className="cloud-stat-head">
        <span className="eyebrow" style={{ margin: 0 }}>
          {label}
        </span>
        {icon && (
          <span className="cloud-stat-icon" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div className="cloud-stat-value-row">
        <strong className="cloud-stat-value">{value}</strong>
        {trend && <Badge tone={trend.tone ?? "mint"}>{trend.label}</Badge>}
      </div>
      {subtext && <p className="cloud-stat-subtext">{subtext}</p>}
    </article>
  );
}
