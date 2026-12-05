# `/dashboard` — Student overview

## Purpose
Answer three questions in order: where do I pick up, how am I doing on the four skills, what is due.

## Data
`GET /api/auth/me`, `/api/courses`, `/api/rooms`, `/api/quizzes/upcoming`; `POST /api/auth/pre-post-form`.
Redirect to `/onboarding` if the profile is incomplete (unchanged). Every number on screen derives from these
responses; nothing is invented.

Derived values:
- Started rooms = rooms with `competencies.total > 0`.
- Skill averages = per-skill mean over **started rooms only**, labelled "across N started rooms".
  With no started rooms the strip shows zeros and the caption "Start a practice room to see your scores".
- Continue room = first room with `0 < total < 100`; else first room with `total === 0`; else (all at 100)
  the card says "Every practice room is verified" with no button.
- First name = first word of `student_profile.name`, falling back to the email local part.

## Layout
```
┌ PageHeader: "Welcome back, {first name}"  (no action) ──────────────┐
├─────────────────────────────────┬───────────────────────────────────┤
│ Continue card                   │ Your four skills                  │
│  room title, difficulty, mode   │  CompetencyStrip lg + legend      │
│  strip md + total               │  "across N started rooms"         │
│  [Resume room] (primary)        │                                   │
├─────────────────────────────────┴───────────────────────────────────┤
│ Modules (2-col cards, topic rows → "Open")   │ Upcoming quizzes (n) │
│                                              │ Learning check-in    │
├──────────────────────────────────────────────┴──────────────────────┤
│ Practice rooms: rows with title, difficulty, mode, strip sm, total, │
│ [Enter room] (secondary)                                            │
└──────────────────────────────────────────────────────────────────────┘
```
- The skills panel is the hero; it uses the only `lg` strip on the screen and the only legend.
- One primary button on the screen: "Resume room". Room rows use secondary buttons.
- The quiz count lives in the "Upcoming quizzes" heading; there is no stat row.

## Learning check-in
Research form, unchanged payload `{ phase: "pre" | "post", responses: { confidence: 1..5 } }`.
Controls: a two-option segmented radio ("Before the lab" / "After the lab") and a 1–5 radio scale labelled
"How confident are you fixing web vulnerabilities?" with end labels "Not at all" and "Very". Button "Save
reflection". Success: inline `Alert` "Saved your before-the-lab reflection." Error: inline danger `Alert`.

## Components
`AppShell`, `PageHeader`, `Card`, `CompetencyStrip`, `Badge`, `ButtonLink`, `Button`, `Alert`, `Skeleton`,
`EmptyState`.

## States
- Loading: skeletons in the shape of each block.
- Error: danger `Alert` with the API message and a "Try again" button that refetches.
- No rooms: continue card becomes `EmptyState` "No practice rooms yet. Your instructor will open them here."
- No quizzes: "No quizzes are open right now."

## Motion
Strip fills animate from 0 once on load. Nothing else.

## Responsive
≥1024 (`lg`): as drawn. <1024: single column in this order: continue, skills, quizzes, modules, rooms, check-in.

## Acceptance
- Redirect and check-in payload unchanged.
- Only design tokens; no hex in the page file; one primary button.
