-- Sunucu icinde paranin tek kapisi. SehirSunucu doldurur; yaris ve isler buradan odeme yapar.
local Cuzdan = {}

Cuzdan.ver = nil     -- function(oyuncu, miktar, sebep)
Cuzdan.carpan = nil  -- function(oyuncu) -> arabadaki para carpani

Cuzdan.gorev = nil   -- function(oyuncu, tur, miktar)  gorev ilerlemesi
Cuzdan.sureBildir = nil -- function(oyuncu, rotaId, sn) -> kisisel rekor mu

function Cuzdan.olay(oyuncu, tur, miktar)
	if Cuzdan.gorev then Cuzdan.gorev(oyuncu, tur, miktar) end
end

function Cuzdan.sure(oyuncu, rotaId, sn)
	return Cuzdan.sureBildir ~= nil and Cuzdan.sureBildir(oyuncu, rotaId, sn) == true
end

function Cuzdan.ekle(oyuncu, miktar, sebep)
	if Cuzdan.ver and miktar >= 1 then Cuzdan.ver(oyuncu, math.floor(miktar), sebep) end
end

function Cuzdan.carpanAl(oyuncu)
	return Cuzdan.carpan and Cuzdan.carpan(oyuncu) or 1
end

return Cuzdan
