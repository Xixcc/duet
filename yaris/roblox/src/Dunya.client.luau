-- Istemci (acik dunya): harita, teslimat isareti, yaris yolu isaretleri, bildirimler, drift sayaci.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok:WaitForChild("Ayar"))
if not require(Kok:WaitForChild("Pistler")).al(Ayar.PIST).sehir then return end

local Arayuz = require(Kok:WaitForChild("Arayuz"))
local Sehir = require(Kok:WaitForChild("Sehir"))
local Rotalar = require(Kok:WaitForChild("Rotalar"))
local sehirDurum = ReplicatedStorage:WaitForChild("SehirDurumu")
local bildirim = sehirDurum:WaitForChild("Bildirim")
local yarisDurum = ReplicatedStorage:WaitForChild("YarisDurumu")
local oyuncu = Players.LocalPlayer
local RENK, S = Arayuz.RENK, Sehir.S
local ekran = Arayuz.ekran(oyuncu, "DunyaArayuz")

---------------------------------------------------------------- harita (sol ust)
local BOY = 160
local harita = Arayuz.panel(ekran, Vector2.zero, UDim2.fromOffset(12, 48), UDim2.fromOffset(BOY, BOY), 0.3)
Arayuz.olcekle(harita)
harita.ClipsDescendants = true
local oran = (BOY - 12) / Sehir.BOY
local function yer(p)
	return Vector2.new(BOY / 2 + p.X * oran, BOY / 2 + p.Z * oran)
end
local function cizgi(a, b, en, renk, kat)
	local f = Instance.new("Frame")
	local d = b - a
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromOffset(a.X + d.X / 2, a.Y + d.Y / 2)
	f.Size = UDim2.fromOffset(d.Magnitude + 1, en)
	f.Rotation = math.deg(math.atan2(d.Y, d.X))
	f.BackgroundColor3, f.BorderSizePixel, f.ZIndex = renk, 0, kat or 1
	f.Parent = harita
	return f
end
local uc = Sehir.BOY / 2
for _, y in ipairs(Sehir.YOLLAR) do
	local en = math.max(2, y.en * oran)
	cizgi(yer(Vector3.new(y.orta, 0, -uc)), yer(Vector3.new(y.orta, 0, uc)), en, Color3.fromRGB(80, 86, 100))
	cizgi(yer(Vector3.new(-uc, 0, y.orta)), yer(Vector3.new(uc, 0, y.orta)), en, Color3.fromRGB(80, 86, 100))
end
local function nokta(boyut, renk, kat)
	local n = Arayuz.panel(harita, Vector2.new(0.5, 0.5), UDim2.new(), UDim2.fromOffset(boyut, boyut), 0)
	n.BackgroundColor3, n.ZIndex = renk, kat
	return n
end
local oyuncuNoktalari = {}
Players.PlayerRemoving:Connect(function(o)
	if oyuncuNoktalari[o] then oyuncuNoktalari[o]:Destroy() oyuncuNoktalari[o] = nil end
end)
local hedefNokta = nokta(12, Color3.fromRGB(255, 140, 30), 4)

---------------------------------------------------------------- teslimat isareti
local isaret = Instance.new("Part")
isaret.Name = "TeslimatIsareti"
isaret.Anchored, isaret.CanCollide, isaret.CanQuery, isaret.CanTouch = true, false, false, false
isaret.Size = Vector3.new(300, 24, 24)
isaret.Shape = Enum.PartType.Cylinder
isaret.Material = Enum.Material.Neon
isaret.Color = Color3.fromRGB(255, 140, 30)
isaret.Transparency = 0.6

local gorev = Arayuz.yazi(ekran, UDim2.new(0.5, -220, 0, 54), UDim2.fromOffset(440, 26), 17, RENK.yazi)
gorev.TextStrokeTransparency = 0.2

---------------------------------------------------------------- bildirimler ve drift
local yigin = Instance.new("Frame")
yigin.BackgroundTransparency = 1
yigin.AnchorPoint = Vector2.new(0.5, 0)
yigin.Position, yigin.Size = UDim2.new(0.5, 0, 0, 90), UDim2.fromOffset(320, 160)
yigin.Parent = ekran
local duzen = Instance.new("UIListLayout")
duzen.Padding = UDim.new(0, 6)
duzen.HorizontalAlignment = Enum.HorizontalAlignment.Center
duzen.Parent = yigin
bildirim.OnClientEvent:Connect(function(metin)
	local k = Arayuz.panel(yigin, Vector2.zero, UDim2.new(), UDim2.fromOffset(300, 34), 0.1)
	local y = Arayuz.yazi(k, UDim2.fromOffset(8, 0), UDim2.new(1, -16, 1, 0), 16, RENK.sari)
	y.Text = metin
	local o = Instance.new("UIScale")
	o.Scale = 0.6
	o.Parent = k
	TweenService:Create(o, TweenInfo.new(0.2, Enum.EasingStyle.Back), { Scale = 1 }):Play()
	task.delay(3, function() k:Destroy() end)
end)

local drift = Arayuz.yazi(ekran, UDim2.new(0.5, -150, 1, -150), UDim2.fromOffset(300, 34), 28, RENK.sari)
drift.TextStrokeTransparency = 0.2

---------------------------------------------------------------- yaris yolu
local yarisKlasor, haritaYolu, cizilen = nil, {}, nil
local function yarisTemizle()
	if yarisKlasor then yarisKlasor:Destroy() yarisKlasor = nil end
	for _, f in ipairs(haritaYolu) do f:Destroy() end
	haritaYolu, cizilen = {}, nil
end
local function yarisCiz(id)
	yarisTemizle()
	cizilen = id
	local rota
	for _, r in ipairs(Rotalar.LISTE) do
		if r.id == id then rota = r end
	end
	if not rota then return end
	local P = Sehir.hat(rota)
	local n = #P
	yarisKlasor = Instance.new("Folder")
	yarisKlasor.Name = "YarisYolu"
	local function parca(boyut, cf, renk, saydam)
		local p = Instance.new("Part")
		p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.CastShadow = true, false, false, false, false
		p.Size, p.CFrame, p.Color, p.Material, p.Transparency = boyut, cf, renk, Enum.Material.Neon, saydam or 0
		p.Parent = yarisKlasor
		return p
	end
	local function yon(i)
		local d = P[i % n + 1].p - P[i].p
		return d.Magnitude > 0.1 and d.Unit or Vector3.zAxis
	end
	local son = rota.tip == "sprint" and math.floor(rota.bitis * n) + 1 or n
	for i = 1, son, 3 do -- yolda yol gosteren serit
		local p = P[i].p + Vector3.new(0, 0.12, 0)
		parca(Vector3.new(2.4, 0.1, 7), CFrame.lookAt(p, p + yon(i)), Color3.fromRGB(60, 220, 255), 0.35)
	end
	-- bitis / tur cizgisi: damali kapi
	local i = rota.tip == "sprint" and son or math.floor(rota.baslangic * n) + 1
	local taban = CFrame.lookAt(P[i].p, P[i].p + yon(i))
	for _, x in ipairs({ -12, 12 }) do
		parca(Vector3.new(0.5, 7, 0.5) * S, taban * CFrame.new(x * S, 3.5 * S, 0), RENK.yazi)
	end
	for k = 0, 47 do
		parca(Vector3.new(1, 0.7, 0.3) * S, taban * CFrame.new((-11.5 + (k % 24)) * S, (6.6 + (k // 24) * 0.7) * S, 0),
			(k % 24 + k // 24) % 2 == 0 and Color3.new() or Color3.new(1, 1, 1))
	end
	yarisKlasor.Parent = workspace
	for j = 1, son - 1, 3 do
		table.insert(haritaYolu, cizgi(yer(P[j].p), yer(P[math.min(j + 3, son)].p), 3, Color3.fromRGB(60, 220, 255), 2))
	end
end

-- jetonlar: istemcide doner, haritada sari nokta
local jetonlar = {}
task.spawn(function()
	for _, p in ipairs(workspace:WaitForChild("Jetonlar"):GetChildren()) do
		local n = nokta(4, Color3.fromRGB(215, 165, 30), 2)
		local v = yer(p.Position)
		n.Position = UDim2.fromOffset(v.X, v.Y)
		table.insert(jetonlar, { p = p, n = n })
	end
end)

---------------------------------------------------------------- her kare
RunService.RenderStepped:Connect(function()
	local yarista = oyuncu:GetAttribute("yarista") == true
	local rota = yarisDurum:GetAttribute("rota")
	local faz = yarisDurum:GetAttribute("faz")
	if yarista and faz ~= "sonuc" then
		if cizilen ~= rota then yarisCiz(rota) end
	elseif cizilen then
		yarisTemizle()
	end

	for _, o in ipairs(Players:GetPlayers()) do
		local n = oyuncuNoktalari[o]
		if not n then
			n = nokta(o == oyuncu and 10 or 8, o == oyuncu and RENK.sari or RENK.vurgu, o == oyuncu and 5 or 3)
			oyuncuNoktalari[o] = n
		end
		local m = workspace:FindFirstChild("Araba_" .. o.UserId)
		local govde = o == oyuncu and o.Character and o.Character.PrimaryPart or (m and m.PrimaryPart)
		n.Visible = govde ~= nil
		if govde then
			local v = yer(govde.Position)
			n.Position = UDim2.fromOffset(v.X, v.Y)
		end
	end

	local hedef = oyuncu:GetAttribute("hedef")
	hedefNokta.Visible = hedef ~= nil
	local ben = oyuncu.Character and oyuncu.Character.PrimaryPart
	if hedef and ben then
		local v = yer(hedef)
		hedefNokta.Position = UDim2.fromOffset(v.X, v.Y)
		isaret.CFrame = CFrame.new(hedef + Vector3.new(0, 150, 0)) * CFrame.Angles(0, 0, math.rad(90))
		isaret.Parent = workspace
		local metre = ((ben.Position - hedef) * Vector3.new(1, 0, 1)).Magnitude / S
		local kalan = (oyuncu:GetAttribute("isSonu") or 0) - workspace:GetServerTimeNow()
		local ad = string.upper(oyuncu:GetAttribute("paket") or "Delivery")
		local saglam = oyuncu:GetAttribute("saglam")
		if saglam then ad = ad .. " " .. saglam .. "%" end
		gorev.Text = kalan > 0 and string.format("%s  ·  %d m  ·  %d s", ad, metre, math.ceil(kalan))
			or string.format("%s  ·  %d m  ·  LATE (half pay)", ad, metre)
		gorev.TextColor3 = kalan > 0 and RENK.yazi or RENK.vurgu
	else
		isaret.Parent = nil
		if not workspace:FindFirstChild("Araba_" .. oyuncu.UserId) then
			gorev.Text, gorev.TextColor3 = "Open your phone (T) and get your car from the Garage", RENK.yazi
		else
			-- yeni oyuncuya siradaki adim: ilk birkac seviye boyunca, sirayla
			local ipucu = ""
			if (oyuncu:GetAttribute("seviye") or 1) < 4 then
				local IPUCLARI = {
					"Phone > COURIER: deliver packages for quick cash",
					"Phone > RACES: join a race, beat your best time",
					"Pass close to traffic at speed for near miss cash",
					"Phone > TUNE: upgrade engine, tyres and brakes",
					"Gold dots on the map are tokens",
				}
				ipucu = IPUCLARI[os.clock() // 20 % #IPUCLARI + 1]
			end
			gorev.Text, gorev.TextColor3 = ipucu, RENK.soluk
		end
	end
	gorev.Visible = not yarista
	for _, j in ipairs(jetonlar) do
		j.n.Visible = j.p.Transparency < 1
		j.p.CFrame = CFrame.new(j.p.Position) * CFrame.Angles(0, os.clock() * 2, 0)
	end

	local puan = oyuncu:GetAttribute("drift") or 0
	drift.Text = puan > 0 and ("DRIFT  " .. puan) or ""
end)
