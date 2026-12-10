# `/topics/[topicId]` — Topic page

## Purpose
Read the material for one topic, open a short explainer if confused, then go to the practice room or quiz.

## Data
`GET /api/topics/{id}` returns the topic with materials, concepts, rooms and quizzes. Plus `GET /api/rooms`
to look up each room's `competencies` by id (for the strip). No module name is available, so the breadcrumb
is "Dashboard / {topic title}".

Materials: `kind` video (embed link), pdf/pptx (`has_file`, `has_converted_pdf` → download / view links),
markdown (`content_md`, rendered as preformatted text with `whitespace-pre-wrap` until a Markdown renderer is
chosen).

## Layout
```
┌ Breadcrumb: Dashboard / Topic ─────────────────────────────┐
│ PageHeader: title, summary                                 │
├────────────────────────────────────────┬──────────────────┤
│ Materials (68ch column)                │ Practice room    │
│                                        │  strip md, total │
│                                        │ Quiz: time limit,│
│                                        │  max attempts    │
│                                        │ Explainers list  │
│                                        │  title + summary │
└────────────────────────────────────────┴──────────────────┘
```
Videos are `LearningCard`s with a YouTube thumbnail (derived from the embed URL; other hosts get a plain
placeholder); activating one opens the same `Drawer` as the explainers. Notes and files stay as reading
articles below the videos. Rooms in the rail are `LearningCard`s with status pill and strip.
Right rail 320px, sticky ≥1024. Explainer rows open a `Drawer` that holds the video and summary; videos are
no longer embedded inline.

## States
No materials: "Your instructor hasn't added reading for this topic yet." Missing room/quiz: hide its card.
Load error: redirect to `/dashboard`, as before (same as the quiz page).

## Motion
Drawer slide 200ms only.

## Acceptance
Reading column ≤ 68ch; Drawer traps focus and closes on Escape.

## Embeds
Material and explainer URLs are shown only if they are `https:`. Video materials embed in a sandboxed iframe; other
link materials show an "Open link" anchor. Anything else is dropped (explainers show a warning).
