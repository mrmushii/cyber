"use client";

import React, { useEffect, useState } from "react";
import { Download, ShieldAlert, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { CourseItem, RoomSummary, UserMe } from "@/lib/types";
import { AlertBanner, AppShell, Card, PrimaryButton, StatusBadge } from "@/components/ui";

interface InstructorGrid {
  students: {
    user_id: number;
    email: string;
    name: string;
    student_id: string;
    rooms: { room_id: number; room_title: string; total: number }[];
  }[];
  shared_flag_alerts: { id: number; actor_id: number; details: string; created_at: string }[];
}

interface QuizResultRow {
  id: number;
  quiz_title: string;
  student_email: string;
  student_id: string;
  score: number;
  max_score: number;
  submitted_at: string | null;
}

export default function InstructorPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [grid, setGrid] = useState<InstructorGrid | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResultRow[]>([]);
  const [topicId, setTopicId] = useState("1");
  const [matTitle, setMatTitle] = useState("");
  const [matType, setMatType] = useState("note");
  const [matBody, setMatBody] = useState("");
  const [matFile, setMatFile] = useState<File | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizQBody, setQuizQBody] = useState("");
  const [quizQAnswer, setQuizQAnswer] = useState("");
  const [roomTitle, setRoomTitle] = useState("");
  const [roomDiff, setRoomDiff] = useState("beginner");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    const [u, g, r, c, qr] = await Promise.all([
      apiFetch<UserMe>("/api/auth/me"),
      apiFetch<InstructorGrid>("/api/instructor/grid"),
      apiFetch<RoomSummary[]>("/api/rooms"),
      apiFetch<CourseItem[]>("/api/courses"),
      apiFetch<QuizResultRow[]>("/api/instructor/quizzes/results"),
    ]);
    setUser(u);
    setGrid(g);
    setRooms(r);
    setCourses(c);
    setQuizResults(qr);
  };

  useEffect(() => {
    loadAll().catch((err) => setError(err instanceof Error ? err.message : "Access denied"));
  }, []);

  const toggleExamMode = async (roomId: number, current: boolean) => {
    await apiFetch(`/api/instructor/rooms/${roomId}/exam-mode`, {
      method: "POST",
      body: JSON.stringify({ enabled: !current }),
    });
    await loadAll();
  };

  const handleMaterialUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    const fd = new FormData();
    fd.append("title", matTitle);
    fd.append("type", matType);
    if (matType === "note") fd.append("content_md", matBody);
    if (matType === "video") fd.append("url", matBody);
    if ((matType === "pdf" || matType === "ppt") && matFile) fd.append("file", matFile);

    await apiFetch(`/api/topics/${topicId}/materials`, { method: "POST", body: fd });
    setMatTitle("");
    setMatBody("");
    setMatFile(null);
    setStatusMsg("Material added to topic.");
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    await apiFetch(`/api/topics/${topicId}/quizzes`, {
      method: "POST",
      body: JSON.stringify({
        title: quizTitle,
        questions: quizQBody
          ? [{ type: "short_answer", body: quizQBody, answer_key: quizQAnswer, points: 5 }]
          : [],
      }),
    });
    setQuizTitle("");
    setQuizQBody("");
    setQuizQAnswer("");
    setStatusMsg("Quiz created.");
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    await apiFetch(`/api/topics/${topicId}/rooms`, {
      method: "POST",
      body: JSON.stringify({ title: roomTitle, difficulty: roomDiff }),
    });
    setRoomTitle("");
    setStatusMsg("Practice room created.");
    await loadAll();
  };

  const allTopics = courses.flatMap((c) => c.modules.flatMap((m) => m.topics));

  return (
    <AppShell user={user} title="Instructor Console">
      {error ? (
        <AlertBanner tone="danger" message={error} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              Manage CSE-4744 materials, inspect all student scores, toggle exam mode, and export pseudonymized data.
            </p>
            <a href="/api/instructor/export">
              <PrimaryButton>
                <Download className="h-4 w-4" />
                Export Pseudonymized CSV
              </PrimaryButton>
            </a>
          </div>

          {statusMsg ? <AlertBanner tone="success" message={statusMsg} /> : null}

          <Card title="Add Learning Material" subtitle="Upload PDF/PPTX (auto-converted to PDF), embed video link, or write Markdown notes.">
            <form onSubmit={handleMaterialUpload} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Topic</label>
                <select
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {allTopics.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="note">Markdown Note</option>
                  <option value="video">Video Embed URL</option>
                  <option value="pdf">PDF Upload</option>
                  <option value="ppt">PPT / PPTX Upload</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="e.g., Week 3 SQLi Slides"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {matType === "pdf" || matType === "ppt" ? (
                <div className="sm:col-span-2">
                  <input type="file" required onChange={(e) => setMatFile(e.target.files?.[0] || null)} className="text-sm" />
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <textarea
                    rows={3}
                    required
                    value={matBody}
                    onChange={(e) => setMatBody(e.target.value)}
                    placeholder={matType === "video" ? "https://www.youtube.com/embed/..." : "Markdown notes..."}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}
              <div>
                <PrimaryButton type="submit">
                  <Upload className="h-4 w-4" />
                  Save Material
                </PrimaryButton>
              </div>
            </form>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Create Quiz" subtitle="Add a timed quiz to the selected topic.">
              <form onSubmit={handleCreateQuiz} className="space-y-3">
                <input
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Quiz title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  value={quizQBody}
                  onChange={(e) => setQuizQBody(e.target.value)}
                  placeholder="First question (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  value={quizQAnswer}
                  onChange={(e) => setQuizQAnswer(e.target.value)}
                  placeholder="Expected answer"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <PrimaryButton type="submit">Create Quiz</PrimaryButton>
              </form>
            </Card>

            <Card title="Create Practice Room" subtitle="Add a new lab room to the selected topic.">
              <form onSubmit={handleCreateRoom} className="space-y-3">
                <input
                  required
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="Room title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <select
                  value={roomDiff}
                  onChange={(e) => setRoomDiff(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  <option value="beginner">beginner</option>
                  <option value="intermediate">intermediate</option>
                  <option value="advanced">advanced</option>
                </select>
                <PrimaryButton type="submit">Create Room</PrimaryButton>
              </form>
            </Card>
          </div>

          <Card title="Exam Mode Controls" subtitle="Exam mode hides hints and disables concept spoilers during graded lab tests.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{r.title}</div>
                    <StatusBadge tone={r.exam_mode_enabled ? "danger" : "neutral"}>
                      {r.exam_mode_enabled ? "Exam Mode ON" : "Practice Mode"}
                    </StatusBadge>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleExamMode(r.id, r.exam_mode_enabled)}
                    className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100"
                  >
                    Toggle
                  </button>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Shared-Flag Alerts" subtitle="Triggered when a student submits another student's HMAC flag.">
            {grid?.shared_flag_alerts.length ? (
              <ul className="space-y-2 text-sm">
                {grid.shared_flag_alerts.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-900">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-xs">{a.details}</span>
                    <span className="ml-auto text-xs text-red-700">{new Date(a.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No shared-flag incidents detected.</p>
            )}
          </Card>

          <Card title="Student × Room Progress Grid">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Student ID</th>
                    <th className="py-2 pr-4">Name</th>
                    {rooms.map((r) => (
                      <th key={r.id} className="py-2 pr-4">{r.title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grid?.students.map((s) => (
                    <tr key={s.user_id}>
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{s.student_id}</td>
                      <td className="py-2.5 pr-4">{s.name}</td>
                      {s.rooms.map((rm) => (
                        <td key={rm.room_id} className="py-2.5 pr-4 font-mono text-xs">
                          {rm.total} / 100
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Quiz Results">
            {quizResults.length === 0 ? (
              <p className="text-sm text-slate-500">No quiz attempts submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Student ID</th>
                      <th className="py-2 pr-4">Quiz</th>
                      <th className="py-2 pr-4">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quizResults.map((qr) => (
                      <tr key={qr.id}>
                        <td className="py-2 pr-4 font-mono text-xs">{qr.student_id}</td>
                        <td className="py-2 pr-4">{qr.quiz_title}</td>
                        <td className="py-2 pr-4 font-mono text-xs">{qr.score} / {qr.max_score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
