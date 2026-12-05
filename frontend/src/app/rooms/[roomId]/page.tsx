"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Square,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { parseServerTime } from "@/lib/time";
import type { CompetencyScore, ConceptItem } from "@/lib/types";
import { CryptoWorkbench } from "@/components/CryptoWorkbench";
import { Alert, Badge, Button, Skeleton, difficultyTone, inputClass } from "@/components/cv/primitives";
import { CompetencyStrip, SKILLS } from "@/components/cv/CompetencyStrip";
import { Drawer } from "@/components/cv/Drawer";
import { InlineMarkdown } from "@/components/cv/InlineMarkdown";

interface RoomDetail {
  id: number;
  topic_id: number;
  title: string;
  difficulty: string;
  description: string;
  lab_mode: "container" | "browser_crypto";
  exam_mode_enabled: boolean;
  competencies: CompetencyScore;
  active_lab: {
    id: string;
    target_ip: string;
    attackbox_type: string;
    attackbox_url: string;
    expires_at: string;
    status: string;
    exam_mode: boolean;
  } | null;
  tasks: {
    id: number;
    title: string;
    body_md: string;
    target_image: string | null;
    questions: {
      id: number;
      prompt: string;
      type: "flag" | "short_answer" | "mcq" | "patch";
      options: string[] | null;
      points: number;
      competency: string;
      starter_code: string | null;
      solved: boolean;
      hints: { id: number; cost_pct: number; unlocked: boolean; body: string | null }[];
    }[];
  }[];
}

type Room = RoomDetail;
type Question = Room["tasks"][number]["questions"][number];

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

function formatRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function competencyLabel(key: string) {
  const k = key.toLowerCase();
  return SKILLS.find((s) => s.key === k || s.short.toLowerCase() === k || s.label.toLowerCase() === k)?.label ?? key;
}

export default function PracticeRoomPage() {
  const params = useParams<{ roomId: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [concepts, setConcepts] = useState<ConceptItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [patchCodes, setPatchCodes] = useState<Record<number, string>>({});
  const [patchLogs, setPatchLogs] = useState<Record<number, { ok: boolean; log: string }>>({});
  const [patchBusy, setPatchBusy] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Record<number, { ok: boolean; msg: string }>>({});
  const [attackboxType, setAttackboxType] = useState<"terminal" | "desktop">("terminal");
  const [starting, setStarting] = useState(false);
  const [labMaximized, setLabMaximized] = useState(false);
  const [labError, setLabError] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [busyQuestion, setBusyQuestion] = useState<number | null>(null);
  const [confirmHint, setConfirmHint] = useState<number | null>(null);
  const [openTask, setOpenTask] = useState<number | null>(null);
  const [delta, setDelta] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const prevScores = useRef<CompetencyScore | null>(null);
  const deltaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialised = useRef(false);

  const loadRoom = useCallback(async () => {
    const r = await apiFetch<Room>(`/api/rooms/${params.roomId}`);

    const prev = prevScores.current;
    if (prev) {
      const gains = SKILLS.filter((s) => r.competencies[s.key] > prev[s.key]).map(
        (s) => `+${r.competencies[s.key] - prev[s.key]} ${s.label}`
      );
      if (gains.length) {
        setDelta(gains.join(", "));
        if (deltaTimer.current) clearTimeout(deltaTimer.current);
        deltaTimer.current = setTimeout(() => setDelta(""), 4000);
      }
    }
    prevScores.current = r.competencies;

    setRoom(r);
    if (!initialised.current) {
      initialised.current = true;
      const firstOpen = r.tasks.find((t) => t.questions.some((q) => !q.solved)) ?? r.tasks[0];
      setOpenTask(firstOpen?.id ?? null);
    }
    const initialPatches: Record<number, string> = {};
    for (const t of r.tasks) {
      for (const q of t.questions) {
        if (q.type === "patch" && q.starter_code) initialPatches[t.id] = q.starter_code;
      }
    }
    setPatchCodes((prevCodes) => ({ ...initialPatches, ...prevCodes }));
  }, [params.roomId]);

  useEffect(() => {
    loadRoom().catch(() => {
      window.location.href = "/dashboard";
    });
    apiFetch<ConceptItem[]>("/api/concepts").then(setConcepts).catch(() => {});
    return () => {
      if (deltaTimer.current) clearTimeout(deltaTimer.current);
    };
  }, [loadRoom]);

  const lab = room?.active_lab ?? null;
  const expiresAt = lab ? parseServerTime(lab.expires_at).getTime() : 0;
  useEffect(() => {
    if (!lab) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [lab]);
  const remaining = lab ? expiresAt - now : 0;
  const expired = !!lab && remaining <= 0;
  const workspaceLive = !!lab && !expired;
  useEffect(() => {
    if (!workspaceLive) setLabMaximized(false);
  }, [workspaceLive]);
  const examMode = !!room && (room.exam_mode_enabled || !!lab?.exam_mode);

  const startMachine = async () => {
    setStarting(true);
    setLabError("");
    try {
      await apiFetch(`/api/rooms/${params.roomId}/start`, {
        method: "POST",
        body: JSON.stringify({ attackbox_type: attackboxType }),
      });
      await loadRoom();
    } catch (err) {
      setLabError(errorText(err, "The lab couldn't start. Try again in a moment."));
    } finally {
      setStarting(false);
    }
  };

  const endSession = async () => {
    if (!lab || sessionBusy) return;
    setLabError("");
    setSessionBusy(true);
    try {
      await apiFetch(`/api/labs/${lab.id}/terminate`, { method: "POST" });
      setConfirmEnd(false);
    } catch (err) {
      setLabError(errorText(err, "The session couldn't be ended."));
      setSessionBusy(false);
      return;
    }
    await loadRoom().catch((err) => setLabError(errorText(err, "The room couldn't refresh.")));
    setSessionBusy(false);
  };

  const startNewSession = async () => {
    if (!lab) return;
    setStarting(true);
    setLabError("");
    // The backend may already have removed an expired lab, so a failed terminate is not fatal.
    await apiFetch(`/api/labs/${lab.id}/terminate`, { method: "POST" }).catch(() => {});
    try {
      await apiFetch(`/api/rooms/${params.roomId}/start`, {
        method: "POST",
        body: JSON.stringify({ attackbox_type: attackboxType }),
      });
    } catch (err) {
      setLabError(errorText(err, "A new session couldn't start."));
    }
    try {
      await loadRoom();
    } finally {
      setStarting(false);
    }
  };

  const extendSession = async () => {
    if (!lab || sessionBusy) return;
    setLabError("");
    setSessionBusy(true);
    try {
      await apiFetch(`/api/labs/${lab.id}/extend`, { method: "POST" });
    } catch (err) {
      setLabError(errorText(err, "The session couldn't be extended."));
      setSessionBusy(false);
      return;
    }
    await loadRoom().catch((err) => setLabError(errorText(err, "The room couldn't refresh.")));
    setSessionBusy(false);
  };

  const submitAnswer = async (questionId: number) => {
    if (busyQuestion === questionId) return;
    setBusyQuestion(questionId);
    try {
      const res = await apiFetch<{ correct: boolean; feedback: string; competencies: CompetencyScore }>(
        `/api/questions/${questionId}/submit`,
        { method: "POST", body: JSON.stringify({ answer: answers[questionId] || "" }) }
      );
      setFeedback((f) => ({ ...f, [questionId]: { ok: res.correct, msg: res.feedback } }));
    } catch (err) {
      setFeedback((f) => ({ ...f, [questionId]: { ok: false, msg: errorText(err, "The answer wasn't submitted.") } }));
      setBusyQuestion(null);
      return;
    }
    await loadRoom().catch(() => {});
    setBusyQuestion(null);
  };

  const unlockHint = async (questionId: number) => {
    setConfirmHint(null);
    if (busyQuestion === questionId) return;
    setBusyQuestion(questionId);
    try {
      await apiFetch(`/api/questions/${questionId}/hint`, { method: "POST" });
    } catch (err) {
      setFeedback((f) => ({ ...f, [questionId]: { ok: false, msg: errorText(err, "That hint can't be unlocked.") } }));
      setBusyQuestion(null);
      return;
    }
    await loadRoom().catch(() => {});
    setBusyQuestion(null);
  };

  const verifyPatch = async (taskId: number) => {
    setPatchBusy(taskId);
    try {
      const res = await apiFetch<{ exploit_passed: boolean; function_passed: boolean; output_log: string }>(
        `/api/tasks/${taskId}/patch`,
        { method: "POST", body: JSON.stringify({ code: patchCodes[taskId] || "" }) }
      );
      setPatchLogs((l) => ({ ...l, [taskId]: { ok: res.exploit_passed && res.function_passed, log: res.output_log } }));
      await loadRoom().catch(() => {});
    } catch (err) {
      setPatchLogs((l) => ({ ...l, [taskId]: { ok: false, log: errorText(err, "The patch couldn't be checked.") } }));
    } finally {
      setPatchBusy(null);
    }
  };

  if (!room) return <RoomSkeleton />;

  const crypto = room.lab_mode === "browser_crypto";

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink lg:h-dvh lg:min-h-0">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/dashboard"
            className="cv-focus inline-flex min-h-10 items-center gap-1.5 rounded-lg pr-2 text-[13px] text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
          <h1 className="truncate text-[15px] font-semibold">{room.title}</h1>
        </div>

        {!crypto && lab ? (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`mr-1 inline-flex items-center gap-2 text-[13px] ${expired ? "text-danger" : remaining < 300000 ? "text-warning" : "text-ink-2"}`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${expired ? "bg-danger" : remaining < 300000 ? "bg-warning" : "bg-success"}`}
              />
              {expired ? "Session ended" : "Running"}
              {!expired ? <span className="font-mono text-ink">{formatRemaining(remaining)}</span> : null}
            </span>
            {!expired ? (
              <Button variant={remaining < 300000 ? "primary" : "secondary"} onClick={extendSession} disabled={sessionBusy}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Extend 1 hour
              </Button>
            ) : null}
            {confirmEnd ? (
              <span className="flex items-center gap-2 rounded-lg border border-danger/40 px-2 py-1">
                <span className="text-[13px] text-ink-2">Workspace files are deleted.</span>
                <Button variant="danger" onClick={endSession} disabled={sessionBusy}>
                  End session
                </Button>
                <Button variant="ghost" onClick={() => setConfirmEnd(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="secondary" onClick={() => setConfirmEnd(true)}>
                <Square className="h-4 w-4" aria-hidden="true" />
                End session
              </Button>
            )}
          </div>
        ) : null}
      </header>

      <div className={`grid flex-1 lg:min-h-0 lg:${labMaximized ? "grid-cols-1" : "grid-cols-[420px_1fr]"}`}>
        <aside
          aria-label="Tasks"
          className={`border-line bg-surface lg:min-h-0 lg:overflow-y-auto lg:border-r ${labMaximized ? "lg:hidden" : ""}`}
        >
          <div className="space-y-5 p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={difficultyTone(room.difficulty)}>{room.difficulty}</Badge>
                {examMode ? <Badge tone="danger">Exam mode</Badge> : null}
              </div>
              <CompetencyStrip scores={room.competencies} delta={delta} legend className="mt-4" />
            </div>

            {examMode ? <Alert tone="info">Exam mode is on. Hints and concept explainers are off.</Alert> : null}

            {!examMode ? (
              <Button variant="secondary" onClick={() => setDrawerOpen(true)} className="w-full">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Concept explainers
              </Button>
            ) : null}

            <ol className="space-y-3">
              {room.tasks.map((task, idx) => {
                const open = openTask === task.id;
                const done = task.questions.length > 0 && task.questions.every((q) => q.solved);
                return (
                  <li key={task.id} className="rounded-card border border-line bg-canvas">
                    <h2>
                      <button
                        type="button"
                        aria-expanded={open}
                        id={`task-h-${task.id}`}
                        onClick={() => setOpenTask(open ? null : task.id)}
                        className="cv-focus flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card px-4 py-3 text-left"
                      >
                        <span className="font-mono text-[13px] text-ink-3">{idx + 1}</span>
                        <span className="flex-1 text-sm font-semibold text-ink">{task.title}</span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-success" aria-label="Completed" />
                        ) : null}
                        <ChevronDown
                          className={`h-4 w-4 text-ink-3 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </h2>
                    {open ? (
                      <div id={`task-${task.id}`} role="region" aria-labelledby={`task-h-${task.id}`} className="space-y-4 border-t border-line px-4 pb-4 pt-4">
                        <p className="max-w-[68ch] whitespace-pre-wrap text-[15px] leading-6 text-ink-2"><InlineMarkdown text={task.body_md} /></p>
                        {task.questions.map((q) => (
                          <QuestionBlock
                            key={q.id}
                            q={q}
                            taskId={task.id}
                            answer={answers[q.id] || ""}
                            onAnswer={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
                            onSubmit={() => submitAnswer(q.id)}
                            patchCode={patchCodes[task.id] || ""}
                            onPatchCode={(v) => setPatchCodes((c) => ({ ...c, [task.id]: v }))}
                            patchLog={patchLogs[task.id]}
                            patchBusy={patchBusy === task.id}
                            onVerify={() => verifyPatch(task.id)}
                            feedback={feedback[q.id]}
                            busy={busyQuestion === q.id}
                            examMode={examMode}
                            confirming={confirmHint === q.id}
                            onAskHint={() => setConfirmHint(q.id)}
                            onCancelHint={() => setConfirmHint(null)}
                            onUnlockHint={() => unlockHint(q.id)}
                          />
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <section aria-label="Workspace" className="flex min-h-0 flex-col bg-canvas p-4 sm:p-5">
          {labError ? (
            <div className="mb-3">
              <Alert tone="danger">{labError}</Alert>
            </div>
          ) : null}

          {crypto ? (
            <div className="overflow-y-auto">
              <CryptoWorkbench />
            </div>
          ) : lab && !expired ? (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-2.5">
                <div className="text-[13px] text-ink-2">
                  <span className="font-medium text-ink">Target app</span>{" "}
                  <span className="font-mono text-ink">{lab.target_ip}</span>
                  <span className="mx-2 text-line-strong" aria-hidden="true">|</span>
                  <span className="font-medium text-ink">Kali {lab.attackbox_type}</span>
                  {lab.attackbox_type === "desktop" ? (
                    <span className="ml-2 text-ink-3">
                      Login <span className="font-mono">kasm_user / cyberverse</span>
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={() => setLabMaximized(!labMaximized)} className="hidden lg:inline-flex">
                    {labMaximized ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
                    {labMaximized ? "Minimize" : "Maximize"}
                  </Button>
                  <a
                    href={lab.attackbox_url}
                    target="_blank"
                    rel="noreferrer"
                    className="cv-focus inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-strong bg-raised px-4 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink-3"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Pop out
                  </a>
                </div>
              </div>

              <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-line bg-black lg:flex">
                <iframe src={lab.attackbox_url} title="Kali AttackBox" className="min-h-[420px] w-full flex-1 bg-black" />
              </div>

              <div className="rounded-card border border-dashed border-line-strong p-6 text-center lg:hidden">
                <p className="text-sm font-semibold">The workspace needs a larger screen</p>
                <p className="mx-auto mt-1 max-w-[40ch] text-[13px] text-ink-2">
                  Open it in its own tab to work in the Kali {lab.attackbox_type}.
                </p>
                <a
                  href={lab.attackbox_url}
                  target="_blank"
                  rel="noreferrer"
                  className="cv-focus mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-ink"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Open workspace in new tab
                </a>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <div className="w-full max-w-lg rounded-panel border border-line bg-surface p-8">
                {expired ? (
                  <div className="mb-5">
                    <Alert tone="warning">Your session ended. Files from it were deleted.</Alert>
                  </div>
                ) : null}
                <h2 className="text-xl font-semibold">{expired ? "Start a new session" : "Start your lab"}</h2>
                <p className="mt-2 max-w-[52ch] text-[14px] leading-6 text-ink-2">
                  This starts a private network with no internet access, your own Kali workspace and the target app.
                  Everything is deleted when the hour ends or you end the session.
                </p>

                <fieldset className="mt-6">
                  <legend className="text-[13px] font-medium text-ink">Workspace type</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        { v: "terminal", name: "Terminal", note: "Light, starts fast" },
                        { v: "desktop", name: "Kali desktop", note: "Full desktop, uses more memory" },
                      ] as const
                    ).map((o) => (
                      <label
                        key={o.v}
                        className={`flex cursor-pointer flex-col rounded-lg border px-3.5 py-3 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                          attackboxType === o.v ? "border-primary bg-primary/10" : "border-line hover:border-line-strong"
                        }`}
                      >
                        <input
                          type="radio"
                          name="attackbox"
                          value={o.v}
                          checked={attackboxType === o.v}
                          onChange={() => setAttackboxType(o.v)}
                          className="sr-only"
                        />
                        <span className="text-sm font-medium text-ink">{o.name}</span>
                        <span className="text-xs text-ink-2">{o.note}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <Button disabled={starting} onClick={expired ? startNewSession : startMachine} className="mt-6 w-full sm:w-auto">
                  {starting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  {starting ? "Starting…" : expired ? "Start new session" : "Start lab"}
                </Button>
                {starting ? (
                  <p role="status" className="mt-3 text-[13px] text-ink-2">
                    Starting your lab. This can take up to a minute.
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Concept explainers">
        {concepts.length === 0 ? (
          <p className="text-[13px] text-ink-2">No explainers have been added yet.</p>
        ) : (
          <ul className="space-y-3">
            {concepts.map((c) => (
              <li key={c.id} className="rounded-card border border-line bg-canvas p-4">
                <h3 className="text-sm font-semibold text-ink">{c.title}</h3>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-5 text-ink-2">{c.summary_md}</p>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
}

function QuestionBlock(props: {
  q: Question;
  taskId: number;
  answer: string;
  onAnswer: (v: string) => void;
  onSubmit: () => void;
  patchCode: string;
  onPatchCode: (v: string) => void;
  patchLog?: { ok: boolean; log: string };
  patchBusy: boolean;
  busy: boolean;
  examMode: boolean;
  onVerify: () => void;
  feedback?: { ok: boolean; msg: string };
  confirming: boolean;
  onAskHint: () => void;
  onCancelHint: () => void;
  onUnlockHint: () => void;
}) {
  const { q } = props;
  const nextHint = q.hints.find((h) => !h.unlocked);
  const inputId = `q-${q.id}`;

  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <p id={`${inputId}-label`} className="text-sm font-medium text-ink">
          <InlineMarkdown text={q.prompt} />
        </p>
        <span className="shrink-0 font-mono text-xs text-ink-2">
          {q.points} pts
        </span>
      </div>
      <p className="-mt-1 text-xs text-ink-3">Counts toward {competencyLabel(q.competency)}</p>

      {q.type === "patch" ? (
        <div className="space-y-3">
          <textarea
            aria-labelledby={`${inputId}-label`}
            rows={10}
            spellCheck={false}
            value={props.patchCode}
            onChange={(e) => props.onPatchCode(e.target.value)}
            className={`${inputClass} font-mono text-xs leading-5`}
          />
          <Button onClick={props.onVerify} disabled={props.patchBusy}>
            {props.patchBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {props.patchBusy ? "Checking…" : "Check patch"}
          </Button>
          {props.patchLog ? (
            <div>
              <p className={`mb-1.5 text-[13px] font-medium ${props.patchLog.ok ? "text-success" : "text-danger"}`}>
                {props.patchLog.ok ? "The attack failed and the app still works." : "The patch isn't there yet."}
              </p>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 font-mono text-xs leading-5 text-ink-2">
                {props.patchLog.log}
              </pre>
            </div>
          ) : null}
        </div>
      ) : q.type === "mcq" && q.options ? (
        <div className="space-y-2">
          <div role="radiogroup" aria-labelledby={`${inputId}-label`} className="space-y-1.5">
            {q.options.map((opt) => (
              <label
                key={opt}
                className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-[13px] transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                  props.answer === opt ? "border-primary bg-primary/10 text-ink" : "border-line text-ink-2 hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name={inputId}
                  value={opt}
                  checked={props.answer === opt}
                  onChange={(e) => props.onAnswer(e.target.value)}
                  className="accent-primary"
                />
                {opt}
              </label>
            ))}
          </div>
          <Button onClick={props.onSubmit} disabled={!props.answer || props.busy}>
            Submit answer
          </Button>
        </div>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            props.onSubmit();
          }}
        >
          <input
            aria-labelledby={`${inputId}-label`}
            value={props.answer}
            onChange={(e) => props.onAnswer(e.target.value)}
            placeholder={q.type === "flag" ? "CYBERVERSE{...}" : "Your answer"}
            className={`${inputClass} flex-1 ${q.type === "flag" ? "font-mono" : ""}`}
          />
          <Button type="submit" disabled={!props.answer.trim() || props.busy}>
            {q.type === "flag" ? "Submit flag" : "Submit answer"}
          </Button>
        </form>
      )}

      {q.solved ? (
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Completed
        </p>
      ) : null}
      {props.feedback ? (
        <p role="status" className={`text-[13px] ${props.feedback.ok ? "text-success" : "text-warning"}`}>
          {props.feedback.msg}
        </p>
      ) : null}

      {q.hints.length > 0 && !props.examMode ? (
        <div className="space-y-2 border-t border-line pt-3">
          {q.hints
            .filter((h) => h.unlocked)
            .map((h) => (
              <p key={h.id} className="rounded-lg border border-line bg-canvas p-3 text-[13px] leading-5 text-ink-2">
                <span className="font-medium text-ink">Hint (cost {h.cost_pct}%)</span>
                <br />
                {h.body}
              </p>
            ))}
          {nextHint ? (
            props.confirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-ink-2">
                  This hint costs {nextHint.cost_pct}% of the points for {competencyLabel(q.competency)}.
                </span>
                <Button variant="secondary" onClick={props.onUnlockHint} disabled={props.busy}>
                  Unlock hint
                </Button>
                <Button variant="ghost" onClick={props.onCancelHint}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="ghost" onClick={props.onAskHint}>
                Show a hint
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function RoomSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading practice room" className="flex h-screen flex-col bg-canvas">
      <div className="border-b border-line bg-surface px-4 py-3">
        <Skeleton className="h-6 w-64" />
      </div>
      <div className="grid flex-1 lg:grid-cols-[420px_1fr]">
        <div className="space-y-4 border-r border-line bg-surface p-5">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-14 w-full rounded-card" />
          <Skeleton className="h-14 w-full rounded-card" />
        </div>
        <div className="p-5">
          <Skeleton className="h-64 w-full rounded-panel" />
        </div>
      </div>
    </div>
  );
}
