-- Ilerleme kurallarinin sinamasi. Studio'da (Edit) komut satirinda calistirilir.
local I = require(game.ReplicatedStorage.Yaris.Ilerleme)
local n = 0
local function bekle(kosul, ne)
	n += 1
	assert(kosul, "BASARISIZ: " .. ne)
end

bekle(I.seviye(0) == 1 and I.seviye(399) == 1 and I.seviye(400) == 2 and I.seviye(1600) == 3, "seviye esikleri")
for s = 1, 30 do bekle(I.seviye(I.esik(s)) == s, "esik/seviye tersi " .. s) end

local sayac = {}
local g = I.tamamla({}, sayac)
bekle(#g == 3, "uc gorev")
bekle(g[1].tur ~= g[2].tur and g[2].tur ~= g[3].tur and g[1].tur ~= g[3].tur, "gorevler farkli")
bekle(#I.tamamla({ { tur = "yok" }, "bozuk", g[1], g[1] }, sayac) == 3, "bozuk kayit temizlenir")

local ilk = g[1]
bekle(#I.olay(g, sayac, ilk.tur, ilk.hedef - 1) == 0, "hedefin altinda bitmez")
local bitti = I.olay(g, sayac, ilk.tur, 1)
bekle(#bitti == 1 and bitti[1] == ilk and sayac[ilk.tur] == 1, "hedefte biter")
bekle(#g == 3, "yerine yenisi gelir")
for _, x in ipairs(g) do bekle(x.tur ~= ilk.tur, "biten tur hemen geri gelmez") end

-- uzun oyun: hep 3 gorev, odul sinirli buyur
for _ = 1, 500 do
	local x = g[1]
	I.olay(g, sayac, x.tur, x.hedef)
	bekle(#g == 3, "uzun oyunda 3 gorev")
end
for _, x in ipairs(g) do bekle(x.odul <= 600 * 4, "odul tavani") end

local seri, odul = I.gunluk(nil, nil, 100)
bekle(seri == 1 and odul == 200, "ilk gun")
bekle(I.gunluk(100, 1, 100) == nil, "ayni gun ikinci kez verilmez")
bekle(I.gunluk(100, 1, 101) == 2, "art arda gun")
bekle(I.gunluk(100, 5, 103) == 1, "ara verince sifirlanir")
bekle(I.gunluk(100, 7, 101) == 7, "seri tavani")

bekle(I.fiyat("motor", 0) == 900 and I.fiyat("motor", 1) == 3600 and I.fiyat("motor", 3) == nil, "yukseltme fiyati")
bekle(I.fiyat("yok", 0) == nil, "bilinmeyen parca")
bekle(math.abs(I.carpan("lastik", 3) - 1.15) < 1e-9, "carpan")
return "TAMAM " .. n
