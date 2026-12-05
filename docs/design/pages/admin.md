# `/admin` — Superadmin console

## Purpose
Approve instructors, manage roles and courses, watch labs and the audit log. Infrastructure stays here, away
from grading.

## Data and actions
`/api/admin/users` (approve `/instructors/{id}/approve`, suspend, activate, roles `/users/{id}/roles`),
`/api/admin/labs` (read-only list; no terminate control in this pass), `/api/admin/audit-log`,
`POST /api/admin/courses`, `/api/courses`.

## Layout
Page tabs: **Users** | **Labs** | **Courses** | **Audit log**.
- Users: "Waiting for approval" section first (warning badge with count), then a table with search on email and
  name. The role is a single select per row (the API takes one `role_name`), disabled for superadmins.
- Labs: table with search on student ID, room ID, IP address and status (the API returns IDs, not emails; adding
  email is a backend change).
- Courses: table plus "Create course" in a `Drawer`.
- Audit log: table with search on actor and action; time in local format, ISO on hover.

## States
Loading: skeleton table per tab. Error: danger `Alert` in the tab. Empty: "Nothing recorded yet." Not a
superadmin: redirect to `/dashboard`. Suspend and promoting someone to superadmin each need a confirm `Dialog` naming the user.
