-- Acik dunya sehrinin olculeri (saf hesap; kurulum SehirSunucu'da). Uzunluklar stud.
local Sehir = {}

local S = 3 -- stud / metre (Ayar.OLCEK ile ayni)
local ADA, YOL, ANA, ADET = 80 * S, 22 * S, 32 * S, 6 -- ada kenari, cadde, ana bulvar, ada sayisi

-- yol eksenleri: ortadaki (4.) yol ana bulvar
local yollar, x = {}, 0
for k = 1, ADET + 1 do
	local en = k == ADET // 2 + 1 and ANA or YOL
	yollar[k] = { orta = x + en / 2, en = en }
	x += en + ADA
end
local BOY = x - ADA
for _, y in ipairs(yollar) do y.orta -= BOY / 2 end

Sehir.S, Sehir.ADA, Sehir.ADET, Sehir.BOY, Sehir.YOLLAR = S, ADA, ADET, BOY, yollar
Sehir.PARK = { 3, 3 } -- ada (sutun, satir): merkez parki, oyuncu burada baslar

function Sehir.adaOrtasi(i, j)
	local function orta(k)
		return yollar[k].orta + yollar[k].en / 2 + ADA / 2
	end
	return orta(i), orta(j)
end

local function enYakinYol(v)
	local iyi, d = yollar[1], math.huge
	for _, y in ipairs(yollar) do
		if math.abs(v - y.orta) < d then iyi, d = y, math.abs(v - y.orta) end
	end
	return iyi, d
end

-- verilen noktaya en yakin caddede, sag serit uzerinde arac konumu
function Sehir.yolaOturt(konum)
	local dikey, dx = enYakinYol(konum.X)
	local yatay, dz = enYakinYol(konum.Z)
	local sinir = BOY / 2 - 30
	local yer, yon
	if dx <= dz then -- kuzeye (-Z) giden serit
		yer = Vector3.new(dikey.orta + dikey.en / 4, 1.2 * S, math.clamp(konum.Z, -sinir, sinir))
		yon = Vector3.new(0, 0, -1)
	else -- doguya (+X) giden serit
		yer = Vector3.new(math.clamp(konum.X, -sinir, sinir), 1.2 * S, yatay.orta + yatay.en / 4)
		yon = Vector3.new(1, 0, 0)
	end
	return CFrame.lookAt(yer, yer + yon)
end

function Sehir.bolge(konum)
	local u = math.max(math.abs(konum.X), math.abs(konum.Z))
	if u < BOY / 6 then return "Downtown" end
	local ns = konum.Z < 0 and "North" or "South"
	local ew = konum.X < 0 and "West" or "East"
	return ns .. " " .. ew .. " District"
end

-- yol numaralari (1..7, kesirli olabilir) -> dunya noktasi; y = 0
function Sehir.kavsak(i, j)
	local function eksen(k)
		local a = math.floor(k)
		local b = math.min(a + 1, #yollar)
		return yollar[a].orta + (yollar[b].orta - yollar[a].orta) * (k - a)
	end
	return Vector3.new(eksen(i), 0, eksen(j))
end

-- yaris hatti: rota.kavsaklar arasinda caddeleri izler, koseler yuvarlanir, 4 m'de bir nokta.
-- Geometri.oku ile ayni bicim: { p, k (1/stud, + sola), kar }
function Sehir.hat(rota)
	local kose = {}
	for _, k in ipairs(rota.kavsaklar) do table.insert(kose, Sehir.kavsak(k[1], k[2])) end
	local n, R = #kose, 14 * S
	local ham = {}
	for i = 1, n do
		local v = kose[i]
		local once = (i > 1 and kose[i - 1]) or (rota.kapali and kose[n])
		local sonra = (i < n and kose[i + 1]) or (rota.kapali and kose[1])
		if once and sonra and math.abs((v - once).Unit:Dot((sonra - v).Unit)) < 0.99 then
			local a, b = v + (once - v).Unit * R, v + (sonra - v).Unit * R
			for t = 0, 8 do
				local u = t / 8
				table.insert(ham, a * (1 - u) ^ 2 + v * (2 * u * (1 - u)) + b * u ^ 2)
			end
		else
			table.insert(ham, v)
		end
	end
	if rota.kapali then table.insert(ham, ham[1]) end
	local noktalar, ARALIK, artan = {}, 4 * S, 0
	for i = 1, #ham - 1 do
		local a, b = ham[i], ham[i + 1]
		local boy = (b - a).Magnitude
		while artan < boy do
			table.insert(noktalar, a:Lerp(b, artan / boy))
			artan += ARALIK
		end
		artan -= boy
	end
	local P, m = {}, #noktalar
	for i = 1, m do
		local d1 = noktalar[i] - noktalar[(i - 2) % m + 1]
		local d2 = noktalar[i % m + 1] - noktalar[i]
		local k = 0
		if (rota.kapali or (i > 1 and i < m)) and d1.Magnitude > 0.1 and d2.Magnitude > 0.1 then
			k = math.atan2(d1.Unit:Cross(d2.Unit).Y, d1.Unit:Dot(d2.Unit)) / ARALIK
		end
		P[i] = { p = noktalar[i], k = k, kar = 0 }
	end
	return P
end

return Sehir
