import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  variant?: "auth" | "app";
  className?: string;
};

export function AmbientBackground({ children, variant = "app", className = "" }: Props) {
  const shellClass = variant === "auth" ? "auth-shell" : "app-shell";

  return (
    <main className={`${shellClass} ${className}`.trim()}>
      <div className="ambient ambient-pink" aria-hidden="true" />
      <div className="ambient ambient-blue" aria-hidden="true" />
      {children}
    </main>
  );
}
