# RISE LIFE Uyku kestirmesi

Bu tarif iPhone Kestirmeler düzenleyicisinde kurulmalıdır. Apple'ın imzalı kestirme paylaşımı için bir Apple cihazı gerekir. Windows üzerinde imzalı bir .shortcut dosyası üretilmedi.

1. Kestirmeler'de yeni kestirme aç ve adını RISE Uyku koy.
2. Sağlık Örneklerini Bul eyleminde türü Uyku seç. Başlangıcı şu anki tarihten 48 saat önce, sonu şu anki tarih yap. Bitiş tarihi bugün filtresini kaldır. Uykuda değerlerini seç. Yatakta ve uyanık kayıtlarını dışarıda bırak. Tek saat kaynağı kullan.
3. Sonuç boşsa kestirmeyi durdur. Her biriyle Yinele içinde başlangıç ve bitiş tarihini ISO 8601 olarak biçimlendir. Her örnek için start ve end anahtarlı sözlük oluştur. Sözlükleri bir listede biriktir.
4. format = rise-life-sleep-v1 ve samples = liste içeren sözlüğü JSON metnine dönüştür. Metne URL kodlaması uygula.
5. Metin eylemine https://mehmetkvrt.github.io/denge/#sleep= yazıp kodlanmış metni sonuna ekle. URL'leri Aç eylemine bu metni ver.
6. RISE LIFE Ayarlar'da otomatik uyku kaydını etkinleştir. İlk çalıştırmada Sağlık okuma iznini ver.
7. Kestirmeler → Otomasyon → Uyku → Uyandı veya saat tetikleyicisini seç. RISE Uyku kestirmesini hemen çalıştıracak şekilde ayarla.

Kilitli cihazda Sağlık erişimi başarısız olabilir. Telefon açıldıktan sonra ikinci bir saat tetikleyicisiyle yeniden dene. URL açılması Safari'yi açabilir. Safari ve Ana Ekran uygulaması depolarının aynı olduğunu doğrula.

Apple belgeleri

- https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios
- https://support.apple.com/en-gb/guide/shortcuts/apdf01f8c054/ios
- https://developer.apple.com/documentation/healthkit/hkerror/errordatabaseinaccessible
