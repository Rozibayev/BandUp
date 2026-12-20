# BandUp Step 9 — UI refinements and Real Exam Practice

## Changes

- Removed the linked cue-card title line from Part 3.
- Moved the Part 1 and Part 3 Focus/List control into the main question card.
- Positioned the Part 3 control opposite **Back to Part 2**.
- Removed **Quick review** from both List views.
- Moved the Part 3 relationship inside the Part 2 prompt, directly below its final bullet.
- Updated the relationship wording to **Part 3 discussion: [topic]** and **Continue to Part 3 →**.
- Made existing vocabulary chips slightly more prominent with a restrained accent-tinted background and border. No vocabulary content, definitions, examples or layout were changed.
- Expanded all Part 3 sample answers to 4–5 natural spoken sentences (40–65 words in the validated build).
- Added two realistic source-compatible follow-up questions so every linked Part 3 topic can provide at least four questions during an exam session. The bank now contains 364 questions across the existing 66 topics.

## Real Exam Practice

Each new session randomly selects:

- Part 1: 3–4 unique questions from 1–2 topics.
- Part 2: one of the 65 cue cards, with a 60-second preparation timer followed by a 120-second speaking timer.
- Part 3: 4–6 unique questions from the Part 3 topic linked to that cue card.

Only one question is shown at a time. Normal app navigation is blocked while the session is active, and Vocabulary, Ideas and Sample answers are not rendered in the exam view. The learner can finish Part 2 early or exit the session deliberately.

After completion, the exact questions appear in a review list with their existing Vocabulary, Ideas and Sample answer content. The first version does not record audio, calculate a score, or write exam-session data to local or cloud progress.

## Safety boundaries

The exam session exists in browser memory only. It does not modify `ieltsCC`, migration data, Firestore documents, speaking history or cloud revisions.

Directory and byte comparisons confirmed that these files are unchanged from Step 8:

- Firebase initialization and configuration
- Authentication and login flow
- Cloud synchronization
- Database and offline persistence
- Migration and migration UI
- Developer/cloud status handling
- Firestore Security Rules

## Verification

- All JavaScript syntax checks passed.
- All 66 Part 3 topics and 364 questions loaded.
- Every linked Part 3 topic contains at least four questions.
- Every Part 3 model contains 4–5 sentences and 40–65 words.
- No exact duplicate questions or sample answers were found.
- Focus/List placement and persistence were tested.
- The removed Part 3 relationship line and removed Quick review labels were checked.
- Both Part 2 ↔ Part 3 navigation directions were exercised.
- The complete exam flow was exercised in a browser DOM: Part 1, Part 2 preparation, Part 2 speaking, Part 3 and review.
- The active exam was checked for hidden support and blocked browsing.
- The full Step 6.4 login/sync, Step 7 and Step 8 regression suites passed.
