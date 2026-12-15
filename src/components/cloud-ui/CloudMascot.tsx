type Props = {
  size?: "md" | "sm";
  face?: string;
  className?: string;
};

export function CloudMascot({ size = "md", face = "•ᴗ•", className = "" }: Props) {
  const sizeClass = size === "sm" ? "cloud-mascot-small" : "";

  return (
    <div className={`cloud-mascot ${sizeClass} ${className}`.trim()} aria-hidden="true">
      <span>{face}</span>
    </div>
  );
}
