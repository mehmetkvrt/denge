function renderStats() {
  renderSleepWeek();
  const period = document.getElementById('periodSelect').value;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === '365') {
    start.setDate(1);
    start.setMonth(start.getMonth() - 11);
  } else if (period === '90') {
    start.setTime(weekStart(start));
    start.setDate(start.getDate() - 84);
  } else if (period !== 'all') start.setDate(start.getDate() - Number(period) + 1);
  const cutoff = period === 'all' ? 0 : start.getTime();
  const logs = state.logs.filter((l) => l.timestamp >= cutoff),
    good = sumCoins(
      logs.filter((l) => l.category === 'good'),
      (l) => l.amount,
    ),
    bad = sumCoins(
      logs.filter((l) => l.category === 'bad'),
      (l) => l.amount,
    ),
    store = sumCoins(
      logs.filter((l) => l.category === 'store'),
      (l) => l.amount,
    ),
    expenses = coins(cents(bad) + cents(store)),
    net = coins(cents(good) - cents(expenses)),
    adjustments = logs
      .filter((l) => l.kind === 'balance-adjustment')
      .reduce((s, l) => s + Number(l.balanceDelta || 0), 0);
  const periodNet = sumCoins(logs, signedValue),
    openingBalance =
      period === 'all'
        ? Number(state.openingBalance || 0)
        : coins(cents(balanceNow()) - cents(periodNet));
  const stats = [
    ['Coin kazanımı', good, 'green'],
    ['Toplam harcama', expenses, 'red'],
    ['Bakiye değişimi', periodNet, periodNet >= 0 ? 'green' : 'red'],
    ['Aktivite neti', net, net >= 0 ? 'green' : 'red'],
    ['Dönem sonu bakiyesi', balanceNow(), ''],
    ['Kötü alışkanlık', bad, 'red'],
    ['Mağaza', store, 'red'],
    ['Dönem başı bakiyesi', openingBalance, ''],
    ['Bakiye düzeltmeleri', adjustments, adjustments >= 0 ? 'green' : 'red'],
    ['Hareket sayısı', logs.length, ''],
  ];
  document.getElementById('statsGrid').innerHTML = stats
    .map(
      ([t, v, c]) =>
        `<div class="stat-card"><small>${t}</small><b class="${c}">${t === 'Hareket sayısı' ? v : money(v)}</b></div>`,
    )
    .join('');
  renderChart(logs, period);
  renderTargets();
  renderActivityDetails(logs, period, cutoff);
  renderHealth();
  renderPriceTable();
  if (window.riseLife) window.riseLife.renderAccounting();
}
function renderChart(logs, period) {
  const chart = document.getElementById('balanceChart'),
    summary = document.getElementById('chartSummary');
  if (!logs.length) {
    chart.innerHTML = '<div class="chart-empty">Kayıt geldikçe ekonomik akışın burada görünecek.</div>';
    chart.style.minWidth = '';
    summary.textContent = 'Seçilen dönemde henüz hareket yok.';
    return;
  }
  let mode = period === '90' ? 'week' : period === '365' || period === 'all' ? 'month' : 'day',
    count = period === '90' ? 13 : period === '365' ? 12 : Number(period);
  if (period === 'all') {
    const first = logs.reduce((min, l) => Math.min(min, l.timestamp), Infinity),
      earliest = new Date(first),
      now = new Date();
    count = Math.max(
      1,
      (now.getFullYear() - earliest.getFullYear()) * 12 + now.getMonth() - earliest.getMonth() + 1,
    );
    if (count > 36) {
      mode = 'year';
      count = Math.max(1, now.getFullYear() - earliest.getFullYear() + 1);
    }
  }
  const start = new Date();
  if (mode === 'week') {
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7 * (count - 1));
  } else if (mode === 'month') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    start.setMonth(start.getMonth() - count + 1);
  } else if (mode === 'year') {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    start.setFullYear(start.getFullYear() - count + 1);
  } else {
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - count + 1);
  }
  const buckets = Array.from({ length: count }, (_, i) => {
    const date = new Date(start);
    if (mode === 'week') date.setDate(start.getDate() + 7 * i);
    else if (mode === 'month') date.setMonth(start.getMonth() + i);
    else if (mode === 'year') date.setFullYear(start.getFullYear() + i);
    else date.setDate(start.getDate() + i);
    const key =
      mode === 'week'
        ? String(weekStart(date))
        : mode === 'month'
          ? `${date.getFullYear()}-${date.getMonth()}`
          : mode === 'year'
            ? String(date.getFullYear())
            : dayKey(date);
    return { key, date, in: 0, out: 0, adjust: 0 };
  });
  logs.forEach((log) => {
    const d = new Date(log.timestamp),
      key =
        mode === 'week'
          ? String(weekStart(d))
          : mode === 'month'
            ? `${d.getFullYear()}-${d.getMonth()}`
            : mode === 'year'
              ? String(d.getFullYear())
              : dayKey(d),
      bucket = buckets.find((x) => x.key === key);
    if (!bucket) return;
    if (log.kind === 'balance-adjustment') bucket.adjust += Number(log.balanceDelta) || 0;
    else if (log.category === 'good') bucket.in += Number(log.amount) || 0;
    else if (isExpense(log)) bucket.out += Number(log.amount) || 0;
  });
  const max = Math.max(1, ...buckets.flatMap((b) => [b.in, b.out, Math.abs(b.adjust)]));
  chart.style.minWidth = count > 20 ? `${count * 22}px` : '';
  chart.innerHTML = buckets
    .map((b, i) => {
      const label =
        mode === 'year'
          ? String(b.date.getFullYear())
          : mode === 'month'
            ? new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(b.date)
            : mode === 'week'
              ? i % 2 === 0 || i === count - 1
                ? `${b.date.getDate()} ${new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(b.date)}`
                : ''
              : i % Math.ceil(count / 7) === 0 || i === count - 1
                ? `${b.date.getDate()} ${new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(b.date)}`
                : '';
      return `<div class="chart-col"><i class="chart-bar" title="Kazanç ${money(b.in)}" style="height:${Math.max(b.in ? 3 : 0, (b.in / max) * 100)}%"></i><i class="chart-bar out" title="Harcama ${money(b.out)}" style="height:${Math.max(b.out ? 3 : 0, (b.out / max) * 100)}%"></i><i class="chart-bar adjust" title="Bakiye düzeltmesi ${money(b.adjust)}" style="height:${Math.max(b.adjust ? 3 : 0, (Math.abs(b.adjust) / max) * 100)}%"></i>${label ? `<small class="chart-label">${label}</small>` : ''}</div>`;
    })
    .join('');
  const gain = sumCoins(
      logs.filter((l) => l.category === 'good'),
      (l) => l.amount,
    ),
    spend = logs.filter(isExpense).reduce((s, l) => s + l.amount, 0),
    adjust = logs
      .filter((l) => l.kind === 'balance-adjustment')
      .reduce((s, l) => s + (Number(l.balanceDelta) || 0), 0);
  summary.textContent = `Bu dönemde ${money(gain)} coin kazanımı, ${money(spend)} coin harcama ve ${adjust > 0 ? '+' : ''}${money(adjust)} coin bakiye düzeltmesi.`;
}
function targetWindow(period, now = Date.now()) {
  const length = period === 'day' ? 86400000 : period === 'month' ? 30 * 86400000 : 7 * 86400000;
  return {
    start: now - length,
    end: now,
    label: `Son ${period === 'day' ? '24 saat' : period === 'month' ? '30 gün' : '7 gün'} · ${shortDate(now - length)}–${shortDate(now)}`,
  };
}
function renderTargets() {
  const box = document.getElementById('targetStats'),
    withTargets = state.activities.filter(
      (a) =>
        !a.archived &&
        a.target !== null &&
        a.target !== undefined &&
        a.target > 0 &&
        a.category !== 'store',
    );
  box.innerHTML =
    withTargets
      .map((a) => {
        const w = targetWindow(a.targetPeriod || 'week'),
          qty = getPeriodLogs(a, w.start, w.end + 1).reduce((s, l) => s + l.quantity, 0),
          pct = Math.min(100, (qty / a.target) * 100),
          history = (a.targetHistory || []).slice(-2).reverse();
        return `<div><div class="target-row-head"><span>${esc(a.name)} ${a.category === 'bad' ? '· üst sınır' : ''} · ${periodTitle(a.targetPeriod || 'week')}</span><span>${money(qty)} / ${money(a.target)} ${a.type === 'minute' ? 'dk' : a.type === 'count' ? 'adet' : 'işlem'}</span></div><small class="target-window-label">${w.label}</small><div class="progress"><i style="width:${pct}%;background:${a.category === 'bad' ? (qty > a.target ? '#b54036' : pct >= 75 ? '#c18a20' : '#77858a') : 'var(--green)'}"></i></div>${history.map((h) => `<small class="target-history">Hedef ${money(h.from ?? 0)} → ${money(h.to)} · ${shortDate(h.date)}</small>`).join('')}</div>`;
      })
      .join('') ||
    '<p class="muted-copy">Hedef eklediğin iyi veya kötü alışkanlıklar burada görünür.</p>';
}
function renderActivityDetails(logs, period, cutoff) {
  const box = document.getElementById('activityStats'),
    span = period === 'all' ? 30 * 86400000 : Number(period) * 86400000,
    previousCutoff = period === 'all' ? 0 : cutoff - span,
    liveIds = new Set(state.activities.map((a) => a.id)),
    archivedIds = [
      ...new Set(
        state.logs
          .filter((l) => l.kind !== 'balance-adjustment' && l.activityId && !liveIds.has(l.activityId))
          .map((l) => l.activityId),
      ),
    ],
    archived = archivedIds.map((id) => {
      const last = state.logs
        .filter((l) => l.activityId === id)
        .sort((a, b) => b.timestamp - a.timestamp)[0];
      return {
        id,
        name: last.name,
        category: last.category,
        type: last.type,
        price: last.unitPrice || 0,
        archived: true,
      };
    }),
    allActivities = [...state.activities, ...archived];
  box.innerHTML =
    allActivities
      .map((a) => {
        const current = logs.filter((l) => l.activityId === a.id),
          prior = state.logs.filter(
            (l) => l.activityId === a.id && l.timestamp >= previousCutoff && l.timestamp < cutoff,
          ),
          qty = current.filter((l) => l.type === a.type).reduce((s, l) => s + l.quantity, 0),
          priorQty = prior.filter((l) => l.type === a.type).reduce((s, l) => s + l.quantity, 0),
          unit = a.type === 'minute' ? 'dk' : a.type === 'count' ? 'adet' : 'işlem',
          diff =
            period === 'all'
              ? ''
              : `<small class="detail-diff">${prior.length ? `${qty > priorQty ? '↑' : qty < priorQty ? '↓' : '→'} önceki döneme göre` : 'ilk dönem'}</small>`;
        const latestChange = (a.priceHistory || []).slice(1).reverse()[0];
        let response = '';
        if (latestChange) {
          const changedAt = Number(latestChange.date);
          if (Date.now() >= changedAt + 14 * 86400000) {
            const observed = getObservedPriceResponse(a),
              effect = observed
                ? `${observed.usageChange > 0 ? '↑' : observed.usageChange < 0 ? '↓' : '→'} ${money(Math.abs(observed.usageChange * 100))}% kullanım`
                : 'henüz yeterli karşılaştırmalı kayıt yok';
            response = `<small class="detail-response">Fiyat değişimi sonrası 14 gün: ${effect} · gözlemsel</small>`;
          } else
            response =
              '<small class="detail-response">Son fiyat değişiminin etkisi için 14 günlük dönem tamamlanıyor.</small>';
        }
        return `<button type="button" class="activity-stat-line" data-log-detail="${esc(a.id)}"><span><b>${esc(a.name)}${a.archived ? ' · arşiv' : ''}</b><small>${a.category === 'store' ? `${money(qty)} ${unit} · ${current.length} satın alma` : `${money(qty)} ${unit}`} · ${money(a.price)} coin/${unit}</small>${diff}${response}</span><strong>${money(current.reduce((s, l) => s + l.amount, 0))} coin</strong></button>`;
      })
      .join('') || '<p class="muted-copy">Aktivite bulunamadı.</p>';
}
function renderHealth() {
  const economy = economySnapshot(),
    statusText =
      economy.pressure === 'surplus'
        ? 'Bakiye, son 30 günlük kazanıma göre yüksek; sistem harcama fiyatlarını kademeli artırabilir.'
        : economy.pressure === 'scarcity'
          ? 'Son dönemde harcamalar gelirden yüksek ve bakiye sınırlı; sistem ödülleri artırıp harcama fiyatlarını kademeli azaltabilir.'
          : 'Gelir, gider ve bakiye arasında belirgin bir dengesizlik görünmüyor.';
  document.getElementById('economyIndicators').innerHTML =
    `<div class="economy-indicator"><small>Fiyat endeksi <span>ilk fiyatlar = 100</span></small><b>${money(economy.priceIndex)}</b></div><div class="economy-indicator"><small>Başlangıca göre fiyat değişimi</small><b class="${economy.priceChange > 0 ? 'red' : economy.priceChange < 0 ? 'green' : ''}">${economy.priceChange > 0 ? '+' : ''}${money(economy.priceChange)}%</b></div><div class="economy-indicator"><small>Son 30 gün net akış</small><b class="${economy.income - economy.expenses >= 0 ? 'green' : 'red'}">${economy.income - economy.expenses > 0 ? '+' : ''}${money(economy.income - economy.expenses)}</b></div>`;
  document.getElementById('healthDot').classList.toggle('warning', economy.pressure !== 'balanced');
  document.getElementById('healthText').textContent = economy.recentCount
    ? `Son 30 günde ${money(economy.income)} coin kazandın, ${money(economy.expenses)} coin harcadın. ${statusText}`
    : 'Henüz yeterli kayıt yok. Fiyat endeksi başlangıç fiyatlarını baz alır; ekonomik denge sinyali için en az birkaç işlem gerekir.';
  const changes = state.priceHistory.slice(-4).reverse(),
    reviews = state.activities
      .filter((a) => !a.archived && a.lastPriceReview)
      .slice()
      .sort((a, b) => b.lastPriceReview.date - a.lastPriceReview.date)
      .slice(0, 5);
  document.getElementById('priceChanges').innerHTML =
    changes
      .map(
        (x) =>
          `<div class="change-row"><span class="change-arrow">${x.to >= x.from ? '↗' : '↘'}</span><b>${esc(x.name)}</b><span>${money(x.from)} → ${money(x.to)} coin</span><small>${shortDate(x.date)} · ${esc(x.reason || '')}</small></div>`,
      )
      .join('') +
      reviews
        .map(
          (a) =>
            `<div class="change-row review-row"><span class="change-arrow">·</span><b>${esc(a.name)}</b><span>${esc(a.lastPriceReview.reason)}${a.lastPriceReview.from !== a.lastPriceReview.to ? ` · ${money(a.lastPriceReview.from)} → ${money(a.lastPriceReview.to)}` : ''}</span><small>Sonraki inceleme: ${shortDate(a.lastPriceReview.date + 7 * 86400000)}</small></div>`,
        )
        .join('') || '<div class="change-row">Henüz fiyat incelemesi yapılmadı.</div>';
}
function renderPriceTable() {
  const box = document.getElementById('priceTable');
  box.innerHTML =
    state.activities
      .map(
        (a) =>
          `<button class="price-line" data-price-detail="${esc(a.id)}"><span>${esc(a.name)} <small>· ${categoryNames[a.category]}${a.archived ? ' · arşiv' : ''}</small></span><small>${typeNames[a.type]}</small><b>${money(a.price)}</b></button>`,
      )
      .join('') || '<p class="muted-copy">Henüz aktivite yok.</p>';
}
function showActivityLogs(id) {
  const rows = state.logs.filter((l) => l.activityId === id).sort((a, b) => b.timestamp - a.timestamp),
    name = rows[0]?.name || state.activities.find((a) => a.id === id)?.name || 'Aktivite';
  document.getElementById('activityLogDetail').innerHTML =
    `<div class="history-title">${esc(name)} · kayıt geçmişi (${rows.length})</div>${
      rows
        .slice(0, 100)
        .map(
          (l) =>
            `<div class="history-row"><span>${esc(amountLabel({ type: l.type }, l.quantity))} · ${money(l.unitPrice)} coin/${l.type === 'minute' ? 'dk' : l.type === 'count' ? 'adet' : 'işlem'}</span><b class="${l.category === 'good' ? 'green' : 'red'}">${l.category === 'good' ? '+' : '−'}${money(l.amount)} coin</b><small>${new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(l.timestamp))}</small></div>`,
        )
        .join('') || '<div class="history-row">Bu aktivite için kayıt yok.</div>'
    }`;
}
function showPriceDetail(id) {
  const a = state.activities.find((x) => x.id === id);
  if (!a) return;
  const history = (a.priceHistory || []).slice().reverse();
  document.getElementById('priceHistoryDetail').innerHTML =
    `<div class="history-title">${esc(a.name)} · fiyat geçmişi</div>${history.map((h) => `<div class="history-row"><span>${h.reason === 'Başlangıç fiyatı' ? 'Başlangıç' : h.reason === 'Kullanıcı düzenlemesi' ? 'Elle düzenlendi' : esc(h.reason || 'Fiyat güncellemesi')}</span><b>${money(h.price)} coin</b><small>${shortDate(h.date)}</small></div>`).join('') || '<div class="history-row">Henüz fiyat geçmişi yok.</div>'}`;
}
