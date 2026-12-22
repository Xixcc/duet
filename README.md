# Pervane

Tek başparmakla, dik ekranda, yolda oynanan bir oyun. Türkçe ve İngilizce, iOS ve Android.
*A one-thumb portrait game for the ride. Turkish and English, iOS and Android. [English below](#english).*

Bir gece kelebeğisin. Fenerlerin etrafında dönersin, bırakınca bir sonraki ışığa uçarsın.

## Neden yolda oynanır?

| Yolda olan | Oyundaki karşılığı |
|---|---|
| Tek elin boş | Tek hareket: basılı tut, bırak. Ekranın her yeri düğmedir, menüler başparmağın altındadır. |
| Araç sallanır | Nişan almak için bir noktaya dokunman gerekmez. Basılı tutmak zamanı yavaşlatır, çizgi nereye gideceğini gösterir. |
| Başını kaldırırsın | Fenerin etrafında dönerken güvendesin. Durak modunda hep böyledir; öbür modlarda sönen fenerler ve baykuş acele ettirir. |
| Telefon çalar, durak gelir | Oyun kendiliğinden durur ve her fenerde kaydeder. Uygulama kapansa da uçuş sürer. |
| Yolun belli | "Kaç durağın var?" 1, 3, 5 veya 10 durak seç. Bu modda kaybetmek yok. |
| İnternet yok | Çevrimdışı oynanır. Reklam yalnızca oyuncu ödül isterse açılır. |

## İçerik

- **Durak modu**, 60 bölümlük **Yolculuk** (5 dünya), **Sonsuz** ve herkese aynı olan **Günün uçuşu**
- **Kanat çırpışı:** havadayken dokun, fenere geri dön. İlk kaçırışta oyun zamanı durdurup kendisi öğretir.
- **Parıltı:** 10 akışta pervane ışıldar; polen iki kat olur, ağ ve yarasa yanar, baykuş yaklaşamaz.
- **Yavrular ve Yuva:** yol kıyısındaki yavruları peşine tak, durağa götür; yuva ağacı fener fener aydınlanır ve hediye verir.
- **Gece olayları:** baykuş kovalaması, elektrik kesintisi, şenlik. Her dünyanın son bölümünü baykuş tutar.
- **Gölge ve Düello:** bölümlerde en hızlı uçuşunla yarış. Düelloda arkadaşına kod gönder, aynı 24 fenerde senin gölgenle yarışsın; sunucu ve internet yok.
- **Canlı müzik:** iyi uçtukça vurmalılar girer. Her dünyanın ölçüsü ayrı: 4/4, 9/8, 6/8, 7/8, 10/8.
- 5 fener türü, ağlar, yarasalar, rüzgâr, camdan sekme; kalkan, ışık ve mıknatıs
- **İsteğe bağlı gelir:** ödüllü reklam ve iki tek seferlik paket. Rastgele kutu, abonelik, kendiliğinden açılan reklam yok ([docs/GELIR.md](docs/GELIR.md))
- 12 pervane, 8 iz, 3 güç, 21 görev, 21 başarım
- Tempo, sağ/sol el, yüksek kontrast, azaltılmış hareket, titreşim ayarları

## Çalıştırma

```bash
npm install
npm run dev        # tarayıcıda
npm test           # oyun kuralları, 60 bölümün bitirilebilirliği, kayıt, çeviriler
npm run build && npm run smoke   # Chromium'da uçtan uca (Playwright gerekir)
npm run perf       # kare başına işlem süresi (eski telefon tahminine ölçekli)
npm run android    # derle, eşitle, Android Studio'yu aç
npm run ios        # derle, eşitle, Xcode'u aç (Mac gerekir)
npm run assets     # simge ve açılış ekranlarını yeniden çiz
```

Mağazaya çıkış adımları: [docs/YAYIN.md](docs/YAYIN.md). Mağaza metinleri: [docs/STORE.md](docs/STORE.md). Gizlilik: [docs/PRIVACY.md](docs/PRIVACY.md).

## Kod haritası

| Klasör | İçerik |
|---|---|
| `src/core` | Oyun kuralları. Ekrandan bağımsız ve aynı tohumla hep aynı sonucu verir. |
| `src/core/flight.ts` | Uçuş fiziği. Oyun, nişan çizgisi, bölüm üretici ve testler aynı kodu kullanır. |
| `src/core/ghost.ts` | Uçuş kaydı, gölge ve düello kodu |
| `src/core/course.ts` | Fener dizilimi. Her sıçrayış kabul edilmeden önce gerçekten yapılabilir mi diye denenir. |
| `src/core/worlds.ts` | Dünyalar, modlar ve zorluk ayarları |
| `src/render`, `src/audio` | Çizimler ve sesler. Hepsi kodla üretilir, dış dosya yoktur. |
| `src/meta` | Kayıt, görevler, başarımlar, dolap |
| `src/monetize` | Ödüllü reklam, satın alma ve yayından önce doldurulacak ayarlar |
| `src/i18n` | Türkçe ve İngilizce metinler |
| `src/ui` | Ekranlar ve uygulama akışı |

## English

You are a moth. You circle lanterns, and when you let go you fly to the next light.

One gesture does everything: hold to slow time, release to fly, anywhere on the screen. Circling is safe (except on lanterns that burn out), the game pauses itself when you leave, and it saves at every lantern. Pick how many stops you have left (1, 3, 5 or 10) and the flight lasts about as long as the ride. Tap in mid-air to beat your wings and turn back to a lantern. Fly well and you start to shine. Lead little moths home to light up the nest tree, outrun the owl, cross a blackout or a fair, and send a friend a duel code: they race your shadow over the same 24 lanterns, with no server involved. There are also 60 levels in 5 worlds, an endless mode and a shared daily flight. It works offline. Ads play only when the player asks for a reward, and there are two optional one-time packs.

Built with TypeScript, Canvas and Capacitor. The commands above work the same way; the release steps are in [docs/YAYIN.md](docs/YAYIN.md).

Fonts: Grandstander and Atkinson Hyperlegible Next, both under the SIL Open Font License.
