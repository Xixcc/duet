-- Istemci (acik dunya): para gostergesi ve oyun ici telefon. T tusu ya da PHONE dugmesi.
-- Uygulamalar: Garage (arac), Races (yaris), Courier (teslimat isi), Paint (boya).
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
local Rotalar = require(Kok:WaitForChild("Rotalar"))
local Sehir = require(Kok:WaitForChild("Sehir"))
local sehirDurum = ReplicatedStorage:WaitForChild("SehirDurumu")
local istek = sehirDurum:WaitForChild("Istek")
local isIstek = sehirDurum:WaitForChild("Is")
local yarisDurum = ReplicatedStorage:WaitForChild("YarisDurumu")
local yarisIstek = yarisDurum:WaitForChild("Istek")
local oyuncu = Players.LocalPlayer
local RENK = Arayuz.RENK
local ekran = Arayuz.ekran(oyuncu, "TelefonArayuz")
ekran.DisplayOrder = 5

local function bin(n) -- 12500 -> 12,500
	return (tostring(math.floor(n)):reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", ""))
end

local paraKutu = Arayuz.panel(ekran, Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 8), UDim2.fromOffset(190, 40))
Arayuz.olcekle(paraKutu)
local paraYazi = Arayuz.yazi(paraKutu, UDim2.new(), UDim2.fromScale(1, 1), 22, RENK.sari)

local ac = Arayuz.dugme(ekran, UDim2.new(0, 12, 0.55, 0), UDim2.fromOffset(64, 64), RENK.zemin, 12)
ac.Name, ac.Text = "Ac", "PHONE"
ac.AnchorPoint = Vector2.new(0, 0.5)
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

local sayfalar, basliklar = {}, {}
local function sayfaYap(ad, etiketi)
	local f = Instance.new("Frame")
	f.Name = ad
	f.BackgroundTransparency = 1
	f.Position, f.Size = UDim2.fromOffset(0, 78), UDim2.new(1, 0, 1, -86)
	f.Parent = telefon
	sayfalar[ad], basliklar[ad] = f, etiketi
	return f
end
local ana = sayfaYap("Ana", "Phone")
local garaj = sayfaYap("Garage", "Garage")
local yarislar = sayfaYap("Races", "Races")
local kurye = sayfaYap("Courier", "Courier")
local boya = sayfaYap("Paint", "Paint Shop")

local function sayfa(ad)
	for n, f in pairs(sayfalar) do f.Visible = n == ad end
	geri.Visible = ad ~= "Ana"
	baslik.Text = basliklar[ad]
end
geri.Activated:Connect(function() sayfa("Ana") end)

for k, u in ipairs({
	{ "Garage", "GARAGE", RENK.vurgu }, { "Races", "RACES", RENK.yesil },
	{ "Courier", "COURIER", Color3.fromRGB(190, 120, 20) }, { "Paint", "PAINT", Color3.fromRGB(110, 70, 180) },
}) do
	local d = Arayuz.dugme(ana, UDim2.fromOffset(24 + ((k - 1) % 3) * 80, 10 + ((k - 1) // 3) * 80), UDim2.fromOffset(64, 64), u[3], 12)
	d.Name, d.Text = u[1], u[2]
	d.Activated:Connect(function() sayfa(u[1]) end)
end

local function sahipMi(id)
	return table.find(string.split(oyuncu:GetAttribute("sahip") or "", ","), id) ~= nil
end
local function arabamVar()
	return workspace:FindFirstChild("Araba_" .. oyuncu.UserId) ~= nil
end

---------------------------------------------------------------- Garage
local arabaSatirlari = {}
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
		local sahip = sahipMi(a.id)
		istek:FireServer(sahip and "cagir" or "al", a.id)
		if sahip then telefon.Visible = false end
	end)
	arabaSatirlari[a.id] = { a = a, dugme = d }
end

---------------------------------------------------------------- Races
local rotaKartlari = {}
local sira = 0
for _, r in ipairs(Rotalar.LISTE) do
	if r.pist ~= "sehir" then continue end
	local kart = Arayuz.dugme(yarislar, UDim2.fromOffset(12, sira * 62), UDim2.fromOffset(246, 54))
	sira += 1
	kart.Name = r.id
	local c = Instance.new("UIStroke")
	c.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	c.Color, c.Thickness = RENK.sari, 2
	c.Parent = kart
	local km = #Sehir.hat(r) * 4 / 1000 * (r.tip == "tur" and r.tur or r.bitis - r.baslangic)
	Arayuz.yazi(kart, UDim2.fromOffset(10, 7), UDim2.fromOffset(200, 20), 14, RENK.yazi, Enum.TextXAlignment.Left).Text = r.ad
	Arayuz.yazi(kart, UDim2.fromOffset(10, 29), UDim2.fromOffset(200, 18), 12, RENK.soluk, Enum.TextXAlignment.Left).Text =
		string.format("%s  ·  %.1f km  ·  win $%s", r.tip == "tur" and (r.tur .. " laps") or "Sprint", km, bin(Rotalar.ODUL[1] * km))
	local oy = Arayuz.yazi(kart, UDim2.fromOffset(208, 0), UDim2.fromOffset(32, 54), 18, RENK.sari)
	kart.Activated:Connect(function() yarisIstek:FireServer("oy", r.id) end)
	rotaKartlari[r.id] = { cerceve = c, oy = oy }
end
local katil = Arayuz.dugme(yarislar, UDim2.fromOffset(12, sira * 62 + 8), UDim2.fromOffset(246, 48), RENK.yesil, 18)
katil.Name = "Katil"
local yarisNot = Arayuz.yazi(yarislar, UDim2.fromOffset(12, sira * 62 + 62), UDim2.fromOffset(246, 40), 12, RENK.soluk)
yarisNot.TextWrapped = true
katil.Activated:Connect(function()
	if not arabamVar() then return end
	yarisIstek:FireServer("katil", not oyuncu:GetAttribute("katildi"))
end)

---------------------------------------------------------------- Courier
local kuryeYazi = Arayuz.yazi(kurye, UDim2.fromOffset(16, 0), UDim2.fromOffset(238, 190), 14)
kuryeYazi.TextWrapped = true
local kuryeDugme = Arayuz.dugme(kurye, UDim2.fromOffset(12, 210), UDim2.fromOffset(246, 52), RENK.yesil, 18)
kuryeDugme.Name = "Basla"
kuryeDugme.Activated:Connect(function()
	local aktif = oyuncu:GetAttribute("hedef") ~= nil
	isIstek:FireServer(aktif and "iptal" or "basla")
	if not aktif and arabamVar() then telefon.Visible = false end
end)

---------------------------------------------------------------- Paint
Arayuz.yazi(boya, UDim2.fromOffset(12, 0), UDim2.fromOffset(246, 20), 13, RENK.soluk).Text =
	"Repaint your current car  ·  $" .. Arabalar.BOYA_FIYAT
for k, b in ipairs(Arabalar.BOYALAR) do
	local d = Arayuz.dugme(boya, UDim2.fromOffset(12 + ((k - 1) % 2) * 126, 30 + ((k - 1) // 2) * 66), UDim2.fromOffset(120, 58),
		Color3.fromRGB(b.renk[1], b.renk[2], b.renk[3]), 14)
	d.Text = b.ad
	d.TextStrokeTransparency = 0.4
	d.Activated:Connect(function() istek:FireServer("boya", k) end)
end

sayfa("Ana")
local function acKapa()
	telefon.Visible = not telefon.Visible
	if telefon.Visible then sayfa("Ana") end
end
ac.Activated:Connect(acKapa)
UserInputService.InputBegan:Connect(function(girdi, islendi)
	if not islendi and girdi.KeyCode == Enum.KeyCode.T then acKapa() end
end)

RunService.RenderStepped:Connect(function()
	local para = oyuncu:GetAttribute("para") or 0
	paraYazi.Text = "$" .. bin(para)
	ac.Visible = not oyuncu:GetAttribute("yarista")
	if oyuncu:GetAttribute("yarista") then telefon.Visible = false end
	if not telefon.Visible then return end
	saat.Text = os.date("%H:%M")

	for id, s in pairs(arabaSatirlari) do
		if sahipMi(id) then
			s.dugme.Text, s.dugme.BackgroundColor3 = "SPAWN", RENK.vurgu
		elseif s.a.fiyat == 0 then
			s.dugme.Text, s.dugme.BackgroundColor3 = "GET FREE", RENK.yesil
		else
			s.dugme.Text = "BUY  ·  $" .. bin(s.a.fiyat)
			s.dugme.BackgroundColor3 = para >= s.a.fiyat and RENK.yesil or RENK.zemin
		end
	end

	local oylar, katilan = {}, 0
	for _, o in ipairs(Players:GetPlayers()) do
		if o:GetAttribute("katildi") then
			katilan += 1
			local oy = o:GetAttribute("oy")
			if oy then oylar[oy] = (oylar[oy] or 0) + 1 end
		end
	end
	local rota = yarisDurum:GetAttribute("rota")
	for id, k in pairs(rotaKartlari) do
		k.cerceve.Enabled = id == rota
		k.oy.Text = oylar[id] and tostring(oylar[id]) or ""
	end
	local ben, faz = oyuncu:GetAttribute("katildi"), yarisDurum:GetAttribute("faz")
	katil.Text = not arabamVar() and "GET A CAR FIRST" or (ben and "LEAVE" or "JOIN RACE")
	katil.BackgroundColor3 = not arabamVar() and RENK.kart or (ben and RENK.vurgu or RENK.yesil)
	yarisNot.Text = (faz == "bekleme" or faz == "lobi") and (katilan .. " driver(s) ready. Racing alone pays 40%.")
		or "A race is running. Join to enter the next one."

	local aktif = oyuncu:GetAttribute("hedef") ~= nil
	local seri = oyuncu:GetAttribute("seri") or 0
	kuryeYazi.Text = aktif and "Delivery in progress.\n\nFollow the orange beacon. Arrive before the timer ends for full pay."
		or ("Deliver packages across the city.\n\nArrive on time to build a streak: +25% per delivery, up to x2.\n\nCurrent streak: " .. seri)
	kuryeDugme.Text = aktif and "CANCEL" or "START DELIVERY"
	kuryeDugme.BackgroundColor3 = aktif and RENK.vurgu or RENK.yesil
end)
