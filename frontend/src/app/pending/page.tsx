"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { AppShell, Card } from "@/components/ui";

export default function PendingPage() {
  const [user, setUser] = useState<UserMe | null>(null);

  useEffect(() => {
    apiFetch<UserMe>("/api/auth/me")
      .then((u) => {
        if (u.status === "active") {
          window.location.href = "/instructor";
          return;
        }
        setUser(u);
      })
      .catch(() => {
        window.location.href = "/";
      });
  }, []);

  return (
    <AppShell user={user} title="Account Pending Approval">
      <div className="mx-auto max-w-lg">
        <Card>
          <div className="flex flex-col items-center text-center py-6">
            <Clock className="h-10 w-10 text-amber-600 mb-3" />
            <h2 className="text-lg font-semibold text-slate-900">Waiting for Superadmin Approval</h2>
            <p className="mt-2 text-sm text-slate-600">
              Your instructor account ({user?.email}) has been created. Once a superadmin approves it, you will have full access to manage CSE-4744 materials, rooms, and exam mode.
            </p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

