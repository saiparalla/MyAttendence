import { cn } from "@/lib/utils";

export function PercentRing({
  percent,
  size = 72,
  stroke = 8,
  color,
  className,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  className?: string;
}) {
  const safe = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (safe / 100) * c;
  const strokeColor =
    color ?? (safe >= 75 ? "var(--success)" : safe >= 60 ? "var(--warning)" : "var(--destructive)");
  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--muted)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={strokeColor}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 500ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-bold leading-none text-foreground">
          {Number.isFinite(percent) ? `${Math.round(safe)}%` : "—"}
        </span>
      </div>
    </div>
  );
}
