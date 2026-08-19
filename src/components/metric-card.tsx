import { AnimatedNumber } from "./animated-number";

interface MetricCardProps {
  label: string;
  value: number;
  format: "currency" | "integer";
  caption: string;
  tone?: "default" | "caution";
}

export function MetricCard({
  label,
  value,
  format,
  caption,
  tone = "default",
}: MetricCardProps) {
  const isAlerting = tone === "caution";

  return (
    <article
      data-reveal
      className={`rounded-card border bg-surface p-6 transition-colors duration-300 sm:p-7 ${
        isAlerting ? "border-caution/40" : "border-line"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`size-1.5 rounded-full ${
            isAlerting ? "bg-caution" : "bg-accent"
          }`}
        />
        <h2 className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
          {label}
        </h2>
      </div>

      <p
        className={`mt-5 font-mono text-4xl tracking-tight sm:text-5xl ${
          isAlerting ? "text-caution" : "text-ink"
        }`}
      >
        <AnimatedNumber value={value} format={format} />
      </p>

      <p className="text-muted mt-3 text-sm">{caption}</p>
    </article>
  );
}
