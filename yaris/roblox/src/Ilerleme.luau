-- Ilerleme kurallari: seviye, gorevler, gunluk odul, arac yukseltme. Roblox'a bagli degildir.
local Ilerleme = {}

---------------------------------------------------------------- seviye: xp = kazanilan para
local ADIM = 400 -- n. seviyeye gereken toplam xp = ADIM * (n-1)^2

function Ilerleme.seviye(xp)
	return math.floor(math.sqrt(math.max(xp, 0) / ADIM)) + 1
end

function Ilerleme.esik(seviye)
	return ADIM * (seviye - 1) ^ 2
end

function Ilerleme.seviyeOdulu(seviye)
	return 150 * seviye
end

---------------------------------------------------------------- gorevler
Ilerleme.GOREV_SAYISI = 3
Ilerleme.GOREVLER = {
	{ tur = "metre", ad = "Drive %d m", hedef = 3000, odul = 250 },
	{ tur = "kurye", ad = "Complete %d deliveries", hedef = 3, odul = 400 },
	{ tur = "drift", ad = "Score %d drift points", hedef = 300, odul = 350 },
	{ tur = "radar", ad = "Trigger %d speed traps", hedef = 4, odul = 300 },
	{ tur = "jeton", ad = "Collect %d gold tokens", hedef = 5, odul = 350 },
	{ tur = "yaris", ad = "Finish %d races", hedef = 2, odul = 600 },
	{ tur = "yakin", ad = "Pull off %d near misses", hedef = 8, odul = 350 },
	{ tur = "zamaninda", ad = "Build a delivery streak: %d on time", hedef = 4, odul = 500 },
}

local function tanim(tur)
	for _, g in ipairs(Ilerleme.GOREVLER) do
		if g.tur == tur then return g end
	end
	return nil
end

-- kacinci kez verildigine gore hedef ve odul buyur
local function olustur(tur, kademe)
	local g = tanim(tur)
	local kat = 1 + 0.5 * math.min(kademe, 6)
	return { tur = tur, kademe = kademe, hedef = math.floor(g.hedef * kat), odul = math.floor(g.odul * kat), ilerleme = 0 }
end

function Ilerleme.metin(gorev)
	return string.format(tanim(gorev.tur).ad, gorev.hedef)
end

-- bozuk ya da eski kaydi temizler, listeyi GOREV_SAYISI'na tamamlar.
-- sayac[tur] = o turden kac gorev bitirildi
function Ilerleme.tamamla(gorevler, sayac)
	local kalan, var = {}, {}
	for _, g in ipairs(gorevler or {}) do
		if type(g) == "table" and tanim(g.tur) and not var[g.tur] and #kalan < Ilerleme.GOREV_SAYISI then
			var[g.tur] = true
			table.insert(kalan, g)
		end
	end
	while #kalan < Ilerleme.GOREV_SAYISI do
		-- en az yapilan tur; ayni anda iki ayni gorev olmaz
		local sec
		for _, g in ipairs(Ilerleme.GOREVLER) do
			if not var[g.tur] and (not sec or (sayac[g.tur] or 0) < (sayac[sec] or 0)) then sec = g.tur end
		end
		var[sec] = true
		table.insert(kalan, olustur(sec, sayac[sec] or 0))
	end
	return kalan
end

-- olayi isler; biten gorevleri dondurur ve yerlerine yenisini koyar (gorevler yerinde degisir)
function Ilerleme.olay(gorevler, sayac, tur, miktar)
	local bitenler = {}
	for i = #gorevler, 1, -1 do
		local g = gorevler[i]
		if g.tur == tur then
			g.ilerleme += miktar
			if g.ilerleme >= g.hedef then
				sayac[tur] = (sayac[tur] or 0) + 1
				table.insert(bitenler, g)
				table.remove(gorevler, i)
			end
		end
	end
	if #bitenler > 0 then
		local yeni = Ilerleme.tamamla(gorevler, sayac)
		table.clear(gorevler)
		for _, g in ipairs(yeni) do table.insert(gorevler, g) end
	end
	return bitenler
end

---------------------------------------------------------------- gunluk odul
-- gun = floor(os.time() / 86400). Art arda gunler seriyi buyutur (en cok 7).
function Ilerleme.gunluk(sonGun, seri, gun)
	if sonGun == gun then return nil end
	local yeni = (sonGun == gun - 1) and math.min((seri or 0) + 1, 7) or 1
	return yeni, 200 * yeni
end

---------------------------------------------------------------- arac yukseltme
Ilerleme.EN_YUKSEK = 3
Ilerleme.PARCALAR = {
	{ id = "motor", ad = "Engine", artis = 0.08, fiyat = 900, aciklama = "+8% power per level" },
	{ id = "lastik", ad = "Tyres", artis = 0.05, fiyat = 700, aciklama = "+5% grip per level" },
	{ id = "fren", ad = "Brakes", artis = 0.10, fiyat = 500, aciklama = "+10% braking per level" },
}

function Ilerleme.parca(id)
	for _, p in ipairs(Ilerleme.PARCALAR) do
		if p.id == id then return p end
	end
	return nil
end

-- siradaki kademenin fiyati; en ustteyse nil
function Ilerleme.fiyat(id, kademe)
	local p = Ilerleme.parca(id)
	if not p or kademe >= Ilerleme.EN_YUKSEK then return nil end
	return p.fiyat * (kademe + 1) ^ 2
end

function Ilerleme.carpan(id, kademe)
	return 1 + Ilerleme.parca(id).artis * (kademe or 0)
end

return Ilerleme
