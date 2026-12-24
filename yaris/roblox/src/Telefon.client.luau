-- Istemci (acik dunya): para gostergesi ve oyun ici telefon. T tusu ya da PHONE dugmesi.
-- Uygulamalar: Garage (arac), Races (yaris), Courier (teslimat isi), Paint (boya).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local HttpService = game:GetService("HttpService")
local RunService = game:GetService("RunService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
local Veri = require(Kok:WaitForChild("Pistler")).al(Ayar.PIST)
if not Veri.sehir then return end

local Arayuz = require(Kok:WaitForChild("Arayuz"))
local Arabalar = require(Kok:WaitForChild("Arabalar"))
local Rotalar = require(Kok:WaitForChild("Rotalar"))
local Sehir = require(Kok:WaitForChild("Sehir"))
local Ilerleme = require(Kok:WaitForChild("Ilerleme"))
local sehirDurum = ReplicatedStorage:WaitForChild("SehirDurumu")
local istek = sehirDurum:WaitForChild("Istek")
local isIstek = sehirDurum:WaitForChild("Is")
local yarisDurum = ReplicatedStorage:WaitForChild("YarisDurumu")
local yarisIstek = yarisDurum:WaitForChild("Istek")
local oyuncu = Players.LocalPlayer
local RENK = Arayuz.RENK
local ekran = Arayuz.ekran(oyuncu, "TelefonArayuz")
ekran.IgnoreGuiInset = true -- telefon ust cubuk payini da kullanir
ekran.DisplayOrder = 5

local function bin(n) -- 12500 -> 12,500
	return (tostring(math.floor(n)):reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", ""))
end

local paraKutu = Arayuz.panel(ekran, Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 66), UDim2.fromOffset(190, 40))
Arayuz.olcekle(paraKutu)
local paraYazi = Arayuz.yazi(paraKutu, UDim2.new(), UDim2.new(1, 0, 0, 32), 22, RENK.sari)
local xpZemin = Arayuz.panel(paraKutu, Vector2.zero, UDim2.fromOffset(52, 31), UDim2.fromOffset(128, 4), 0)
xpZemin.BackgroundColor3 = RENK.kart
local xpDolu = Arayuz.panel(xpZemin, Vector2.zero, UDim2.new(), UDim2.fromScale(0, 1), 0)
xpDolu.BackgroundColor3 = RENK.yesil
local seviyeYazi = Arayuz.yazi(paraKutu, UDim2.fromOffset(8, 25), UDim2.fromOffset(40, 14), 11, RENK.soluk, Enum.TextXAlignment.Left)

local ac = Arayuz.dugme(ekran, UDim2.new(0, 12, 0.55, 0), UDim2.fromOffset(64, 64), RENK.zemin, 12)
ac.Name, ac.Text = "Ac", "PHONE"
ac.AnchorPoint = Vector2.new(0, 0.5)
Arayuz.olcekle(ac)

---------------------------------------------------------------- telefon govdesi
local telefon = Arayuz.panel(ekran, Vector2.new(0, 0.5), UDim2.new(0, 88, 0.5, 0), UDim2.fromOffset(270, 430), 0)
telefon.Name, telefon.Visible = "Telefon", false
-- telefonun kendi olcegi: 390 px yukseklikte 0.88; 50 px'lik dugmeler 44 px kalir
do
	local olcek = Instance.new("UIScale")
	olcek.Parent = telefon
	local kamera = workspace.CurrentCamera
	local function ayarla()
		olcek.Scale = math.clamp(kamera.ViewportSize.Y / 440, 0.75, 1)
	end
	kamera:GetPropertyChangedSignal("ViewportSize"):Connect(ayarla)
	ayarla()
end
telefon:FindFirstChildOfClass("UICorner").CornerRadius = UDim.new(0, 28)
local cerceve = Instance.new("UIStroke")
cerceve.Color, cerceve.Thickness = Color3.fromRGB(80, 88, 104), 4
cerceve.Parent = telefon

local saat = Arayuz.yazi(telefon, UDim2.fromOffset(20, 10), UDim2.fromOffset(100, 20), 13, RENK.soluk, Enum.TextXAlignment.Left)
local baslik = Arayuz.yazi(telefon, UDim2.fromOffset(0, 36), UDim2.new(1, 0, 0, 30), 20)
local geri = Arayuz.dugme(telefon, UDim2.fromOffset(10, 25), UDim2.fromOffset(50, 50), RENK.kart, 22)
geri.Name, geri.Text = "Geri", "‹"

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
local yukseltme = sayfaYap("Upgrades", "Upgrades")
local hedefler = sayfaYap("Goals", "Goals")

local function sayfa(ad)
	for n, f in pairs(sayfalar) do f.Visible = n == ad end
	geri.Visible = ad ~= "Ana"
	baslik.Text = basliklar[ad]
end
geri.Activated:Connect(function() sayfa("Ana") end)

for k, u in ipairs({
	{ "Garage", "GARAGE", RENK.vurgu }, { "Races", "RACES", RENK.yesil },
	{ "Courier", "COURIER", Color3.fromRGB(190, 120, 20) }, { "Paint", "PAINT", Color3.fromRGB(110, 70, 180) },
	{ "Upgrades", "TUNE", Color3.fromRGB(30, 130, 150) }, { "Goals", "GOALS", Color3.fromRGB(160, 60, 110) },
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
	local s = Arayuz.panel(garaj, Vector2.zero, UDim2.fromOffset(12, (k - 1) * 114), UDim2.fromOffset(246, 108), 0)
	s.BackgroundColor3 = RENK.kart
	local renk = Arayuz.panel(s, Vector2.zero, UDim2.fromOffset(10, 12), UDim2.fromOffset(10, 34), 0)
	renk.BackgroundColor3 = Color3.fromRGB(a.renk[1], a.renk[2], a.renk[3])
	Arayuz.yazi(s, UDim2.fromOffset(28, 10), UDim2.fromOffset(150, 20), 17, RENK.yazi, Enum.TextXAlignment.Left).Text = a.ad
	Arayuz.yazi(s, UDim2.fromOffset(28, 30), UDim2.fromOffset(200, 18), 12, RENK.soluk, Enum.TextXAlignment.Left).Text =
		string.format("Cash multiplier x%.1f  ·  %d HP", a.carpan, math.floor(a.guc_kw * 1.36 + 0.5))
	local d = Arayuz.dugme(s, UDim2.fromOffset(10, 52), UDim2.fromOffset(226, 50), RENK.yesil, 15)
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
	local rekor = Arayuz.yazi(kart, UDim2.fromOffset(150, 7), UDim2.fromOffset(86, 20), 12, RENK.sari, Enum.TextXAlignment.Right)
	rotaKartlari[r.id] = { cerceve = c, oy = oy, rekor = rekor }
end
local katil = Arayuz.dugme(yarislar, UDim2.fromOffset(12, sira * 62 + 8), UDim2.fromOffset(246, 52), RENK.yesil, 18)
katil.Name = "Katil"
local yarisNot = Arayuz.yazi(yarislar, UDim2.fromOffset(12, sira * 62 + 66), UDim2.fromOffset(246, 40), 12, RENK.soluk)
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

---------------------------------------------------------------- Upgrades
local yukNot = Arayuz.yazi(yukseltme, UDim2.fromOffset(12, 0), UDim2.fromOffset(246, 20), 13, RENK.soluk)
local parcaSatirlari = {}
for k, p in ipairs(Ilerleme.PARCALAR) do
	local s = Arayuz.panel(yukseltme, Vector2.zero, UDim2.fromOffset(12, 22 + (k - 1) * 108), UDim2.fromOffset(246, 102), 0)
	s.BackgroundColor3 = RENK.kart
	local ad = Arayuz.yazi(s, UDim2.fromOffset(12, 6), UDim2.fromOffset(220, 20), 16, RENK.yazi, Enum.TextXAlignment.Left)
	Arayuz.yazi(s, UDim2.fromOffset(12, 26), UDim2.fromOffset(220, 16), 11, RENK.soluk, Enum.TextXAlignment.Left).Text = p.aciklama
	local d = Arayuz.dugme(s, UDim2.fromOffset(10, 46), UDim2.fromOffset(226, 50), RENK.yesil, 15)
	d.Name = p.id
	d.Activated:Connect(function() istek:FireServer("yukselt", p.id) end)
	parcaSatirlari[p.id] = { ad = ad, dugme = d, baslik = p.ad }
end

---------------------------------------------------------------- Goals
local seviyeBuyuk = Arayuz.yazi(hedefler, UDim2.fromOffset(12, 0), UDim2.fromOffset(246, 40), 13, RENK.sari)
seviyeBuyuk.TextWrapped = true
local gorevSatirlari = {}
for k = 1, Ilerleme.GOREV_SAYISI do
	local s = Arayuz.panel(hedefler, Vector2.zero, UDim2.fromOffset(12, 46 + (k - 1) * 82), UDim2.fromOffset(246, 74), 0)
	s.BackgroundColor3 = RENK.kart
	local ad = Arayuz.yazi(s, UDim2.fromOffset(10, 6), UDim2.fromOffset(226, 32), 13, RENK.yazi, Enum.TextXAlignment.Left)
	ad.TextWrapped = true
	local alt = Arayuz.yazi(s, UDim2.fromOffset(10, 40), UDim2.fromOffset(226, 16), 11, RENK.soluk, Enum.TextXAlignment.Left)
	local z = Arayuz.panel(s, Vector2.zero, UDim2.fromOffset(10, 60), UDim2.fromOffset(226, 6), 0)
	z.BackgroundColor3 = RENK.zemin
	local dolu = Arayuz.panel(z, Vector2.zero, UDim2.new(), UDim2.fromScale(0, 1), 0)
	dolu.BackgroundColor3 = RENK.yesil
	gorevSatirlari[k] = { kutu = s, ad = ad, alt = alt, dolu = dolu }
end

local function oku(ad)
	local metin = oyuncu:GetAttribute(ad)
	if not metin then return {} end
	return HttpService:JSONDecode(metin)
end

local function sureMetni(sn)
	return string.format("%d:%05.2f", sn // 60, sn % 60)
end

sayfa("Ana")
local function acKapa()
	telefon.Visible = not telefon.Visible
	if telefon.Visible then sayfa("Ana") end
end
ac.Activated:Connect(acKapa)
-- sohbet penceresi telefonun ustune biner (geri dugmesini kapatir): telefon acikken gizle
local StarterGui = game:GetService("StarterGui")
telefon:GetPropertyChangedSignal("Visible"):Connect(function()
	-- eski ve yeni sohbetin ikisi de bu ayara uyar
	pcall(StarterGui.SetCoreGuiEnabled, StarterGui, Enum.CoreGuiType.Chat, not telefon.Visible)
end)
UserInputService.InputBegan:Connect(function(girdi, islendi)
	if not islendi and girdi.KeyCode == Enum.KeyCode.T then acKapa() end
end)

RunService.RenderStepped:Connect(function()
	local para = oyuncu:GetAttribute("para") or 0
	paraYazi.Text = "$" .. bin(para)
	ac.Visible = not oyuncu:GetAttribute("yarista")
	local xp, sv = oyuncu:GetAttribute("xp") or 0, oyuncu:GetAttribute("seviye") or 1
	local alt, ust = Ilerleme.esik(sv), Ilerleme.esik(sv + 1)
	seviyeYazi.Text = "LV " .. sv
	xpDolu.Size = UDim2.fromScale(math.clamp((xp - alt) / (ust - alt), 0, 1), 1)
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

	for id, k in pairs(rotaKartlari) do
		local r = oyuncu:GetAttribute("rekor_" .. id)
		k.rekor.Text = r and ("PB " .. sureMetni(r)) or ""
	end

	if yukseltme.Visible then
		local id = oyuncu:GetAttribute("aktif")
		local var = arabamVar() and id ~= nil
		local y = var and oku("yukseltme")[id] or {}
		local adi = ""
		for _, a in ipairs(Arabalar.LISTE) do
			if a.id == id then adi = a.ad end
		end
		yukNot.Text = var and ("Tuning your " .. adi) or "Get a car from the Garage first"
		for parca, s in pairs(parcaSatirlari) do
			local kademe = y[parca] or 0
			local fiyat = Ilerleme.fiyat(parca, kademe)
			s.ad.Text = s.baslik .. "   " .. string.rep("●", kademe) .. string.rep("○", Ilerleme.EN_YUKSEK - kademe)
			s.dugme.Text = not fiyat and "MAXED" or ("UPGRADE  ·  $" .. bin(fiyat))
			s.dugme.BackgroundColor3 = var and fiyat and para >= fiyat and RENK.yesil or RENK.zemin
		end
	end

	if hedefler.Visible then
		seviyeBuyuk.Text = string.format("Level %d  ·  %s XP to next\nDaily streak: %d day(s)", sv, bin(ust - xp),
			oyuncu:GetAttribute("gunSeri") or 1)
		local gorevler = oku("gorevler")
		for k, s in ipairs(gorevSatirlari) do
			local g = gorevler[k]
			s.kutu.Visible = g ~= nil
			if g then
				s.ad.Text = Ilerleme.metin(g)
				s.alt.Text = string.format("%s / %s   ·   reward $%s", bin(math.min(g.ilerleme, g.hedef)), bin(g.hedef), bin(g.odul))
				s.dolu.Size = UDim2.fromScale(math.clamp(g.ilerleme / g.hedef, 0, 1), 1)
			end
		end
	end

	local aktif = oyuncu:GetAttribute("hedef") ~= nil
	local seri = oyuncu:GetAttribute("seri") or 0
	kuryeYazi.Text = aktif and "Delivery in progress.\n\nFollow the orange beacon. Arrive before the timer ends for full pay."
		or ("Deliver packages across the city.\n\nOn time builds a streak: +25% each, up to x2.\n\nExpress: less time, x1.8 pay.\nFragile: do not crash, x1.7 pay.\n\nCurrent streak: " .. seri)
	kuryeDugme.Text = aktif and "CANCEL" or "START DELIVERY"
	kuryeDugme.BackgroundColor3 = aktif and RENK.vurgu or RENK.yesil
end)
