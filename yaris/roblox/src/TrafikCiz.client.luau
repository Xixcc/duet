-- Istemci: trafik arabalarini kurar ve sunucu saatine gore yurutur.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
if not require(Kok:WaitForChild("Pistler")).al(Ayar.PIST).sehir then return end

local Trafik = require(Kok:WaitForChild("Trafik"))
local Sehir = require(Kok:WaitForChild("Sehir"))
local oyuncu = Players.LocalPlayer
local S = Sehir.S

local RENKLER = {
	Color3.fromRGB(225, 225, 230), Color3.fromRGB(70, 74, 86), Color3.fromRGB(60, 120, 170),
	Color3.fromRGB(170, 60, 55), Color3.fromRGB(70, 140, 100), Color3.fromRGB(215, 170, 60),
}

local klasor = Instance.new("Folder")
klasor.Name = "Trafik"

local function araba(renk)
	local m = Instance.new("Model")
	local function parca(boyut, yer, r, malzeme)
		local p = Instance.new("Part")
		p.Anchored, p.CanTouch, p.CanQuery = true, false, false
		p.Size = boyut * S
		p.CFrame = CFrame.new(yer * S)
		p.Color, p.Material = r, malzeme or Enum.Material.SmoothPlastic
		p.Parent = m
		return p
	end
	-- govde pivottur: yerden 0.75 m
	local govde = parca(Vector3.new(1.8, 0.7, 4.2), Vector3.zero, renk)
	m.PrimaryPart = govde
	parca(Vector3.new(1.6, 0.55, 2), Vector3.new(0, 0.6, 0.3), Color3.fromRGB(40, 56, 74)).CanCollide = false
	parca(Vector3.new(1.62, 0.08, 1.7), Vector3.new(0, 0.91, 0.3), renk).CanCollide = false
	for _, x in ipairs({ -0.85, 0.85 }) do
		for _, z in ipairs({ -1.35, 1.35 }) do
			local t = parca(Vector3.new(0.3, 0.66, 0.66), Vector3.new(x, -0.4, z), Color3.fromRGB(20, 20, 22))
			t.Shape, t.CanCollide = Enum.PartType.Cylinder, false
		end
		parca(Vector3.new(0.4, 0.14, 0.08), Vector3.new(x * 0.7, 0.05, -2.11), Color3.fromRGB(255, 244, 200), Enum.Material.Neon).CanCollide = false
		parca(Vector3.new(0.4, 0.14, 0.08), Vector3.new(x * 0.7, 0.05, 2.11), Color3.fromRGB(200, 40, 40), Enum.Material.Neon).CanCollide = false
	end
	m.Parent = klasor
	return m
end

local arabalar = {}
for h, hat in ipairs(Trafik.hatlar()) do
	for k = 1, Trafik.ARAC_SAYISI do
		table.insert(arabalar, { m = araba(RENKLER[(h + k) % #RENKLER + 1]), hat = hat, k = k })
	end
end
klasor.Parent = workspace

local gorunur = true
RunService.PreSimulation:Connect(function()
	-- yarista trafik yoktur: rota caddenin ortasindan gecer
	local olmali = not oyuncu:GetAttribute("yarista")
	if olmali ~= gorunur then
		gorunur = olmali
		klasor.Parent = olmali and workspace or nil
	end
	if not gorunur then return end
	local t = workspace:GetServerTimeNow()
	local benim = workspace:FindFirstChild("Araba_" .. oyuncu.UserId)
	local govde = benim and benim.PrimaryPart
	local yavas = govde and govde.AssemblyLinearVelocity.Magnitude < 8 * S
	for _, a in ipairs(arabalar) do
		local p, yon = Trafik.konum(a.hat, a.k, t)
		p += Vector3.new(0, 0.75 * S, 0)
		a.m:PivotTo(CFrame.lookAt(p, p + yon))
		-- yavas/duran arabayi itip surukleme: icinden gec. Yeniden katilasmak icin uzaklasmis olmali.
		if govde then
			local uzak = (govde.Position - p).Magnitude
			local hayalet = a.hayalet
			if yavas and uzak < 22 * S then
				hayalet = true
			elseif uzak > 6 * S then
				hayalet = false
			end
			if hayalet ~= a.hayalet then
				a.hayalet = hayalet
				a.m.PrimaryPart.CanCollide = not hayalet
				for _, x in ipairs(a.m:GetChildren()) do x.LocalTransparencyModifier = hayalet and 0.6 or 0 end
			end
		end
	end
end)
