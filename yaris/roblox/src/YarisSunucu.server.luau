-- Sunucu: lobi -> geri sayim -> yaris -> sonuc dongusu. Sira, tur ve sureyi yalnizca sunucu tutar.
-- Istemciye durum, ozniteliklerle gider:
--   ReplicatedStorage.YarisDurumu: faz, rota, an (faz bitisi / yaris baslangici, sunucu saati), sonuc
--   Player: katildi, oy, yarista, sira, tur, toplamTur, sonNokta, bitisSn
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local PhysicsService = game:GetService("PhysicsService")
local HttpService = game:GetService("HttpService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok.Ayar)
local Geometri = require(Kok.Geometri)
local Rotalar = require(Kok.Rotalar)
local Kurallar = require(Kok.YarisKurallari)
local Veri = require(Kok.Pistler).al(Ayar.PIST)

local Cuzdan = require(Kok.Cuzdan)
local KURAL, S = Rotalar.KURAL, Ayar.OLCEK
local SEHIR = Veri.sehir and require(Kok.Sehir)
local PIST_HATTI = not SEHIR and Geometri.oku(Veri.cizgi)
local function hat(rota)
	return SEHIR and SEHIR.hat(rota) or PIST_HATTI
end

local rotalar, rotaBul = {}, {}
for _, r in ipairs(Rotalar.LISTE) do
	if r.pist == Ayar.PIST then
		table.insert(rotalar, r)
		rotaBul[r.id] = r
	end
end

PhysicsService:RegisterCollisionGroup("Yarisci")
PhysicsService:RegisterCollisionGroup("Serbest")
PhysicsService:CollisionGroupSetCollidable("Yarisci", "Serbest", false) -- serbest gezenler yarisi bozmasin

local durum = Instance.new("Folder")
durum.Name = "YarisDurumu"
local istek = Instance.new("RemoteEvent")
istek.Name = "Istek"
istek.Parent = durum
local function faz(ad, an)
	durum:SetAttribute("an", an or 0)
	durum:SetAttribute("faz", ad)
end
durum:SetAttribute("rota", rotalar[1] and rotalar[1].id or "")
durum:SetAttribute("sonuc", "")
faz("bekleme")
durum.Parent = ReplicatedStorage

istek.OnServerEvent:Connect(function(oyuncu, tur, deger)
	if tur == "katil" then
		oyuncu:SetAttribute("katildi", deger == true)
	elseif tur == "oy" and type(deger) == "string" and rotaBul[deger] then
		oyuncu:SetAttribute("oy", deger)
	end
end)

local function araba(oyuncu)
	local m = workspace:FindFirstChild("Araba_" .. oyuncu.UserId)
	return m and m.PrimaryPart and m or nil
end

local function carpismaGrubu(oyuncu, grup)
	for _, kap in ipairs({ araba(oyuncu), oyuncu.Character }) do
		for _, p in ipairs(kap:GetDescendants()) do
			if p:IsA("BasePart") then p.CollisionGroup = grup end
		end
	end
end

local function katilanlar()
	local liste = {}
	for _, o in ipairs(Players:GetPlayers()) do
		local insan = o.Character and o.Character:FindFirstChildOfClass("Humanoid")
		if o:GetAttribute("katildi") and araba(o) and insan and insan.Health > 0 and #liste < KURAL.en_cok_oyuncu then
			table.insert(liste, o)
		end
	end
	return liste
end

-- en cok oy alan rota; esitlikte listede once gelen
local function secilenRota()
	local oy = {}
	for _, o in ipairs(katilanlar()) do
		local id = o:GetAttribute("oy")
		if id then oy[id] = (oy[id] or 0) + 1 end
	end
	local iyi, enCok = rotalar[1], 0
	for _, r in ipairs(rotalar) do
		if (oy[r.id] or 0) > enCok then iyi, enCok = r, oy[r.id] end
	end
	return iyi
end

local function lobi()
	faz("bekleme")
	local son
	while true do
		durum:SetAttribute("rota", secilenRota().id)
		if #katilanlar() >= KURAL.min_oyuncu then
			if not son then
				son = workspace:GetServerTimeNow() + KURAL.lobi_sn
				faz("lobi", son)
			end
			if workspace:GetServerTimeNow() >= son then return secilenRota() end
		elseif son then
			son = nil
			faz("bekleme")
		end
		task.wait(0.2)
	end
end

local function izgarayaDiz(parkur, oyuncular)
	local yariscilar = {}
	for k, o in ipairs(oyuncular) do
		local m = araba(o)
		if not m then continue end
		local i, yana = Kurallar.izgara(parkur, k - 1)
		local P = parkur.P
		local ileri = (P[i % #P + 1].p - P[i].p) * Vector3.new(1, 0, 1)
		local cf = CFrame.lookAt(P[i].p, P[i].p + ileri.Unit) * CFrame.new(yana * S, 1.2 * S, 0)
		m.PrimaryPart.Anchored = true
		m:PivotTo(cf)
		local insan = o.Character:FindFirstChildOfClass("Humanoid")
		local koltuk = m:FindFirstChildOfClass("VehicleSeat")
		if not insan.SeatPart then
			o.Character:PivotTo(cf * CFrame.new(0, 2 * S, 0))
			koltuk:Sit(insan)
		end
		carpismaGrubu(o, "Yarisci")
		local y = Kurallar.yarisci(parkur, k - 1)
		y.oyuncu, y.model = o, m
		table.insert(yariscilar, y)
		o:SetAttribute("yarista", true)
		o:SetAttribute("bitisSn", nil)
		o:SetAttribute("tur", 1)
		o:SetAttribute("sira", k)
		o:SetAttribute("sonNokta", y.son)
	end
	return yariscilar
end

local function birak(y)
	local govde = y.model.PrimaryPart
	if govde and y.model.Parent then
		govde.Anchored = false
		if y.oyuncu.Parent then govde:SetNetworkOwner(y.oyuncu) end
	end
end

local function yaris(parkur, yariscilar)
	local basla = workspace:GetServerTimeNow() + KURAL.geri_sayim_sn
	faz("geri_sayim", basla)
	task.wait(KURAL.geri_sayim_sn)
	for _, y in ipairs(yariscilar) do birak(y) end
	faz("yaris", basla)

	local bitisSiniri = basla + KURAL.en_uzun_sn
	local onceki = workspace:GetServerTimeNow()
	while workspace:GetServerTimeNow() < bitisSiniri do
		task.wait(0.1)
		local simdi = workspace:GetServerTimeNow()
		local dt, suren = simdi - onceki, 0
		onceki = simdi
		for _, y in ipairs(yariscilar) do
			-- ayrilan ya da arabasi yenilenen yarisci kalir ama ilerlemez
			if not y.bitis and y.oyuncu.Parent and y.oyuncu:GetAttribute("katildi") and araba(y.oyuncu) == y.model then
				Kurallar.adim(parkur, y, y.model.PrimaryPart.Position, dt, S)
				y.oyuncu:SetAttribute("sonNokta", y.son)
				y.oyuncu:SetAttribute("tur", Kurallar.tur(parkur, y))
				if Kurallar.bitti(parkur, y) then
					y.bitis = simdi - basla
					y.oyuncu:SetAttribute("bitisSn", y.bitis)
					bitisSiniri = math.min(bitisSiniri, simdi + KURAL.bitis_payi_sn)
				else
					suren += 1
				end
			end
		end
		for sira, y in ipairs(Kurallar.sirala(table.clone(yariscilar))) do
			if y.oyuncu.Parent then y.oyuncu:SetAttribute("sira", sira) end
		end
		if suren == 0 then break end
	end
end

local function sonuc(yariscilar, parkur)
	local satirlar = {}
	local km = parkur.toplam * 4 / 1000
	-- tek basina yaris farm'a donmesin
	local pay = #yariscilar > 1 and 1 or 0.4
	for sira, y in ipairs(Kurallar.sirala(yariscilar)) do
		local odul, rekor = 0, false
		if SEHIR and y.bitis and y.oyuncu.Parent then
			Cuzdan.olay(y.oyuncu, "yaris", 1)
			rekor = Cuzdan.sure(y.oyuncu, parkur.rota.id, y.bitis)
			odul = math.floor((Rotalar.ODUL[sira] or Rotalar.ODUL[#Rotalar.ODUL]) * km * pay)
			Cuzdan.ekle(y.oyuncu, odul, sira == 1 and "Race won" or "Race finished")
		end
		satirlar[sira] = { id = y.oyuncu.UserId, ad = y.oyuncu.DisplayName, sure = y.bitis, odul = odul, rekor = rekor }
		if y.oyuncu.Parent then
			y.oyuncu:SetAttribute("yarista", false)
			-- sehirde yaris bir kerelik katilimdir; yoksa oyuncu gezerken tekrar izgaraya cekilir
			if SEHIR then y.oyuncu:SetAttribute("katildi", false) end
			if araba(y.oyuncu) == y.model and y.oyuncu.Character then carpismaGrubu(y.oyuncu, "Default") end
		end
	end
	durum:SetAttribute("sonuc", HttpService:JSONEncode(satirlar))
	faz("sonuc", workspace:GetServerTimeNow() + KURAL.sonuc_sn)
	task.wait(KURAL.sonuc_sn)
end

while #rotalar > 0 do
	local rota = lobi()
	local parkur = Kurallar.parkur(rota, hat(rota))
	durum:SetAttribute("rota", rota.id)
	for _, o in ipairs(Players:GetPlayers()) do o:SetAttribute("toplamTur", rota.tur or 1) end
	local yariscilar = izgarayaDiz(parkur, katilanlar())
	if #yariscilar > 0 then
		yaris(parkur, yariscilar)
		sonuc(yariscilar, parkur)
	end
end
