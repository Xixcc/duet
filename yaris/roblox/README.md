# Roblox sürümü

`yaris.rbxlx` dosyasını Roblox Studio'da aç (Dosya → Dosyadan aç) ve **Play**'e bas. Model yüklemek gerekmez: pist, arazi, ağaçlar, levhalar ve arabalar oyun başlarken betiklerle kurulur. Bu yüzden düzenleme görünümünde dünya boştur.

| Kumanda | Klavye | Telefon / oyun kolu |
|---|---|---|
| Gaz, fren, direksiyon | W A S D / ok tuşları | Roblox'un sürüş kumandası |
| El freni | Boşluk | "El freni" düğmesi / X |
| Piste dön | R | Ekrandaki düğme |
| Kuru / ıslak zemin | K | Ekrandaki düğme |

## Dosyalar

| Dosya | İş |
|---|---|
| `src/Ayar.luau` | Ölçek (3 stud = 1 m), sürtünme, araç ayarları |
| `src/PistKur.server.luau` | Dünyayı kurar, arabaları verir |
| `src/Surus.client.luau` | Sürüş, hız göstergesi, tur süresi |
| `src/Fizik.luau` | Süspansiyon, lastik tutunması, denge yardımı |
| `src/Geometri.luau` | Yol üçgenleri |
| `src/Veri*.luau` | `uret.py` üretir, elle değiştirilmez |

Betikleri değiştirdikten sonra `python uret.py` ile yer dosyasını yeniden üret. Studio'da yaptığın değişiklikler bu komutla **üzerine yazılır**.

## Sınama

```bash
lune run test/sinama.luau     # bu klasörden; Lune 0.10
```

Roblox dışında, aynı geometri ve araç fiziği modülleriyle otomatik pilot kuru ve ıslakta birer tam tur atar. Roblox motorunun kendisi sınanmaz: dosya henüz Studio'da açılıp denenmedi.

Harita verisi: © OpenStreetMap katkıcıları (ODbL). Bu atıf oyun içinde görünür, kaldırma. Oyuna "Nürburgring" adını ve logosunu koymak için izin gerekir.
