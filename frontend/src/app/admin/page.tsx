"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, PrimaryButton, StatusBadge } from "@/components/ui";

interface AdminUser {
  id: number;
  email: string;
  auth_provider: string;
  status: string;
  roles: string[];
}

interface AdminLab {
  id: string;
  student_id: number;
  room_id: number;
  target_ip: string;
  attackbox_type: string;
  status: string;
}

interface AuditItem {
  id: number;
  actor_id: number | null;
  action: string;
  target: string;
  details: string | null;
  created_at: string;
}

export default function AdminPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [labs, setLabs] = useState<AdminLab[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    const [u, us, cs, lb, lg] = await Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<AdminUser[]>("/api/admin/users"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<AdminLab[]>("/api/admin/labs"),
      apiFetch<AuditItem[]>("/api/admin/audit-log"),
    ]);
    setUser(u);
    setUsers(us);
    setCourses(cs);
    setLabs(lb);
    setLogs(lg);
  };

  useEffect(() => {
    loadAll().catch((err) => setError(err instanceof Error ? err.message : "Superadmin access required"));
  }, []);

  const approveInstructor = async (id: number) => {
    await apiFetch(`/api/admin/instructors/${id}/approve`, { method: "POST" });
    await loadAll();
  };

  const suspendUser = async (id: number) => {
    await apiFetch(`/api/admin/users/${id}/suspend`, { method: "POST" });
    await loadAll();
  };

  const activateUser = async (id: number) => {
    await apiFetch(`/api/admin/users/${id}/activate`, { method: "POST" });
    await loadAll();
  };

  const changeRole = async (id: number, roleName: string) => {
    await apiFetch(`/api/admin/users/${id}/roles`, {
      method: "POST",
      body: JSON.stringify({ role_name: roleName }),
    });
    await loadAll();
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/admin/courses", {
      method: "POST",
      body: JSON.stringify({ code: courseCode, title: courseTitle }),
    });
    setCourseCode("");
    setCourseTitle("");
    await loadAll();
  };

  return (
    <AppShell user={user} title="Superadmin Console">
      {error ? (
        <AlertBanner tone="danger" message={error} />
      ) : (
        <div className="space-y-6">
          <Card title="Users, Roles & Instructor Approvals">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{u.email}</td>
                      <td className="py-2.5 pr-4">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.roles[0] || "student"}
                          disabled={u.roles.includes("superadmin")}
                          onChange={(e) => changeRole(u.id, e.target.value)}
                          className="rounded border border-slate-200 px-2 py-1 text-xs"
                        >
                          <option value="student">student</option>
                          <option value="instructor">instructor</option>
                          <option value="superadmin">superadmin</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-4">
                        <StatusBadge tone={u.status === "active" ? "success" : u.status === "pending" ? "warn" : "danger"}>
                          {u.status}
                        </StatusBadge>
                      </td>
                      <td className="py-2.5 flex gap-2">
                        {u.status === "pending" && u.roles.includes("instructor") ? (
                          <button
                            type="button"
                            onClick={() => approveInstructor(u.id)}
                            className="cursor-pointer rounded bg-teal-700 px-2.5 py-1 text-xs text-white hover:bg-teal-800"
                          >
                            Approve
                          </button>
                        ) : null}
                        {u.status === "suspended" ? (
                          <button
                            type="button"
                            onClick={() => activateUser(u.id)}
                            className="cursor-pointer rounded border border-emerald-300 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-50"
                          >
                            Reactivate
                          </button>
                        ) : !u.roles.includes("superadmin") ? (
                          <button
                            type="button"
                            onClick={() => suspendUser(u.id)}
                            className="cursor-pointer rounded border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                          >
                            Suspend
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Courses">
            <ul className="mb-4 space-y-1 text-sm">
              {courses.map((c) => (
                <li key={c.id} className="font-mono text-xs">
                  <strong>{c.code}</strong> — {c.title}
                </li>
              ))}
            </ul>
            <form onSubmit={handleCreateCourse} className="flex flex-wrap gap-2">
              <input
                required
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="CSE-4745"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
              />
              <input
                required
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Course Title"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <PrimaryButton type="submit">Add Course</PrimaryButton>
            </form>
          </Card>

          <Card title="Active & Recent Labs">
            {labs.length === 0 ? (
              <p className="text-sm text-slate-500">No lab instances recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Instance</th>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Target IP</th>
                      <th className="py-2 pr-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {labs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-4">{l.id}</td>
                        <td className="py-2 pr-4">{l.student_id}</td>
                        <td className="py-2 pr-4">{l.target_ip}</td>
                        <td className="py-2 pr-4">{l.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Audit Log">
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs font-mono">
              {logs.map((l) => (
                <div key={l.id} className="py-2 flex flex-wrap gap-3">
                  <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
                  <span className="font-semibold text-teal-700">{l.action}</span>
                  <span>{l.target}</span>
                  {l.details ? <span className="text-slate-500">{l.details}</span> : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
