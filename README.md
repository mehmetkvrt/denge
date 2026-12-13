# Denge · Kişisel Ekonomi

Ücretsiz, Türkçe ve mobil odaklı kişisel ekonomi PWA'sı. Harici servis veya hesap gerektirmez; kayıtlar bu cihazın tarayıcısında tutulur.

## Özellikler

- İyi alışkanlık, kötü alışkanlık ve mağaza aktiviteleri; dakikalık, adetli ve tek seferlik türler.
- Kayıt anında fiyatın otomatik hesaplanması ve bakiyenin güncellenmesi.
- Dakika alanında `128`, `2.08` veya `2,08` girişi. Saat ve dakika biçiminde `2.08`, 128 dakikaya çevrilir.
- Günlük, haftalık ve aylık hedefler; hedef ve talebe göre haftalık fiyat gözden geçirmesi.
- Gelir, gider, dönem başı ve güncel bakiye, aktiviteye göre dönem ayrıntıları ve tam kayıt geçmişi, hedef/fiyat geçmişi ve fiyat değişimi sonrası kullanım karşılaştırması.
- 7 gün, 30 gün, 3 ay, 12 ay ve tüm dönem için grafikler; uzun dönem grafikleri kaydırılabilir.
- JSON yedekleme ve geri yükleme, çevrimdışı açılış, ana ekrana eklenebilir arayüz.
- Mağaza işleminde toplam bedel ve işlem sonrası bakiye; eksi bakiye işlemi engellenmez.
- Tarihli bakiye düzeltme hareketleri, aktivite arşivleme ve geri yükleme.
- Yedek yüklemeden önce tarih, aktivite/hareket sayısı ve bakiye önizlemesi; güvenlik yedeği, değiştirme veya kimliğe göre birleştirme.
- Hedef kartlarında kayan dönem tarihleri; fiyat değişikliği gerekçeleri, sonraki inceleme tarihi ve otomatik fiyat ayarları.
- Günlük/haftalık/aylık grafik toplulaştırması ve grafik için metinsel özet.
- YerelStorage'a ek olarak IndexedDB yansıması ve kayıt alanı hatasında görünür uyarı.

## Bilgisayarda açma

Proje klasöründe PowerShell ile `py -m http.server 8000` komutunu çalıştırıp `http://localhost:8000` adresini aç. Düz dosya olarak da açılır; çevrimdışı PWA özellikleri için bir web sunucusu kullan.

## iPhone'da kullanma

iPhone Safari'de sitenin güvenli HTTPS adresini aç, Paylaş menüsünden **Ana Ekrana Ekle** seç. İlk açılış çevrimiçi olmalı; sonrasında uygulama kabuğu çevrimdışı açılabilir. Uygulama sunucuya veri göndermez. Veriler her cihazın tarayıcısında ayrı tutulur; iPhone ile PC arasında otomatik eşitleme yoktur. İki cihazda aynı veriyi kullanmak için bir cihazdan yedeği indirip diğerinde yükle. Safari site verileri temizlenirse yerel kayıtlar silinebilir; **Ayarlar → Yedeği indir** ile düzenli yedek al.

Bu klasör statik web dosyalarından oluşur ve herhangi bir ücretli servis gerektirmez. iPhone'dan erişim için bu dosyaların HTTPS üzerinden yayımlanması gerekir; yayımlama hedefi seçilmediği için dosyalar şu an yerel çalışma alanındadır.

## Fiyatlama yaklaşımı

Fiyatlar haftada en fazla bir kez gözden geçirilir ve tek incelemede değişim %8 ile sınırlıdır. Hedefli iyi alışkanlıklarda düşük performans ödül fiyatını yükseltebilir; hedefin istikrarlı biçimde aşılması fiyatı düşürebilir. Kötü alışkanlıklarda yön tersidir. Hedefsiz alışkanlıklarda son dönemler karşılaştırılır; mağazada talep kayıtların miktarıyla ölçülür. Aynı kategori ve türdeki benzer fiyatlar küçük bir düzeltme sağlar.

Ekonomi baskısı sinyali, son 30 günlük gelir/gider ve mevcut bakiyeye dayalı bir kişisel puan dengesi sezgisidir. Fiyat endeksi her aktif öğenin güncel birim fiyatını kendi başlangıç fiyatına oranlayıp eşit ağırlıkla toplar; resmi tüketici enflasyonu ölçümü değildir. Fiyat değişikliğinin ardından 14 günlük kullanım miktarı, önceki 14 günle karşılaştırılır; bu karşılaştırma gözlemseldir ve tek başına nedensellik kanıtlamaz.

İki 14 günlük pencerede de en az iki kayıt varsa fiyat tepkisi sonraki haftalık adımı etkiler: beklenen yöndeki tepki adımı dörtte bir yavaşlatır; zayıf tepki küçük bir ek düzeltme doğurabilir. Her durumda haftalık toplam fiyat değişimi %8 sınırını aşmaz.

Fiyat inceleme tercihi Ayarlar'dan otomatik uygulama, değişiklik öncesi onay veya otomatik değişimi kapatma olarak seçilebilir. En az iki hareket olmadan fiyat değişmez. Bu değerlendirmeler yalnızca kişisel puan sistemi içindir.

## Veri ve yedek güvenliği

Veriler bu tarayıcıda kalır ve sunucuya gönderilmez. Uygulama veriyi localStorage'da tutup IndexedDB'ye ek bir kopya yazar; bu, tarayıcı/site verilerinin silinmesine karşı kesin koruma sağlamaz. JSON dosyası okunabilir olduğundan paylaşılmamalıdır. Yükleme önizlemesi yanlış dosyanın fark edilmesine yardımcı olur; “yerine koy” öncesi mevcut durum ayrıca indirilir. Birleştirme hareket kimliklerine göre tekrarları atlar. iPhone ve PC arasında otomatik eşitleme yoktur.

## Sürüm

Uygulama içindeki Ayarlar > Bu uygulama bölümünde görünen sürüm etiketi app.js içindeki APP_VERSION değerinden gelir. Yeni sürüm yayımlarken bu değeri ve sw.js önbellek anahtarını artır.

