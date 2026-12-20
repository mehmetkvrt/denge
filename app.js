const APP_VERSION = VERSION;
const DB_KEY = 'denge-economy-v1';
const starterActivities = [
  {
    id: 'book',
    name: 'Kitap okumak',
    category: 'good',
    type: 'minute',
    price: 2,
    originalPrice: 2,
    target: 150,
    targetPeriod: 'week',
    icon: '📚',
  },
  {
    id: 'smoke',
    name: 'Sigara içmek',
    category: 'bad',
    type: 'count',
    price: 10,
    originalPrice: 10,
    target: 10,
    targetPeriod: 'week',
    icon: '🚬',
  },
  {
    id: 'journal',
    name: 'Günlük tutmak',
    category: 'good',
    type: 'once',
    price: 25,
    originalPrice: 25,
    target: 5,
    targetPeriod: 'week',
    icon: '✍️',
  },
  {
    id: 'game',
    name: 'Oyun oynamak',
    category: 'store',
    type: 'minute',
    price: 5,
    originalPrice: 5,
    target: null,
    targetPeriod: 'week',
    icon: '🎮',
  },
];
const categoryNames = { good: 'İyi alışkanlıklar', bad: 'Kötü alışkanlıklar', store: 'Mağaza' };
const typeNames = { minute: 'Dakikalık', count: 'Adetli', once: 'Tek seferlik' };
const money = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(n) || 0);
const formatSigned = (n) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${money(Math.abs(Number(n) || 0))}`;
const shortDate = (d) =>
  new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(d));
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
let state = freshState(),
  currentFilter = 'all',
  selectedActivity = null,
  toastTimer,
  pendingBackup = null,
  pendingActivityBackup = null;
function toast(message, undoId) {
  const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (dialog) {
    let error = dialog.querySelector('.field-error');
    if (!error) {
      error = document.createElement('p');
      error.className = 'field-error';
      error.setAttribute('role', 'alert');
    }
    const input =
      dialog.querySelector('input:invalid,select:invalid,input:focus,select:focus') ||
      dialog.querySelector('#recordQty') ||
      dialog.querySelector('button.primary-btn');
    if (input?.matches('input,select')) (input.closest('label') || input).after(error);
    else if (input) input.before(error);
    else dialog.prepend(error);
    error.textContent = message;
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  if (undoId) {
    const undo = document.createElement('button');
    undo.textContent = 'Geri al';
    undo.onclick = () => {
      const i = state.logs.findIndex((l) => l.id === undoId);
      if (i >= 0) {
        removeLogAt(i);
        save();
        render();
        toast('Hareket geri alındı.');
      }
    };
    el.append(undo);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), undoId ? 5500 : 3500);
}
document.addEventListener('close', (e) => e.target.querySelector?.('.field-error')?.remove(), true);
function categoryIcon(a) {
  return esc(a.icon || { good: '✦', bad: '⌁', store: '◉' }[a.category]);
}
function activityRate(a) {
  const unit = a.type === 'minute' ? 'dk' : a.type === 'count' ? 'adet' : 'işlem';
  return `${money(a.price)} coin / ${unit}`;
}
function periodTitle(p) {
  return p === 'day' ? 'son 24 saat' : p === 'month' ? 'son 30 gün' : 'son 7 gün';
}
function amountLabel(a, q) {
  return a.type === 'minute'
    ? `${money(q)} dk`
    : a.type === 'count'
      ? `${money(q)} adet`
      : 'Tek seferlik';
}

function render() {
  document.querySelector('#priceReviewDialog .muted-copy').textContent = state.fullWeeks
    ? 'Tamamlanan son iki hafta karşılaştırıldı. Uygulanacak fiyatları seç.'
    : 'Son 28 gün karşılaştırıldı. Uygulanacak fiyatları seç.';
  document.getElementById('appVersion').textContent = 'Sürüm ' + APP_VERSION;
  document.getElementById('appVersionTop').textContent = 'v' + APP_VERSION;
  window.riseLife.render();
  document.getElementById('todayLabel').textContent = new Intl.DateTimeFormat('tr-TR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date());
  document.getElementById('correctedBalance').value = String(balanceNow());
  document.getElementById('priceMode').value = state.priceMode || 'auto';
}
function renderHome() {
  const balance = balanceNow(),
    week = state.logs.filter((l) => l.timestamp >= weekStart()).reduce((s, l) => s + signedValue(l), 0);
  document.getElementById('balance').textContent = money(balance);
  document.getElementById('balance').classList.toggle('balance-negative', balance < 0);
  document.getElementById('weekNet').textContent = `Bu hafta ${week > 0 ? '+' : ''}${money(week)} coin`;
  const economy = economySnapshot();
  document.getElementById('economyStatus').textContent =
    balance < 0 ? 'EKSİ BAKİYE' : economy.pressureLabel;
  document.getElementById('homeEmpty').classList.toggle(
    'hidden',
    state.activities.some((a) => !a.archived),
  );
  window.riseLife.decorateHome();
}
function esc(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function switchPage(name) {
  if (name === 'record') {
    openRecord();
    return;
  }
  document
    .querySelectorAll('.page')
    .forEach((p) => p.classList.toggle('active', p.dataset.page === name));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  if (name === 'settings') document.getElementById('correctedBalance').value = String(balanceNow());
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function openRecord(id) {
  const dialog = document.getElementById('recordDialog');
  selectedActivity = id ? state.activities.find((a) => a.id === id) : null;
  document.getElementById('recordTitle').textContent = selectedActivity
    ? 'Kaydı tamamla'
    : 'Aktivite seç';
  renderRecordContent();
  dialog.showModal();
}
function renderRecordContent() {
  document.querySelector('#recordDialog .field-error')?.remove();
  const el = document.getElementById('recordContent');
  if (!selectedActivity) {
    const active = state.activities.filter((a) => !a.archived);
    el.innerHTML = active.length
      ? `<div class="record-select-list">${active.map((a) => `<button type="button" class="record-choice" data-pick="${esc(a.id)}"><span class="activity-icon ${a.category}">${categoryIcon(a)}</span><span><b>${esc(a.name)}</b><small>${typeNames[a.type]} · ${activityRate(a)}</small></span></button>`).join('')}</div>`
      : '<div class="empty-hint">Önce Aktiviteler bölümünden bir aktivite oluştur.</div>';
    if (window.riseLife) window.riseLife.decorateRecordPicker();
    return;
  }
  const a = selectedActivity,
    qtyInput =
      a.type === 'minute'
        ? `<label>Süre <span class="label-hint">dakika veya saat.dakika</span><input id="recordQty" inputmode="decimal" placeholder="Örn. 35 veya 1.20" autocomplete="off"></label>`
        : a.type === 'count'
          ? `<label>Adet<input id="recordQty" inputmode="numeric" type="number" min="1" step="1" placeholder="Örn. 2"></label>`
          : '';
  el.innerHTML = `<div class="record-entry"><h3>${esc(a.name)}</h3><p>${categoryNames[a.category]} · ${activityRate(a)}</p>${qtyInput}<div class="record-totals"><div class="record-footer ${a.category === 'good' ? '' : 'negative'}"><span>İşlem değeri</span><b id="recordTotal">${money(a.price)} coin</b></div><div class="record-footer after-balance"><span>İşlem sonrası bakiye</span><b id="recordBalanceAfter">${formatSigned(balanceAfter(a, a.price))} coin</b></div></div><button type="button" class="primary-btn full" id="commitRecord">${a.type === 'once' ? '＋ Bir kez kaydet' : 'Kaydı tamamla'}</button><button type="button" class="text-btn full" id="changeActivity">Başka aktivite seç</button></div>`;
  if (a.type === 'once')
    document.getElementById('commitRecord').addEventListener('click', () => commit(1));
  else {
    const input = document.getElementById('recordQty');
    if (a.type === 'minute') durationPicker(input);
    input.addEventListener('input', updateRecordTotal);
    updateRecordTotal();
    document.getElementById('commitRecord').addEventListener('click', () => {
      const q = a.type === 'minute' ? parseDuration(input.value) : Number(input.value);
      if (!q || q <= 0 || !Number.isFinite(q) || (a.type === 'count' && !Number.isInteger(q))) {
        toast(
          a.type === 'minute'
            ? 'Geçerli bir süre gir. Saat.dakika girişinde dakika 00–59 olmalı.'
            : 'Adet tam sayı ve sıfırdan büyük olmalı.',
        );
        return;
      }
      commit(q);
    });
  }
  document.getElementById('changeActivity').addEventListener('click', () => {
    selectedActivity = null;
    document.getElementById('recordTitle').textContent = 'Aktivite seç';
    renderRecordContent();
  });
}
function parseDuration(text) {
  const s = String(text || '')
    .trim()
    .replace(',', '.');
  if (!s) return 0;
  if (!s.includes('.')) return /^\d+$/.test(s) ? Number(s) : NaN;
  const [h, m, ...rest] = s.split('.');
  if (rest.length || !/^\d+$/.test(h) || !/^[0-5]?\d$/.test(m || '')) return NaN;
  return Number(h) * 60 + Number(m);
}
function updateRecordTotal() {
  const a = selectedActivity,
    input = document.getElementById('recordQty');
  if (!input) return;
  const q = a.type === 'minute' ? parseDuration(input.value) : Number(input.value),
    amount = (Number.isFinite(q) ? q : 0) * a.price;
  document.getElementById('recordTotal').textContent = `${money(amount)} coin`;
  document.getElementById('recordBalanceAfter').textContent =
    `${formatSigned(balanceAfter(a, amount))} coin`;
}
function commit(quantity) {
  const a = selectedActivity;
  if (!a || blocked) return;
  const error = allowed(a, quantity);
  if (error) {
    toast(error);
    return;
  }
  const amount = coins(cents(a.price) * quantity);
  state.logs.push({
    id: uid(),
    activityId: a.id,
    name: a.name,
    category: a.category,
    type: a.type,
    quantity,
    dailyTarget: a.targetPeriod === 'day' ? a.target : null,
    unitPrice: a.price,
    amount,
    timestamp: Date.now(),
  });
  save();
  const resultingBalance = balanceNow();
  document.getElementById('recordDialog').close();
  selectedActivity = null;
  render();
  toast(
    `${a.name} kaydedildi · ${a.category === 'good' ? '+' : '−'}${money(amount)} coin · Yeni bakiye ${formatSigned(resultingBalance)}`,
    state.logs.at(-1).id,
  );
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    document
      .querySelector('.balance-card')
      .animate?.([{ opacity: 0.65 }, { opacity: 1 }], { duration: 300 });
}

document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]');
  if (tab) {
    switchPage(tab.dataset.tab);
    return;
  }
  const go = e.target.closest('[data-goto]');
  if (go) {
    switchPage(go.dataset.goto);
    return;
  }
  const rec = e.target.closest('[data-record]');
  if (rec) {
    openRecord(rec.dataset.record);
    return;
  }
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    selectedActivity = state.activities.find((a) => a.id === pick.dataset.pick);
    document.getElementById('recordTitle').textContent = 'Kaydı tamamla';
    renderRecordContent();
    return;
  }
  const edit = e.target.closest('[data-edit]');
  if (edit) {
    editActivity(edit.dataset.edit);
    return;
  }
  const restore = e.target.closest('[data-restore]');
  if (restore) {
    restoreActivity(restore.dataset.restore);
    return;
  }
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    removeActivity(remove.dataset.remove);
    return;
  }
  const detail = e.target.closest('[data-price-detail]');
  if (detail) {
    showPriceDetail(detail.dataset.priceDetail);
    return;
  }
  const logDetail = e.target.closest('[data-log-detail]');
  if (logDetail) {
    showActivityLogs(logDetail.dataset.logDetail);
    return;
  }
  if (e.target.id === 'addActivityBtn') newActivity();
});
document.getElementById('activityFilters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  currentFilter = b.dataset.filter;
  document.querySelectorAll('.filter').forEach((x) => x.classList.toggle('active', x === b));
  window.riseLife.renderActivities();
});
document.getElementById('activityForm').addEventListener('submit', saveActivity);
document
  .querySelector('[data-close-activity]')
  .addEventListener('click', () => document.getElementById('activityDialog').close());
document.getElementById('activityType').addEventListener('change', updatePriceUnit);
document.getElementById('periodSelect').addEventListener('change', renderStats);
document.getElementById('reviewPricesBtn').addEventListener('click', () => reviewPrices(true));
document.getElementById('targetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  finishTargetPrompt(true);
});
document.getElementById('applyTargetUpdate').addEventListener('click', () => finishTargetPrompt(true));
document.getElementById('keepTarget').addEventListener('click', () => finishTargetPrompt(false));
document.querySelector('[data-target-close]').addEventListener('click', () => finishTargetPrompt(false));
document.getElementById('targetDialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  finishTargetPrompt(false);
});
document.getElementById('settingsBtn').addEventListener('click', () => switchPage('settings'));
document.getElementById('correctBalance').addEventListener('click', () => {
  const desiredText = document.getElementById('correctedBalance').value,
    desired = Number(desiredText),
    current = balanceNow();
  if (Math.abs(desired) > 1e12 || !desiredText.trim() || !Number.isFinite(desired)) {
    toast('Geçerli bir bakiye gir.');
    return;
  }
  const delta = coins(cents(desired) - cents(current));
  if (Math.abs(delta) > 1e12) {
    toast('Düzeltme tutarı çok büyük.');
    return;
  }
  if (!delta) {
    toast('Bakiye zaten bu tutarda.');
    return;
  }
  const note = document.getElementById('balanceNote').value.trim();
  state.logs.push({
    id: uid(),
    kind: 'balance-adjustment',
    name: 'Bakiye düzeltmesi',
    category: 'adjustment',
    type: 'adjustment',
    quantity: Math.abs(delta),
    amount: Math.abs(delta),
    balanceDelta: delta,
    note,
    timestamp: Date.now(),
  });
  save();
  render();
  document.getElementById('balanceNote').value = '';
  toast('Bakiye düzeltmesi kaydedildi.');
});
document.getElementById('exportData').addEventListener('click', () => {
  state.lastBackup = Date.now();
  downloadBackup();
  save();
  render();
});
document.getElementById('exportActivityData').addEventListener('click', downloadActivityBackup);
document.getElementById('importActivityData').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    pendingActivityBackup = validateActivityBackup(JSON.parse(await file.text()));
    const when = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(pendingActivityBackup.createdAt),
      ),
      existingIds = new Set(state.activities.map((activity) => activity.id)),
      updates = pendingActivityBackup.activities.filter((activity) =>
        existingIds.has(activity.id),
      ).length;
    document.getElementById('activityBackupSummary').innerHTML =
      `<p><b>Yedek tarihi:</b> ${esc(when)}</p><p><b>İçindeki aktivite:</b> ${pendingActivityBackup.activities.length}</p><p><b>Var olanla aynı kimlikte:</b> ${updates} · bunların ayarları yedektekiyle güncellenecek.</p><p>Dosyada hareket veya bakiye bulunmuyor. Mevcut kayıtların korunacak.</p>`;
    document.getElementById('activityBackupDialog').showModal();
  } catch (error) {
    pendingActivityBackup = null;
    toast(
      'Aktivite yedeği açılamadı. Dosya geçersiz veya desteklenmeyen biçimde; mevcut veriler değişmedi.',
    );
    console.error(error);
  }
  event.target.value = '';
});
document.getElementById('importData').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  pendingBackup = null;
  try {
    pendingBackup = validateBackup(JSON.parse(await f.text()));
    const date = pendingBackup.createdAt
      ? new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(
          new Date(pendingBackup.createdAt),
        )
      : 'Tarih belirtilmemiş';
    document.getElementById('backupSummary').innerHTML =
      `<p><b>Yedek tarihi:</b> ${esc(date)}</p><p><b>Aktivite:</b> ${pendingBackup.activities.length} · <b>Hareket:</b> ${pendingBackup.logs.length}</p><p><b>Yedek bakiyesi:</b> ${formatSigned(backupBalance(pendingBackup))} coin</p><p><b>Mevcut bakiye:</b> ${formatSigned(balanceNow())} coin</p>`;
    document.getElementById('backupDialog').showModal();
  } catch (err) {
    pendingBackup = null;
    toast('Yedek reddedildi: eksik alan veya geçersiz biçim. Mevcut veriler değişmedi.');
    console.error(err);
  }
  e.target.value = '';
});
document.getElementById('resetData').addEventListener('click', () => {
  if (!confirm('Tüm kayıtları, aktiviteleri ve fiyat geçmişini kalıcı olarak silmek istiyor musun?'))
    return;
  state = freshState();
  save(true);
  render();
  toast('Veriler sıfırlandı.');
});
document.getElementById('activityDialog').addEventListener('click', (e) => {
  if (e.target === document.getElementById('activityDialog'))
    document.getElementById('activityDialog').close();
});
function setupUpdates() {
  const status = document.getElementById('updateStatus');
  const checkButton = document.getElementById('checkUpdates');
  const notice = document.getElementById('updateNotice');
  const workers = navigator.serviceWorker;
  document.getElementById('reloadApp').onclick = () => location.reload();
  if (!workers) {
    checkButton.disabled = true;
    status.textContent = 'Güncellemeleri denetlemek için uygulamayı HTTPS üzerinden aç.';
    return;
  }

  let registration,
    checking = false,
    lastCheck = 0;
  function readVersion() {
    workers.controller?.postMessage({ type: 'RISE_VERSION' });
  }
  workers.addEventListener('message', (event) => {
    if (event.source !== workers.controller || event.data?.type !== 'RISE_VERSION') return;
    const version = event.data.version;
    notice.hidden = version === APP_VERSION;
    if (!notice.hidden) status.textContent = 'v' + version + ' hazır. Yenile düğmesine dokun.';
  });
  workers.addEventListener('controllerchange', readVersion);

  function observe(worker) {
    if (!worker) return;
    const report = () => {
      if (worker.state === 'redundant') {
        status.textContent = 'Güncelleme yüklenemedi. Tekrar dene.';
      } else if (worker.state === 'activated') {
        status.textContent = '';
        readVersion();
      } else status.textContent = 'Uygulama dosyaları güncelleniyor…';
    };
    worker.addEventListener('statechange', report);
    report();
  }

  async function check(manual = false) {
    if (checking || (document.hidden && !manual)) return;
    if (!manual && Date.now() - lastCheck < 30000) return;
    checking = checkButton.disabled = true;
    if (manual) status.textContent = 'Kontrol ediliyor…';
    try {
      if (!registration) {
        registration = await workers.register('./sw.js', { updateViaCache: 'none' });
        registration.addEventListener('updatefound', () => observe(registration.installing));
        observe(registration.installing || registration.waiting);
      }
      if (!registration.installing && !registration.waiting) await registration.update();
      lastCheck = Date.now();
      if (manual && !registration.installing && !registration.waiting) {
        status.textContent = 'Yeni bir sürüm bulunamadı.';
      }
      readVersion();
    } catch (error) {
      status.textContent = 'Güncelleme kontrol edilemedi. İnternet bağlantını kontrol edip tekrar dene.';
      console.warn('RISE LIFE update', error);
    } finally {
      checking = checkButton.disabled = false;
    }
  }
  checkButton.onclick = () => check(true);
  document.addEventListener('visibilitychange', () => check());
  window.addEventListener('pageshow', () => check());
  window.addEventListener('online', () => check(true));
  check();
}
window.addEventListener('load', setupUpdates);

document.getElementById('priceMode').addEventListener('change', (e) => {
  state.priceMode = e.target.value;
  if (state.priceMode !== 'confirm') {
    state.pendingPriceChanges = [];
    for (const a of state.activities) if (a.lastPriceReview) a.lastPriceReview.pending = false;
  }
  save();
  toast('Fiyat inceleme tercihi kaydedildi.');
});
document.getElementById('snoozeTarget').addEventListener('click', () => finishTargetPrompt(false, true));
document.getElementById('backupForm').addEventListener('submit', (e) => e.preventDefault());
document.querySelector('[data-backup-cancel]').addEventListener('click', () => {
  pendingBackup = null;
  document.getElementById('backupDialog').close();
});
document.getElementById('backupDialog').addEventListener('cancel', () => {
  pendingBackup = null;
});
document.getElementById('cancelBackup').addEventListener('click', () => {
  pendingBackup = null;
  document.getElementById('backupDialog').close();
});
document
  .getElementById('activityBackupForm')
  .addEventListener('submit', (event) => event.preventDefault());
document.querySelector('[data-activity-backup-cancel]').addEventListener('click', () => {
  pendingActivityBackup = null;
  document.getElementById('activityBackupDialog').close();
});
document.getElementById('cancelActivityBackup').addEventListener('click', () => {
  pendingActivityBackup = null;
  document.getElementById('activityBackupDialog').close();
});
document.getElementById('activityBackupDialog').addEventListener('cancel', () => {
  pendingActivityBackup = null;
});
document.getElementById('applyActivityBackup').addEventListener('click', () => {
  if (!pendingActivityBackup) return;
  const count = pendingActivityBackup.activities.length;
  mergeActivityBackup(pendingActivityBackup);
  save();
  pendingActivityBackup = null;
  document.getElementById('activityBackupDialog').close();
  render();
  toast(`${count} aktivite yüklendi; hareket geçmişin ve bakiyen korundu.`);
});
document.getElementById('mergeBackup').addEventListener('click', () => {
  if (!pendingBackup) return;
  mergeBackup(pendingBackup);
  save();
  pendingBackup = null;
  document.getElementById('backupDialog').close();
  render();
  toast('Yedek hareket kimliklerine göre birleştirildi.');
});
document.getElementById('replaceBackup').addEventListener('click', () => {
  if (!pendingBackup) return;
  downloadBackup(state, '-guvenlik');
  state = pendingBackup;
  pendingBackup = null;
  save();
  document.getElementById('backupDialog').close();
  render();
  toast('Yedek yüklendi; önceki durum güvenlik yedeği olarak indirildi.');
});
document.getElementById('acceptPriceChanges').addEventListener('click', () => resolvePriceReview(true));
document.getElementById('rejectPriceChanges').addEventListener('click', () => resolvePriceReview(false));
document
  .querySelector('[data-price-review-cancel]')
  .addEventListener('click', () => resolvePriceReview(false));
document.getElementById('priceReviewDialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  resolvePriceReview(false);
});
async function updateStorageProtection() {
  const el = document.getElementById('storageProtectionStatus');
  if (!el) return;
  try {
    if (!navigator.storage?.persisted || !navigator.storage?.persist) {
      el.textContent =
        'Safari bu cihaz depolama korumasının durumunu bildirmiyor. Veriler normalde bu telefonda kalır; Safari web sitesi verilerini silmekten kaçın.';
      el.classList.add('is-unprotected');
      return;
    }
    let protectedStorage = await navigator.storage.persisted();
    if (!protectedStorage) protectedStorage = await navigator.storage.persist();
    if (protectedStorage) {
      el.textContent =
        'Cihaz depolama koruması etkin. Safari depolama baskısı nedeniyle uygulama verilerini otomatik temizlememelidir. Safari ayarlarından web sitesi verilerini elle silmek yine verileri kaldırabilir.';
      el.classList.add('is-protected');
    } else {
      el.textContent =
        'Safari depolama koruması isteğini kabul etmedi. Uygulamayı Ana Ekran simgesinden aç ve Safari ayarlarından web sitesi verilerini temizleme. Ek güvence için ara sıra JSON yedeği indir.';
      el.classList.add('is-unprotected');
    }
  } catch (error) {
    el.textContent =
      'Cihaz depolama koruması doğrulanamadı. Uygulama verileri tarayıcıda saklanır; ara sıra JSON yedeği indir.';
    el.classList.add('is-unprotected');
    console.warn('RISE LIFE storage persistence check failed', error);
  }
}
async function bootstrap() {
  try {
    await recover();
    document.body.classList.remove('app-loading');
    updateStorageProtection();
    refreshDay();
    receiveSleepFragment();
  } catch (e) {
    console.error(e);
    document.body.classList.remove('app-loading');
    warning(
      'Kayıtlar güvenle açılamadı. Depolamayı silmeden diğer sekmeleri kapatıp tekrar dene.',
      true,
    );
  }
}
let shownDay;
function refreshDay() {
  if (!ready || blocked) return;
  shownDay = dayKey(Date.now());
  if (
    state.activities.some(
      (a) =>
        !a.archived && Date.now() - (state.activityReviews[a.id] || a.createdAt || 0) >= 7 * 86400000,
    )
  )
    reviewPrices(false);
  else {
    render();
    if (state.pendingPriceChanges?.length && state.priceMode === 'confirm') showPriceReview();
    else showTargetPrompt();
  }
}
function checkDay() {
  if (!document.hidden && shownDay !== dayKey(Date.now())) refreshDay();
}
document.addEventListener('visibilitychange', checkDay);
setInterval(checkDay, 30000);
window.addEventListener('load', bootstrap);
