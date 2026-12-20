# Step 13 — Reading Library, Navigation and Progress

## What changed

- Expanded Reading from 25 C1–C2 articles to 75 articles grouped into B1–B2, B2–C1 and C1–C2.
- Added one concise standfirst to every article without changing uploaded article bodies, exercises or answer keys.
- Added the hierarchy: level selection → article list → article landing page → reading workspace.
- Added Not started, In progress and Completed status summaries at article and level level.
- Added Continue, article-only reset, result review and explicit retry behaviour.
- Added session drafts, Save & Exit, Exit without saving and Cancel handling.
- Added timer pause, resume and reset controls.
- Added a persistent Light/Dark reading theme to Read First and Exam Practice.
- Added logical browser-history entries for reading levels, articles, landing pages and workspaces.
- Fixed desktop skill-menu stacking and consistent hover, click, outside-click and coarse-pointer behaviour.
- Replaced temporary “later step” wording in Listening and Writing.

## Progress model

Opening an article only displays its landing page and does not save progress. Choosing a reading mode is the deliberate start of a session and marks the article In progress. Answers, timer state, panel position and theme are kept in an account-scoped local recovery draft during the active session. Save & Exit commits that draft through BandUp's existing state and synchronization path. Exit without saving discards only the active draft and preserves the previous saved state.

## Content generation

`tools/build-reading-content.mjs` combines the three preserved source packs in `content-source/`, attaches CEFR metadata and curated standfirsts, validates counts and IDs, and writes the JSON and browser JavaScript copies used by the app.

## Verification

Run:

```bash
npm test
```

This executes the complete Step 6.2–Step 13 regression chain. Step 13 additionally verifies level counts, unique IDs, standfirst length, original body/exercise/answer-key integrity, status normalization, timer formatting, reading controls, dark-theme selectors, dropdown behaviour markers, history support and placeholder cleanup.

## Protected systems

Authentication, Firestore Security Rules, migration modules, conflict handling, account-switch gates, offline architecture, adaptive weighting and streak logic were not modified. Reading commits now call the app's existing save/sync entry point; temporary recovery remains local and account-scoped.
