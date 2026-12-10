"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import { Field } from "@/components/cv/data";
import { Alert, Button, Skeleton, inputClass } from "@/components/cv/primitives";

interface DraftQuestion {
  id?: number;
  type: "mcq" | "short_answer";
  body: string;
  options: string[];
  answer_key: string;
  explanation: string;
  points: number;
}

interface QuizFull {
  id: number;
  topic_id: number;
  title: string;
  time_limit_minutes: number;
  max_attempts: number;
  opens_at: string | null;
  closes_at: string | null;
  questions: { id: number; type: string; body: string; options: string[] | null; answer_key: string; explanation: string; points: number }[];
}

const blank = (): DraftQuestion => ({ type: "mcq", body: "", options: ["", ""], answer_key: "", explanation: "", points: 5 });

/** ISO (UTC) from the server to the value a datetime-local input expects, in the viewer's time zone. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

/** Create a quiz (quizId omitted) or edit one in place. Questions keep their ids so past attempts stay linked. */
export function QuizBuilder({
  topics,
  quizId,
  defaultTopicId,
  onSaved,
}: {
  topics: { id: number; title: string }[];
  quizId?: number;
  defaultTopicId?: number;
  onSaved: () => Promise<void> | void;
}) {
  const act = useAction();
  const [loading, setLoading] = useState(quizId !== undefined);
  const [loadError, setLoadError] = useState("");
  const [topicId, setTopicId] = useState(String(defaultTopicId ?? topics[0]?.id ?? ""));
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(15);
  const [attempts, setAttempts] = useState(2);
  const [opens, setOpens] = useState("");
  const [closes, setCloses] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([blank()]);

  useEffect(() => {
    if (quizId === undefined) return;
    apiFetch<QuizFull>(`/api/instructor/quizzes/${quizId}`)
      .then((q) => {
        setTopicId(String(q.topic_id));
        setTitle(q.title);
        setMinutes(q.time_limit_minutes);
        setAttempts(q.max_attempts);
        setOpens(toLocalInput(q.opens_at));
        setCloses(toLocalInput(q.closes_at));
        setQuestions(
          q.questions.map((x) => ({
            id: x.id,
            type: x.type === "mcq" ? "mcq" : "short_answer",
            body: x.body,
            options: x.options && x.options.length >= 2 ? x.options : ["", ""],
            answer_key: x.answer_key,
            explanation: x.explanation,
            points: x.points,
          }))
        );
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "The quiz couldn't load."))
      .finally(() => setLoading(false));
  }, [quizId]);

  const setQ = (i: number, patch: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  const setOption = (i: number, j: number, value: string) =>
    setQuestions((qs) =>
      qs.map((q, idx) => {
        if (idx !== i) return q;
        const options = q.options.map((o, k) => (k === j ? value : o));
        return { ...q, options, answer_key: q.answer_key === q.options[j] ? value : q.answer_key };
      })
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const ok = await act.run(async () => {
      if (questions.length === 0) throw new Error("Add at least one question.");
      const body = {
        title,
        time_limit_minutes: minutes,
        max_attempts: attempts,
        opens_at: toIso(opens),
        closes_at: toIso(closes),
        questions: questions.map((q) => ({
          id: q.id,
          type: q.type,
          body: q.body,
          options: q.type === "mcq" ? q.options.map((o) => o.trim()) : null,
          answer_key: q.answer_key,
          explanation: q.explanation,
          points: q.points,
        })),
      };
      if (quizId === undefined) {
        await apiFetch(`/api/topics/${topicId}/quizzes`, { method: "POST", body: JSON.stringify(body) });
      } else {
        await apiFetch(`/api/quizzes/${quizId}`, { method: "PUT", body: JSON.stringify(body) });
      }
      await onSaved();
    }, quizId === undefined ? `Created the quiz "${name}".` : `Saved "${name}".`);
    if (ok && quizId === undefined) {
      setTitle("");
      setQuestions([blank()]);
    }
  };

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (loadError) return <Alert tone="danger">{loadError}</Alert>;

  return (
    <form onSubmit={submit} className="space-y-5">
      {act.ok ? <Alert tone="success">{act.ok}</Alert> : null}
      {act.error ? <Alert tone="danger">{act.error}</Alert> : null}

      {quizId === undefined ? (
        <Field label="Class" htmlFor="q-topic">
          <select id="q-topic" required value={topicId} onChange={(e) => setTopicId(e.target.value)} className={inputClass}>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field label="Quiz title" htmlFor="q-title">
        <input id="q-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Time limit (minutes)" htmlFor="q-min">
          <input id="q-min" type="number" min={1} max={300} required value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={inputClass} />
        </Field>
        <Field label="Attempts allowed" htmlFor="q-att">
          <input id="q-att" type="number" min={1} max={20} required value={attempts} onChange={(e) => setAttempts(Number(e.target.value))} className={inputClass} />
        </Field>
        <Field label="Opens (optional)" htmlFor="q-open">
          <input id="q-open" type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Closes (optional)" htmlFor="q-close">
          <input id="q-close" type="datetime-local" value={closes} min={opens || undefined} onChange={(e) => setCloses(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <p className="text-[12px] text-ink-3">Answers are shown to students once the quiz closes. Leave Closes empty to keep it open.</p>

      <fieldset className="space-y-4">
        <legend className="text-[13px] font-medium text-ink">
          Questions ({questions.length}, {questions.reduce((n, q) => n + (Number(q.points) || 0), 0)} points)
        </legend>
        {questions.map((q, i) => (
          <div key={q.id ?? `new-${i}`} className="space-y-3 rounded-lg border border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-ink">Question {i + 1}</span>
              <Button variant="ghost" aria-label={`Remove question ${i + 1}`} onClick={() => setQuestions((qs) => qs.filter((_, k) => k !== i))}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <select aria-label={`Type of question ${i + 1}`} value={q.type} onChange={(e) => setQ(i, { type: e.target.value as DraftQuestion["type"], answer_key: "" })} className={inputClass}>
                <option value="mcq">Multiple choice</option>
                <option value="short_answer">Short answer</option>
              </select>
              <input aria-label={`Points for question ${i + 1}`} type="number" min={0.5} max={100} step={0.5} required value={q.points} onChange={(e) => setQ(i, { points: Number(e.target.value) })} className={inputClass} />
            </div>
            <textarea aria-label={`Question ${i + 1} text`} placeholder="Question" required rows={2} value={q.body} onChange={(e) => setQ(i, { body: e.target.value })} className={inputClass} />
            {q.type === "mcq" ? (
              <div className="space-y-2" role="radiogroup" aria-label={`Correct option for question ${i + 1}`}>
                {q.options.map((o, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${i}`}
                      aria-label={`Option ${j + 1} is correct`}
                      checked={o !== "" && q.answer_key === o}
                      disabled={o.trim() === ""}
                      onChange={() => setQ(i, { answer_key: o })}
                    />
                    <input aria-label={`Option ${j + 1} of question ${i + 1}`} placeholder={`Option ${j + 1}`} required value={o} onChange={(e) => setOption(i, j, e.target.value)} className={inputClass} />
                    {q.options.length > 2 ? (
                      <Button variant="ghost" aria-label={`Remove option ${j + 1}`} onClick={() => setQ(i, { options: q.options.filter((_, k) => k !== j), answer_key: q.answer_key === o ? "" : q.answer_key })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {q.options.length < 6 ? (
                  <Button variant="ghost" onClick={() => setQ(i, { options: [...q.options, ""] })}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Add option
                  </Button>
                ) : null}
                {q.answer_key === "" ? <p className="text-[12px] text-warning">Pick the correct option with the round button.</p> : null}
              </div>
            ) : (
              <input aria-label={`Answer key for question ${i + 1}`} placeholder="Correct answer (matched ignoring capital letters)" required value={q.answer_key} onChange={(e) => setQ(i, { answer_key: e.target.value })} className={inputClass} />
            )}
            <input aria-label={`Explanation for question ${i + 1}`} placeholder="Explanation shown after the quiz closes (optional)" value={q.explanation} onChange={(e) => setQ(i, { explanation: e.target.value })} className={inputClass} />
          </div>
        ))}
        <Button variant="secondary" onClick={() => setQuestions((qs) => [...qs, blank()])}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add question
        </Button>
      </fieldset>

      {topics.length === 0 ? <Alert tone="warning">There are no classes yet. Create a learning path and a class first.</Alert> : null}
      <Button type="submit" disabled={act.busy || !topicId || questions.some((q) => q.answer_key === "")} className="w-full">
        {act.busy ? "Saving…" : quizId === undefined ? "Create quiz" : "Save changes"}
      </Button>
    </form>
  );
}
