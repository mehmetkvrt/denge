# RISE LIFE · Kişisel Ekonomi

Ücretsiz, Türkçe ve telefon öncelikli kişisel ekonomi PWA'sı. iPhone'da ana ekrana eklenebilir; bilgisayarda da tarayıcıdan kullanılabilir. Uygulama dış sunucuya kişisel hareket göndermez.

## Özellikler

- İyi alışkanlıklar, kötü alışkanlıklar ve ayrı Mağaza sekmesi; dakika, adet ve tek seferlik kayıtlar.
- Aktivite arama, emoji seçimi, favoriler ve adetli favorilerde ana sayfadan tek dokunuşla +1.
- Tek seferlik iyi alışkanlıklar için günlük Yapılacaklar listesi.
- Alışkanlık başına ardışık gün serisi.
- Yalnızca yaşam boyu iyi alışkanlık gelirinden hesaplanan seviye; harcama ve cezalar bu toplamı etkilemez.
- Analiz ekranında bakiye, aktivite bedeli ve seviye hesabının açıklaması.
- Hedefler, kontrollü dinamik fiyat incelemesi, işlem ve fiyat geçmişi.
- JSON yedeği, yerel kayıt ve IndexedDB yansısı, çevrimdışı uygulama kabuğu.

## iPhone'da kurulum ve kullanım

Siteyi iPhone Safari'de HTTPS adresinden aç, Paylaş menüsünden **Ana Ekrana Ekle** seç. Günlük kayıtları ana sayfadaki favori kartlarından veya alttaki **Kaydet** düğmesinden gir. Güncellemeler geçmiş hareketleri ve alışkanlıkları kullanan mevcut yerel veri alanını korur. Safari site verilerinin silinmesine karşı Ayarlar'dan düzenli JSON yedeği indir.

## Bilgisayarda açma

Proje klasöründe PowerShell açıp `py -m http.server 8000` komutunu çalıştır ve `http://localhost:8000` adresini aç. Geliştirme sunucusunu kapatmak için PowerShell penceresinde Ctrl+C kullan.

## Seviye hesabı

Seviye 2 eşiği 100 coin, seviye 3 eşiği 201 coin, seviye 4 eşiği 303,01 coindir. Eşik artış miktarı her seviyede önceki artışa göre %1 büyür. Birikimli yaşam boyu iyi alışkanlık gelirleri sayılır; mağaza harcamaları, kötü alışkanlıklar ve bakiye düzeltmeleri bu toplamdan düşülmez.

## Verilerin saklanması

Uygulama localStorage ve IndexedDB'de yedekli yerel kopya tutar. Önceki depolama kimlikleri korunmuştur; bu nedenle uygulama güncellemesi aynı tarayıcıdaki geçmişi kullanmaya devam eder. iPhone ve PC verisi otomatik eşitlenmez. JSON yedek dosyası okunabilir içerik taşır; paylaşma. GitHub'a uygulama kaynak kodunu göndermek kişisel hareket geçmişini göndermez.

## Sürüm yayımlama

Uygulama içindeki Ayarlar sayfasında sürüm etiketi görünür. Sürüm değişikliğinde `app.js` içindeki `APP_VERSION` ve `sw.js` içindeki önbellek anahtarı birlikte artırılmalı; GitHub'a gönderildikten sonra GitHub Pages yayını tamamlanınca iPhone'da uygulama yenilenmelidir.