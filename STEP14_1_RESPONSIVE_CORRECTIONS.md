# Step 14.1 — Responsive Corrections

This corrective update addresses the direct-testing issues reported after Step 13 and preserves the complete Step 6.2–14 regression chain.

## Delivered

- A shared `--sidebar-width` defines both the desktop grid and the fixed Reading exam workspace boundary. The workspace uses only the remaining viewport and returns to `left: 0` below the mobile breakpoint.
- Mobile navigation is a modal drawer with a backdrop, scroll lock, outside-tap and Escape handling, 46–48px controls, tap-to-expand Speaking and Reading sections, and direct CEFR routes.
- Reading uses Passage / Questions switching below the split-screen threshold without rerendering or resetting session state.
- Exit confirmation is based on a saved-session baseline. Answers, flags, mode state, meaningful scroll, and at least 15 seconds of new timer activity count; mounting and briefly viewing do not.
- Previously saved progress remains the baseline, so reopening and exiting unchanged does not ask to save again.
- Account menus close on outside interaction, Escape, navigation, and opening other navigation UI.
- Appearance now uses App mode (Light / Dark / System), Light appearance (Cream / White), and Dark appearance (Dark / Black). Reading can inherit the app mode or override it to Light or Dark while retaining the selected palette.
- Sidebar navigation starts closer to the brand. The bottom status card is compact, contextual, hidden on short desktop screens, and absent from the mobile drawer.
- Narrow layouts stack article actions, Settings controls, dialogs, Reading controls, and study-plan tasks; reading inputs retain 16px text and usable touch targets.

## Verification

Run `npm test` to execute the complete Step 6.2–14.1 suite. The Step 14.1 checks cover the sidebar boundary, mobile drawer and CEFR routes, account-menu dismissal, baseline dirty-state behavior, timer threshold, four appearance choices, Reading palette integration, and inline-script syntax.
