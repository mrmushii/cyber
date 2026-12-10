# CyberVerse Lite — Test Plan & Verification Matrix

Covers all Section 12 commitments from `CyberVerse Lite — Project Plan v2.md`.

| Area | What Is Tested | Automated Test / Verification |
| --- | --- | --- |
| **Authentication** | IIUC Google `hd=iiuc.ac.bd` + `^[a-z]\d{6}@iiuc\.ac\.bd$` enforcement, non-leaking login errors, 10/min rate limiting, instructor pending status & password reset | `backend/tests/test_auth_rbac.py` |
| **Authorization & Isolation** | Student profile completion gate, RBAC permission checks, student cannot access `/api/admin/*`, `/api/instructor/*`, or another student's `lab-<id>.localhost` forward-auth | `backend/tests/test_security_isolation.py`, `backend/tests/test_labs_flags_patch.py` |
| **Persistence After Restart** | Active `LabInstance`, `Submission`, and 4-part competency scores survive engine/app restart | `backend/tests/test_persistence.py` |
| **Lab Scoring & Anti-Cheat** | Per-student HMAC flags, constant-time verification, shared-flag detection + `audit_log`, 4-part competency totals, SQLi patch checker (exploit + functionality suites + SQLite authorizer) | `backend/tests/test_labs_flags_patch.py` |
| **LMS & Quizzes** | Course/module/topic hierarchy, concept library, quiz `closes_at` answer hiding, `max_attempts` enforcement, pseudonymized CSV export | `backend/tests/test_lms_content.py`, `backend/tests/test_security_isolation.py` |
| **Frontend Build & Types** | All 9 Next.js App Router pages compile, lint, and typecheck cleanly | `cd frontend && npm run build` |
| **Fresh Setup & Containers** | Docker Compose stack (`postgres`, `traefik`, `docker-socket-proxy`, `backend`, `frontend`) + `sqli-box`, `xss-box`, `attackbox-terminal`, `juice-shop` | `docker compose up --build` (requires running Docker daemon) |

