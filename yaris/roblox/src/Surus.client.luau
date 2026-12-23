-- Istemci: araba fizigi, gosterge, tur suresi. R: piste don, K: islak/kuru.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local ContextActionService = game:GetService("ContextActionService")
local UserInputService = game:GetService("UserInputService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
local Fizik = require(Kok:WaitForChild("Fizik"))
local Geometri = require(Kok:WaitForChild("Geometri"))
local Veri = require(Kok:WaitForChild("VeriCizgi"))

local oyuncu = Players.LocalPlayer
local P = Geometri.oku(Veri.cizgi)
local S = Ayar.OLCEK
workspace.Gravity = Ayar.YERCEKIMI

local ekran = Instance.new("ScreenGui")
ekran.ResetOnSpawn = false
ekran.Parent = oyuncu:WaitForChild("PlayerGui")
local function etiket(sinif, x, y, en, boy)
	local t = Instance.new(sinif)
	t.Position, t.Size = UDim2.new(0.5, x, 0, y), UDim2.fromOffset(en, boy)
	t.BackgroundTransparency = 0.35
	t.BackgroundColor3 = Color3.new()
	t.TextColor3 = Color3.new(1, 1, 1)
	t.Font = Enum.Font.GothamBold
	t.TextSize = 20
	t.Parent = ekran
	return t
end
local gosterge = etiket("TextLabel", -200, 8, 400, 56)
local donDugme = etiket("TextButton", -200, 70, 195, 36)
donDugme.Text = "Piste don (R)"
local atif = etiket("TextLabel", -170, 0, 340, 20) -- ODbL atfi
atif.Position = UDim2.new(1, -350, 1, -24)
atif.TextSize = 13
atif.Text = "Harita verisi (c) OpenStreetMap katkicilari"
local islakDugme = etiket("TextButton", 5, 70, 195, 36)

local islak = false
local ara, basla, enIyi = 1, nil, nil
local KAPI = 12 -- tur sayilmasi icin sirayla gecilen kontrol noktasi
local sonraki = KAPI -- siradaki hedef start cizgisi: ilk geciste sure baslar

local function sure(t)
	return string.format("%d:%06.3f", t // 60, t % 60)
end

local araba, govde
local function arabaBul()
	local m = workspace:FindFirstChild("Araba_" .. oyuncu.UserId)
	if m ~= araba then araba, govde, basla, sonraki = m, nil, nil, KAPI end
	if araba and not govde then govde = araba.PrimaryPart end
	return govde
end

local function enYakin(yer)
	local iyi, d = 1, math.huge
	for i = 1, #P do
		local q = (P[i].p - yer).Magnitude
		if q < d then iyi, d = i, q end
	end
	return iyi, d
end

local function pisteDon()
	if not arabaBul() then return end
	local i = enYakin(govde.Position)
	local ileri = (P[i % #P + 1].p - P[i].p) * Vector3.new(1, 0, 1)
	local yer = P[i].p + Vector3.new(0, 1.5 * S, 0)
	araba:PivotTo(CFrame.lookAt(yer, yer + ileri.Unit))
	govde.AssemblyLinearVelocity = Vector3.zero
	govde.AssemblyAngularVelocity = Vector3.zero
end

local function islakDegistir()
	islak = not islak
	islakDugme.Text = islak and "Zemin: islak (K)" or "Zemin: kuru (K)"
end
islak = true
islakDegistir()
donDugme.Activated:Connect(pisteDon)
islakDugme.Activated:Connect(islakDegistir)
UserInputService.InputBegan:Connect(function(girdi, islendi)
	if islendi then return end
	if girdi.KeyCode == Enum.KeyCode.R then pisteDon() end
	if girdi.KeyCode == Enum.KeyCode.K then islakDegistir() end
end)

-- el freni: bosluk (ziplayip koltuktan inmesin diye girdiyi yutar), oyun kolu X, telefonda dugme
local elFreni = false
ContextActionService:BindActionAtPriority("ElFreni", function(_, durum)
	elFreni = durum == Enum.UserInputState.Begin
	return Enum.ContextActionResult.Sink
end, true, Enum.ContextActionPriority.High.Value + 1, Enum.KeyCode.Space, Enum.KeyCode.ButtonX)
ContextActionService:SetTitle("ElFreni", "El freni")

local direksiyon = 0
RunService.PreSimulation:Connect(function(dt)
	if not arabaBul() or govde.Anchored then return end
	local koltuk = araba:FindFirstChildOfClass("VehicleSeat")
	if not koltuk then return end
	dt = math.min(dt, 1 / 30)

	local hedef = koltuk.SteerFloat
	direksiyon += math.clamp(hedef - direksiyon, -4 * dt, 4 * dt)

	local ayikla = RaycastParams.new()
	ayikla.FilterType = Enum.RaycastFilterType.Exclude
	ayikla.FilterDescendantsInstances = { araba, oyuncu.Character }
	ayikla.RespectCanCollide = true
	local function isin(bas, yon)
		local r = workspace:Raycast(bas, yon, ayikla)
		if not r then return nil end
		local yuzey = r.Instance:GetAttribute("yuzey") or "cim"
		return { uzaklik = r.Distance, normal = r.Normal, yuzey = yuzey }
	end
	local durum = {
		cf = govde.CFrame, hiz = govde.AssemblyLinearVelocity, acisal = govde.AssemblyAngularVelocity,
		merkez = govde.AssemblyCenterOfMass, kutle = govde.AssemblyMass,
	}
	Fizik.adim(Ayar, durum, { gaz = koltuk.ThrottleFloat, direksiyon = direksiyon, el_freni = elFreni }, isin,
		function(kuvvet, nokta) govde:ApplyImpulseAtPosition(kuvvet * dt, nokta) end, dt, islak)

	-- tekerlek gorselleri
	for n, teker in ipairs(Fizik.tekerler(Ayar)) do
		local t = araba:FindFirstChild("Teker" .. n)
		local kaynak = t and t:FindFirstChild("Aski")
		if kaynak then
			local r = isin(govde.CFrame:PointToWorldSpace(teker.yer), -govde.CFrame.UpVector * 3 * S)
			local boy = math.clamp((r and r.uzaklik or 9e9) - Ayar.ARAC.teker_yaricap * S, 0, Ayar.ARAC.yay_boyu * S)
			local don = teker.on and CFrame.Angles(0, -direksiyon * 0.4, 0) or CFrame.identity
			kaynak.C0 = CFrame.new(teker.yer - Vector3.new(0, boy, 0)) * don
		end
	end

	-- tur suresi
	local i, uzaklik = enYakin(govde.Position)
	local hedefI = 1 + math.floor((sonraki % KAPI) * #P / KAPI)
	if uzaklik < 25 * S and math.abs(i - hedefI) < 15 then
		if hedefI == 1 then
			if basla and sonraki == KAPI then
				local t = os.clock() - basla
				enIyi = math.min(enIyi or t, t)
			end
			basla, sonraki = os.clock(), 1
		else
			sonraki += 1
		end
	end
	if govde.Position.Y < P[i].p.Y - 60 then pisteDon() end

	ara = i
	local ad = Veri.virajlar[#Veri.virajlar].ad
	for _, v in ipairs(Veri.virajlar) do
		if v.i <= ara then ad = v.ad end
	end
	gosterge.Text = string.format("%d km/s  |  %s\nTur %s  |  En iyi %s",
		math.floor(govde.AssemblyLinearVelocity.Magnitude / S * 3.6 + 0.5), ad,
		basla and sure(os.clock() - basla) or "-", enIyi and sure(enIyi) or "-")
end)
