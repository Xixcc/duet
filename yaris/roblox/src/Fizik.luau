-- Dort tekerlekli, isin atan suspansiyon + surtunme cemberi. Roblox'a bagli degildir.
local Fizik = {}

function Fizik.tekerler(Ayar)
	local S, a = Ayar.OLCEK, Ayar.ARAC
	local x, z = a.en / 2 * S, a.dingil / 2 * S
	-- govde eksenleri: +X sag, -Z ileri
	return {
		{ yer = Vector3.new(-x, 0, -z), on = true },
		{ yer = Vector3.new(x, 0, -z), on = true },
		{ yer = Vector3.new(-x, 0, z), on = false },
		{ yer = Vector3.new(x, 0, z), on = false },
	}
end

-- en buyuk tekerlek acisi (radyan): hizlaninca lastigin kaldirabilecegi kadar
function Fizik.enAci(Ayar, hizM)
	local A = Ayar.ARAC
	local tutunabilir = A.dingil * 11 / math.max(hizM * hizM, 1) + math.rad(A.kayma_payi)
	return math.min(math.rad(A.direksiyon), tutunabilir)
end

-- durum: cf, hiz, acisal, merkez (agirlik merkezi), kutle
-- girdi: gaz (-1..1), direksiyon (-1..1, + saga), el_freni
-- isin(baslangic, yonVektoru) -> { uzaklik, normal, yuzey } veya nil
-- uygula(kuvvet, nokta) her tekerlek ve hava direnci icin cagrilir
function Fizik.adim(Ayar, durum, girdi, isin, uygula, dt, islak)
	local S, A, g = Ayar.OLCEK, Ayar.ARAC, Ayar.YERCEKIMI
	local m, cf, v, w = durum.kutle, durum.cf, durum.hiz, durum.acisal
	local ust, ileri = cf.UpVector, cf.LookVector
	local hizIleri = v:Dot(ileri)
	local hizM = math.abs(hizIleri) / S

	local aci = Fizik.enAci(Ayar, hizM) * girdi.direksiyon
	local k = m / 4 * g / (A.cokme * S)
	local c = 2 * math.sqrt(k * m / 4) * A.sonum
	local yayBoy, yaricap = A.yay_boyu * S, A.teker_yaricap * S
	local temas, muTop = 0, 0

	for _, teker in ipairs(Fizik.tekerler(Ayar)) do
		local baglanti = cf:PointToWorldSpace(teker.yer)
		local carpma = isin(baglanti, -ust * (yayBoy + yaricap))
		teker.boy = yayBoy
		if carpma then
			temas += 1
			local n = carpma.normal
			local nokta = baglanti - ust * carpma.uzaklik
			teker.boy = math.clamp(carpma.uzaklik - yaricap, 0, yayBoy)
			local vn = v + w:Cross(nokta - durum.merkez)
			local yuk = math.max(0, k * (yayBoy - teker.boy) - c * vn:Dot(ust))
			uygula(ust * yuk, baglanti)

			local yuzey = Ayar.SURTUNME[carpma.yuzey] or Ayar.SURTUNME.cim
			local mu = (islak and yuzey.islak or yuzey.kuru) * (A.tutunma or 1) -- lastik yukseltmesi
			muTop += mu

			local on = ileri
			if teker.on then on = CFrame.fromAxisAngle(ust, -aci):VectorToWorldSpace(ileri) end
			on = (on - n * on:Dot(n)).Unit
			local yan = on:Cross(n).Unit
			local vf, vs = vn:Dot(on), vn:Dot(yan)

			local kayma = vs / math.max(math.abs(vf), 4 * S)
			local Fy = -yuk * A.viraj_sertligi * kayma
			local sinir = math.abs(vs) * (m / 4) / dt * 0.6 -- dusuk hizda titremesin
			Fy = math.clamp(Fy, -sinir, sinir)

			local Fx = 0
			local durdur = math.abs(vf) * (m / 4) / dt * 0.6
			if girdi.el_freni and not teker.on then
				Fx = -math.sign(vf) * math.min(yuk * mu, durdur)
				Fy *= 0.45
			elseif girdi.gaz > 0 and hizIleri > -S then
				local ivme = A.guc_kw * 1000 / (A.kutle_kg * math.max(hizM, 6)) -- m/s^2
				Fx = girdi.gaz * m * ivme * S / 4
			elseif girdi.gaz > 0 then -- geri kayarken gaz once frenler
				Fx = girdi.gaz * math.min(m * A.fren_g * g / 4, durdur)
			elseif girdi.gaz < 0 and hizIleri > S then
				Fx = girdi.gaz * math.min(m * A.fren_g * g / 4 * (teker.on and 1.3 or 0.7), durdur)
			elseif girdi.gaz < 0 then -- geri vites, en fazla 8 m/s
				if hizM < 8 then Fx = girdi.gaz * m * 3 * S / 4 end
			else
				Fx = -math.sign(vf) * math.min(m * 0.02 * g / 4, durdur)
			end
			Fx -= math.sign(vf) * math.min(yuk * yuzey.yuvarlanma, durdur)

			-- surtunme cemberi: once yanal kuvvet, kalani gaz/fren (cekis kontrolu + ABS)
			local tutunma = yuk * mu * (teker.on and A.on_tutunma or 1)
			Fy = math.clamp(Fy, -tutunma * 0.97, tutunma * 0.97)
			local kalan = math.sqrt(tutunma * tutunma - Fy * Fy)
			Fx = math.clamp(Fx, -kalan, kalan)
			local yukselt = (durum.merkez - nokta):Dot(ust) * A.denge
			uygula(on * Fx + yan * Fy, nokta + ust * yukselt)
		end
	end

	-- denge yardimi (ESP): donus hizini direksiyonun istedigine ve tutunmanin izin verdigine cek
	if A.denge_yardimi > 0 and temas >= 3 and hizIleri > 3 * S and not girdi.el_freni then
		local L = A.dingil * S
		local sinir = muTop / temas * g / hizIleri
		local istenen = math.clamp(-hizIleri * math.tan(aci) / L, -sinir, sinir)
		local eylemsizlik = m * ((A.en * S) ^ 2 + (4.2 * S) ^ 2) / 12
		local F = -eylemsizlik * (istenen - w:Dot(ust)) * A.denge_yardimi / L
		local enCok = muTop / temas * m * g * 0.3
		F = math.clamp(F, -enCok, enCok)
		uygula(cf.RightVector * F, durum.merkez + ileri * (L / 2))
		uygula(cf.RightVector * -F, durum.merkez - ileri * (L / 2))
	end

	local surat = v.Magnitude
	if surat > 0.1 then -- hava direnci
		local a = 0.5 * A.hava * A.cd_a * (surat / S) ^ 2 / A.kutle_kg
		uygula(-v.Unit * (m * a * S), durum.merkez)
	end
	return temas, aci
end

return Fizik
