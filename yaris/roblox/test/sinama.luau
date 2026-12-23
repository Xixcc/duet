-- Roblox olmadan sinama (Lune): yer dosyasi, takoz geometrisi ve otomatik pilotla tam tur.
--   lune run yaris/roblox/test/sinama.luau
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local Vector3, CFrame = roblox.Vector3, roblox.CFrame

local function modul(ad)
	return luau.load(fs.readFile("src/" .. ad .. ".luau"), {
		debugName = ad, environment = { Vector3 = Vector3, CFrame = CFrame }, injectGlobals = true,
	})()
end
local Ayar, Geometri, Fizik, Veri, Arazi =
	modul("Ayar"), modul("Geometri"), modul("Fizik"), modul("VeriCizgi"), modul("VeriArazi")
local S, hata = Ayar.OLCEK, 0
local function bekle(kosul, mesaj)
	print((kosul and "  tamam  " or "  HATA   ") .. mesaj)
	if not kosul then hata += 1 end
end

local yer = roblox.deserializePlace(fs.readFile("yaris.rbxlx"))
bekle(yer:GetService("ServerScriptService"):FindFirstChild("PistKur") ~= nil
	and #yer:GetService("ReplicatedStorage").Yaris:GetChildren() == 10, "yer dosyasi okunuyor, betikler yerinde")

local P = Geometri.oku(Veri.cizgi)
local ucgenler, kutular = {}, 0
Geometri.yol(Ayar, P, function(a, b, c, yuzey)
	table.insert(ucgenler, { a, b, c, yuzey })
end, function() kutular += 1 end)
print(string.format("  nokta %d, ucgen %d (takoz %d), bariyer %d", #P, #ucgenler, #ucgenler * 2, kutular))

-- takozlarin ust ucgen yuzu istenen koseleri kapliyor mu
local enKotu = 0
for n = 1, #ucgenler, 7 do
	local u = ucgenler[n]
	local b1, cf1, b2, cf2 = Geometri.takozlar(u[1], u[2], u[3], 0.4)
	if b1 then
		local koseler = {}
		for _, t in { { b1, cf1 }, { b2, cf2 } } do
			local h, d = t[1].Y / 2, t[1].Z / 2
			for _, x in { -0.2, 0.2 } do
				for _, yz in { { -h, -d }, { -h, d }, { h, d } } do
					table.insert(koseler, t[2]:PointToWorldSpace(Vector3.new(x, yz[1], yz[2])))
				end
			end
		end
		for i = 1, 3 do
			local m = math.huge
			for _, q in koseler do m = math.min(m, (q - u[i]).Magnitude) end
			enKotu = math.max(enKotu, m)
		end
	end
end
bekle(enKotu < 0.05, string.format("takoz koseleri ucgenle ortusuyor (en kotu %.4f stud)", enKotu))

-- isin: ucgenler 32 stud'luk izgarada
local izgara = {}
for _, u in ucgenler do
	for gx = math.floor(math.min(u[1].X, u[2].X, u[3].X) / 32), math.floor(math.max(u[1].X, u[2].X, u[3].X) / 32) do
		for gz = math.floor(math.min(u[1].Z, u[2].Z, u[3].Z) / 32), math.floor(math.max(u[1].Z, u[2].Z, u[3].Z) / 32) do
			local k = gx * 100000 + gz
			izgara[k] = izgara[k] or {}
			table.insert(izgara[k], u)
		end
	end
end
local function isin(bas, yon)
	local boy = yon.Magnitude
	local d = yon.Unit
	local iyi
	for _, u in izgara[math.floor(bas.X / 32) * 100000 + math.floor(bas.Z / 32)] or {} do
		local e1, e2 = u[2] - u[1], u[3] - u[1]
		local p = d:Cross(e2)
		local det = e1:Dot(p)
		if math.abs(det) > 1e-9 then
			local t = bas - u[1]
			local a = t:Dot(p) / det
			local q = t:Cross(e1)
			local b = d:Dot(q) / det
			local uz = e2:Dot(q) / det
			if a >= -1e-4 and b >= -1e-4 and a + b <= 1.0002 and uz >= 0 and uz <= boy and (not iyi or uz < iyi.uzaklik) then
				local n = e1:Cross(e2).Unit
				iyi = { uzaklik = uz, normal = n.Y < 0 and -n or n, yuzey = u[4] }
			end
		end
	end
	return iyi
end

-- basit kati cisim (govde kutusu) + otomatik pilot
local function tur(islak, hizPayi)
	local kutle = 1000
	local bx, by, bz = 1.8 * S, 0.3 * S, 4.2 * S
	local I = Vector3.new(by * by + bz * bz, bx * bx + bz * bz, bx * bx + by * by) * (kutle / 12)
	local i = 1
	local ileri = P[2].p - P[1].p
	local cf = CFrame.lookAt(P[1].p, P[1].p + ileri * Vector3.new(1, 0, 1)) + Vector3.new(0, 0.6 * S, 0)
	local v, w = Vector3.zero, Vector3.zero
	local dt, t, enHiz, enUzak, donus, havada = 1 / 60, 0, 0, 0, 0, 0
	local mu = Ayar.SURTUNME.asfalt[islak and "islak" or "kuru"] * hizPayi
	-- her noktada hedef hiz: viraj siniri, sonra geriye dogru fren payi
	local hedefler = {}
	for n = 1, #P do
		local k = 1e-6
		for j = -4, 4 do k = math.max(k, math.abs(P[(n + j - 1) % #P + 1].k) * S) end
		hedefler[n] = math.min(80, math.sqrt(mu * 9.81 / k))
	end
	for _ = 1, 2 do
		for n = #P, 1, -1 do
			local j = n % #P + 1
			local ds = (P[j].p - P[n].p).Magnitude / S
			hedefler[n] = math.min(hedefler[n], math.sqrt(hedefler[j] ^ 2 + 2 * mu * 9.81 * 0.5 * ds))
		end
	end
	local ilerleme = 0
	while ilerleme < #P and t < 1500 do
		-- ilerleme: yalnizca ileriye dogru en yakin nokta
		local en, d = i, math.huge
		for k = 0, 12 do
			local j = (i + k - 1) % #P + 1
			local q = (P[j].p - cf.Position).Magnitude
			if q < d then en, d = j, q end
		end
		ilerleme += (en - i) % #P
		i = en
		enUzak = math.max(enUzak, d / S)
		local hiz = v:Dot(cf.LookVector) / S
		local bak = (i - 1 + math.clamp(math.floor(hiz * 0.5 / 4), 3, 9)) % #P + 1 -- yaklasik 0,5 sn ilerisi
		local yerel = cf:PointToObjectSpace(P[bak].p)
		local alfa = math.atan2(yerel.X, -yerel.Z)
		local Ld = math.sqrt(yerel.X ^ 2 + yerel.Z ^ 2)
		local teker = math.atan(2 * Ayar.ARAC.dingil * S * math.sin(alfa) / Ld)
		local enAci = Fizik.enAci(Ayar, math.abs(hiz))
		local girdi = {
			direksiyon = math.clamp(teker / enAci, -1, 1),
			gaz = math.clamp((hedefler[(i + 1) % #P + 1] - hiz) * 0.5, -1, 1),
			el_freni = false,
		}
		local F, T = Vector3.new(0, -kutle * Ayar.YERCEKIMI, 0), Vector3.zero
		local temas = Fizik.adim(Ayar, { cf = cf, hiz = v, acisal = w, merkez = cf.Position, kutle = kutle },
			girdi, isin, function(kuvvet, nokta)
				F += kuvvet
				T += (nokta - cf.Position):Cross(kuvvet)
			end, dt, islak)
		if temas == 0 then havada += dt end
		v += F / kutle * dt
		local yT = cf:VectorToObjectSpace(T)
		w += cf:VectorToWorldSpace(yT / I) * dt
		local aci = w.Magnitude * dt
		local yeni = cf.Position + v * dt
		if aci > 1e-9 then
			cf = CFrame.fromAxisAngle(w.Unit, aci) * cf.Rotation + yeni
		else
			cf = cf.Rotation + yeni
		end
		t += dt
		enHiz = math.max(enHiz, v.Magnitude / S)
		if cf.UpVector.Y < 0.2 then donus += 1 break end
		if d > 60 * S then break end
	end
	return ilerleme >= #P, t, enHiz * 3.6, enUzak, donus, havada
end

for _, durum in { { "kuru", false }, { "islak", true } } do
	local bitti, t, hiz, uzak, donus, havada = tur(durum[2], 0.8)
	bekle(bitti and donus == 0 and uzak < Ayar.YOL / 2 + 1, string.format(
		"%s tur: %s, %d:%04.1f, en yuksek %d km/s, cizgiden en cok %.1f m, takla %d, havada %.1f sn",
		durum[1], bitti and "tamamlandi" or "BITMEDI", t // 60, t % 60, hiz, uzak, donus, havada))
end

-- arazi koselerinin hicbiri yolun ustunde degil
local ust = -math.huge
for n = 1, #P, 2 do
	local q = P[n].p
	local i = math.floor((q.X - Arazi.x0) / Arazi.hucre) + 1
	local j = math.floor((Arazi.z0 - q.Z) / Arazi.hucre) + 1
	for a = 0, 1 do
		for b = 0, 1 do
			local h = Arazi.satirlar[j + b][i + a]
			assert(h, "pist altinda arazi yok")
			ust = math.max(ust, h - q.Y)
		end
	end
end
bekle(ust < -2, string.format("arazi yolun altinda (en yakin %.1f stud)", -ust))
if hata > 0 then process.exit(1) end
