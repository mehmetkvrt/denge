const el = (id) => document.getElementById(id);
function fillRules(a) {
  for (const key of ['limit', 'cooldown', 'group']) el(key).value = a[key] || '';
  el('difficulty').value = a.difficulty || 'normal';
  el('repeatable').checked = !!a.repeatable;
}
function readRules(a) {
  for (const key of ['limit', 'cooldown']) a[key] = Number(el(key).value);
  a.group = el('group').value.trim();
  a.difficulty = el('difficulty').value;
  a.repeatable = el('repeatable').checked;
}
function preferences() {
  for (const key of ['debtMode', 'debtLimit', 'goalAmount', 'reserve', 'goalName'])
    el(key).value = state[key] ?? (key === 'debtMode' ? 'free' : '');
  for (const key of ['dark', 'fullWeeks']) el(key).checked = !!state[key];
  el('backupAge').textContent = state.lastBackup
    ? 'Son indirme isteği · ' + new Date(state.lastBackup).toLocaleDateString('tr-TR')
    : 'Henüz yedek indirmedin.';
}
el('prefs').onsubmit = (e) => {
  e.preventDefault();
  const reserve = +el('reserve').value;
  if (reserve > +el('goalAmount').value || reserve > Math.max(0, balanceNow(), state.reserve || 0)) {
    toast('Ayırdığın miktar hedefi veya bakiyeyi aşamaz.');
    return;
  }
  for (const key of ['goalAmount', 'reserve', 'debtLimit']) state[key] = +el(key).value;
  for (const key of ['goalName', 'debtMode']) state[key] = el(key).value;
  for (const key of ['dark', 'fullWeeks']) state[key] = el(key).checked;
  save();
  render();
  toast('Tercihler kaydedildi.');
};
function equivalent(a) {
  const ref = state.activities.find((x) => x.category === 'good' && !x.archived && x.type === 'minute');
  return (
    (ref ? money(a.price / ref.price) + ' dk ' + ref.name : '') +
    (a.cooldown ? ' · ' + a.cooldown + ' sa bekleme' : '')
  );
}
function durationPicker(input) {
  const row = document.createElement('div');
  row.className = 'form-two';
  row.innerHTML = '<label>Saat<select></select></label><label>Dakika<select></select></label>';
  const [h, m] = row.querySelectorAll('select');
  for (let i = 0; i < 60; i++) {
    if (i < 25) h.add(new Option(i, i));
    m.add(new Option(i, i));
  }
  row.onchange = () => {
    input.value = +h.value * 60 + +m.value;
    updateRecordTotal();
  };
  input.oninput = () => {
    const q = parseDuration(input.value);
    h.value = Math.floor(q / 60);
    m.value = q % 60;
  };
  input.parentElement.after(row);
}
function totals(logs) {
  const income = sumCoins(
    logs.filter((l) => l.category === 'good'),
    (l) => l.amount,
  );
  const cost = sumCoins(logs.filter(isExpense), (l) => l.amount);
  return (
    'Gelir +' +
    money(income) +
    ' · Gider −' +
    money(cost) +
    ' · Net ' +
    formatSigned(coins(cents(income) - cents(cost)))
  );
}
function dashboard() {
  const day = dayKey(Date.now()),
    today = daysIndex.get(day) || [],
    week = state.logs.filter((l) => l.timestamp >= weekStart());
  el('balanceTrend').textContent = 'Bugün ' + formatSigned(sumCoins(today, signedValue));
  const avoid = state.activities.filter(
    (a) => !a.archived && a.category === 'bad' && !today.some((l) => l.activityId === a.id),
  );
  const saved = state.goalAmount
    ? '<p>' +
      esc(state.goalName || 'Birikim') +
      ' · ' +
      money(state.reserve || 0) +
      ' / ' +
      money(state.goalAmount) +
      ' coin</p><progress max="' +
      state.goalAmount +
      '" value="' +
      (state.reserve || 0) +
      '"></progress>'
    : '';
  const tasks = state.activities.filter((a) => !a.archived && daily(a));
  const goals = state.activities.filter(
    (a) => !a.archived && a.category === 'good' && a.target && a.targetPeriod === 'day',
  );
  const done = goals.filter(
    (a) => today.filter((l) => l.activityId === a.id).reduce((s, l) => s + l.quantity, 0) >= a.target,
  ).length;
  const open = document.querySelector('#dailySummary details')?.open;
  el('dailySummary').innerHTML =
    `<article class="panel digest"><div class="split"><h2>Bu hafta</h2><button class="text-btn" data-goto="stats">Rapor ↗</button></div>
 <p>${totals(week)}</p>
 ${
   tasks.length
     ? '<div class="dailyTasks"><b>Bugünkü görevler</b>' +
       tasks
         .slice(0, 4)
         .map((a) => {
           const done = today.some((l) => l.activityId === a.id);
           return (
             '<button data-todo-done="' +
             a.id +
             '" ' +
             (done ? 'disabled' : '') +
             '><span>' +
             (done ? '✓ ' : '○ ') +
             esc(a.name) +
             '</span><strong>' +
             (done ? 'Tamamlandı' : '+' + money(a.price)) +
             '</strong></button>'
           );
         })
         .join('') +
       '</div>'
     : ''
 }${goals.length ? '<p>Günlük hedefler · ' + done + ' / ' + goals.length + '</p>' : ''}${saved}
 <details><summary>Gün sonu · ${state.closures?.[day] ? 'Onaylandı' : 'Günü değerlendir'}</summary>
 <p>${totals(today)}</p>${avoid.map((a) => '<button class="secondary-btn" data-avoid="' + a.id + '">' + (state.checkins?.[a.id + '_' + day] ? '✓ Onayı kaldır' : 'Bugün uzak durdum') + ' · ' + esc(a.name) + '</button>').join('')}
 <button class="primary-btn" id="closeDay">${state.closures?.[day] ? 'Onayı geri al' : 'Günü onayla'}</button></details>
 ${!state.lastBackup || Date.now() - state.lastBackup > 7 * 86400000 ? '<button class="text-btn" data-goto="settings">Haftalık JSON yedeğini al ↗</button>' : ''}</article>`;
  if (open) document.querySelector('#dailySummary details').open = true;
  el('closeDay').onclick = () => {
    state.closures ??= {};
    state.closures[day] = state.closures[day] ? 0 : Date.now();
    save();
    render();
  };
  for (const b of el('dailySummary').querySelectorAll('[data-avoid]'))
    b.onclick = () => {
      const key = b.dataset.avoid + '_' + day;
      state.checkins ??= {};
      if (state.checkins[key]) delete state.checkins[key];
      else state.checkins[key] = Date.now();
      save();
      render();
    };
}
function reorder(id, before) {
  const ids = [...document.querySelectorAll('[data-order]')].map((n) => n.dataset.order);
  const i = ids.indexOf(id);
  if (i < 0 || before === id) return;
  ids.splice(i, 1);
  ids.splice(before ? ids.indexOf(before) : Math.max(i - 1, 0), 0, id);
  ids.forEach((key, rank) =>
    Object.assign(
      state.activities.find((a) => a.id === key),
      { rank, updatedAt: Date.now() },
    ),
  );
  save();
  render();
}
el('quickList').onclick = (e) => {
  if (e.target.dataset.lift) reorder(e.target.dataset.lift);
};
el('quickList').ondragstart = (e) => e.dataTransfer.setData('text/plain', e.target.dataset.order);
el('quickList').ondragover = (e) => e.preventDefault();
el('quickList').ondrop = (e) => {
  e.preventDefault();
  reorder(e.dataTransfer.getData('text/plain'), e.target.closest('[data-order]')?.dataset.order);
};
function reports() {
  const now = Date.now(),
    recent = state.logs.filter(
      (l) => l.timestamp > now - 30 * 86400000 && l.kind !== 'balance-adjustment',
    );
  const { income, expenses } = economySnapshot();
  const week = weekStart();
  const groups = new Map();
  let weight = 0,
    count = 0;
  for (const l of recent) {
    if (l.category === 'good') groups.set(l.name, (groups.get(l.name) || 0) + cents(l.amount));
    const a = state.activities.find((x) => x.id === l.activityId);
    if (a) {
      weight += a.price / a.originalPrice;
      count++;
    }
  }
  const top = [...groups].sort((a, b) => b[1] - a[1])[0];
  const tiles = [];
  for (let i = 34; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    const n = (daysIndex.get(key) || []).filter((l) => l.category === 'good').length;
    tiles.push(
      `<button style="--tone:${Math.min(4, n)}" data-date="${key}" title="${key} · ${n} kayıt" aria-label="${key} · ${n} iyi alışkanlık">${d.getDate()}</button>`,
    );
  }
  el('reports').innerHTML =
    `<article class="panel digest"><p class="eyebrow">HAFTALIK DEĞERLENDİRME</p><h2>Bu hafta</h2>
 <p>${totals(state.logs.filter((l) => l.timestamp >= week))}</p>
 <p>Geçen hafta · ${totals(state.logs.filter((l) => l.timestamp >= week - 604800000 && l.timestamp < week))}</p>
 <h3>Son 35 gün</h3><div class="heat">${tiles.join('')}</div><small>Koyu günlerde daha fazla iyi alışkanlık kaydı var. Bir gün seçerek hareketlerini incele.</small>
 <p>${xpTotal() >= 100 ? '🏅 100 XP · ' : ''}${daysIndex.size >= 7 ? '🏆 7 aktif gün · ' : ''}${Object.values(state.closures || {}).filter(Boolean).length} gün onaylandı</p>
 </article>
 <article class="panel digest"><p class="eyebrow">SON 30 GÜN</p><h2>Satın alma gücü</h2>
 <p>Günlük ortalama gelir ${money(income / 30)} · gider ${money(expenses / 30)}</p>
 <p>Harcama oranı ${income ? '%' + money((100 * expenses) / income) : '—'} · Kullanıma göre fiyat endeksi ${count ? money((weight / count) * 100) : '—'}</p>
 <p>${top && income ? 'En büyük gelir · ' + esc(top[0]) + ' (%' + money(top[1] / income) + ')' : ''}</p>
 <p>Kullanılabilir bakiye · ${money(available())} coin</p>
 <label>Gider fiyatlarını değiştirerek 30 gün sonrasını dene<input type="range" min="-30" max="30" value="0" id="scenario"></label><output id="forecast"></output>
 <small>Son 30 günün miktarları ve gelirleri aynı kalırsa. Fiyatlarını değiştirmez.</small></article>`;
  el('scenario').oninput = () => {
    const pct = +el('scenario').value;
    el('forecast').textContent =
      'Gider %' +
      pct +
      ' → tahmini bakiye ' +
      money(balanceNow() + income - expenses * (1 + pct / 100)) +
      ' coin';
  };
  el('scenario').oninput();
  for (const b of el('reports').querySelectorAll('[data-date]'))
    b.onclick = () => {
      el('historyDate').value = b.dataset.date;
      el('historyQuery').value = '';
      switchPage('history');
    };
}
