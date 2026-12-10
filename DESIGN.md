# CyberVerse Lite — Design System

Source of truth for every screen in `frontend/`. Each page also has its own spec in
[`docs/design/pages/`](docs/design/pages/); a page spec may narrow these rules but never contradict them.
Component sourcing is analysed in [`docs/design/react-bits.md`](docs/design/react-bits.md).

This replaces the earlier light/teal "two moods" system. The new direction comes from the LMS UI/UX plan:
a dark SaaS workspace that feels like a security lab, not a hacker movie.

## 1. Point of view

CyberVerse Lite grades every lab on four skills: **Recognition, Explanation, Remediation, Verification**
(25 points each). That four-part score is what makes the product different from a generic LMS, so it is
the one visual signature we spend boldness on:

- **The competency strip** — four adjacent cells, one per skill, each filled to its score, always in the same
  order and the same four hues. It appears on the dashboard, room cards, the lab sidebar, quiz results and the
  instructor grid. A student learns to read it once and reads it everywhere.

Everything else stays quiet: solid surfaces, one accent colour per screen, no decorative gradients behind data.

### Things we do not do

- Neon glow, matrix rain, glitch titles, fake terminal chrome, glass cards.
- All-caps tracked eyebrow labels above headings. Headings stand on their own.
- Middle-dot meta strings (`A · B · C`). Use separate, labelled pieces of metadata.
- `→` appended to button text. Buttons say what they do.
- Numbered markers (`01 / 02`) unless the content is a real sequence (lab steps, the learning loop).
- Animated backgrounds behind dashboards, tables, lessons or the lab workspace.

## 2. Colour tokens

Defined once in `frontend/src/app/globals.css` under `@theme`, so Tailwind classes are `bg-canvas`,
`text-ink-2`, `border-line`, etc. Never hard-code hex in components.

| Token | Hex | Use |
| --- | --- | --- |
| `canvas` | `#080D19` | Page background |
| `surface` | `#101827` | Sidebar, cards |
| `raised` | `#172338` | Hover, selected rows, inputs |
| `line` | `#22304A` | Borders, dividers |
| `line-strong` | `#34466A` | Focusable borders, input borders |
| `ink` | `#E8EEF8` | Primary text (16.7 / 15.2 / 13.5 :1 on canvas / surface / raised) |
| `ink-2` | `#A3B1C8` | Secondary text (9.0 / 8.2 / 7.3 :1) |
| `ink-3` | `#8094B2` | Tertiary text, placeholders (6.3 / 5.8 / 5.1 :1) |
| `primary` | `#38BDF8` | Actions, links, focus ring |
| `primary-ink` | `#04131F` | Text on primary fills |
| `violet` | `#8B5CF6` | Learning content accent |
| `success` | `#34D399` | Completed, verified |
| `warning` | `#FBBF24` | Pending, attention |
| `danger` | `#F87171` | Failed, destructive |

Competency hues (fixed order). They are deliberately muted and distinct from every action and status colour, so a
full cell never reads as "clickable", "warning" or "done". **Skill hues never appear outside the strip and its
legend; status colours never appear inside it.**

| Skill | Token | Hex |
| --- | --- | --- |
| Recognition | `skill-recognize` | `#7C9CFF` (periwinkle) |
| Explanation | `skill-explain` | `#D58CF0` (orchid) |
| Remediation | `skill-remediate` | `#E8956B` (copper) |
| Verification | `skill-verify` | `#9BC88B` (sage) |

Status always pairs colour with an icon or word; colour is never the only signal.

### Gradients

Accent only, and at most one gradient surface per screen.

- `grad-primary`: `#38BDF8 → #8B5CF6`. Landing page only, as Aurora's colour stops. Aurora is the landing page's
  one gradient surface; landing buttons stay solid.

Signed-in screens use no gradients. A perfect 100/100 is marked with a check icon and the word "Verified", not a
recoloured strip.

## 3. Typography

- **Geist** (next/font/google) for all interface and reading text.
- **JetBrains Mono** only for things that are literally code or machine values: code, payloads, flags, IPs,
  hashes, keys, and scores (`n / 25` per skill, `n / 100` totals). Never for decoration or small labels.

Scale (1.25 ratio, 16px base). Sentence case everywhere.

| Role | Size / line | Weight | Tailwind |
| --- | --- | --- | --- |
| Display (landing only) | 56 / 60, tracking -0.03em | 600 | `text-display` |
| Page title | 28 / 34, tracking -0.02em | 600 | `text-title` (theme token) |
| Section title | 20 / 28 | 600 | `text-xl` |
| Card title | 16 / 24 | 600 | `text-base` |
| Body | 15 / 24 | 400 | `text-[15px]` |
| Small | 13 / 20 | 400–500 | `text-[13px]` |
| Micro (badges, legends) | 12 / 16 | 500 | `text-xs` |

Reading text (lessons, room tasks) is capped at `max-w-[68ch]`.

## 4. Shape, space, depth

- Spacing: 4px base. Card padding 20px, page gutter 24px (16px mobile), section gap 32px.
- Radius encodes hierarchy, not one radius for everything:
  - controls (buttons, inputs, badges): 8px (`rounded-lg`)
  - cards: 14px (`rounded-card`)
  - featured panels and dialogs: 20px (`rounded-panel`)
- Depth comes from surface steps (`canvas → surface → raised`) and 1px `line` borders, not shadows.
  The only shadow is on overlays (dialogs, drawers, menus).

## 5. Layout

### App shell (signed-in)

```
┌────────────┬───────────────────────────────────────────────┐
│ Logo       │ Topbar: page title / breadcrumbs     user menu │
│            ├───────────────────────────────────────────────┤
│ Nav group  │                                               │
│  Overview  │   Page content, max-w 1200, left aligned      │
│  Learning  │                                               │
│  Labs      │                                               │
│  ...       │                                               │
│            │                                               │
│ Role badge │                                               │
└────────────┴───────────────────────────────────────────────┘
 240px fixed     fluid
```

- Breakpoints are Tailwind's `md` (768) and `lg` (1024) only. ≥1024px: fixed 240px sidebar. <1024px: top bar with
  a menu button that opens the sidebar as a drawer.
- Navigation is role-based (student / instructor / superadmin) but hiding items is not authorization;
  the backend enforces access.
- Content is left aligned. Centered layouts are only for auth, empty states and the focus shell.

### Focus shell (quiz attempt)

Slim top bar (title, timer, exit), no sidebar, single centered column max-w 720. Centering is allowed here
because the page has exactly one task.

### Lab shell (practice room)

Full-viewport, no sidebar. Instructions left (fixed 420px, resizable later), workspace right. Below 1024px the
workspace becomes a "Open workspace in new tab" card instead of a cramped embed.

## 6. Components

Built in `frontend/src/components/cv/` (new system) and `frontend/src/components/reactbits/` (vendored).
All nine routes now use these components; the legacy `components/ui.tsx` has been deleted.

| File | Components | Status |
| --- | --- | --- |
| `cv/primitives.tsx` | `Button`, `ButtonLink`, `Badge`, `Card`, `Alert`, `EmptyState`, `Skeleton`, `PageHeader`, `inputClass` | Built |
| `cv/CompetencyStrip.tsx` | `CompetencyStrip` (contract below) | Built |
| `cv/AppShell.tsx` | `AppShell` with role-aware sidebar, mobile drawer | Built |
| `cv/data.tsx` | `Tabs`, `TabPanel`, `Table`, `SearchInput`, `Field` | Built |
| `cv/Drawer.tsx`, `cv/Dialog.tsx`, `cv/CenteredShell.tsx` | Side drawer, confirm dialog, single-purpose centered screen | Built |
| `reactbits/` | `Aurora`, `SpotlightCard` (landing only), `CountUp` (instructor overview only) | Vendored |

Feedback after an action is an inline `Alert` next to the thing that changed. There are no toasts.

### CompetencyStrip contract

- Four equal-width cells in the fixed order; each is out of 25, so equal width is honest.
- Unfilled part of a cell is the `line` track; no cell is ever hidden.
- Sizes: `lg` (16px, dashboard hero), `md` (10px, cards, lab panel), `sm` (6px, instructor grid).
- The total is always printed beside the strip in mono as `73 / 100`. At 100 a check icon and "Verified" appear.
- `legend` shows each skill name and `n / 25`; show it once per screen, on the largest strip.
- `delta` (practice room): when a score changes, print `+5 Remediation` beside the strip for 4s in an
  `aria-live="polite"` region.
- Exposes all values as text via `aria-label`.

Button variants: `primary` (cyan fill, dark ink), `secondary` (raised fill, line border), `ghost`, `danger`.
One primary button per view region.

## 7. Motion

| Interaction | Duration | Implementation |
| --- | --- | --- |
| Hover, press | 150ms | CSS transition on colour/background |
| Drawer, dialog | 200ms | CSS transform + opacity |
| Instructor overview numbers | 900ms | React Bits `CountUp` (only place it is used) |
| Competency strip fill | 600ms ease-out | CSS width transition |
| Landing hero | continuous | three.js network globe (`HeroGlobe`), landing page only; Aurora is a still gradient behind it |
| Landing "How a lab works" | scroll-scrubbed | GSAP ScrollTrigger pin, desktop only, landing page only |
| Landing reveals | 400ms once | `motion` `whileInView`, labs and features sections only |

- One orchestrated moment per page at most. No fade-up on every section. **Landing page exception (2026-12-10):** the 3D hero, the pinned lab story and two reveals are allowed because `/` is the product's front door. The landing header is a floating liquid-glass pill (translucent fill, `backdrop-blur-xl`, inner highlight), allowed on `/` only at the owner's request. Still banned there: gradient-border buttons, neon, fake window chrome. Signed-in screens use the solid sidebar. Signed-in screens keep the single-moment rule.
- `prefers-reduced-motion: reduce`: Aurora freezes on a still frame (it checks the media query itself). CountUp is
  JS-driven, so its wrapper must read the media query and render the final value directly.
- Nothing animates before the student can act: lessons, quizzes and the lab workspace render immediately.

## 8. Writing

- Name things the way students see them: "Practice room", "Workspace", "Target app", not "container" or "pod".
- Buttons are verbs that name the result: "Start lab", "Submit answers", "Save reflection".
- Errors say what happened and what to do next, without apologising.
- Empty states invite the next action.

## 9. Accessibility floor

- Text contrast ≥ 4.5:1. All `ink*` tokens, status colours and skill hues pass on `canvas`, `surface` and `raised`
  (checked 2026-12-05; rerun the check when a token changes).
- Visible focus: 2px `primary` ring with 2px `canvas` offset on every interactive element.
- Touch targets ≥ 40px on mobile.
- Every form control has a visible label.
- Competency strip exposes its values as text (`aria-label` plus a visible legend on first use per screen).

- Landing reduced motion: no canvas (static SVG globe), no pinning (steps stack), no typed or decrypted text, no reveals.
