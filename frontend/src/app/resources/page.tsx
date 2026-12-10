"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, NotebookText, Presentation, PlayCircle, type LucideIcon } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { Alert, Badge, Button, EmptyState, PageHeader, Skeleton } from "@/components/cv/primitives";

type Filter = "all" | "video" | "pdf" | "ppt" | "note";

const KINDS: { key: Filter; label: string; icon: LucideIcon }[] = [
  { key: "video", label: "Videos", icon: PlayCircle },
  { key: "pdf", label: "PDFs", icon: FileText },
  { key: "ppt", label: "Slides", icon: Presentation },
  { key: "note", label: "Notes", icon: NotebookText },
];

function iconFor(type: string): LucideIcon {
  return KINDS.find((k) => k.key === type)?.icon ?? FileText;
}

export default function ResourcesPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [courses, setCourses] = useState<CourseItem[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(() => {
    setError("");
    Promise.all([apiFetch<UserMe>("/api/auth/me"), apiFetch<CourseItem[]>("/api/courses")])
      .then(([me, list]) => {
        setUser(me);
        setCourses(list);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Resources couldn't load."));
  }, []);

  useEffect(load, [load]);

  const matches = (type: string) => filter === "all" || type === filter;

  return (
    <AppShell user={user}>
      <PageHeader title="Resources" description="All course material in one place: videos, PDFs, slides and notes, by learning path." />
      {error ? (
        <Alert tone="danger" action={<Button variant="secondary" onClick={load}>Try again</Button>}>
          {error}
        </Alert>
      ) : courses === null ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState title="No resources yet">Your instructor will add course material here.</EmptyState>
      ) : (
        <>
          <div role="group" aria-label="Filter by type" className="mb-8 flex flex-wrap gap-2">
            {[{ key: "all" as Filter, label: "All" }, ...KINDS].map((k) => (
              <Button
                key={k.key}
                variant={filter === k.key ? "primary" : "secondary"}
                aria-pressed={filter === k.key}
                onClick={() => setFilter(k.key)}
              >
                {k.label}
              </Button>
            ))}
          </div>

          <div className="space-y-14">
            {courses.map((course) => (
              <section key={course.id} id={`course-${course.id}`} aria-labelledby={`course-${course.id}-h`}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">{course.code}</p>
                <h2 id={`course-${course.id}-h`} className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
                  {course.title}
                </h2>
                <div className="mt-6 space-y-10">
                  {course.modules.map((mod) => (
                    <div key={mod.id} id={`module-${mod.id}`}>
                      <h3 className="text-lg font-semibold text-ink">{mod.title}</h3>
                      {mod.description ? <p className="mt-1 max-w-[70ch] text-sm text-ink-2">{mod.description}</p> : null}
                      <ul className="mt-4 grid gap-4 md:grid-cols-2">
                        {mod.topics.map((topic) => {
                          const shown = topic.materials.filter((m) => matches(m.type));
                          if (filter !== "all" && shown.length === 0) return null;
                          return (
                            <li key={topic.id} className="rounded-card border border-line bg-surface p-5">
                              <div className="flex items-start justify-between gap-3">
                                <h4 className="font-semibold text-ink">{topic.title}</h4>
                                <Badge>{topic.materials.length} items</Badge>
                              </div>
                              {shown.length === 0 ? (
                                <p className="mt-3 text-[13px] text-ink-3">No material uploaded yet.</p>
                              ) : (
                                <ul className="mt-3 space-y-1.5">
                                  {shown.map((m) => {
                                    const Icon = iconFor(m.type);
                                    return (
                                      <li key={m.id} className="flex items-center gap-2 text-[13px] text-ink-2">
                                        <Icon className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                                        <span className="truncate">{m.title}</span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                              <Link
                                href={`/topics/${topic.id}`}
                                className="cv-focus mt-4 inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-primary hover:underline"
                              >
                                Open class <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
