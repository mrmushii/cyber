"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Globe, KeyRound, Lock, Monitor, Network, TerminalSquare, type LucideIcon } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { CardCover, CoverChip } from "@/components/cv/CardCover";
import { CompetencyStrip, SKILLS, type SkillScores } from "@/components/cv/CompetencyStrip";
import { InlineMarkdown } from "@/components/cv/InlineMarkdown";
import { LearningCard, roomStatus } from "@/components/cv/LearningCard";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card as Panel,
  EmptyState,
  Skeleton,
  difficultyTone,
} from "@/components/cv/primitives";
import CountUp from "@/components/reactbits/CountUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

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

/** One glyph per module, in module order. Cover colours follow the same index. */
const MODULE_GLYPHS: LucideIcon[] = [Network, Globe, KeyRound, Lock];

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
  const openQuizzes = quizzes.filter((q) => q.attempts_used < q.max_attempts);
  const verified = rooms.filter((r) => r.competencies.total >= 100).length;
  const classCount = courses.reduce((n, c) => n + c.modules.reduce((m, mod) => m + mod.topics.length, 0), 0);

  const averages: SkillScores = { ...ZERO };
  if (started.length > 0) {
    for (const sk of SKILLS) {
      averages[sk.key] = Math.round(started.reduce((sum, r) => sum + r.competencies[sk.key], 0) / started.length);
    }
  }
  const averageTotal = SKILLS.reduce((sum, s) => sum + averages[s.key], 0);

  const continueRoom =
    rooms.find((r) => r.competencies.total > 0 && r.competencies.total < 100) ??
    rooms.find((r) => r.competencies.total === 0);

  // Rooms the student has touched, unfinished first; if none yet, every room so they can start one.
  const resumeRooms =
    started.length > 0
      ? [...started].sort((x, y) => Number(x.competencies.total >= 100) - Number(y.competencies.total >= 100)).slice(0, 4)
      : rooms.slice(0, 4);

  const paths = courses.flatMap((course) =>
    course.modules.map((mod, index) => {
      const topicIds = new Set(mod.topics.map((t) => t.id));
      const pathRooms = rooms.filter((r) => topicIds.has(r.topic_id));
      const avg = pathRooms.length
        ? Math.round(pathRooms.reduce((sum, r) => sum + r.competencies.total, 0) / pathRooms.length)
        : null;
      const materialCount = mod.topics.reduce((n, t) => n + t.materials.length, 0);
      return { mod, index, materialCount, avg };
    }),
  );

  const stats = [
    { label: "Rooms verified", value: verified, suffix: ` / ${rooms.length}` },
    { label: "Average skill score", value: averageTotal, suffix: " / 100" },
    { label: "Classes", value: classCount, suffix: "" },
    { label: "Quizzes open", value: openQuizzes.length, suffix: "" },
  ];

  return (
    <>
      <header className="mb-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">Dashboard</p>
        <h1 className="mt-2 text-[2.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          Welcome back, {firstName(user)}
        </h1>
        <p className="mt-2 max-w-[56ch] text-[15px] leading-[1.55] text-ink-2">Pick up where you left off, or start something new.</p>
      </header>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((st) => (
          <div key={st.label} className="rounded-card border border-line bg-surface px-5 py-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{st.label}</dt>
            <dd className="mt-2 flex items-baseline gap-1 font-mono text-[1.75rem] font-semibold leading-none tabular-nums text-ink">
              <CountUp to={st.value} duration={1} trigger="load" />
              {st.suffix ? <span className="text-sm font-normal text-ink-3">{st.suffix}</span> : null}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <FeaturedCard rooms={rooms} room={continueRoom} seed={continueRoom?.topic_id ?? 0} />
        <Card className="gap-0 rounded-card border border-line bg-surface p-6 ring-0">
          <CardHeader className="p-0">
            <CardTitle className="text-lg font-semibold tracking-[-0.01em] text-ink">Your four skills</CardTitle>
            <CardDescription className="text-sm leading-[1.55] text-ink-2">
              {started.length > 0
                ? `Average across ${started.length} started ${started.length === 1 ? "room" : "rooms"}. Each skill is worth 25 points.`
                : "Start a training room to see your scores. Each skill is worth 25 points."}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 pt-6">
            <CompetencyStrip scores={averages} size="lg" legend />
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="resume-heading" className="mt-14">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="resume-heading" className="text-xl font-semibold tracking-[-0.01em] text-ink">
            {started.length > 0 ? "Jump back in" : "Training rooms"}
          </h2>
        </div>
        {resumeRooms.length === 0 ? (
          <EmptyState title="No training rooms yet">Your instructor will open them here.</EmptyState>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {resumeRooms.map((room) => {
              const browser = room.lab_mode === "browser_crypto";
              const Glyph = browser ? Monitor : TerminalSquare;
              const total = room.competencies.total;
              return (
                <li key={room.id}>
                  <LearningCard
                    eyebrow={browser ? "Browser lab" : "Attack box"}
                    title={room.title}
                    description={room.description}
                    status={roomStatus(total)}
                    href={`/rooms/${room.id}`}
                    cta={total === 0 ? "Start room" : total >= 100 ? "Review room" : "Resume room"}
                    media={
                      <CardCover
                        seed={room.topic_id}
                        glyph={<Glyph />}
                        start={<CoverChip>{browser ? "Runs in browser" : "Kali + target"}</CoverChip>}
                        end={<CoverChip>{room.difficulty}</CoverChip>}
                      />
                    }
                  >
                    <CompetencyStrip scores={room.competencies} size="sm" />
                  </LearningCard>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="paths-heading" className="mt-14">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="paths-heading" className="text-xl font-semibold tracking-[-0.01em] text-ink">Learning paths</h2>
          <ButtonLink href="/resources" variant="ghost">All resources</ButtonLink>
        </div>
        {paths.length === 0 ? (
          <EmptyState title="No learning paths yet">Your instructor will add them here.</EmptyState>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {paths.map(({ mod, index, materialCount, avg }) => {
              const Glyph = MODULE_GLYPHS[index % MODULE_GLYPHS.length] ?? BookOpen;
              return (
                <li key={mod.id}>
                  <LearningCard
                    eyebrow={`Path ${mod.order}`}
                    title={mod.title.replace(/^\d+\s+/, "")}
                    description={mod.description}
                    status={avg === null ? undefined : roomStatus(avg)}
                    href={`/resources#module-${mod.id}`}
                    cta="Open path"
                    media={
                      <CardCover
                        seed={mod.id}
                        glyph={<Glyph />}
                        start={<CoverChip>{mod.topics.length} {mod.topics.length === 1 ? "class" : "classes"}</CoverChip>}
                        end={<CoverChip>{materialCount} {materialCount === 1 ? "resource" : "resources"}</CoverChip>}
                      />
                    }
                  >
                    {avg === null ? null : (
                      <div>
                        <div className="mb-2 flex justify-between text-xs text-ink-2">
                          <span>Lab progress</span>
                          <span className="font-mono tabular-nums">{avg}%</span>
                        </div>
                        <Progress value={avg} aria-label={`${mod.title} progress`} />
                      </div>
                    )}
                  </LearningCard>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Learning check-in" className="mt-16 max-w-md">
        <CheckInCard />
      </section>
    </>
  );
}

function FeaturedCard({ rooms, room, seed }: { rooms: RoomSummary[]; room: RoomSummary | undefined; seed: number }) {
  if (rooms.length === 0) {
    return <EmptyState title="No training rooms yet">Your instructor will open them here.</EmptyState>;
  }
  if (!room) {
    return (
      <Card className="justify-center gap-0 rounded-card border border-line bg-surface p-8 ring-0">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-ink">Every training room is verified</h2>
        <p className="mt-1.5 text-sm leading-[1.55] text-ink-2">You&apos;ve reached 100 in every room. Review a class or retake a quiz.</p>
      </Card>
    );
  }
  const fresh = room.competencies.total === 0;
  const browser = room.lab_mode === "browser_crypto";
  const Glyph = browser ? Monitor : TerminalSquare;
  return (
    <Card className="grid gap-0 overflow-hidden rounded-card border border-line-strong bg-surface p-0 ring-0 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <CardCover seed={seed} glyph={<Glyph />} className="min-h-44 md:min-h-full" />
      <section aria-labelledby="continue-heading" className="flex flex-col p-7">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
          {fresh ? "Next room" : "Continue where you left off"}
        </p>
        <h2 id="continue-heading" className="mt-2 text-2xl font-semibold leading-[1.2] tracking-[-0.02em] text-ink">
          {room.title}
        </h2>
        <p className="mt-2 line-clamp-2 max-w-[60ch] text-sm leading-[1.55] text-ink-2">
          <InlineMarkdown text={room.description} />
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone={difficultyTone(room.difficulty)}>{room.difficulty}</Badge>
          <span className="text-xs text-ink-2">{browser ? "Runs in your browser" : "Kali workspace and target app"}</span>
        </div>
        <CompetencyStrip scores={room.competencies} className="mt-5" />
        <div className="mt-auto pt-6">
          <ButtonLink href={`/rooms/${room.id}`}>{fresh ? "Start room" : "Resume room"}</ButtonLink>
        </div>
      </section>
    </Card>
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
    <Panel title="Learning check-in" description="A short research question for CSE-4744.">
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
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-10 w-80" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-card" />
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
      <Skeleton className="mt-14 h-11 w-80" />
      <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-card" />
        ))}
      </div>
    </div>
  );
}
