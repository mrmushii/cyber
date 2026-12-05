# Page specs

One spec per route. Each follows [`DESIGN.md`](../../../DESIGN.md); read that first. Every spec has the same
sections: purpose, data, layout, components, states, motion, responsive, acceptance.

| Route | Spec | Shell | Status |
| --- | --- | --- | --- |
| `/` | [landing-auth.md](landing-auth.md) | none (public) | Built |
| `/dashboard` | [student-dashboard.md](student-dashboard.md) | AppShell (student) | Built |
| `/onboarding` | [onboarding.md](onboarding.md) | Centered auth | Spec |
| `/pending` | [pending.md](pending.md) | Centered auth | Spec |
| `/topics/[topicId]` | [topic.md](topic.md) | AppShell | Built |
| `/quizzes/[quizId]` | [quiz.md](quiz.md) | Focus shell | Built |
| `/rooms/[roomId]` | [practice-room.md](practice-room.md) | Lab shell | Built |
| `/instructor` | [instructor.md](instructor.md) | AppShell (instructor) | Built |
| `/admin` | [admin.md](admin.md) | AppShell (superadmin) | Built |

Pages in the LMS plan that have no backend yet (About, Learning catalogue, Labs catalogue, Progress, Achievements,
Settings, Analytics, Reports) get a spec when their API exists. Building UI for data that does not exist would
mean fake numbers on screen.
