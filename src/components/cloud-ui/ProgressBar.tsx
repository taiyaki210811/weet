type Props = {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  tone?: "gradient" | "pink" | "mint" | "lilac";
  size?: "sm" | "md";
  className?: string;
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = false,
  tone = "gradient",
  size = "md",
  className = "",
}: Props) {
  const safeMax = max <= 0 ? 100 : max;
  const percent = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div className={`cloud-progress-wrap ${className}`.trim()}>
      {(label || showValue) && (
        <div className="cloud-progress-meta">
          {label && <span>{label}</span>}
          {showValue && <strong>{percent}%</strong>}
        </div>
      )}
      <div
        className={`cloud-progress-track is-${size}`.trim()}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`cloud-progress-fill cloud-progress-${tone}`.trim()}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
