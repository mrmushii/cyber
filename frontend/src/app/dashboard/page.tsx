"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, Terminal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, CompetencyMeter, PrimaryButton, ProgressBar, StatusBadge } from "@/components/ui";

interface UpcomingQuiz {
  id: number;
  topic_id: number;
  title: string;
  time_limit_minutes: number;
  max_attempts: number;
  attempts_used: number;
  closes_at: string | null;
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [upcomingQuizzes, setUpcomingQuizzes] = useState<UpcomingQuiz[]>([]);
  const [formPhase, setFormPhase] = useState<"pre" | "post">("pre");
  const [confidence, setConfidence] = useState("3");
  const [formSaved, setFormSaved] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<RoomSummary[]>("/api/rooms"),
      apiFetch<UpcomingQuiz[]>("/api/quizzes/upcoming"),
    ])
      .then(([u, c, r, uq]) => {
        if (u.student_profile && !u.student_profile.completed) {
          window.location.href = "/onboarding";
          return;
        }
        setUser(u);
        setCourses(c);
        setRooms(r);
        setUpcomingQuizzes(uq);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load dashboard"));
  }, []);

  const handleResearchForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSaved("");
    await apiFetch("/api/auth/pre-post-form", {
      method: "POST",
      body: JSON.stringify({ phase: formPhase, responses: { confidence: Number(confidence) } }),
    });
    setFormSaved(`Saved ${formPhase}-lab learning reflection.`);
  };

  const firstRoom = rooms[0];
  const avgScore =
    rooms.length > 0 ? Math.round(rooms.reduce((acc, r) => acc + r.competencies.total, 0) / rooms.length) : 0;

  return (
    <AppShell user={user} title="Student Dashboard">
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <div className="space-y-6">
          {firstRoom ? (
            <Card className="border-teal-200 bg-teal-50/50">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <StatusBadge tone="success">Continue where you left off</StatusBadge>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">{firstRoom.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{firstRoom.description}</p>
                </div>
                <Link href={`/rooms/${firstRoom.id}`}>
                  <PrimaryButton>
                    <Terminal className="h-4 w-4" />
                    Open Practice Room
                    <ArrowRight className="h-4 w-4" />
                  </PrimaryButton>
                </Link>
              </div>
              <div className="mt-4">
                <ProgressBar value={avgScore} label="Overall Lab Mastery" />
              </div>
            </Card>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              {courses.map((course) => (
                <div key={course.id} className="space-y-4">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {course.code} · {course.title}
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {course.modules.map((mod) => (
                      <Card key={mod.id} title={mod.title} subtitle={mod.description}>
                        <ul className="divide-y divide-slate-100">
                          {mod.topics.map((topic) => (
                            <li key={topic.id} className="py-2.5 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <BookOpen className="h-4 w-4 text-teal-700 shrink-0" />
                                <div>
                                  <div className="text-sm font-medium text-slate-900">{topic.title}</div>
                                  <div className="text-xs text-slate-500 line-clamp-1">{topic.summary}</div>
                                </div>
                              </div>
                              <Link
                                href={`/topics/${topic.id}`}
                                className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Learn
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-6">
              <Card title="Upcoming Quizzes">
                {upcomingQuizzes.length === 0 ? (
                  <p className="text-sm text-slate-500">No open quizzes right now.</p>
                ) : (
                  <ul className="space-y-3">
                    {upcomingQuizzes.map((q) => (
                      <li key={q.id} className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-slate-900">{q.title}</div>
                          <div className="text-xs text-slate-500">
                            {q.attempts_used}/{q.max_attempts} attempts · {q.time_limit_minutes}m
                          </div>
                        </div>
                        <Link
                          href={`/quizzes/${q.id}`}
                          className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                        >
                          Take
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Pre / Post Learning Check-In" subtitle="Research reflection for CSE-4744.">
                <form onSubmit={handleResearchForm} className="space-y-3">
                  {formSaved ? <AlertBanner tone="success" message={formSaved} /> : null}
                  <div className="flex gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="radio" checked={formPhase === "pre"} onChange={() => setFormPhase("pre")} />
                      Pre-Lab
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="radio" checked={formPhase === "post"} onChange={() => setFormPhase("post")} />
                      Post-Lab
                    </label>
                  </div>
                  <div>
                    <label htmlFor="conf-select" className="block text-xs text-slate-600 mb-1">
                      Confidence in fixing web vulnerabilities (1–5)
                    </label>
                    <select
                      id="conf-select"
                      value={confidence}
                      onChange={(e) => setConfidence(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    >
                      {["1", "2", "3", "4", "5"].map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Submit Reflection
                  </button>
                </form>
              </Card>
            </div>
          </div>

          <Card title="Practice Rooms & Four-Part Scores" subtitle="Each lab is scored out of 100 (25 per competency).">
            <div className="space-y-4">
              {rooms.map((room) => (
                <div key={room.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{room.title}</div>
                      <div className="text-xs text-slate-500">
                        Difficulty: {room.difficulty} · Mode: {room.lab_mode === "browser_crypto" ? "Browser Crypto" : "AttackBox + Target"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-teal-700">
                        {room.competencies.total} / 100
                      </span>
                      <Link
                        href={`/rooms/${room.id}`}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        Enter Room
                      </Link>
                    </div>
                  </div>
                  <CompetencyMeter score={room.competencies} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
