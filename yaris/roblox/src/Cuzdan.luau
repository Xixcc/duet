-- Sunucu icinde paranin tek kapisi. SehirSunucu doldurur; yaris ve isler buradan odeme yapar.
local Cuzdan = {}

Cuzdan.ver = nil     -- function(oyuncu, miktar, sebep)
Cuzdan.carpan = nil  -- function(oyuncu) -> arabadaki para carpani

function Cuzdan.ekle(oyuncu, miktar, sebep)
	if Cuzdan.ver and miktar >= 1 then Cuzdan.ver(oyuncu, math.floor(miktar), sebep) end
end

function Cuzdan.carpanAl(oyuncu)
	return Cuzdan.carpan and Cuzdan.carpan(oyuncu) or 1
end

return Cuzdan
