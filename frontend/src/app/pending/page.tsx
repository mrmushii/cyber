"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { CenteredShell } from "@/components/cv/CenteredShell";
import { Alert, Button, Skeleton } from "@/components/cv/primitives";

export default function PendingPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    setChecking(true);
    setError("");
    try {
      const u = await apiFetch<UserMe>("/api/auth/me");
      if (u.status === "active") {
        window.location.href = u.roles.includes("superadmin") ? "/admin" : "/instructor";
        return;
      }
      setUser(u);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/\(401\)|not authenticated|unauthor/i.test(msg)) {
        window.location.href = "/";
        return;
      }
      setError("Your status couldn't be checked. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const signOut = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  };

  const suspended = user?.status === "suspended";

  return (
    <CenteredShell
      title={suspended ? "This account is suspended" : "Your account is waiting for approval"}
      description={
        suspended
          ? "Contact the course superadmin to get access back."
          : "A superadmin approves instructor accounts. You'll get access as soon as they do."
      }
    >
      {!user && checking ? (
        <div role="status" aria-busy="true" aria-label="Checking your account" className="space-y-3">
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {user ? (
            <p className="flex items-center gap-2.5 text-[13px] text-ink-2">
              <Clock className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              Signed in as <span className="break-all font-mono text-ink">{user.email}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            {!suspended ? (
              <Button onClick={check} disabled={checking}>
                {checking ? "Checking…" : "Check again"}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      )}
    </CenteredShell>
  );
}
