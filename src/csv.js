const pad = n => String(n).padStart(2, '0');
function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function clock(ms) {
  return new Date(ms).toTimeString().slice(0, 8);
}
function duration(ms) {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(pad).join(':');
}
function day(ms, offset = 0) {
  const d = new Date(ms);
  return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
}
function monday(ms) {
  return day(ms, -((new Date(ms).getDay() + 6) % 7));
}

function weekRows(records, from, now) {
  const until = day(from, 7);
  const rows = [];
  for (const record of records) {
    const { start, end, interrupted, project, task } = record;
    const base = { project, task, interrupted, running: end === null && !interrupted };
    if (interrupted || (end ?? now) <= start) {
      if (start >= from && start < until) {
        rows.push({ ...base, start, end, elapsed: 0 });
      }
      continue;
    }
    const limit = Math.min(end ?? now, until);
    for (let t = Math.max(start, from); t < limit;) {
      // Local calendar days may be 23 or 25 hours long.
      const stop = Math.min(limit, day(t, 1));
      rows.push({ ...base, start: t, end: stop, elapsed: stop - t });
      t = stop;
    }
  }
  return rows.sort((a, b) => a.start - b.start);
}

const completed = r => !r.running && !r.interrupted;
const endClock = r => r.end === day(r.start, 1) ? '24:00:00' : clock(r.end);
function csvText(value) {
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
function csv(rows) {
  const lines = ['Date,Project,Task,Start,End,Duration'];
  for (const r of rows.filter(completed)) {
    lines.push([dateKey(r.start), csvText(r.project), csvText(r.task),
      clock(r.start), endClock(r), duration(r.elapsed)].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
