# RISE LIFE hesaplama ve analiz raporu

Bu rapor uygulamanın mevcut kodundaki kuralları sade dille açıklar. Coin burada yalnızca kişisel kullanım için puandır; fiyat ve ekonomi göstergeleri gerçek para, resmî enflasyon veya bilimsel nedensellik ölçümü değildir.

## 1. Bakiye nasıl hesaplanır?

Uygulama, başlangıç bakiyesini hareketlerden ayrı saklar. Güncel bakiye şu formülle her seferinde hareket geçmişinden yeniden hesaplanır:

`Güncel bakiye = açılış bakiyesi + iyi alışkanlık kazançları − kötü alışkanlık cezaları − mağaza harcamaları + bakiye düzeltmeleri`

Örnek: Açılış bakiyesi 20, iyi alışkanlık kazançları 80, cezalar 15, mağaza harcaması 30 ve bakiye düzeltmesi +5 ise sonuç `20 + 80 − 15 − 30 + 5 = 60 coin` olur. Bakiye eksiye düşebilir; harcama bu nedenle engellenmez.

Her hareket kendi birim fiyatını ve miktarını saklar. Tutar `birim fiyat × miktar` olarak kaydedilir. Dakikalık kayıtta miktar dakika, adetli kayıtta adet, tek seferlik kayıtta 1'dir. Sonradan hareket düzenlenir veya silinirse bakiye bu kayıtların yeni hâlinden tekrar hesaplanır.

## 2. Seviye ve XP

İyi alışkanlıklar dakika başına 1, adet başına 5, tek seferlik kayıtta 25 XP verir. Her aktivitenin bir günlük temel kazancı en fazla 120 XP olur. Üçüncü ardışık günden itibaren 5 XP, en az yedi takvim günü aradan sonra dönüşte 10 XP eklenir. Kayda yazılan günlük hedefe erişilirse 10 XP daha verilir. Günlük bonus toplamı aktivite başına 15 XP ile sınırlıdır. Eski hareketlerde günlük hedef bilgisi yoksa hedef bonusu uygulanmaz.

Seviye 2 eşiği 100 XP. Her sonraki aralık %1 büyür. Geçmiş düzenlendiğinde XP yeniden hesaplanır. Fiyatlar XP miktarını belirlemez.

## 3. Seri

Yerel takvimde iyi alışkanlık kaydedilen ardışık günler üçüncü günden itibaren rozet kazanır. Kötü alışkanlıklarda yalnızca gün sonunda uzak durulduğu onaylanan ve kullanım kaydı olmayan günler sayılır. Mağaza işlemlerine seri verilmez.

## 4. Hedef ve fiyat değerlendirmesi nasıl çalışır?

Fiyat incelemesi bir aktivite için en erken 7 günde bir yapılır. Varsayılan olarak sistem en yeni 14 günlük dönemi, hemen önceki 14 günlük dönemle karşılaştırır. Yeni dönemde en az 2 kayıt yoksa fiyat hareketi önerilmez. Hedefler bu karşılaştırmada 14 güne çevrilir:

- Günlük hedef × 14
- Haftalık hedef × 2
- Aylık hedef × 14/30

### Hedefi olan iyi alışkanlık

- Son 14 gündeki miktar, 14 günlük hedefin %80'inin altındaysa fiyat yaklaşık %6 artabilir.
- İyi alışkanlığın fiyatı otomatik olarak düşmez.

### Hedefi olan kötü alışkanlık

- Son 14 gündeki miktar hedefin %120'sinden fazlaysa maliyet yaklaşık %7 artabilir.
- Miktar hedefin %65'inden azsa ve önceki dönemde de en az 2 kayıtla hedefin %80'inin altında kalmışsa maliyet yaklaşık %4 düşebilir.

### Hedefi olmayan alışkanlık

Önceki 14 günde en az 2 kayıt bulunması gerekir.

- İyi alışkanlıkta kullanım önceki döneme göre %5'ten az artmışsa fiyat yaklaşık %4 artabilir.
- Kötü alışkanlıkta kullanım önceki döneme göre en az %95 seviyesinde kalmışsa maliyet yaklaşık %5 artabilir; %70'in altına inmişse yaklaşık %2,5 düşebilir.

### Mağaza ürünü

Talep, ürünün kayıtlarındaki miktar toplamıyla ölçülür. Ürün türü dakikalıysa bu dakika, adetliyse adet anlamına gelir; sistem burada ayrı bir "kaç kez satın alındı" sayacı kullanmaz.

- Son 14 günlük miktar en az 3 ise ve önceki dönemin en az %135'i olmuşsa fiyat yaklaşık %5 artabilir.
- Önceki dönem miktarı en az 3 iken yeni miktar öncekinin %65'i veya daha azına düşmüşse fiyat yaklaşık %5 azalabilir.

### Fiyatların birbirine ve genel bakiyeye göre ayarlanması

Sistem inceleme başında aynı kategori, zorluk, grup ve türdeki aktif öğelerin ortanca birim fiyatını karşılaştırma noktası olarak alır. Güncel fiyat ortancanın 1,5 katından yüksekse yaklaşık %1 azaltıcı; 0,67 katından düşükse yaklaşık %1 artırıcı düzeltme eklenebilir.

Son 30 günlük gelir/gider ve birikim dışındaki bakiye bir ekonomi sinyali oluşturur. En az 3 gerçek hareketten sonra bakiye, son 30 günlük gelirin iki katını ve giderin iki katını da aşıyorsa "coin birikimi" sinyali oluşabilir. Gider gelirden %25'ten fazla yüksek ve bakiye giderin iki katından düşükse "coin yetersizliği" sinyali oluşabilir. Bu sinyaller iyi alışkanlık ödüllerini ve harcama maliyetlerini küçük ters yönlerde ayarlamaya çalışır.

Bir fiyat değişikliği tek incelemede en fazla %8 ile sınırlıdır. Kullanıcı Ayarlar'dan otomatik uygulama, uygulamadan önce onay veya otomatik değişimi kapatma seçeneklerinden birini seçebilir. Onay seçeneğinde öneri kullanıcının kararını bekler.

Fiyat değişikliğinden sonra en az 14 gün geçip önceki ve sonraki 14 günlük dönemlerin ikisinde de en az 2 kayıt oluşursa kullanım farkı gözlemlenir. Beklenen davranış görülürse sonraki fiyat adımı yavaşlatılabilir; görülmezse küçük ek düzeltme yapılabilir. Bu karşılaştırma yalnızca gözlemdir: fiyatın davranış değişikliğine tek başına sebep olduğunu kanıtlamaz.

## 5. Hedef güncelleme önerisi

Hedefli bir alışkanlığın hem yeni hem önceki 14 günlük penceresinde en az 2 kayıt bulunmalıdır. İyi alışkanlık hedefin %135'ini art arda 3 haftalık değerlendirmede aşarsa; kötü alışkanlık hedefin %55'inin altına art arda 3 değerlendirmede inerse hedef önerisi çıkar.

Kullanıcı kabul ederse yeni hedef tek seferde öneriye eşitlenmez. Yeni hedef, eski hedefin %70'i ve önerinin %30'u ile hesaplanır. Kullanıcı mevcut hedefini koruyabilir veya bildirimi 30 gün erteleyebilir.

## 6. Analiz ekranındaki sayılar ve grafik

Seçilen 7 veya 30 günlük aralıkta grafik günlük; 3 aylık aralıkta haftalık; 12 aylık ve tüm dönem görünümünde aylık toplamlar kullanılır. Tüm dönem 36 aydan uzunsa yıllık toplam gösterilir. Grafik metin özetiyle de sunulur.

Analiz özetinde seçilen dönem için kazanım, harcama, net değişim, dönem sonu ve dönem başı bakiyesi, bakiye düzeltmeleri ve hareket sayısı gösterilir. Aktivite ayrıntıları miktarı ve işlem tutarını seçili dönemle karşılaştırır. Fiyat endeksi her aktif öğenin güncel fiyatının başlangıç fiyatına oranlarının eşit ağırlıklı ortalamasıdır; kullanım miktarına göre ağırlıklandırılmaz.

## 7. Hareket listesi ve verinin korunması

Ana sayfadaki son hareketler, tarihe göre en yeni 8 hareketle sınırlıdır; tüm geçmiş sınırsız olarak aşağıya eklenmez. Hareket düzenleme/silme geçmiş kaydını değiştirir ve bakiyeyi, seviyeyi ve analizleri tekrar hesaplatır. Yapılacaklar işaretini kaldırmak da o günün ilgili kazanım hareketini siler; uygulama onay sorar ve coin bakiyesini buna göre günceller.

Arşivlenmiş bir aktivite kalıcı silindiğinde aktivite kartı ve ona bağlı hedef/aktivite fiyat ayarları kaldırılır. Daha önce yapılmış hareket kayıtları silinmez; bu kayıtlar analiz toplamlarında ve hareket geçmişinde kalır. Silme öncesi onay penceresi bu sonucu açıklar.

Kayıtlar cihazın tarayıcı saklama alanında tutulur; JSON yedeği ayrı bir güvenlik kopyasıdır. IndexedDB güncel ve önceki sürümü, localStorage ikinci kopyayı tutar. Telefon ile bilgisayar arasında otomatik eşitleme yoktur.

## 8. İsteğe bağlı kurallar

Tamamlanan haftalar seçeneğinde pazartesi başlayan son iki tam hafta karşılaştırılır. Hedefler yedi güne ölçeklenir. Her inceleme başlangıç fiyatlarını kullanır. Sonuç iki ondalık basamağa yuvarlanıp %8 sınırı içinde tutulur. Uygun adım yoksa fiyat sabit kalır. Onaylı modda seçimler ayrı ayrı uygulanır.

Mağazada serbest mod eksi bakiyeye izin verir. Dengeli mod borç limitini, disiplinli mod sıfır sınırını kullanır. Kötü alışkanlık kayıtları borç nedeniyle engellenmez. Kullanılabilir bakiye toplam bakiyeden ayrılan birikimin çıkarılmasıyla bulunur.

Hareketler ekranında tam geçmiş sayfalar hâlinde gösterilir. Aktivite neti gelirden gider çıkarılarak bulunur. Toplam bakiye değişiminde düzeltmeler de sayılır. Ağırlıklı fiyat endeksinde son 30 günün her eşleşen hareketi bir oy alır. Gider senaryosu geçmiş 30 günlük toplamları kullanır ve kalıcı değişiklik yapmaz.
