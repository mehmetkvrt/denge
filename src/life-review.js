// Calendar helpers use local dates for display and UTC date keys for day arithmetic.
function shiftDayKey(key, delta) {
  const d = new Date(key + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
function restKey(id, day) { return id + '_' + day; }
function isRestDay(restDays, id, day) { return (restDays?.[restKey(id, day)] || 0) > 0; }
function setRestDayValue(restDays, id, day, active, now = Date.now()) {
  return {...restDays, [restKey(id, day)]: active ? now : -now};
}
function mergeRestDays(current = {}, incoming = {}) {
  const result = {...current};
  for (const [key, value] of Object.entries(incoming))
    if (Math.abs(value) > Math.abs(result[key] || 0)) result[key] = value;
  return result;
}
function restBetween(restDays, id, earlier, later) {
  let day = shiftDayKey(earlier, 1), count = 0;
  while (day < later && count++ < 3660) {
    if (!isRestDay(restDays, id, day)) return false;
    day = shiftDayKey(day, 1);
  }
  return day === later;
}
function reviewPeriod(logs, nights, activities, restDays, endDay) {
  const startDay = shiftDayKey(endDay, -6);
  const rows = logs.filter(l => l.category === 'good' && l.kind !== 'balance-adjustment' &&
    dayKey(l.timestamp) >= startDay && dayKey(l.timestamp) <= endDay);
  const sleep = Object.entries(nights || {}).filter(([day,n]) => day >= startDay &&
    day <= endDay && Number.isFinite(n.minutes));
  const activeDays = new Set(rows.map(l => dayKey(l.timestamp))).size;
  const minutes = rows.filter(l => l.type === 'minute').reduce((s,l) => s + l.quantity, 0);
  const goals = activities.filter(a => a.category === 'good' && !a.archived && a.target > 0)
    .map(a => {
      const relevant = rows.filter(l => l.activityId === a.id);
      const plannedRest = Array.from({length:7}, (_,i) => shiftDayKey(startDay,i))
        .filter(d => isRestDay(restDays,a.id,d) && !relevant.some(l => dayKey(l.timestamp) === d)).length;
      const target = a.target * (a.targetPeriod === 'day' ? 7 - plannedRest :
        a.targetPeriod === 'month' ? 7 / 30 : 1);
      return {id:a.id, name:a.name, quantity:relevant.reduce((s,l)=>s+l.quantity,0),
        target, type:a.type, plannedRest};
    });
  return {startDay, endDay, activeDays, minutes, sleepDays:sleep.length,
    sleepAverage:sleep.length ? Math.round(sleep.reduce((s,[,n])=>s+n.minutes,0)/sleep.length) : null,
    goals};
}
function weeklyLifeReview(logs, nights, activities, restDays, now = Date.now()) {
  const today = dayKey(now);
  return {current:reviewPeriod(logs,nights,activities,restDays,today),
    previous:reviewPeriod(logs,nights,activities,restDays,shiftDayKey(today,-7))};
}
function sleepActivityObservation(logs, nights, today) {
  const start = shiftDayKey(today,-13), pairs = [];
  for (const [day, night] of Object.entries(nights || {})) {
    if (day < start || day > today || !Number.isFinite(night.minutes)) continue;
    const rows = logs.filter(l => l.category === 'good' && l.type === 'minute' &&
      l.kind !== 'balance-adjustment' && dayKey(l.timestamp) === day);
    if (rows.length) pairs.push({sleep:night.minutes, work:rows.reduce((s,l)=>s+l.quantity,0)});
  }
  if (pairs.length < 5) return null;
  const median = pairs.map(p=>p.sleep).sort((a,b)=>a-b)[Math.floor(pairs.length/2)];
  const low = pairs.filter(p=>p.sleep < median), high = pairs.filter(p=>p.sleep >= median);
  if (low.length < 2 || high.length < 2) return null;
  const avg = group => Math.round(group.reduce((s,p)=>s+p.work,0)/group.length);
  return {low:avg(low), high:avg(high), lowDays:low.length, highDays:high.length, median};
}
function renderLifeReview() {
  const box = document.getElementById('lifeReview');
  if (!box) return;
  const {current:c, previous:p} = weeklyLifeReview(state.logs,state.sleepNights,state.activities,state.restDays);
  const observation = sleepActivityObservation(state.logs,state.sleepNights,c.endDay);
  const sleep = n => n.sleepAverage == null ? 'Kayıt yok' : sleepDuration(n.sleepAverage) + ' · ' + n.sleepDays + ' gün';
  const delta = c.sleepAverage != null && p.sleepAverage != null && c.sleepDays >= 3 && p.sleepDays >= 3
    ? ' · Önceki döneme göre ' + (c.sleepAverage >= p.sleepAverage ? '+' : '') + (c.sleepAverage-p.sleepAverage) + ' dk'
    : ' · Karşılaştırma için her dönemde en az 3 uyku günü gerekli';
  box.innerHTML = `<div class="insight-grid">
    <div><small>Aktif gün</small><strong>${c.activeDays}/7</strong><span>Önceki 7 gün · ${p.activeDays}/7</span></div>
    <div><small>Çalışma ve etkinlik süresi</small><strong>${sleepDuration(Math.round(c.minutes))}</strong><span>Önceki 7 gün · ${sleepDuration(Math.round(p.minutes))}</span></div>
    <div><small>Ortalama uyku</small><strong>${sleep(c)}</strong><span>Önceki dönem · ${sleep(p)}${delta}</span></div>
    </div><p class="form-note">Son 7 takvim günü. Uyku ortalaması yalnız kayıtlı günlerden hesaplanır. Süre, dakikalık iyi alışkanlıkların toplamıdır.</p>
    <h3>Hedefler</h3>${c.goals.length ? c.goals.map(g => `<div class="review-goal"><span>${esc(g.name)}</span><b>${money(g.quantity)} / ${money(Math.round(g.target*100)/100)} ${g.type === 'minute' ? 'dk' : 'adet'}</b></div>`).join('') : '<p class="muted-copy">Hedef tanımlı alışkanlık yok.</p>'}
    <p class="form-note">Hedefler güncel ayarlardan hesaplanır. Günlük hedeflerde planlı dinlenme günleri çıkarılır.</p>
    <label class="observation-toggle"><input type="checkbox" id="showObservation" ${state.showObservation ? 'checked' : ''}> Uyku ve etkinlik gözlemini göster</label>
    ${state.showObservation ? `<details class="observation"><summary>Uyku ve etkinlik gözlemi · isteğe bağlı</summary>
    <p>${observation ? 'Son 14 günde, '+observation.median+' dk altı uyku olan '+observation.lowDays+' günde ortalama '+observation.low+' dk; diğer '+observation.highDays+' günde '+observation.high+' dk etkinlik kaydedildi.' : 'Karşılaştırma için en az 5 ortak kayıt günü ve her grupta en az 2 gün gerekli.'}</p>
    <p class="form-note">Yalnız kayıtlı günler kullanılır. Bu gözlem neden-sonuç ilişkisi göstermez.</p></details>` : ''}`;
  document.getElementById('showObservation').onchange = event => {
    if (blocked) return;
    state.showObservation = event.target.checked;
    save(); renderLifeReview();
  };
}
function priceScenario(logs, activities, proposals, since) {
  const byId = new Map(activities.map(a => [a.id,a]));
  const changes = [];
  for (const p of proposals || []) {
    const a = byId.get(p.id);
    if (!a || a.archived || isSmoking(a) || !Number.isFinite(p.to) || p.to < 0 || p.to === a.price) continue;
    const quantity = logs.filter(l => l.activityId === a.id && l.timestamp >= since &&
      l.kind !== 'balance-adjustment').reduce((s,l)=>s+l.quantity,0);
    const sign = a.category === 'good' ? 1 : -1;
    changes.push({name:a.name, quantity, from:a.price, to:p.to,
      delta:sign * quantity * (p.to-a.price)});
  }
  return changes;
}
function renderPriceScenario() {
  const box = document.getElementById('priceScenario');
  if (!box) return;
  const changes = priceScenario(state.logs,state.activities,state.pendingPriceChanges,Date.now()-7*86400000);
  const baseline = state.activities.filter(a => a.category === 'good' && !a.archived && a.target > 0 &&
    a.price > 0 && !isSmoking(a)).map(a => {
      const rows = state.logs.filter(l => l.activityId === a.id && l.kind !== 'balance-adjustment' && l.timestamp >= Date.now()-7*86400000);
      const quantity = rows.reduce((s,l)=>s+l.quantity,0);
      const days = new Set(rows.map(l=>dayKey(l.timestamp))).size;
      const target = a.target * (a.targetPeriod === 'day' ? 7 : a.targetPeriod === 'month' ? 7/30 : 1);
      return days >= 2 && quantity < target*.8 ? quantity * (boundedPrice(a.price,.06)-a.price) : 0;
    }).reduce((s,n)=>s+n,0);
  box.innerHTML = (changes.length ? changes.map(x => `<div class="review-goal"><span>${esc(x.name)} · ${money(x.from)} → ${money(x.to)}</span><b>${formatSigned(x.delta)} coin</b></div>`).join('')
    : '<p class="muted-copy">Bekleyen fiyat önerisi yok.</p>') +
    `<p class="form-note">Hedef altında kalan iyi alışkanlıklara %6 artış senaryosu, son 7 günün aynı miktarında yaklaşık ${formatSigned(baseline)} ek coin üretirdi. Geçmiş hareketler değişmez.</p>`;
}
function toggleRestDay(id, chosenDay = dayKey(Date.now())) {
  const a = state.activities.find(x => x.id === id && x.category === 'good' && !x.archived);
  if (!a || blocked) return;
  const day = chosenDay;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
      new Date(day+'T12:00:00Z').toISOString().slice(0,10) !== day) return;
  if (day < dayKey(Date.now())) { toast('Geçmiş günlerin dinlenme planı değiştirilemez.'); return; }
  if ((logsFor(id) || []).some(l => l.kind !== 'balance-adjustment' && dayKey(l.timestamp) === day)) {
    toast('Bu gün için kayıt var. Dinlenme günü işaretlenmedi.');
    return;
  }
  const active = !isRestDay(state.restDays,id,day);
  state.restDays = setRestDayValue(state.restDays,id,day,active);
  save(); render();
  toast(active ? 'Dinlenme günü olarak işaretlendi.' : 'Dinlenme işareti kaldırıldı.');
}
