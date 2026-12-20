# BandUp Step 11 — Planner UI and Skill Sections

## Scope

This step changes only the adaptive planner interface, its task-duration recommendations, and the practice navigation structure. Authentication, Firestore rules, migration, cloud synchronization, offline support, and UID account isolation are unchanged.

## Planner refinements

- An empty Current level now displays `—` while retaining `null` in saved state.
- Focused study time uses one main selector. The custom-minute field appears inline only after **Custom** is selected.
- Generated task durations use IELTS-realistic defaults:
  - Full Listening test: 35 minutes
  - Listening review: 10–15 minutes
  - Full Reading test: 60 minutes
  - Reading review: 15–25 minutes
  - Writing Task 1: 20 minutes
  - Writing Task 2: 40 minutes
  - Writing review: 15–30 minutes
  - Speaking review: 10–25 minutes
  - Complete Speaking mock: 15 minutes
- A replacement full test or timed writing task receives its matching recommended duration automatically.
- Every duration remains editable from 5 to 180 minutes.
- Day cards are 340px wide on larger screens and 330px wide on small screens so timing and action controls remain usable.
- Move up and Move down were removed. Each task now has one **Remove** action.
- Removing a task affects that plan day only and recalculates its total minutes and skill focus.

The need scoring, countdown phases, current/target gaps, recent-performance evidence, manual priorities, and daily-time allocation remain in place. Rebuilding still preserves past days and completed tasks.

## Skill structure

The main navigation now has a **Skills** destination containing four expandable sections:

- **Speaking** — links to the existing Cue cards library and Real Exam Practice.
- **Listening** — a minimal container ready for later listening practice.
- **Reading** — contains an **Articles** subsection placeholder.
- **Writing** — a minimal container ready for later writing practice.

No reading article content was added in this step.

## Verification

- The full Step 6.2–Step 11 automated suite passes.
- A browser-DOM interaction test verified custom time, plan building, duration editing, task removal, and Speaking navigation.
- Protected authentication, Firestore, migration, sync, offline, and account-isolation files are byte-for-byte identical to Step 10.

