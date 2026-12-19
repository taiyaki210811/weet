import type { ReactNode } from "react";
import { CloudMascot } from "./CloudMascot";

type Props = {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  useMascot?: boolean;
  mascotLabel?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  icon,
  useMascot = true,
  mascotLabel = "?",
  action,
  className = "",
}: Props) {
  return (
    <section className={`glass-panel cloud-empty ${className}`.trim()}>
      <div className="cloud-empty-visual">
        {icon ? (
          <span className="cloud-empty-icon" aria-hidden="true">
            {icon}
          </span>
        ) : useMascot ? (
          <CloudMascot size="small" label={mascotLabel} />
        ) : null}
      </div>
      <h3 className="cloud-empty-title">{title}</h3>
      {description && <p className="cloud-empty-description">{description}</p>}
      {action && <div className="cloud-empty-action">{action}</div>}
    </section>
  );
}
