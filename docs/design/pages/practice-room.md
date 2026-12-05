# `/rooms/[roomId]` — Practice room

## Purpose
Follow tasks, work in the Kali workspace (or crypto workbench), submit answers, flags and patches, and watch the
four-part score change.

## Data (existing endpoints, keep all)
Room detail with tasks and `active_lab` (`status`, `expires_at`, `target_ip`, `attackbox_url`, `attackbox_type`),
lab start / extend (`/api/labs/{id}/extend`) / stop, task answer / flag submit, hint unlock (`cost_pct`), patch
submit (`/api/tasks/{id}/patch` with `starter_code`, returns a verify log), `/api/concepts`. Keep the KasmVNC
iframe, `/_cv_auth` cookie flow, maximize / pop-out and COEP/COOP handling exactly as in recent commits.

## Layout (lab shell, full viewport)
```
┌ ← Back   Room title          ● Running  42:10  [Extend] [End session] ┐
├──────────────────────────────┬────────────────────────────────────────┤
│ Tasks panel (420px)          │ Workspace                              │
│  difficulty, exam-mode badge │  Kali workspace iframe                 │
│  strip md + total + delta    │  toolbar: maximize, pop out            │
│  numbered tasks (accordion): │  Target: IP in mono (info line, not a  │
│   current task expanded      │  tab: there is no browser URL for it)  │
│   answer / flag (mono) input │                                        │
│   patch editor + verify log  │                                        │
│   hint: "costs 10% of        │                                        │
│     Remediation" + confirm   │                                        │
│  explainers → Drawer         │                                        │
└──────────────────────────────┴────────────────────────────────────────┘
```
- The current task is the expanded accordion item; there is no separate "objective" block.
- Countdown derives from `expires_at`. Under 5 minutes it turns `warning` and "Extend" becomes primary.
- `browser_crypto` rooms show `CryptoWorkbench` in place of the iframe, restyled with tokens.

## States
- Not started: workspace shows what starting does, a choice of desktop or terminal (`attackbox_type`), and
  primary "Start lab".
- Starting: the start POST is a single blocking call, so show one "Starting your lab… this takes about a
  minute" line with a spinner; no fake step list.
- Expired: `expires_at < now` → warning `Alert` "Your session ended" with "Start a new session".
- Exam mode: info `Alert` that hints and explainers are off.
- Errors: danger `Alert` in the panel that triggered them (replaces today's `alert()` calls).
- Score change: strip animates and shows the `delta` text.

## Responsive
<1024: tasks full width; workspace replaced by a card with "Open workspace in new tab" (`attackbox_url`).

## Acceptance
No regression in iframe auth, maximize/pop-out, extend, patch verify. `.lab-theme` hex replaced by tokens.
