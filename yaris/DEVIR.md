# Devir notu: pist yarışı oyunu

Bulut oturumundaki çalışmanın özeti (Aralık 2026). Yeni oturum önce bunu, sonra [roblox/README.md](roblox/README.md) ve [README.md](README.md) dosyalarını okusun. Kullanıcıyla Türkçe konuşuluyor.

## Sıradaki iş

Oyunu Roblox Studio'da ilk kez denemek ve çalışır hale getirmek. Kullanıcı Studio'yu kendi bilgisayarında açıp yapılmasını istiyor.

1. Studio'da `yaris/roblox/yaris.rbxlx` açık olmalı ve **Assistant → … → Manage MCP Servers → Enable Studio as MCP server** etkin olmalı (hızlı bağlantıdan Claude Code). Adımlar: https://create.roblox.com/docs/studio/mcp
2. Play modunda dene, Output'taki hataları düzelt.
3. Doğrula: pist kuruluyor, araba oluşuyor, oyuncu koltuğa oturuyor, gaz/fren/direksiyon/el freni çalışıyor, tur süresi sayıyor, R ve K tuşları çalışıyor.
4. Bak: yolda delik veya basamak, yolun üstüne çıkan arazi, düşme, kare hızı (yaklaşık 62 bin parça), telefon emülatörü.
5. Düzeltmeleri `roblox/src` içinde yap, `python uret.py` ile dosyayı yeniden üret (numpy gerekir), `lune run test/sinama.luau` ile sına (Lune 0.10), aynı dala commit edip gönder.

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
