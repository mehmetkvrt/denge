function setActivityIdentityLocked(locked) {
  document.getElementById('activityCategory').disabled = locked;
  document.getElementById('activityType').disabled = locked;
  const note = document.getElementById('editWarning');
  note.textContent = locked
    ? 'Bu aktivitede geçmiş kayıtlar var. Kategori ve tür değişirse eski miktarlar anlamını yitirebilir. Yeni bir aktivite oluşturarak farklı kategori veya tür kullan.'
    : '';
  note.classList.toggle('hidden', !locked);
}
function editActivity(id) {
  const a = state.activities.find((x) => x.id === id);
  if (!a) return;
  document.getElementById('activityForm').reset();
  document.getElementById('editId').value = id;
  document.getElementById('activityDialogTitle').textContent =
    a.category === 'store' ? 'Ürünü düzenle' : 'Aktiviteyi düzenle';
  document.getElementById('priceLabel').textContent = 'Güncel fiyat';
  document.getElementById('activityName').value = a.name;
  document.getElementById('activityIcon').value = a.icon || '';
  document.getElementById('activityFavorite').checked = !!a.favorite;
  document.getElementById('activityCategory').value = a.category;
  document.getElementById('activityFavorite').disabled = a.category === 'store';
  document.getElementById('activityType').value = a.type;
  document.getElementById('activityPrice').value = a.price;
  document.getElementById('activityTarget').value = a.target ?? '';
  document.getElementById('activityTargetDetails').open = a.target !== null && a.target !== undefined;
  document.getElementById('targetPeriod').value = a.targetPeriod || 'week';
  fillRules(a);
  setActivityIdentityLocked(state.logs.some((l) => l.activityId === id));
  updatePriceUnit();
  document.getElementById('activityDialog').showModal();
}
function newActivity(category = 'good') {
  document.getElementById('activityForm').reset();
  document.getElementById('editId').value = '';
  document.getElementById('activityIcon').value = '';
  document.getElementById('activityFavorite').checked = false;
  document.getElementById('activityFavorite').disabled = category === 'store';
  document.getElementById('activityCategory').value = category;
  document.getElementById('activityTargetDetails').open = false;
  document.getElementById('activityDialogTitle').textContent =
    category === 'store' ? 'Yeni mağaza ürünü' : 'Yeni aktivite';
  document.getElementById('priceLabel').textContent = 'Başlangıç fiyatı';
  fillRules({});
  setActivityIdentityLocked(false);
  updatePriceUnit();
  document.getElementById('activityDialog').showModal();
}
function updatePriceUnit() {
  const t = document.getElementById('activityType').value,
    target = document.getElementById('activityTarget');
  document.getElementById('priceUnit').textContent =
    `coin / ${t === 'minute' ? 'dakika' : t === 'count' ? 'adet' : 'işlem'}`;
  target.inputMode = t === 'count' ? 'numeric' : 'decimal';
  target.placeholder = t === 'count' ? 'Tam adet gir' : 'Boş bırakılabilir';
}
function saveActivity(e) {
  e.preventDefault();
  const id = document.getElementById('editId').value,
    name = document.getElementById('activityName').value.trim(),
    price = Number(document.getElementById('activityPrice').value),
    targetRaw = document.getElementById('activityTarget').value.trim(),
    target = targetRaw === '' ? null : Number(targetRaw.replace(',', '.')),
    targetPeriod = document.getElementById('targetPeriod').value;
  let a = id ? state.activities.find((x) => x.id === id) : null;
  const hasLogs = !!(a && state.logs.some((l) => l.activityId === id)),
    category = hasLogs ? a.category : document.getElementById('activityCategory').value,
    type = hasLogs ? a.type : document.getElementById('activityType').value;
  if (!name || !Number.isFinite(price) || price <= 0 || price > 1e8) {
    toast('İsim ve fiyat bilgilerini kontrol et.');
    return;
  }
  if (target !== null && (!Number.isFinite(target) || target <= 0 || target > 1e12)) {
    toast('Hedefi sıfırdan büyük bir sayı olarak gir.');
    return;
  }
  if (type === 'count' && target !== null && !Number.isInteger(target)) {
    toast('Adetli aktivite hedefi tam sayı olmalı.');
    return;
  }
  const duplicate = state.activities.find(
    (x) =>
      x.id !== id &&
      !x.archived &&
      x.name.trim().toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR') &&
      x.category === category &&
      x.type === type,
  );
  if (duplicate) {
    toast(`“${duplicate.name}” aynı kategori ve türde zaten var.`);
    return;
  }
  if (a) {
    if (a.price !== price) {
      const previous = a.price;
      a.priceHistory = a.priceHistory || [];
      a.priceHistory.push({ date: Date.now(), price, reason: 'Kullanıcı düzenlemesi' });
      state.priceHistory.push({
        date: Date.now(),
        id: a.id,
        name: a.name,
        from: previous,
        to: price,
        reason: 'Kullanıcı düzenlemesi',
      });
    }
    if (a.target !== target || a.targetPeriod !== targetPeriod) {
      a.targetHistory = a.targetHistory || [];
      a.targetHistory.push({
        date: Date.now(),
        from: a.target ?? null,
        to: target,
        period: targetPeriod,
      });
      a.targetStreak = 0;
      a.targetPromptPending = false;
    }
    Object.assign(a, {
      name,
      category,
      type,
      price,
      target,
      targetPeriod,
      icon:
        document.getElementById('activityIcon').value.trim() ||
        a.icon ||
        { good: '🌱', bad: '⚠️', store: '🛍️' }[category],
      favorite: category !== 'store' && !!document.getElementById('activityFavorite').checked,
      updatedAt: Date.now(),
    });
  } else {
    a = {
      id: uid(),
      name,
      category,
      type,
      price,
      originalPrice: price,
      target,
      targetPeriod,
      icon:
        document.getElementById('activityIcon').value.trim() ||
        { good: '🌱', bad: '⚠️', store: '🛍️' }[category],
      favorite: category !== 'store' && !!document.getElementById('activityFavorite').checked,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      priceHistory: [{ date: Date.now(), price, reason: 'Başlangıç fiyatı' }],
    };
    state.activities.push(a);
  }
  readRules(a || state.activities.at(-1));
  save();
  document.getElementById('activityDialog').close();
  render();
  toast(id ? 'Aktivite güncellendi.' : 'Aktivite oluşturuldu.');
}
function removeActivity(id) {
  const a = state.activities.find((x) => x.id === id);
  if (
    !a ||
    !confirm(
      `“${a.name}” yeni kayıt listesinden çıkarılıp arşivlensin mi? Geçmiş hareketleri ve analizleri korunacak.`,
    )
  )
    return;
  a.updatedAt = Date.now();
  a.archived = true;
  a.archivedAt = Date.now();
  save();
  render();
  toast('Aktivite arşivlendi. Aktiviteler > Arşivlenenler bölümünden geri yükleyebilirsin.');
}
function restoreActivity(id) {
  const a = state.activities.find((x) => x.id === id);
  if (!a) return;
  a.updatedAt = Date.now();
  a.archived = false;
  a.archivedAt = null;
  save();
  currentFilter = 'all';
  document
    .querySelectorAll('.filter')
    .forEach((b) => b.classList.toggle('active', b.dataset.filter === 'all'));
  render();
  toast('Aktivite geri yüklendi.');
}
function deleteArchivedActivity(id) {
  const activity = state.activities.find((item) => item.id === id);
  if (!activity?.archived) return;
  const hasHistory = state.logs.some((log) => log.activityId === id);
  const message = hasHistory
    ? `“${activity.name}” arşivden kalıcı olarak silinsin mi? Aktivite ve hedef/fiyat ayarları silinecek; eski hareketlerin ve analiz toplamların korunacak.`
    : `“${activity.name}” arşivden kalıcı olarak silinsin mi?`;
  if (!confirm(message)) return;
  (state.deletedActivities ??= {})[id] = Date.now();
  state.activities = state.activities.filter((item) => item.id !== id);
  if (state.activityReviews) delete state.activityReviews[id];
  if (Array.isArray(state.pendingPriceChanges))
    state.pendingPriceChanges = state.pendingPriceChanges.filter((change) => change.id !== id);
  save();
  render();
  toast(
    hasHistory
      ? 'Aktivite silindi; eski hareketler analizlerde korundu.'
      : 'Arşivlenmiş aktivite kalıcı olarak silindi.',
  );
}
function showTargetPrompt() {
  const a = state.activities.find(
    (x) =>
      !x.archived &&
      x.targetPromptPending &&
      (!x.targetSnoozedUntil || x.targetSnoozedUntil < Date.now()),
  );
  if (!a) return;
  const dialog = document.getElementById('targetDialog');
  if (dialog.open) return;
  document.getElementById('targetDialogTitle').textContent = a.name;
  const performance =
    a.category === 'good'
      ? 'hedefini belirgin biçimde aştın'
      : 'hedeflediğinden daha az gerçekleştirdin';
  document.getElementById('targetDialogCopy').textContent =
    `${periodTitle(a.targetPeriod || 'week')} hedefin ${money(a.target)}. ${state.fullWeeks ? 'Tamamlanan son iki haftayı' : 'Son iki 14 günlük dönemi'} karşılaştırınca ${performance}. İstersen yeni hedefini belirle.`;
  document.getElementById('targetNewValue').value = a.suggestedTarget || a.target;
  dialog.showModal();
}
function finishTargetPrompt(update, snooze = false) {
  const a = state.activities.find(
    (x) =>
      !x.archived &&
      x.targetPromptPending &&
      (!x.targetSnoozedUntil || x.targetSnoozedUntil < Date.now()),
  );
  if (!a) return;
  if (snooze) {
    a.targetSnoozedUntil = Date.now() + 30 * 86400000;
    save();
    document.getElementById('targetDialog').close();
    toast('Hedef önerisi 30 gün ertelendi.');
    return;
  }
  if (update) {
    const next = Number(document.getElementById('targetNewValue').value);
    if (!Number.isFinite(next) || next <= 0 || next > 1e12) {
      toast('Yeni hedef sıfırdan büyük olmalı.');
      return;
    }
    const previous = a.target;
    a.updatedAt = Date.now();
    a.target =
      a.type === 'count'
        ? Math.max(1, Math.round(previous * 0.7 + next * 0.3))
        : Math.round((previous * 0.7 + next * 0.3) * 100) / 100;
    a.targetHistory = a.targetHistory || [];
    a.targetHistory.push({ date: Date.now(), from: previous, to: a.target });
    toast(`Hedef ${money(a.target)} değerine kademeli yaklaştırıldı.`);
  } else toast('Mevcut hedef korundu.');
  a.targetPromptPending = false;
  a.targetStreak = 0;
  delete a.suggestedTarget;
  delete a.targetSnoozedUntil;
  save();
  document.getElementById('targetDialog').close();
  render();
  setTimeout(showTargetPrompt, 0);
}
