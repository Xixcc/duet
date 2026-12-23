-- Yaris rotalari ve kurallari. Yeni rota = listeye bir satir.
-- tip "tur": kapali devrede "tur" sayisi kadar. tip "sprint": baslangic -> bitis, tek gecis.
-- baslangic / bitis: pist cizgisi uzerinde 0..1 arasi konum. pist: Pistler.luau adi.
-- kategori: menude gorunur ("sehir ici", "sehir disi" rotalari kendi pistleriyle eklenecek).
return {
	KURAL = {
		min_oyuncu = 1,    -- tek basina da sinanabilsin; yayinda 2 yap
		en_cok_oyuncu = 12,
		lobi_sn = 10,      -- yeterli oyuncu katilinca beklenen sure
		geri_sayim_sn = 3,
		bitis_payi_sn = 30, -- birinci bitirdikten sonra digerlerine kalan sure
		en_uzun_sn = 600,
		sonuc_sn = 10,
	},
	ODUL = { 600, 350, 200, 100 }, -- sehir yarisi odulu (1., 2., 3., digerleri), km basina carpilir
	LISTE = {
		{ id = "sehir_merkez", ad = "Downtown Loop", kategori = "city", pist = "sehir", tip = "tur", tur = 3, baslangic = 0,
			kapali = true, kavsaklar = { { 4, 5 }, { 5, 5 }, { 5, 3 }, { 3, 3 }, { 3, 5 } } },
		{ id = "sehir_bulvar", ad = "Boulevard Sprint", kategori = "city", pist = "sehir", tip = "sprint", baslangic = 0.07, bitis = 0.985,
			kavsaklar = { { 1, 4 }, { 6, 4 }, { 6, 2 }, { 2, 2 }, { 2, 6 }, { 7, 6 } } },
		{ id = "sehir_tur", ad = "Ring Road Grand Prix", kategori = "city", pist = "sehir", tip = "tur", tur = 2, baslangic = 0,
			kapali = true, kavsaklar = { { 4, 7 }, { 7, 7 }, { 7, 1 }, { 1, 1 }, { 1, 7 } } },
		{ id = "deneme_tur", ad = "Test Circuit", kategori = "circuit", pist = "test", tip = "tur", baslangic = 0, tur = 3 },
		{ id = "deneme_sprint", ad = "Test Sprint", kategori = "sprint", pist = "test", tip = "sprint", baslangic = 0, bitis = 0.6 },
		{ id = "nord_tur", ad = "Long Lap", kategori = "circuit", pist = "nordschleife", tip = "tur", baslangic = 0, tur = 1 },
	},
}
