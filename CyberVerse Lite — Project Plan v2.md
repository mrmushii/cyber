# CyberVerse Lite — Project Plan v2

CSE-4744 Computer Security Lab · IIUC · Dec 3, 2026 · @Mushfiq

## 1. Vision

CyberVerse Lite is a web platform for IIUC students where they learn a security topic, then practise it hands-on in a browser-based Kali AttackBox against real vulnerable targets, and prove they can fix it.

**The problem:** students learn the theory of SQL injection, XSS, ports or hashing, but rarely see how these work or get to try them safely.

**v1 scope:** one course, CSE-4744 Computer Security. The platform is built so more IIUC courses can be added later.

**Core idea:** learn it (materials, concept videos) → practise it (TryHackMe-style rooms with an AttackBox) → prove it (four-part assessment: recognise, explain, fix, verify).

## 2. Users and roles (RBAC)

Three roles, enforced by the backend through permissions, not by hiding buttons in the UI.

| Role | How the account is created | What they can do |
| --- | --- | --- |
| Superadmin | Created once from the command line at setup; never through signup | Manage all users and roles, approve or suspend instructors, manage courses, view all data, see active labs and audit logs |
| Instructor | Signs up, then stays **pending until a superadmin approves** | Manage materials, concept videos, quizzes and rooms for the course; view every student's progress in the course; run exam mode |
| Student | Signs up only with an IIUC Google account | Study materials, practise in rooms, take quizzes, view their own progress |

**Permission model:** each role is a set of permissions such as `material:create`, `quiz:grade` or `student:view_progress`. The API checks the permission on every request. A new role later (for example a teaching assistant) needs no code changes.

**Instructor visibility:** an approved instructor sees all students in the course, not only their own section.

**Pending instructors** can log in but see only a "waiting for approval" screen. Every approval, suspension and role change is written to the audit log.

## 3. Login and onboarding

Students sign in only with their IIUC Google account; instructors can choose how they sign in.

**Students**

- Login is **Sign in with Google** only. No password is stored for students.
- The backend verifies the Google ID token, then checks that both the `hd` claim and the email domain are `iiuc.ac.bd`. The `hd` hint on the login screen alone is not trusted.
- The email must match the student ID pattern, for example `c233125@iiuc.ac.bd` (`^[a-z]\d{6}@iiuc\.ac\.bd$`). Other addresses are rejected on the student path.

**Instructors** (flexible)

- Either **Sign in with Google** with any account, including an `@iiuc.ac.bd` staff address, or **email and password** with email verification.
- Passwords are hashed with Argon2 or bcrypt; reset links expire.
- After signup the account is pending until a superadmin approves it.

**Profile completion (students)**

After the first login, a student cannot reach the dashboard until the profile is complete:

| Field | Source | Editable |
| --- | --- | --- |
| Name | Pre-filled from Google | Yes |
| Student ID | Taken from the email (`c233125` → C233125) | No, locked |
| Department | Dropdown | Yes |
| Semester | Dropdown | Yes; confirmed at the start of each term |

**Sessions:** HTTP-only, Secure, SameSite cookies scoped to the CyberVerse domain only, so nothing running inside a lab can read them.

## 4. Learning content

Content is organised as Course → Module → Topic. Each topic brings together its materials, concept videos, a practice room and a quiz.

```
Course (CSE-4744 Computer Security)
 └─ Module (e.g. 02 Web Application Security)
     └─ Topic (e.g. SQL Injection)
         ├─ Materials: PDF, PPT, video links, notes
         ├─ Concept videos ("confused? watch this")
         ├─ Practice room: tasks + AttackBox + target
         └─ Quiz
```

**Modules for v1** (from the proposal): 01 Security Foundations, 02 Web Application Security, 03 Authentication and Defense, 04 Cryptography Essentials.

**Materials (added by instructors)**

- PDF: shown in the browser.
- PPT/PPTX: converted to PDF on upload (LibreOffice, headless) for viewing; the original stays downloadable.
- Video: YouTube or other links, embedded. No video files are hosted.
- Notes: written in the editor as Markdown.
- Files are stored in a Docker volume or MinIO, never in the database. Uploads are checked for type and size.

**Concept library**

A separate library of short explainers for confusing basics, tagged by topic. Each one is a 3–7 minute video, a short written summary and a diagram. Rooms link to the right explainer at the point of confusion.

Starter list: what a port number is and why it exists · IP addresses and DNS · how an HTTP request works · cookies and sessions · hashing vs encryption · how a database query is built. Later, a few can become small interactive animations.

**Quizzes**

- Created by instructors per topic: multiple choice and short answer.
- Options: time limit, attempt limit, open and close dates.
- Answers and explanations are shown only after the close date, so they don't leak during the quiz.

## 5. Practice labs

Practice works like TryHackMe: a split screen with the room's tasks on the left and a Kali AttackBox in the browser on the right, attacking a target machine on a private network.

**Rooms**

- A room covers one topic and holds tasks. Each task has short reading, a target, and questions with answer boxes.
- Question types: flag (`CYBERVERSE{...}`), short answer (exact or regex), multiple choice, and patch task.
- Hints cost points: 10% for the first, 25% for the second.
- The target's address appears in task text as `MACHINE_IP` and is replaced with the real IP when the lab starts.

**Lab per student (started with "Start Machine")**

| Part | What it is |
| --- | --- |
| AttackBox (default) | Slim Kali container with a browser terminal (ttyd). About 300–500 MB RAM |
| AttackBox (desktop, demo) | `kasmweb/kali-rolling-desktop` image run on its own, without the Kasm platform. About 2.5–3 GB RAM |
| Targets | OWASP Juice Shop; a custom SQLi box (login on SQLite, flag in `admin_secrets`); a custom XSS box with a headless admin bot holding the flag in its cookie |
| Network | One Docker network per lab, marked internal: no internet, no route to other labs or to CyberVerse |
| Lifetime | One active lab per student; 1-hour timer, extendable; everything removed on expiry or Terminate |

**Juice Shop setup**

- Reachable only from inside the student's AttackBox, never routed through the public proxy.
- CTF mode on, with a flag key derived per student, so every student gets different flags.
- Solves are recorded through Juice Shop's webhook (over a small separate network that only reaches the webhook service) or by polling its challenge API. Results go into PostgreSQL immediately.
- A custom config hides the tutorial and hints in exam mode.
- Mapped challenges: Login Admin, Login Jim/Bender, Database Schema and User Credentials for SQLi; DOM XSS and Reflected XSS for XSS; its coding challenges for remediation.

**Per-student flags**

- Each flag is `HMAC(secret, student_id + challenge_id)`, injected when the lab starts.
- Only hashes are stored; submissions are compared in constant time and rate-limited (10 per minute).
- A flag from student A submitted by student B is logged and raised to the instructor.

**Crypto challenges** run in the browser with no container: Caesar/Vigenère, repeated-key XOR, cracking an unsalted MD5 with a wordlist, and weak RSA. They use the browser's Web Crypto API; no hand-written crypto primitives.

**Lab security rules**

- No `--privileged`, no Docker socket in any lab container. CPU, memory and process limits on every container.
- The AttackBox iframe is served from its own origin (`lab-<id>.localhost`) behind forward-auth, never under the CyberVerse domain.
- Synthetic data only. Files in the AttackBox are deleted when the lab ends, and the UI says so.

## 6. Assessment

Each lab is scored out of 100, 25 per competency, and each competency has its own automatic or rubric-based check.

| Competency (max 25) | What the student does | How it is checked |
| --- | --- | --- |
| Recognition | Exploits the target and captures the flag | Per-student flag, or Juice Shop solve event |
| Explanation | Explains the root cause | Multiple-choice and short-answer questions, auto-graded; optional free text graded by instructor rubric |
| Remediation | Fixes the vulnerable code | Patch task in the browser editor, or Juice Shop's "fix it" coding challenges |
| Verification | Shows the fix works | Patch checker rebuilds the box and runs two suites: the exploit suite must now fail, and the functionality suite must still pass |

The functionality suite stops students from "fixing" a bug by deleting the feature. For v1, one patch-checker box is built: SQLi.

**Exam mode:** a fixed time window, no hints, a fresh instance per student and Juice Shop hints hidden. Instructors use it for graded lab tests.

Every question stores which competency it scores, so the four-part score per student and per room is computed directly.

## 7. Dashboards

Each role gets its own dashboard, showing only what that role is allowed to see.

| Dashboard | Main sections |
| --- | --- |
| Student | Continue where you left off · modules with progress · Learn section (topic page: materials, concept videos, practice room with AttackBox, quiz) · upcoming quizzes · four-part scores · completed rooms |
| Instructor | Manage materials, concept videos, quizzes and rooms per topic · student × task progress grid for the whole course · quiz results · exam mode · submission logs and shared-flag alerts |
| Superadmin | Users and roles · pending instructor approvals · courses · active labs and machine resources · audit log |

**UI direction:** clean and modern, built with the skills and rules in Section 11 to avoid a generic template look. A calm, readable layout for learning pages, and a focused dark split screen for the lab. Next.js + TypeScript + Tailwind.

## 8. Architecture

The browser talks only to Next.js and, for labs, to the reverse proxy; FastAPI is the only part that starts or stops containers.

&#91;embedded content: system architecture · app tier and isolated lab tier\]

Each student's AttackBox and targets share a private network with no internet access. The proxy serves the AttackBox on its own origin after checking the student's session with FastAPI.

| Component | Technology |
| --- | --- |
| Frontend | Next.js + TypeScript + Tailwind |
| Backend | FastAPI (Python) |
| Database | PostgreSQL |
| File storage | Docker volume or MinIO |
| Labs | Docker; ttyd Kali image; `kasmweb/kali-rolling-desktop`; OWASP Juice Shop; custom boxes |
| Lab routing | Reverse proxy (e.g. Traefik) with forward-auth |
| Docker access | Restricted socket proxy, used only by FastAPI |
| Local setup | Docker Compose on Ubuntu (16 GB RAM handles about 8–10 terminal labs or 2–3 desktops) |

## 9. Data model

The main PostgreSQL tables, grouped by area. Final column lists are set in Phase 1.

```
-- Users and access
users(id, email, auth_provider, password_hash?, status[pending|active|suspended], created_at)
roles(id, name)                 permissions(id, code)
role_permissions(role_id, permission_id)   user_roles(user_id, role_id)
student_profiles(user_id, name, student_id, department, semester, completed_at)
audit_log(id, actor_id, action, target, created_at)

-- Content
courses(id, code, title)   modules(id, course_id, title, order)
topics(id, module_id, title, order)
materials(id, topic_id, type[pdf|ppt|video|note], file_key?, url?, uploaded_by)
concepts(id, title, video_url, summary_md)   topic_concepts(topic_id, concept_id)

-- Quizzes
quizzes(id, topic_id, time_limit, max_attempts, opens_at, closes_at)
quiz_questions(id, quiz_id, type, body, options, answer)
quiz_attempts(id, quiz_id, student_id, score, started_at, submitted_at)

-- Rooms and labs
rooms(id, topic_id, title, difficulty)
tasks(id, room_id, body_md, target_image, order)
questions(id, task_id, type, answer_hash | answer_regex, points, competency)
hints(id, question_id, body, cost_pct)   hint_unlocks(student_id, hint_id)
lab_instances(id, student_id, room_id, containers, flag_seed, expires_at, status)
submissions(id, student_id, question_id, value_hash, correct, created_at)
patch_attempts(id, student_id, task_id, code, exploit_passed, function_passed)
juice_solves(id, lab_instance_id, challenge, solved_at)
```

## 10. Build plan

After the shared foundation, the LMS and the lab tracks run in parallel; dates are set once the demo date is known.

1. **Design and foundation (both):** design system and the three key screens (Section 11); then repo, Docker Compose, PostgreSQL, Google login with the IIUC check, instructor signup and approval, RBAC permissions, profile completion, audit log. Agree the API contract between the two tracks.
2. **LMS track:** courses, modules and topics; material upload (PDF, PPT conversion, video links); concept library; quizzes; student and instructor dashboards.
3. **Lab track, proof of concept:** Juice Shop + terminal AttackBox on one internal network in Compose; CTF mode and a solve recorded by hand.
4. **Lab track, orchestration:** FastAPI start/stop/timer, per-student networks, `MACHINE_IP` substitution, proxy with forward-auth, split-screen UI.
5. **Rooms and assessment:** per-student flags, answer checking, hints, custom SQLi box, SQLi patch checker, exam mode, four-part scores.
6. **Extras for the demo:** XSS box with admin bot, crypto challenges, desktop Kali AttackBox.
7. **Testing and delivery:** several students at once, authorization and isolation tests, restart persistence, documentation, recorded demo video.

**Team split**

| LMS developer | Lab developer |
| --- | --- |
| Courses, modules, topics | AttackBox images |
| Materials and file storage | Target boxes and Juice Shop |
| Concept library | Orchestrator and proxy |
| Quizzes | Flags, answer checking, patch checker |
| Student and superadmin dashboards | Instructor lab views and exam mode |

Shared work gets a single named owner each: auth and RBAC, database schema, the overall UI shell.

**Out of scope for v1:** deployment to the cloud, the full Kasm platform, leaderboards, badges, learning paths, courses other than CSE-4744, AI features, malware labs.

**Scope note for the report:** the proposal described bounded simulations. Juice Shop and the AttackBox go further, so this is documented as an extension, kept safe by isolated labs, synthetic data and no internet access, with instructor approval recorded.

**Open items**

- [ ] Demo and submission dates
- [ ] Who records or chooses the first concept videos
- [ ] Department and semester lists for the profile dropdowns
- [ ] Who owns each shared item
- [ ] Instructor's written approval of the scope extension

## 11. UI/UX and design workflow

The UI is built in Claude Code with four skills, each covering one stage: design system, screens, audit and code quality.

| Stage | Skill | Install |
| --- | --- | --- |
| Design system | UI/UX Pro Max (or Taste Skill) | `/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill` then `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill` |
| Key screens | Frontend Design (Anthropic) | `/plugin install frontend-design@claude-plugins-official` then `/reload-plugins` |
| Page audit | Vercel Web Design Guidelines | `npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code` |
| Code quality | Vercel React Best Practices | `npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices -a claude-code` |

**Workflow**

1. Generate `DESIGN.md` and Tailwind theme tokens with UI/UX Pro Max. Two moods: calm learning pages, dark focused lab screen.
2. Build the three key screens with mock data, one per prompt: student dashboard, topic page, lab split screen. Agree the look as a team.
3. Audit every finished page against the web design guidelines and fix the findings before moving on.
4. Review each feature against React best practices before merging.

**UX rules**

- One main action per screen ("Continue", "Start Machine").
- A new student reaches their first room within 60 seconds of signing in.
- Progress is visible everywhere: per topic, per room, four-part score.
- Useful states: step-by-step lab startup status, wrong answers that hint at the fix, empty states that say where to start.
- Concept help sits inside the task, never a separate page.
- Visible focus, real labels, enough contrast; everything except the lab works on a phone.
- A small component set (about 10 core components) built first and shared by both developers.

**Team setup:** `.claude/` skills, `DESIGN.md` and the Tailwind theme are committed to the repo, so both developers work with the same rules. Third-party skills are read before installing.

## 12. Carried over from the proposal

These commitments from the submitted proposal stay in v1, alongside the extended labs.

- [ ] Pseudonymized assessment export, available only to instructors and superadmin
- [ ] Version numbers for content, scenarios and rubrics stored on every attempt
- [ ] Pre/post learning forms for the research workflow
- [ ] Login rate limiting and error messages that reveal nothing secret
- [ ] Test plan covering authentication, authorization (student A cannot read student B), persistence after restart, lab scoring, safety, and fresh setup

**Next step:** start development with Phase 1 — the design system and the three key screens, then the foundation.
