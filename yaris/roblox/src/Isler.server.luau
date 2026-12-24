-- Acik dunya etkinlikleri: kurye isi, hiz radarlari, drift parasi, gece / gunduz.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")

local Kok = ReplicatedStorage:WaitForChild("Yaris")
local Ayar = require(Kok.Ayar)
if not require(Kok.Pistler).al(Ayar.PIST).sehir then return end

local Sehir = require(Kok.Sehir)
local Cuzdan = require(Kok.Cuzdan)
local S = Sehir.S
local durum = ReplicatedStorage:WaitForChild("SehirDurumu")
local istek = Instance.new("RemoteEvent")
istek.Name = "Is"
istek.Parent = durum
local bildirim = durum:WaitForChild("Bildirim")

local KURYE_METRE = 0.6   -- metre basina para (carpan 1)
local KURYE_HIZ = 14      -- m/s; bu ortalamayla varan "zamaninda" sayilir
local RADAR_SINIR = 100   -- km/s

local function araba(o) -- oyuncunun surdugu araba govdesi
	local m = workspace:FindFirstChild("Araba_" .. o.UserId)
	local k = m and m:FindFirstChildOfClass("VehicleSeat")
	if k and k.Occupant and k.Occupant.Parent == o.Character then return m.PrimaryPart end
	return nil
end

---------------------------------------------------------------- radarlar
-- yol numaralariyla: cadde ortalarinda, sag kaldirimda
local RADARLAR = { { 2.5, 4 }, { 5.5, 4 }, { 4, 2.5 }, { 4, 5.5 }, { 1.5, 1 }, { 6.5, 7 } }
local radarlar = {}
local radarKlasor = Instance.new("Folder")
radarKlasor.Name = "Radarlar"
for n, r in ipairs(RADARLAR) do
	local yer = Sehir.kavsak(r[1], r[2])
	local dikey = r[1] == math.floor(r[1])
	local yol = Sehir.YOLLAR[dikey and r[1] or r[2]]
	local kenar = dikey and Vector3.new(yol.en / 2 + 4, 0, 0) or Vector3.new(0, 0, yol.en / 2 + 4)
	local function parca(boyut, konum, renk, malzeme)
		local p = Instance.new("Part")
		p.Anchored, p.CanCollide, p.CanTouch = true, false, false
		p.Size, p.Position, p.Color = boyut, konum, renk
		p.Material = malzeme or Enum.Material.Metal
		p.Parent = radarKlasor
		return p
	end
	parca(Vector3.new(0.8, 14, 0.8), yer + kenar + Vector3.new(0, 7, 0), Color3.fromRGB(70, 74, 82))
	parca(Vector3.new(3, 2.4, 3), yer + kenar + Vector3.new(0, 15, 0), Color3.fromRGB(235, 185, 40))
	parca(Vector3.new(1.2, 1.2, 1.2), yer + kenar + Vector3.new(0, 16.6, 0), Color3.fromRGB(90, 200, 255), Enum.Material.Neon)
	radarlar[n] = { yer = yer, yari = yol.en / 2 }
end
radarKlasor.Parent = workspace

---------------------------------------------------------------- kurye
local rast = Random.new()
local isler = {} -- oyuncu -> { hedef, metre, basla, sure }

local function hedefSec(uzaktan)
	for _ = 1, 50 do
		local i, j = rast:NextInteger(1, 7), rast:NextInteger(1, 6) + 0.5
		local yer = Sehir.kavsak(i, j) + Vector3.new(Sehir.YOLLAR[i].en / 4, 0, 0)
		if (yer - uzaktan).Magnitude > 250 * S then return yer end
	end
	return Sehir.kavsak(1, 1.5)
end

local function isBitir(o)
	isler[o] = nil
	o:SetAttribute("hedef", nil)
	o:SetAttribute("isSonu", nil)
end

local function isBaslat(o)
	local govde = araba(o)
	if not govde then
		bildirim:FireClient(o, "Get in your car to take a delivery")
		return
	end
	local yer = govde.Position * Vector3.new(1, 0, 1)
	local hedef = hedefSec(yer)
	-- cadde izgarasinda yol: dik kenarlarin toplami
	local metre = (math.abs(hedef.X - yer.X) + math.abs(hedef.Z - yer.Z)) / S
	local sure = metre / KURYE_HIZ + 8
	local simdi = workspace:GetServerTimeNow()
	isler[o] = { hedef = hedef, metre = metre, basla = simdi, son = simdi + sure }
	o:SetAttribute("hedef", hedef)
	o:SetAttribute("isSonu", isler[o].son)
end

istek.OnServerEvent:Connect(function(o, tur)
	if o:GetAttribute("yarista") then return end
	if tur == "basla" and not isler[o] then
		isBaslat(o)
	elseif tur == "iptal" and isler[o] then
		isBitir(o)
		o:SetAttribute("seri", 0)
	end
end)

local function teslim(o, is)
	-- arac fizigi istemcide: 110 m/s'den hizli varis isinlanmadir, odeme yok
	if workspace:GetServerTimeNow() - is.basla < is.metre / 110 then
		isBitir(o)
		return
	end
	local zamaninda = workspace:GetServerTimeNow() <= is.son
	local seri = zamaninda and math.min((o:GetAttribute("seri") or 0) + 1, 5) or 0
	o:SetAttribute("seri", seri)
	local odul = is.metre * KURYE_METRE * Cuzdan.carpanAl(o) * (1 + math.max(seri - 1, 0) * 0.25)
	if not zamaninda then odul *= 0.5 end
	isBitir(o)
	Cuzdan.olay(o, "kurye", 1)
	if zamaninda then Cuzdan.olay(o, "zamaninda", 1) end
	Cuzdan.ekle(o, odul, not zamaninda and "Late delivery" or (seri > 1 and "On time, streak x" .. seri or "Delivered on time"))
end

---------------------------------------------------------------- her adim: radar, drift, teslim
local oyuncular = {} -- oyuncu -> { drift, bitis, radar = {n = zaman} }
Players.PlayerRemoving:Connect(function(o)
	isler[o], oyuncular[o] = nil, nil
end)

task.spawn(function()
	while true do
		local dt = task.wait(0.1)
		for _, o in ipairs(Players:GetPlayers()) do
			local d = oyuncular[o]
			if not d then
				d = { drift = 0, bitis = 0, radar = {} }
				oyuncular[o] = d
			end
			local govde = araba(o)
			if not govde then
				d.drift = 0
				o:SetAttribute("drift", 0)
				continue
			end
			local v = govde.AssemblyLinearVelocity * Vector3.new(1, 0, 1)
			local hiz = v.Magnitude / S -- m/s
			local yarista = o:GetAttribute("yarista") == true

			local is = isler[o]
			if yarista and is then isBitir(o) end
			if is and ((govde.Position - is.hedef) * Vector3.new(1, 0, 1)).Magnitude < 36 then teslim(o, is) end

			for n, r in ipairs(radarlar) do
				local f = (govde.Position - r.yer) * Vector3.new(1, 0, 1)
				local kmh = hiz * 3.6
				-- 400 km/s ustu isinlanma; yarista radar calismaz
				if not yarista and f.Magnitude < r.yari and kmh > RADAR_SINIR and kmh < 400
					and os.clock() - (d.radar[n] or 0) > 20 then
					d.radar[n] = os.clock()
					Cuzdan.olay(o, "radar", 1)
					Cuzdan.ekle(o, (kmh - RADAR_SINIR) * 2 * Cuzdan.carpanAl(o), string.format("Speed trap %d km/h", kmh))
				end
			end

			-- drift: burnun baktigi yon ile gidis yonu arasindaki aci
			local ileri = govde.CFrame.LookVector * Vector3.new(1, 0, 1)
			local aci = 0
			if hiz > 10 and hiz < 110 and ileri.Magnitude > 0.1 then
				aci = math.deg(math.acos(math.clamp(ileri.Unit:Dot(v.Unit), -1, 1)))
			end
			if not yarista and aci > 15 and aci < 100 then
				d.drift += hiz * dt * (aci / 30) * 0.6
				d.bitis = os.clock() + 0.8
			elseif d.drift > 0 and os.clock() > d.bitis then
				if d.drift >= 10 then
					Cuzdan.olay(o, "drift", math.floor(d.drift))
					Cuzdan.ekle(o, d.drift * Cuzdan.carpanAl(o), "Drift")
				end
				d.drift = 0
			end
			o:SetAttribute("drift", math.floor(d.drift))
		end
	end
end)

---------------------------------------------------------------- altin jetonlar: sehre dagilmis, alinan 4 dk sonra geri gelir
local jetonKlasor = Instance.new("Folder")
jetonKlasor.Name = "Jetonlar"
jetonKlasor.Parent = workspace
local rastJeton = Random.new(21)
local jetonlar = {}
for n = 1, 24 do
	local i, j = rastJeton:NextInteger(1, 7), rastJeton:NextInteger(1, 6) + rastJeton:NextNumber(0.3, 0.7)
	local yer = Sehir.kavsak(i, j) - Vector3.new(Sehir.YOLLAR[i].en / 4, 0, 0)
	if n % 2 == 0 then -- yarisi dogu-bati caddelerinde
		yer = Sehir.kavsak(j, i) - Vector3.new(0, 0, Sehir.YOLLAR[i].en / 4)
	end
	local p = Instance.new("Part")
	p.Name, p.Shape = "Jeton", Enum.PartType.Cylinder
	p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch = true, false, false, false
	p.Size = Vector3.new(0.6, 5, 5)
	p.Material, p.Color = Enum.Material.Neon, Color3.fromRGB(215, 165, 30)
	p.Position = yer + Vector3.new(0, 3.5, 0)
	p.Parent = jetonKlasor
	jetonlar[n] = { p = p, bos = 0 }
end
task.spawn(function()
	while true do
		task.wait(0.1)
		for _, o in ipairs(Players:GetPlayers()) do
			local govde = araba(o)
			if not govde or o:GetAttribute("yarista") then continue end
			for _, j in ipairs(jetonlar) do
				-- hizli arac bir adimda 10 studdan fazla gider
				local erim = 8 + govde.AssemblyLinearVelocity.Magnitude * 0.06
				if os.clock() >= j.bos and ((govde.Position - j.p.Position) * Vector3.new(1, 0, 1)).Magnitude < erim then
					j.bos = os.clock() + 240
					j.p.Transparency = 1
					task.delay(240, function() j.p.Transparency = 0 end)
					Cuzdan.olay(o, "jeton", 1)
					Cuzdan.ekle(o, 75 * Cuzdan.carpanAl(o), "Gold token")
				end
			end
		end
	end
end)

---------------------------------------------------------------- gece / gunduz: bir gun 12 dakika
local sehir = workspace:WaitForChild("Sehir")
local lambalar, pencereler, gece = {}, {}, nil
local rastPencere = Random.new(7)

local function topla()
	for _, p in ipairs(sehir:GetDescendants()) do
		if not p:IsA("BasePart") then continue end
		if p:GetAttribute("lamba") then
			local isik = Instance.new("PointLight")
			isik.Range, isik.Brightness, isik.Color = 44, 1.4, Color3.fromRGB(255, 220, 160)
			isik.Enabled = false
			isik.Parent = p
			table.insert(lambalar, isik)
		elseif p:GetAttribute("pencere") and rastPencere:NextNumber() < 0.14 then
			table.insert(pencereler, p)
		end
	end
end

local function geceAyarla(yeni)
	gece = yeni
	for _, isik in ipairs(lambalar) do isik.Enabled = yeni end
	for _, p in ipairs(pencereler) do
		p.Material = yeni and Enum.Material.Neon or Enum.Material.SmoothPlastic
		p.Color = yeni and Color3.fromRGB(105, 88, 55) or Color3.fromRGB(55, 82, 108)
	end
	for _, o in ipairs(Players:GetPlayers()) do
		local m = workspace:FindFirstChild("Araba_" .. o.UserId)
		if m then
			for _, p in ipairs(m:GetChildren()) do
				local isik = p:FindFirstChildOfClass("SpotLight")
				if isik then isik.Enabled = yeni end
			end
		end
	end
end

topla()
Lighting.ClockTime = 14
while true do
	local dt = task.wait(1)
	Lighting.ClockTime = (Lighting.ClockTime + dt * 24 / 720) % 24
	local yeni = Lighting.ClockTime >= 18.2 or Lighting.ClockTime < 6
	if yeni ~= gece then geceAyarla(yeni) end
	durum:SetAttribute("gece", gece)
end
