# RISE LIFE

Türkçe, iPhone öncelikli kişisel alışkanlık ve coin uygulaması. Sunucu hesabı, üçüncü taraf API veya abonelik gerektirmez.

## Çalıştırma

Proje dizininde `py -m http.server 8000 --bind 127.0.0.1` komutunu çalıştırıp http://127.0.0.1:8000 adresini aç. iPhone için HTTPS üzerinden aç ve Safari paylaş menüsünden **Ana Ekrana Ekle** seç. İlk yükleme çevrimiçi olmalı.

## Günlük kullanım

- **Ana sayfa** bakiyeyi, XP seviyesini, son hareketleri ve favorileri gösterir. Favorileri sürükle veya yukarı okunu kullan. **Yapılacaklar → Gün sonu** bölümünden uzak durduğun kötü alışkanlıkları onayla.
- **Alışkanlıklar** ekranında üç noktayla düzenle veya arşivle. Günlük tek seferlik iyi alışkanlığı tekrar edilebilir yaparsan günlük görev listesinden çıkar. Hedef, miktar sınırı, zorluk ve fiyat karşılaştırma grubu ayrı ayarlanır.
- **Mağaza** ürünün birim bedelini ilk etkin dakikalık iyi alışkanlığın süresine çevirir. Bekleme süresi ve borç kuralı satış sırasında kontrol edilir.
- **Akışın → Tümünü gör** ekranında güne ve isme göre ara. Eski kayıtları düzenleyebilir veya silebilirsin. Yeni kayıtlardaki Geri al düğmesi kısa süre görünür.
- **Analiz** ekranındaki 35 günlük haritadan bir gün seç. Haftalık rapor, fiyatlar, hesap dökümü ve gider senaryosunu incele.
- **Ayarlar** üzerinden tema, birikim, harcama kuralı, fiyat dönemi ve onay biçimini değiştir.

## Veri ve geçiş

Eski verilerin bulunduğu tarayıcı, profil, protokol, alan adı ve portu koru. Güncellemeden önce JSON yedeği al. Eski biçimdeki yerel veriler açılışta kontrol edilir. Eski hareketlerin tutarı korunur. XP geçmiş hareketlerden hesaplandığı için önceki seviye değişebilir.

IndexedDB ana kayıtları, değişen hareketleri ve bir önceki sürümü kurtarmak için gereken farkı saklar. localStorage ikinci kopyadır. İki kopya da aynı cihazda olduğundan tarayıcı verilerini silmek ikisini birden kaldırabilir. Yedek indirme tarihi, indirme isteğini gösterir. Dosyanın gerçekten kaydedildiğini kontrol et. Yedekler şifrelenmez.

iPhone ve bilgisayar kendiliğinden eşitlenmez. Tam yedek birleştirmede aynı kimlikli hareketlerin son değişikliği ve silinme zamanı karşılaştırılır. Saatlerin doğru olması gerekir. Eşit zamanda yerel kayıt önceliklidir. Açılış bakiyesi ve kişisel tercihler yerel kalır. Aktivite yedeği yalnız tanımları taşır.

## Geliştirme

- Sürüm ve çevrimdışı önbellek anahtarı `version.js` içindedir. Yeni dosyaları `sw.js` listesine ekle.
- Metin eşleştirmeleri `metinler.js` içinde. Yeni metin için sol tarafa özgün ifadeyi, sağ tarafa karşılığını ekle.
- Hesaplama açıklamaları [analiz raporunda](ANALIZ_RAPORU.md).
- Birim testleri için `node --test tests/*.test.cjs` çalıştır.
- Node 22+ ve Chrome veya Edge ile `node tests/smoke-cdp.cjs` yerel tarayıcı testi çalışır. Gerekirse `CHROME_PATH` ile tarayıcı yolunu belirt. Test geçici profil kullanır ve canlı siteye bağlanmaz.
- Uyku analizi son yedi takvim günündeki kayıtlı gecelerin ortalamasını gösterir. Eksik günler sıfır olarak sayılmaz. Aktarımda saat dilimli ISO 8601 tarihleri gerekir.
- Tarayıcı testi için Playwright modülü ve Chrome bulunan ortamda `node tests/browser.cjs` çalıştır. Edge için PowerShell'de önce `$env:BROWSER='msedge'` ayarla. Test geçici tarayıcı profili kullanır.
