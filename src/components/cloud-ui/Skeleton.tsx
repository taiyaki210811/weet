import type { CSSProperties } from "react";

type Props = {
  variant?: "text" | "circle" | "card" | "rect";
  width?: string | number;
  height?: string | number;
  lines?: number;
  className?: string;
  style?: CSSProperties;
};

export function Skeleton({
  variant = "text",
  width,
  height,
  lines = 1,
  className = "",
  style,
}: Props) {
  const resolvedStyle: CSSProperties = {
    width,
    height,
    ...style,
  };

  if (variant === "text" && lines > 1) {
    return (
      <div className={`cloud-skeleton-stack ${className}`.trim()} aria-hidden="true">
        {Array.from({ length: lines }).map((_, index) => (
          <span
            key={index}
            className="cloud-skeleton cloud-skeleton-text"
            style={{
              ...resolvedStyle,
              width: index === lines - 1 ? "72%" : resolvedStyle.width ?? "100%",
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <span
      className={`cloud-skeleton cloud-skeleton-${variant} ${className}`.trim()}
      style={resolvedStyle}
      aria-hidden="true"
    />
  );
}
