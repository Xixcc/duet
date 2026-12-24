-- Istemci: lobi karti, durum seridi, sira / tur / sure, mini harita, geri sayim, uyarilar, sonuc.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
local Rotalar = require(Kok:WaitForChild("Rotalar"))
local Kurallar = require(Kok:WaitForChild("YarisKurallari"))
local Geometri = require(Kok:WaitForChild("Geometri"))
local Arayuz = require(Kok:WaitForChild("Arayuz"))
local Veri = require(Kok:WaitForChild("Pistler")).al(Ayar.PIST)
local durum = ReplicatedStorage:WaitForChild("YarisDurumu")
local istek = durum:WaitForChild("Istek")
local oyuncu = Players.LocalPlayer

-- sehirde lobi telefondadir, harita Dunya.client'tadir ve her rotanin kendi hatti vardir
local SEHIR = Veri.sehir and require(Kok:WaitForChild("Sehir"))
local S, RENK = Ayar.OLCEK, Arayuz.RENK
local P = not SEHIR and Geometri.oku(Veri.cizgi) or {}
local function hat(r)
	return SEHIR and SEHIR.hat(r) or P
end
local ekran = Arayuz.ekran(oyuncu, "YarisArayuz")
local UZUN = UDim2.new

local function sure(t)
	return string.format("%d:%04.1f", t // 60, t % 60)
end

---------------------------------------------------------------- durum seridi (ust orta)
local serit = Arayuz.panel(ekran, Vector2.new(0.5, 0), UZUN(0.5, 0, 0, SEHIR and 54 or 8), UDim2.fromOffset(260, 34))
Arayuz.olcekle(serit)
local seritYazi = Arayuz.yazi(serit, UZUN(0, 8, 0, 0), UZUN(1, -16, 1, 0), 16)

---------------------------------------------------------------- lobi karti (sol ust)
local rotalar = {}
for _, r in ipairs(Rotalar.LISTE) do
	if r.pist == Ayar.PIST then table.insert(rotalar, r) end
end

local lobi = Arayuz.panel(ekran, Vector2.new(0, 0), UDim2.fromOffset(12, 48),
	UDim2.fromOffset(250, 128 + #rotalar * 60))
Arayuz.olcekle(lobi)
Arayuz.yazi(lobi, UDim2.fromOffset(14, 10), UDim2.fromOffset(120, 24), 20, RENK.yazi, Enum.TextXAlignment.Left).Text = "RACE"
local hazir = Arayuz.yazi(lobi, UDim2.fromOffset(110, 10), UDim2.fromOffset(126, 24), 13, RENK.soluk, Enum.TextXAlignment.Right)

local kartlar, rotaAdi = {}, {}
for _, r in ipairs(Rotalar.LISTE) do rotaAdi[r.id] = r.ad end
for k, r in ipairs(rotalar) do
	local kart = Arayuz.dugme(lobi, UDim2.fromOffset(10, -16 + k * 60), UDim2.fromOffset(230, 52))
	local cerceve = Instance.new("UIStroke")
	cerceve.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	cerceve.Color, cerceve.Thickness = RENK.sari, 2
	cerceve.Parent = kart
	Arayuz.yazi(kart, UDim2.fromOffset(10, 6), UDim2.fromOffset(180, 20), 15, RENK.yazi, Enum.TextXAlignment.Left).Text = r.ad
	local parkur = Kurallar.parkur(r, hat(r))
	Arayuz.yazi(kart, UDim2.fromOffset(10, 28), UDim2.fromOffset(180, 18), 12, RENK.soluk, Enum.TextXAlignment.Left).Text =
		string.format("%s  ·  %.1f km", r.tip == "tur" and (r.tur .. " laps") or "Sprint", parkur.toplam * 4 / 1000)
	local oy = Arayuz.yazi(kart, UDim2.fromOffset(190, 0), UDim2.fromOffset(32, 52), 18, RENK.sari)
	kart.Activated:Connect(function() istek:FireServer("oy", r.id) end)
	kartlar[r.id] = { cerceve = cerceve, oy = oy }
end

local katil = Arayuz.dugme(lobi, UZUN(0, 10, 1, -58), UDim2.fromOffset(230, 48), RENK.yesil, 19)
katil.Activated:Connect(function()
	istek:FireServer("katil", not oyuncu:GetAttribute("katildi"))
end)

---------------------------------------------------------------- yaris bilgisi (sag ust)
local bilgi = Arayuz.panel(ekran, Vector2.new(1, 0), UZUN(1, -12, 0, 8), UDim2.fromOffset(170, 108))
Arayuz.olcekle(bilgi)
local sira = Arayuz.yazi(bilgi, UDim2.fromOffset(12, 6), UDim2.fromOffset(146, 46), 42, RENK.sari, Enum.TextXAlignment.Right)
local tur = Arayuz.yazi(bilgi, UDim2.fromOffset(12, 54), UDim2.fromOffset(146, 20), 16, RENK.soluk, Enum.TextXAlignment.Right)
local zaman = Arayuz.yazi(bilgi, UDim2.fromOffset(12, 76), UDim2.fromOffset(146, 26), 24, RENK.yazi, Enum.TextXAlignment.Right)

---------------------------------------------------------------- mini harita (sol ust)
local BOY = 150
local harita = Arayuz.panel(ekran, Vector2.new(0, 0), UDim2.fromOffset(12, 48), UDim2.fromOffset(BOY, BOY), 0.35)
Arayuz.olcekle(harita)
local enAz, enCok = Vector2.new(math.huge, math.huge), Vector2.new(-math.huge, -math.huge)
for _, q in ipairs(P) do
	local v = Vector2.new(q.p.X, q.p.Z)
	enAz, enCok = enAz:Min(v), enCok:Max(v)
end
if SEHIR then enAz, enCok = Vector2.zero, Vector2.one end
local orta, aralik = (enAz + enCok) / 2, math.max(enCok.X - enAz.X, enCok.Y - enAz.Y)
local function yer(konum)
	local v = (Vector2.new(konum.X, konum.Z) - orta) / aralik * (BOY - 20)
	return UDim2.fromOffset(BOY / 2 + v.X, BOY / 2 + v.Y)
end
local adim = math.max(1, #P // 90)
for i = 1, #P, adim do
	local a, b = yer(P[i].p), yer(P[(i + adim - 1) % #P + 1].p)
	local dx, dy = b.X.Offset - a.X.Offset, b.Y.Offset - a.Y.Offset
	local cizgi = Instance.new("Frame")
	cizgi.AnchorPoint = Vector2.new(0.5, 0.5)
	cizgi.Position = UDim2.fromOffset(a.X.Offset + dx / 2, a.Y.Offset + dy / 2)
	cizgi.Size = UDim2.fromOffset(math.sqrt(dx * dx + dy * dy) + 2, 3)
	cizgi.Rotation = math.deg(math.atan2(dy, dx))
	cizgi.BackgroundColor3 = RENK.soluk
	cizgi.BorderSizePixel = 0
	cizgi.Parent = harita
end
local noktalar = {}
local function nokta(o)
	if not noktalar[o] then
		local n = Arayuz.panel(harita, Vector2.new(0.5, 0.5), UDim2.new(), UDim2.fromOffset(9, 9), 0)
		n.ZIndex = o == oyuncu and 3 or 2
		n.BackgroundColor3 = o == oyuncu and RENK.sari or RENK.vurgu
		noktalar[o] = n
	end
	return noktalar[o]
end
Players.PlayerRemoving:Connect(function(o)
	if noktalar[o] then noktalar[o]:Destroy() noktalar[o] = nil end
end)

---------------------------------------------------------------- geri sayim ve uyarilar (orta)
local function ortaYazi(y, boy)
	local t = Arayuz.yazi(ekran, UZUN(0.5, 0, y, 0), UDim2.fromOffset(420, 120), boy)
	t.AnchorPoint = Vector2.new(0.5, 0.5)
	local c = Instance.new("UIStroke")
	c.Thickness = 3
	c.Parent = t
	local olcek = Instance.new("UIScale")
	olcek.Parent = t
	return t, olcek
end
local sayim, sayimOlcek = ortaYazi(0.3, 96)
local uyari = ortaYazi(0.2, 34)

local bip = Instance.new("Sound")
bip.SoundId = "rbxasset://sounds/electronicpingshort.wav" -- Roblox ile gelen ses
bip.Volume = 0.5
bip.Parent = SoundService
local sonSayim = ""
local function sayimGoster(metin, renk)
	sayim.Text, sayim.TextColor3 = metin, renk or RENK.yazi
	if metin == sonSayim then return end
	sonSayim = metin
	if metin == "" then return end
	bip.PlaybackSpeed = metin == "GO!" and 1.6 or 1
	bip:Play()
	sayimOlcek.Scale = 1.5
	TweenService:Create(sayimOlcek, TweenInfo.new(0.25, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
end

---------------------------------------------------------------- sonuc tablosu (orta)
local sonuc = Arayuz.panel(ekran, Vector2.new(0.5, 0.5), UZUN(0.5, 0, 0.45, 0), UDim2.fromOffset(360, 100), 0.08)
Arayuz.olcekle(sonuc)
Arayuz.yazi(sonuc, UDim2.fromOffset(0, 10), UZUN(1, 0, 0, 30), 24).Text = "RESULTS"
local satirlar = {}
local MADALYA = { RENK.sari, Color3.fromRGB(200, 205, 215), Color3.fromRGB(215, 140, 80) }
local function sonucDoldur(metin)
	for _, s in ipairs(satirlar) do s:Destroy() end
	satirlar = {}
	local liste = metin ~= "" and HttpService:JSONDecode(metin) or {}
	local gosterilen = math.min(#liste, 8)
	for k = 1, gosterilen do
		local y = liste[k]
		local benim = y.id == oyuncu.UserId
		local s = Arayuz.panel(sonuc, Vector2.new(0, 0), UDim2.fromOffset(10, 14 + k * 34), UDim2.fromOffset(340, 30), 0)
		s.BackgroundColor3 = benim and RENK.vurgu or RENK.kart
		Arayuz.yazi(s, UDim2.fromOffset(8, 0), UDim2.fromOffset(30, 30), 18, MADALYA[k]).Text = tostring(k)
		Arayuz.yazi(s, UDim2.fromOffset(46, 0), UDim2.fromOffset(130, 30), 15, RENK.yazi, Enum.TextXAlignment.Left).Text = y.ad
		Arayuz.yazi(s, UDim2.fromOffset(178, 0), UDim2.fromOffset(152, 30), 15, RENK.yazi, Enum.TextXAlignment.Right).Text =
			(y.sure and string.format("%d:%06.3f", y.sure // 60, y.sure % 60) or "DNF")
			.. ((y.odul or 0) > 0 and ("  $" .. y.odul) or "") .. (y.rekor and "  PB!" or "")
		table.insert(satirlar, s)
	end
	sonuc.Size = UDim2.fromOffset(360, 56 + gosterilen * 34)
end
durum:GetAttributeChangedSignal("sonuc"):Connect(function() sonucDoldur(durum:GetAttribute("sonuc")) end)
sonucDoldur(durum:GetAttribute("sonuc"))

---------------------------------------------------------------- bitis kapisi (yalnizca istemcide)
local kapi
local function kapiKur(rotaId)
	if kapi then kapi:Destroy() kapi = nil end
	local rota
	for _, r in ipairs(rotalar) do
		if r.id == rotaId then rota = r end
	end
	if SEHIR then -- uyarilar icin rota hatti; isaretleri Dunya.client cizer
		P = rota and SEHIR.hat(rota) or {}
		return
	end
	if not rota or rota.tip ~= "sprint" then return end
	local i = math.floor(rota.bitis * #P) + 1
	local ileri = (P[i % #P + 1].p - P[i].p) * Vector3.new(1, 0, 1)
	local taban = CFrame.lookAt(P[i].p, P[i].p + ileri.Unit)
	kapi = Instance.new("Folder")
	kapi.Name = "BitisKapisi"
	local function parca(boyut, cf, renk)
		local p = Instance.new("Part")
		p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch = true, false, false, false
		p.Size, p.CFrame, p.Color = boyut * S, cf, renk
		p.Material = Enum.Material.SmoothPlastic
		p.Parent = kapi
	end
	for _, x in ipairs({ -6, 6 }) do
		parca(Vector3.new(0.4, 6, 0.4), taban * CFrame.new(x * S, 3 * S, 0), RENK.yazi)
	end
	for k = 0, 23 do -- damali bayrak seridi
		parca(Vector3.new(0.5, 0.5, 0.3), taban * CFrame.new((-5.75 + (k % 12) * 1.045) * S, (5.5 + (k // 12) * 0.5) * S, 0),
			(k % 12 + k // 12) % 2 == 0 and Color3.new() or Color3.new(1, 1, 1))
	end
	kapi.Parent = workspace
end

local cik = Arayuz.dugme(ekran, UZUN(1, -92, 0, 124), UDim2.fromOffset(80, 44), RENK.vurgu, 14)
cik.Name, cik.Text = "Cik", "QUIT"
cik.Visible = false
cik.Activated:Connect(function() istek:FireServer("katil", false) end)

---------------------------------------------------------------- her kare
local sonRota, sonTurAni, yarisaGirdi
RunService.RenderStepped:Connect(function()
	local faz = durum:GetAttribute("faz")
	local kalan = durum:GetAttribute("an") - workspace:GetServerTimeNow()
	local rota = durum:GetAttribute("rota")
	local yarista = oyuncu:GetAttribute("yarista") == true
	local lobide = faz == "bekleme" or faz == "lobi"
	if yarista then yarisaGirdi = true elseif faz ~= "sonuc" then yarisaGirdi = false end
	local yarisiyor = yarista and (faz == "geri_sayim" or faz == "yaris")
	if rota ~= sonRota then sonRota = rota kapiKur(rota) end

	lobi.Visible = lobide and not SEHIR
	serit.Visible = not SEHIR or yarista or (oyuncu:GetAttribute("katildi") == true and faz == "lobi")
	sonuc.Visible = faz == "sonuc" and (not SEHIR or yarisaGirdi)
	bilgi.Visible = yarisiyor
	cik.Visible = SEHIR ~= nil and yarisiyor and oyuncu:GetAttribute("katildi") == true
	harita.Visible = not SEHIR and not lobide and faz ~= "sonuc"

	if lobide then
		local katilan, oylar = 0, {}
		for _, o in ipairs(Players:GetPlayers()) do
			if o:GetAttribute("katildi") then
				katilan += 1
				local oy = o:GetAttribute("oy")
				if oy then oylar[oy] = (oylar[oy] or 0) + 1 end
			end
		end
		hazir.Text = katilan .. " ready"
		local ben = oyuncu:GetAttribute("katildi")
		katil.Text = ben and "LEAVE" or "JOIN RACE"
		katil.BackgroundColor3 = ben and RENK.vurgu or RENK.yesil
		for id, k in pairs(kartlar) do
			k.cerceve.Enabled = id == rota
			k.oy.Text = oylar[id] and tostring(oylar[id]) or ""
		end
	end

	local ad = rotaAdi[rota] or ""
	if faz == "bekleme" then
		seritYazi.Text = "Waiting for players"
	elseif faz == "lobi" then
		seritYazi.Text = string.format("Race starts in %d s", math.max(0, math.ceil(kalan)))
	elseif faz == "sonuc" then
		seritYazi.Text = string.format("Next race in %d s", math.max(0, math.ceil(kalan)))
	elseif not yarista then
		seritYazi.Text = "Race in progress, free drive"
	else
		seritYazi.Text = ad
	end

	if yarisiyor then
		local bitti = oyuncu:GetAttribute("bitisSn")
		local toplam = oyuncu:GetAttribute("toplamTur") or 1
		sira.Text = "P" .. (oyuncu:GetAttribute("sira") or 1)
		tur.Text = toplam > 1 and string.format("LAP %d/%d", math.min(oyuncu:GetAttribute("tur") or 1, toplam), toplam) or "SPRINT"
		zaman.Text = sure(bitti or math.max(0, -kalan))
	end

	if faz == "geri_sayim" and yarista then
		sayimGoster(tostring(math.max(1, math.ceil(kalan))))
	elseif faz == "yaris" and yarista and -kalan < 1 then
		sayimGoster("GO!", Color3.fromRGB(80, 230, 130))
	else
		sayimGoster("")
	end

	for _, o in ipairs(Players:GetPlayers()) do
		local m = workspace:FindFirstChild("Araba_" .. o.UserId)
		local n = nokta(o)
		n.Visible = m ~= nil and m.PrimaryPart ~= nil and (o == oyuncu or o:GetAttribute("yarista") == true)
		if n.Visible then n.Position = yer(m.PrimaryPart.Position) end
	end

	uyari.Text = ""
	local m = workspace:FindFirstChild("Araba_" .. oyuncu.UserId)
	local govde = m and m.PrimaryPart
	if faz == "yaris" and yarista and govde and #P > 0 and not oyuncu:GetAttribute("bitisSn") then
		local i = oyuncu:GetAttribute("sonNokta") or 1
		local yon = (P[i % #P + 1].p - P[i].p).Unit
		local toplam = oyuncu:GetAttribute("toplamTur") or 1
		if govde.AssemblyLinearVelocity:Dot(yon) < -6 * S then
			uyari.Text, uyari.TextColor3 = "WRONG WAY!", RENK.sari
		elseif toplam > 1 and oyuncu:GetAttribute("tur") == toplam and -kalan > 3 then
			-- son tura girince 3 sn goster
			sonTurAni = sonTurAni or os.clock()
			if os.clock() - sonTurAni < 3 then uyari.Text, uyari.TextColor3 = "FINAL LAP", RENK.yazi end
		end
	else
		sonTurAni = nil
	end
end)
