// IndexedDB serializes competing writes. Each transaction checks its starting revision.
let db,
  head = 0,
  rows = new Map(),
  blocked = false,
  ready = false,
  backupTimer;
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(DB_KEY) : null;
const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
function checksum(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function pack(value) {
  const json = JSON.stringify(value);
  return { json, hash: checksum(json) };
}
function unpack(box) {
  if (checksum(box.json) !== box.hash) throw Error('Kopya bozuk');
  return JSON.parse(box.json);
}
async function openDatabase() {
  const req = indexedDB.open('denge-local-v1', 2);
  req.onupgradeneeded = () => {
    for (const key of ['state', 'logs'])
      if (!req.result.objectStoreNames.contains(key)) req.result.createObjectStore(key);
  };
  req.onblocked = () => warning('Diğer RISE LIFE sekmelerini kapatıp yenile.');
  const result = await request(req);
  result.onversionchange = () => result.close();
  return result;
}
function warning(message, lock = false) {
  const el = document.getElementById('saveStatus');
  el.hidden = false;
  el.textContent = message;
  if (!lock) {
    const close = document.createElement('button');
    close.className = 'dismiss-warning';
    close.type = 'button';
    close.setAttribute('aria-label', 'Uyarıyı kapat');
    close.textContent = '×';
    close.onclick = () => { el.hidden = true; };
    el.append(close);
  }
  if (lock) {
    blocked = true;
    document.querySelector('.app-shell').inert = true;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    const button = document.createElement('button');
    button.textContent = 'Bellekteki veriyi indir';
    button.onclick = () => downloadBackup(state, '-kurtarma');
    el.append(button);
    const reload = document.createElement('button');
    reload.textContent = 'Yenile';
    reload.onclick = () => location.reload();
    el.append(reload);
  }
}
function localCopy() {
  if (!ready || blocked) return;
  try {
    const prior = localStorage.getItem(DB_KEY);
    if (prior) {
      try {
        const box = JSON.parse(prior);
        if (box.json && unpack(box).revision > state.revision) return;
      } catch {}
    }
    localStorage.setItem(DB_KEY, JSON.stringify(pack(state)));
  } catch {
    warning('İkinci yerel kopya yazılamadı. JSON yedeği al.');
  }
}
async function recover() {
  const candidates = [];
  let found = false;
  function read(make) {
    found = true;
    try {
      candidates.push(validateBackup(make()));
    } catch (e) {
      console.warn('Geçersiz kopya', e);
    }
  }
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw)
      read(() => {
        const x = JSON.parse(raw);
        return x.json ? unpack(x) : x;
      });
  } catch {
    warning('Tarayıcı kopyası okunamadı.');
  }
  try {
    db = await openDatabase();
  } catch (e) {
    if (candidates.length) state = candidates[0];
    throw e;
  }
  const tx = db.transaction(['state', 'logs']);
  const get = (k) => request(tx.objectStore('state').get(k));
  const [meta, prev, legacy, all, rev] = await Promise.all([
    get('meta'),
    get('previous'),
    get('current'),
    request(tx.objectStore('logs').getAll()),
    get('revision'),
  ]);
  head = rev || 0;
  const map = new Map(all.map((r) => [r.id, r]));
  function combine(box, table) {
    const { order, ...data } = unpack(box);
    return { ...data, logs: order.map((id) => unpack(table.get(id))) };
  }
  const before = candidates.length;
  if (meta) read(() => combine(meta, map));
  const primaryOK = candidates.length > before;
  const primary = primaryOK ? candidates.at(-1) : null;
  if (prev)
    read(() => {
      const old = new Map(map);
      for (const row of prev.undo) old.set(row.id, row);
      return combine(prev.meta, old);
    });
  if (!meta && legacy) read(() => (typeof legacy === 'string' ? JSON.parse(legacy) : legacy));
  if (!candidates.length && (found || head || all.length)) throw Error('Sağlam kopya yok');
  candidates.sort(
    (a, b) =>
      (b.revision || 0) - (a.revision || 0) ||
      (b.savedAt || 0) - (a.savedAt || 0) ||
      Math.max(0, ...b.logs.slice(-20).map((l) => l.updatedAt)) -
        Math.max(0, ...a.logs.slice(-20).map((l) => l.updatedAt)) ||
      b.logs.length - a.logs.length,
  );
  state =
    primary && primary.revision === candidates[0]?.revision ? primary : candidates[0] || freshState();
  rows = map;
  if (primary && state === primary)
    for (const log of primary.logs) {
      const row = rows.get(log.id);
      if (row) {
        row.source = log;
        row.version = log.updatedAt;
      }
    }
  ready = true;
  if (!meta || state.revision !== head || !primaryOK) {
    if (found) warning('Sağlam yerel kopya yüklendi. JSON yedeği al.');
    save(false, true);
  } else {
    localCopy();
    reindex();
  }
}
function save(reset = false, repair = false) {
  if (!ready || blocked) return;
  reindex();
  const expected = head;
  state.revision = head = (repair ? Math.max(head, state.revision || 0) : head) + 1;
  state.savedAt = Date.now();
  const { logs, ...data } = state;
  const meta = pack({ ...data, order: logs.map((l) => l.id) });
  const next = new Map(),
    updates = [],
    undo = [];
  for (const log of logs) {
    const prior = rows.get(log.id);
    const row =
      prior?.source === log && prior?.version === log.updatedAt ? prior : { id: log.id, ...pack(log) };
    if (row !== prior) {
      updates.push(row);
      if (prior) undo.push({ id: prior.id, json: prior.json, hash: prior.hash });
    }
    next.set(log.id, { ...row, source: log, version: log.updatedAt });
  }
  const removed = [...rows.keys()].filter((id) => !next.has(id));
  for (const id of removed) {
    const r = rows.get(id);
    undo.push({ id, json: r.json, hash: r.hash });
  }
  rows = next;
  const tx = db.transaction(['state', 'logs'], 'readwrite'),
    s = tx.objectStore('state'),
    table = tx.objectStore('logs');
  let conflict = false;
  const revision = s.get('revision');
  revision.onsuccess = () => {
    if ((revision.result || 0) !== expected) {
      conflict = true;
      tx.abort();
      return;
    }
    const last = s.get('meta');
    last.onsuccess = () => {
      if (reset) {
        s.delete('previous');
        s.delete('current');
      } else if (last.result && !repair) s.put({ meta: last.result, undo }, 'previous');
      for (const id of removed) table.delete(id);
      for (const r of updates) table.put(r, r.id);
      s.put(meta, 'meta');
      s.put(data.revision, 'revision');
    };
  };
  tx.onabort = () => {
    if (!blocked)
      warning(
        conflict
          ? 'Başka bir sekme verileri değiştirdi. Kaydedilmeyen değişiklikleri indirip yenile.'
          : 'Kayıt başarısız. Bellekteki veriyi hemen indir.',
        true,
      );
  };
  tx.oncomplete = () => {
    if (reset) {
      try {
        localStorage.removeItem(DB_KEY);
      } catch {}
    }
    channel?.postMessage(data.revision);
    if (head === data.revision) {
      clearTimeout(backupTimer);
      if (reset) localCopy();
      else backupTimer = setTimeout(localCopy, 350);
    }
  };
}
if (channel)
  channel.onmessage = (e) => {
    if (ready && e.data > head && !blocked)
      warning('Başka sekmede yeni kayıt var. Devam etmek için yenile.', true);
  };
window.addEventListener('pagehide', () => {
  if (ready && !blocked && db) {
    const check = db.transaction('state').objectStore('state').get('revision');
    check.onsuccess = () => {
      if (check.result === head) localCopy();
    };
  }
});
