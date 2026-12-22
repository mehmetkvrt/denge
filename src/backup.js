const CATALOG_REVISION = 1;
function isSmoking(a) {
  return !!a && a.category === 'bad' && /^(sigara|sigara içmek)$/i.test(
    String(a.name).trim().toLocaleLowerCase('tr-TR'),
  );
}
function applyCatalog(data) {
  let changed = false;
  for (const entry of starterActivities.filter((a) => a.category === 'good' || isSmoking(a))) {
    const name = entry.name.trim().toLocaleLowerCase('tr-TR');
    const aliases = entry.name === 'Günlük Tutma' ? ['günlük tutmak'] : [];
    const existing = data.activities.find((a) => a.id === entry.id ||
      (a.category === entry.category && (a.name.trim().toLocaleLowerCase('tr-TR') === name ||
        aliases.includes(a.name.trim().toLocaleLowerCase('tr-TR')) ||
        (isSmoking(entry) && isSmoking(a)))));
    if (!existing) {
      data.activities.push({ ...structuredClone(entry), createdAt: Date.now() });
      changed = true;
    } else if (isSmoking(entry) && (existing.price !== 0 || existing.archived)) {
      Object.assign(existing, { price: 0, archived: false, type: 'count', target: null,
        targetPromptPending: false, updatedAt: Date.now() });
      changed = true;
    }
    if (existing && entry.category === 'good') {
      if (existing.catalogArchived) {
        existing.archived = false;
        delete existing.catalogArchived;
        existing.updatedAt = Date.now();
        changed = true;
      }
    }
  }
  for (const a of data.activities) {
    // Restore only good habits archived automatically by the old catalog migration.
    if (a.category === 'good' && a.catalogArchived) {
      a.archived = false;
      a.archivedAt = null;
      delete a.catalogArchived;
      a.updatedAt = Date.now();
      changed = true;
    } else if (a.category === 'bad' && !isSmoking(a) && !a.archived) {
      a.archived = true;
      a.archivedAt = a.updatedAt = Date.now();
      changed = true;
    }
  }
  if (Array.isArray(data.pendingPriceChanges)) {
    const pending = data.pendingPriceChanges.filter((p) =>
      !data.activities.some((a) => a.id === p.id && isSmoking(a)));
    if (pending.length !== data.pendingPriceChanges.length) {
      data.pendingPriceChanges = pending;
      changed = true;
    }
  }
  return changed;
}
function freshState() {
  return {
    schemaVersion: 2,
    activities: structuredClone(starterActivities).map((a) => ({
      ...a,
      createdAt: Date.now(),
      priceHistory: [{ date: Date.now(), price: a.price, reason: 'Başlangıç fiyatı' }],
    })),
    logs: [],
    openingBalance: 0,
    activityReviews: {},
    priceHistory: [],
    priceMode: 'auto',
  };
}
function numberField(v, min = -1e12, max = 1e12) {
  if (
    !['number', 'string'].includes(typeof v) ||
    !String(v).trim() ||
    !Number.isFinite(+v) ||
    +v < min ||
    +v > max
  )
    throw Error('Geçersiz değer');
  return +v;
}
const stamp = (v) => numberField(v, 0, 8640000000000000);
const safeId = (id) =>
  typeof id === 'string' && /^[\w-]{1,180}$/.test(id) && !Object.hasOwn(Object.prototype, id);
function normalize(data) {
  if (data.restDays != null) {
    if (typeof data.restDays !== 'object' || Array.isArray(data.restDays)) throw Error('Dinlenme günleri');
    for (const [key, value] of Object.entries(data.restDays)) {
      if (!safeId(key) || !/_\d{4}-\d{2}-\d{2}$/.test(key) ||
          !Number.isSafeInteger(value) || Math.abs(value) > 8640000000000000) throw Error('Dinlenme günü');
    }
  }
  if (data.reflections != null) {
    if (typeof data.reflections !== 'object' || Array.isArray(data.reflections)) throw Error('Günlük notlar');
    for (const [day, note] of Object.entries(data.reflections)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !note || typeof note.text !== 'string' ||
          note.text.length > 500) throw Error('Günlük not');
      note.at = stamp(note.at);
    }
  }
  if (data.sleepImportStatus != null) {
    const s = data.sleepImportStatus;
    if (!s || !Array.isArray(s.days) || s.days.length > 1000 ||
        s.days.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)) || !s.counts) throw Error('Aktarım özeti');
    s.at = stamp(s.at);
    for (const key of ['new','update','same','protected'])
      s.counts[key] = numberField(s.counts[key] ?? 0, 0, 1000);
  }
  if (data.sleepImportError != null) {
    if (!data.sleepImportError || typeof data.sleepImportError.reason !== 'string') throw Error('Aktarım hatası');
    data.sleepImportError.at = stamp(data.sleepImportError.at);
    data.sleepImportError.reason = data.sleepImportError.reason.slice(0,200);
  }
  if (!Array.isArray(data?.activities) || !Array.isArray(data.logs)) throw Error('Eksik kayıtlar');
  if (data.sleepNights != null) {
    if (typeof data.sleepNights !== 'object' || Array.isArray(data.sleepNights)) throw Error('Uyku kayıtları');
    for (const [day, night] of Object.entries(data.sleepNights)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !night) throw Error('Uyku günü');
      night.start = stamp(night.start);
      night.end = stamp(night.end);
      night.minutes = numberField(night.minutes, 0, 1440);
      night.updatedAt = stamp(night.updatedAt ?? night.end);
      if (night.end <= night.start || night.end-night.start > 86400000 ||
          night.minutes > Math.ceil((night.end-night.start)/60000)) throw Error('Uyku aralığı');
      if (night.intervals != null) {
        if (!Array.isArray(night.intervals) || !night.intervals.length || night.intervals.length > 1000)
          throw Error('Uyku aralıkları');
        let last = -1, duration = 0;
        for (const pair of night.intervals) {
          if (!Array.isArray(pair) || pair.length !== 2) throw Error('Uyku aralığı');
          const [a,b] = pair.map(stamp);
          if (a <= last || b <= a || a < night.start || b > night.end) throw Error('Uyku aralığı');
          duration += b-a;
          last = b;
        }
        if (night.intervals[0][0] !== night.start || last !== night.end ||
            Math.round(duration/60000) !== night.minutes) throw Error('Uyku toplamı');
      }
    }
  }
  for (const key of ['createdAt', 'savedAt', 'revision'])
    if (data[key] != null) data[key] = stamp(data[key]);
  if (data.revision != null && (!Number.isSafeInteger(data.revision) || data.revision > 1e12))
    throw Error('Sürüm');
  for (const key of ['dark', 'fullWeeks', 'autoSleep', 'showObservation'])
    if (data[key] != null && typeof data[key] !== 'boolean') throw Error('Tercih');
  data.openingBalance = numberField(data.openingBalance ?? data.startingBalance ?? 0);
  data.priceMode = ['auto', 'off', 'confirm'].includes(data.priceMode) ? data.priceMode : 'auto';
  for (const field of ['deletedLogs', 'deletedActivities', 'activityReviews', 'checkins', 'closures']) {
    const obj = data[field] ?? {};
    if (typeof obj !== 'object' || Array.isArray(obj)) throw Error('Geçersiz tablo');
    data[field] = Object.fromEntries(
      Object.entries(obj).map(([k, v]) => {
        if (!safeId(k)) throw Error('Kimlik');
        return [k, stamp(v)];
      }),
    );
  }
  for (const field of ['reserve', 'goalAmount', 'debtLimit', 'lastBackup'])
    if (data[field] != null)
      data[field] = numberField(data[field], 0, field === 'lastBackup' ? 8640000000000000 : 1e12);
  data.goalName = String(data.goalName || '').slice(0, 60);
  if (!['strict', 'limited', 'free'].includes(data.debtMode)) data.debtMode = 'free';
  const ids = new Set();
  for (const a of data.activities) {
    if (!safeId(a.id)) throw Error('Kimlik');
    a.price = numberField(a.price, isSmoking(a) ? 0 : 0.01, 1e8);
    if (Math.abs(cents(a.price) - 100 * a.price) > 0.00001) throw Error('Fiyat hassasiyeti');
    if (a.target != null) a.target = numberField(a.target, 0);
    for (const k of ['repeatable', 'archived', 'favorite', 'targetPromptPending'])
      if (a[k] != null && typeof a[k] !== 'boolean') throw Error('Geçersiz tercih');
    if (a.difficulty && !['easy', 'normal', 'hard'].includes(a.difficulty)) throw Error('Zorluk');
    for (const key of ['createdAt', 'updatedAt', 'archivedAt', 'targetSnoozedUntil'])
      if (a[key] != null) a[key] = stamp(a[key]);
    for (const key of ['limit', 'cooldown', 'rank', 'originalPrice', 'suggestedTarget', 'targetStreak'])
      if (a[key] != null) a[key] = numberField(a[key], 0);
    a.group = String(a.group || '').slice(0, 40);
    a.icon = String(a.icon || '').slice(0, 20);
    if (a.lastPriceReview) {
      if (typeof a.lastPriceReview !== 'object') throw Error('İnceleme');
      a.lastPriceReview.date = stamp(a.lastPriceReview.date);
    }
  }
  for (const entries of [
    data.priceHistory,
    data.pendingPriceChanges,
    ...data.activities.flatMap((a) => [a.priceHistory, a.targetHistory]),
  ]) {
    if (entries == null) continue;
    if (!Array.isArray(entries)) throw Error('Geçmiş');
    for (const x of entries) {
      x.date = stamp(x.date);
      for (const key of ['from', 'to', 'price']) if (x[key] != null) x[key] = numberField(x[key], 0);
      if (
        entries === data.pendingPriceChanges &&
        (x.to < 0.01 ||
          x.to > 1e8 ||
          !safeId(x.id) ||
          !x.from ||
          !x.to ||
          Math.abs(cents(x.to) - cents(x.from)) * 100 > 8 * cents(x.from))
      )
        throw Error('Fiyat önerisi');
    }
  }
  for (const l of data.logs) {
    l.timestamp = stamp(l.timestamp);
    l.updatedAt = stamp(l.updatedAt ?? l.timestamp);
    l.amount = numberField(l.amount, 0);
    l.name = String(l.name || 'Eski kayıt');
    if (l.kind === 'balance-adjustment') {
      l.balanceDelta = numberField(l.balanceDelta);
      l.category = 'adjustment';
      l.type = 'adjustment';
      delete l.activityId;
      l.note = String(l.note || '');
    } else {
      l.quantity = numberField(l.quantity, Number.MIN_VALUE);
      if (l.type === 'count' && !Number.isInteger(l.quantity)) throw Error('Adet');
      if (l.dailyTarget != null) l.dailyTarget = numberField(l.dailyTarget, 0);
      if (l.unitPrice != null) l.unitPrice = numberField(l.unitPrice, 0);
    }
    l.id =
      l.id ||
      `legacy-${l.timestamp}-${l.activityId || l.kind || 'event'}-${l.quantity || l.amount}`.replaceAll(
        '.',
        '_',
      );
    if (typeof l.id === 'string' && l.id.startsWith('legacy-')) l.id = l.id.replaceAll('.', '_');
    if (!safeId(l.id) || ids.has(l.id)) throw Error('Hareket kimliği');
    ids.add(l.id);
  }
  if (
    !Number.isSafeInteger(
      data.logs.reduce(
        (s, l) => s + Math.abs(cents(signedValue(l))),
        Math.abs(cents(data.openingBalance)),
      ),
    )
  )
    throw Error('Toplam çok yüksek');
  return data;
}
function validateBackup(data) {
  normalize(data);
  const cats = ['good', 'bad', 'store'],
    types = ['minute', 'count', 'once'],
    periods = ['day', 'week', 'month'],
    idPattern = /^[A-Za-z0-9_-]{1,80}$/;
  if (
    !data ||
    !Array.isArray(data.activities) ||
    !Array.isArray(data.logs) ||
    (data.schemaVersion !== undefined && ![1, 2].includes(Number(data.schemaVersion)))
  )
    throw Error('invalid backup');
  const ids = new Set();
  for (const a of data.activities) {
    if (
      !a ||
      typeof a.name !== 'string' ||
      !a.name.trim() ||
      typeof a.id !== 'string' ||
      !idPattern.test(a.id) ||
      ids.has(a.id) ||
      !cats.includes(a.category) ||
      !types.includes(a.type) ||
      !Number.isFinite(Number(a.price)) ||
      (Number(a.price) <= 0 && !(isSmoking(a) && Number(a.price) === 0))
    )
      throw Error('invalid activity');
    ids.add(a.id);
    if (
      a.target !== null &&
      a.target !== undefined &&
      (!Number.isFinite(Number(a.target)) || Number(a.target) < 0)
    )
      throw Error('invalid target');
    if (a.targetPeriod && !periods.includes(a.targetPeriod)) a.targetPeriod = 'week';
  }
  for (const l of data.logs) {
    if (
      !l ||
      !Number.isFinite(Number(l.timestamp)) ||
      !Number.isFinite(Number(l.amount)) ||
      Number(l.amount) < 0
    )
      throw Error('invalid log');
    if (l.kind === 'balance-adjustment') {
      if (!Number.isFinite(Number(l.balanceDelta))) throw Error('invalid adjustment');
      continue;
    }
    if (
      typeof l.activityId !== 'string' ||
      !idPattern.test(l.activityId) ||
      !cats.includes(l.category) ||
      !types.includes(l.type) ||
      !Number.isFinite(Number(l.quantity)) ||
      Number(l.quantity) <= 0 ||
      (l.type === 'once' && Number(l.quantity) !== 1)
    )
      throw Error('invalid activity log');
  }
  return {
    ...data,
    logs: data.logs.map((l) => ({
      ...l,
      id: l.id || `legacy-${l.timestamp}-${l.activityId || l.kind || 'event'}-${l.quantity || l.amount}`,
    })),
    createdAt: Number(data.createdAt) || Date.now(),
    schemaVersion: 2,
    openingBalance: Number.isFinite(Number(data.openingBalance))
      ? Number(data.openingBalance)
      : Number(data.startingBalance) || 0,
    activities: data.activities.map((a) => ({
      ...a,
      icon: { '✦': '🌱', '⌁': '⚠️', '◉': '🛍️' }[a.icon] || a.icon,
      target:
        a.target === null || a.target === undefined || Number(a.target) === 0 ? null : Number(a.target),
      archived: !!a.archived,
      originalPrice: Number(a.originalPrice) || Number(a.priceHistory?.[0]?.price) || Number(a.price),
      priceHistory: Array.isArray(a.priceHistory) ? a.priceHistory : [],
    })),
    activityReviews:
      data.activityReviews && typeof data.activityReviews === 'object' ? data.activityReviews : {},
    priceHistory: Array.isArray(data.priceHistory) ? data.priceHistory : [],
  };
}
function backupBalance(data) {
  return coins(
    cents(data.openingBalance || 0) + data.logs.reduce((sum, l) => sum + cents(signedValue(l)), 0),
  );
}
function downloadBackup(data = state, suffix = '') {
  const payload = { ...data, schemaVersion: 2, createdAt: Date.now() },
    blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `rise-life-yedek${suffix}-${dayKey(Date.now())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
function downloadActivityBackup() {
  const payload = {
      format: 'rise-life-activity-backup',
      version: 1,
      createdAt: Date.now(),
      activities: state.activities.map((activity) => structuredClone(activity)),
    },
    blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `rise-life-aktiviteler-${dayKey(Date.now())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  toast(`${payload.activities.length} aktivite ayrı yedek olarak indirildi.`);
}
function validateActivityBackup(data) {
  if (
    !data ||
    data.format !== 'rise-life-activity-backup' ||
    Number(data.version) !== 1 ||
    !Array.isArray(data.activities)
  )
    throw Error('invalid activity backup');
  const normalized = validateBackup({
    schemaVersion: 2,
    activities: data.activities,
    logs: [],
    openingBalance: 0,
  });
  return { createdAt: Number(data.createdAt) || Date.now(), activities: normalized.activities };
}
function mergeActivityBackup(incoming) {
  const activities = new Map(state.activities.map((activity) => [activity.id, activity]));
  for (const next of incoming.activities) {
    const current = activities.get(next.id);
    if (!current) {
      activities.set(next.id, { ...next, createdAt: Date.now(), updatedAt: Date.now() });
      continue;
    }
    const combine = (a, b, key) =>
      [...(a || []), ...(b || [])]
        .filter(
          (row, index, all) =>
            all.findIndex(
              (other) =>
                other.date === row.date &&
                (key === 'price' ? other.price === row.price : other.to === row.to),
            ) === index,
        )
        .sort((x, y) => x.date - y.date);
    activities.set(next.id, {
      ...current,
      ...next,
      createdAt: current.createdAt || Date.now(),
      updatedAt: Date.now(),
      priceHistory: combine(current.priceHistory, next.priceHistory, 'price'),
      targetHistory: combine(current.targetHistory, next.targetHistory, 'target'),
    });
  }
  state.activities = [...activities.values()];
}
function mergeBackup(incoming) {
  state.restDays = mergeRestDays(state.restDays, incoming.restDays);
  state.reflections ??= {};
  for (const [day, note] of Object.entries(incoming.reflections || {}))
    if (!state.reflections[day] || note.at > state.reflections[day].at) state.reflections[day] = note;
  if (incoming.sleepImportStatus?.at > (state.sleepImportStatus?.at || 0))
    state.sleepImportStatus = incoming.sleepImportStatus;
  state.sleepNights ??= {};
  for (const [day, night] of Object.entries(incoming.sleepNights || {})) {
    if (!state.sleepNights[day] || night.updatedAt > state.sleepNights[day].updatedAt)
      state.sleepNights[day] = night;
  }
  const activities = new Map(state.activities.map((a) => [a.id, a]));
  for (const next of incoming.activities) {
    const current = activities.get(next.id);
    if (!current) activities.set(next.id, next);
    else {
      const latest = (Number(next.updatedAt) || 0) > (Number(current.updatedAt) || 0) ? next : current;
      activities.set(next.id, {
        ...current,
        ...latest,
        priceHistory: [...(current.priceHistory || []), ...(next.priceHistory || [])]
          .filter((x, i, arr) => arr.findIndex((y) => y.date === x.date && y.price === x.price) === i)
          .sort((a, b) => a.date - b.date),
        targetHistory: [...(current.targetHistory || []), ...(next.targetHistory || [])]
          .filter((x, i, arr) => arr.findIndex((y) => y.date === x.date && y.to === x.to) === i)
          .sort((a, b) => a.date - b.date),
      });
    }
  }
  for (const field of ['deletedLogs', 'deletedActivities', 'closures', 'checkins']) {
    state[field] ??= {};
    for (const [id, time] of Object.entries(incoming[field] || {}))
      state[field][id] = Math.max(time, state[field][id] || 0);
  }
  const logs = new Map(state.logs.map((l) => [l.id, l]));
  for (const l of incoming.logs) {
    const prev = logs.get(l.id);
    if (!prev || l.updatedAt > (prev.updatedAt ?? prev.timestamp)) logs.set(l.id, l);
  }
  state.logs = [...logs.values()]
    .filter((l) => !state.deletedLogs[l.id] || state.deletedLogs[l.id] < (l.updatedAt ?? l.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);
  state.activities = [...activities.values()].filter(
    (a) =>
      !state.deletedActivities[a.id] ||
      state.deletedActivities[a.id] < (a.updatedAt || a.createdAt || 0),
  );
  state.priceHistory = [...state.priceHistory, ...incoming.priceHistory]
    .filter(
      (x, i, arr) =>
        arr.findIndex(
          (y) => y.id === x.id && y.date === x.date && y.from === x.from && y.to === x.to,
        ) === i,
    )
    .sort((a, b) => a.date - b.date);
  for (const [id, date] of Object.entries(incoming.activityReviews || {}))
    state.activityReviews[id] = Math.max(Number(state.activityReviews[id]) || 0, Number(date) || 0);
  state.openingBalance = Number(state.openingBalance) || 0;
  state.schemaVersion = 2;
}
