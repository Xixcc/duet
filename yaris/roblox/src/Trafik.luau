-- Sehir trafigi: konumlar yalnizca sunucu saatinden hesaplanir. Sunucu ve her istemci ayni
-- arabayi ayni yerde bulur; aga hicbir sey gonderilmez.
local Sehir = require(script.Parent.Sehir)

local Trafik = {}
Trafik.HIZ = 12        -- m/s
Trafik.SERIT = 5.5     -- yol ekseninden saga, m
Trafik.ARAC_SAYISI = 3 -- her halkada

local S = Sehir.S
local hatlar

-- birbirine yol vermeyen 9 halka: birer atlayarak bloklarin cevresi, sag seritten
function Trafik.hatlar()
	if hatlar then return hatlar end
	hatlar = {}
	for _, i in ipairs({ 1, 3, 5 }) do
		for _, j in ipairs({ 1, 3, 5 }) do
			local P = Sehir.hat({ kapali = true, kavsaklar = { { i, j }, { i + 1, j }, { i + 1, j + 1 }, { i, j + 1 } } })
			local n, noktalar = #P, {}
			for k = 1, n do
				local ileri = P[k % n + 1].p - P[(k - 2) % n + 1].p
				noktalar[k] = P[k].p + ileri.Unit:Cross(Vector3.yAxis) * (Trafik.SERIT * S)
			end
			local boy, toplam = {}, 0
			for k = 1, n do
				boy[k] = toplam
				toplam += (noktalar[k % n + 1] - noktalar[k]).Magnitude
			end
			table.insert(hatlar, { noktalar = noktalar, boy = boy, toplam = toplam })
		end
	end
	return hatlar
end

-- halkadaki k. arabanin t anindaki konumu ve yonu (yatay; y = 0)
function Trafik.konum(hat, k, t)
	local yol = (t * Trafik.HIZ * S + (k - 1) * hat.toplam / Trafik.ARAC_SAYISI) % hat.toplam
	local alt, ust = 1, #hat.boy
	while alt < ust do
		local orta = (alt + ust + 1) // 2
		if hat.boy[orta] <= yol then alt = orta else ust = orta - 1 end
	end
	local a, b = hat.noktalar[alt], hat.noktalar[alt % #hat.noktalar + 1]
	local d = b - a
	return a + d * math.min((yol - hat.boy[alt]) / d.Magnitude, 1), d.Unit
end

return Trafik
