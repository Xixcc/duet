-- Ortak arayuz dili: renkler, panel / yazi / dugme kurucular, kucuk ekrana gore olcek.
local Arayuz = {}

Arayuz.RENK = {
	zemin = Color3.fromRGB(14, 17, 22),
	kart = Color3.fromRGB(32, 37, 46),
	vurgu = Color3.fromRGB(214, 40, 40),
	yesil = Color3.fromRGB(30, 132, 73),
	sari = Color3.fromRGB(255, 199, 58),
	yazi = Color3.fromRGB(245, 247, 250),
	soluk = Color3.fromRGB(170, 178, 192),
}
local RENK = Arayuz.RENK

function Arayuz.ekran(oyuncu, ad)
	local e = Instance.new("ScreenGui")
	e.Name = ad
	e.ResetOnSpawn = false
	e.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	e.Parent = oyuncu:WaitForChild("PlayerGui")
	return e
end

-- telefonda (kisa ekran) her sey orantili kuculur; 44 pt dokunma alani korunacak kadar
function Arayuz.olcekle(nesne)
	local olcek = Instance.new("UIScale")
	olcek.Parent = nesne
	local kamera = workspace.CurrentCamera
	local function ayarla()
		olcek.Scale = math.clamp(kamera.ViewportSize.Y / 640, 0.75, 1)
	end
	kamera:GetPropertyChangedSignal("ViewportSize"):Connect(ayarla)
	ayarla()
	return olcek
end

local function kose(nesne, yaricap)
	local k = Instance.new("UICorner")
	k.CornerRadius = UDim.new(0, yaricap or 10)
	k.Parent = nesne
end

-- capa: (0,0) sol ust ... (1,1) sag alt
function Arayuz.panel(ust, capa, konum, boyut, saydam)
	local f = Instance.new("Frame")
	f.AnchorPoint, f.Position, f.Size = capa, konum, boyut
	f.BackgroundColor3 = RENK.zemin
	f.BackgroundTransparency = saydam or 0.2
	f.BorderSizePixel = 0
	f.Parent = ust
	kose(f)
	return f
end

function Arayuz.yazi(ust, konum, boyut, boy, renk, hiza)
	local t = Instance.new("TextLabel")
	t.Position, t.Size = konum, boyut
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBold
	t.TextSize = boy
	t.TextColor3 = renk or RENK.yazi
	t.TextXAlignment = hiza or Enum.TextXAlignment.Center
	t.TextTruncate = Enum.TextTruncate.AtEnd
	t.Text = ""
	t.Parent = ust
	return t
end

function Arayuz.dugme(ust, konum, boyut, renk, boy)
	local d = Instance.new("TextButton")
	d.Position, d.Size = konum, boyut
	d.BackgroundColor3 = renk or RENK.kart
	d.BorderSizePixel = 0
	d.Font = Enum.Font.GothamBold
	d.TextSize = boy or 18
	d.TextColor3 = RENK.yazi
	d.Text = ""
	d.Parent = ust
	kose(d)
	return d
end

return Arayuz
