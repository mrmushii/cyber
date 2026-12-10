"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import type { CourseItem, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { Dialog } from "@/components/cv/Dialog";
import { Drawer } from "@/components/cv/Drawer";
import { ContentManager } from "@/components/cv/content/ContentManager";
import { Field, SearchInput, Table, TabPanel, Tabs, Td, Th, localTime, rowClass } from "@/components/cv/data";
import { Alert, Badge, Button, EmptyState, PageHeader, Skeleton, inputClass } from "@/components/cv/primitives";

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

type TabId = "users" | "labs" | "courses" | "content" | "audit";

const AUDIT_LIMIT = 200;

function statusTone(status: string) {
  return status === "active" ? "success" : status === "pending" ? "warning" : "danger";
}

export default function AdminPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [labs, setLabs] = useState<AdminLab[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<TabId>("users");

  const load = useCallback(async () => {
    const me = await apiFetch<UserMe>("/api/auth/me");
    if (!me.roles.includes("superadmin")) {
      window.location.href = "/dashboard";
      return;
    }
    const [us, cs, lb, lg] = await Promise.all([
      apiFetch<AdminUser[]>("/api/admin/users"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<AdminLab[]>("/api/admin/labs"),
      apiFetch<AuditItem[]>("/api/admin/audit-log"),
    ]);
    setUser(me);
    setUsers(us);
    setCourses(cs);
    setLabs(lb);
    setLogs(lg);
    setLoaded(true);
  }, []);

  const initial = useCallback(() => {
    setLoadError("");
    load().catch((err) => setLoadError(err instanceof Error ? err.message : "The console couldn't load."));
  }, [load]);

  useEffect(initial, [initial]);

  const pendingCount = users.filter((u) => u.status === "pending" && u.roles.includes("instructor")).length;

  return (
    <AppShell user={user}>
      <PageHeader title="Administration" description="Approve instructors, manage accounts and courses, and review activity." />

      {loadError ? (
        <Alert tone="danger" action={<Button variant="secondary" onClick={initial}>Try again</Button>}>
          {loadError}
        </Alert>
      ) : !loaded ? (
        <div role="status" aria-busy="true" aria-label="Loading administration">
          <Skeleton className="h-10 w-96" />
          <Skeleton className="mt-6 h-64 w-full rounded-card" />
        </div>
      ) : (
        <>
          <Tabs
            label="Administration sections"
            idBase="admin"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "users", label: "Users", badge: pendingCount },
              { id: "labs", label: "Labs" },
              { id: "courses", label: "Courses" },
              { id: "content", label: "Content" },
              { id: "audit", label: "Audit log" },
            ]}
          />
          <TabPanel idBase="admin" active={tab}>
            {tab === "users" ? (
              <UsersTab users={users} reload={load} />
            ) : tab === "labs" ? (
              <LabsTab labs={labs} />
            ) : tab === "courses" ? (
              <CoursesTab courses={courses} reload={load} />
            ) : tab === "content" ? (
              <ContentManager courses={courses} reload={load} />
            ) : (
              <AuditTab logs={logs} />
            )}
          </TabPanel>
        </>
      )}
    </AppShell>
  );
}

function UsersTab({ users, reload }: { users: AdminUser[]; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [suspending, setSuspending] = useState<AdminUser | null>(null);
  const [promoting, setPromoting] = useState<AdminUser | null>(null);
  const act = useAction();

  const mutate = async (fn: () => Promise<unknown>) => {
    if (act.busy) return;
    const ok = await act.run(fn);
    if (ok) await reload().catch(() => {});
  };

  const setRole = (u: AdminUser, role: string) =>
    mutate(() =>
      apiFetch(`/api/admin/users/${u.id}/roles`, { method: "POST", body: JSON.stringify({ role_name: role }) })
    );

  const pending = users.filter((u) => u.status === "pending" && u.roles.includes("instructor"));
  const q = query.trim().toLowerCase();
  const rows = users.filter((u) => !q || u.email.toLowerCase().includes(q));

  return (
    <div className="space-y-8">
      {act.error ? <Alert tone="danger">{act.error}</Alert> : null}

      {pending.length > 0 ? (
        <section aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="flex items-center gap-2 text-xl font-semibold">
            Waiting for approval
            <Badge tone="warning">{pending.length}</Badge>
          </h2>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-warning/30 bg-surface">
            {pending.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <span className="font-mono text-xs text-ink">{u.email}</span>
                <Button
                  disabled={act.busy}
                  onClick={() => mutate(() => apiFetch(`/api/admin/instructors/${u.id}/approve`, { method: "POST" }))}
                >
                  Approve instructor
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="users-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="users-heading" className="text-xl font-semibold">
            All users
          </h2>
          <SearchInput value={query} onChange={setQuery} label="Search by email" />
        </div>
        <div className="mt-4">
          {rows.length === 0 ? (
            <EmptyState title="No users match">Try a different email.</EmptyState>
          ) : (
            <Table caption="Users, roles and status">
              <thead>
                <tr>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const isSuper = u.roles.includes("superadmin");
                  return (
                    <tr key={u.id} className={rowClass}>
                      <Td mono>{u.email}</Td>
                      <Td>
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.roles[0] || "student"}
                          disabled={isSuper || act.busy}
                          onChange={(e) => (e.target.value === "superadmin" ? setPromoting(u) : setRole(u, e.target.value))}
                          className={`${inputClass} w-auto py-1.5 text-[13px]`}
                        >
                          <option value="student">Student</option>
                          <option value="instructor">Instructor</option>
                          <option value="superadmin">Superadmin</option>
                        </select>
                      </Td>
                      <Td>
                        <Badge tone={statusTone(u.status)}>{u.status}</Badge>
                      </Td>
                      <Td>
                        {u.status === "suspended" ? (
                          <Button
                            variant="secondary"
                            disabled={act.busy}
                            onClick={() => mutate(() => apiFetch(`/api/admin/users/${u.id}/activate`, { method: "POST" }))}
                          >
                            Reactivate
                          </Button>
                        ) : !isSuper ? (
                          <Button variant="danger" disabled={act.busy} onClick={() => setSuspending(u)}>
                            Suspend
                          </Button>
                        ) : (
                          <span className="text-ink-3">None</span>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      </section>

      <Dialog
        open={suspending !== null}
        title={`Suspend ${suspending?.email ?? "this user"}?`}
        onClose={() => setSuspending(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setSuspending(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const u = suspending;
                setSuspending(null);
                if (u) mutate(() => apiFetch(`/api/admin/users/${u.id}/suspend`, { method: "POST" }));
              }}
            >
              Suspend user
            </Button>
          </>
        }
      >
        They won&apos;t be able to sign in until you reactivate them.
      </Dialog>

      <Dialog
        open={promoting !== null}
        title={`Make ${promoting?.email ?? "this user"} a superadmin?`}
        onClose={() => setPromoting(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPromoting(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const u = promoting;
                setPromoting(null);
                if (u) setRole(u, "superadmin");
              }}
            >
              Make superadmin
            </Button>
          </>
        }
      >
        Superadmins can approve accounts, change roles and see the audit log.
      </Dialog>
    </div>
  );
}

function LabsTab({ labs }: { labs: AdminLab[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = labs.filter(
    (l) => !q || String(l.student_id).includes(q) || String(l.room_id).includes(q) || l.target_ip.includes(q) || l.status.toLowerCase().includes(q)
  );
  return (
    <section aria-labelledby="labs-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="labs-heading" className="text-xl font-semibold">
          Active and recent labs
        </h2>
        <SearchInput value={query} onChange={setQuery} label="Search labs" />
      </div>
      <div className="mt-4">
        {labs.length === 0 ? (
          <EmptyState title="No labs yet">Lab sessions appear here when students start them.</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState title="No labs match">Search by student ID, room ID, IP address or status.</EmptyState>
        ) : (
          <Table caption="Lab instances">
            <thead>
              <tr>
                <Th>Instance</Th>
                <Th>Student ID</Th>
                <Th>Room ID</Th>
                <Th>Target IP</Th>
                <Th>Workspace</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className={rowClass}>
                  <Td mono>{l.id}</Td>
                  <Td mono>{l.student_id}</Td>
                  <Td mono>{l.room_id}</Td>
                  <Td mono>{l.target_ip}</Td>
                  <Td>{l.attackbox_type}</Td>
                  <Td>
                    <Badge tone={l.status === "running" ? "success" : "neutral"}>{l.status}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </section>
  );
}

function CoursesTab({ courses, reload }: { courses: CourseItem[]; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const act = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const ok = await act.run(async () => {
      await apiFetch("/api/admin/courses", { method: "POST", body: JSON.stringify({ code, title }) });
      setCode("");
      setTitle("");
    }, `Created the course "${name}".`);
    if (ok) await reload().catch(() => {});
  };

  return (
    <section aria-labelledby="courses-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="courses-heading" className="text-xl font-semibold">
          Courses
        </h2>
        <Button
          onClick={() => {
            act.reset();
            setOpen(true);
          }}
        >
          Create course
        </Button>
      </div>
      <div className="mt-4">
        {courses.length === 0 ? (
          <EmptyState title="No courses yet">Create the first course to start adding modules and topics.</EmptyState>
        ) : (
          <Table caption="Courses">
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Title</Th>
                <Th>Modules</Th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id} className={rowClass}>
                  <Td mono>{c.code}</Td>
                  <Td>{c.title}</Td>
                  <Td mono>{c.modules.length}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <Drawer open={open} onClose={() => !act.busy && setOpen(false)} title="Create course">
        <form onSubmit={submit} className="space-y-4">
          {act.ok ? <Alert tone="success">{act.ok}</Alert> : null}
          {act.error ? <Alert tone="danger">{act.error}</Alert> : null}
          <Field label="Course code" htmlFor="c-code">
            <input id="c-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CSE-4745" className={`${inputClass} font-mono`} />
          </Field>
          <Field label="Course title" htmlFor="c-title">
            <input id="c-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </Field>
          <Button type="submit" disabled={act.busy} className="w-full">
            {act.busy ? "Saving…" : "Create course"}
          </Button>
        </form>
      </Drawer>
    </section>
  );
}

function AuditTab({ logs }: { logs: AuditItem[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      logs.filter(
        (l) =>
          !q ||
          l.action.toLowerCase().includes(q) ||
          l.target.toLowerCase().includes(q) ||
          String(l.actor_id ?? "").includes(q) ||
          (l.details ?? "").toLowerCase().includes(q)
      ),
    [logs, q]
  );
  const rows = matches.slice(0, AUDIT_LIMIT);

  return (
    <section aria-labelledby="audit-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="audit-heading" className="text-xl font-semibold">
          Audit log
        </h2>
        <SearchInput value={query} onChange={setQuery} label="Search actor, action or target" />
      </div>
      <div className="mt-4">
        {logs.length === 0 ? (
          <EmptyState title="Nothing recorded yet">Account and lab actions are logged here.</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState title="No entries match">Try a different search.</EmptyState>
        ) : (
          <>
            <Table caption="Audit log entries">
              <thead>
                <tr>
                  <Th>Time</Th>
                  <Th>Actor ID</Th>
                  <Th>Action</Th>
                  <Th>Target</Th>
                  <Th>Details</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={rowClass}>
                    <Td>
                      <time dateTime={l.created_at} title={l.created_at}>
                        {localTime(l.created_at)}
                      </time>
                    </Td>
                    <Td mono>{l.actor_id ?? "System"}</Td>
                    <Td mono>{l.action}</Td>
                    <Td mono>{l.target}</Td>
                    <Td>
                      <span className="block max-w-[40ch] break-words text-ink-2">{l.details ?? ""}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {matches.length > AUDIT_LIMIT ? (
              <p className="mt-3 text-[13px] text-ink-2">
                Showing the first {AUDIT_LIMIT} of {matches.length} entries. Search to narrow them down.
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
