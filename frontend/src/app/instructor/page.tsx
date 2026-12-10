"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { ContentManager } from "@/components/cv/content/ContentManager";
import { Field, SearchInput, Table, TabPanel, Tabs, Td, Th, localTime, rowClass } from "@/components/cv/data";
import { Alert, Button, buttonClass, EmptyState, PageHeader, Skeleton, inputClass } from "@/components/cv/primitives";
import CountUp from "@/components/reactbits/CountUp";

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

interface QuizResultRow {
  id: number;
  quiz_title: string;
  student_email: string;
  student_id: string;
  score: number;
  max_score: number;
  submitted_at: string | null;
}

type TabId = "attention" | "results" | "content";

const LOW = 25;

/** CountUp is JS-driven, so reduced-motion users get the final value directly. */
function Num({ value }: { value: number }) {
  const [reduce] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return reduce ? <>{value}</> : <CountUp to={value} duration={0.9} />;
}

export default function InstructorPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [grid, setGrid] = useState<InstructorGrid | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResultRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<TabId>("attention");

  const load = useCallback(async () => {
    const [u, g, r, c, qr] = await Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<InstructorGrid>("/api/instructor/grid"),
      apiFetch<RoomSummary[]>("/api/rooms"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<QuizResultRow[]>("/api/instructor/quizzes/results"),
    ]);
    setUser(u);
    setGrid(g);
    setRooms(r);
    setCourses(c);
    setQuizResults(qr);
    setLoaded(true);
  }, []);

  const initial = useCallback(() => {
    setLoadError("");
    load().catch((err) => setLoadError(err instanceof Error ? err.message : "The console couldn't load."));
  }, [load]);

  useEffect(initial, [initial]);

  const needsAttention = useMemo(
    () => (grid?.students ?? []).filter((s) => s.rooms.length > 0 && s.rooms.every((r) => r.total < LOW)),
    [grid]
  );

  return (
    <AppShell user={user}>
      <PageHeader
        title="Instructor console"
        description="See who needs help, review results, and add course content."
        action={
          <a href="/api/instructor/export" className={buttonClass("secondary")}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        }
      />

      {loadError ? (
        <Alert tone="danger" action={<Button variant="secondary" onClick={initial}>Try again</Button>}>
          {loadError}
        </Alert>
      ) : !loaded || !grid ? (
        <div role="status" aria-busy="true" aria-label="Loading console">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="mt-6 h-48 w-full rounded-card" />
        </div>
      ) : (
        <>
          <Tabs
            label="Instructor sections"
            idBase="inst"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "attention", label: "Needs attention", badge: grid.shared_flag_alerts.length + needsAttention.length },
              { id: "results", label: "Results" },
              { id: "content", label: "Content" },
            ]}
          />
          <TabPanel idBase="inst" active={tab}>
            {tab === "attention" ? (
              <Attention grid={grid} needsAttention={needsAttention} rooms={rooms} quizCount={quizResults.length} reload={load} />
            ) : tab === "results" ? (
              <Results grid={grid} quizResults={quizResults} />
            ) : (
              <ContentManager courses={courses} reload={load} />
            )}
          </TabPanel>

        </>
      )}
    </AppShell>
  );
}

function Attention({
  grid,
  needsAttention,
  rooms,
  quizCount,
  reload,
}: {
  grid: InstructorGrid;
  needsAttention: InstructorGrid["students"];
  rooms: RoomSummary[];
  quizCount: number;
  reload: () => Promise<void>;
}) {
  const cells = grid.students.flatMap((s) => s.rooms.map((r) => r.total));
  const mean = cells.length ? Math.round(cells.reduce((a, b) => a + b, 0) / cells.length) : 0;
  const exam = useAction();
  const [pendingRoom, setPendingRoom] = useState<number | null>(null);

  const toggle = async (room: RoomSummary) => {
    if (exam.busy) return;
    setPendingRoom(room.id);
    const ok = await exam.run(() =>
      apiFetch(`/api/instructor/rooms/${room.id}/exam-mode`, {
        method: "POST",
        body: JSON.stringify({ enabled: !room.exam_mode_enabled }),
      })
    );
    if (ok) await reload().catch(() => {});
    setPendingRoom(null);
  };

  return (
    <div className="space-y-8">
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        <Stat label="Students" value={grid.students.length} />
        <Stat label="Average room score" value={mean} suffix=" / 100" />
        <Stat label="Quiz submissions" value={quizCount} />
      </dl>

      <section aria-labelledby="att-heading">
        <h2 id="att-heading" className="text-xl font-semibold">
          Needs attention
        </h2>
        {grid.shared_flag_alerts.length === 0 && needsAttention.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="Nobody needs attention right now">
              Students who share flags, or score under 25 in every room they&apos;ve opened, appear here.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {grid.shared_flag_alerts.map((a) => (
              <li key={`a-${a.id}`} className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">Shared flag submitted</p>
                  <p className="mt-0.5 break-words font-mono text-xs text-ink-2">{a.details}</p>
                </div>
                <time dateTime={a.created_at} className="shrink-0 text-xs text-ink-2">
                  {localTime(a.created_at)}
                </time>
              </li>
            ))}
            {needsAttention.map((s) => (
              <li key={`s-${s.user_id}`} className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/5 px-4 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-ink">{s.name}</p>
                  <p className="mt-0.5 text-xs text-ink-2">
                    <span className="font-mono">{s.student_id}</span>. Under {LOW} in every room: not started or stuck.
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="exam-heading">
        <h2 id="exam-heading" className="text-xl font-semibold">
          Exam mode
        </h2>
        <p className="mt-1 max-w-[68ch] text-[13px] text-ink-2">
          Turning it on hides hints and concept explainers in that room, for graded lab tests.
        </p>
        {exam.error ? (
          <div className="mt-3">
            <Alert tone="danger">{exam.error}</Alert>
          </div>
        ) : null}
        {rooms.length === 0 ? (
          <p className="mt-4 text-[13px] text-ink-2">No practice rooms yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {rooms.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div>
                  <p className="text-sm font-medium text-ink">{r.title}</p>
                  <p className="text-xs text-ink-2">{r.exam_mode_enabled ? "Exam mode is on" : "Practice mode"}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={r.exam_mode_enabled}
                  aria-label={`Exam mode for ${r.title}`}
                  disabled={exam.busy}
                  onClick={() => toggle(r)}
                  className={`cv-focus relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-150 disabled:opacity-50 ${
                    r.exam_mode_enabled ? "bg-primary" : "bg-line-strong"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-ink transition-[left] duration-150 ${
                      r.exam_mode_enabled ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, suffix = "" }: { label: string; value: number; suffix?: string }) {
  return (
    <div>
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="mt-0.5 font-mono text-2xl font-semibold text-ink">
        <Num value={value} />
        <span className="text-base text-ink-3">{suffix}</span>
      </dd>
    </div>
  );
}

function Results({ grid, quizResults }: { grid: InstructorGrid; quizResults: QuizResultRow[] }) {
  const [query, setQuery] = useState("");

  const columns = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of grid.students) for (const r of s.rooms) map.set(r.room_id, r.room_title);
    return [...map.entries()];
  }, [grid]);

  const q = query.trim().toLowerCase();
  const students = grid.students.filter(
    (s) => !q || s.name.toLowerCase().includes(q) || s.student_id.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-10">
      <section aria-labelledby="grid-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="grid-heading" className="text-xl font-semibold">
            Room scores
          </h2>
          <SearchInput value={query} onChange={setQuery} label="Find a student" />
        </div>
        <div className="mt-4">
          {students.length === 0 ? (
            <EmptyState title={grid.students.length === 0 ? "No student activity yet" : "No students match"}>
              {grid.students.length === 0 ? "Scores appear here once students open a practice room." : "Try a different name or ID."}
            </EmptyState>
          ) : (
            <Table caption="Student scores by practice room, out of 100">
              <thead>
                <tr>
                  <Th sticky>Student</Th>
                  {columns.map(([id, title]) => (
                    <Th key={id}>{title}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.user_id} className={rowClass}>
                    <Td sticky>
                      <span className="block font-medium">{s.name}</span>
                      <span className="block font-mono text-xs text-ink-2">{s.student_id}</span>
                    </Td>
                    {columns.map(([id]) => {
                      const cell = s.rooms.find((r) => r.room_id === id);
                      if (!cell) return <Td key={id}><span className="text-ink-3">No data</span></Td>;
                      const low = cell.total < LOW;
                      return (
                        <Td key={id}>
                          <div className="flex min-w-[120px] items-center gap-2">
                            <span className="font-mono text-xs">{cell.total} / 100</span>
                            {low ? (
                              <span className="inline-flex items-center gap-1 text-xs text-warning">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Low
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, cell.total)}%` }} />
                          </div>
                        </Td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </section>

      <section aria-labelledby="quiz-heading">
        <h2 id="quiz-heading" className="text-xl font-semibold">
          Quiz results
        </h2>
        <div className="mt-4">
          {quizResults.length === 0 ? (
            <EmptyState title="No quiz attempts yet">Submitted attempts appear here.</EmptyState>
          ) : (
            <Table caption="Quiz scores">
              <thead>
                <tr>
                  <Th>Student ID</Th>
                  <Th>Quiz</Th>
                  <Th>Score</Th>
                  <Th>Submitted</Th>
                </tr>
              </thead>
              <tbody>
                {quizResults.map((qr) => (
                  <tr key={qr.id} className={rowClass}>
                    <Td mono>{qr.student_id}</Td>
                    <Td>{qr.quiz_title}</Td>
                    <Td mono>
                      {qr.score} / {qr.max_score}
                    </Td>
                    <Td>{qr.submitted_at ? localTime(qr.submitted_at) : "Not recorded"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </section>
    </div>
  );
}
