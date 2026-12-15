import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

process.env.TZ = 'America/New_York';
const source = name => readFileSync(new URL(`../src/${name}.js`, import.meta.url), 'utf8');
const { weekRows, monday, day, csv, readWeek } = vm.runInNewContext(
  `${source('tracker')}\n${source('csv')}\n({ weekRows, monday, day, csv, readWeek })`, { Date });
const a = { id: 'a', title: 'Design', projectId: 'p' };
const b = { id: 'b', title: 'Review', parentId: 'a' };
const start = +new Date(2026, 11, 14, 9);

function host(data = new Map()) {
  let now, ready, listener;
  const api = {
    getTasks: async () => [a],
    getAllProjects: async () => [{ id: 'p', title: 'Website' }],
    loadSyncedData: async key => data.get(key) ?? null,
    persistDataSynced: async (value, key) => data.set(key, value),
    listSyncedDataKeys: async prefix => [...data.keys()].filter(k => k.startsWith(prefix)),
    onReady: fn => { ready = fn; },
    registerHeaderButton() {},
    registerHook: (event, fn) => {
      assert.equal(event, 'currentTaskChange');
      listener = fn;
    },
    showSnack: ({ msg }) => assert.fail(msg)
  };
  class Clock extends Date { static now() { return now; } }
  vm.runInNewContext(`${source('tracker')}\n${source('plugin')}`, { PluginAPI: api, Date: Clock });
  return {
    api, data, ready,
    change(at, previous, current) {
      now = at;
      return listener({ previous, current });
    },
    rows: () => [...data.values()].flatMap(value => JSON.parse(value))
  };
}

test('rapid hook events retain arrival times, breaks and inherited projects', async () => {
  const h = host();
  await Promise.all([
    h.ready(), h.change(start, null, a), h.change(start + 1203, a, b),
    h.change(start + 5000, b, null), h.change(start + 10000, null, a),
    h.change(start + 16000, a, null)
  ]);
  assert.deepEqual(h.rows().map(r => [r.task, r.project, r.start - start, r.end - start]), [
    ['Design', 'Website', 0, 1203], ['Review', 'Website', 1203, 5000],
    ['Design', 'Website', 10000, 16000]
  ]);
});

test('restart flags unknown ends; a later stop cannot fill the gap', async () => {
  const h = host();
  await h.change(start, null, a);
  const next = host(h.data);
  await next.ready();
  await next.change(start + 90000, a, null);
  await next.change(start + 120000, null, b);
  const rows = weekRows(next.rows(), monday(start), start + 180000);
  assert.equal(rows[0].interrupted, true);
  assert.equal(rows[0].end, null);
  assert.equal(rows[0].elapsed, 0);
  assert.equal(rows[1].elapsed, 60000);
  assert.equal(csv(rows), 'Date,Project,Task,Start,End,Duration\r\n');
});

test('week boundary clips an older UTC bucket and keeps midnight explicit', async () => {
  const h = host();
  const boundary = monday(start);
  await h.change(boundary - 8 * 3600000, null, a);
  await h.change(boundary + 60000, a, b);
  const records = await readWeek(h.api, boundary, day(boundary, 7));
  assert.match(csv(weekRows(records, day(boundary, -7), start)), /16:00:00,24:00:00,08:00:00/);
  assert.match(csv(weekRows(records, boundary, start)), /2026-12-14,"Website","Design",00:00:00,00:01:00,00:01:00/);
});

test('local day splitting uses actual elapsed time at both DST transitions', () => {
  for (const [month, date, hours] of [[2, 8, 23], [10, 1, 25]]) {
    const t = +new Date(2026, month, date);
    const rows = weekRows([{ start: t - 60000, end: day(t, 1) }], monday(t), t);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].elapsed, 60000);
    assert.equal(rows[1].elapsed, hours * 3600000);
  }
});

test('CSV quotes multiline names and guards spreadsheet formulas', () => {
  const rows = weekRows([{ start, end: start + 3661000,
    project: 'A, "B"\nC', task: '=1+2' }], monday(start), start);
  assert.equal(csv(rows), 'Date,Project,Task,Start,End,Duration\r\n' +
    '2026-12-14,"A, ""B""\nC","\'=1+2",09:00:00,10:01:01,01:01:01\r\n');
});

test('a failed read of an existing key cannot overwrite history', async () => {
  const h = host();
  await h.change(start, null, a);
  const before = h.rows();
  h.api.loadSyncedData = async () => null;
  await assert.rejects(h.change(start + 1000, a, b), /could not read/);
  assert.deepEqual(h.rows(), before);
});
