# RISE LIFE · Kişisel Ekonomi

Ücretsiz, Türkçe ve iPhone öncelikli kişisel ekonomi PWA'sı. Bilgisayar tarayıcısında da kullanılabilir; hareket kayıtları cihazın tarayıcısında kalır.

## Özellikler

- Alışkanlık araması, en sık kullanılanlar önce sıralaması ve hızlı emoji seçenekleri.
- Ana sayfada favoriler; adetli favorilerde doğrudan +1; tek seferlik iyi alışkanlıklarda Yapıldı düğmesi.
- Mağaza için ayrı sekme, günlük ToDo ve en az 3 gün süren alışkanlık serileri.
- Arşivlenen aktiviteleri kalıcı olarak silme; geçmiş hareketleri ve analiz toplamları korunur.
- Adetli aktivite hedeflerinde tam sayı hedefi ve Türkçe virgüllü sayı girişi desteklenir; alan hataları anlaşılır mesajla bildirilir.
- Son 8 hareketi düzenleme veya kalıcı silme; değişiklikler bakiye, seviye ve analizleri yeniden hesaplar.
- İyi alışkanlıklardan yaşam boyu kazanılan coin ile seviye hesabı.
- Analiz ekranında anlaşılır bakiye ve fiyat hesaplama açıklaması.
- Proje içindeki `metinler.js` dosyasından uygulama yazılarını kod yapısına dokunmadan düzenleme.
- JSON yedekleme, localStorage ve IndexedDB yerel kopyası, çevrimdışı uygulama kabuğu.
- Tüm veriler için tam yedeğin yanında, hareket ve bakiyeyi içermeyen ayrı aktivite tanım yedeği alma ve yükleme.
- Kötü alışkanlıklar arayüzde bu adla gösterilir.

## iPhone'da kullanım

Safari'de güvenli HTTPS adresini aç, Paylaş menüsünden **Ana Ekrana Ekle** seç. Günlük işlemlere alt menüden ulaş. Ekran yakınlaştırması kapalıdır; form alanlarında Safari'nin klavyeyle otomatik yakınlaştırmasını önlemek için yazı boyutu iPhone uyumlu tutulur.

Kayıtlar Safari'nin cihaz içi alanında saklanır ve iPhone ile PC arasında eşitlenmez. Düzenli olarak **Ayarlar → Yedeği indir** seçeneğini kullan; JSON yedeğini başkalarıyla paylaşma.

## Bilgisayarda açma

Proje klasöründe PowerShell açıp `py -m http.server 8000` komutunu çalıştır, ardından `http://localhost:8000` adresini aç.

## Seviye hesabı

Seviye 2 eşiği 100 coin, seviye 3 eşiği 201 coin, seviye 4 eşiği 303,01 coindir. Her yeni seviye aralığı bir önceki artıştan %1 daha geniştir. Yalnızca yaşam boyu iyi alışkanlık geliri sayılır; ceza ve harcamalar seviyeyi düşürmez.

## Fiyat değerlendirmesi

Fiyatlar haftada en fazla bir kez değerlendirilir. Son 14 günlük miktar önceki 14 günle, hedefler ve benzer aktivite fiyatlarıyla karşılaştırılır. En az iki güncel kayıt olmadan değişiklik yapılmaz. Tek değerlendirmedeki fiyat değişimi %8 ile sınırlıdır. Mağazada talep, satın alınan miktar üzerinden ölçülür. Otomatik, onaylı ve kapalı inceleme seçenekleri Ayarlar'dadır. Bu kişisel puan ekonomisinin kuralıdır; resmi enflasyon ölçümü değildir.

## Verilerin korunması

Uygulama güncellemelerinde mevcut depolama anahtarları korunur; aynı tarayıcıdaki geçmiş kayıtlar devam eder. Bu yöntem tarayıcı verilerinin silinmesine karşı garanti vermez ve cihazlar arasında otomatik eşitleme sağlamaz. GitHub'a kaynak kodunu göndermek kullanıcının cihazındaki hareket kayıtlarını göndermez.

## Sürüm yayımlama

Güncel sürüm 1.0. Sürüm artırıldığında `app.js` sürüm numarası ile `sw.js` önbellek numarası birlikte güncellenir. GitHub Pages'e push sonrası iPhone'da yeni sürüm bildirimi çıktığında **Yenile** seç.
## Uygulama yazılarını düzenleme

Arayüz yazıları `metinler.js` dosyasındaki eşleştirme tablosundan düzenlenir. Sol taraftaki görünen metni koru, iki nokta üst üste sonrasındaki sağ değeri değiştir. Örneğin `"Mağaza": "Dükkan"` menüdeki “Mağaza” metnini değiştirir. Dosyayı kaydedip uygulamayı yenile. Dosya çevrimiçiyken güncel alınır, çevrimdışıyken son önbellekli kopya kullanılır.

Hesaplama kurallarının sade ama ayrıntılı açıklaması `ANALIZ_RAPORU.md` dosyasındadır. `icon-180.png` iPhone ana ekran simgesinde ve uygulamanın üst başlığında; `icon.svg` tarayıcı sekmesi simgesinde ve web manifestinde kullanılır.
