# React Bits — what CyberVerse Lite uses, and why

Source: reactbits.dev component index and the public shadcn registry (`https://reactbits.dev/r/<Name>-TS-TW.json`),
checked 2026-12-05. React Bits ships ~216 components across five groups: Text Animations (33), Animations (38),
Components (48), Micro Interactions (34) and Backgrounds (63). Licence is MIT + Commons Clause: free to use in this
project, but the components cannot be resold or redistributed on their own.

React Bits is a library of visual moments, not a design system. Forms, tables, dialogs and navigation come from our
own `ui/` components (see [`DESIGN.md`](../../DESIGN.md)). We take only the pieces that serve a learning task.

## Selection rule

A component is adopted only if:

1. It answers a real moment in the product (first impression, a number changing, a featured item), and
2. It adds no more than one new dependency across the whole set, and
3. It can be turned off under `prefers-reduced-motion` without losing information.

## Adopted

| Component | Group | Deps | Where | Why |
| --- | --- | --- | --- | --- |
| `Aurora` | Backgrounds | none (raw WebGL) | Landing hero only | One slow, quiet moment on first visit. Recoloured to `primary` / `violet` / `canvas`. |
| `SpotlightCard` | Components | none | Landing lab cards only | Cursor-following light responds to the user. |
| `DecryptedText` | Text Animations | `motion` | Landing "How a lab works" flag reveal (replays when the terminal step is shown again; vendored in full, flip/click/hover modes unused) | The reveal is the one moment where the flag appearing is the point. |
| `GlareHover` | Components | none | Student dashboard and topic cards (`LearningCard`) | A soft sheen on hover makes the cards feel tactile. Reverses the earlier "no hover effects on signed-in screens" rule, decided 2026-12-10 for the student dashboard. |
| `CountUp` | Text Animations | `motion` | Instructor overview and the student dashboard stat tiles | Used where numbers are the point of the block. |

Dependencies: `motion` (React Bits animation library). `GlareHover` has none. shadcn adds `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` (see the shadcn section).
Components are vendored into `frontend/src/components/reactbits/` (copied from the registry, TS + Tailwind
variant), so we own and can trim them.

## Considered and deferred

| Component | Deps | Decision |
| --- | --- | --- |
| `SplitText` | `gsap`, `@gsap/react` | Still not used. GSAP is now in the project (landing scroll story), but the H1 stays plain for LCP. |
| `BlurText` | `motion` | Candidate for landing headline once Aurora is in; we limit the hero to one moving thing for now. |
| `DecryptedText` (crypto lab) | `motion` | Still a good fit for the crypto lab plaintext reveal; not built. |
| `FadeContent` / `AnimatedContent` | `gsap` | Rejected. Fade-up on every section is the generic look we are avoiding. |
| `AnimatedList` | `@hugeicons/*` | Rejected. Pulls a second icon set; we use Lucide. A CSS stagger covers the activity list. |
| `Stepper` | `@hugeicons/*` | Rejected for the same reason. Our `StepStatusList` covers lab startup. |
| `TiltedCard`, `MagicBento` | none | Still not used (the dashboard uses `GlareHover` only). Original reason: 3D tilt and bento glow compete with the competency strip for attention. |
| `GooeyNav` | none | Rejected. Sidebar uses a plain sliding indicator; gooey motion reads as a toy in an academic tool. |
| `Beams`, `Silk`, `SoftAurora`, `DotGrid` | none | Alternatives to Aurora. Keep `DotGrid` in mind for the auth screen if it needs texture. |
| `ShinyText`, `GradientText` | none | Rejected. Accenting a single word with colour is a template tell. |

## Integration notes

- Install form if we later want the CLI: `npx shadcn@latest add @react-bits/<Name>-TS-TW` (needs `components.json`
  with the `@react-bits` registry). shadcn scaffolding is now in the project (see the shadcn section), so `npx shadcn add <registry URL>` is the way to add components; move the file into `reactbits/` afterwards.
- All three adopted components are client components (`"use client"`).
- Aurora checks `prefers-reduced-motion` itself and renders a still frame; no wrapper needed.

## shadcn/ui (added 2026-12-10)
`frontend/components.json` is present (style `base-nova`, Base UI primitives). Installed: `card`, `badge`, `progress`, `tabs`,
`skeleton`, `button`. Its semantic variables (`--color-background`, `--color-card`, `--color-border`, ...) are mapped
onto the CyberVerse tokens in `globals.css`; the app is dark-only, so `.dark:` variants never apply. `--color-primary`
stays the CyberVerse sky blue. Generated files import `cn` from `@/lib/utils` (fix this after every `shadcn add`).
