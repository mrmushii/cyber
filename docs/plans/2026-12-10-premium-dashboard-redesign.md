# Plan: Premium student dashboard (cover-art cards, new layout, typography)

> **Implemented as:** generated CSS gradient covers (`CardCover`, colour by `topicId % 5`, glyph per module) + `GlareHover` + shadcn `card`/`tabs`/`progress`, stat tiles with `CountUp`, tabs, Geist type. **Not built (follow-ups):** TiltedCard, Aurora/BorderGlow, tooltip/avatar, image covers and the backend `cover_image_url`, Inter Tight, the streak stat. Decisions: abstract gradient art, reverse the tilt rule, tabs.

Goal: the student dashboard should feel like a polished commercial learning platform (HTB Academy, Coursera, Frontend Masters), not a course project. Cards get cover art (a gradient plus an image), a clear type scale and consistent spacing. We use existing components (shadcn/ui and React Bits) and don't hand-build cards.

## 1. Direction

**References:** HTB Academy module cards (dark, art-led, difficulty and progress overlaid), the Coursera "continue learning" hero, Frontend Masters course grids, and the shadcn LMS templates (SkillSphere, the thefrontkit LMS kit). We copy their structure, not their assets.

**Anatomy of a class or room card:**
```
┌───────────────────────────────┐
│  COVER (16:9)                 │  gradient mesh per module + topic illustration,
│  [Module 02]        [Beginner]│  chips over the art; dark scrim at the bottom
│  ▓▓▓ big glyph / art ▓▓▓      │
├───────────────────────────────┤
│ Eyebrow · Attack box          │  12px, uppercase tracking
│ SQL Injection on DVWA         │  18px semibold, 2 lines max
│ Detect, union & fix…          │  14px muted, 2 lines
│ ▬▬▬▬▬▬▬▬▬░░░  40%   ⏱ 45 min  │  progress + meta row
│ [ Resume → ]                  │
└───────────────────────────────┘
```
Hover: GlareHover/Spotlight sheen, the cover zooms 1.04×, and the border glows in the module colour. All of it is disabled under reduced motion.

## 2. Components (from libraries, not built by hand)

| Need | Source | Component |
|---|---|---|
| Card shell, badge, progress, tabs, tooltip, skeleton | **shadcn/ui** (MIT) | `card`, `badge`, `progress`, `tabs`, `tooltip`, `skeleton`, `avatar` |
| Card hover | **React Bits** | `SpotlightCard` (already vendored) or `GlareHover` |
| Featured "Continue" hero | React Bits | `TiltedCard` (cover image) and `Aurora`/`Silk` background (already vendored) |
| Stats row numbers | React Bits | `CountUp` (already vendored) |
| Module colour accent | React Bits | `BorderGlow`/`StarBorder` on the featured card only |

Setup: `npx shadcn@latest init` (Tailwind v4, mapped to our existing `--color-*` tokens), then `npx shadcn add card badge progress tabs tooltip skeleton avatar`. Add React Bits pieces with `npx shadcn add @react-bits/<Name>-TS-TW`.

**Conflict to resolve:** [docs/design/react-bits.md](../design/react-bits.md) currently rejects `TiltedCard`/`MagicBento` and keeps SpotlightCard off signed-in screens. This plan reverses those rules for the student dashboard, and that doc gets updated.

## 3. Cover art
- Each module gets a colour pair (Foundations: cyan→indigo, Web: violet→fuchsia, Auth: amber→rose, Crypto: emerald→teal).
- Each class/room gets an illustration: free, licence-clear SVG or WebP files (unDraw or Storyset, both free with attribution, or generated abstract art) stored in `frontend/public/covers/<slug>.webp`. Layered: gradient mesh → illustration → grain → bottom scrim.
- Backend: an optional `cover_image_url` on Topic and Room, so instructors can replace the art later. If it's empty, the module gradient is used.

## 4. Layout
```
Sidebar (unchanged)
┌ Hero band (full width) ───────────────────────────────────────────┐
│ "Welcome back, Mushfiq"  + 4 stat tiles (CountUp):                 │
│ Rooms verified · Avg skill · Quizzes open · Streak/last active     │
├────────────────────────────────────────────────┬──────────────────┤
│ Continue learning — large featured card         │ Your four skills │
│ (cover left 40%, info right, primary CTA)       │ Upcoming quiz    │
├────────────────────────────────────────────────┴──────────────────┤
│ Tabs: Classes | Training rooms | Quizzes      (shadcn Tabs)        │
│ Card grid: 1 / 2 / 3 / 4 cols at 640 / 1024 / 1440                 │
├───────────────────────────────────────────────────────────────────┤
│ Learning check-in (collapsed card at bottom)                       │
└───────────────────────────────────────────────────────────────────┘
```
Content max-width 1280, page gutter 32/24/16, section gap 48, grid gap 24, card padding 20, inner stack 8/12.

## 5. Typography
- Display: **Geist** or **Inter Tight** for headings, Inter for body, JetBrains Mono for numbers and flags. Load through `next/font`.
- Scale: 36/28/20/18/15/13/12 with line heights 1.15/1.2/1.3/1.35/1.55/1.45/1.4, and tracking −0.02em on headings. Eyebrows are uppercase with +0.08em tracking.

## 6. Steps
1. Set up shadcn with token mapping, and add next/font typography in `layout.tsx` and `globals.css`.
2. Pull in the React Bits pieces and update react-bits.md.
3. Rebuild `LearningCard` as a composition of shadcn `Card` + React Bits hover + `CardCover` (gradient + image), keeping the stretched-link accessibility.
4. Add the cover assets and the module palette map. Backend: optional `cover_image_url` columns and seed values, with tests.
5. Dashboard layout (hero stats, featured continue card, tabs, grids), then apply the same cards to the topic page.
6. Verify: build, screenshots at 375/768/1280/1440, contrast check (text over covers ≥ 4.5:1 via scrim), reduced motion.

## Open questions
1. Illustration style: flat illustrations (unDraw/Storyset), abstract 3D/gradient art, or photos?
2. OK to reverse the earlier "no tilt/bento on signed-in screens" rule?
3. Tabs (one grid at a time) or stacked sections?
