# `/pending` — Account awaiting approval

## Purpose
Tell an instructor whose account isn't approved what is happening and what they can do.

## Data
`GET /api/auth/me` on load and on "Check again". `active` → route as on sign-in. `suspended` → show
"This account is suspended. Contact the course superadmin." with only "Sign out". Request fails with 401 → `/`.

## Layout
Centered panel, max-w 480: heading "Your account is waiting for approval", one paragraph ("A superadmin approves
instructor accounts. You'll get access as soon as they do."), signed-in email in mono, buttons "Check again"
(primary) and "Sign out" (secondary, `POST /api/auth/logout`).

## States
Loading: skeleton lines. Check in progress: button disabled. Network error: danger `Alert` with retry.
