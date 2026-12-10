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
Floating liquid-glass pill header (fixed, 16px from top, max 1100px): logo · How it works · Labs · Features · Instructors · [Sign in]
  Behaviour: floating pill at the top of the page and whenever the user scrolls up; scrolling down past 120px docks it into a
  full-width bar flush with the top edge (radius and margin animate to 0, glass sheen fades, bottom border appears, 500ms).
  Content does not shift horizontally. Transitions are off under reduced motion. `html` has `overscroll-behavior-y: none`
  so pulling past the top never exposes a flat strip above the hero gradient.
Hero (grid 7/5): H1, lead, [Start learning] [See how it works], HeroGlobe | Sign-in panel (id="sign-in", sticky)
How a lab works: pinned scroll story (lg + motion): steps 1-4 left, example panel right
  1 terminal (DVWA UNION session, DecryptedText flag) 2 MCQ 3 diff 4 patch checker + strip 25/25/25/25
Labs: 4 cover-art cards (static, not links), grid on lg, snap-scroll rail below
Features: 6 plain tiles · Facts line · Instructors strip · Final CTA · Footer
```
- Sign-in stays inline and unchanged. Every CTA scrolls to it and moves focus into it (`goSignIn`); the
  instructor strip and header switch to the staff tab. No Sheet and no URL param, so every `/` redirect still
  shows the form.
- Hero 3D: `HeroGlobe` (three.js, lazy chunk, fixed 340/440px box, paused off-screen, DPR <= 1.5, `aria-hidden`).
  SVG stand-in under reduced motion, no WebGL, lost context, render error, and while the chunk loads.
- Story: GSAP ScrollTrigger pin (`+=240%`) only when width >= 1024 and motion is allowed; otherwise the same four
  steps stack with static panels. The four step titles and descriptions are always in the DOM; only the active example panel is mounted while pinned, and the pinned layout is used only at >= 1024px wide and >= 760px tall. Panels use example data and say so.
- Only labs and features reveal on scroll (`motion`, once). Facts are static text, nothing that implies live data.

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
Hero globe (continuous, 3D), pinned lab story (scroll-scrubbed), two 400ms reveals. Aurora is a still gradient (`speed={0}`); palette lives in `components/landing/palette.ts`. All of it is off under `prefers-reduced-motion` (see DESIGN.md).

## Responsive
<1024: single column; the hero globe is hidden (no 3D download on phones), the sign-in panel comes right after the CTAs, the story stacks, the labs rail scrolls sideways (focusable region), nav links hide and the header keeps [Sign in].

## Acceptance
Same endpoints and redirects (logout/onboarding/pending land on `/` with the form visible); inputs labelled; tabs keyboard operable; no hex in `page.tsx` (palettes live in components); `next build` passes; reduced motion shows no canvas and no pinning; one primary button per viewport region.
