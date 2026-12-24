-- Istemci: araba fizigi, gosterge, tur suresi. R: piste don, K: islak/kuru.
-- Sira, tur ve sure yaris sistemindedir (YarisSunucu / YarisArayuz).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local ContextActionService = game:GetService("ContextActionService")
local UserInputService = game:GetService("UserInputService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
local Fizik = require(Kok:WaitForChild("Fizik"))
local Geometri = require(Kok:WaitForChild("Geometri"))
local Arayuz = require(Kok:WaitForChild("Arayuz"))
local Veri = require(Kok:WaitForChild("Pistler")).al(Ayar.PIST)

local oyuncu = Players.LocalPlayer
local SEHIR = Veri.sehir and require(Kok:WaitForChild("Sehir"))
local P = SEHIR and {} or Geometri.oku(Veri.cizgi)
local GUC, FREN = Ayar.ARAC.guc_kw, Ayar.ARAC.fren_g
local S = Ayar.OLCEK
workspace.Gravity = Ayar.YERCEKIMI

-- hiz gostergesi alt ortada, iki yuvarlak dugme sag kenarda (ziplama dugmesinin ustunde)
local RENK = Arayuz.RENK
local ekran = Arayuz.ekran(oyuncu, "SurusArayuz")
local kadran = Arayuz.panel(ekran, Vector2.new(0.5, 1), UDim2.new(0.5, 0, 1, -12), UDim2.fromOffset(170, 92))
Arayuz.olcekle(kadran)
local hizYazi = Arayuz.yazi(kadran, UDim2.fromOffset(0, 4), UDim2.fromOffset(170, 52), 50)
Arayuz.yazi(kadran, UDim2.fromOffset(0, 54), UDim2.fromOffset(170, 14), 12, RENK.soluk).Text = "km/h"
local virajYazi = Arayuz.yazi(kadran, UDim2.fromOffset(8, 70), UDim2.fromOffset(154, 18), 13, RENK.sari)

local function yuvarlak(sira)
	local d = Arayuz.dugme(ekran, UDim2.new(1, -68, 0.45, sira * 64 - 32), UDim2.fromOffset(56, 56), RENK.zemin, 13)
	d.AnchorPoint = Vector2.new(0, 0.5)
	d.BackgroundTransparency = 0.2
	d:FindFirstChildOfClass("UICorner").CornerRadius = UDim.new(0.5, 0)
	return d
end
local donDugme, islakDugme = yuvarlak(0), yuvarlak(1)
donDugme.Text = SEHIR and "TO\nROAD" or "TO\nTRACK"
local inDugme = yuvarlak(-1)
inDugme.Text = "EXIT"

local atif = Arayuz.yazi(ekran, UDim2.new(1, -350, 1, -20), UDim2.fromOffset(340, 18), 12, RENK.soluk, Enum.TextXAlignment.Right) -- ODbL atfi
atif.Text = Veri.atif or ""

local islak = false

local araba, govde
local function arabaBul()
	local m = workspace:FindFirstChild("Araba_" .. oyuncu.UserId)
	if m ~= araba then araba, govde = m, nil end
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
	if not arabaBul() or govde.Anchored then return end
	if SEHIR and not oyuncu:GetAttribute("yarista") then
		araba:PivotTo(SEHIR.yolaOturt(govde.Position))
		govde.AssemblyLinearVelocity = Vector3.zero
		govde.AssemblyAngularVelocity = Vector3.zero
		return
	end
	if SEHIR then -- yarista: rotada son sayilan noktaya
		local id = ReplicatedStorage.YarisDurumu:GetAttribute("rota")
		for _, r in ipairs(require(Kok.Rotalar).LISTE) do
			if r.id == id then P = SEHIR.hat(r) end
		end
	end
	local i = oyuncu:GetAttribute("yarista") and oyuncu:GetAttribute("sonNokta") or enYakin(govde.Position)
	local ileri = (P[i % #P + 1].p - P[i].p) * Vector3.new(1, 0, 1)
	local yer = P[i].p + Vector3.new(0, 1.5 * S, 0)
	araba:PivotTo(CFrame.lookAt(yer, yer + ileri.Unit))
	govde.AssemblyLinearVelocity = Vector3.zero
	govde.AssemblyAngularVelocity = Vector3.zero
end

local function zeminYaz()
	islakDugme.Text = islak and "WET" or "DRY"
end
-- yarista herkes ayni (kuru) zeminde surer; zemin secimi yalnizca serbest suruste
local function islakDegistir()
	if oyuncu:GetAttribute("yarista") then return end
	islak = not islak
	zeminYaz()
end
zeminYaz()
oyuncu:GetAttributeChangedSignal("yarista"):Connect(function()
	local yarista = oyuncu:GetAttribute("yarista") == true
	islakDugme.Visible = not yarista
	if yarista then islak = false zeminYaz() end
end)
donDugme.Activated:Connect(pisteDon)
islakDugme.Activated:Connect(islakDegistir)
UserInputService.InputBegan:Connect(function(girdi, islendi)
	if islendi then return end
	if girdi.KeyCode == Enum.KeyCode.R then pisteDon() end
	if girdi.KeyCode == Enum.KeyCode.K then islakDegistir() end
end)

-- el freni: bosluk (ziplayip koltuktan inmesin diye girdiyi yutar), oyun kolu X, telefonda dugme.
-- Yalnizca koltuktayken baglanir; yaya iken bosluk ziplar.
local elFreni, koltukta = false, false
local function insan()
	return oyuncu.Character and oyuncu.Character:FindFirstChildOfClass("Humanoid")
end
local function koltukDurumu(oturuyor)
	if oturuyor == koltukta then return end
	koltukta, elFreni = oturuyor, false
	if oturuyor then
		ContextActionService:BindActionAtPriority("ElFreni", function(_, durum)
			elFreni = durum == Enum.UserInputState.Begin
			return Enum.ContextActionResult.Sink
		end, true, Enum.ContextActionPriority.High.Value + 1, Enum.KeyCode.Space, Enum.KeyCode.ButtonX)
		ContextActionService:SetTitle("ElFreni", "Handbrake")
	else
		ContextActionService:UnbindAction("ElFreni")
	end
end
RunService.RenderStepped:Connect(function()
	local h = insan()
	local oturuyor = h ~= nil and h.SeatPart ~= nil and h.SeatPart:IsA("VehicleSeat")
	koltukDurumu(oturuyor)
	kadran.Visible, donDugme.Visible = oturuyor, oturuyor
	islakDugme.Visible = oturuyor and not oyuncu:GetAttribute("yarista")
	inDugme.Visible = oturuyor and SEHIR ~= nil
end)
inDugme.Activated:Connect(function()
	local h = insan()
	if h then h.Sit = false h.Jump = true end
end)

local direksiyon = 0
RunService.PreSimulation:Connect(function(dt)
	if not arabaBul() or govde.Anchored then return end
	local koltuk = araba:FindFirstChildOfClass("VehicleSeat")
	if not koltuk then return end
	dt = math.min(dt, 1 / 30)
	Ayar.ARAC.guc_kw = araba:GetAttribute("guc_kw") or GUC
	Ayar.ARAC.tutunma = araba:GetAttribute("tutunma")
	Ayar.ARAC.fren_g = FREN * (araba:GetAttribute("fren") or 1)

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
	Fizik.adim(Ayar, durum, { gaz = koltukta and koltuk.ThrottleFloat or 0, direksiyon = direksiyon, el_freni = elFreni or not koltukta }, isin,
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

	local ad
	if SEHIR then
		if govde.Position.Y < -60 then pisteDon() end
		ad = SEHIR.bolge(govde.Position)
	else
		local i = enYakin(govde.Position)
		if govde.Position.Y < P[i].p.Y - 60 then pisteDon() end
		ad = Veri.virajlar[#Veri.virajlar].ad
		for _, v in ipairs(Veri.virajlar) do
			if v.i <= i then ad = v.ad end
		end
	end
	hizYazi.Text = tostring(math.floor(govde.AssemblyLinearVelocity.Magnitude / S * 3.6 + 0.5))
	virajYazi.Text = ad
end)
