# `/instructor` — Instructor console

## Purpose
See who needs attention, review results, and author content. Reviewing comes before authoring.

## Data
- `GET /api/instructor/grid`: students × rooms with **total only** per cell, plus `shared_flag_alerts`.
- `GET /api/instructor/quizzes/results`, `GET /api/rooms` (exam-mode list), `GET /api/courses` (topic selector).
- `GET /api/instructor/export` (CSV).
- Writes: materials, concepts (POST only), rooms, quizzes, exam-mode toggle.

## Layout
Page tabs: **Needs attention** | **Results** | **Content**.
- Needs attention (default): a compact line of counts (students, mean grid total, quiz submissions) with
  CountUp; then a list mixing shared-flag alerts (danger) and students whose every room total is under 25
  (warning, labelled "Not started or stuck"); then exam-mode toggles per room.
- Results: student × room table. Each cell prints the total in mono and a thin bar (total / 100) in `primary`.
  Cells under 25 carry a warning icon and the words "Low". Sticky first column, filter by student,
  "Export CSV" button. Quiz results table below.
- Content: a "Create" menu (Material, Explainer, Room, Quiz). Each opens one form in a `Drawer` with the topic
  selector at the top.

Per-skill strips are not possible here until the grid endpoint returns per-skill scores (backend change, out of
scope for this pass).

## States
Loading: skeleton table. Error: danger `Alert` in the tab with retry (today an error replaces the whole page).
Empty grid: "No student activity yet." Create success: success `Alert` in the drawer naming what was created.

## Acceptance
Same payloads; table keyboard navigable; horizontal scroll on mobile.
