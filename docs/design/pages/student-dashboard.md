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
Header: eyebrow, "Welcome back, {first name}"
Stat tiles (4, CountUp): Rooms verified x / y · Average skill score · Classes · Quizzes open
┌ Featured "Next room / Continue" (cover + info + primary button) ┬ Your four skills ┐
Tabs: Classes | Training rooms (n) | Quizzes (n)
  one card grid per tab: 1 / 2 / 3 / 4 columns at 640 / 1280 / 1536
Learning check-in (max 28rem, bottom)
```
- Every class, room and quiz is a `LearningCard`: generated gradient cover (`CardCover`, colour by topic id, glyph per
  module) with frosted chips, eyebrow, status pill, 18px title, 2-line description, extra content, text call to action.
  The title is the only link and is stretched over the card (one tab stop). Hover: glare sheen, 4px lift, glyph zoom.
- Room status from `competencies.total`: 0 Not started, 1-99 In progress, 100 Verified. A class shows the average of
  its rooms (matched by `topic_id`) with a progress bar; a class with no rooms shows "Reading and videos".
- Quiz cards: time limit chip, attempts pill, close date; call to action Start / Try again / View.
- One primary button on the screen: "Start/Resume room" in the featured card.
- Spacing: grid gap 24, card text padding 20, section gap 56, stat tiles gap 16.
- Type: title 36/1.15, card title 18/1.3, body 14/1.55, eyebrows 11 uppercase +0.08em, numbers in the mono face.

## Learning check-in
Research form, unchanged payload `{ phase: "pre" | "post", responses: { confidence: 1..5 } }`.
Controls: a two-option segmented radio ("Before the lab" / "After the lab") and a 1–5 radio scale labelled
"How confident are you fixing web vulnerabilities?" with end labels "Not at all" and "Very". Button "Save
reflection". Success: inline `Alert` "Saved your before-the-lab reflection." Error: inline danger `Alert`.

## Components
`AppShell`, `LearningCard`, `CardCover`, shadcn `Card`/`Tabs`/`Progress`, `CountUp`, `CompetencyStrip`, `Badge`, `ButtonLink`, `Button`, `Alert`, `Skeleton`,
`EmptyState`.

## States
- Loading: skeletons in the shape of each block.
- Error: danger `Alert` with the API message and a "Try again" button that refetches.
- No rooms: continue card becomes `EmptyState` "No practice rooms yet. Your instructor will open them here."
- No quizzes: "No quizzes are open right now."

## Motion
Strip fills and stat numbers animate once on load; cards glare, lift and zoom their glyph on hover. All of it is off under `prefers-reduced-motion`.

## Responsive
≥1024 (`lg`): as drawn. <1024: stat tiles 2 columns, then featured, skills, tabs, check-in, each full width.

## Acceptance
- Redirect and check-in payload unchanged.
- Only design tokens; no hex in the page file; one primary button.
