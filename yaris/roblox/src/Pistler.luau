-- Pist kaydi: her pist ayni bicimde doner. Yeni pist = buraya bir satir.
local Kok = script.Parent

local Pistler = {}

function Pistler.al(ad)
	if ad == "nordschleife" then
		local V = require(Kok:WaitForChild("VeriCizgi"))
		return {
			cizgi = V.cizgi, uzunluk_m = V.uzunluk_m, virajlar = V.virajlar,
			arazi = function() return require(Kok:WaitForChild("VeriArazi")) end,
			cevre = true, -- agac ve tribunler
			atif = "Harita verisi (c) OpenStreetMap katkicilari",
		}
	end
	assert(ad == "test", "bilinmeyen pist: " .. tostring(ad))
	local V = require(Kok:WaitForChild("VeriTest"))
	return {
		cizgi = V.cizgi, uzunluk_m = V.uzunluk_m, virajlar = V.virajlar,
		arazi = function() return V.arazi end,
		cevre = false,
	}
end

return Pistler
