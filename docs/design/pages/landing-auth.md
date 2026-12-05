# `/` — Landing and sign-in

## Purpose
The first screen anyone sees. Explain in one look what CyberVerse Lite is (learn a concept, attack a safe
target, fix the code, prove the fix), then let the right person sign in. It is both landing and login.

## Data
No reads before sign-in. Writes (unchanged): `POST /api/auth/student/google`, `/api/auth/instructor/google`,
`/api/auth/login`, `/api/auth/instructor/signup`, `/api/auth/instructor/password-reset-request|confirm`.
`routeAfterLogin` logic is unchanged.

## Layout
```
┌ Logo  CyberVerse Lite                          CSE-4744, IIUC ┐
├───────────────────────────────────┬───────────────────────────┤
│ Aurora behind this row only       │ Sign-in panel (sticky)    │
│ H1  Learn it. Break it safely.    │  tabs: Student | Staff    │
│     Fix it. Prove it.             │  form                     │
│ Lead (one sentence)               │                           │
│ How each lab is graded:           │                           │
│  1 Recognise  2 Explain           │                           │
│  3 Fix        4 Verify            │                           │
│  example strip, labelled          │                           │
├───────────────────────────────────┴───────────────────────────┤
│ Three lab cards (SpotlightCard): SQL injection, XSS, Crypto   │
├───────────────────────────────────────────────────────────────┤
│ Footer: runs locally, one isolated workspace per student      │
└───────────────────────────────────────────────────────────────┘
```
- Grading steps are numbered because each lab really goes through them in order. Step n maps one-to-one to
  skill n (Recognition, Explanation, Remediation, Verification) and uses that skill's hue for its number.
- The example strip (25 / 18 / 12 / 6) is captioned "Example score" so nobody reads it as real data.

## Copy
- H1: "Learn it. Break it safely. Fix it. Prove it." Plain ink, no single-word accent.
- Lead: "The hands-on lab for CSE-4744. Read the concept, attack a vulnerable app in your own isolated
  workspace, patch the code, then show the patch holds."
- Lab cards: title, one line on what you do, mode ("Kali workspace and target app" / "Runs in your browser").

## Components
`Aurora`, `SpotlightCard`, `CompetencyStrip`, `Button`, `inputClass`, `Alert`, tablist.

## States
Auth error/info: `Alert` above the form. Loading: button disabled, "Signing in…". Google button only when
`NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set.

## Motion
Aurora only (slow; still frame under reduced motion). Aurora is the page's one gradient surface.

## Responsive
<1024: single column; the sign-in panel comes right after the lead.

## Acceptance
Same endpoints and redirects; inputs labelled; tabs keyboard operable (arrow keys); no hex in the page.
