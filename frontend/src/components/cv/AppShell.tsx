"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, LogOut, Menu, ShieldCheck, Users, X, GraduationCap } from "lucide-react";
import type { UserMe } from "@/lib/types";
import { apiFetch } from "@/lib/api";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

/** Navigation by role. Hiding links is presentation only; the backend enforces access. */
function navFor(roles: string[]): NavItem[] {
  const items: NavItem[] = [];
  if (roles.includes("student")) items.push({ href: "/dashboard", label: "Overview", icon: LayoutGrid });
  if (roles.includes("instructor") || roles.includes("superadmin"))
    items.push({ href: "/instructor", label: "Instructor", icon: GraduationCap });
  if (roles.includes("superadmin")) items.push({ href: "/admin", label: "Administration", icon: Users });
  if (items.length === 0) items.push({ href: "/dashboard", label: "Overview", icon: LayoutGrid });
  return items;
}

const ROLE_LABEL: Record<string, string> = {
  student: "Student",
  instructor: "Instructor",
  superadmin: "Superadmin",
};

function Brand() {
  return (
    <Link href="/dashboard" className="cv-focus flex items-center gap-2.5 rounded-lg">
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-line-strong bg-raised">
        <ShieldCheck className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-ink">CyberVerse Lite</span>
        <span className="block text-xs text-ink-3">CSE-4744</span>
      </span>
    </Link>
  );
}

function SidebarBody({ user, onNavigate }: { user: UserMe | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const roles = user?.roles ?? [];
  const nav = navFor(roles);

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-6 pt-5">
        <Brand />
      </div>
      <nav aria-label="Main" className="flex-1 px-3">
        <ul className="space-y-0.5">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`cv-focus relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150 ${
                    active ? "bg-raised text-ink" : "text-ink-2 hover:bg-raised/60 hover:text-ink"
                  }`}
                >
                  {active ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" /> : null}
                  <Icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {user ? (
        <div className="border-t border-line p-3">
          <div className="px-2 pb-3">
            <p className="truncate text-sm font-medium text-ink">{user.student_profile?.name || user.email}</p>
            <p className="truncate text-xs text-ink-3">
              {ROLE_LABEL[roles[0]] ?? "Member"}
              {user.student_profile?.student_id ? `, ${user.student_profile.student_id}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="cv-focus flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ user, children }: { user: UserMe | null; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-line bg-surface lg:block">
        <SidebarBody user={user} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="cv-focus grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-raised"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="cv-focus absolute right-3 top-4 grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-raised"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarBody user={user} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <main className="lg:pl-60">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
