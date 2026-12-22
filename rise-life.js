/* RISE LIFE interface additions. Transaction history remains the single source of truth. */
(() => {
  const baseHome = window.renderHome,
    baseStats = window.renderStats;
  const $ = (id) => document.getElementById(id);
  const activeActivities = () => state.activities.filter((a) => !a.archived);
  const byActivityId = (id) => state.activities.find((a) => a.id === id);
  const useCount = (id) => logsFor(id).length;
  const todayKey = () => dayKey(Date.now());
  function applyCopy() {
    window.RISE_LIFE_APPLY_TEXTS?.(document.body);
  }
  const lifetimeEarned = xpTotal;
  function levelThreshold(level) {
    if (level < 2) return 0;
    let total = 0,
      step = 100;
    for (let current = 2; current <= level; current++) {
      total += step;
      step *= 1.01;
    }
    return total;
  }
  function levelProgress() {
    const total = xpTotal();
    let level = 1,
      start = 0,
      step = 100;
    while (start + step <= total) {
      level++;
      start += step;
      step *= 1.01;
    }
    return { total, level, next: start + step, pct: ((total - start) / step) * 100 };
  }
  function renderLevel() {
    const info = levelProgress();
    $('levelTitle').textContent = `Seviye ${info.level}`;
    $('lifetimeCoins').textContent = `${money(info.total)} XP`;
    $('levelProgressBar').style.width = `${info.pct}%`;
    $('levelPercent').textContent = `%${Math.floor(info.pct)}`;
    $('levelProgressText').textContent =
      `Sonraki seviye: ${money(info.next)} XP · ${money(Math.max(0, info.next - info.total))} XP kaldı`;
  }
  function activityStreak(activity) {
    if (activity.category === 'store') return 0;
    const days = new Set(
      logsFor(activity.id)
        .filter((log) => log.activityId === activity.id && log.kind !== 'balance-adjustment')
        .map((log) => dayKey(log.timestamp)),
    );
    if (activity.category === 'bad') {
      const used = new Set(days);
      days.clear();
      for (const key of Object.keys(state.checkins || {}))
        if (key.startsWith(activity.id + '_') && !used.has(key.slice(-10))) days.add(key.slice(-10));
    }
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    const resting = d => activity.category === 'good' && isRestDay(state.restDays, activity.id, dayKey(d));
    if (!days.has(dayKey(date)) && !resting(date)) {
      date.setDate(date.getDate() - 1);
      if (!days.has(dayKey(date)) && !resting(date)) return 0;
    }
    let daysInARow = 0;
    for (let i = 0; i < 3660 && (days.has(dayKey(date)) || resting(date)); i++) {
      if (days.has(dayKey(date))) daysInARow++;
      date.setDate(date.getDate() - 1);
    }
    return daysInARow;
  }
  function streakBadge(activity) {
    const days = activityStreak(activity);
    return activity.category === 'bad'
      ? days
        ? '<small class="activity-streak">🛡️ ' + days + ' gün uzak durdun</small>'
        : ''
      : days >= 3
        ? '<small class="activity-streak">🔥 ' + days + ' günlük seri</small>'
        : '';
  }
  function doneToday(activity) {
    return logsFor(activity.id).some(
      (log) => log.activityId === activity.id && dayKey(log.timestamp) === todayKey(),
    );
  }
  function activityIcon(activity) {
    return esc(activity.icon || { good: '🌱', bad: '⚠️', store: '🛍️' }[activity.category] || '✦');
  }
  function sortedByUsage(items) {
    return items
      .map((activity, index) => ({ activity, index, count: useCount(activity.id) }))
      .sort(
        (a, b) =>
          b.count - a.count ||
          Number(!!b.activity.favorite) - Number(!!a.activity.favorite) ||
          a.index - b.index,
      )
      .map((row) => row.activity);
  }
  function favoriteCard(activity) {
    const action =
      activity.type === 'count'
        ? `<button class="primary-btn" data-quick-plus="${esc(activity.id)}" aria-label="${esc(activity.name)} adedini bir artır">＋1</button>`
        : daily(activity)
          ? `<button class="primary-btn" data-quick-once="${esc(activity.id)}" ${doneToday(activity) ? 'disabled' : ''}>${doneToday(activity) ? 'Bugün tamamlandı' : 'Yapıldı'}</button>`
          : `<button class="primary-btn" data-record="${esc(activity.id)}">Kaydet</button>`;
    return `<article class="favorite-card" draggable="true" data-order="${activity.id}"><button class="lift" data-lift="${activity.id}" aria-label="Yukarı taşı">↑</button><div class="favorite-main"><span class="activity-icon ${activity.category}">${activityIcon(activity)}</span><div><b>${esc(activity.name)}</b><small>${typeNames[activity.type]} · ${activityRate(activity)}</small></div>${streakBadge(activity)}</div><div class="favorite-actions">${action}<button class="secondary-btn" data-edit="${esc(activity.id)}">Düzenle</button></div></article>`;
  }
  function renderRecent(history = false) {
    const rows = state.logs
      .map((log, index) => ({ log, index }))
      .sort((a, b) => b.log.timestamp - a.log.timestamp)
      .filter(
        ({ log }) =>
          !history ||
          ((!$('historyDate').value || dayKey(log.timestamp) === $('historyDate').value) &&
            String(log.name)
              .toLocaleLowerCase('tr')
              .includes($('historyQuery').value.toLocaleLowerCase('tr'))),
      )
      .slice(0, history ? historySize : 8);
    const dateTime = new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
    $(history ? 'allFeed' : 'recentFeed').innerHTML =
      rows
        .map(({ log, index }) => {
          const value = signedValue(log),
            adjustment = log.kind === 'balance-adjustment',
            positive = value >= 0,
            activity = log.activityId ? byActivityId(log.activityId) : null,
            icon = adjustment
              ? '↔'
              : activity
                ? activityIcon(activity)
                : log.category === 'good'
                  ? '✦'
                  : log.category === 'bad'
                    ? '⌁'
                    : '◉',
            stamp = dateTime.format(new Date(log.timestamp));
          return `<div class="feed-row"><span class="feed-icon ${adjustment ? 'adjustment' : positive ? '' : 'negative'}">${icon}</span><div class="feed-main"><b>${esc(log.name)}</b><small>${adjustment ? esc(log.note || 'Bakiye düzeltmesi') : amountLabel({ type: log.type }, log.quantity)} · ${stamp}</small></div><span class="feed-amount ${adjustment ? 'adjustment' : positive ? 'positive' : 'negative'}">${value > 0 ? '+' : value < 0 ? '−' : ''}${money(Math.abs(value))}</span><div class="log-actions"><button type="button" data-log-edit="${index}">Düzenle</button><button type="button" class="log-delete" data-log-delete="${index}">Sil</button></div></div>`;
        })
        .join('') || 'Kayıt bulunamadı.';
    if (history) $('moreLogs').hidden = rows.length < historySize;
  }
  function decorateHome() {
    renderLevel();
    const streakBox = document.querySelector('.streak-badge'),
      bestStreak = activeActivities()
        .filter((activity) => activity.category !== 'store')
        .reduce((best, activity) => Math.max(best, activityStreak(activity)), 0);
    $('activeDays').textContent = String(bestStreak);
    streakBox?.classList.toggle('hidden', bestStreak < 3);
    const favorites = sortedByUsage(
      activeActivities().filter((activity) => activity.favorite && activity.category !== 'store'),
    ).sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
    $('quickList').innerHTML =
      favorites.map(favoriteCard).join('') ||
      '<div class="empty-hint">Alışkanlıklar bölümündeki ☆ düğmesiyle favori ekle.</div>';
    const todos = activeActivities().filter(daily);
    $('todoSummary').textContent = todos.length
      ? `${todos.filter(doneToday).length}/${todos.length} tamamlandı bugün`
      : 'Tek seferlik alışkanlık bulunmuyor.';
    renderRecent();
    const today = daysIndex.get(todayKey()) || [];
    $('balanceTrend').textContent = 'Bugün ' + formatSigned(sumCoins(today, signedValue));
    applyCopy();
  }
  function renderActivities() {
    const query = $('activitySearch').value.trim().toLocaleLowerCase('tr-TR'),
      archived = currentFilter === 'archived',
      items = state.activities.filter(
        (activity) =>
          (archived
            ? !!activity.archived && (activity.category !== 'bad' || isSmoking(activity))
            : activity.category !== 'store' &&
              !activity.archived &&
              (currentFilter === 'all' || activity.category === currentFilter)) &&
          activity.name.toLocaleLowerCase('tr-TR').includes(query),
      );
    const sorted = sortedByUsage(items);
    $('activityGroups').innerHTML = sorted.length
      ? `<section><div class="group-title">${archived ? 'ARŞİVLENENLER' : 'ALIŞKANLIKLAR'} · ${sorted.length}</div>${sorted.map((activity) => `<div class="activity-item"><span class="activity-icon ${activity.category}">${activityIcon(activity)}</span><div class="activity-detail"><b>${esc(activity.name)}</b><small>${categoryNames[activity.category]} · ${typeNames[activity.type]}${activity.target != null ? ' · hedef ' + money(activity.target) : ''}</small>${archived ? '' : streakBadge(activity)}</div><div class="activity-rate"><b>${money(activity.price)}</b><small>${activityRate(activity)}</small></div>${archived ? '' : `<button class="favorite-star" data-favorite="${esc(activity.id)}" aria-label="${activity.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}">${activity.favorite ? '★' : '☆'}</button>`}<details class="options"><summary aria-label="İşlemler">•••</summary><button class="mini-icon" data-edit="${esc(activity.id)}" aria-label="Düzenle">Düzenle</button>${archived ? `<button class="secondary-btn small" data-restore="${esc(activity.id)}">Geri yükle</button><button class="danger-btn small" data-delete-archived="${esc(activity.id)}">Sil</button>` : `<button class="mini-icon remove-icon" data-remove="${esc(activity.id)}" aria-label="Arşivle">Arşivle</button>`}</details>${archived ? '' : `<button class="primary-btn small" data-record="${esc(activity.id)}">Kaydet</button>`}</div>`).join('')}</section>`
      : '<div class="empty-hint">Eşleşen aktivite yok.</div>';
    if (!archived) {
      for (const item of $('activityGroups').querySelectorAll('.activity-item')) {
        const id = item.querySelector('[data-record]')?.dataset.record;
        const activity = byActivityId(id);
        if (activity?.category !== 'good') continue;
        const options = item.querySelector('.options');
        const button = document.createElement('button');
        button.className = 'secondary-btn small';
        button.dataset.restDay = id;
        button.textContent = isRestDay(state.restDays,id,todayKey()) ? 'Dinlenmeyi kaldır' : 'Bugün dinlen';
        options.append(button);
        const label = document.createElement('label');
        label.className = 'rest-date-label';
        label.textContent = 'Dinlenme günü seç';
        const date = document.createElement('input');
        date.type = 'date';
        date.min = todayKey();
        date.setAttribute('aria-label', activity.name + ' dinlenme günü');
        date.onchange = () => { if (date.value) { toggleRestDay(id,date.value); date.value = ''; } };
        label.append(date);
        options.append(label);
      }
    }
  }
  function renderStore() {
    const query = $('storeSearch').value.trim().toLocaleLowerCase('tr-TR'),
      products = sortedByUsage(
        activeActivities().filter(
          (activity) =>
            activity.category === 'store' &&
            (!$('affordable').checked || activity.price <= available()) &&
            activity.name.toLocaleLowerCase('tr-TR').includes(query),
        ),
      );
    $('storeItems').innerHTML = products.length
      ? `<div class="store-list">${products.map((activity) => `<article class="store-card"><span class="activity-icon store">${activityIcon(activity)}</span><div class="store-copy"><b>${esc(activity.name)}</b><small>${activityRate(activity)} · ${esc(equivalent(activity))}</small></div><div class="store-actions"><button class="primary-btn small" data-record="${esc(activity.id)}">Harca</button><button class="mini-icon" data-edit="${esc(activity.id)}" aria-label="Düzenle">✎</button><button class="mini-icon" data-remove="${activity.id}" aria-label="Ürünü arşivle">×</button></div></article>`).join('')}</div>`
      : '<div class="empty-hint">Mağazada ürün yok.</div>';
  }
  function renderTodo() {
    renderDayReview();
    const todos = activeActivities().filter(daily);
    $('todoList').innerHTML = todos.length
      ? todos
          .map((activity) => {
            const completion = (daysIndex.get(todayKey()) || [])
                .map((log) => ({ log, index: state.logs.indexOf(log) }))
                .filter(
                  (row) =>
                    row.log.activityId === activity.id &&
                    row.log.kind !== 'balance-adjustment' &&
                    dayKey(row.log.timestamp) === todayKey(),
                )
                .sort((a, b) => b.log.timestamp - a.log.timestamp)[0],
              done = !!completion;
            return `<article class="todo-item ${done ? 'done' : ''}"><span class="activity-icon good">${activityIcon(activity)}</span><div class="todo-copy"><b>${esc(activity.name)}</b><small>${done ? 'Bugün tamamlandı' : `${money(activity.price)} coin kazanırsın`}</small>${streakBadge(activity)}</div><button class="todo-check" data-${done ? 'todo-undo' : 'todo-done'}="${esc(activity.id)}" ${done ? `data-todo-log-index="${completion.index}"` : ''} aria-label="${done ? 'Bugünkü tamamlandı kaydını kaldır' : 'Yapıldı olarak işaretle'}">${done ? '✓' : '○'}</button></article>`;
          })
          .join('')
      : '<div class="empty-hint">Tek seferlik alışkanlık bulunmuyor.</div>';
  }
  function renderAccounting() {
    const earned = state.logs
      .filter((log) => log.category === 'good' && log.kind !== 'balance-adjustment')
      .reduce((sum, log) => sum + log.amount, 0);
    const good = state.logs
      .filter((log) => log.category === 'good' && log.kind !== 'balance-adjustment')
      .reduce((sum, log) => sum + log.amount, 0);
    const bad = state.logs
      .filter((log) => log.category === 'bad')
      .reduce((sum, log) => sum + log.amount, 0);
    const store = state.logs
      .filter((log) => log.category === 'store')
      .reduce((sum, log) => sum + log.amount, 0);
    const adjustment = state.logs
      .filter((log) => log.kind === 'balance-adjustment')
      .reduce((sum, log) => sum + (Number(log.balanceDelta) || 0), 0);
    $('accountingReport').innerHTML = `
      <section class="accounting-block"><h3>Bakiyenin formülü</h3>
        <p>Açılış bakiyesi + iyi alışkanlık geliri − kötü alışkanlık gideri − mağaza harcaması ± bakiye düzeltmeleri = güncel bakiye.</p>
        <p><b>${money(Number(state.openingBalance) || 0)}</b> + <b>${money(good)}</b> − <b>${money(bad)}</b> − <b>${money(store)}</b> ${adjustment >= 0 ? '+' : '−'} <b>${money(Math.abs(adjustment))}</b> = <span class="report-number">${money(balanceNow())} coin</span></p>
        <p>Dakikalık işlem: birim fiyat × dakika. Adetli işlem: birim fiyat × adet. Tek seferlik işlem: birim fiyat × 1.</p>
      </section>
      <section class="accounting-block"><h3>Seviye nasıl ilerler?</h3>
<p>İyi alışkanlıklarda her dakika 1 XP, adet 5 XP, tek işlem 25 XP. Günlük temel sınır aktivite başına 120 XP. Kayıt anındaki günlük hedefi tutturmak +10, üçüncü günden itibaren seri +5, en az yedi gün aradan sonra dönüş +10 XP. Bonuslar aktivite başına günde en fazla 15 XP. Geçmiş de aynı kuralla hesaplanır.</p>
<p>İlk seviye aralığı 100 XP. Her yeni aralık %1 büyür. Coin harcamak seviyeni etkilemez.</p>
      </section>
      <section class="accounting-block"><h3>Otomatik fiyatlar neye göre değişir?</h3>
        <p>Fiyat incelemesi en erken 7 günde bir yapılır. Varsayılan olarak iki 14 günlük dönem, isteğe bağlı olarak tamamlanmış iki hafta karşılaştırılır. Son dönemde en az 2 kayıt yoksa fiyat değişmez. Tek bir incelemede fiyat en fazla %8 değişebilir.</p>
        <ul>
<li>İyi alışkanlık hedefi %80 altında kalırsa temel artış %6. Otomatik sistem iyi alışkanlık fiyatını düşürmez.</li>
          <li>Hedefli kötü alışkanlık: hedefi %120'den fazla aşarsa fiyat yaklaşık %7 artabilir; kullanım hedefin %65'inden aza inip önceki dönemde de düşük kaldıysa yaklaşık %4 düşebilir.</li>
          <li>Hedefsiz iyi alışkanlıkta kullanım önceki döneme göre %5'ten az artarsa fiyat yaklaşık %4 yükselebilir. Hedefsiz kötü alışkanlıkta kullanım yeterince azalmıyorsa yaklaşık %5 artabilir; %30'dan fazla azalmışsa yaklaşık %2,5 düşebilir.</li>
          <li>Mağaza talebi hareket sayısıyla değil, kaydedilen toplam miktarla ölçülür. Son 14 gün miktarı en az 3 ise ve önceki dönemin en az 1,35 katına çıktıysa fiyat yaklaşık %5 artabilir. Önceki miktar en az 3 iken yeni dönem %65'e veya altına indiyse yaklaşık %5 düşebilir.</li>
          <li>Yeterli kayıt varsa fiyat aynı kategori ve türdeki öğelerin ortanca fiyatıyla karşılaştırılır. Ortancanın 1,5 katından pahalıysa yaklaşık %1 aşağı, 0,67 katından ucuzsa yaklaşık %1 yukarı ayarlanabilir.</li>
<li>Genel denge için ayrılan birikim bakiyeden çıkarılır. Fiyatlar aynı zorluk ve gruptaki benzer birimlerle karşılaştırılır.</li>
          <li>Fiyat değişiminden sonra en az 14 gün geçince önceki ve sonraki 14 günlük kullanım kıyaslanır; her dönemde en az 2 kayıt gerekir. Bu yalnızca gözlemdir, fiyatın davranış değişikliğine kesin sebep olduğunu göstermez.</li>
        </ul>
        <p>İncelemeyi Ayarlar'dan otomatik uygulayabilir, önce onay isteyebilir veya kapatabilirsin. Bu kişisel puan oyununun kuralıdır; resmî enflasyon ölçümü değildir.</p>
      </section>
      <section class="accounting-block"><h3>Hedef önerileri</h3>
        <p>Hedefini art arda 3 haftalık incelemede aştığında (iyi alışkanlık) veya hedefin altına indiğinde (kötü alışkanlık) yeni hedef önerisi çıkar. Kabul edersen hedef, eski hedefin %70'i ve önerinin %30'u karıştırılarak kademeli güncellenir. Sonra fiyatlar yeni hedefe göre değerlendirilir.</p>
      </section>
      <section class="accounting-block"><h3>Verilerin nerede?</h3>
        <p>Hareket, alışkanlık, favori ve uygulama yazıları bu tarayıcıda saklanır. Güncellemeler aynı yerel kayıt alanını kullanır; iPhone ile PC otomatik eşitlenmez. Düzenli JSON yedeği al.</p>
      </section>`;
  }
  function decorateRecordPicker() {
    const host = $('recordContent'),
      list = host.querySelector('.record-select-list');
    if (!list) return;
    const search = document.createElement('label');
    search.className = 'search-box';
    search.innerHTML =
      '<span>⌕</span><input id="recordActivitySearch" type="search" placeholder="Aktivite ara" aria-label="Kayıt için aktivite ara" autocomplete="off">';
    host.prepend(search);
    const input = search.querySelector('input'),
      results = document.createElement('small');
    results.className = 'record-result-count';
    results.setAttribute('aria-live', 'polite');
    list.after(results);
    const update = () => {
      const query = input.value.trim().toLocaleLowerCase('tr-TR');
      let visible = 0;
      list.querySelectorAll('.record-choice').forEach((row) => {
        const match = row.textContent.toLocaleLowerCase('tr-TR').includes(query);
        row.hidden = !match;
        row.style.display = match ? 'flex' : 'none';
        if (match) visible++;
      });
      results.textContent = visible ? `${visible} aktivite` : 'Eşleşen aktivite yok.';
    };
    input.addEventListener('input', update);
    input.addEventListener('search', update);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') event.preventDefault();
    });
  }
  function updateLogPreview() {
    const index = Number($('logEditIndex').value),
      log = state.logs[index];
    if (!log) return;
    const activity =
        byActivityId($('logEditActivity').value) ||
        ($('logEditActivity').value === log.activityId ? { ...log, id: log.activityId } : null),
      isAdjustment = log.kind === 'balance-adjustment';
    let delta;
    if (isAdjustment) {
      delta = Number($('logEditBalance').value) || 0;
    } else {
      if (!activity) {
        $('logEditPreview').textContent = 'Bir aktivite seç.';
        return;
      }
      let quantity =
        activity.type === 'once'
          ? 1
          : activity.type === 'minute'
            ? parseDuration($('logEditQuantity').value)
            : Number($('logEditQuantity').value);
      const unitPrice = Number($('logEditPrice').value) || 0;
      if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice)) {
        $('logEditPreview').textContent = 'Miktar ve fiyatı kontrol et.';
        return;
      }
      const amount = Math.round(quantity * unitPrice * 100) / 100;
      delta = activity.category === 'good' ? amount : -amount;
      $('logEditPreview').textContent =
        `İşlem: ${money(amount)} coin · İşlem sonrası bakiye: ${formatSigned(balanceNow() - signedValue(log) + delta)} coin`;
      return;
    }
    $('logEditPreview').textContent =
      `Düzeltme: ${formatSigned(delta)} coin · İşlem sonrası bakiye: ${formatSigned(balanceNow() - signedValue(log) + delta)} coin`;
  }
  function refreshLogEditor() {
    const index = Number($('logEditIndex').value),
      log = state.logs[index];
    if (!log) return;
    const isAdjustment = log.kind === 'balance-adjustment',
      activity = byActivityId($('logEditActivity').value) || byActivityId(log.activityId) || log;
    $('logActivityWrap').classList.toggle('hidden', isAdjustment);
    $('logQuantityWrap').classList.toggle('hidden', isAdjustment || activity?.type === 'once');
    $('logPriceWrap').classList.toggle('hidden', isAdjustment);
    $('logBalanceWrap').classList.toggle('hidden', !isAdjustment);
    $('logNoteWrap').classList.toggle('hidden', !isAdjustment);
    if (activity) {
      $('logQuantityWrap').firstChild.textContent =
        activity.type === 'minute'
          ? 'Süre (dk veya saat.dakika)'
          : activity.type === 'count'
            ? 'Adet'
            : '';
      $('logEditQuantity').placeholder = activity.type === 'minute' ? 'Örn. 45 veya 1.30' : 'Örn. 2';
      $('logEditQuantity').inputMode = activity.type === 'count' ? 'numeric' : 'decimal';
      if (activity.type === 'once') $('logEditQuantity').value = '1';
    }
    updateLogPreview();
  }
  function openLogEditor(index) {
    const log = state.logs[index];
    if (!log) return;
    $('logEditIndex').value = String(index);
    const select = $('logEditActivity');
    select.innerHTML = state.activities
      .map(
        (activity) =>
          `<option value="${esc(activity.id)}">${esc(categoryNames[activity.category])} · ${esc(activity.name)}${activity.archived ? ' (arşivli)' : ''}</option>`,
      )
      .join('');
    if (!state.activities.some((activity) => activity.id === log.activityId)) {
      const legacy = document.createElement('option');
      legacy.value = log.activityId || '__legacy__';
      legacy.textContent = `Eski kayıt · ${log.name}`;
      select.append(legacy);
    }
    if (log.kind === 'balance-adjustment') {
      select.value = '';
      $('logEditBalance').value = String(log.balanceDelta || 0);
      $('logEditNote').value = log.note || '';
    } else select.value = log.activityId;
    $('logEditQuantity').value = String(log.quantity || '');
    $('logEditPrice').value = String(log.unitPrice || byActivityId(log.activityId)?.price || 1);
    refreshLogEditor();
    $('logEditDialog').showModal();
  }
  function saveLogEdit() {
    const index = Number($('logEditIndex').value),
      log = state.logs[index];
    if (!log) return;
    const activity =
      byActivityId($('logEditActivity').value) ||
      ($('logEditActivity').value === log.activityId ? { ...log, id: log.activityId } : null);
    if (log.kind === 'balance-adjustment') {
      const delta = Number($('logEditBalance').value);
      if (!$('logEditBalance').value.trim() || Math.abs(delta) > 1e12 || !Number.isFinite(delta)) {
        toast('Geçerli bir bakiye farkı gir.');
        return;
      }
      log.balanceDelta = Math.round(delta * 100) / 100;
      log.quantity = Math.abs(log.balanceDelta);
      log.amount = Math.abs(log.balanceDelta);
      log.note = $('logEditNote').value.trim();
    } else {
      if (!activity) {
        toast('Listeden geçerli bir aktivite seç.');
        return;
      }
      const quantity =
          activity.type === 'once'
            ? 1
            : activity.type === 'minute'
              ? parseDuration($('logEditQuantity').value)
              : Number($('logEditQuantity').value),
        unitPrice = Number($('logEditPrice').value);
      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        (activity.type === 'count' && !Number.isInteger(quantity))
      ) {
        toast(
          activity.type === 'count'
            ? 'Adet tam sayı ve sıfırdan büyük olmalı.'
            : 'Geçerli bir miktar gir.',
        );
        return;
      }
      if (
        !Number.isFinite(unitPrice) ||
        !$('logEditPrice').validity.valid ||
        unitPrice < 0.01 ||
        unitPrice > 1e8
      ) {
        toast('Birim fiyat sıfırdan büyük olmalı.');
        return;
      }
      const error = allowed(activity, quantity, log.timestamp, log, unitPrice);
      if (error) {
        toast(error);
        return;
      }
      if (activity.id !== log.activityId)
        log.dailyTarget = activity.targetPeriod === 'day' ? activity.target : null;
      Object.assign(log, {
        activityId: activity.id,
        name: activity.name,
        category: activity.category,
        type: activity.type,
        quantity,
        unitPrice: Math.round(unitPrice * 100) / 100,
        amount: coins(quantity * cents(unitPrice)),
      });
    }
    log.updatedAt = Date.now();
    save();
    $('logEditDialog').close();
    render();
    toast('Hareket düzenlendi; bakiye ve istatistikler yeniden hesaplandı.');
  }
  function deleteLog(index) {
    const log = state.logs[index];
    if (!log) return;
    if (
      !confirm(
        `“${log.name}” hareketi kalıcı olarak silinsin mi? Bakiye ve istatistikler yeniden hesaplanacak. Bu işlem geri alınamaz.`,
      )
    )
      return;
    removeLogAt(index);
    save();
    if ($('logEditDialog').open) $('logEditDialog').close();
    render();
    toast('Hareket silindi; bakiye yeniden hesaplandı.');
  }
  function setupLogEditing() {
    $('logEditActivity').addEventListener('change', () => {
      const activity = byActivityId($('logEditActivity').value);
      if (activity) {
        $('logEditQuantity').value = activity.type === 'once' ? '1' : '1';
        $('logEditPrice').value = String(activity.price);
      }
      refreshLogEditor();
    });
    ['logEditQuantity', 'logEditPrice', 'logEditBalance'].forEach((id) =>
      $(id).addEventListener('input', updateLogPreview),
    );
    $('saveLogEdit').addEventListener('click', saveLogEdit);
    $('deleteLogEdit').addEventListener('click', () => deleteLog(Number($('logEditIndex').value)));
    $('closeLogEdit').addEventListener('click', () => $('logEditDialog').close());
    $('logEditForm').addEventListener('submit', (event) => event.preventDefault());
  }
  let historySize = 50;
  $('historyDate').onchange = $('historyQuery').oninput = () => {
    historySize = 50;
    renderRecent(true);
  };
  $('moreLogs').onclick = () => {
    historySize += 50;
    renderRecent(true);
  };
  $('affordable').onchange = renderStore;
  document.addEventListener('click', (event) => {
    const favorite = event.target.closest('[data-favorite]');
    if (favorite) {
      const activity = byActivityId(favorite.dataset.favorite);
      if (activity) {
        activity.updatedAt = Date.now();
        activity.favorite = !activity.favorite;
        save();
        render();
        toast(activity.favorite ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.');
      }
      return;
    }
    const plus = event.target.closest('[data-quick-plus]');
    if (plus) {
      selectedActivity = byActivityId(plus.dataset.quickPlus);
      commit(1);
      return;
    }
    const undo = event.target.closest('[data-todo-undo]');
    if (undo) {
      const activity = byActivityId(undo.dataset.todoUndo),
        index = Number(undo.dataset.todoLogIndex);
      if (!activity || !Number.isInteger(index) || !state.logs[index]) return;
      if (
        confirm(
          `Bugünkü “${activity.name}” tamamlandı kaydı kaldırılsın mı? Kazanılan coin de bakiyeden düşecek.`,
        )
      ) {
        removeLogAt(index);
        save();
        render();
        toast('Yapılacak işaretlemesi kaldırıldı; bakiye güncellendi.');
      }
      return;
    }
    const once = event.target.closest('[data-quick-once],[data-todo-done]');
    if (once) {
      selectedActivity = byActivityId(once.dataset.quickOnce || once.dataset.todoDone);
      if (selectedActivity && (!daily(selectedActivity) || !doneToday(selectedActivity))) commit(1);
      else selectedActivity = null;
      return;
    }
    const edit = event.target.closest('[data-log-edit]');
    if (edit) {
      openLogEditor(Number(edit.dataset.logEdit));
      return;
    }
    const remove = event.target.closest('[data-log-delete]');
    if (remove) {
      deleteLog(Number(remove.dataset.logDelete));
      return;
    }

  });
  $('activitySearch').addEventListener('input', renderActivities);
  $('storeSearch').addEventListener('input', renderStore);
  $('activityCategory').addEventListener('change', () => {
    const store = $('activityCategory').value === 'store';
    $('activityFavorite').disabled = store;
    if (store) $('activityFavorite').checked = false;
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete-archived]');
    if (button) deleteArchivedActivity(button.dataset.deleteArchived);
  });
  window.riseLife = {
    render() {
      const page = document.querySelector('.page.active').dataset.page;
      document.documentElement.classList.toggle('dark', !!state.dark);
      const draw = {
        home: baseHome,
        stats: () => {
          baseStats();
          reports();
        },
        store: renderStore,
        activities: renderActivities,
        todo: renderTodo,
        settings: preferences,
        history: () => renderRecent(true),
      };
      draw[page]?.();
      applyCopy();
    },
    renderActivities,
    decorateHome,
    decorateRecordPicker,
    renderAccounting,
  };
  setupLogEditing();
})();
