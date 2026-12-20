# BandUp Step 10 — Adaptive Study Plan and Daily Agenda

## Files changed

- `BandUp-1.html` — planning inputs, editable plan interface, safe rebuilding and mirrored Daily Agenda.
- `js/adaptive-plan.js` — pure recommendation engine with no Firebase or storage access.
- `tests/step10-adaptive-plan.test.mjs` — planning logic and structural regression checks.
- `package.json` — Step 10 test command and version.

## Planning inputs

Each IELTS skill now has an optional current level alongside its target score. The Study Plan also provides:

- 1, 2, 3, 4 or 5+ focused hours per day;
- a custom daily-minute option from 30 to 600 minutes;
- Maintenance, Balanced, High or Main focus priority for each skill.

Changing the exam date, current level, target, daily time or priority marks the plan as needing an update. The existing plan stays visible until the user chooses **Rebuild remaining plan**.

## Adaptive logic

The engine calculates a need score per skill from:

1. current-to-target distance, when a current level exists;
2. the increased difficulty of improvement at higher bands;
3. an additional realistic difficulty factor for productive skills, especially Writing;
4. the user’s manual priority;
5. available evidence from recent writing bands, speaking duration and previous plan completion;
6. a maintenance floor so lower-priority skills are not abandoned.

A missing current level receives a neutral estimate rather than an invented score.

Daily time changes the plan structure:

- around 1 hour: one priority skill with separate practice and review;
- around 2 hours: two skills and deeper task-specific work;
- around 3–4 hours: broader coverage, more timed practice and review;
- 5+ hours: all-skill coverage, additional targeted work, full tests where appropriate and deeper review.

The countdown also changes the task library and daily load:

- Foundation: articles, podcasts, targeted exercises and selective tests.
- Skill building: timed sections, full responses and structured speaking.
- Intensive: more full tests, timed writing and speaking mocks.
- Final stretch: selective weak-area work and mistake review.
- Day before the exam: no more than 60 focused minutes.
- Exam day: no more than 30 light minutes.

Practice and review are separate tasks throughout. Review time is influenced by available performance evidence and can be edited manually.

## Editable plan

Every recommended task can be:

- replaced with another suitable task for the same skill;
- given a different duration;
- moved up or down;
- skipped or restored;
- marked complete.

The plan recalculates each day’s visible total after an edit.

## Daily Agenda connection

The Dashboard reads the current date directly from `state.planning.days`. It does not maintain a second task list.

The Dashboard shows only today’s:

- main skill focus;
- planned minutes;
- next incomplete task;
- exam countdown;
- task list and completion state.

Completing a task on the Dashboard checks the exact same planner task used in the Study Plan.

## Rebuild safety

**Rebuild remaining plan** creates a new generation only for the current and future schedule.

- Past plan days are retained.
- Fully completed days are retained unchanged.
- Completed tasks on a partially completed day are retained.
- New work fills only the remaining time budget.
- Existing practice history, streaks, writing history, speaking history and old completion records are not deleted.

The browser interaction test completed tasks, changed planning inputs, rebuilt the plan and confirmed that both completed tasks and an entire completed day remained checked and unchanged.

## Storage and cloud boundary

To comply with the instruction not to change Firestore Rules, cloud sync, migration or account-isolation architecture, Step 10 introduces no Firestore fields or paths.

Adaptive plan definitions and new planning preferences are stored in BandUp’s existing UID-bound local state and remain part of JSON export/import. Existing planner completion booleans continue through the already-supported daily-progress sync path. Synchronizing the new plan definitions and planning inputs across devices would require a separately approved Firestore schema and Rules update.

## Verification

- Four Current level and four Target score controls load and persist.
- Fixed and custom daily study time controls work.
- Manual priorities change the main focus.
- One-hour and five-hour plans differ in task count, coverage and depth.
- Practice and review are always separate.
- Durations are visible and editable.
- Replacing, reordering and skipping tasks works.
- The Daily Agenda mirrors today’s plan and duration changes.
- Completed tasks and completed days survive future-plan rebuilding.
- The full Step 6.4 login/sync, Step 7, Step 8 and Step 9 regression suites pass.
- All Firebase, authentication, migration, Firestore, offline and account-isolation files remain byte-for-byte unchanged from Step 9.
