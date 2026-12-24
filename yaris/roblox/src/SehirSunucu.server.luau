-- Acik dunya: sehri kurar, garajdan arac verir, surdukce para kazandirir ve kaydeder.
-- Para, sahiplik ve satin alma yalnizca sunucuda tutulur.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok.Ayar)
local Veri = require(Kok.Pistler).al(Ayar.PIST)
if not Veri.sehir then return end

local Sehir = require(Kok.Sehir)
local Arabalar = require(Kok.Arabalar)
local arabaYap = require(Kok.ArabaYap)
local Cuzdan = require(Kok.Cuzdan)
local Ilerleme = require(Kok.Ilerleme)
local HttpService = game:GetService("HttpService")
local S = Sehir.S

Players.CharacterAutoLoads = true
workspace.Gravity = Ayar.YERCEKIMI

---------------------------------------------------------------- sehir
local dunya = Instance.new("Folder")
dunya.Name = "Sehir"

local sayac, grup = 0, nil
local function parca(boyut, cf, renk, malzeme, yuzey)
	if sayac % 300 == 0 then
		grup = Instance.new("Model") -- akis (streaming) icin kucuk gruplar
		grup.Parent = dunya
	end
	sayac += 1
	local p = Instance.new("Part")
	p.Anchored, p.CanTouch = true, false
	p.Size, p.CFrame, p.Color = boyut, cf, renk
	p.Material = malzeme or Enum.Material.SmoothPlastic
	p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
	if yuzey then p:SetAttribute("yuzey", yuzey) end
	p.Parent = grup
	return p
end
local function kutu(x, y, z, bx, by, bz, renk, malzeme, yuzey)
	return parca(Vector3.new(bx, by, bz), CFrame.new(x, y, z), renk, malzeme, yuzey)
end
local function boya(x, z, bx, bz, renk) -- yol cizgisi
	local p = kutu(x, 0.03, z, bx, 0.06, bz, renk)
	p.CanCollide, p.CanQuery, p.CastShadow = false, false, false
end

local ASFALT, KALDIRIM = Color3.fromRGB(52, 53, 58), Color3.fromRGB(150, 148, 142)
local SARI, BEYAZ = Color3.fromRGB(235, 185, 40), Color3.fromRGB(225, 225, 225)
local CEPHE = {
	Color3.fromRGB(196, 186, 170), Color3.fromRGB(150, 92, 74), Color3.fromRGB(88, 118, 140),
	Color3.fromRGB(215, 212, 205), Color3.fromRGB(70, 80, 98), Color3.fromRGB(120, 140, 120),
}

local BOY, ADA = Sehir.BOY, Sehir.ADA
-- zemin: tek asfalt tabaka (parca siniri 2048 stud oldugu icin dort parca), delik olmaz
local yari = (BOY + 40) / 2
for _, x in ipairs({ -1, 1 }) do
	for _, z in ipairs({ -1, 1 }) do
		kutu(x * yari / 2, -2, z * yari / 2, yari, 4, yari, ASFALT, Enum.Material.Asphalt, "asfalt")
	end
end
for _, t in ipairs({ { 0, -1, 1, 0 }, { 0, 1, 1, 0 }, { -1, 0, 0, 1 }, { 1, 0, 0, 1 } }) do
	kutu(t[1] * yari, 6, t[2] * yari, t[3] * yari * 2 + 4, 12, t[4] * yari * 2 + 4, Color3.fromRGB(110, 112, 118), Enum.Material.Concrete)
end

-- serit cizgileri ve yaya gecitleri
for k, yol in ipairs(Sehir.YOLLAR) do
	for j = 1, Sehir.ADET do
		local a = Sehir.YOLLAR[j].orta + Sehir.YOLLAR[j].en / 2 -- ada baslangici
		local orta = a + ADA / 2
		for _, dikey in ipairs({ true, false }) do
			local function ciz(yana, ileri, en, boy, renk)
				if dikey then boya(yol.orta + yana, ileri, en, boy, renk)
				else boya(ileri, yol.orta + yana, boy, en, renk) end
			end
			for _, yana in ipairs({ -0.6, 0.6 }) do ciz(yana, orta, 0.45, ADA - 36, SARI) end
			for _, yana in ipairs({ -yol.en / 4, yol.en / 4 }) do
				for n = 0, 5 do ciz(yana, a + 30 + n * 36, 0.45, 9, BEYAZ) end
			end
			for _, uc in ipairs({ a + 9, a + ADA - 9 }) do
				for n = 0, 7 do ciz(-yol.en / 2 + (n + 0.5) * yol.en / 8, uc, yol.en / 16, 9, BEYAZ) end
			end
		end
	end
end

local rast = Random.new(2026)

local function agac(x, z, o)
	kutu(x, 0.45 + 4 * o, z, 1.4 * o, 8 * o, 1.4 * o, Color3.fromRGB(92, 64, 42), Enum.Material.Wood)
	local tepe = kutu(x, 0.45 + 11 * o, z, 9 * o, 9 * o, 9 * o, Color3.fromRGB(52, 108, 58), Enum.Material.Grass)
	tepe.Shape = Enum.PartType.Ball
	tepe.CanCollide = false
end

local function lamba(x, z)
	kutu(x, 9, z, 0.6, 18, 0.6, Color3.fromRGB(60, 64, 72), Enum.Material.Metal)
	local bas = kutu(x, 18.4, z, 2.4, 0.8, 2.4, Color3.fromRGB(255, 232, 170), Enum.Material.Neon)
	bas.CanCollide = false
	bas:SetAttribute("lamba", true)
end

local function bina(x, z, en, merkeze)
	local kat = merkeze < 1.2 and rast:NextInteger(10, 26) or rast:NextInteger(3, 9)
	local KAT = 12 -- stud (4 m)
	local y = kat * KAT
	local renk = CEPHE[rast:NextInteger(1, #CEPHE)]
	kutu(x, 0.45 + y / 2, z, en, y, en, renk, Enum.Material.Concrete)
	for k = 1, kat do -- pencere kusaklari
		local p = kutu(x, 0.45 + (k - 0.5) * KAT, z, en + 0.4, KAT * 0.5, en + 0.4, Color3.fromRGB(55, 82, 108))
		p.Reflectance = 0.2
		p:SetAttribute("pencere", true)
		p.CanCollide, p.CastShadow = false, false
	end
	kutu(x, 0.45 + y + 1, z, en + 2, 2, en + 2, renk, Enum.Material.Concrete)
	kutu(x + en / 6, 0.45 + y + 5, z - en / 8, en / 3, 6, en / 3, Color3.fromRGB(95, 98, 105), Enum.Material.Metal)
end

for i = 1, Sehir.ADET do
	for j = 1, Sehir.ADET do
		local x, z = Sehir.adaOrtasi(i, j)
		local park = i == Sehir.PARK[1] and j == Sehir.PARK[2]
		kutu(x, 0.225, z, ADA, 0.45, ADA, KALDIRIM, Enum.Material.Concrete, "beton")
		if park then
			kutu(x, 0.5, z, ADA - 30, 0.1, ADA - 30, Color3.fromRGB(74, 128, 60), Enum.Material.Grass)
			kutu(x, 1.5, z - 45, 36, 2, 36, BEYAZ, Enum.Material.Marble)
			kutu(x, 2.6, z - 45, 30, 0.4, 30, Color3.fromRGB(60, 140, 200), Enum.Material.Glass)
			for n = 1, 22 do
				local a = n / 22 * math.pi * 2
				agac(x + math.cos(a) * 85, z + math.sin(a) * 85, rast:NextNumber(0.9, 1.4))
			end
		else
			local merkeze = math.sqrt(x * x + z * z) / (BOY / 4)
			for _, dx in ipairs({ -1, 1 }) do
				for _, dz in ipairs({ -1, 1 }) do
					local en = rast:NextNumber(72, 92)
					bina(x + dx * 54, z + dz * 54, en, merkeze)
				end
			end
		end
		for _, t in ipairs({ -80, 0, 80 }) do -- kaldirim: lamba ve agac
			for _, kenar in ipairs({ -1, 1 }) do
				local d = kenar * (ADA / 2 - 4)
				lamba(x + t, z + d)
				agac(x + d, z + t, 0.8)
			end
		end
		task.wait()
	end
end
dunya.Parent = workspace

---------------------------------------------------------------- oyuncu verisi
local durum = Instance.new("Folder")
durum.Name = "SehirDurumu"
local istek = Instance.new("RemoteEvent")
istek.Name = "Istek"
istek.Parent = durum
local bildirim = Instance.new("RemoteEvent")
bildirim.Name = "Bildirim"
bildirim.Parent = durum
durum.Parent = ReplicatedStorage

local arac = {}
for _, a in ipairs(Arabalar.LISTE) do arac[a.id] = a end

local depo
local tamam, hata = pcall(function() depo = DataStoreService:GetDataStore("Oyuncu_v1") end)
if not tamam then warn("Kayit kapali (yayinlanmamis yer): " .. tostring(hata)) end

local veri, araba = {}, {} -- oyuncu -> { para, sahip = {id = true}, kayitli } ; oyuncu -> { model, koltuk, carpan, son }

local function yansit(o)
	local v = veri[o]
	local idler = {}
	for id in pairs(v.sahip) do table.insert(idler, id) end
	o:SetAttribute("para", math.floor(v.para))
	local tablo = o:FindFirstChild("leaderstats") -- oyuncu listesinde gorunur
	if not tablo then
		tablo = Instance.new("Folder")
		tablo.Name = "leaderstats"
		local c = Instance.new("IntValue")
		c.Name = "Cash"
		c.Parent = tablo
		tablo.Parent = o
	end
	tablo.Cash.Value = math.floor(v.para)
	o:SetAttribute("sahip", table.concat(idler, ","))
	o:SetAttribute("xp", math.floor(v.xp))
	o:SetAttribute("seviye", Ilerleme.seviye(v.xp))
	o:SetAttribute("gorevler", HttpService:JSONEncode(v.gorevler))
	o:SetAttribute("yukseltme", HttpService:JSONEncode(v.yukseltme))
	for rota, sn in pairs(v.rekor) do o:SetAttribute("rekor_" .. rota, sn) end
end

-- para kazanmanin tek yolu: cuzdan, xp ve seviye odulu birlikte yurur
local function kazan(o, miktar)
	local v = veri[o]
	local once = Ilerleme.seviye(v.xp)
	v.para += miktar
	v.xp += miktar
	for s = once + 1, Ilerleme.seviye(v.xp) do
		local odul = Ilerleme.seviyeOdulu(s)
		v.para += odul
		bildirim:FireClient(o, "LEVEL " .. s .. "!  +$" .. odul)
	end
end

local function kaydet(o)
	local v = veri[o]
	-- yuklenemediyse yazma: eski kaydin ustune sifir yazilmasin
	if not (depo and v and v.kayitli) then return end
	local blok = {
		para = v.para, sahip = v.sahip, boya = v.boya, xp = v.xp, gorevler = v.gorevler, sayac = v.sayac,
		yukseltme = v.yukseltme, rekor = v.rekor, sonGun = v.sonGun, gunSeri = v.gunSeri,
	}
	for deneme = 1, 3 do
		local ok, err = pcall(depo.UpdateAsync, depo, "u" .. o.UserId, function() return blok end)
		if ok then return end
		warn("Kayit yazilamadi (" .. deneme .. "): " .. tostring(err))
		task.wait(deneme * 2)
	end
end

-- yer cekimi araba fizigi icin gercek degerde (dusuk); yaya ziplayinca ucmasin.
-- Govde parcalari kutlesiz: koltuktayken arabanin surusunu degistirmesin.
local function karakterAyarla(karakter)
	local insan = karakter:WaitForChild("Humanoid")
	insan.UseJumpPower = false
	insan.JumpHeight = 4
	for _, p in ipairs(karakter:GetDescendants()) do
		if p:IsA("BasePart") then p.Massless = true end
	end
end

local function giris(o)
	if veri[o] then return end
	o.CharacterAdded:Connect(karakterAyarla)
	if o.Character then task.spawn(karakterAyarla, o.Character) end
	local v = { para = 0, sahip = {}, boya = {}, xp = 0, gorevler = {}, sayac = {}, yukseltme = {}, rekor = {}, gunSeri = 0, kayitli = false }
	veri[o] = v
	local tablo = Instance.new("Folder")
	tablo.Name = "leaderstats"
	local para = Instance.new("IntValue")
	para.Name = "Cash"
	para.Parent = tablo
	tablo.Parent = o
	if depo then
		local ok, eski = pcall(depo.GetAsync, depo, "u" .. o.UserId)
		if ok then
			v.kayitli = true
			for anahtar, deger in pairs(eski or {}) do v[anahtar] = deger end
		else
			warn("Kayit okunamadi: " .. tostring(eski))
		end
	end
	-- okuma surerken oyuncu ayrildiysa hicbir sey yapma
	if veri[o] ~= v or not o.Parent then return end
	v.gorevler = Ilerleme.tamamla(v.gorevler, v.sayac)
	local gun = os.time() // 86400
	local seri, odul = Ilerleme.gunluk(v.sonGun, v.gunSeri, gun)
	if seri then
		v.sonGun, v.gunSeri = gun, seri
		v.para += odul
		o:SetAttribute("gunluk", odul)
	end
	o:SetAttribute("gunSeri", v.gunSeri)
	yansit(o)
	if seri then
		task.delay(6, function()
			if o.Parent then bildirim:FireClient(o, "Daily bonus, day " .. seri .. "  +$" .. odul) end
		end)
	end
	if not o.Character then o:LoadCharacter() end
end

local function arabaSil(o)
	if araba[o] then araba[o].model:Destroy() araba[o] = nil end
end

local function boyaRengi(v, a)
	local b = Arabalar.BOYALAR[v.boya[a.id] or 0]
	local r = b and b.renk or a.renk
	return Color3.fromRGB(r[1], r[2], r[3])
end

-- yukseltmeler arabaya nitelik olarak yazilir; fizigi istemci okur
local function ayarUygula(o, a)
	local c, y = araba[o], veri[o].yukseltme[a.id] or {}
	c.model:SetAttribute("guc_kw", a.guc_kw * Ilerleme.carpan("motor", y.motor))
	c.model:SetAttribute("tutunma", Ilerleme.carpan("lastik", y.lastik))
	c.model:SetAttribute("fren", Ilerleme.carpan("fren", y.fren))
end

local function yukselt(o, parca)
	local v, id = veri[o], o:GetAttribute("aktif")
	if not (v and araba[o] and arac[id] and Ilerleme.parca(parca)) then return end
	local y = v.yukseltme[id] or {}
	local fiyat = Ilerleme.fiyat(parca, y[parca] or 0)
	if not fiyat or v.para < fiyat then return end
	v.para -= fiyat
	y[parca] = (y[parca] or 0) + 1
	v.yukseltme[id] = y
	ayarUygula(o, arac[id])
	yansit(o)
	kaydet(o)
end

local function cagir(o, a)
	local karakter = o.Character
	local insan = karakter and karakter:FindFirstChildOfClass("Humanoid")
	local kok = karakter and karakter:FindFirstChild("HumanoidRootPart")
	if not (insan and kok and insan.Health > 0) then return end
	local cf = Sehir.yolaOturt(kok.Position)
	if insan.SeatPart then
		insan.Sit = false
		task.wait(0.1)
	end
	arabaSil(o)
	local model, koltuk = arabaYap("Araba_" .. o.UserId, cf, boyaRengi(veri[o], a), a.kanat)
	araba[o] = { model = model, koltuk = koltuk, carpan = a.carpan }
	o:SetAttribute("aktif", a.id)
	ayarUygula(o, a)
	model.Parent = workspace
	karakter:PivotTo(cf * CFrame.new(0, 2 * S, 0))
	task.wait(0.2)
	if not model.Parent then return end
	koltuk:Sit(insan)
	model.PrimaryPart:SetNetworkOwner(o)
end

local bekleyen = {}
-- boya: cagrili araca uygulanir ve o aracin rengi olarak saklanir
local function boya(o, sira)
	local v, b = veri[o], Arabalar.BOYALAR[sira]
	local c, id = araba[o], o:GetAttribute("aktif")
	if not (v and b and c and arac[id]) then return end
	if v.boya[id] == sira or v.para < Arabalar.BOYA_FIYAT then return end
	v.para -= Arabalar.BOYA_FIYAT
	v.boya[id] = sira
	for _, p in ipairs(c.model:GetDescendants()) do
		if p:IsA("BasePart") and p:GetAttribute("boya") then p.Color = boyaRengi(v, arac[id]) end
	end
	yansit(o)
	kaydet(o)
end

istek.OnServerEvent:Connect(function(o, tur, id)
	if o:GetAttribute("yarista") then return end -- yarista arac degistirme yok
	if tur == "boya" and type(id) == "number" then return boya(o, id) end
	if tur == "yukselt" and type(id) == "string" then return yukselt(o, id) end
	local v, a = veri[o], type(id) == "string" and arac[id]
	if not (v and a) or bekleyen[o] then return end
	if tur == "al" then
		if not v.sahip[id] and v.para >= a.fiyat then
			v.para -= a.fiyat
			v.sahip[id] = true
			yansit(o)
			kaydet(o)
		end
	elseif tur == "cagir" and v.sahip[id] then
		bekleyen[o] = true
		local ok, err = pcall(cagir, o, a)
		if not ok then warn(err) end
		task.wait(2)
		bekleyen[o] = nil
	end
end)

Cuzdan.ver = function(o, miktar, sebep)
	local v = veri[o]
	if not v then return end
	kazan(o, miktar)
	yansit(o)
	if sebep then bildirim:FireClient(o, sebep .. "  +$" .. miktar) end
end
Cuzdan.gorev = function(o, tur, miktar)
	local v = veri[o]
	if not (v and v.gorevler[1]) then return end
	local bitenler = Ilerleme.olay(v.gorevler, v.sayac, tur, miktar)
	for _, g in ipairs(bitenler) do
		kazan(o, g.odul)
		bildirim:FireClient(o, "Goal complete  +$" .. g.odul)
	end
	yansit(o)
	if #bitenler > 0 then task.spawn(kaydet, o) end
end
Cuzdan.sureBildir = function(o, rota, sn)
	local v = veri[o]
	if not v or (v.rekor[rota] and v.rekor[rota] <= sn) then return false end
	v.rekor[rota] = sn
	yansit(o)
	task.spawn(kaydet, o)
	return true
end
Cuzdan.carpan = function(o)
	return araba[o] and araba[o].carpan or 1
end

Players.PlayerAdded:Connect(giris)
for _, o in ipairs(Players:GetPlayers()) do task.spawn(giris, o) end
Players.PlayerRemoving:Connect(function(o)
	kaydet(o)
	arabaSil(o)
	veri[o], bekleyen[o] = nil, nil
end)
game:BindToClose(function()
	local kalan = 0
	for o in pairs(veri) do
		kalan += 1
		task.spawn(function()
			kaydet(o)
			kalan -= 1
		end)
	end
	while kalan > 0 do task.wait(0.1) end
end)

---------------------------------------------------------------- surdukce para
local sonKayit = os.clock()
while true do
	local dt = task.wait(1)
	for o, a in pairs(araba) do
		local govde, v = a.model.PrimaryPart, veri[o]
		if not (govde and v) then continue end
		local yer = govde.Position * Vector3.new(1, 0, 1)
		local insan = a.koltuk.Occupant
		if insan and insan.Parent == o.Character and a.son then
			local metre = (yer - a.son).Magnitude / S
			-- 100 m/s ustu isinlanmadir; 1 m altinda duruyor sayilir
			if metre > 1 and metre < 100 * dt then
				kazan(o, metre * Arabalar.PARA_METRE * a.carpan)
				Cuzdan.gorev(o, "metre", metre)
			end
		end
		a.son = yer
	end
	if os.clock() - sonKayit > 60 then
		sonKayit = os.clock()
		for o in pairs(veri) do task.spawn(kaydet, o) end
	end
end
