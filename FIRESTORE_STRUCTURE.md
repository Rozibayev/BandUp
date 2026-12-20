# BandUp Firestore structure — Step 6

All user progress is stored below the Firebase Authentication UID. No static cue-card questions, built-in vocabulary, idea banks, sample answers, or shared application content is uploaded.

| Path | Purpose | Fields |
| --- | --- | --- |
| `users/{uid}` | Private user root | `schemaVersion`, optional `createdAt`, `updatedAt` |
| `users/{uid}/state/core` | Small account-wide state | `schemaVersion`, `examDate`, `targets`, `preferences`, `selectedCueCard`, `activeSupportTab`, `practiceCount`, `updatedAt` |
| `users/{uid}/cueCards/{cardId}` | One card's user progress | `status`, `notes`, `favourite`, `bookmarked`, `supportState`, `lastTiming`, `updatedAt` |
| `users/{uid}/dailyProgress/{dateKey}` | One calendar day's work | `agendaTasks`, `plannerTasks`, `practiceCount`, `updatedAt` |
| `users/{uid}/practiceHistory/{attemptId}` | One speaking attempt | `cardId`, `durationSeconds`, `completedAt`, `source`, `createdAt`, `updatedAt` |
| `users/{uid}/writingHistory/{entryId}` | One writing entry | `taskType`, `prompt`, `response`, `evaluation`, `createdAt`, `updatedAt` |
| `users/{uid}/bookmarks/{bookmarkId}` | One general bookmark | `type`, `targetId`, `createdAt`, `updatedAt` |
| `users/{uid}/migrations/local-state-v1` | Idempotent migration record | `status`, `sourceSchemaVersion`, `targetSchemaVersion`, `startedAt`, `completedAt`, `checksum`, `documentsWritten`, `documentCounts`, `failedItems`, `applicationVersion`, `updatedAt` |

## Cue-card support state

`supportState` contains only user interaction state:

```text
expanded: boolean
ideasOpen: integer array
sampleVocabOpen: boolean
```

The active Vocabulary/Ideas/Sample Answer tab is stored once in `state/core.activeSupportTab`.

## Stable IDs and duplicate prevention

New speaking attempts receive a browser-generated UUID. A legacy `lastTiming` value receives a deterministic ID based on card, time, and duration. Existing writing and bookmark IDs are retained. Repeating migration writes the same paths and therefore does not create duplicates.

## Conflict strategy

- A migration never starts on sign-in alone. The user must select **Back up and sync my progress**.
- If both versions exist, the user explicitly chooses local, cloud, or export-and-cancel.
- After migration, account-wide fields use server `updatedAt` values and last committed write wins.
- Cue cards, days, writing entries, and bookmarks update as separate documents.
- Speaking attempts are append-only during normal sync and use stable IDs.
- Firestore's persistent cache queues offline writes and sends them after reconnection.

## Step 6.1 browser account ownership

Cloud ownership remains enforced by the UID in every Firestore path. Browser ownership is tracked separately so one signed-in account cannot accidentally inherit another account's active `ieltsCC` copy:

```text
ieltsCC                       Active compatibility copy used by the existing app
bandup:local-owner:v1         UID that owns the active browser copy
ieltsCC:user:{uid}            Preserved browser snapshot for one Firebase UID
```

`_cloud.uid` inside the active state is retained as recovery metadata for older Step 6 browser data. The dedicated owner key is authoritative after Step 6.1 starts.

When a different UID signs in, BandUp backs up the current owner-specific snapshot before changing the active copy. The recommended option loads only the newly signed-in UID's own snapshot/cloud data. Account-to-account copying requires the advanced option and a second confirmation.

## Streak source of truth

Streaks are calculated from dated `dailyProgress/{dateKey}` records. A date becomes an activity day only when it contains at least one explicitly completed agenda task, one explicitly completed planner task, or a recorded speaking practice (`practiceCount > 0`). Multiple activities on the same local calendar date still contribute one streak day. No missing historical activity is inferred.

## Integrity validation

Before completion, BandUp reads all supported cloud documents back, compares per-collection counts and key core values, and recomputes a SHA-256 checksum over user data (excluding server-generated `updatedAt` fields). Only a match changes the migration record to `completed` and enables sync.
