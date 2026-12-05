"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import type { UserMe } from "@/lib/types";
import { CenteredShell } from "@/components/cv/CenteredShell";
import { Field } from "@/components/cv/data";
import { Alert, Button, Skeleton, inputClass } from "@/components/cv/primitives";

const DEPARTMENTS = ["CSE", "EEE", "ETE", "CCE", "BBA", "ELL"];
const SEMESTERS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export default function OnboardingPage() {
  const [user, setUser] = useState<UserMe | null>(null);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("CSE");
  const [semester, setSemester] = useState("8th");
  const [touched, setTouched] = useState(false);
  const save = useAction();

  useEffect(() => {
    apiFetch<UserMe>("/api/auth/me")
      .then((u) => {
        setUser(u);
        if (u.student_profile?.name) setName(u.student_profile.name);
      })
      .catch(() => {
        window.location.href = "/";
      });
  }, []);

  const trimmed = name.trim();
  const nameError = trimmed.length < 2 ? "Enter your full name." : trimmed.length > 80 ? "Use 80 characters or fewer." : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (nameError) return;
    const ok = await save.run(
      () =>
        apiFetch("/api/auth/student/profile", {
          method: "POST",
          body: JSON.stringify({ name: trimmed, department, semester }),
        }),
      "",
      "Your profile wasn't saved. Try again."
    );
    if (ok) window.location.href = "/dashboard";
  };

  return (
    <CenteredShell title="Confirm your details" description="This unlocks the CSE-4744 labs and quizzes. It takes under a minute.">
      {!user ? (
        <div role="status" aria-busy="true" aria-label="Loading your profile" className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {save.error ? <Alert tone="danger">{save.error}</Alert> : null}

          <Field label="Student ID" htmlFor="stu-id">
            <input
              id="stu-id"
              readOnly
              aria-describedby="stu-id-note"
              value={user.student_profile?.student_id || ""}
              className={`${inputClass} cursor-not-allowed font-mono text-ink-2`}
            />
            <p id="stu-id-note" className="mt-1.5 text-xs text-ink-3">
              Taken from your IIUC email, so it can&apos;t be changed.
            </p>
          </Field>

          <Field label="Full name" htmlFor="stu-name">
            <input
              id="stu-name"
              required
              autoComplete="name"
              value={name}
              aria-invalid={touched && !!nameError}
              aria-describedby={touched && nameError ? "stu-name-err" : undefined}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              className={inputClass}
            />
            {touched && nameError ? (
              <p id="stu-name-err" className="mt-1.5 text-xs text-danger">
                {nameError}
              </p>
            ) : null}
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Department" htmlFor="stu-dept">
              <select id="stu-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Semester" htmlFor="stu-sem">
              <select id="stu-sem" value={semester} onChange={(e) => setSemester(e.target.value)} className={inputClass}>
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Button type="submit" disabled={save.busy} className="w-full">
            {save.busy ? "Saving…" : "Save and continue"}
          </Button>
        </form>
      )}
    </CenteredShell>
  );
}
