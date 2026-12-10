# Plan: DVWA-aligned SQLi content + card-based student UI

Branch: `feat/lms-ui-redesign`. Two workstreams, A (content) and B (UI). They don't depend on each other, so they can ship separately.

## Inputs
- `SQL Injection.pdf`: SQL basics, SQLi types (error, union, boolean, time, OOB), prevention.
- `Union SQLi.pdf`: UNION requirements, finding the column count (ORDER BY / UNION SELECT NULL).
- Videos: `tjc58IGE2oA` "How to Install DVWA on Kali Linux" and `F0gX6Ykv3Q0` "How to Install DVWA on Windows (XAMPP)". Both are install guides.
- Repo: https://github.com/digininja/DVWA

**Alignment rule:** each lab step matches something the video shows or a step in the PDFs. The videos only cover installing DVWA and logging in (admin/password, Setup → Create/Reset Database, DVWA Security = Low). Our lab gives students DVWA already running, so:
1. Task 0 repeats the last part of the video in our lab: log in, reset the DB, set security to Low.
2. The SQLi tasks follow the PDFs step by step, on DVWA's `SQL Injection` page (`/vulnerabilities/sqli/?id=…`).

## A. Content

### A1. DVWA target image
- `backend/app/services/docker_orchestrator.py`: add `"dvwa": "ghcr.io/digininja/dvwa:latest"` to `TARGET_IMAGE_MAP`. The image needs MariaDB. Either use a `labs/dvwa/` Dockerfile that bundles the DB, or pin the `vulnerables/web-dvwa` all-in-one image. **Decision needed:** bundled image (one container, simpler) or the official image plus a DB sidecar (two containers, which the orchestrator doesn't support today). Recommendation: a `labs/dvwa/Dockerfile` that bundles the DB and auto-runs setup.
- Per-student flag: an entrypoint script inserts `CYBERVERSE_FLAG` into a `secrets` table in the `dvwa` DB at boot. This mirrors how `labs/sqli-box/app.py` does it.
- Forward-auth and KasmVNC: the URL is `http://MACHINE_IP:80`. Check that the Traefik rules from commits b66222c/b260969 allow DVWA's `.php` and static paths.

### A2. New room "SQL Injection on DVWA" (topic t_sqli), replacing the custom sqli-box room as the main SQLi lab
| Task | Source | What the student does in the AttackBox | Question (competency) |
|---|---|---|---|
| 0 Setup | video | Log in admin/password, Create/Reset DB, Security=Low | short_answer: default DVWA password (no points or recognition) |
| 1 Detect | SQLi PDF p4 | `1'` → SQL error; `1' AND 1=1-- -` vs `1' AND 1=2-- -` | mcq: which SQLi type does the error show (recognition) |
| 2 Column count | Union PDF M1 | `1' ORDER BY 1-- -` … until error at 3 → 2 columns | short_answer `^2$` (recognition) |
| 3 Confirm with NULL | Union PDF M2 | `1' UNION SELECT NULL,NULL-- -` | mcq: why NULL is used (explanation) |
| 4 Extract | Union PDF + SQLi PDF p4 | `1' UNION SELECT user,password FROM users-- -`, then `… FROM secrets` | flag (recognition), mcq: what is the hash type (explanation) |
| 5 Fix | SQLi PDF p5–6 | Patch the starter code with a prepared statement | patch (remediation + verification) |

Hints come from the PDF payloads. Task bodies quote the PDF wording briefly and link to PortSwigger union-attacks.
- Keep `sqli-box` and its patch checker for Task 5. The patch question stays Python. **Decision needed:** keep Python, or add a PHP/PDO patch suite that matches DVWA's code (a new checker, which is more work).

### A3. Materials and concept videos
- Topic t_sqli materials: two `video` materials (the Kali video first, Windows/XAMPP labelled "optional: run DVWA at home"). Add two `note` materials converted from the PDFs into Markdown (`SQL Injection basics`, `UNION attacks`). Remove the generic `ciNHn38EyRc` video material.
- Leave the concept explainer videos (ports/DNS/etc.) alone. The user only supplied SQLi resources.

### A4. Getting it into existing DBs
`seed_curriculum` returns early once course `CSE-4744` exists, so editing the seed alone does nothing on deployed instances. Add an idempotent `seed_dvwa_sqli(db)` called from `main.py` and `cli.py`. It keys on room title and on material title plus topic, and adds rows only if they're missing. It never touches student attempts. Tests go in `backend/tests/test_lms_content.py`: run it twice and get no duplicates; old room attempts are untouched.

## B. Card-based student UI

### B1. Data needed (no new endpoints)
`/api/courses` (modules → topics), `/api/rooms` (competencies, lab_mode, difficulty, topic_id), `/api/quizzes/upcoming`. Topic → room mapping: check that `RoomSummary` has `topic_id`. If it doesn't, add it to the `/api/rooms` response, which is a backend change of one field.

### B2. Card components in `frontend/src/components/cv/`
One `LearningCard` primitive with variants, not three separate components:
- `class` (topic): module number chip, title, summary (2 lines), counts "N readings · M videos" (from the topic, if the course payload has them, otherwise omit), and a progress ring from the linked room's total.
- `room` (attack box / training room): mode icon (Kali/terminal or browser), difficulty badge, `CompetencyStrip sm`, status pill (Not started / In progress / Verified), CTA.
- `quiz`: time limit, attempts, closes date.
Shared: header band coloured by tone (design tokens only), hover lift, whole card is one link (`cv-focus`), keyboard-accessible. Use `SpotlightCard` from `reactbits/` for the hover effect, since it's already in the repo.

### B3. Dashboard layout (`frontend/src/app/dashboard/page.tsx`, spec `docs/design/pages/student-dashboard.md`)
```
Header: Welcome back + compact stat chips (rooms verified x/y, quizzes open)
Hero: Continue card (full width, keep the only primary button) | Skills panel
Tabs or filter chips: All · Classes · Training rooms · Quizzes
Section "Classes" grouped by module → grid of class cards (1/2/3 cols)
Section "Training rooms" → grid of room cards
Right rail: upcoming quizzes as quiz cards + check-in (unchanged payload)
```
Filters are client-side only, using `useState` with no URL sync.

### B4. Topic page: materials as cards
`frontend/src/app/topics/[topicId]/page.tsx`: replace the material list (the "capsules") with a card grid. A video card shows the YouTube thumbnail (`https://i.ytimg.com/vi/{id}/hqdefault.jpg`, derived from the embed URL) and opens the existing Drawer embed. Note cards show a title and the first line. Each room card is a `LearningCard room`. Update `docs/design/pages/topic.md`.

### B5. Specs and acceptance
- Update both page specs before the code, as the repo convention requires.
- Acceptance: no hex in page files; one primary button per screen; the onboarding redirect and check-in payload are unchanged; every card is reachable by Tab and opens with Enter; layouts work at 375 / 768 / 1280 widths; skeletons match the card shapes.

## Order of work
1. A4 seed function + tests (TDD) → A2/A3 content inside it.
2. A1 DVWA image, then a manual run: start the room, open DVWA in the AttackBox, and walk all tasks with the PDF payloads.
3. B2 card primitive → B3 dashboard → B4 topic page, updating the specs first each time.
4. Verify: `pytest backend/tests`, `npm run lint && npm run build` in frontend, and a visual check of both pages in the browser.

## Open decisions for the user
1. DVWA packaging: bundled single container (recommended) or official image plus a DB sidecar.
2. Patch task language: keep the Python sqli-box checker (recommended for scope) or build a PHP checker.
3. Retire the old "SQL Injection: Break & Fix" room, or keep both.

## Decisions taken (after review)
- DVWA: `labs/dvwa/` bundled image (`cyberverse-dvwa:latest`, base `vulnerables/web-dvwa`), flag in its own `cv.secrets` database so DVWA's "Reset Database" doesn't wipe it. 1 GB / 256 pids for this image only. Needs the Desktop AttackBox (browser). Untested: no Docker daemon was available.
- Patch task stays Python; the old "Break & Fix" room is kept.
- Dropped: material counts on class cards, filter chips, SpotlightCard.
