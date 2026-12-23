-- Studio'da sinama surucusu. Oyun Play modundayken istemci (Client) komut satirinda calistirilir.
-- Arabayi oyunun kendi fizigiyle surer; yoldan cikarsa doner, takilirsa geri manevra yapar,
-- olmazsa piste doner. Durdurmak icin: workspace:SetAttribute("AP_dur", true)
-- Sonuc: workspace:GetAttribute("AP")
local TUR = 3       -- kac tur sonra frenleyip dursun
local CESARET = 1.0 -- viraj hizi: asfalt tutunmasinin kati

local Kok = game.ReplicatedStorage.Yaris
local Ayar, Geometri, Fizik = require(Kok.Ayar), require(Kok.Geometri), require(Kok.Fizik)
local Veri = require(Kok.Pistler).al(Ayar.PIST)
local P
if Veri.sehir then -- sehirde: o anki yaris rotasi
	local id = game.ReplicatedStorage.YarisDurumu:GetAttribute("rota")
	for _, r in ipairs(require(Kok.Rotalar).LISTE) do
		if r.id == id then P = require(Kok.Sehir).hat(r) end
	end
else
	P = Geometri.oku(Veri.cizgi)
end
local S, n = Ayar.OLCEK, #P
local oyuncu = game.Players.LocalPlayer
local araba = workspace["Araba_" .. oyuncu.UserId]
local govde, koltuk = araba.PrimaryPart, araba:FindFirstChildOfClass("VehicleSeat")

-- hedef hiz (m/s): viraj siniri, sonra geriye dogru fren payi
local mu = Ayar.SURTUNME.asfalt.kuru * CESARET
local H = {}
for i = 1, n do
	local k = 1e-6
	for j = -2, 3 do k = math.max(k, math.abs(P[(i + j - 1) % n + 1].k) * S) end
	H[i] = math.min(90, math.sqrt(mu * 9.81 / k))
end
for _ = 1, 2 do
	for i = n, 1, -1 do
		local j = i % n + 1
		local ds = (P[j].p - P[i].p).Magnitude / S
		H[i] = math.min(H[i], math.sqrt(H[j] ^ 2 + 2 * mu * 9.81 * 0.75 * ds))
	end
end

local function enYakin(yer, bas, adet)
	local en, d = bas, math.huge
	for k = 0, adet - 1 do
		local j = (bas + k - 1) % n + 1
		local q = (P[j].p - yer).Magnitude
		if q < d then en, d = j, q end
	end
	return en, d
end

local function pisteDon(i)
	local yer = P[i].p + Vector3.new(0, 1.5 * S, 0)
	local ileri = (P[i % n + 1].p - P[i].p) * Vector3.new(1, 0, 1)
	araba:PivotTo(CFrame.lookAt(yer, yer + ileri.Unit))
	govde.AssemblyLinearVelocity, govde.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
end

workspace:SetAttribute("AP_dur", false)
local i = enYakin(govde.Position, 1, n)
local ilerleme, t, enHiz, enUzak = 0, 0, 0, 0
local cikis, manevra, isinlanma = 0, 0, 0
local disarida, takili, geri, deneme, sonDeneme = false, 0, 0, 0, -100
local turBasi, turlar, olay = 0, {}, {}

local function yaz(bitti)
	workspace:SetAttribute("AP", string.format(
		"bitti=%s t=%.0f tur=%d [%s] enHiz=%.0f enUzak=%.1fm yoldanCikis=%d geriManevra=%d pisteIsinlanma=%d\n%s",
		tostring(bitti), t, #turlar, table.concat(turlar, ", "), enHiz, enUzak, cikis, manevra, isinlanma,
		table.concat(olay, "\n")))
end

local baglanti
baglanti = game:GetService("RunService").PreAnimation:Connect(function(dt)
	if not govde.Parent then baglanti:Disconnect() return end
	if govde.Anchored then return end -- geri sayim
	t += dt
	local cf = govde.CFrame
	local yeni, d = enYakin(cf.Position, (i - 6) % n + 1, 36)
	if d > 25 * S then yeni, d = enYakin(cf.Position, 1, n) end
	local adim = (yeni - i + n // 2) % n - n // 2
	ilerleme += adim
	i = yeni
	-- cizgiye dik uzaklik (m)
	local yon = ((P[i % n + 1].p - P[(i - 2) % n + 1].p) * Vector3.new(1, 0, 1)).Unit
	local fark = (cf.Position - P[i].p) * Vector3.new(1, 0, 1)
	local yanal = (fark - yon * fark:Dot(yon)).Magnitude / S
	enUzak = math.max(enUzak, yanal)
	local hiz = govde.AssemblyLinearVelocity:Dot(cf.LookVector) / S
	enHiz = math.max(enHiz, hiz * 3.6)

	local function not_(ad)
		if #olay < 20 then
			table.insert(olay, string.format("t=%.1f i=%d %s hiz=%.0f yanal=%.1f", t, i, ad, hiz * 3.6, yanal))
		end
	end
	local yolDisi = yanal > Ayar.YOL / 2 + Ayar.KERB
	if yolDisi and not disarida then cikis += 1 not_("yoldan cikti") end
	disarida = yolDisi

	if ilerleme - turBasi >= n then
		turBasi += n
		local onceki = 0
		for _, s in turlar do onceki += s end
		table.insert(turlar, math.floor((t - onceki) * 10) / 10)
	end
	local bitir = #turlar >= TUR or workspace:GetAttribute("AP_dur")

	-- ileri bakis noktasi; yol disindayken daha yakina bak (yola daha dik don)
	local bak = math.clamp(math.floor(math.abs(hiz) * 0.4 / 4), disarida and 2 or 3, 12)
	local y = cf:PointToObjectSpace(P[(i - 1 + bak) % n + 1].p)
	local direksiyon
	if y.Z > 0 then -- hedef arkada: sonuna kadar kir
		direksiyon = y.X >= 0 and 1 or -1
	else
		local alfa = math.atan2(y.X, -y.Z)
		local teker = math.atan(2 * Ayar.ARAC.dingil * S * math.sin(alfa) / math.sqrt(y.X ^ 2 + y.Z ^ 2))
		direksiyon = math.clamp(teker / Fizik.enAci(Ayar, math.abs(hiz)), -1, 1)
	end
	local hedef = H[(i + 1) % n + 1]
	if disarida then hedef = math.min(hedef, 14) end
	if bitir then hedef = 0 end
	local gaz = math.clamp((hedef - hiz) * 0.6, -1, 1)

	if bitir then
		if hiz < 0.5 then gaz = 0 end
		if math.abs(hiz) < 0.5 then
			baglanti:Disconnect()
			koltuk.ThrottleFloat, koltuk.SteerFloat = 0, 0
			yaz(true)
			return
		end
	elseif geri > 0 then -- geri manevra: ters direksiyonla geri cik
		geri -= dt
		gaz, direksiyon = -1, -direksiyon
	else
		takili = math.abs(hiz) < 1.5 and takili + dt or 0
		local devrik = cf.UpVector.Y < 0.3
		if devrik or d > 20 * S or (takili > 1.5 and deneme >= 2) then
			isinlanma += 1
			not_("piste isinlandi")
			pisteDon(i)
			takili, deneme = 0, 0
		elseif takili > 1.5 then
			manevra += 1
			deneme = t - sonDeneme < 10 and deneme + 1 or 1
			sonDeneme = t
			not_("geri manevra")
			geri, takili = 1.3, 0
		end
	end
	koltuk.SteerFloat, koltuk.ThrottleFloat = direksiyon, gaz
	if t % 1 < dt then yaz(false) end
end)
return "basladi i=" .. i
