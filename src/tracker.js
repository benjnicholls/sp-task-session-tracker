const prefix = 'sessions-';
const bucket = ms => prefix + new Date(ms).toISOString().slice(0, 10);

async function readBucket(api, key, allowNew = false) {
  const raw = await api.loadSyncedData(key);
  if (raw == null) {
    if (allowNew && !(await api.listSyncedDataKeys(prefix)).includes(key)) return [];
    throw Error('Unavailable session data');
  }
  const records = JSON.parse(raw);
  if (!Array.isArray(records) || records.some(r =>
    !Number.isSafeInteger(r.start) || bucket(r.start) !== key ||
    !(r.end === null || (Number.isSafeInteger(r.end) && r.end >= r.start)))) {
    throw Error('Invalid session data');
  }
  return records;
}

async function readWeek(api, from, until) {
  const first = bucket(from);
  const keys = (await api.listSyncedDataKeys(prefix)).sort();
  // The preceding non-empty UTC day can have a session crossing the boundary.
  const prior = keys.filter(k => k < first).at(-1);
  const selected = keys.filter(k => k === prior || (k >= first && k <= bucket(until - 1)));
  return (await Promise.all(selected.map(k => readBucket(api, k)))).flat();
}

async function describe(api, task) {
  let project = '';
  try {
    let id = task.projectId;
    if (!id && task.parentId) {
      id = (await api.getTasks()).find(t => t.id === task.parentId)?.projectId;
    }
    if (id) project = (await api.getAllProjects()).find(p => p.id === id)?.title ?? '';
  } catch {
    // A failed name lookup must not discard the observed timer event.
  }
  return { id: task.id, task: task.title, project };
}

function createTracker(api) {
  let active;
  let initialized = false;
  const save = (key, records) => api.persistDataSynced(JSON.stringify(records), key);

  async function initialize() {
    if (initialized) return;
    const key = (await api.listSyncedDataKeys(prefix)).sort().at(-1);
    if (key) {
      const records = await readBucket(api, key);
      const last = records.at(-1);
      if (last && last.end === null && !last.interrupted) {
        last.interrupted = true;
        await save(key, records);
      }
    }
    initialized = true;
  }

  async function change({ previous, current }, at) {
    await initialize();
    if (active && active.id === current?.id && previous?.id === current.id) return;
    const next = current && { ...await describe(api, current), start: at, end: null };
    const oldKey = active && bucket(active.start);
    const newKey = next && bucket(at);
    const updates = new Map();
    for (const key of new Set([oldKey, newKey])) {
      if (key) updates.set(key, await readBucket(api, key, key !== oldKey));
    }
    if (active) {
      const row = updates.get(oldKey).findLast(r =>
        r.id === active.id && r.start === active.start && r.end === null && !r.interrupted);
      if (row) {
        if (previous?.id === active.id && at >= active.start) row.end = at;
        else row.interrupted = true;
      }
    }
    if (next) updates.get(newKey).push(next);
    for (const [key, rows] of updates) await save(key, rows);
    active = next;
  }

  return { initialize, change };
}
