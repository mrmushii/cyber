"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BookOpen, FileText, HelpCircle, PlayCircle, Terminal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { ConceptItem, UserMe } from "@/lib/types";
import { AppShell, Card, PrimaryButton, StatusBadge } from "@/components/ui";

interface TopicDetail {
  id: number;
  title: string;
  summary: string;
  materials: {
    id: number;
    title: string;
    type: string;
    url: string | null;
    content_md: string | null;
    has_file: boolean;
    has_converted_pdf: boolean;
  }[];
  concepts: ConceptItem[];
  rooms: { id: number; title: string; difficulty: string; lab_mode: string }[];
  quizzes: { id: number; title: string; time_limit_minutes: number; max_attempts: number }[];
}

export default function TopicPage() {
  const params = useParams<{ topicId: string }>();
  const [user, setUser] = useState<UserMe | null>(null);
  const [topic, setTopic] = useState<TopicDetail | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<TopicDetail>(`/api/topics/${params.topicId}`),
    ])
      .then(([u, t]) => {
        setUser(u);
        setTopic(t);
      })
      .catch(() => {
        window.location.href = "/dashboard";
      });
  }, [params.topicId]);

  return (
    <AppShell user={user} title={topic?.title || "Topic"}>
      {topic ? (
        <div className="space-y-6">
          <p className="text-sm text-slate-600">{topic.summary}</p>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 cols: Materials & Concept Explainers */}
            <div className="space-y-6 lg:col-span-2">
              <Card title="Learning Materials">
                <div className="space-y-4">
                  {topic.materials.map((m) => (
                    <div key={m.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          <FileText className="h-4 w-4 text-teal-700" />
                          {m.title}
                        </div>
                        <StatusBadge>{m.type.toUpperCase()}</StatusBadge>
                      </div>
                      {m.content_md ? (
                        <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800 border border-slate-200">
                          {m.content_md}
                        </pre>
                      ) : null}
                      {m.url ? (
                        <div className="mt-3 aspect-video overflow-hidden rounded-lg border border-slate-200">
                          <iframe src={m.url} title={m.title} className="h-full w-full" allowFullScreen />
                        </div>
                      ) : null}
                      {m.has_file ? (
                        <div className="mt-3 flex gap-2">
                          <a
                            href={`/api/materials/${m.id}/file`}
                            className="text-xs font-medium text-teal-700 hover:underline"
                          >
                            Download original
                          </a>
                          {m.has_converted_pdf ? (
                            <a
                              href={`/api/materials/${m.id}/file?preview_pdf=true`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-medium text-blue-700 hover:underline"
                            >
                              View converted PDF
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Concept Library — Confused? Watch This" subtitle="Short 3–7 minute explainers linked to this topic.">
                <div className="space-y-4">
                  {topic.concepts.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <HelpCircle className="h-4 w-4 text-blue-600" />
                        {c.title}
                      </div>
                      <p className="mt-1.5 text-sm text-slate-600">{c.summary_md}</p>
                      <div className="mt-3 aspect-video overflow-hidden rounded-lg border border-slate-200">
                        <iframe src={c.video_url} title={c.title} className="h-full w-full" allowFullScreen />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Right col: Practice Room & Quizzes */}
            <div className="space-y-6">
              <Card title="Practice Lab">
                {topic.rooms.map((r) => (
                  <div key={r.id} className="space-y-3">
                    <div className="font-medium text-slate-900">{r.title}</div>
                    <StatusBadge tone="info">{r.difficulty}</StatusBadge>
                    <div>
                      <Link href={`/rooms/${r.id}`}>
                        <PrimaryButton className="w-full">
                          <Terminal className="h-4 w-4" />
                          Launch Practice Room
                        </PrimaryButton>
                      </Link>
                    </div>
                  </div>
                ))}
              </Card>

              <Card title="Topic Quiz">
                {topic.quizzes.length === 0 ? (
                  <p className="text-sm text-slate-500">No quiz attached yet.</p>
                ) : (
                  <div className="space-y-3">
                    {topic.quizzes.map((q) => (
                      <div key={q.id} className="space-y-2">
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          <BookOpen className="h-4 w-4 text-teal-700" />
                          {q.title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {q.time_limit_minutes} mins · Max {q.max_attempts} attempts
                        </div>
                        <Link
                          href={`/quizzes/${q.id}`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
                        >
                          <PlayCircle className="h-4 w-4" />
                          Take Quiz
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}

