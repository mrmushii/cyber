"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, Monitor, TerminalSquare } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { parseServerTime } from "@/lib/time";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { CompetencyStrip, SKILLS, type SkillScores } from "@/components/cv/CompetencyStrip";
import { LearningCard, roomStatus } from "@/components/cv/LearningCard";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  difficultyTone,
} from "@/components/cv/primitives";

interface UpcomingQuiz {
  id: number;
  topic_id: number;
  title: string;
  time_limit_minutes: number;
  max_attempts: number;
  attempts_used: number;
  closes_at: string | null;
}

interface DashboardData {
  user: UserMe;
  courses: CourseItem[];
  rooms: RoomSummary[];
  quizzes: UpcomingQuiz[];
}

const ZERO: SkillScores = { recognition: 0, explanation: 0, remediation: 0, verification: 0 };

function modeLabel(room: RoomSummary) {
  return room.lab_mode === "browser_crypto" ? "Runs in your browser" : "Kali workspace and target app";
}

function firstName(user: UserMe) {
  return (user.student_profile?.name || user.email.split("@")[0]).split(/\s+/)[0];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<RoomSummary[]>("/api/rooms"),
      apiFetch<UpcomingQuiz[]>("/api/quizzes/upcoming"),
    ])
      .then(([user, courses, rooms, quizzes]) => {
        if (user.student_profile && !user.student_profile.completed) {
          window.location.href = "/onboarding";
          return;
        }
        setData({ user, courses, rooms, quizzes });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "The dashboard couldn't load."));
  }, []);

  useEffect(load, [load]);

  return (
    <AppShell user={data?.user ?? null}>
      {error ? (
        <Alert tone="danger" action={<Button variant="secondary" onClick={load}>Try again</Button>}>
          {error}
        </Alert>
      ) : data ? (
        <Dashboard data={data} />
      ) : (
        <DashboardSkeleton />
      )}
    </AppShell>
  );
}

function Dashboard({ data }: { data: DashboardData }) {
  const { user, courses, rooms, quizzes } = data;

  const started = rooms.filter((r) => r.competencies.total > 0);
  const averages = useMemo<SkillScores>(() => {
    if (started.length === 0) return ZERO;
    const out = { ...ZERO };
    for (const s of SKILLS) {
      out[s.key] = Math.round(started.reduce((sum, r) => sum + r.competencies[s.key], 0) / started.length);
    }
    return out;
  }, [started]);

  const continueRoom =
    rooms.find((r) => r.competencies.total > 0 && r.competencies.total < 100) ??
    rooms.find((r) => r.competencies.total === 0);

  return (
    <>
      <PageHeader title={`Welcome back, ${firstName(user)}`} description="Pick up where you left off, or start something new." />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <ContinueCard rooms={rooms} room={continueRoom} />

        <section aria-labelledby="skills-heading" className="rounded-card border border-line bg-surface p-6">
          <h2 id="skills-heading" className="text-base font-semibold text-ink">
            Your four skills
          </h2>
          <p className="mt-1 text-[13px] text-ink-2">
            {started.length > 0
              ? `Average across ${started.length} started ${started.length === 1 ? "room" : "rooms"}. Each skill is worth 25 points.`
              : "Start a practice room to see your scores. Each skill is worth 25 points."}
          </p>
          <CompetencyStrip scores={averages} size="lg" legend className="mt-6" />
        </section>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="rooms-heading">
            <h2 id="rooms-heading" className="text-xl font-semibold text-ink">
              Training rooms
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-2">Hands-on labs: attack a target, explain it, then fix it.</p>
            {rooms.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No practice rooms yet">Your instructor will open them here.</EmptyState>
              </div>
            ) : (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {rooms.map((room) => (
                  <li key={room.id}>
                    <LearningCard
                      eyebrow={room.lab_mode === "browser_crypto" ? "Browser lab" : "Attack box"}
                      icon={room.lab_mode === "browser_crypto" ? <Monitor className="h-4 w-4" /> : <TerminalSquare className="h-4 w-4" />}
                      title={room.title}
                      description={room.description}
                      status={roomStatus(room.competencies.total)}
                      href={`/rooms/${room.id}`}
                      cta={room.competencies.total === 0 ? "Start room" : room.competencies.total >= 100 ? "Review room" : "Resume room"}
                    >
                      <div className="mb-3">
                        <Badge tone={difficultyTone(room.difficulty)}>{room.difficulty}</Badge>
                      </div>
                      <CompetencyStrip scores={room.competencies} size="sm" />
                    </LearningCard>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {courses.map((course) => (
            <section key={course.id} aria-labelledby={`course-${course.id}`}>
              <h2 id={`course-${course.id}`} className="text-xl font-semibold text-ink">
                Classes
              </h2>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {course.title} <span className="font-mono text-xs text-ink-3">{course.code}</span>
              </p>
              {course.modules.map((mod) => (
                <div key={mod.id} className="mt-6">
                  <h3 className="text-sm font-semibold text-ink">{mod.title}</h3>
                  <p className="text-[13px] text-ink-2">{mod.description}</p>
                  <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {mod.topics.map((topic) => {
                      const topicRooms = rooms.filter((r) => r.topic_id === topic.id);
                      const avg = topicRooms.length
                        ? Math.round(topicRooms.reduce((sum, r) => sum + r.competencies.total, 0) / topicRooms.length)
                        : null;
                      return (
                        <li key={topic.id}>
                          <LearningCard
                            eyebrow={`Class ${mod.order}.${topic.order}`}
                            icon={<BookOpen className="h-4 w-4" />}
                            title={topic.title}
                            description={topic.summary}
                            status={avg === null ? undefined : roomStatus(avg)}
                            href={`/topics/${topic.id}`}
                            cta="Open class"
                          >
                            <p className="text-xs text-ink-2">
                              {topicRooms.length === 0
                                ? "Reading and videos"
                                : `${topicRooms.length} training ${topicRooms.length === 1 ? "room" : "rooms"} · ${avg} / 100`}
                            </p>
                          </LearningCard>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>

        <aside className="space-y-5">
          <Card title={`Upcoming quizzes (${quizzes.length})`}>
            {quizzes.length === 0 ? (
              <p className="text-[13px] text-ink-2">No quizzes are open right now.</p>
            ) : (
              <ul className="space-y-2">
                {quizzes.map((q) => (
                  <li key={q.id}>
                    <Link
                      href={`/quizzes/${q.id}`}
                      className="cv-focus block rounded-lg border border-line px-3.5 py-3 transition-colors duration-150 hover:border-line-strong hover:bg-raised"
                    >
                      <span className="block text-sm font-medium text-ink">{q.title}</span>
                      <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-2">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {q.time_limit_minutes} min
                        </span>
                        <span>
                          Attempts {q.attempts_used} of {q.max_attempts}
                        </span>
                        {q.closes_at ? <span>Closes {parseServerTime(q.closes_at).toLocaleDateString()}</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <CheckInCard />
        </aside>
      </div>

    </>
  );
}

function ContinueCard({ rooms, room }: { rooms: RoomSummary[]; room: RoomSummary | undefined }) {
  if (rooms.length === 0) {
    return <EmptyState title="No practice rooms yet">Your instructor will open them here.</EmptyState>;
  }
  if (!room) {
    return (
      <section className="rounded-card border border-line bg-surface p-6">
        <h2 className="text-base font-semibold text-ink">Every practice room is verified</h2>
        <p className="mt-1 text-[13px] text-ink-2">You've reached 100 in every room. Review a topic or retake a quiz.</p>
      </section>
    );
  }
  const fresh = room.competencies.total === 0;
  return (
    <section aria-labelledby="continue-heading" className="flex flex-col rounded-card border border-line-strong bg-surface p-6">
      <p className="text-[13px] text-ink-2">{fresh ? "Next room" : "Continue where you left off"}</p>
      <h2 id="continue-heading" className="mt-1 text-xl font-semibold text-ink">
        {room.title}
      </h2>
      <p className="mt-1.5 line-clamp-2 max-w-[60ch] text-[13px] text-ink-2">{room.description}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone={difficultyTone(room.difficulty)}>{room.difficulty}</Badge>
        <span className="text-xs text-ink-2">{modeLabel(room)}</span>
      </div>
      <CompetencyStrip scores={room.competencies} className="mt-5" />
      <div className="mt-auto pt-6">
        <ButtonLink href={`/rooms/${room.id}`}>{fresh ? "Start room" : "Resume room"}</ButtonLink>
      </div>
    </section>
  );
}

function CheckInCard() {
  const [phase, setPhase] = useState<"pre" | "post">("pre");
  const [confidence, setConfidence] = useState(3);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await apiFetch("/api/auth/pre-post-form", {
        method: "POST",
        body: JSON.stringify({ phase, responses: { confidence } }),
      });
      setStatus({ tone: "success", text: `Saved your ${phase === "pre" ? "before" : "after"}-the-lab reflection.` });
    } catch (err) {
      setStatus({ tone: "danger", text: err instanceof Error ? err.message : "The reflection wasn't saved." });
    } finally {
      setSaving(false);
    }
  };

  const segment = (active: boolean) =>
    `cv-focus flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-md text-[13px] font-medium transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
      active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
    }`;

  return (
    <Card title="Learning check-in" description="A short research question for CSE-4744.">
      <form onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="sr-only">When are you answering?</legend>
          <div className="flex gap-1 rounded-lg border border-line p-1">
            {(["pre", "post"] as const).map((p) => (
              <label key={p} className={segment(phase === p)}>
                <input type="radio" name="phase" value={p} checked={phase === p} onChange={() => setPhase(p)} className="sr-only" />
                {p === "pre" ? "Before the lab" : "After the lab"}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-[13px] text-ink">How confident are you fixing web vulnerabilities?</legend>
          <div className="mt-2 grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((v) => (
              <label
                key={v}
                className={`flex min-h-10 cursor-pointer items-center justify-center rounded-lg border font-mono text-sm transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                  confidence === v ? "border-primary bg-primary/10 text-ink" : "border-line text-ink-2 hover:border-line-strong"
                }`}
              >
                <input type="radio" name="confidence" value={v} checked={confidence === v} onChange={() => setConfidence(v)} className="sr-only" />
                {v}
              </label>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-3">
            <span>Not at all</span>
            <span>Very</span>
          </div>
        </fieldset>
        {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
        <Button type="submit" variant="secondary" disabled={saving} className="w-full">
          {saving ? "Saving…" : "Save reflection"}
        </Button>
      </form>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
        <Skeleton className="h-64 rounded-card" />
      </div>
    </div>
  );
}
