# Step 14 — Private Hosting Polish

## Dashboard greeting

BandUp now chooses from 28 structured greeting variations split across first-visit, returning, morning, afternoon, evening and universal groups. The browser's local hour determines the time group. The selected template remains stable for the current page session and avoids the immediately previous choice on a later visit.

Usable signed-in display names are inserted only into templates where they read naturally. Empty and placeholder names are ignored. A first visit uses only first-visit, time-specific and universal groups; returning language is reserved for persisted visits or accounts with real saved activity.

## Navigation

Speaking and Reading show subsection chevrons. Reading → Articles now exposes B1–B2, B2–C1 and C1–C2 in a nested desktop menu. Each level opens directly through the existing Reading renderer and History API. Touch layouts use a separate, large-target expansion sheet rather than hover or double taps.

## Settings implemented

- Account: name, email, sign-in state, friendly sync state and last successful cloud read when available.
- Study: exam date, target bands and daily study time, all wired to the existing adaptive-plan rebuild flow.
- Reading: default mode, default workspace theme, timer visibility and unfinished-exit confirmation.
- Appearance: Light, Dark and System app theme.
- Data & Backup: export, import, account-scoped recovery-draft cleanup, Reading-only reset, plan-completion reset and full reset.

Font size, layout density, preferred study days and last-level memory were intentionally omitted because they were not necessary for this polish step or could not be added without broader layout/planner changes.

## Other polish

- Removed the visible streak card while retaining historical activity data and calculation code for possible future repair.
- Removed redundant Reading copy and temporary developer-style wording.
- Added responsive layouts for long greetings, nested navigation and Settings at desktop, intermediate, tablet and mobile breakpoints.

## Verification

`npm test` runs the complete Step 6.2–14 regression chain. Step 14 adds behavioural greeting checks for morning, afternoon, evening, first-time, returning, named and unnamed states; visible streak removal; submenu indicators and level routes; Settings state markers and destructive scopes; Reading preferences; copy cleanup; and responsive selectors.

The local server smoke test confirms that the served HTML and Reading engine match the packaged project. Authentication, Firestore rules, migrations, synchronization, cloud conflict handling, account isolation and adaptive planning modules remain byte-identical to Step 13.
