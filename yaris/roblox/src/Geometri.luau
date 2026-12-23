-- Merkez cizgiden yol ucgenleri ve bariyer kutulari uretir. Roblox ornegi yaratmaz.
local Geometri = {}

function Geometri.oku(metin)
	local P = {}
	for x, y, z, k, kar in string.gmatch(metin, "([^,;]+),([^,;]+),([^,;]+),([^,;]+),([^,;]+);") do
		table.insert(P, { p = Vector3.new(tonumber(x), tonumber(y), tonumber(z)), k = tonumber(k), kar = tonumber(kar) })
	end
	return P
end

local function sol(P, i) -- surus yonune gore sol (yatay)
	local n = #P
	local d = P[i % n + 1].p - P[(i - 2) % n + 1].p
	return Vector3.new(d.Z, 0, -d.X).Unit
end

-- kesit noktasi: yana (+sol) ve yukari, metre
local function kesit(Ayar, P, i)
	local S, yari = Ayar.OLCEK, Ayar.YOL / 2
	local nokta = P[i]
	local s = sol(P, i)
	local hSol, hSag = 0, 0
	if nokta.kar > 0 then
		local d = yari * math.tan(math.rad(Ayar.KARUSEL_ACI)) * nokta.kar
		if nokta.k > 0 then hSol = -d else hSag = -d end
	end
	return function(yana, yukari)
		return nokta.p + s * (yana * S) + Vector3.new(0, yukari * S, 0)
	end, hSol, hSag
end

function Geometri.adimlar(Ayar, P)
	local liste, i, n = {}, 1, #P
	while i <= n do
		table.insert(liste, i)
		local adim = 3
		for j = i, math.min(n, i + 3) do
			if math.abs(P[j].k) * Ayar.OLCEK > 1 / 200 or P[j].kar > 0 then adim = 1 end
		end
		i += adim
	end
	return liste
end

-- ucgen(a, b, c, yuzey, renk) ve kutu(a, b, yukseklik) geri cagrilir
function Geometri.yol(Ayar, P, ucgen, kutu)
	local liste = Geometri.adimlar(Ayar, P)
	local yari, KERB, CIM = Ayar.YOL / 2, Ayar.KERB, Ayar.CIM
	for n, i in ipairs(liste) do
		local j = liste[n % #liste + 1]
		local A, aSol, aSag = kesit(Ayar, P, i)
		local B, bSol, bSag = kesit(Ayar, P, j)
		local function dortgen(y0, h0, y1, h1, g0, g1, yuzey, renk)
			local a, b = A(y0, h0), A(y1, h1)
			local c, d = B(y0, g0), B(y1, g1)
			ucgen(a, b, d, yuzey, renk)
			ucgen(a, d, c, yuzey, renk)
		end
		local k = P[i].k
		if P[i].kar > 0 or P[j].kar > 0 then
			dortgen(yari, aSol, 0, 0, bSol, 0, k > 0 and "beton" or "asfalt")
			dortgen(0, 0, -yari, aSag, 0, bSag, k > 0 and "asfalt" or "beton")
		else
			dortgen(yari, 0, -yari, 0, 0, 0, "asfalt")
		end
		local kerbli = math.abs(k) * Ayar.OLCEK > 1 / Ayar.KERB_YARICAP
		for _, t in ipairs({ { 1, aSol, bSol }, { -1, aSag, bSag } }) do
			local yon, h, g = t[1], t[2], t[3]
			local ic, dis = yon * yari, yon * (yari + KERB)
			local uc = yon * (yari + KERB + CIM)
			if kerbli then
				dortgen(ic, h, dis, h, g, g, "kerb", n % 2 == 0 and "kirmizi" or "beyaz")
			else
				dortgen(ic, h, dis, h, g, g, "cim")
			end
			dortgen(dis, h, uc, h, g, g, "cim")
			kutu(A(uc, h), B(uc, g), Ayar.BARIYER * Ayar.OLCEK)
		end
	end
	return #liste
end

-- ucgeni iki takozla doldurmak icin (boyut, CFrame) cifti; ust yuzey ucgen duzleminde kalir
function Geometri.takozlar(a, b, c, kalinlik)
	local normal = (b - a):Cross(c - a)
	if normal.Magnitude < 1e-6 then return nil end
	normal = normal.Unit
	if normal.Y < 0 then normal = -normal end
	local asagi = normal * (kalinlik / 2)
	a, b, c = a - asagi, b - asagi, c - asagi
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local sag = ac:Cross(ab).Unit
	local ust = bc:Cross(sag).Unit
	local geri = bc.Unit
	local boy = math.abs(ab:Dot(ust))
	return Vector3.new(kalinlik, boy, math.abs(ab:Dot(geri))), CFrame.fromMatrix((a + b) / 2, sag, ust, geri),
		Vector3.new(kalinlik, boy, math.abs(ac:Dot(geri))), CFrame.fromMatrix((a + c) / 2, -sag, ust, -geri)
end

return Geometri
