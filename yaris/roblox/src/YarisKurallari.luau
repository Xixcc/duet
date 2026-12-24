-- Yarisin saf mantigi: ilerleme, tur, bitis, siralama. Roblox ornegine dokunmaz.
local Kurallar = {}

local EN_HIZ = 150  -- m/s; bundan hizli ilerleme sayilmaz (isinlanma / kestirme)
local KOPMA = 25    -- m; cizgiden bu kadar uzaktayken ilerleme durur

local function dizin(n, i)
	return (i - 1) % n + 1
end

function Kurallar.parkur(rota, P)
	local n = #P
	local bas = dizin(n, math.floor(rota.baslangic * n) + 1)
	local toplam
	if rota.tip == "tur" then
		toplam = rota.tur * n
	else
		toplam = (math.floor(rota.bitis * n) + 1 - bas) % n
	end
	return { n = n, bas = bas, toplam = toplam, P = P, rota = rota }
end

-- izgarada k. sira (0'dan): nokta ve yan kayma (m)
function Kurallar.izgara(parkur, k)
	return dizin(parkur.n, parkur.bas - 2 - (k // 2) * 3 - k % 2), k % 2 == 0 and -2 or 2
end

function Kurallar.yarisci(parkur, k)
	local i = Kurallar.izgara(parkur, k)
	local geride = (parkur.bas - i) % parkur.n
	return { son = i, ilerleme = -geride, bitis = nil }
end

-- yer: stud; dt: son cagridan beri saniye; S: stud / metre
function Kurallar.adim(parkur, y, yer, dt, S)
	local P, n = parkur.P, parkur.n
	local en, d = y.son, math.huge
	for k = -10, 40 do
		local j = dizin(n, y.son + k)
		local q = (P[j].p - yer).Magnitude
		if q < d then en, d = j, q end
	end
	if d > KOPMA * S then return end
	local fark = (en - y.son + n // 2) % n - n // 2
	local metre = (P[en].p - P[y.son].p).Magnitude / S
	if fark > 0 and metre > EN_HIZ * dt + 8 then return end
	y.son = en
	y.ilerleme += fark
end

function Kurallar.bitti(parkur, y)
	return y.ilerleme >= parkur.toplam
end

function Kurallar.tur(parkur, y)
	return math.max(1, math.floor(y.ilerleme / parkur.n) + 1)
end

-- yariscilar: dizi; bitirenler sureye, digerleri ilerlemeye gore
function Kurallar.sirala(yariscilar)
	table.sort(yariscilar, function(a, b)
		if a.bitis and b.bitis then return a.bitis < b.bitis end
		if a.bitis or b.bitis then return a.bitis ~= nil end
		return a.ilerleme > b.ilerleme
	end)
	return yariscilar
end

return Kurallar
