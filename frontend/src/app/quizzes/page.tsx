"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Clock, ListChecks, Timer } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { parseServerTime } from "@/lib/time";
import type { QuizCatalogItem, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { CardCover, CoverChip } from "@/components/cv/CardCover";
import { LearningCard } from "@/components/cv/LearningCard";
import { Alert, Button, EmptyState, PageHeader, Skeleton } from "@/components/cv/primitives";

/** Card status for a quiz, from the student's attempts and the closing time. */
function quizStatus(q: QuizCatalogItem, closed: boolean) {
  if (q.best_score !== null) return { label: `Best ${q.best_score} / ${q.max_score}`, tone: "success" as const };
  if (closed) return { label: "Closed", tone: "neutral" as const };
  return { label: "Not attempted", tone: "neutral" as const };
}

export default function QuizzesPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [quizzes, setQuizzes] = useState<QuizCatalogItem[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    Promise.all([apiFetch<UserMe>("/api/auth/me"), apiFetch<QuizCatalogItem[]>("/api/quizzes")])
      .then(([me, list]) => {
        setUser(me);
        setQuizzes(list);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Quizzes couldn't load."));
  }, []);

  useEffect(load, [load]);

  // Group by course, keeping the order the API returns.
  const groups = new Map<string, QuizCatalogItem[]>();
  for (const q of quizzes ?? []) {
    const key = q.course_title || "Other";
    groups.set(key, [...(groups.get(key) ?? []), q]);
  }

  return (
    <AppShell user={user}>
      <PageHeader title="Quizzes" description="Every quiz in your courses. Take any of them directly, no lab needed." />
      {error ? (
        <Alert tone="danger" action={<Button variant="secondary" onClick={load}>Try again</Button>}>
          {error}
        </Alert>
      ) : quizzes === null ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        </div>
      ) : quizzes.length === 0 ? (
        <EmptyState title="No quizzes yet">Quizzes show up here when your instructor adds them.</EmptyState>
      ) : (
        <div className="space-y-12">
          {[...groups.entries()].map(([course, items]) => (
            <section key={course} aria-label={course}>
              <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em] text-ink">{course}</h2>
              <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {items.map((q) => {
                  const closes = q.closes_at ? parseServerTime(q.closes_at) : null;
                  const closesOk = closes !== null && !Number.isNaN(closes.getTime());
                  const closed = closesOk && closes.getTime() <= Date.now();
                  const left = q.max_attempts - q.attempts_used;
                  const cta = left <= 0 || closed ? "View results" : q.attempts_used === 0 ? "Start quiz" : "Try again";
                  return (
                    <li key={q.id}>
                      <LearningCard
                        eyebrow={q.topic_title || "Quiz"}
                        title={q.title}
                        description={
                          closed
                            ? "This quiz has closed."
                            : `${Math.max(0, left)} of ${q.max_attempts} attempts left${closesOk ? ` · closes ${closes.toLocaleDateString()}` : ""}`
                        }
                        status={quizStatus(q, closed)}
                        href={`/quizzes/${q.id}`}
                        cta={cta}
                        media={
                          <CardCover
                            seed={q.topic_id}
                            glyph={<Timer />}
                            start={
                              <CoverChip>
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {q.time_limit_minutes} min
                              </CoverChip>
                            }
                            end={
                              <CoverChip>
                                <ListChecks className="h-3 w-3" aria-hidden="true" />
                                {q.question_count} {q.question_count === 1 ? "question" : "questions"}
                              </CoverChip>
                            }
                          />
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}
