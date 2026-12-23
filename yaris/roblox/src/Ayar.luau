-- Butun ayarlar burada. Uzunluklar stud, kuvvetler gercek birimlerden OLCEK ile cevrilir.
local OLCEK = 3.0 -- stud / metre

return {
	PIST = "sehir", -- "sehir" (acik dunya), "test" (kisa yaris pisti) veya "nordschleife"
	OLCEK = OLCEK,
	YERCEKIMI = 9.81 * OLCEK,

	-- yol kesiti (metre)
	YOL = 9.0, KERB = 1.0, CIM = 4.0, BARIYER = 1.0,
	KERB_YARICAP = 150, KARUSEL_ACI = 20,

	-- yaris/fizik.json ile ayni degerler
	SURTUNME = {
		asfalt = { kuru = 1.10, islak = 0.70, yuvarlanma = 0.015 },
		beton = { kuru = 1.00, islak = 0.60, yuvarlanma = 0.015 },
		kerb = { kuru = 0.90, islak = 0.45, yuvarlanma = 0.020 },
		cim = { kuru = 0.45, islak = 0.25, yuvarlanma = 0.080 },
	},

	ARAC = {
		kutle_kg = 1400, guc_kw = 331, cd_a = 0.70, hava = 1.20,
		en = 1.6, dingil = 2.7,          -- tekerlek araliklari, m
		teker_yaricap = 0.34,
		yay_boyu = 0.35,                 -- m
		cokme = 0.10,                    -- durgun halde yay cokmesi, m
		sonum = 0.65,
		direksiyon = 32,                 -- en buyuk tekerlek acisi, derece
		viraj_sertligi = 12,             -- yanal kuvvet / yuk / kayma
		kayma_payi = 5,                  -- hizda direksiyona birakilan ek aci, derece
		on_tutunma = 0.92,               -- <1: sinirda savrulmak yerine onden kayar
		denge_yardimi = 6,               -- ESP gucu; 0 = kapali (ham, savrulan arac)
		fren_g = 1.25,
		denge = 0.75,                    -- lastik kuvveti agirlik merkezine yaklastirilir (devrilmeye karsi)
	},
}
