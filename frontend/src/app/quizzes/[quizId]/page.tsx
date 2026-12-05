"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Alert, Badge, Button, ButtonLink, Skeleton, inputClass } from "@/components/cv/primitives";
import { Dialog } from "@/components/cv/Dialog";

interface Question {
  id: number;
  type: string;
  body: string;
  options: string[] | null;
  points: number;
  answer_key?: string;
  explanation?: string;
}

interface QuizDetail {
  id: number;
  title: string;
  time_limit_minutes: number;
  max_attempts: number;
  answers_released: boolean;
  attempts_used: number;
  best_score: number;
  questions: Question[];
}

type Phase = "intro" | "taking" | "result";

function clock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function QuizPage() {
  const params = useParams<{ quizId: string }>();
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; max_score: number } | null>(null);
  const [error, setError] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const autoRef = useRef(false);
  const warned = useRef({ sixty: false, ten: false });
  const endAt = useRef(0);
  const submittingRef = useRef(false);
  const submittedAnswers = useRef<Record<string, string>>({});

  const loadQuiz = useCallback(async () => {
    setQuiz(await apiFetch<QuizDetail>(`/api/quizzes/${params.quizId}`));
  }, [params.quizId]);

  useEffect(() => {
    loadQuiz().catch(() => {
      window.location.href = "/dashboard";
    });
  }, [loadQuiz]);

  const submit = useCallback(
    async (auto: boolean) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setConfirmOpen(false);
      setError("");
      if (auto) autoRef.current = true;
      try {
        const res = await apiFetch<{ score: number; max_score: number }>(`/api/quizzes/${params.quizId}/attempt`, {
          method: "POST",
          body: JSON.stringify({ answers }),
        });
        submittedAnswers.current = answers;
        setTimedOut(auto || autoRef.current);
        setResult(res);
        setPhase("result");
        await loadQuiz().catch(() => {});
      } catch (err) {
        const msg = err instanceof Error ? err.message : "The quiz wasn't submitted.";
        setError(auto || autoRef.current ? `Time ran out and the quiz wasn't submitted: ${msg}` : msg);
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [answers, params.quizId, loadQuiz]
  );

  useEffect(() => {
    if (phase !== "taking") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    if (phase !== "taking") return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 60 && !warned.current.sixty) {
        warned.current.sixty = true;
        setAnnounce("One minute left.");
      }
      if (left <= 10 && !warned.current.ten) {
        warned.current.ten = true;
        setAnnounce("Ten seconds left.");
      }
      if (left === 0) {
        clearInterval(id);
        submitRef.current(true);
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const start = () => {
    if (!quiz) return;
    setAnswers({});
    setIndex(0);
    setError("");
    setResult(null);
    endAt.current = Date.now() + quiz.time_limit_minutes * 60000;
    setSecondsLeft(quiz.time_limit_minutes * 60);
    setAnnounce("");
    setTimedOut(false);
    autoRef.current = false;
    warned.current = { sixty: false, ten: false };
    setPhase("taking");
  };

  if (!quiz) return <QuizSkeleton />;

  const exhausted = quiz.attempts_used >= quiz.max_attempts;
  const total = quiz.questions.length;
  const q = quiz.questions[index];
  const unanswered = quiz.questions.filter((x) => !(answers[String(x.id)] || "").trim()).length;
  const lowTime = phase === "taking" && secondsLeft <= 60;

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[720px] items-center justify-between gap-4 px-4">
          <h1 className="truncate text-[15px] font-semibold">{quiz.title}</h1>
          <div className="flex items-center gap-4">
            {phase === "taking" ? (
              <span className={`font-mono text-sm ${lowTime ? "text-warning" : "text-ink"}`}>
                <span className="sr-only">Time left: </span>
                {clock(secondsLeft)}
              </span>
            ) : null}
            {phase === "taking" ? (
              <button
                type="button"
                onClick={() => setExitOpen(true)}
                className="cv-focus inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg text-[13px] text-ink-2 hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Exit
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="cv-focus inline-flex min-h-10 items-center gap-1.5 rounded-lg text-[13px] text-ink-2 hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Exit
              </Link>
            )}
          </div>
        </div>
      </header>

      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      <main className="mx-auto max-w-[720px] px-4 py-8">
        {phase === "intro" ? (
          <section aria-labelledby="intro-heading">
            <h2 id="intro-heading" className="text-title font-semibold">
              Before you start
            </h2>
            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-card border border-line bg-surface p-5 sm:grid-cols-4">
              <Fact label="Questions" value={String(total)} />
              <Fact label="Time limit" value={`${quiz.time_limit_minutes} min`} />
              <Fact label="Attempts used" value={`${quiz.attempts_used} / ${quiz.max_attempts}`} />
              <Fact label="Best score" value={String(quiz.best_score)} />
            </dl>
            <p className="mt-4 text-[13px] text-ink-2">
              The timer starts when you press Start. If you reload the page it begins again, and the quiz is
              submitted automatically when time runs out.
            </p>
            {exhausted ? (
              <div className="mt-6">
                <Alert tone="warning">You&apos;ve used all {quiz.max_attempts} attempts for this quiz.</Alert>
              </div>
            ) : null}
            {!quiz.answers_released && quiz.attempts_used > 0 ? (
              <p className="mt-4 text-[13px] text-ink-2">Answers are shown after the quiz closes.</p>
            ) : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button onClick={start} disabled={exhausted || total === 0}>
                Start quiz
              </Button>
              {quiz.answers_released && quiz.attempts_used > 0 ? (
                <Button variant="secondary" onClick={() => setPhase("result")}>
                  Review answers
                </Button>
              ) : null}
              <ButtonLink href="/dashboard" variant="ghost">
                Back to overview
              </ButtonLink>
            </div>
          </section>
        ) : null}

        {phase === "taking" && q ? (
          <section aria-label={`Question ${index + 1} of ${total}`}>
            <div className="flex items-center justify-between text-[13px] text-ink-2">
              <span>
                Question {index + 1} of {total}
              </span>
              <span className="font-mono">{q.points} pts</span>
            </div>
            <nav aria-label="Questions" className="mt-3">
              <ol className="flex flex-wrap gap-1.5">
                {quiz.questions.map((x, i) => {
                  const done = !!(answers[String(x.id)] || "").trim();
                  const current = i === index;
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => setIndex(i)}
                        aria-current={current ? "step" : undefined}
                        aria-label={`Question ${i + 1}, ${done ? "answered" : "not answered"}`}
                        className={`cv-focus grid h-10 w-10 cursor-pointer place-items-center rounded-lg border font-mono text-[13px] transition-colors duration-150 ${
                          current
                            ? "border-primary bg-primary text-primary-ink"
                            : done
                            ? "border-line-strong bg-raised text-ink"
                            : "border-line text-ink-2 hover:border-line-strong"
                        }`}
                      >
                        {i + 1}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="mt-6 rounded-card border border-line bg-surface p-6">
              <p id="q-prompt" className="max-w-[60ch] text-[17px] leading-7 text-ink">
                {q.body}
              </p>
              {q.type === "mcq" && q.options ? (
                <div
                  role="radiogroup"
                  aria-labelledby="q-prompt"
                  className="mt-5 space-y-2"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && index < total - 1) {
                      e.preventDefault();
                      setIndex(index + 1);
                    }
                  }}
                >
                  {q.options.map((opt) => {
                    const checked = answers[String(q.id)] === opt;
                    return (
                      <label
                        key={opt}
                        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-[15px] transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                          checked ? "border-primary bg-primary/10 text-ink" : "border-line text-ink-2 hover:border-line-strong"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={checked}
                          onChange={(e) => setAnswers({ ...answers, [String(q.id)]: e.target.value })}
                          className="accent-primary"
                        />
                        {opt}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5">
                  <textarea
                    aria-labelledby="q-prompt"
                    rows={4}
                    value={answers[String(q.id)] || ""}
                    onChange={(e) => setAnswers({ ...answers, [String(q.id)]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && index < total - 1) {
                        e.preventDefault();
                        setIndex(index + 1);
                      }
                    }}
                    className={inputClass}
                  />
                  {index < total - 1 ? (
                    <p className="mt-1.5 text-xs text-ink-3">Press Ctrl or Cmd with Enter to go to the next question.</p>
                  ) : null}
                </div>
              )}
            </div>

            {error ? (
              <div className="mt-4">
                <Alert tone="danger" action={<Button variant="secondary" onClick={() => submit(false)}>Try again</Button>}>
                  {error}
                </Alert>
              </div>
            ) : null}

            <div className="mt-6 flex items-center justify-between">
              <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Previous
              </Button>
              {index < total - 1 ? (
                <Button onClick={() => setIndex(index + 1)}>Next</Button>
              ) : (
                <Button disabled={submitting} onClick={() => (unanswered > 0 ? setConfirmOpen(true) : submit(false))}>
                  {submitting ? "Submitting…" : "Submit answers"}
                </Button>
              )}
            </div>
            {index < total - 1 ? (
              <div className="mt-3 text-right">
                <Button variant="ghost" disabled={submitting} onClick={() => (unanswered > 0 ? setConfirmOpen(true) : submit(false))}>
                  Submit answers now
                </Button>
              </div>
            ) : null}
          </section>
        ) : null}

        {phase === "result" ? (
          <section aria-labelledby="result-heading">
            {timedOut ? (
              <div className="mb-4">
                <Alert tone="info">Time ran out, so your answers were submitted automatically.</Alert>
              </div>
            ) : null}
            {result ? (
              <div className="rounded-card border border-line bg-surface p-6">
                <h2 id="result-heading" className="text-[15px] font-semibold text-ink">
                  Your score
                </h2>
                <p className="mt-2 font-mono text-[40px] font-semibold leading-none">
                  {result.score} <span className="text-ink-3">/ {result.max_score}</span>
                </p>
              </div>
            ) : (
              <h2 id="result-heading" className="text-title font-semibold">
                Review answers
              </h2>
            )}

            {quiz.answers_released && !result ? (
              <p className="mt-2 text-[13px] text-ink-2">Your earlier answers aren&apos;t stored, so only the correct answers are shown.</p>
            ) : null}
            {quiz.answers_released ? (
              <ol className="mt-8 space-y-4">
                {quiz.questions.map((x, i) => {
                  const mine = (submittedAnswers.current[String(x.id)] || "").trim();
                  const correct = x.answer_key !== undefined && mine.toLowerCase() === x.answer_key.trim().toLowerCase();
                  return (
                    <li key={x.id} className="rounded-card border border-line bg-surface p-5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="max-w-[60ch] text-[15px] text-ink">
                          <span className="mr-2 font-mono text-ink-3">{i + 1}</span>
                          {x.body}
                        </p>
                        {mine && x.type === "mcq" && x.answer_key !== undefined ? (
                          correct ? (
                            <Badge tone="success">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Correct
                            </Badge>
                          ) : (
                            <Badge tone="warning">Review</Badge>
                          )
                        ) : null}
                      </div>
                      {mine ? (
                        <p className="mt-3 text-[13px] text-ink-2">
                          Your answer: <span className="text-ink">{mine}</span>
                        </p>
                      ) : null}
                      {x.answer_key ? (
                        <p className="mt-1 text-[13px] text-ink-2">
                          Correct answer: <span className="text-ink">{x.answer_key}</span>
                        </p>
                      ) : null}
                      {x.explanation ? <p className="mt-2 max-w-[60ch] text-[13px] leading-5 text-ink-2">{x.explanation}</p> : null}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="mt-6">
                <Alert tone="info">Answers are shown after the quiz closes.</Alert>
              </div>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/dashboard">Back to overview</ButtonLink>
              <Button variant="secondary" onClick={() => setPhase("intro")}>
                {quiz.attempts_used < quiz.max_attempts ? "Take it again" : "Quiz details"}
              </Button>
            </div>
          </section>
        ) : null}
      </main>

      <Dialog
        open={exitOpen}
        title="Leave the quiz?"
        onClose={() => setExitOpen(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setExitOpen(false)}>
              Keep going
            </Button>
            <Button variant="danger" onClick={() => (window.location.href = "/dashboard")}>
              Leave without submitting
            </Button>
          </>
        }
      >
        Your answers aren&apos;t saved. Leaving ends this attempt without using one of your attempts.
      </Dialog>

      <Dialog
        open={confirmOpen}
        title="Submit with unanswered questions?"
        onClose={() => setConfirmOpen(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep answering
            </Button>
            <Button onClick={() => submit(false)}>Submit answers</Button>
          </>
        }
      >
        {unanswered} {unanswered === 1 ? "question has" : "questions have"} no answer. This uses one of your attempts.
      </Dialog>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-1 font-mono text-lg text-ink">{value}</dd>
    </div>
  );
}

function QuizSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading quiz" className="min-h-dvh bg-canvas">
      <div className="h-14 border-b border-line bg-surface" />
      <div className="mx-auto max-w-[720px] space-y-4 px-4 py-8">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-24 w-full rounded-card" />
        <Skeleton className="h-10 w-40" />
      </div>
    </div>
  );
}
