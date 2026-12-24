# Devir notu: pist yarışı oyunu

Bulut oturumundaki çalışmanın özeti (Aralık 2026). Yeni oturum önce bunu, sonra [roblox/README.md](roblox/README.md) ve [README.md](README.md) dosyalarını okusun. Kullanıcıyla Türkçe konuşuluyor.

## 2026-12-24 gece: açık dünya içeriği

Şehir yarışları, kurye işi, hız radarı, drift parası, altın jetonlar, harita, boya atölyesi,
gece/gündüz ve Cash sıralaması eklendi (ayrıntı: roblox/README.md).
Studio'da tek oyuncuyla sınandı: Downtown Loop 3 tur baştan sona (otomatik pilot, yoldan çıkmadan),
Boulevard Sprint başlatma ve yarıştan çıkma, kurye teslimi, radar, drift, boya, jeton,
araç satın alma, telefon düğmeleri; test pisti modunda yarış başlıyor. Output boş (DataStore uyarısı dışında).
Sonradan: Ring Road 2 tur ve Boulevard Sprint bitişi de sınandı; sprint bitişi şehir kenarından geri çekildi.
Sınanmadı: iki oyuncu, telefon emülatörü, DataStore kaydı.
Para dengesi tahmini; gerçek oyuncuyla ayarlanmalı.

## 2026-12-24: ilerleme sistemleri ve trafik

Seviye, görevler, günlük ödül, araç yükseltme, tur rekoru, trafik, kıl payı ödülü, kurye türleri,
yeni oyuncu ipuçları eklendi; kayıt UpdateAsync + yeniden denemeye geçti (ayrıntı: roblox/README.md).
Studio'da tek oyuncuyla sınandı. DataStore yolu hiç çalışmadı (yer yayınlanmadı): ilk yayında
kaydın gerçekten okunup yazıldığı doğrulanmalı. Telefon düğmeleri küçük ekran için büyütüldü (hesapla; gerçek cihazda bakılmadı).
İki oyuncu ve gerçek telefon ekranı hâlâ sınanmadı.

## Sıradaki iş

Açık dünya şehri, telefon/garaj ve sürdükçe para çalışıyor; dil İngilizce (ayrıntı: roblox/README.md, roblox/VARLIKLAR.md). Sıra: şehir içi yarış rotaları (mevcut yarış sistemini şehre bağlamak), iki oyuncuyla deneme, telefon emülatörü. Kullanıcıyla Türkçe konuşulur.

Dal: `claude/trusting-dijkstra-nrx7gu`. Pull request istenmedi.

## Kullanıcının istekleri, sırayla

1. Blender üretim oturumu; pist yarışı oyunu için parçalar, depoda toplu bir klasörde.
2. Nürburgring pisti, parça parça, asfalt sürtünmesi gibi fizikle.
3. Arazi ve çevre.
4. Oyunu Roblox'a çevirmek.
5. Roblox Studio'ya erişip oradan ilerlemek.

## Yapılanlar

- `parcalar/pist`: Nordschleife, 42 adlı parça (.blend + .glb), sürtünme verisi.
- `parcalar/arazi`, `parcalar/cevre`: 42 arazi karosu, ağaç, tribün, levha modelleri. Render'la görsel olarak bakılmadı.
- `roblox/`: dünyayı betikle kuran yer dosyası. Blender modellerini kullanmaz, aynı veriden üretir.

## Sınanan ve sınanmayan

- Roblox dışında: yol geometrisi, arazinin yolun altında kalması ve otomatik pilotla kuru/ıslak birer tur sınandı.
- Studio'da **hiçbir şey** sınanmadı. Roblox API kullanımı, kamera, koltuk, akış (StreamingEnabled) ve performans doğrulanmadı.
- İlk sınamalarda araba savruluyordu; çekiş kontrolü ve `denge_yardimi` (ESP) eklendi. Sürüş hissi elle denenmeli.

## Bilinen kabuller

Yol 9 m, yan eğim yalnızca Karussell'de 20°, yükseklik yumuşatılmış, kerb/bariyer/ağaç/tribün yerleri temsili, sürtünme tipik değerler. Harita verisi © OpenStreetMap katkıcıları (ODbL), atıf oyunda görünmeli. "Nürburgring" adı ve logosu için izin gerekir.
