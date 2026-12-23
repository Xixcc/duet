-- Sunucu: pisti, araziyi, cevreyi kurar; her oyuncuya bir araba verir.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok.Ayar)
local Geometri = require(Kok.Geometri)
local Fizik = require(Kok.Fizik)
local Veri = require(Kok.Pistler).al(Ayar.PIST)
local Arazi = Veri.arazi()

Players.CharacterAutoLoads = false
workspace.Gravity = Ayar.YERCEKIMI
local S = Ayar.OLCEK
local P = Geometri.oku(Veri.cizgi)

local RENK = {
	asfalt = Color3.fromRGB(55, 56, 60), beton = Color3.fromRGB(160, 158, 150),
	cim = Color3.fromRGB(70, 118, 55), kirmizi = Color3.fromRGB(190, 40, 40),
	beyaz = Color3.fromRGB(230, 230, 230), bariyer = Color3.fromRGB(150, 156, 165),
}
local MALZEME = {
	asfalt = Enum.Material.Asphalt, beton = Enum.Material.Concrete,
	cim = Enum.Material.Grass, kerb = Enum.Material.SmoothPlastic,
}

local dunya = Instance.new("Folder")
dunya.Name = "Pist"
dunya.Parent = workspace

local sayac, grup = 0, nil
local function yeni(sinif, boyut, cf, renk, malzeme)
	if sayac % 400 == 0 then
		grup = Instance.new("Model") -- akis (streaming) icin kucuk gruplar
		grup.Parent = dunya
		task.wait()
	end
	sayac += 1
	local p = Instance.new(sinif)
	p.Anchored = true
	p.CanTouch = false
	p.Size = boyut
	p.CFrame = cf
	p.Color = renk
	p.Material = malzeme
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = grup
	return p
end

Geometri.yol(Ayar, P, function(a, b, c, yuzey, renk)
	local b1, cf1, b2, cf2 = Geometri.takozlar(a, b, c, 0.4)
	if not b1 then return end
	for _, t in ipairs({ { b1, cf1 }, { b2, cf2 } }) do
		local p = yeni("WedgePart", t[1], t[2], RENK[renk or yuzey], MALZEME[yuzey])
		p:SetAttribute("yuzey", yuzey)
		p.CastShadow = false
	end
end, function(a, b, yukseklik)
	local orta = (a + b) / 2 + Vector3.new(0, yukseklik / 2, 0)
	yeni("Part", Vector3.new(0.6, yukseklik, (b - a).Magnitude + 0.3), CFrame.lookAt(orta, orta + (b - a)),
		RENK.bariyer, Enum.Material.Metal)
end)

-- cevre: start kapisi, viraj levhalari, tribunler, agaclar
local function cerceve(i, yanaM) -- cizginin i noktasinda, saga yanaM metre; on yuz surucuye
	local n = #P
	i = (i - 1) % n + 1
	local ileri = (P[i % n + 1].p - P[(i - 2) % n + 1].p) * Vector3.new(1, 0, 1)
	local cf = CFrame.lookAt(P[i].p, P[i].p + ileri.Unit)
	return cf * CFrame.new(yanaM * S, 0, 0)
end

local function yazi(parca, metin)
	local yuz = Instance.new("SurfaceGui")
	yuz.Face = Enum.NormalId.Back -- gelen surucu arka yuzu gorur
	yuz.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	yuz.PixelsPerStud = 25
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.TextColor3 = Color3.new(1, 1, 1)
	t.Font = Enum.Font.GothamBold
	t.TextScaled = true
	t.Text = metin
	t.Parent = yuz
	yuz.Parent = parca
end

local function kutu(cf, boyut, renk)
	return yeni("Part", boyut * S, cf, renk, Enum.Material.SmoothPlastic)
end

for _, x in ipairs({ -7, 7 }) do
	kutu(cerceve(1, x) * CFrame.new(0, 3.25 * S, 0), Vector3.new(0.4, 6.5, 0.4), RENK.bariyer)
end
yazi(kutu(cerceve(1, 0) * CFrame.new(0, 6.6 * S, 0), Vector3.new(14.4, 1.4, 0.4), Color3.new()), "START")

for _, viraj in ipairs(Veri.virajlar) do
	local taban = cerceve(viraj.i, 8)
	for _, x in ipairs({ -2, 2 }) do
		kutu(taban * CFrame.new(x * S, 0.8 * S, 0), Vector3.new(0.12, 1.6, 0.12), RENK.bariyer)
	end
	yazi(kutu(taban * CFrame.new(0, 2.3 * S, 0), Vector3.new(6, 1.4, 0.1), Color3.fromRGB(10, 70, 40)), viraj.ad)
end

local metre = #P / Veri.uzunluk_m -- nokta / metre
for s = 40, Veri.cevre and 240 or 0, 40 do
	local taban = cerceve(math.floor(s * metre) + 1, 17)
	for basamak = 0, 5 do
		kutu(taban * CFrame.new(basamak * 1.2 * S, (basamak + 1) * 0.3 * S, 0),
			Vector3.new(1.2, (basamak + 1) * 0.6, 30), RENK.beton)
	end
end

-- arazi: yukseklik izgarasi, iki takozla her ucgen
local Terrain = workspace.Terrain
local function zemin(i, j)
	local satir = Arazi.satirlar[j]
	local h = satir and satir[i]
	if not h then return nil end
	return Vector3.new(Arazi.x0 + (i - 1) * Arazi.hucre, h, Arazi.z0 - (j - 1) * Arazi.hucre)
end

local function doldur(a, b, c)
	local b1, cf1, b2, cf2 = Geometri.takozlar(a, b, c, 8)
	if not b1 then return end
	Terrain:FillWedge(cf1, b1, Enum.Material.Grass)
	Terrain:FillWedge(cf2, b2, Enum.Material.Grass)
end

local function araziKur()
	local islenen = 0
	for j = 1, #Arazi.satirlar - 1 do
		for i = 1, Arazi.sutun - 1 do
			local a, b, c, d = zemin(i, j), zemin(i + 1, j), zemin(i + 1, j + 1), zemin(i, j + 1)
			if a and b and c and d then
				doldur(a, b, c)
				doldur(a, c, d)
				islenen += 1
				if islenen % 150 == 0 then task.wait() end
			end
		end
	end
end

local function agaclar()
	local rast = Random.new(1927)
	for i = 1, #P, 7 do
		for _, yon in ipairs({ -1, 1 }) do
			local yanaM = yon * rast:NextNumber(18, 70)
			local yer = cerceve(i + rast:NextInteger(0, 6), yanaM).Position
			-- pistin baska bir kesimine denk geliyorsa dikme
			local bos = true
			for j = 1, #P, 3 do
				local q = P[j].p
				if (q.X - yer.X) ^ 2 + (q.Z - yer.Z) ^ 2 < (15 * S) ^ 2 then bos = false break end
			end
			if bos then
				local o = rast:NextNumber(0.75, 1.3)
				local taban = CFrame.new(yer - Vector3.new(0, 2 * S, 0))
				kutu(taban * CFrame.new(0, 4 * S * o, 0), Vector3.new(0.6, 8, 0.6) * o, Color3.fromRGB(80, 55, 35))
				local tepe = kutu(taban * CFrame.new(0, 9 * S * o, 0), Vector3.new(4.5, 6, 4.5) * o, Color3.fromRGB(30, 75, 40))
				tepe.CanCollide = false
			end
		end
	end
end

-- araba
local function parca(model, ad, boyut, cf, renk, yogunluk)
	local p = Instance.new("Part")
	p.Name, p.Size, p.CFrame, p.Color = ad, boyut, cf, renk
	p.CustomPhysicalProperties = PhysicalProperties.new(yogunluk or 0.01, 0.3, 0.1)
	p.Massless = yogunluk == nil
	p.Parent = model
	return p
end

local function arabaYap(oyuncu, sira)
	local model = Instance.new("Model")
	model.Name = "Araba_" .. oyuncu.UserId
	local i = #P - 4 - sira * 3
	local cf = cerceve(i, sira % 2 == 0 and -2 or 2) + Vector3.new(0, 1.2 * S, 0)

	local govde = parca(model, "Govde", Vector3.new(1.8, 0.3, 4.2) * S, cf, Color3.fromRGB(200, 30, 30), 2)
	govde.Massless = false
	model.PrimaryPart = govde
	local function ekle(p)
		local k = Instance.new("WeldConstraint")
		k.Part0, k.Part1 = govde, p
		k.Parent = p
		return p
	end
	ekle(parca(model, "Kaporta", Vector3.new(1.8, 0.45, 4.3) * S, cf * CFrame.new(0, 0.37 * S, 0), govde.Color)).CanCollide = false
	ekle(parca(model, "Kanat", Vector3.new(1.8, 0.08, 0.35) * S, cf * CFrame.new(0, 1.05 * S, 2 * S), Color3.new())).CanCollide = false

	local koltuk = Instance.new("VehicleSeat")
	koltuk.Size = Vector3.new(2, 0.4, 2)
	koltuk.CFrame = cf * CFrame.new(0, 0.7 * S, 0.2 * S)
	koltuk.Massless = true
	koltuk.HeadsUpDisplay = false
	koltuk.Parent = model
	ekle(koltuk)

	-- tekerlekler yalnizca gorsel; istemci yay boyuna gore kaynagi oynatir
	for n, teker in ipairs(Fizik.tekerler(Ayar)) do
		local d = Ayar.ARAC.teker_yaricap * 2 * S
		local t = parca(model, "Teker" .. n, Vector3.new(0.3 * S, d, d), cf * CFrame.new(teker.yer), Color3.fromRGB(20, 20, 20))
		t.Shape = Enum.PartType.Cylinder
		t.CanCollide = false
		t.CanQuery = false
		local kaynak = Instance.new("Weld")
		kaynak.Name = "Aski"
		kaynak.Part0, kaynak.Part1 = govde, t
		kaynak.C0 = CFrame.new(teker.yer - Vector3.new(0, Ayar.ARAC.yay_boyu * S, 0))
		kaynak.Parent = t
	end
	pcall(function() model.ModelStreamingMode = Enum.ModelStreamingMode.Atomic end)
	model.Parent = workspace
	return model, koltuk
end

local arabalar, sira = {}, 0
local function giris(oyuncu)
	oyuncu.CharacterAdded:Connect(function(karakter)
		if arabalar[oyuncu] then arabalar[oyuncu]:Destroy() end
		local insan = karakter:WaitForChild("Humanoid")
		for _, p in ipairs(karakter:GetDescendants()) do
			if p:IsA("BasePart") then p.Massless = true end
		end
		local model, koltuk = arabaYap(oyuncu, sira % 12)
		sira += 1
		arabalar[oyuncu] = model
		task.wait(0.2)
		if not model.Parent then return end
		koltuk:Sit(insan)
		model.PrimaryPart:SetNetworkOwner(oyuncu)
		insan.Died:Connect(function()
			task.wait(3)
			if oyuncu.Parent then oyuncu:LoadCharacter() end
		end)
	end)
	oyuncu:LoadCharacter()
end

Players.PlayerAdded:Connect(giris)
for _, o in ipairs(Players:GetPlayers()) do task.spawn(giris, o) end
Players.PlayerRemoving:Connect(function(o)
	if arabalar[o] then arabalar[o]:Destroy() arabalar[o] = nil end
end)

task.spawn(araziKur)
if Veri.cevre then task.spawn(agaclar) end
