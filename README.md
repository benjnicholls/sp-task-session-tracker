# Task Session Tracker

A Super Productivity plugin that records when you start and stop working on each task. Review sessions in one weekly table and export completed work to CSV.

## Install

1. Download `sp-task-session-tracker.zip` from the project's GitHub Releases or build it below.
2. In Super Productivity **20.3.0 or newer**, open **Settings → Plugins → Community → Install from file**. Select the ZIP without extracting it and enable the plugin.
3. Start a task using the usual timer. If a timer was already running when you enabled the plugin, pause and resume it to begin recording.
4. Open **Task Session Tracker** using the clock in the header. Tracking works with the view closed.

## Read your week

Use **‹** and **›** to move between Monday–Sunday weeks. **Today** returns to this week. Sessions appear in start order. Pausing and resuming creates two entries; switching tasks closes one and starts the next at the same instant. Task and project names are captured at the start.

The view checks for changes every five seconds. Running time updates every second and counts toward the displayed totals. Stop the timer and wait for the end time to appear before exporting a finished week.

**Interrupted** means the plugin saw a start but could not confirm the end, for example after the app restarted. These entries remain visible with no duration. They do not count toward totals.

## CSV

**Export CSV** downloads `task-sessions-YYYY-MM-DD-to-YYYY-MM-DD.csv` for the displayed week. Only completed sessions are included. The button is disabled when there are none.

```csv
Date,Project,Task,Start,End,Duration
2026-12-14,"Website","Review",09:00:00,09:30:00,00:30:00
2026-12-14,"Website","Review",10:15:00,11:00:00,00:45:00
```

- Dates and times use the device's current local time zone. A session crossing midnight is split for reporting. `24:00:00` denotes the end of a day.
- Durations use actual elapsed milliseconds, displayed as whole seconds. Totals sum milliseconds before dropping fractional seconds. Clock changes can make elapsed time differ from the difference between displayed times.
- CSV is UTF-8. Names that could be interpreted as spreadsheet formulas receive a leading apostrophe.

## Recording and storage

The plugin timestamps Super Productivity's `currentTaskChange` events. It records timer intervals, not activity detection. Manual duration edits, idle-time corrections and historical totals do not rewrite session timestamps. If the timer stays on during a break, the interval includes that break.

Records use Super Productivity's plugin storage, keyed by UTC start date. They can be included in host backups and sync. Use one active tracking instance at a time: simultaneous writes to the same day on different devices can overwrite one another. The plugin makes no external network requests.

## Build and release

Requires Node.js 22 and PowerShell 7 (`pwsh`). No package installation is needed.

```sh
npm test
npm run build
```

The build bundles `manifest.json`, `plugin.js` and `index.html` at the ZIP root. To verify in the host, start a task, switch to a second task, pause, resume and stop. Check for three rows, a shared switch timestamp, a gap during pause and matching CSV rows. Restart the app and check the rows persist.

For a release, update `manifest.json`, `package.json` and `CHANGELOG.md`, test, build and commit. Create an annotated tag such as `git tag -a v0.2.0 -m "Release 0.2.0"`. Push the branch and tag to GitHub. The release workflow verifies the version, tests, builds and attaches the ZIP to a GitHub release.

## License

[MIT](LICENSE)
