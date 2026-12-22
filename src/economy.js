const cents = (n) => Math.round(Number(n) * 100);
const coins = (n) => n / 100;
const sumCoins = (list, value) => coins(list.reduce((s, l) => s + cents(value(l)), 0));
let logIndex = new Map(),
  daysIndex = new Map(),
  balanceCents = 0;
function reindex() {
  logIndex = new Map();
  daysIndex = new Map();
  balanceCents = cents(state.openingBalance || 0);
  for (const l of state.logs) {
    balanceCents += cents(signedValue(l));
    const day = dayKey(l.timestamp);
    if (!daysIndex.has(day)) daysIndex.set(day, []);
    daysIndex.get(day).push(l);
    if (!l.activityId) continue;
    if (!logIndex.has(l.activityId)) logIndex.set(l.activityId, []);
    logIndex.get(l.activityId).push(l);
  }
}
const logsFor = (id) => logIndex.get(id) || [];
const daily = (a) => a.category === 'good' && a.type === 'once' && !a.repeatable;
const available = () => coins(cents(balanceNow()) - cents(state.reserve || 0));
function allowed(a, q, when = Date.now(), skip = null, price = a.price) {
  if (
    !Number.isFinite(q) ||
    q <= 0 ||
    q > 1e8 ||
    !Number.isSafeInteger(cents(price) * q) ||
    coins(cents(price) * q) > 1e12
  )
    return 'Miktarı veya fiyatı kontrol et.';
  const others = logsFor(a.id).filter((l) => l !== skip);
  const today = others.filter((l) => dayKey(l.timestamp) === dayKey(when));
  if (daily(a) && today.length) return 'Bu görev bugün zaten tamamlandı.';
  if (a.category !== 'bad' && a.limit && today.reduce((s, l) => s + l.quantity, 0) + q > a.limit)
    return 'Günlük kayıt sınırı aşılır.';
  if (a.category === 'store') {
    if (a.cooldown && others.some((l) => Math.abs(l.timestamp - when) < a.cooldown * 3600000))
      return 'Bekleme süresi dolmadı.';
    const floor =
      state.debtMode === 'strict'
        ? 0
        : state.debtMode === 'limited'
          ? -cents(state.debtLimit || 0)
          : -Infinity;
    if (cents(available()) - (skip ? cents(signedValue(skip)) : 0) - cents(price) * q < floor)
      return 'Kullanılabilir bakiye yetersiz.';
  }
  return '';
}
function removeLogAt(index) {
  const [l] = state.logs.splice(index, 1);
  (state.deletedLogs ??= {})[l.id] = Date.now();
}
function boundedPrice(price, delta) {
  const base = cents(price),
    step = Math.floor((base * 8) / 100);
  return coins(Math.min(1e10, base + Math.min(step, Math.max(-step, Math.round(base * delta)))));
}
function xpTotal() {
  let total = 0;
  const last = new Map(),
    runs = new Map();
  for (const day of [...daysIndex.keys()].sort()) {
    const byId = new Map(),
      targetMet = new Set(),
      quantities = new Map();
    for (const l of daysIndex.get(day))
      if (l.category === 'good' && l.kind !== 'balance-adjustment') {
        const q = (quantities.get(l.activityId) || 0) + l.quantity;
        quantities.set(l.activityId, q);
        if (l.dailyTarget && q >= l.dailyTarget) targetMet.add(l.activityId);
        const points = l.type === 'minute' ? l.quantity : l.type === 'once' ? 25 : l.quantity * 5;
        byId.set(l.activityId, (byId.get(l.activityId) || 0) + points);
      }
    for (const [id, points] of byId) {
      const gap = (Date.parse(day) - last.get(id)) / 86400000;
      const continuous = gap === 1 || (gap > 1 && restBetween(state.restDays, id, new Date(last.get(id)).toISOString().slice(0,10), day));
      const run = continuous ? runs.get(id) + 1 : 1;
      total +=
        Math.min(120, Math.floor(points)) +
        Math.min(15, (targetMet.has(id) ? 10 : 0) + (run >= 3 ? 5 : !continuous && gap >= 7 ? 10 : 0));
      runs.set(id, run);
      last.set(id, Date.parse(day));
    }
  }
  return total;
}
function signedValue(log) {
  if (log.kind === 'balance-adjustment') return Number(log.balanceDelta) || 0;
  return log.category === 'good' ? Number(log.amount) || 0 : -Number(log.amount || 0);
}
function isExpense(log) {
  return log.category === 'bad' || log.category === 'store';
}
function balanceNow() {
  return coins(balanceCents);
}
function balanceAfter(activity, amount) {
  return balanceNow() + (activity.category === 'good' ? amount : -amount);
}
function weekStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.getTime();
}
function economySnapshot() {
  const recent = state.logs.filter(
      (l) => l.timestamp > Date.now() - 30 * 86400000 && l.kind !== 'balance-adjustment',
    ),
    income = sumCoins(
      recent.filter((l) => l.category === 'good'),
      (l) => l.amount,
    ),
    expenses = sumCoins(recent.filter(isExpense), (l) => l.amount),
    balance = available(),
    prices = state.activities
      .filter((a) => !a.archived && !isSmoking(a))
      .map((a) => {
        const base = Number(a.originalPrice) || Number(a.priceHistory?.[0]?.price) || a.price;
        return base > 0 ? a.price / base : 1;
      }),
    priceIndex = prices.length ? (prices.reduce((s, x) => s + x, 0) / prices.length) * 100 : 100;
  let pressure = 'balanced',
    pressureLabel = 'DENGELİ';
  if (recent.length >= 3 && income > 0 && balance > Math.max(income * 2, expenses * 2)) {
    pressure = 'surplus';
    pressureLabel = 'ENFLASYON BASKISI';
  } else if (recent.length >= 3 && expenses > income * 1.25 && balance < expenses * 2) {
    pressure = 'scarcity';
    pressureLabel = 'DEFLASYON RİSKİ';
  }
  return {
    income,
    expenses,
    balance,
    priceIndex,
    priceChange: priceIndex - 100,
    pressure,
    pressureLabel,
    recentCount: recent.length,
  };
}
function getPeriodLogs(a, start, end) {
  return logsFor(a.id).filter((l) => l.activityId === a.id && l.timestamp >= start && l.timestamp < end);
}
function getObservedPriceResponse(a, now = Date.now()) {
  const changes = state.priceHistory
      .filter((x) => x.id === a.id && Number.isFinite(Number(x.from)) && Number.isFinite(Number(x.to)))
      .sort((x, y) => y.date - x.date),
    change = changes[0];
  if (!change || now < change.date + 14 * 86400000) return null;
  const before = getPeriodLogs(a, change.date - 14 * 86400000, change.date),
    after = getPeriodLogs(a, change.date, change.date + 14 * 86400000),
    beforeRows = before.filter((l) => l.type === a.type),
    afterRows = after.filter((l) => l.type === a.type);
  if (beforeRows.length < 2 || afterRows.length < 2) return null;
  const beforeQty = beforeRows.reduce((s, l) => s + l.quantity, 0),
    afterQty = afterRows.reduce((s, l) => s + l.quantity, 0);
  if (!beforeQty) return null;
  return {
    priceDirection: Math.sign(change.to - change.from),
    usageChange: (afterQty - beforeQty) / beforeQty,
  };
}
function reviewPrices(manual = false) {
  const prices = new Map(state.activities.map((a) => [a.id, a.price]));
  const now = Date.now(),
    week = 7 * 86400000,
    windowMs = state.fullWeeks ? week : 14 * 86400000,
    economy = economySnapshot(),
    macroDelta = economy.pressure === 'surplus' ? 0.015 : economy.pressure === 'scarcity' ? -0.015 : 0,
    changed = [];
  for (const a of state.activities) {
    if (a.archived || isSmoking(a)) continue;
    const lastReview = state.activityReviews[a.id] || a.createdAt || now - windowMs;
    // A button press cannot bypass the weekly limit and repeatedly move prices.
    if (now - lastReview < week) continue;
    const end = state.fullWeeks ? weekStart() : now + 1,
      start = end - windowMs,
      cur = getPeriodLogs(a, start, end),
      prev = getPeriodLogs(a, start - windowMs, start),
      quantity = cur.reduce((s, l) => s + l.quantity, 0),
      prevQ = prev.reduce((s, l) => s + l.quantity, 0),
      n = cur.length,
      goal = a.target;
    let delta = 0;
    const reasons = [];
    if (a.category === 'store') {
      const demand = quantity,
        previous = prevQ;
      if (demand >= Math.max(3, previous * 1.35)) {
        delta = 0.05;
        reasons.push('Talep artışı');
      } else if (previous >= 3 && demand <= previous * 0.65) {
        delta = -0.05;
        reasons.push('Talep düşüşü');
      }
    } else if (n >= 2) {
      if (goal !== null && goal !== undefined && goal > 0) {
        const periodFactor =
            (state.fullWeeks ? 0.5 : 1) *
            (a.targetPeriod === 'day' ? 14 : a.targetPeriod === 'month' ? 14 / 30 : 2),
          target = goal * periodFactor,
          ratio = quantity / target,
          prior = prevQ / target;
        if (a.category === 'good') {
          if (ratio < 0.8) {
            delta = 0.06;
            reasons.push('Hedefin altında');
          }
        } else {
          if (ratio > 1.2) {
            delta = 0.07;
            reasons.push('Hedefin üzerinde');
          } else if (ratio < 0.65 && prev.length >= 2 && prior < 0.8) {
            delta = -0.04;
            reasons.push('Hedefin altında istikrarlı dönem');
          }
        }
      } else {
        if (prev.length >= 2) {
          if (a.category === 'good') {
            if (quantity < prevQ * 1.05) {
              delta = 0.04;
              reasons.push('Gelişim yavaşladı');
            }
          } else {
            if (quantity >= prevQ * 0.95) {
              delta = 0.05;
              reasons.push('Azalma yavaşladı');
            } else if (quantity < prevQ * 0.7) {
              delta = -0.025;
              reasons.push('Azalma istikrarlı');
            }
          }
        }
      }
    }
    // Compare relative unit prices only among activities with the same purpose and unit.
    if (n < 2) {
      delta = 0;
      reasons.length = 0;
    }
    const peers = state.activities.filter(
        (x) =>
          !x.archived &&
          x.id !== a.id &&
          x.category === a.category &&
          x.type === a.type &&
          (x.group || '') === (a.group || '') &&
          (x.difficulty || 'normal') === (a.difficulty || 'normal'),
      ),
      peerPrices = peers
        .map((x) => Number(prices.get(x.id)))
        .filter((x) => x > 0)
        .sort((x, y) => x - y);
    if (n >= 2 && (delta || macroDelta) && peerPrices.length) {
      const mid = Math.floor(peerPrices.length / 2),
        median = peerPrices.length % 2 ? peerPrices[mid] : (peerPrices[mid] + peerPrices[mid - 1]) / 2,
        relative = a.price / median;
      if (relative > 1.5) {
        delta -= 0.01;
        reasons.push('Benzer aktivitelere göre pahalı');
      } else if (relative < 0.67) {
        delta += 0.01;
        reasons.push('Benzer aktivitelere göre ucuz');
      }
    }
    // System wide point pressure is applied inside this activity's weekly review only.
    if (macroDelta && n >= 2) {
      delta += a.category === 'good' ? -macroDelta : macroDelta;
      reasons.push(macroDelta > 0 ? 'Genel coin birikimi' : 'Genel coin yetersizliği');
    }
    delta = Math.max(-0.08, Math.min(0.08, delta));
    const response = getObservedPriceResponse(a, now);
    if (response && delta) {
      const priceUp = response.priceDirection > 0,
        usageUp = response.usageChange > 0,
        aligned = a.category === 'good' ? (priceUp ? usageUp : !usageUp) : priceUp ? !usageUp : usageUp;
      if (aligned) {
        delta *= 0.75;
        reasons.push('Fiyat tepkisi beklenen yönde');
      } else if (delta > 0) {
        delta += 0.01;
        reasons.push('Fiyat tepkisi zayıf');
      } else delta *= 0.5;
    }
    delta = Math.max(-0.08, Math.min(0.08, delta));
    let proposed = null;
    if (delta) {
      const old = a.price,
        next = boundedPrice(old, a.category === 'good' ? Math.max(0, delta) : delta);
      if (next !== old)
        proposed = {
          date: now,
          id: a.id,
          name: a.name,
          from: old,
          to: next,
          reason: reasons.join(' · ') || 'Kademeli dengeleme',
        };
    }
    const mode = state.priceMode || 'auto';
    a.lastPriceReview = {
      date: now,
      reason:
        proposed?.reason ||
        (n < 2 ? 'Yeterli kayıt yok; fiyat aynı kaldı' : 'Fiyat dengeli; değişiklik gerekmedi'),
      from: a.price,
      to: proposed?.to ?? a.price,
      pending: !!(proposed && mode === 'confirm'),
    };
    if (proposed && mode === 'auto') {
      a.updatedAt = now;
      a.price = proposed.to;
      a.priceHistory = a.priceHistory || [];
      a.priceHistory.push({ date: now, price: a.price, reason: proposed.reason });
      state.priceHistory.push(proposed);
      changed.push(proposed);
    } else if (proposed && mode === 'confirm') {
      state.pendingPriceChanges = state.pendingPriceChanges || [];
      state.pendingPriceChanges = state.pendingPriceChanges.filter((x) => x.id !== a.id);
      state.pendingPriceChanges.push(proposed);
    } else if (proposed && mode === 'off')
      a.lastPriceReview.reason =
        'Otomatik değişim kapalı; önerilen fiyat ' + money(proposed.to) + ' coin';
    state.activityReviews[a.id] = now;
    if (
      goal !== null &&
      goal !== undefined &&
      goal > 0 &&
      a.category !== 'store' &&
      n >= 2 &&
      prev.length >= 2
    ) {
      const ratio =
          quantity /
          (goal *
            (state.fullWeeks ? 0.5 : 1) *
            (a.targetPeriod === 'day' ? 14 : a.targetPeriod === 'month' ? 14 / 30 : 2)),
        achieve = a.category === 'good' ? ratio > 1.35 : ratio < 0.55;
      a.targetStreak = achieve ? (a.targetStreak || 0) + 1 : 0;
      if (a.targetStreak >= 3 && !a.targetPromptPending) {
        a.targetPromptPending = true;
        a.suggestedTarget = Math.max(
          1,
          Math.round(
            quantity /
              ((state.fullWeeks ? 0.5 : 1) *
                (a.targetPeriod === 'week' ? 2 : a.targetPeriod === 'day' ? 14 : 14 / 30)),
          ),
        );
      }
    }
  }
  save();
  render();
  if (state.pendingPriceChanges?.length && state.priceMode === 'confirm') showPriceReview();
  else if (changed.length) toast(`${changed.length} fiyat haftalık gözden geçirmede güncellendi.`);
  else
    toast(
      manual
        ? 'Fiyatlar haftalık sınır içinde; yeni inceleme zamanı geldiğinde güncellenecek.'
        : 'Ekonomi gözden geçirildi.',
    );
  if (!state.pendingPriceChanges?.length) showTargetPrompt();
  return changed;
}

function showPriceReview() {
  const changes = state.pendingPriceChanges || [];
  if (!changes.length) return;
  document.getElementById('priceReviewSummary').innerHTML = changes
    .map(
      (x, i) =>
        `<div class="history-row"><input aria-label="Öneriyi uygula" type="checkbox" data-proposal="${i}" checked><span>${esc(x.name)}<small>${esc(x.reason)}</small></span><b>${money(x.from)} → ${money(x.to)}</b><small>${shortDate(x.date)}</small></div>`,
    )
    .join('');
  document.getElementById('priceReviewDialog').showModal();
}
function resolvePriceReview(approve) {
  const changes = state.pendingPriceChanges || [];
  for (const [i, x] of changes.entries()) {
    const a = state.activities.find((y) => y.id === x.id);
    if (!a || a.archived) continue;
    if (a.lastPriceReview) a.lastPriceReview.pending = false;
    if (
      !approve ||
      a.price !== x.from ||
      !document.querySelector('[data-proposal="' + i + '"]')?.checked
    )
      continue;
    a.updatedAt = Date.now();
    state.activityReviews[a.id] = a.updatedAt;
    x.date = a.updatedAt;
    a.price = x.to;
    a.lastPriceReview = { ...a.lastPriceReview, pending: false };
    a.priceHistory = a.priceHistory || [];
    a.priceHistory.push({ date: x.date, price: x.to, reason: x.reason });
    state.priceHistory.push(x);
  }
  state.pendingPriceChanges = [];
  save();
  document.getElementById('priceReviewDialog').close();
  render();
  toast(approve ? 'Önerilen fiyat değişiklikleri uygulandı.' : 'Mevcut fiyatlar korundu.');
  showTargetPrompt();
}
