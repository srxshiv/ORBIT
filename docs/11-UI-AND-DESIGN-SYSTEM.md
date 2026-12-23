# 11 — UI and design system

> **Status:** Partial. Phases 1 and 2 are built: every destination has its screen. §10 and §11 record what was chosen. The assistant's blocks arrive in Phase 3. **Last updated:** 2026-12-23

## 1. Character

Calm, intelligent, effortless. A premium personal workspace: the clarity of Linear, Apple's care with interaction detail, the typography of an editorial layout.

In practice:

- **Content before containers.** Sections are separated by space and fine rules, not boxed cards.
- **One thing is most important on every screen**, and it is visually obvious which.
- **Progressive disclosure.** Secondary detail appears on hover, expansion or navigation.
- **Quiet colour.** Neutral surfaces, one accent, semantic colours only for meaning.
- **Motion with a reason.** Short transitions that show where something came from or went.

To avoid: dashboards made of identical rounded cards, gradients as decoration, charts without a question to answer, dense walls of widgets, deep navigation.

## 2. Navigation

Five destinations, plus settings:

| Destination | Contains | Phase |
|---|---|---|
| **Today** | Greeting, day summary, checklist, schedule | 1 (shell), 2 (data) |
| **Calendar** | Week and day views of events and planned blocks | 2 |
| **Tasks** | Inbox, upcoming, by project; filters | 2 |
| **Goals** | Goals, their projects and milestones, progress | 2 |
| **Insights** | Planned versus completed, trends, weekly summary | 2 (basic), 6 |
| Settings | Profile, preferences, sessions; later Memory, Notifications, Integrations | 1 onward |

Memory lives under Settings until Phase 5 gives it enough substance to justify a top-level place.

Two things are available everywhere:

- **Command bar** (`⌘K`): jump to anything, capture a task, or type a request for the assistant.
- **Assistant panel** (`⌘J`): a panel docked to the right of the current screen, so a conversation happens next to the work it refers to. There is no separate chatbot page. A conversation can be expanded to full width when it needs the room.

## 3. Layout

- **Desktop:** slim sidebar on the left; a main column with a comfortable maximum reading width; the assistant panel on the right, collapsible.
- **Tablet:** sidebar collapses to icons; the assistant panel overlays.
- **Phone:** bottom navigation; the assistant opens as a full-height sheet; the command bar becomes a capture button.

## 4. The Today screen

The most important screen. Order of attention, top to bottom:

1. **Greeting and date**, with one sentence summarising the day ("Three meetings, five things planned, one overdue").
2. **Now and next:** the current or next event, if there is one.
3. **Checklist:** the day's items in priority order. Few enough to finish. Each row: checkbox, title, project, estimate; on hover or expansion: defer, reschedule, edit, "why is this here?".
4. **Schedule:** a compact timeline of the day's events and planned blocks beside or below the checklist.
5. **A quiet secondary row:** active goals with last activity, and at most three alerts.

Rules: every number comes from real records; empty states say what to do next; a plan awaiting review replaces the checklist with a review prompt; nothing blinks.

## 5. Design tokens

Tokens are CSS variables, defined once for light and dark themes and consumed through Tailwind. Components use semantic tokens, never raw colour values.

| Group | Tokens (semantic names) |
|---|---|
| Surfaces | `background`, `surface`, `surface-raised`, `overlay` |
| Text | `text`, `text-muted`, `text-faint`, `text-on-accent` |
| Lines | `border-subtle`, `border`, `focus-ring` |
| Accent | `accent`, `accent-hover`, `accent-subtle` |
| Meaning | `success`, `warning`, `danger`, `info`, each with a subtle variant |
| Type | Families, a modular size scale, line heights, weights |
| Space | A 4-pixel-based scale |
| Shape | Small radii (about 6–8 pixels); a hairline border width |
| Elevation | Two shadow levels, used sparingly |
| Motion | Durations (about 120, 180, 240 ms), one standard easing, reduced-motion fallbacks |

**Typography.** A neutral sans-serif for the interface, a serif display face for the greeting and page titles to give the editorial tone, and a monospaced face for dates, counts and identifiers. The specific families are chosen in Phase 1 by looking at real screens in both themes.

**Themes.** Light and dark are both first-class and follow the system setting by default. Dark is a designed palette, not an inversion.

## 6. Components

Built on shadcn/ui primitives, restyled to the tokens, and collected in one place so screens do not invent their own.

| Layer | Components |
|---|---|
| Primitives | Button, input, checkbox, select, dialog, sheet, popover, tooltip, menu, tabs, toast |
| Patterns | Page header, section, list row, empty state, inline editor, date picker, command bar, keyboard hint |
| Domain | Task row, checklist, event block, day timeline, goal progress, milestone list, plan review |
| Assistant | Panel, message, block renderer and one component per block type, tool activity line, approval card, action summary with undo |

The **block renderer** maps a block type from `06-AI-ARCHITECTURE.md` §6 to a component. Structured blocks reuse the same domain components as the rest of the application: a task list in a conversation is the same task rows as on the Tasks screen, with the same interactions.

## 7. Interaction

- Optimistic updates for checklist actions, with rollback and a visible error on failure.
- Keyboard first: every primary action has a shortcut, shown in the command bar and tooltips.
- Undo instead of confirmation for reversible actions; confirmation only for destructive ones.
- While the assistant works, show what it is doing in plain words ("Looking at tomorrow's schedule"), not a spinner.
- Suggestions from ORBIT are visually distinct from the user's own data until accepted.

## 8. Charts

A chart is added only when it answers a stated question, and its caption says what is measured.

| Question | Chart | Phase |
|---|---|---|
| Did I do what I planned? | Planned versus completed per day | 2 |
| Is this project moving? | Milestones completed over time | 2 |
| Am I postponing things? | Deferrals per week | 6 |

No chart claims to measure life progress or time spent.

## 9. Accessibility and responsiveness

Semantic HTML, labelled controls, visible focus, full keyboard operation, contrast at WCAG AA, reduced motion respected, layouts verified at phone, tablet and desktop widths as part of each phase's exit criteria.

## 10. As built (Phase 1)

| Topic | Choice | Where |
|---|---|---|
| Token names | shadcn/ui's conventions (`background`, `foreground`, `muted`, `muted-foreground`, `border`, `primary`, `accent`, `destructive`, `ring`, `sidebar-*`) plus ORBIT's `brand`, `brand-subtle`, `success`, `warning`, `faint`. This replaces the provisional names in §5; the groups are the same. | `apps/web/src/app/globals.css` |
| Palette | Light: warm paper and ink. Dark: a separate designed palette. One indigo accent (`brand`), used for the active navigation icon, focus rings and small highlights. | `globals.css` |
| Type | Geist for the interface, Newsreader (serif) for greetings and page titles, Geist Mono for dates and keyboard hints. | `apps/web/src/app/layout.tsx` |
| Radius | 0.5rem base | `globals.css` |
| Components | shadcn/ui `base-nova` (Base UI). Installed: button, input, label, dialog, sheet, dropdown-menu, tooltip, separator, select, switch, command, sonner, skeleton. | `src/components/ui/` |
| Patterns | Page header, section, empty state, keyboard hint, native select | `src/components/patterns/` |
| Shell | Sidebar from tablet width; top bar and bottom navigation on phones; assistant docked from 80rem, a sheet below that; ⌘K and ⌘J | `src/components/shell/` |
| Theme | Follows the system by default; the choice is saved in the user's settings and applied on sign-in | `app-shell.tsx`, `appearance-settings.tsx` |

Checked in a browser at 1440, 820 and 390 pixels wide, in both themes.

## 11. As built (Phase 2)

| Topic | Choice |
|---|---|
| Task row | One component everywhere (`components/workspace/task-row.tsx`): checkbox, title, one line of facts, a menu. Screens may replace the facts (for example with the reason a task is proposed) or add menu items. |
| Today | Greeting and a counted sentence; what is on now or next; the list; what is waiting but not on it; schedule; up to four goals, the most neglected first. |
| Reviewing a plan | The proposal replaces the list. Each item says why it is there, the time calculation is one sentence, and what was left out is listed with the reason and an Include button. |
| Reordering | Up and down buttons, which work with a keyboard and on phones. Dragging can be added later. |
| Calendar | A week or a day as a list of days, not an hour grid. It suits a personal schedule and works unchanged on a phone. |
| Deleting | Happens at once, with Undo in a message that stays for eight seconds. No confirmation dialogs, because every delete is reversible. |
| Progress | The words come first ("1 of 2 milestones · 3 of 5 tasks done"). The bar follows milestones when there are any. |
| Chart | One: planned versus completed per day, with a tooltip and a table. Days without a plan are empty, not zero. |
| Phone navigation | All six destinations. |

Checked in a browser at 1360 and 390 pixels wide, in both themes.

Not built: a block renderer for the assistant (Phase 3), planned times on the calendar (Phase 4), drag and drop.
