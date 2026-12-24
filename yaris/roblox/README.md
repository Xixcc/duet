# Roblox sürümü

Açılan mod `src/Ayar.luau` içindeki `PIST`: `sehir` (açık dünya, varsayılan), `test` (kısa yarış pisti), `nordschleife`. Oyunun dili İngilizce. Varlık ve telif kaydı: [VARLIKLAR.md](VARLIKLAR.md).

**Açık dünya:** oyuncu parkta yaya başlar, telefondan (T) Garage'a girip aracını alır. Sürdükçe para kazanır (metre × 0,25 × aracın çarpanı) ve yeni araç satın alır. Kayıt (DataStore) yer yayınlanınca çalışır. Şehirde henüz yarış yok; yarış sistemi `test` ve `nordschleife` modlarında.


`yaris.rbxlx` dosyasını Roblox Studio'da aç (Dosya → Dosyadan aç) ve **Play**'e bas. Model yüklemek gerekmez: pist, arazi, ağaçlar, levhalar ve arabalar oyun başlarken betiklerle kurulur. Bu yüzden düzenleme görünümünde dünya boştur.

| Kumanda | Klavye | Telefon / oyun kolu |
|---|---|---|
| Gaz, fren, direksiyon | W A S D / ok tuşları | Roblox'un sürüş kumandası |
| El freni | Boşluk | "El freni" düğmesi / X |
| Piste dön (yarışta son sayılan noktaya) | R | Ekrandaki düğme |
| Kuru / ıslak zemin (yalnız serbest sürüşte) | K | Ekrandaki düğme |

## Yarış sistemi

Lobi → geri sayım → yarış → sonuç döngüsü sunucuda döner. Oyuncu "Yarışa katıl"a basar ve rota kartına dokunarak oy verir. Sıra, tur ve süreyi sunucu tutar.

- Yeni rota: `src/Rotalar.luau` listesine bir satır (`tur` ya da `sprint`). Kurallar aynı dosyada; `min_oyuncu` sınama için 1, yayında 2 yapılmalı.
- Yeni pist: `src/Pistler.luau`. Açılan pist `src/Ayar.luau` içindeki `PIST` (`test`: 1,2 km deneme pisti, `nordschleife`: 20 km).

## Açık dünya (PIST = "sehir", varsayılan)

Telefon (T tuşu ya da PHONE): Garage, Races, Courier, Paint. Sol üstte şehir haritası.

| Para kaynağı | Kural | Dosya |
|---|---|---|
| Sürüş | metre başına 0.25 x araç çarpanı | SehirSunucu, Arabalar |
| Yarış | Downtown Loop, Boulevard Sprint, Ring Road Grand Prix; km başına 600/350/200/100, tek başına %40 | Rotalar, YarisSunucu |
| Kurye | metre başına 0.6 x çarpan; zamanında teslim serisi en çok x2, geç teslim yarı ücret | Isler |
| Hız radarı | 6 nokta, 100 km/s üstü her km/s için 2 x çarpan, 20 sn bekleme | Isler |
| Drift | yan kayma süresi ve hızına göre | Isler |
| Altın jeton | 24 adet, 75 x çarpan, 4 dk sonra geri gelir | Isler |

Bir gün 12 dakika sürer; gece sokak lambaları, pencereler ve farlar yanar.
Boya 250, seçim araç başına kaydedilir.

### İlerleme ve trafik

| Sistem | Kural | Dosya |
|---|---|---|
| Seviye | XP = kazanılan para; n. seviye 400 x (n-1)² XP; ödül 150 x seviye | Ilerleme, SehirSunucu |
| Görevler | aynı anda 3; biten yerine yenisi gelir, hedef ve ödül büyür | Ilerleme |
| Günlük ödül | 200 x gün serisi (en çok 7) | Ilerleme |
| Yükseltme | motor +%8, lastik +%5, fren +%10; 3 kademe, araç başına | Ilerleme, Fizik |
| Rekor | rota başına kişisel en iyi süre | YarisSunucu, SehirSunucu |
| Trafik | 27 araba, konum yalnızca sunucu saatinden; yavaşken içinden geçilir | Trafik, TrafikCiz |
| Kıl payı | trafiğin 1,9–4 m yanından hızlı geçiş, seri x8'e kadar | Isler |
| Kurye türleri | Parcel, Express (x1.8), Fragile (x1.7, darbede hasar) | Isler |

Kural sınaması: `test/ilerleme.luau` (Studio komut satırında, 551 kontrol).

## Dosyalar

| Dosya | İş |
|---|---|
| `src/Ayar.luau` | Ölçek (3 stud = 1 m), sürtünme, araç ayarları |
| `src/PistKur.server.luau` | Dünyayı kurar, arabaları verir |
| `src/Surus.client.luau` | Sürüş, hız göstergesi |
| `src/Rotalar.luau`, `src/YarisKurallari.luau` | Rotalar; ilerleme, tur, sıralama |
| `src/YarisSunucu.server.luau` | Lobi, geri sayım, bitiş, sonuç |
| `src/YarisArayuz.client.luau`, `src/Arayuz.luau` | Yarış arayüzü ve ortak arayüz dili |
| `src/Pistler.luau` | Pist kaydı |
| `test/otopilot.luau` | Studio'da Play sırasında arabayı kendi süren sınama betiği |
| `src/Fizik.luau` | Süspansiyon, lastik tutunması, denge yardımı |
| `src/Geometri.luau` | Yol üçgenleri |
| `src/Veri*.luau` | `uret.py` üretir, elle değiştirilmez |

Betikleri değiştirdikten sonra `python uret.py` ile yer dosyasını yeniden üret. Studio'da yaptığın değişiklikler bu komutla **üzerine yazılır**.

## Sınama

```bash
lune run test/sinama.luau     # bu klasörden; Lune 0.10
```

Roblox dışında, aynı geometri ve araç fiziği modülleriyle otomatik pilot kuru ve ıslakta birer tam tur atar. Roblox motorunun kendisi sınanmaz.

Studio'da (Aralık 2026) tek oyuncuyla denendi: deneme pistinde sprint yarışı baştan sona, Output'ta hata yok. Henüz denenmeyenler: iki ve daha çok oyuncu, devre (turlu) yarışın yarış sistemiyle bitişi, telefon ve oyun kolu. `sinama.luau` bu değişikliklerden sonra çalıştırılmadı (bilgisayarda Lune yok).

Harita verisi: © OpenStreetMap katkıcıları (ODbL). Bu atıf oyun içinde görünür, kaldırma. Oyuna "Nürburgring" adını ve logosunu koymak için izin gerekir.
