# Pist yarışı: parçalar

Pist yarışı oyunu için Blender parçaları. Pervane'nin derlemesine girmez.

| Klasör | İçerik |
|---|---|
| `parcalar/pist` | Yol parçaları: düzlük, viraj, rampa, başlangıç çizgisi |
| `parcalar/arac` | Arabalar, tekerlekler |
| `parcalar/cevre` | Bariyer, tribün, tabela, ağaç |
| `betikler` | Parçaları üreten Python (`bpy`) betikleri |
| `onizleme` | Render alınmış PNG'ler |

## Kurallar

- Ölçü: 1 birim = 1 metre.
- Dosya adı: küçük harf, Türkçe karaktersiz, tireli (`viraj-90.glb`).
- Her parça `.blend` (kaynak) ve `.glb` (oyuna giren) olarak aynı klasörde durur.

## Nordschleife

`parcalar/pist/`: start çizgisinden başlayarak 42 parça, her biri bir virajın adını taşır. Yeniden üretmek için:

```bash
pip install bpy==5.3.1
python betikler/pist_uret.py
python betikler/onizleme.py
```

- `parcalar/pist/pist.json`: her parçanın dünyadaki konumu, uzunluğu, eğimi, en dar yarıçapı ve örnek araçla en düşük hızı. Konumlar Blender eksenindedir (Z yukarı); `.glb` içinde Y yukarıdır: (x, y, z) → (x, z, -y).
- Her parçanın orijini kendi başlangıç noktasıdır.
- `fizik.json`: sürtünme katsayıları. Aynı değerler `.glb` malzemelerinin `extras` alanında da durur (`yuzey`, `surtunme_kuru`, `surtunme_islak`).

### Gerçek olan ve kabul edilen

| Konu | Durum |
|---|---|
| Çizgi ve viraj adları | OpenStreetMap verisinden |
| Yükseklik | Arazi modelinden, 60 m yumuşatılmış; kısa tümsek ve sıçramalar kaybolur, inişler gerçekten dik çıkar |
| Genişlik | Her yerde 9 m kabul edildi |
| Yan eğim (banking) | Yalnızca Karussell'de, 20° kabul edildi; diğer yerler düz |
| Kerb, çim, bariyer | Yerleri temsilidir: yarıçapı 150 m'den dar yerlere kerb, iki yana sabit çim ve bariyer |
| Sürtünme | Tipik değerler, pistte ölçülmedi |

Atıf ve lisans: [veri/KAYNAK.md](veri/KAYNAK.md).
