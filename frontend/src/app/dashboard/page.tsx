"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Terminal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AppShell, Card, CompetencyMeter, PrimaryButton, ProgressBar, StatusBadge } from "@/components/ui";

export default function DashboardPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<RoomSummary[]>("/api/rooms"),
    ])
      .then(([u, c, r]) => {
        if (u.student_profile && !u.student_profile.completed) {
          window.location.href = "/onboarding";
          return;
        }
        setUser(u);
        setCourses(c);
        setRooms(r);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load dashboard"));
  }, []);

  const firstRoom = rooms[0];
  const avgScore =
    rooms.length > 0 ? Math.round(rooms.reduce((acc, r) => acc + r.competencies.total, 0) / rooms.length) : 0;

  return (
    <AppShell user={user} title="Student Dashboard">
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <div className="space-y-6">
          {/* Primary Action Banner (<60s to first room) */}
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

          {/* Modules & Topics */}
          {courses.map((course) => (
            <div key={course.id} className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-semibold text-slate-900">
                  {course.code} · {course.title}
                </h2>
              </div>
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

          {/* Four-part Room Scores */}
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

