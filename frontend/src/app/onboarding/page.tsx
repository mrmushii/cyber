"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, PrimaryButton } from "@/components/ui";

const DEPARTMENTS = ["CSE", "EEE", "ETE", "CCE", "BBA", "ELL"];
const SEMESTERS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export default function OnboardingPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("CSE");
  const [semester, setSemester] = useState("8th");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<UserMe>("/api/auth/me")
      .then((u) => {
        setUser(u);
        if (u.student_profile?.name) setName(u.student_profile.name);
      })
      .catch(() => {
        window.location.href = "/";
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/auth/student/profile", {
        method: "POST",
        body: JSON.stringify({ name, department, semester }),
      });
      window.location.href = "/dashboard";
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save profile");
    }
  };

  return (
    <AppShell user={user} title="Complete Your Student Profile">
      <div className="mx-auto max-w-lg">
        <Card subtitle="Confirm your IIUC academic details to unlock CSE-4744 labs and quizzes.">
          {error ? <div className="mb-4"><AlertBanner tone="danger" message={error} /></div> : null}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="stu-id" className="block text-xs font-medium text-slate-700 mb-1">
                Student ID (locked from IIUC email)
              </label>
              <input
                id="stu-id"
                disabled
                value={user?.student_profile?.student_id || ""}
                className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-sm text-slate-600"
              />
            </div>
            <div>
              <label htmlFor="stu-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="stu-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="stu-dept" className="block text-xs font-medium text-slate-700 mb-1">
                  Department
                </label>
                <select
                  id="stu-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="stu-sem" className="block text-xs font-medium text-slate-700 mb-1">
                  Semester
                </label>
                <select
                  id="stu-sem"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {SEMESTERS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <PrimaryButton type="submit" className="w-full">
              Continue to Dashboard
            </PrimaryButton>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}

