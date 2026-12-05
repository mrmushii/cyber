# `/onboarding` — Complete student profile

## Purpose
One short form that unlocks the course, done in under a minute.

## Data
`GET /api/auth/me` (prefill student ID read-only from `student_profile.student_id`),
`POST /api/auth/student/profile` with `{ name, department, semester }` (unchanged). Then `/dashboard`.
Department and semester options stay the hard-coded `DEPARTMENTS` / `SEMESTERS` lists in the page.

## Layout
Centered panel, max-w 480. Fields: Student ID (read-only, mono), Full name (required, trimmed, 2–80 chars),
Department (select, default CSE), Semester (select, default 8th). Button "Save and continue".

## States
Loading `/me`: skeleton fields. Name invalid: message under the field. Server error: danger `Alert` above the
button. Saving: button disabled.

## Acceptance
Same payload; visible labels; usable at 320px.
