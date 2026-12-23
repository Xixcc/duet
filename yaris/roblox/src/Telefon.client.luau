-- Istemci (acik dunya): para gostergesi ve oyun ici telefon (Garaj). T tusu ya da TELEFON dugmesi.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
local Veri = require(Kok:WaitForChild("Pistler")).al(Ayar.PIST)
if not Veri.sehir then return end

local Arayuz = require(Kok:WaitForChild("Arayuz"))
local Arabalar = require(Kok:WaitForChild("Arabalar"))
local istek = ReplicatedStorage:WaitForChild("SehirDurumu"):WaitForChild("Istek")
local oyuncu = Players.LocalPlayer
local RENK = Arayuz.RENK
local ekran = Arayuz.ekran(oyuncu, "TelefonArayuz")

local function bin(n) -- 12500 -> 12,500
	return (tostring(math.floor(n)):reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", ""))
end

local paraKutu = Arayuz.panel(ekran, Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 8), UDim2.fromOffset(190, 40))
Arayuz.olcekle(paraKutu)
local paraYazi = Arayuz.yazi(paraKutu, UDim2.new(), UDim2.fromScale(1, 1), 22, RENK.sari)

local ipucu = Arayuz.yazi(ekran, UDim2.new(0.5, -200, 0, 54), UDim2.fromOffset(400, 24), 15)
ipucu.TextStrokeTransparency = 0.3

local ac = Arayuz.dugme(ekran, UDim2.new(0, 12, 0.45, 0), UDim2.fromOffset(64, 64), RENK.zemin, 12)
ac.AnchorPoint = Vector2.new(0, 0.5)
ac.Text = "PHONE"
Arayuz.olcekle(ac)

---------------------------------------------------------------- telefon govdesi
local telefon = Arayuz.panel(ekran, Vector2.new(0, 0.5), UDim2.new(0, 88, 0.5, 0), UDim2.fromOffset(270, 430), 0)
telefon.Name, telefon.Visible = "Telefon", false
Arayuz.olcekle(telefon)
telefon:FindFirstChildOfClass("UICorner").CornerRadius = UDim.new(0, 28)
local cerceve = Instance.new("UIStroke")
cerceve.Color, cerceve.Thickness = Color3.fromRGB(80, 88, 104), 4
cerceve.Parent = telefon

local saat = Arayuz.yazi(telefon, UDim2.fromOffset(20, 10), UDim2.fromOffset(100, 20), 13, RENK.soluk, Enum.TextXAlignment.Left)
local baslik = Arayuz.yazi(telefon, UDim2.fromOffset(0, 36), UDim2.new(1, 0, 0, 30), 20)
local geri = Arayuz.dugme(telefon, UDim2.fromOffset(10, 32), UDim2.fromOffset(44, 36), RENK.kart, 20)
geri.Text = "‹"

local ana = Instance.new("Frame") -- ana ekran: uygulamalar
ana.BackgroundTransparency = 1
ana.Position, ana.Size = UDim2.fromOffset(0, 80), UDim2.new(1, 0, 1, -90)
ana.Name = "Ana"
ana.Parent = telefon
local garajSimge = Arayuz.dugme(ana, UDim2.fromOffset(24, 10), UDim2.fromOffset(64, 64), RENK.vurgu, 15)
garajSimge.Name, garajSimge.Text = "Garaj", "GARAGE"

local garaj = ana:Clone() -- bos kap
garaj:ClearAllChildren()
garaj.Name = "GarajSayfasi"
garaj.Parent = telefon

local satirlar = {}
for k, a in ipairs(Arabalar.LISTE) do
	local s = Arayuz.panel(garaj, Vector2.zero, UDim2.fromOffset(12, (k - 1) * 108), UDim2.fromOffset(246, 100), 0)
	s.BackgroundColor3 = RENK.kart
	local renk = Arayuz.panel(s, Vector2.zero, UDim2.fromOffset(10, 12), UDim2.fromOffset(10, 34), 0)
	renk.BackgroundColor3 = Color3.fromRGB(a.renk[1], a.renk[2], a.renk[3])
	Arayuz.yazi(s, UDim2.fromOffset(28, 10), UDim2.fromOffset(150, 20), 17, RENK.yazi, Enum.TextXAlignment.Left).Text = a.ad
	Arayuz.yazi(s, UDim2.fromOffset(28, 30), UDim2.fromOffset(200, 18), 12, RENK.soluk, Enum.TextXAlignment.Left).Text =
		string.format("Cash multiplier x%.1f  ·  %d HP", a.carpan, math.floor(a.guc_kw * 1.36 + 0.5))
	local d = Arayuz.dugme(s, UDim2.fromOffset(10, 54), UDim2.fromOffset(226, 38), RENK.yesil, 15)
	d.Activated:Connect(function()
		local sahip = table.find(string.split(oyuncu:GetAttribute("sahip") or "", ","), a.id)
		istek:FireServer(sahip and "cagir" or "al", a.id)
		if sahip then telefon.Visible = false end
	end)
	satirlar[a.id] = { a = a, dugme = d }
end

local function sayfa(ad)
	ana.Visible = ad == "ana"
	garaj.Visible = ad == "garaj"
	geri.Visible = ad ~= "ana"
	baslik.Text = ad == "ana" and "Phone" or "Garage"
end
garajSimge.Activated:Connect(function() sayfa("garaj") end)
geri.Activated:Connect(function() sayfa("ana") end)
sayfa("ana")

local function acKapa()
	telefon.Visible = not telefon.Visible
	if telefon.Visible then sayfa("ana") end
end
ac.Activated:Connect(acKapa)
UserInputService.InputBegan:Connect(function(girdi, islendi)
	if not islendi and girdi.KeyCode == Enum.KeyCode.T then acKapa() end
end)

RunService.RenderStepped:Connect(function()
	local para = oyuncu:GetAttribute("para") or 0
	local sahipler = string.split(oyuncu:GetAttribute("sahip") or "", ",")
	paraYazi.Text = "$" .. bin(para)
	if not workspace:FindFirstChild("Araba_" .. oyuncu.UserId) then
		ipucu.Text = "Open your phone (T) and get your car from the Garage"
	else
		ipucu.Text = ""
	end
	if not telefon.Visible then return end
	saat.Text = os.date("%H:%M")
	for id, s in pairs(satirlar) do
		if table.find(sahipler, id) then
			s.dugme.Text, s.dugme.BackgroundColor3 = "SPAWN", RENK.vurgu
		elseif s.a.fiyat == 0 then
			s.dugme.Text, s.dugme.BackgroundColor3 = "GET FREE", RENK.yesil
		else
			s.dugme.Text = "BUY  ·  $" .. bin(s.a.fiyat)
			s.dugme.BackgroundColor3 = para >= s.a.fiyat and RENK.yesil or RENK.zemin
		end
	end
end)
