"use client";

import React from "react";
import Link from "next/link";
import { Shield, LogOut, CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import type { CompetencyScore, UserMe } from "@/lib/types";
import { apiFetch } from "@/lib/api";

export function AppShell({
  user,
  title,
  children,
}: {
  user: UserMe | null;
  title?: string;
  children: React.ReactNode;
}) {
  const handleLogout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  const roles = user?.roles || [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-slate-900">
              <Shield className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <span>CyberVerse Lite</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">CSE-4744</span>
            </Link>
            <nav className="hidden md:flex items-center gap-4 text-sm font-medium text-slate-600">
              <Link href="/dashboard" className="hover:text-teal-700 transition-colors">
                Dashboard
              </Link>
              {roles.includes("instructor") || roles.includes("superadmin") ? (
                <Link href="/instructor" className="hover:text-teal-700 transition-colors">
                  Instructor
                </Link>
              ) : null}
              {roles.includes("superadmin") ? (
                <Link href="/admin" className="hover:text-teal-700 transition-colors">
                  Superadmin
                </Link>
              ) : null}
            </nav>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-slate-600">
                {user.student_profile?.student_id || user.email}
              </span>
              <StatusBadge tone="neutral">{roles[0] || "user"}</StatusBadge>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {title ? <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1> : null}
        {children}
      </main>
    </div>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 shadow-xs ${className}`}>
      {title || action ? (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title ? <h2 className="text-base font-semibold text-slate-900">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${className}`}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warn" | "danger" | "info";
}) {
  const styles = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warn: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200",
  }[tone];

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div>
      {label ? (
        <div className="mb-1 flex justify-between text-xs text-slate-600">
          <span>{label}</span>
          <span className="font-mono">{pct}%</span>
        </div>
      ) : null}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CompetencyMeter({ score, dark = false }: { score: CompetencyScore; dark?: boolean }) {
  const items = [
    { label: "Recognition", val: score.recognition },
    { label: "Explanation", val: score.explanation },
    { label: "Remediation", val: score.remediation },
    { label: "Verification", val: score.verification },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className={`rounded-lg border p-2.5 ${
            dark ? "border-slate-800 bg-slate-900/70" : "border-slate-200 bg-slate-50"
          }`}
        >
          <div className={`text-xs ${dark ? "text-slate-400" : "text-slate-600"}`}>{item.label}</div>
          <div className={`mt-1 font-mono text-sm font-semibold ${dark ? "text-emerald-400" : "text-slate-900"}`}>
            {item.val} / 25
          </div>
        </div>
      ))}
    </div>
  );
}

export function AlertBanner({
  tone = "info",
  message,
}: {
  tone?: "info" | "success" | "warn" | "danger";
  message: string;
}) {
  const Icon = tone === "success" ? CheckCircle2 : tone === "danger" || tone === "warn" ? AlertTriangle : Info;
  const styles = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-red-200 bg-red-50 text-red-900",
  }[tone];

  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col bg-slate-900 text-slate-100 shadow-2xl border-l border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function StepStatusList({ steps }: { steps: { label: string; done: boolean; active?: boolean }[] }) {
  return (
    <ol className="space-y-2 text-xs font-mono">
      {steps.map((s, idx) => (
        <li key={idx} className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              s.done ? "bg-emerald-400" : s.active ? "bg-amber-400 animate-pulse" : "bg-slate-600"
            }`}
          />
          <span className={s.done ? "text-emerald-300" : s.active ? "text-amber-300" : "text-slate-400"}>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

