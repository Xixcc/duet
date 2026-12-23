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

return Sehir
