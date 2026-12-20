# Step 14.2 — Focused UI Fixes

- Reading now inherits the active BandUp appearance. Legacy per-session Reading themes are normalised away, and no Reading-specific theme control is rendered.
- Light and dark Reading shells share the same width, margins, padding, passage limits and panel proportions.
- Exam Practice is pinned to the available viewport with a compact header and independently scrolling content panels.
- Main skill pages use a tighter, consistent top rhythm.
- Custom daily study time uses compact hour and minute fields; minutes move in 10-minute increments in both Study Plan and Settings.
- A BandUp display name can be saved from Account settings. It is stored in the account-scoped application state, updates the header and greetings, and does not modify the authentication profile.
- Study Plan copy and empty states have been shortened.

Run `npm test` for the complete Step 6.2–14.2 regression chain.
