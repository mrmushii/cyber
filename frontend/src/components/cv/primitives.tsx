import React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_BASE =
  "cv-focus inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-ink hover:bg-sky-300",
  secondary: "border border-line-strong bg-raised text-ink hover:border-ink-3",
  ghost: "text-ink-2 hover:bg-raised hover:text-ink",
  danger: "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20",
};

export function buttonClass(variant: ButtonVariant = "primary", className = "") {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button type="button" className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

type Tone = "neutral" | "primary" | "violet" | "success" | "warning" | "danger";

const BADGE_TONES: Record<Tone, string> = {
  neutral: "border-line-strong text-ink-2",
  primary: "border-primary/40 text-primary",
  violet: "border-violet/50 text-[#c4b5fd]",
  success: "border-success/40 text-success",
  warning: "border-warning/40 text-warning",
  danger: "border-danger/40 text-danger",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function difficultyTone(difficulty: string): Tone {
  const d = difficulty.toLowerCase();
  if (d.startsWith("beg") || d === "easy") return "success";
  if (d.startsWith("adv") || d === "hard") return "danger";
  return "warning";
}

export function Card({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-card border border-line bg-surface p-5 ${className}`}>
      {title || action ? (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title ? <h2 className="text-base font-semibold text-ink">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-[13px] text-ink-2">{description}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

const ALERT_TONES = {
  info: "border-primary/30 bg-primary/5 text-ink",
  success: "border-success/30 bg-success/5 text-ink",
  warning: "border-warning/30 bg-warning/5 text-ink",
  danger: "border-danger/30 bg-danger/5 text-ink",
} as const;

const ALERT_ICON_TONES = {
  info: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
} as const;

export function Alert({
  tone = "info",
  children,
  action,
}: {
  tone?: keyof typeof ALERT_TONES;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertTriangle;
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${ALERT_TONES[tone]}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ALERT_ICON_TONES[tone]}`} aria-hidden="true" />
      <div className="flex-1">{children}</div>
      {action}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {children ? <p className="mx-auto mt-1 max-w-[48ch] text-[13px] text-ink-2">{children}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse motion-reduce:animate-none rounded-lg bg-raised ${className}`} />;
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-title font-semibold text-ink">{title}</h1>
        {description ? <p className="mt-1.5 text-[15px] text-ink-2">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export const inputClass =
  "cv-focus w-full rounded-lg border border-line-strong bg-raised px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus-visible:ring-offset-surface";

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-ink-2">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden="true" className="text-ink-3">/</span> : null}
            {item.href ? (
              <Link href={item.href} className="cv-focus rounded hover:text-ink">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
