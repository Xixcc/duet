-- Parcalardan ozgun bir spor araba kurar. Fizik govdesi 1,8 x 4,2 m; ileri = -Z.
local Kok = script.Parent
local Ayar = require(Kok.Ayar)
local Fizik = require(Kok.Fizik)

local S = Ayar.OLCEK
local SIYAH = Color3.fromRGB(22, 22, 26)

return function(ad, cf, renk, kanat)
	local model = Instance.new("Model")
	model.Name = ad

	local function parca(sinif, isim, boyut, yer, tonu, malzeme, yogunluk)
		local p = Instance.new(sinif)
		p.Name, p.Size, p.Color = isim, boyut * S, tonu
		p.CFrame = cf * CFrame.new(yer * S)
		p.Material = malzeme or Enum.Material.SmoothPlastic
		p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
		p.CustomPhysicalProperties = PhysicalProperties.new(yogunluk or 0.01, 0.3, 0.1)
		p.Massless = yogunluk == nil
		p.Parent = model
		return p
	end

	local govde = parca("Part", "Govde", Vector3.new(1.8, 0.3, 4.2), Vector3.zero, renk, nil, 2)
	govde:SetAttribute("boya", true)
	govde.Massless = false
	model.PrimaryPart = govde

	local function kaynakla(p)
		local k = Instance.new("WeldConstraint")
		k.Part0, k.Part1 = govde, p
		k.Parent = p
		p.CanCollide, p.CanQuery, p.CanTouch = false, false, false
		return p
	end
	local function ek(sinif, isim, boyut, yer, tonu, malzeme)
		local p = kaynakla(parca(sinif, isim, boyut, yer, tonu, malzeme))
		if tonu == renk then p:SetAttribute("boya", true) end -- boya atolyesi bunlari degistirir
		return p
	end

	-- kaporta: burun egimi, kaput, kapilar, arka guverte
	ek("WedgePart", "Burun", Vector3.new(1.8, 0.34, 0.6), Vector3.new(0, 0.32, -1.9), renk)
	ek("Part", "Kaput", Vector3.new(1.8, 0.34, 0.95), Vector3.new(0, 0.32, -1.125), renk)
	for _, x in ipairs({ -0.8, 0.8 }) do
		ek("Part", "Kapi", Vector3.new(0.2, 0.42, 1.5), Vector3.new(x, 0.36, 0.1), renk)
		ek("Part", "Marspiyel", Vector3.new(0.12, 0.14, 2.1), Vector3.new(x * 1.14, -0.02, 0), SIYAH)
		local far = ek("Part", "Far", Vector3.new(0.42, 0.1, 0.06), Vector3.new(x * 0.7, 0.04, -2.12), Color3.fromRGB(255, 250, 220), Enum.Material.Neon)
		local isik = Instance.new("SpotLight")
		isik.Face, isik.Angle, isik.Range, isik.Brightness = Enum.NormalId.Front, 70, 60, 2
		isik.Enabled = game:GetService("Lighting").ClockTime >= 18.2 or game:GetService("Lighting").ClockTime < 6
		isik.Parent = far
		ek("Part", "Stop", Vector3.new(0.5, 0.1, 0.06), Vector3.new(x * 0.66, 0.42, 2.12), Color3.fromRGB(255, 30, 30), Enum.Material.Neon)
	end
	ek("Part", "Guverte", Vector3.new(1.8, 0.46, 1.25), Vector3.new(0, 0.38, 1.475), renk)
	local cam = ek("WedgePart", "OnCam", Vector3.new(1.5, 0.42, 0.45), Vector3.new(0, 0.7, -0.62), Color3.fromRGB(150, 200, 230), Enum.Material.Glass)
	cam.Transparency = 0.45
	ek("Part", "Tampon", Vector3.new(1.84, 0.18, 0.12), Vector3.new(0, -0.02, 2.14), SIYAH)
	if kanat then
		for _, x in ipairs({ -0.65, 0.65 }) do
			ek("Part", "Ayak", Vector3.new(0.08, 0.35, 0.12), Vector3.new(x, 0.78, 1.95), SIYAH)
		end
		ek("Part", "Kanat", Vector3.new(1.85, 0.07, 0.4), Vector3.new(0, 0.98, 1.98), SIYAH)
	end

	local koltuk = Instance.new("VehicleSeat")
	koltuk.Size = Vector3.new(2, 0.4, 2)
	koltuk.CFrame = cf * CFrame.new(0, 0.55 * S, 0.3 * S)
	koltuk.Color = SIYAH
	koltuk.Massless = true
	koltuk.HeadsUpDisplay = false
	koltuk.Parent = model
	local k = Instance.new("WeldConstraint")
	k.Part0, k.Part1 = govde, koltuk
	k.Parent = koltuk

	-- tekerlekler yalnizca gorsel; istemci yay boyuna gore "Aski" kaynagini oynatir
	for n, teker in ipairs(Fizik.tekerler(Ayar)) do
		local d = Ayar.ARAC.teker_yaricap * 2
		local yer = teker.yer / S
		local t = parca("Part", "Teker" .. n, Vector3.new(0.3, d, d), yer, SIYAH)
		t.Shape = Enum.PartType.Cylinder
		t.CanCollide, t.CanQuery = false, false
		local jant = parca("Part", "Jant" .. n, Vector3.new(0.32, d * 0.55, d * 0.55), yer, Color3.fromRGB(190, 195, 205), Enum.Material.Metal)
		jant.Shape = Enum.PartType.Cylinder
		jant.CanCollide, jant.CanQuery = false, false
		local jk = Instance.new("WeldConstraint")
		jk.Part0, jk.Part1 = t, jant
		jk.Parent = jant
		local aski = Instance.new("Weld")
		aski.Name = "Aski"
		aski.Part0, aski.Part1 = govde, t
		aski.C0 = CFrame.new(teker.yer - Vector3.new(0, Ayar.ARAC.yay_boyu * S, 0))
		aski.Parent = t
	end
	pcall(function() model.ModelStreamingMode = Enum.ModelStreamingMode.Atomic end)
	return model, koltuk
end
