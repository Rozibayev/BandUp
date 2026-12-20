# BandUp Step 12 — Reading Articles and Skill Navigation

## Scope

Step 12 adds the supplied 25-article Reading pack, two reading modes, exercise submission and review, separate skill navigation, a target-only score card, a compact backup control, and a condensed Study Plan heading.

Authentication, Firestore Security Rules, migration, cloud synchronization, offline persistence, revision handling, and account-isolation modules are unchanged.

## Navigation

The general Skills destination was replaced by primary destinations for:

- Dashboard
- Study Plan
- Speaking
- Listening
- Reading
- Writing
- Settings

Speaking exposes Cue cards and Exam practice from a hover/focus popover on desktop. Reading exposes Articles. Clicking a skill opens its own landing area, which provides the touch-friendly alternative on mobile. The mobile navigation scrolls horizontally instead of compressing seven labels into unusable widths.

## Reading content

`js/reading-content.json` is an unchanged copy of the supplied structured source pack. `js/reading-content.js` is its mechanically generated browser runtime form. The learner interface does not show internal word counts, level labels, target-band labels, topic labels, or editorial source notes.

Every article includes:

- the complete passage and original paragraphing;
- five open-ended comprehension questions;
- two inference multiple-choice questions;
- six vocabulary-in-context responses;
- three True / False / Not Given questions;
- one discussion extension.

## Reading modes

### Exam Practice

The passage and questions open together in a neutral assessment workspace. Wide screens use independently scrolling passage and question panels. Intermediate, tablet, and mobile widths use Passage and Questions switches while preserving all answers.

The workspace includes an elapsed timer, 17-number navigation strip, answered and flagged states, compact controls, stable answer inputs, and a review phase.

### Read First

The initial view contains only the title and passage. Questions, answer inputs, navigation, answer keys, and hints are absent. **Start questions** moves into the same exercise workspace without resetting the timer or progress.

## Scoring and review

The supplied keys permit reliable automatic scoring for five questions per article:

- two inference questions;
- three True / False / Not Given questions.

Submission reports the number correct out of five, a percentage, and the exact correct, incorrect, or unanswered state for every graded question. It displays the learner's answer and the supplied correct answer.

The other work is deliberately separated from the numerical score:

- comprehension responses appear beside the supplied answer guidance;
- vocabulary responses use the supplied contextual-paraphrase review note because the pack contains no matching choices or mappings;
- discussion remains an unscored speaking extension.

No semantic AI grading or missing answer key was invented.

## Progress and isolation

Started state, mode, phase, answers, flags, elapsed time, completion, and result are stored in the existing `ieltsCC` state. They survive refreshes, JSON export/import, and UID-bound browser account switching. Testing confirmed that Account B does not inherit Account A's reading progress and Account A recovers its browser-bound progress after switching back.

Reading progress is intentionally not placed in Firestore in this step. The published owner-only schema has no permitted reading-progress document, and the task prohibited changing Security Rules or synchronization architecture. Therefore, reading answers do not yet move to another browser or device. Adding cross-device Reading progress safely requires a separately approved Firestore schema/rules/sync extension.

## Planner and dashboard

- Current level remains in the stored planning model for backward compatibility and adaptive calculations, but no Current level control is rendered.
- Target scores remain editable.
- The Study Plan header uses compact text such as `26 days to exam · 5h/day` and a separate `Today:` focus line.
- Article-based Reading tasks link to Reading → Articles from the Study Plan and Daily Agenda.
- Existing duration editing, task removal, full-test timings, adaptive weighting, and completed-progress preservation remain intact.

## Fidelity limitations

The Reading workspace recreates the interaction pattern and restrained assessment feel of computer-delivered IELTS, but it does not claim pixel-perfect or proprietary-brand fidelity. The supplied pack does not require drag-and-drop, diagrams, tables, flow charts, or heading matching, so those controls were not invented. Text highlighting is not included in this first version.

## Verification

- 25 unique articles and complete data shapes validated.
- 17 response items per article validated.
- Objective scoring tested with correct, incorrect, and unanswered inputs.
- Browser flow tested through both reading modes, submission, review, persistence, planner heading, and UID switching.
- Responsive structures validated for wide split view and switchable layouts at 1150px, 900px, and 600px breakpoints.
- Full Step 6.2–Step 12 regression suite passed.

