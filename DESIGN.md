# CyberVerse Lite — Design System (`DESIGN.md`)

Generated and adapted for **CyberVerse Lite** (CSE-4744 Computer Security Lab · IIUC) from `design-system/cyberverse-lite/MASTER.md` and Project Plan v2 (Sections 7 & 11).

## 1. Two Visual Moods

1. **Calm Learning Mood** (Dashboards, Course/Module/Topic pages, Materials, Concept Library, Quizzes, Instructor & Superadmin consoles)
   - High-readability slate/paper surfaces, generous whitespace, crisp borders, and emerald/indigo accents.
   - Light mode default for long-form reading and academic focus, with clean contrast (≥ 4.5:1).
2. **Focused Lab Mood** (TryHackMe-style Split-Screen Practice Room, AttackBox terminal, Patch Editor)
   - Deep obsidian/terminal dark mode (`#090D12` / `#0F1620`), monospace typography (`JetBrains Mono`), emerald `#10B981` / matrix `#00FF41` status indicators, and amber/red alerts.
   - Zero visual clutter so students focus on the task instructions (left) and Kali AttackBox / patch editor (right).

## 2. Color Tokens

### Calm Learning Tokens
- `--bg-canvas`: `#F8FAFC` (Slate 50)
- `--bg-surface`: `#FFFFFF`
- `--bg-muted`: `#F1F5F9` (Slate 100)
- `--text-primary`: `#0F172A` (Slate 900)
- `--text-secondary`: `#475569` (Slate 600)
- `--border-subtle`: `#E2E8F0` (Slate 200)
- `--brand-primary`: `#0F766E` (Teal 700 — calm academic security)
- `--brand-primary-hover`: `#115E59`
- `--accent-info`: `#2563EB` (Blue 600)
- `--accent-warn`: `#D97706` (Amber 600)
- `--accent-danger`: `#DC2626` (Red 600)
- `--accent-success`: `#059669` (Emerald 600)

### Focused Lab Tokens (`.lab-theme`)
- `--lab-bg`: `#090D12`
- `--lab-surface`: `#111827`
- `--lab-surface-elevated`: `#1E293B`
- `--lab-border`: `#1F2937`
- `--lab-text`: `#F1F5F9`
- `--lab-text-muted`: `#94A3B8`
- `--lab-terminal-green`: `#10B981`
- `--lab-alert-red`: `#EF4444`
- `--lab-warn-amber`: `#F59E0B`

## 3. Typography

- **Sans (UI & Reading):** `Plus Jakarta Sans` / `Inter`, system-ui, sans-serif
- **Mono (Code, Flags, Terminal, IPs):** `JetBrains Mono`, ui-monospace, SFMono-Regular, monospace
- **Scale:** Page title `text-2xl font-semibold tracking-tight`, Section `text-lg font-semibold`, Body `text-sm leading-relaxed`, Mono badges `text-xs font-mono`.

## 4. Core Shared Component Set (10 Components)

1. `AppShell` — Role-aware top nav + sidebar + user/status badge
2. `PrimaryButton` / `ActionButton` — One main action per screen ("Continue", "Start Machine")
3. `Card` — Clean bordered container with optional header and footer
4. `ProgressBar` & `CompetencyMeter` — Topic progress & 4-part score (Recognition, Explanation, Remediation, Verification, 25 pts each)
5. `StatusBadge` — Role, lab state (`starting`, `running`, `expired`), difficulty, exam mode
6. `DataTable` — Accessible sortable/filterable table for instructor grid, users, audit log
7. `EmptyState` — Helpful next-step guidance when no content/attempts exist
8. `AlertBanner` — Non-leaking error messages, hint cost warnings, exam mode banner
9. `Modal` / `Drawer` — Concept explainer drawer ("Confused? Watch this") inside tasks without leaving the room
10. `StepStatusList` — Step-by-step lab startup status (`Creating isolated network` → `Starting target` → `Launching AttackBox` → `Ready`)

## 5. UX & Accessibility Rules

- One primary CTA per screen.
- New student reaches their first room within 60 seconds of signing in.
- Concept help sits inside the task (drawer/accordion), never a separate disconnected page.
- Visible keyboard focus (`focus-visible:ring-2`), real `<label>` elements, `cursor-pointer` on interactive controls, `prefers-reduced-motion` respected.
- Responsive across `375px`, `768px`, `1024px`, `1440px` (everything except the split-screen lab works on mobile; lab shows clear desktop recommendation + stacked fallback on narrow screens).

