// Require timezone-aware dates so imports mean the same thing on every device.
function sleepTimestamp(value) {
  if (typeof value !== 'string') return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!m) return NaN;
  const [, y, month, day, hour, minute, second, zone, zh, zm] = m;
  const days = new Date(Date.UTC(+y, +month, 0)).getUTCDate();
  if (+month < 1 || +month > 12 || +day < 1 || +day > days ||
      +hour > 23 || +minute > 59 || +second > 59 ||
      (zone !== 'Z' && (+zh > 14 || +zm > 59 || (+zh === 14 && +zm !== 0)))) return NaN;
  return Date.parse(value);
}
function sleepWeek(nights, now = Date.now()) {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - 6);
  const rows = Object.values(nights || {})
    .filter(n => n && Number.isFinite(n.end) && Number.isFinite(n.minutes) &&
      n.end >= cutoff.getTime() && n.end <= now + 60000)
    .sort((a, b) => b.end - a.end);
  return {rows, average: rows.length ? Math.round(rows.reduce((s, n) => s + n.minutes, 0) / rows.length) : null};
}
function sleepDuration(minutes) {
  return Math.floor(minutes / 60) + ' sa ' + (minutes % 60) + ' dk';
}
function homeSleepSummary(nights, now = Date.now()) {
  const rows = Object.values(nights || {}).filter(n => n && Number.isFinite(n.end) &&
    Number.isFinite(n.minutes) && n.minutes >= 0 && n.end <= now + 60000)
    .sort((a, b) => b.end - a.end);
  const latest = rows[0];
  if (!latest) return 'Henüz uyku kaydı yok. Uyku aktarımından ekleyebilirsin.';
  const label = dayKey(latest.end) === dayKey(now)
    ? 'Bugün' : 'Son kayıt · ' + new Date(latest.end).toLocaleDateString('tr-TR');
  return label + ' · ' + sleepDuration(latest.minutes);
}
function sleepPreviewText(night) {
  const previous = state.sleepNights?.[dayKey(night.end)];
  const description = 'Kaydedilecek gün · ' + new Date(night.end).toLocaleDateString('tr-TR') + '\n' +
    new Date(night.start).toLocaleString('tr-TR') + ' – ' +
    new Date(night.end).toLocaleString('tr-TR') + ' · ' + sleepDuration(night.minutes);
  return previous
    ? description + '\nBu günün mevcut kaydı ' + sleepDuration(previous.minutes) + '. Onaylarsan güncellenecek.'
    : description;
}
// Clipboard imports are intended for the current wake-up day. File imports can
// still be used deliberately for historical nights.
function isTodaySleep(night, now = Date.now()) {
  return dayKey(night.end) === dayKey(now);
}
function checkClipboardSleepDay(night, now = Date.now()) {
  if (!isTodaySleep(night, now)) {
    const date = new Date(night.end).toLocaleDateString('tr-TR');
    throw Error('Panodaki uyku ' + date + ' gününe ait. Kestirmeyi yeniden çalıştır ve son uyku bitiş tarihini kontrol et.');
  }
}
function renderSleepWeek() {
  const summary = document.getElementById('sleepWeekSummary');
  const list = document.getElementById('sleepWeekRows');
  if (!summary || !list) return;
  const {rows, average} = sleepWeek(state.sleepNights);
  summary.textContent = rows.length
    ? rows.length + '/7 gün kayıtlı · Ortalama ' + sleepDuration(average)
    : 'Son 7 günde uyku kaydı yok. Ayarlar’dan uyku dosyası aktarabilirsin.';
  list.replaceChildren();
  for (const night of rows) {
    const row = document.createElement('div');
    row.className = 'history-row';
    const date = new Date(night.end).toLocaleDateString('tr-TR');
    const time = value => new Date(value).toLocaleTimeString('tr-TR', {hour:'2-digit', minute:'2-digit'});
    row.textContent = date + ' · ' + time(night.start) + '–' + time(night.end) + ' · ' + sleepDuration(night.minutes);
    list.append(row);
  }
}
function mergeSleepIntervals(intervals) {
  const merged = [];
  for (const [a,b] of intervals.slice().sort((x,y) => x[0]-y[0])) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1],b);
    else merged.push([a,b]);
  }
  return merged;
}
function sleepFromIntervals(intervals) {
  const merged = mergeSleepIntervals(intervals);
  return {start:merged[0][0], end:merged.at(-1)[1],
    minutes:Math.round(merged.reduce((s,[a,b])=>s+b-a,0)/60000), intervals:merged};
}
// Separate sleep episodes at gaps longer than three hours. Assign each
// episode to its final wake-up date in the device's local timezone.
function parseSleepBatch(raw) {
  const data = JSON.parse(raw);
  if (data.format !== 'rise-life-sleep-v1' || !Array.isArray(data.samples) ||
      !data.samples.length || data.samples.length > 1000)
    throw Error('Geçersiz uyku dosyası');
  const samples = data.samples.map(({ start, end }) => {
    const a = sleepTimestamp(start), b = sleepTimestamp(end);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || b > Date.now() + 60000)
      throw Error('Geçersiz uyku aralığı');
    return [a,b];
  }).sort((a,b) => a[0]-b[0]);
  const merged = mergeSleepIntervals(samples);
  const episodes = [];
  for (const interval of merged) {
    const episode = episodes.at(-1);
    if (episode && interval[0] - episode.at(-1)[1] <= 3*3600000) episode.push(interval);
    else episodes.push([interval]);
  }
  const days = new Map();
  for (const episode of episodes) {
    const key = dayKey(episode.at(-1)[1]);
    days.set(key, [...(days.get(key) || []), ...episode]);
  }
  const nights = [...days.values()].map(sleepFromIntervals).sort((a,b)=>b.end-a.end);
  if (nights.some(n => n.end-n.start > 86400000 || n.minutes > 1440))
    throw Error('Uyku günü aralığı çok uzun');
  return nights;
}
// Compatibility helper for single-night callers.
function parseSleepImport(raw) {
  const nights = parseSleepBatch(raw);
  if (nights.length !== 1) throw Error('Birden fazla uyku günü');
  return nights[0];
}
function planSleepBatch(nights, existing = {}) {
  return nights.map(night => {
    const key = dayKey(night.end), previous = existing[key];
    if (!previous) return {key, night, status:'new'};
    if (Array.isArray(previous.intervals)) {
      const combined = sleepFromIntervals([...previous.intervals, ...night.intervals]);
      if (combined.end-combined.start > 86400000 || combined.minutes > 1440)
        return {key, night:previous, status:'protected'};
      const unchanged = JSON.stringify(combined.intervals) === JSON.stringify(previous.intervals);
      return {key, night:combined, status:unchanged ? 'same' : 'update'};
    }
    // Legacy summaries lack individual intervals. Only replace when the
    // incoming data fully covers the old summary and is at least as complete.
    if (night.start <= previous.start && night.end >= previous.end &&
        night.minutes >= previous.minutes) {
      if (night.start === previous.start && night.end === previous.end && night.minutes === previous.minutes)
        return {key, night, status:'same'};
      return {key, night, status:'update'};
    }
    return {key, night:previous, status:'protected'};
  });
}
function sleepBatchPreview(plan) {
  const labels = {new:'Yeni', update:'Güncellenecek', same:'Zaten kayıtlı', protected:'Eski özet korundu'};
  return plan.map(item => new Date(item.night.end).toLocaleDateString('tr-TR') +
    ' · ' + sleepDuration(item.night.minutes) + ' · ' + labels[item.status]).join('\n');
}
function persistSleepBatch(plan) {
  state.sleepNights ??= {};
  let changed = 0;
  for (const {key, night, status} of plan) {
    if (status !== 'new' && status !== 'update') continue;
    state.sleepNights[key] = {...night, updatedAt:Date.now()};
    changed++;
  }
  const counts = {new:0, update:0, same:0, protected:0};
  for (const item of plan) counts[item.status]++;
  state.sleepImportStatus = {at:Date.now(), days:plan.map(x => x.key).sort(), counts};
  delete state.sleepImportError;
  save();
  pendingSleep = null;
  return changed;
}

let pendingSleep;
document.getElementById('autoSleep').onchange = event => {
  if (!ready || blocked) return;
  state.autoSleep = event.target.checked;
  save();
};
// URL fragments stay in the browser and are removed before processing.
let sleepFragment = location.hash.startsWith('#sleep=') ? location.hash.slice(7) : null;
if (sleepFragment !== null) history.replaceState(null, '', location.pathname + location.search);
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#sleep=')) return;
  sleepFragment = location.hash.slice(7);
  history.replaceState(null, '', location.pathname + location.search);
  receiveSleepFragment();
});
function receiveSleepFragment() {
  if (sleepFragment === null || !ready || blocked) return;
  const fragment = sleepFragment;
  sleepFragment = null;
  try {
    if (fragment.length > 100000) throw Error('Veri çok büyük');
    const nights = parseSleepBatch(decodeURIComponent(fragment));
    if (Date.now()-nights[0].end > 48*3600000) throw Error('Eski kayıt');
    pendingSleep = planSleepBatch(nights, state.sleepNights);
    if (state.autoSleep) {
      const changed = persistSleepBatch(pendingSleep);
      render();
      if (!changed) toast('Mevcut uyku kaydı korundu. Ayrıntılar Ayarlar bölümünde.');
    }
    else {
      document.getElementById('sleepPreview').textContent = sleepBatchPreview(pendingSleep);
      document.getElementById('sleepDialog').showModal();
    }
  } catch {
    pendingSleep = null;
    state.sleepImportError = {at:Date.now(), reason:'Bağlantı geçersiz veya 48 saatten eski.'};
    save(); render();
    toast('Uyku bağlantısı geçersiz. Kestirmeyi tekrar çalıştır.');
  }
}
// A delayed or incomplete export must not replace a more complete night.
function canUpdateSleepAutomatically(night) {
  const previous = state.sleepNights?.[dayKey(night.end)];
  if (!previous) return true;
  return night.start <= previous.start && night.end >= previous.end &&
    night.minutes >= previous.minutes &&
    (night.start < previous.start || night.end > previous.end || night.minutes > previous.minutes);
}
function persistSleep(night) {
  state.sleepNights ??= {};
  const key = dayKey(night.end);
  state.sleepNights[key] = {...night, updatedAt:Date.now()};
  save();
  pendingSleep = null;
}
document.getElementById('sleepFile').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 1000000) throw Error('Dosya çok büyük');
    pendingSleep = planSleepBatch(parseSleepBatch(await file.text()), state.sleepNights);
    document.getElementById('sleepPreview').textContent = sleepBatchPreview(pendingSleep);
    document.getElementById('sleepDialog').showModal();
  } catch {
    pendingSleep = null;
    toast('Uyku dosyası okunamadı. Kestirme biçimini kontrol et.');
  }
  event.target.value = '';
});
function previewSleepPaste(raw) {
  if (blocked || !ready) return;
  pendingSleep = null;
  if (typeof raw !== 'string' || raw.length > 1000000) throw Error('Geçersiz metin');
  const nights = parseSleepBatch(raw);
  if (Date.now()-nights[0].end > 48*3600000) throw Error('Panodaki uyku kaydı 48 saatten eski. Dosya aktarımını kullan.');
  pendingSleep = planSleepBatch(nights, state.sleepNights);
  document.getElementById('sleepPreview').textContent = sleepBatchPreview(pendingSleep);
  document.getElementById('sleepDialog').showModal();
}
document.getElementById('pasteSleep').onclick = async () => {
  if (blocked || !ready) return;
  const fallback = document.getElementById('sleepPasteFallback');
  try {
    if (!navigator.clipboard?.readText) throw Error('Pano erişimi yok');
    previewSleepPaste(await navigator.clipboard.readText());
    fallback.hidden = true;
    document.getElementById('sleepPasteText').value = '';
  } catch (error) {
    fallback.hidden = false;
    document.getElementById('sleepPasteStatus').textContent = error.message?.startsWith('Panodaki uyku ')
      ? error.message : 'Pano okunamadı veya uyku verisi geçersiz. Metni aşağıya yapıştırabilirsin.';
  }
};
document.getElementById('confirmSleepPaste').onclick = () => {
  try {
    previewSleepPaste(document.getElementById('sleepPasteText').value);
    document.getElementById('sleepPasteText').value = '';
    document.getElementById('sleepPasteFallback').hidden = true;
  } catch (error) {
    document.getElementById('sleepPasteStatus').textContent = error.message?.startsWith('Panodaki uyku ')
      ? error.message : 'Uyku metni geçersiz. Kestirmenin JSON çıktısını kontrol et.';
  }
};
document.getElementById('saveSleep').onclick = () => {
  if (!pendingSleep || blocked) return;
  const changed = persistSleepBatch(pendingSleep);
  document.getElementById('sleepDialog').close();
  render();
  toast(changed ? changed + ' uyku günü kaydedildi.' : 'Yeni uyku kaydı yok.');
};
document.getElementById('cancelSleep').onclick = () => {
  pendingSleep = null;
  document.getElementById('sleepDialog').close();
};
document.getElementById('sleepDialog').addEventListener('cancel', () => {
  pendingSleep = null;
});
