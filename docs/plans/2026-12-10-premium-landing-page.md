# Plan: Premium landing page (`/`), v2 (after EGM review)

> **Implemented as:** floating liquid-glass pill header (owner request), inline sign-in kept, hero globe (desktop only), pinned GSAP story (>=1024x760), labs rail, features, facts, instructors, final CTA. Nav: How it works · Labs · Features · Instructors. SplitText not used (H1 plain). `@react-three/drei` not installed. Logo: original `LogoMark` (`components/cv/Logo.tsx`) and `app/icon.svg`.

**Goal:** Make `/` a page that sells the product. It should cover what CyberVerse Lite is, how a lab works (shown, not just told), the labs, and the features, with premium scroll and 3D motion. It stays the place where students sign in.

**References** (structure only, no assets): Hack The Box and TryHackMe (the product shown in the hero), Linear, Stripe and Vercel (a pinned scroll story), the Aura cyber template (a terminal-led hero), and `Drix10/3d-vite-react-ts` (scroll-driven three.js).

**Pitch:** "Learn it. Break it safely. Fix it. Prove it." Every lab grades four skills (Recognise, Explain, Fix, Verify) in an isolated Kali workspace per student, with no setup.

## Decisions taken from the review
| Review finding | Decision |
|---|---|
| Sign-in moved into a Sheet breaks `/` bounces (logout, onboarding, pending) and the Google button | **Sign-in stays inline in the hero** (the right column, as today). CTAs scroll to it and focus it. No Sheet, no `?signin` param, and no changes to the login code paths. |
| Conflicts with DESIGN.md (glass, terminal chrome, one gradient per screen, landing motion = Aurora only) | **Amend DESIGN.md** for `/` only, since you asked for a premium, animated landing page. Allowed: the 3D hero, a pinned scroll story, a plain monospace terminal panel (no fake window buttons), and CardCover gradients in the labs rail. Still banned: a glass nav, gradient-border CTAs and neon. Signed-in screens are unchanged. |
| Dependency versions | Pin `three@^0.17x`, `@react-three/fiber@^9`, `@react-three/drei@^10`, `@types/three`, `gsap@^3.13`, `@gsap/react@^2`. Gate: `npm ls react` shows one React 19, and `next build` passes. |
| Weight; Lenis duplicates scroll | **Drop Lenis.** Keep three.js because you asked for 3D: load it with `next/dynamic` and `ssr:false`, mount it only when it's in view, pause it off-screen, and cap DPR at 1.5. The hero text is server-rendered so LCP isn't blocked. GSAP is used only for the pinned story, and `motion` handles small reveals. |
| Numbers band claims nothing supports | Replace it with static facts and no CountUp: "4 hands-on labs · 4 graded skills · 1 isolated workspace per student · 0 setup". |
| Second drawer system; LearningCard links into the app | No Sheet. The labs rail uses `CardCover` plus static text, with no `href` and no progress. The existing `LABS` and `GradingSteps` in `page.tsx` become the data for sections 3 and 4. |
| Reduced motion and accessibility underspecified | One `useReducedMotion()` (from `motion`) drives everything. Add a WebGL error boundary with `webglcontextlost` falling back to SVG, and reserve a fixed box for the canvas. The canvas and typed text are `aria-hidden`, and the full text is in the DOM. The labs rail is keyboard-scrollable with focus rings. Check contrast at 4.5:1 or better. |
| Scope creep; story and demo duplicated | **Merge** the scroll story and the demo. Cut FAQ and bento. Keep the instructor strip to one short block. Reveals are limited to 2 sections. |
| No acceptance criteria | See Acceptance below. |

## Sections
1. **Header:** logo, anchor links (How it works · Labs · Features), and a "Sign in" button that scrolls to the panel. It's solid, not glass.
2. **Hero:**
   - Left: H1 (SplitText reveals it once), the lead sentence, and the CTAs "Start learning" (focuses sign-in) and "See how it works".
   - Centre or back: the **3D network globe**: nodes on a sphere, with "packet" arcs travelling between them and a slight mouse parallax.
   - Right: the existing **sign-in panel**, unchanged.
   - Under reduced motion or with no WebGL, a static SVG globe replaces it.
3. **How a lab works:** a pinned GSAP ScrollTrigger story on desktop, as stacked cards on mobile and under reduced motion. Four steps in the skill hues; the sticky panel shows the real flow on the DVWA room:
   1. Recognise: a terminal types `1' UNION SELECT NULL,flag FROM cv.secrets-- -` and the flag appears (DecryptedText).
   2. Explain: an MCQ card with the right answer highlighted.
   3. Fix: a code diff from the f-string to a parameterised query, red then green.
   4. Verify: the exploit suite ✗ and the function suite ✓, and the competency strip fills to 100.
4. **Labs:** a horizontal rail of 4 cover-art cards (SQLi on DVWA, XSS, Juice Shop, Crypto workbench), with mode and difficulty chips. It's static and not clickable, and it reveals on scroll.
5. **Features:** 6 plain tiles. Isolated Kali per student, per-student flags, a patch checker, a browser crypto lab, quizzes and explainer videos, and progress across four skills. These are text plus icons, with no motion.
6. **Facts strip:** the static line above.
7. **For instructors:** a two-line pitch (rooms, quizzes, analytics) and the "Staff" tab hint (staff sign in through the same panel).
8. **Final CTA** ("Start your first lab", which scrolls to sign-in), then the **footer**.

## Steps
1. Write the spec first: amend DESIGN.md (landing exceptions), rewrite `landing-auth.md` (layout, motion, acceptance) and update `react-bits.md` (GSAP adopted, so SplitText and DecryptedText are allowed).
2. Install the pinned dependencies and add React Bits SplitText and DecryptedText into `components/reactbits/`.
3. Split `page.tsx` into `components/landing/*`, keeping the sign-in component byte-identical in behaviour.
4. Build the sections, then the 3D hero (with the boundary and fallback), then the GSAP story with `useGSAP` cleanup (kill ScrollTriggers on unmount).
5. Reduced-motion pass, then responsive pass.
6. Verify, then run an EGM review of loops and cleanup.

## Acceptance
- `next build` passes. Lighthouse on `next start`: desktop ≥ 90, mobile ≥ 75.
- First-load JS for `/` is no more than about 180 KB gzip; three.js and GSAP load in separate chunks.
- These login paths are checked by hand:
  - student dev login and Google;
  - staff login to /admin, /instructor and /pending;
  - staff signup message;
  - reset request then confirm;
  - logout, then back at `/` with the panel visible.
- Reduced motion: no canvas, no pinning, and the final state of the typed text shown.
- Screenshots at 375, 768, 1280 and 1536 are reviewed. There's no hex colour in page files (the palettes live in components).

## Open questions
1. 3D motif: a network globe (recommended), a layered server stack, or abstract particles?
2. Should the "How a lab works" demo use the DVWA SQLi room (recommended) or the XSS room?
