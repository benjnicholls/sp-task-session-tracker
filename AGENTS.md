# Project rules

- Keep `sp-task-session-tracker` a general-purpose Super Productivity plugin. No vendor-specific formats, third-party integrations, billing features or external services.
- Observe the built-in timer in the background. Record actual start and end events, including separate sessions after pauses and task switches. Never reconstruct timestamps from daily totals or guess missing endpoints.
- Keep the interface to one chronological weekly table with week navigation, Today, daily and weekly totals, live running time, and CSV export. Support both host themes. No dashboard, charts, separate timer, manual timesheet editor or import.
- Preserve saved records and names across upgrades and task deletion. Keep writes event-driven. Never count interrupted intervals as confirmed work.
- Keep CSV portable, one row per completed session or local-day segment in the displayed week. Test time boundaries, repeated tasks and escaping when changing reporting.
- Maintain this as an independent Git repository. Run `npm test` and `npm run build` before release. Keep package and manifest versions aligned, update `CHANGELOG.md`, commit, and use annotated semantic version tags (`vMAJOR.MINOR.PATCH`). Never move published tags. Tag pushes publish the installable ZIP via GitHub Actions.
