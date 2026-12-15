const $ = id => document.getElementById(id);
const rangeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
let from = monday(Date.now());
let records = [];
let request = 0;
let loaded = false;

function render() {
  const rows = weekRows(records, from, Date.now());
  const fragment = document.createDocumentFragment();
  const add = (style, ...values) => {
    const tr = document.createElement('tr');
    tr.className = style;
    for (const value of values) tr.insertCell().textContent = value;
    if (values.length === 2) tr.cells[0].colSpan = 5;
    fragment.append(tr);
  };
  let total = 0, subtotal = 0;
  rows.forEach((r, i) => {
    const date = dateFormat.format(r.start);
    const state = r.interrupted ? 'Interrupted' : r.running ? 'Running' : endClock(r);
    add(r.running ? 'running' : '', date, r.project || '—', r.task, clock(r.start),
      state, r.interrupted ? '—' : duration(r.elapsed));
    subtotal += r.elapsed;
    if (day(rows[i + 1]?.start) !== day(r.start)) {
      add('subtotal', `${date} total`, duration(subtotal));
      total += subtotal;
      subtotal = 0;
    }
  });
  $('entries').replaceChildren(fragment);
  $('total').textContent = duration(total);
  $('export').disabled = !rows.some(completed);
  $('status').textContent = [
    !rows.length && 'No sessions recorded for this week.',
    rows.some(r => r.running) && 'Running time is included in totals. CSV includes completed sessions only.',
    rows.some(r => r.interrupted) && 'Interrupted sessions have no confirmed end and are excluded from totals and CSV.'
  ].filter(Boolean).join(' ');
}

async function refresh(navigating = false) {
  const token = ++request;
  if (navigating) {
    loaded = false;
    $('range').textContent = rangeFormat.formatRange(from, day(from, 6));
    $('entries').replaceChildren();
    $('total').textContent = '—';
    $('status').textContent = 'Loading sessions…';
    $('export').disabled = true;
  }
  try {
    const result = await readWeek(PluginAPI, from, day(from, 7));
    if (token !== request) return;
    const changed = !loaded || JSON.stringify(records) !== JSON.stringify(result);
    records = result;
    loaded = true;
    if (changed) render();
  } catch {
    if (token !== request) return;
    loaded = false;
    $('export').disabled = true;
    $('status').textContent = 'Could not load sessions. Retrying…';
  }
}

function navigate(ms) {
  from = monday(ms);
  refresh(true);
}
$('prev').onclick = () => navigate(day(from, -7));
$('next').onclick = () => navigate(day(from, 7));
$('today').onclick = () => navigate(Date.now());
$('export').onclick = () => {
  const rows = weekRows(records, from, Date.now());
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
  link.download = `task-sessions-${dateKey(from)}-to-${dateKey(day(from, 6))}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
refresh(true);
setInterval(() => {
  if (loaded && !document.hidden && records.some(r => r.end === null && !r.interrupted)) render();
}, 1000);
setInterval(() => { if (!document.hidden) refresh(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
