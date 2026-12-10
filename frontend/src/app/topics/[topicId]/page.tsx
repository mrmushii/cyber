"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ExternalLink, FileText, HelpCircle, Play, Terminal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { ConceptItem, RoomSummary, UserMe } from "@/lib/types";
import { AppShell } from "@/components/cv/AppShell";
import { CompetencyStrip } from "@/components/cv/CompetencyStrip";
import { Drawer } from "@/components/cv/Drawer";
import { CardCover, CoverChip } from "@/components/cv/CardCover";
import { LearningCard, roomStatus } from "@/components/cv/LearningCard";
import {
  Alert,
  Badge,
  Breadcrumb,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  difficultyTone,
} from "@/components/cv/primitives";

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

/** Only https URLs are embedded or linked; anything else (javascript:, data:, http:) is dropped. */
function httpsUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** YouTube thumbnail for an embed URL; other hosts get a plain placeholder. */
function videoThumb(url: string | null): string | null {
  const id = url?.match(/^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

function Embed({ url, title }: { url: string; title: string }) {
  return (
    <div className="aspect-video overflow-hidden rounded-lg border border-line bg-black">
      <iframe
        src={url}
        title={title}
        className="h-full w-full"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation"
      />
    </div>
  );
}

export default function TopicPage() {
  const params = useParams<{ topicId: string }>();
  const [user, setUser] = useState<UserMe | null>(null);
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [roomScores, setRoomScores] = useState<Record<number, RoomSummary["competencies"]>>({});
  const [concept, setConcept] = useState<ConceptItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [video, setVideo] = useState<{ title: string; url: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    setTopic(null);
    setError("");
    Promise.all([apiFetch<UserMe>("/api/auth/me"), apiFetch<TopicDetail>(`/api/topics/${params.topicId}`)])
      .then(([u, t]) => {
        if (ignore) return;
        setUser(u);
        setTopic(t);
      })
      .catch(() => {
        if (!ignore) window.location.href = "/dashboard";
      });
    // Scores are a nice-to-have; the page works without them.
    apiFetch<RoomSummary[]>("/api/rooms")
      .then((rooms) => {
        if (!ignore) setRoomScores(Object.fromEntries(rooms.map((r) => [r.id, r.competencies])));
      })
      .catch(() => {
        if (!ignore) setError("Your scores couldn't load. The rest of the page still works.");
      });
    return () => {
      ignore = true;
    };
  }, [params.topicId]);

  return (
    <AppShell user={user}>
      {!topic ? (
        <div role="status" aria-busy="true" aria-label="Loading topic">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-6 h-9 w-80" />
          <Skeleton className="mt-8 h-64 w-full rounded-card" />
        </div>
      ) : (
        <>
          <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: topic.title }]} />
          <PageHeader title={topic.title} description={<span className="block max-w-[68ch]">{topic.summary}</span>} />
          {error ? (
            <div className="mb-6">
              <Alert tone="warning">{error}</Alert>
            </div>
          ) : null}

          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <section aria-labelledby="materials-heading" className="min-w-0">
              <h2 id="materials-heading" className="text-xl font-semibold text-ink">
                Reading and videos
              </h2>
              {topic.materials.length === 0 ? (
                <div className="mt-4">
                  <EmptyState title="Nothing to read yet">Your instructor hasn&apos;t added reading for this topic yet.</EmptyState>
                </div>
              ) : (
                <>
                  {topic.materials.some((m) => m.type === "video" && httpsUrl(m.url)) ? (
                    <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                      {topic.materials
                        .filter((m) => m.type === "video" && httpsUrl(m.url))
                        .map((m) => {
                          const thumb = videoThumb(m.url);
                          return (
                            <li key={m.id}>
                              <LearningCard
                                eyebrow="Video"
                                title={m.title}
                                cta="Watch"
                                onClick={() => {
                                  setConcept(null);
                                  setVideo({ title: m.title, url: httpsUrl(m.url)! });
                                  setDrawerOpen(true);
                                }}
                                media={
                                  <div className="relative aspect-video bg-raised">
                                    {thumb ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                                    ) : null}
                                    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/30">
                                      <Play className="h-10 w-10 fill-white text-white" />
                                    </span>
                                  </div>
                                }
                              />
                            </li>
                          );
                        })}
                    </ul>
                  ) : null}
                <ul className="mt-5 space-y-5">
                  {topic.materials.filter((m) => !(m.type === "video" && httpsUrl(m.url))).map((m) => (
                    <li key={m.id} className="rounded-card border border-line bg-surface p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="flex items-center gap-2.5 text-base font-semibold text-ink">
                          <FileText className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                          {m.title}
                        </h3>
                        <Badge>{m.type.toUpperCase()}</Badge>
                      </div>
                      {m.content_md ? (
                        <div className="mt-4 max-w-[68ch] whitespace-pre-wrap text-[15px] leading-6 text-ink-2">{m.content_md}</div>
                      ) : null}
                      {m.url && httpsUrl(m.url) ? (
                        m.type === "video" ? (
                          <div className="mt-4">
                            <Embed url={httpsUrl(m.url)!} title={m.title} />
                          </div>
                        ) : (
                          <a
                            href={httpsUrl(m.url)!}
                            target="_blank"
                            rel="noreferrer"
                            className="cv-focus mt-4 inline-flex items-center gap-1 rounded text-[13px] font-medium text-primary hover:underline"
                          >
                            Open link
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )
                      ) : null}
                      {m.has_file ? (
                        <div className="mt-4 flex flex-wrap gap-4 text-[13px] font-medium">
                          <a href={`/api/materials/${m.id}/file`} className="cv-focus rounded text-primary hover:underline">
                            Download original
                          </a>
                          {m.has_converted_pdf ? (
                            <a
                              href={`/api/materials/${m.id}/file?preview_pdf=true`}
                              target="_blank"
                              rel="noreferrer"
                              className="cv-focus inline-flex items-center gap-1 rounded text-primary hover:underline"
                            >
                              View as PDF
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
                </>
              )}
            </section>

            <aside aria-label="Practice, quiz and explainers" className="space-y-5 lg:sticky lg:top-8 lg:self-start">
              {topic.rooms.map((r) => {
                const scores = roomScores[r.id];
                return (
                  <LearningCard
                    key={r.id}
                    eyebrow="Training room"
                    title={r.title}
                    status={scores ? roomStatus(scores.total) : undefined}
                    href={`/rooms/${r.id}`}
                    cta="Open practice room"
                    media={
                      <CardCover
                        seed={topic.id}
                        glyph={<Terminal />}
                        className="h-28"
                        start={<CoverChip>{r.lab_mode === "browser_crypto" ? "Runs in browser" : "Kali + target"}</CoverChip>}
                        end={<CoverChip>{r.difficulty}</CoverChip>}
                      />
                    }
                  >
                    {scores ? <CompetencyStrip scores={scores} size="sm" /> : null}
                  </LearningCard>
                );
              })}

              {topic.quizzes.length > 0 ? (
                <Card title="Quiz">
                  <ul className="space-y-4">
                    {topic.quizzes.map((q) => (
                      <li key={q.id}>
                        <p className="text-sm font-medium text-ink">{q.title}</p>
                        <p className="mt-0.5 text-[13px] text-ink-2">
                          {q.time_limit_minutes} minutes, up to {q.max_attempts} attempts
                        </p>
                        <ButtonLink href={`/quizzes/${q.id}`} variant="secondary" className="mt-3 w-full">
                          Take quiz
                        </ButtonLink>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}

              {topic.concepts.length > 0 ? (
                <Card title="Short explainers" description="Stuck on an idea? Watch a few minutes.">
                  <ul className="-mx-2">
                    {topic.concepts.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setVideo(null);
                            setConcept(c);
                            setDrawerOpen(true);
                          }}
                          className="cv-focus group flex w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-raised"
                        >
                          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink-3 group-hover:text-primary" aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-ink">{c.title}</span>
                            <span className="line-clamp-2 text-[13px] text-ink-2">{c.summary_md}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </aside>
          </div>

          <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={video?.title ?? concept?.title ?? "Explainer"}>
            {video ? (
              <Embed url={video.url} title={video.title} />
            ) : concept ? (
              <div>
                {httpsUrl(concept.video_url) ? (
                  <Embed url={httpsUrl(concept.video_url)!} title={concept.title} />
                ) : (
                  <Alert tone="warning">This video can&apos;t be shown because its link isn&apos;t a secure (https) address.</Alert>
                )}
                <p className="mt-4 whitespace-pre-wrap text-[14px] leading-6 text-ink-2">{concept.summary_md}</p>
              </div>
            ) : null}
          </Drawer>
        </>
      )}
    </AppShell>
  );
}
