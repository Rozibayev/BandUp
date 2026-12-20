# BandUp Step 7 — IELTS Speaking Part 1

## Result

- Source topic pages reviewed: 48
- Part 1 topic categories in BandUp: 48
- Questions in the source before cleanup: 228
- Questions after duplicate cleanup and selective enrichment: 237
- Every question includes a vocabulary bank, 2–5 flexible idea groups, and a 2–4 sentence sample answer.
- Topic counts are calculated from the final question arrays rather than typed separately.

## Editorial cleanup

The following exact or obvious near-duplicates were consolidated:

1. Teachers: “How does this teacher help you?” and “How has your favourite teacher helped you?”
2. Music: both listed questions appeared twice in the source.
3. Dreams and ambitions: “Do you think you are an ambitious person?” and “Are you an ambitious person?”
4. Mirrors: decorating with mirrors and whether a mirror is a good decoration.
5. Outer space: films about outer space and science-fiction movies.
6. Clothes: usually wearing T-shirts and liking T-shirts.
7. Films: watching with friends and going to the cinema with friends.
8. Reading: careful-versus-quick reading and scanning-versus-detailed reading.
9. Gifts: being good at choosing gifts and the general “How do we choose gifts?” prompt.
10. Daily routine: changing plans and having changed a routine.

Closely related questions were retained when they test different angles, such as liking a hometown versus deciding whether to remain there, or using a mirror regularly versus using one while buying clothes.

## Topics enriched

Useful IELTS-style questions were added to thin or repetitive topics: Social media, Music, Parks, Science, Singing, Jokes and comedy, Morning routines, Evening time, History, Sports programmes, Morning time, Typing, Buildings, Scenery, Childhood activities, and Spare time.

## Interface

The existing Speaking area now has a small Part 1 / Part 2 switch. Part 2 remains the default, preserving the existing workflow. Part 1 uses the existing BandUp cards, typography, tabs, reveal control, vocabulary chips, idea accordions, and sample-answer highlighting.

Reveal state is shared across Vocabulary, Ideas, and Sample answer for the current question. Changing tabs does not hide the panel; pressing the eye control hides all three consistently.

## Files and boundaries

- `BandUp-1.html`: Part 1 / Part 2 switch, Part 1 topic/question renderer, and matching styles.
- `js/part1-content.js`: all curated Part 1 content and content-building helpers.
- `tests/step7-part1-content.test.mjs`: content and interface integrity checks.
- `package.json`: version 0.7.0 and `test:step7` command.

No Firebase Authentication, login flow, Firestore, migration, cloud synchronization, offline caching, account-isolation, revision, Security Rules, or Part 2 content files were changed.

## Verification

Run:

```bash
npm run test:step7
```

This runs the complete Step 6.4 regression suite before the Step 7 content checks. A DOM interaction test also verified topic loading, counts, search, question navigation, reveal/tab continuity, sample highlighting, and the return to all 65 Part 2 cards.
