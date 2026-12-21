# Apple Sağlık uyku aktarımı

## Kestirme bağlantısı

1. RISE LIFE → Ayarlar içinde otomatik uyku kaydını etkinleştir.
2. Kestirmeler'de aşağıdaki örnek biçiminde son 48 saatin JSON metnini üret. Birden fazla uyku günü aktarılabilir.
3. Metne URL kodlaması uygula. Sonucu https://mehmetkvrt.github.io/denge/#sleep= adresinin sonuna ekle.
4. URL'leri Aç eylemiyle adresi aç. RISE LIFE doğrulayıp yerel kaydı günceller.
5. Uyandı veya saat otomasyonuna kestirmeyi bağla. Kilitli cihazda erişim başarısızsa telefon açıldıktan sonra tekrar çalıştır.

Bağlantı parçası sunucuya HTTP isteğiyle gönderilmez. Tarayıcı geçmişi veya cihaz paylaşımı bağlantıyı açığa çıkarabilir. Uygulama açılışı gerekebilir. Safari ve Ana Ekran uygulaması farklı depolama alanları kullanıyorsa kayıtların aynı yerde göründüğünü cihazda doğrula. Otomatik kabul açıkken başka bir bağlantı da son 48 saate ait uyku özeti yazabilir. Güvenilmeyen bağlantıları açma.

## Otomasyonun sınırları ve çözüm planı

- Kilitli iPhone'da HealthKit verisi erişilemeyebilir. Uyandı otomasyonuna ek olarak telefon açıldığında veya RISE LIFE açıldığında tekrar dene. Veri yoksa sıfır uyku yazma. [Apple](https://developer.apple.com/documentation/healthkit/hkerror/errordatabaseinaccessible)
- Uyandı tetikleyicisi için Sağlık'ta uyku planı gerekir. Alternatif olarak saat tetikleyicisi seçilebilir. Otomasyonun hemen çalışmasına izin ver. [Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios)
- PWA arka planda sürekli çalışmaz. Kestirme dosyayı kaydedebilir, uygulama açılınca kullanıcı içe aktarabilir. Tam otomatik aktarım için güvenli bir yerel bağlantı veya yerel iOS uygulaması gerekir. Dosya yükleme şu anda elle yapılır.
- Üç saatten uzun boşluklar ayrı uyku bölümleri olarak değerlendirilir. Her bölüm son bitişin yerel gününe yazılır. Aynı günün çakışan aralıkları birleşir. Tekrar aktarılan aralıklar yeniden sayılmaz. Eski özetlerde aralık ayrıntısı yoksa eksik veriyle üzerine yazılmaz. Birden fazla saat kaynağı varsa tek kaynağı seç.
- Saatin kalite puanı her kaynakta HealthKit'e sunulmayabilir. Puan yoksa boş bırak ve yalnız mevcut ölçümleri göster. Puan ve coin kurallarını ayrıca belirle.
- Sağlık verisini URL sorgusuna veya herkese açık depoya koyma. Yedekler kişisel veri içerir, cihazda sakla.
- İçe aktarılan uyku özetleri tam JSON yedeğine dahildir ve birleştirmede güncelleme zamanı karşılaştırılır.

Kestirmeler'de Sağlık Örneklerini Bul eylemiyle Uyku seç. Şu anki tarihten 48 saat çıkarıp başlangıç sınırı olarak kullan, bitiş sınırını şu anki tarih yap. Bitiş tarihi bugün filtresini kaldır. Yalnızca uykuda geçirilen aralıkları (çekirdek, derin, REM veya uykuda) al. Yatakta ve uyanık örneklerini çıkar. Mümkünse tek bir kaynak seç.

Her örneğin başlangıç ve bitiş tarihini saat dilimi içeren ISO 8601 biçiminde metne dönüştür. Her biri için bir sözlük oluştur. Sözlükleri samples listesinde topla. Üst sözlüğe format alanını rise-life-sleep-v1 olarak ekle. JSON metnine dönüştürüp Dosyayı Kaydet ile .json uzantısıyla kaydet.

Örnek

~~~json
{"format":"rise-life-sleep-v1","samples":[{"start":"2026-12-18T23:30:00+03:00","end":"2026-12-19T07:00:00+03:00"}]}
~~~

RISE LIFE içinde Ayarlar → Uyku dosyası yükle ile dosyayı seç ve önizlemeyi onayla. Aynı uyanış gününün özeti yenilenir. Örtüşen aralıklar bir kez sayılır. Veriler cihazda tutulur. Otomatik coin hesabı ve saat kalite puanı aktarımı henüz uygulanmadı.
