"use client";

import React, { useEffect, useState } from "react";
import { Download, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { RoomSummary, UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, PrimaryButton, StatusBadge } from "@/components/ui";

interface InstructorGrid {
  students: {
    user_id: number;
    email: string;
    name: string;
    student_id: string;
    rooms: { room_id: number; room_title: string; total: number }[];
  }[];
  shared_flag_alerts: { id: number; actor_id: number; details: string; created_at: string }[];
}

export default function InstructorPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [grid, setGrid] = useState<InstructorGrid | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [error, setError] = useState("");

  const loadAll = async () => {
    const [u, g, r] = await Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<InstructorGrid>("/api/instructor/grid"),
      apiFetch<RoomSummary[]>("/api/rooms"),
    ]);
    setUser(u);
    setGrid(g);
    setRooms(r);
  };

  useEffect(() => {
    loadAll().catch((err) => setError(err instanceof Error ? err.message : "Access denied"));
  }, []);

  const toggleExamMode = async (roomId: number, current: boolean) => {
    await apiFetch(`/api/instructor/rooms/${roomId}/exam-mode`, {
      method: "POST",
      body: JSON.stringify({ enabled: !current }),
    });
    await loadAll();
  };

  return (
    <AppShell user={user} title="Instructor Console">
      {error ? (
        <AlertBanner tone="danger" message={error} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              View all CSE-4744 students, toggle exam mode per room, and export pseudonymized research assessments.
            </p>
            <a href="/api/instructor/export">
              <PrimaryButton>
                <Download className="h-4 w-4" />
                Export Pseudonymized CSV
              </PrimaryButton>
            </a>
          </div>

          <Card title="Exam Mode Controls" subtitle="Exam mode hides hints and disables concept spoilers during graded lab tests.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{r.title}</div>
                    <StatusBadge tone={r.exam_mode_enabled ? "danger" : "neutral"}>
                      {r.exam_mode_enabled ? "Exam Mode ON" : "Practice Mode"}
                    </StatusBadge>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleExamMode(r.id, r.exam_mode_enabled)}
                    className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100"
                  >
                    Toggle
                  </button>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Shared-Flag Alerts" subtitle="Triggered when a student submits another student's HMAC flag.">
            {grid?.shared_flag_alerts.length ? (
              <ul className="space-y-2 text-sm">
                {grid.shared_flag_alerts.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-900">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-xs">{a.details}</span>
                    <span className="ml-auto text-xs text-red-700">{new Date(a.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No shared-flag incidents detected.</p>
            )}
          </Card>

          <Card title="Student × Room Progress Grid">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Student ID</th>
                    <th className="py-2 pr-4">Name</th>
                    {rooms.map((r) => (
                      <th key={r.id} className="py-2 pr-4">{r.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grid?.students.map((s) => (
                    <tr key={s.user_id}>
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{s.student_id}</td>
                      <td className="py-2.5 pr-4">{s.name}</td>
                      {s.rooms.map((rm) => (
                        <td key={rm.room_id} className="py-2.5 pr-4 font-mono text-xs">
                          {rm.total} / 100
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

