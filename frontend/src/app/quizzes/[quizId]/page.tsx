"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, PrimaryButton, StatusBadge } from "@/components/ui";

interface QuizDetail {
  id: number;
  title: string;
  time_limit_minutes: number;
  max_attempts: number;
  answers_released: boolean;
  attempts_used: number;
  best_score: number;
  questions: {
    id: number;
    type: string;
    body: string;
    options: string[] | null;
    points: number;
    answer_key?: string;
    explanation?: string;
  }[];
}

export default function QuizPage() {
  const params = useParams<{ quizId: string }>();
  const [user, setUser] = useState<UserMe | null>(null);
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ score: number; max_score: number } | null>(null);
  const [error, setError] = useState("");

  const loadQuiz = async () => {
    const q = await apiFetch<QuizDetail>(`/api/quizzes/${params.quizId}`);
    setQuiz(q);
  };

  useEffect(() => {
    Promise.all([apiFetch<UserMe>("/api/auth/me"), apiFetch<QuizDetail>(`/api/quizzes/${params.quizId}`)])
      .then(([u, q]) => {
        setUser(u);
        setQuiz(q);
      })
      .catch(() => {
        window.location.href = "/dashboard";
      });
  }, [params.quizId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiFetch<{ score: number; max_score: number }>(`/api/quizzes/${params.quizId}/attempt`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setResult(res);
      await loadQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Quiz submission failed");
    }
  };

  return (
    <AppShell user={user} title={quiz?.title || "Quiz"}>
      {quiz ? (
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge>Attempts: {quiz.attempts_used} / {quiz.max_attempts}</StatusBadge>
            <StatusBadge tone="info">Best Score: {quiz.best_score}</StatusBadge>
            <StatusBadge tone={quiz.answers_released ? "success" : "warn"}>
              {quiz.answers_released ? "Answers Released" : "Answers hidden until close date"}
            </StatusBadge>
          </div>

          {error ? <AlertBanner tone="danger" message={error} /> : null}
          {result ? (
            <AlertBanner tone="success" message={`Submitted! Score: ${result.score} / ${result.max_score}`} />
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {quiz.questions.map((q, idx) => (
              <Card key={q.id} title={`Question ${idx + 1} (${q.points} pts)`}>
                <p className="mb-3 text-sm text-slate-800">{q.body}</p>
                {q.type === "mcq" && q.options ? (
                  <div className="space-y-2">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={answers[String(q.id)] === opt}
                          onChange={(e) => setAnswers({ ...answers, [String(q.id)]: e.target.value })}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    value={answers[String(q.id)] || ""}
                    onChange={(e) => setAnswers({ ...answers, [String(q.id)]: e.target.value })}
                    placeholder="Type your answer..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
                {q.answer_key ? (
                  <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
                    <div><strong>Answer:</strong> {q.answer_key}</div>
                    {q.explanation ? <div className="mt-1">{q.explanation}</div> : null}
                  </div>
                ) : null}
              </Card>
            ))}
            <PrimaryButton type="submit" disabled={quiz.attempts_used >= quiz.max_attempts}>
              Submit Quiz
            </PrimaryButton>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}

