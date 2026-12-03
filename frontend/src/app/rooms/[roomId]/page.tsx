"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, HelpCircle, Play, Square, RefreshCw, Terminal, ShieldAlert, CheckCircle2, Maximize2, Minimize2, ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CompetencyScore, ConceptItem } from "@/lib/types";
import { CompetencyMeter, Drawer, StepStatusList } from "@/components/ui";
import { CryptoWorkbench } from "@/components/CryptoWorkbench";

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

export default function RoomSplitScreenPage() {
  const params = useParams<{ roomId: string }>();
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [concepts, setConcepts] = useState<ConceptItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [patchCodes, setPatchCodes] = useState<Record<number, string>>({});
  const [patchLogs, setPatchLogs] = useState<Record<number, { ok: boolean; log: string }>>({});
  const [feedback, setFeedback] = useState<Record<number, { ok: boolean; msg: string }>>({});
  const [attackboxType, setAttackboxType] = useState<"terminal" | "desktop">("terminal");
  const [starting, setStarting] = useState(false);
  const [labMaximized, setLabMaximized] = useState(false);

  const loadRoom = async () => {
    const r = await apiFetch<RoomDetail>(`/api/rooms/${params.roomId}`);
    setRoom(r);
    const initialPatches: Record<number, string> = {};
    for (const t of r.tasks) {
      for (const q of t.questions) {
        if (q.type === "patch" && q.starter_code) {
          initialPatches[t.id] = q.starter_code;
        }
      }
    }
    setPatchCodes((prev) => ({ ...initialPatches, ...prev }));
  };

  useEffect(() => {
    loadRoom().catch(() => {
      window.location.href = "/dashboard";
    });
    apiFetch<ConceptItem[]>("/api/concepts").then(setConcepts).catch(() => {});
  }, [params.roomId]);

  const handleStartMachine = async () => {
    setStarting(true);
    try {
      await apiFetch(`/api/rooms/${params.roomId}/start`, {
        method: "POST",
        body: JSON.stringify({ attackbox_type: attackboxType }),
      });
      await loadRoom();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not start lab");
    } finally {
      setStarting(false);
    }
  };

  const handleTerminate = async () => {
    if (!room?.active_lab) return;
    await apiFetch(`/api/labs/${room.active_lab.id}/terminate`, { method: "POST" });
    await loadRoom();
  };

  const handleExtend = async () => {
    if (!room?.active_lab) return;
    await apiFetch(`/api/labs/${room.active_lab.id}/extend`, { method: "POST" });
    await loadRoom();
  };

  const handleSubmitAnswer = async (questionId: number) => {
    try {
      const res = await apiFetch<{ correct: boolean; feedback: string; competencies: CompetencyScore }>(
        `/api/questions/${questionId}/submit`,
        {
          method: "POST",
          body: JSON.stringify({ answer: answers[questionId] || "" }),
        }
      );
      setFeedback({ ...feedback, [questionId]: { ok: res.correct, msg: res.feedback } });
      await loadRoom();
    } catch (err: unknown) {
      setFeedback({
        ...feedback,
        [questionId]: { ok: false, msg: err instanceof Error ? err.message : "Error submitting" },
      });
    }
  };

  const handleUnlockHint = async (questionId: number) => {
    try {
      await apiFetch(`/api/questions/${questionId}/hint`, { method: "POST" });
      await loadRoom();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Cannot unlock hint");
    }
  };

  const handleVerifyPatch = async (taskId: number) => {
    const res = await apiFetch<{
      exploit_passed: boolean;
      function_passed: boolean;
      output_log: string;
    }>(`/api/tasks/${taskId}/patch`, {
      method: "POST",
      body: JSON.stringify({ code: patchCodes[taskId] || "" }),
    });
    setPatchLogs({
      ...patchLogs,
      [taskId]: { ok: res.exploit_passed && res.function_passed, log: res.output_log },
    });
    await loadRoom();
  };

  if (!room) {
    return <div className="lab-theme min-h-screen p-8 text-slate-300">Loading practice room...</div>;
  }

  return (
    <div className="lab-theme min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
          <span className="text-slate-700">|</span>
          <h1 className="text-sm font-semibold text-white">{room.title}</h1>
          {room.exam_mode_enabled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-300 border border-red-500/30">
              <ShieldAlert className="h-3 w-3" />
              Exam Mode (Hints Disabled)
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <HelpCircle className="h-3.5 w-3.5 text-emerald-400" />
            Confused? Concept Help
          </button>
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 font-mono text-xs text-emerald-300">
            Score: {room.competencies.total} / 100
          </div>
        </div>
      </header>

      {/* Split Screen */}
      <div className={`flex-1 grid min-h-0 ${labMaximized ? "grid-cols-1" : "lg:grid-cols-2"}`}>
        {/* Left Pane: Tasks & Questions */}
        <div className={`overflow-y-auto border-r border-slate-800 p-5 space-y-5 ${labMaximized ? "hidden" : ""}`}>
          <CompetencyMeter score={room.competencies} dark />

          {room.tasks.map((task) => (
            <div key={task.id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
              <h2 className="text-base font-semibold text-white">{task.title}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{task.body_md}</p>

              {task.questions.map((q) => (
                <div key={q.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium text-slate-100">{q.prompt}</div>
                    <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-emerald-400">
                      {q.competency} · {q.points}p
                    </span>
                  </div>

                  {q.type === "patch" ? (
                    <div className="space-y-2.5">
                      <textarea
                        rows={8}
                        value={patchCodes[task.id] || ""}
                        onChange={(e) => setPatchCodes({ ...patchCodes, [task.id]: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleVerifyPatch(task.id)}
                        className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Run Exploit & Functionality Suites
                      </button>
                      {patchLogs[task.id] ? (
                        <pre
                          className={`rounded-lg border p-3 font-mono text-xs whitespace-pre-wrap ${
                            patchLogs[task.id].ok
                              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                              : "border-red-500/40 bg-red-950/30 text-red-300"
                          }`}
                        >
                          {patchLogs[task.id].log}
                        </pre>
                      ) : null}
                    </div>
                  ) : q.type === "mcq" && q.options ? (
                    <div className="space-y-2">
                      {q.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="radio"
                            name={`rq-${q.id}`}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleSubmitAnswer(q.id)}
                        className="mt-2 cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Submit
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        value={answers[q.id] || ""}
                        onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                        placeholder={q.type === "flag" ? "CYBERVERSE{...}" : "Your answer..."}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSubmitAnswer(q.id)}
                        className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Submit
                      </button>
                    </div>
                  )}

                  {q.solved ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed
                    </div>
                  ) : null}
                  {feedback[q.id] ? (
                    <div className={`text-xs ${feedback[q.id].ok ? "text-emerald-400" : "text-amber-300"}`}>
                      {feedback[q.id].msg}
                    </div>
                  ) : null}

                  {/* Hints */}
                  {q.hints.length > 0 ? (
                    <div className="pt-1 space-y-1.5">
                      {q.hints.map((h) =>
                        h.unlocked ? (
                          <div key={h.id} className="rounded bg-slate-900 p-2 text-xs text-amber-200 border border-amber-500/20">
                            Hint (-{h.cost_pct}%): {h.body}
                          </div>
                        ) : null
                      )}
                      {q.hints.some((h) => !h.unlocked) ? (
                        <button
                          type="button"
                          onClick={() => handleUnlockHint(q.id)}
                          className="cursor-pointer text-xs text-amber-400 hover:underline"
                        >
                          Unlock next hint (costs points)
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Right Pane: AttackBox or Browser Crypto Workbench */}
        <div className="flex flex-col bg-slate-950 p-5">
          {room.lab_mode === "browser_crypto" ? (
            <div className="overflow-y-auto">
              <CryptoWorkbench />
            </div>
          ) : room.active_lab ? (
            <div className="flex flex-1 flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5">
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-emerald-300">Target IP: {room.active_lab.target_ip}</span>
                  <span className="text-slate-500">|</span>
                  <span className="text-slate-400">
                    Mode: {room.active_lab.attackbox_type}
                    {room.active_lab.attackbox_type === "desktop" ? " (kasm_user / cyberverse)" : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLabMaximized(!labMaximized)}
                    title={labMaximized ? "Restore split view" : "Maximize AttackBox"}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    {labMaximized ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                    {labMaximized ? "Minimize" : "Maximize"}
                  </button>
                  <a
                    href={room.active_lab.attackbox_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Pop Out
                  </a>
                  <button
                    type="button"
                    onClick={handleExtend}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    +1h
                  </button>
                  <button
                    type="button"
                    onClick={handleTerminate}
                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-red-600/80 px-2.5 py-1 text-xs text-white hover:bg-red-600"
                  >
                    <Square className="h-3 w-3" />
                    Terminate
                  </button>
                </div>
              </div>

              <div className="flex-1 rounded-xl border border-slate-800 bg-black overflow-hidden flex flex-col">
                <div className="border-b border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-400 flex justify-between">
                  <span>AttackBox ({room.active_lab.attackbox_url})</span>
                  <span>Files deleted on termination</span>
                </div>
                <iframe
                  src={room.active_lab.attackbox_url}
                  title="Kali AttackBox"
                  className="flex-1 w-full min-h-[420px] bg-black"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
              <Terminal className="h-10 w-10 text-emerald-400 mb-3" />
              <h2 className="text-lg font-semibold text-white">Start Your Isolated Lab Machine</h2>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Launches a private Docker network with no internet access. Your AttackBox and target are deleted automatically after 1 hour.
              </p>

              <div className="mt-4 flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setAttackboxType("terminal")}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 ${
                    attackboxType === "terminal"
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-700 text-slate-400"
                  }`}
                >
                  Terminal AttackBox (ttyd · 512MB)
                </button>
                <button
                  type="button"
                  onClick={() => setAttackboxType("desktop")}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 ${
                    attackboxType === "desktop"
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-700 text-slate-400"
                  }`}
                >
                  Kali Desktop (Demo · 2.5GB)
                </button>
              </div>

              <button
                type="button"
                disabled={starting}
                onClick={handleStartMachine}
                className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {starting ? "Provisioning..." : "Start Machine"}
              </button>

              {starting ? (
                <div className="mt-6 text-left">
                  <StepStatusList
                    steps={[
                      { label: "Creating isolated internal network", done: true },
                      { label: "Starting target container", done: false, active: true },
                      { label: "Launching Kali AttackBox", done: false },
                    ]}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Concept Library — Quick Explainers">
        <div className="space-y-4">
          {concepts.map((c) => (
            <div key={c.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3.5">
              <div className="font-semibold text-emerald-400 text-sm">{c.title}</div>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">{c.summary_md}</p>
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}

