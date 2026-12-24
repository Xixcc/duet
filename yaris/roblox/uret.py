"""veri/ klasorunden Luau veri modullerini ve Studio'da acilan yaris.rbxlx dosyasini uretir.

    pip install numpy
    python yaris/roblox/uret.py     # once yaris/betikler/pist_uret.py calismis olmali
"""
import json
import math
import re
from pathlib import Path
from xml.sax.saxutils import escape

import numpy as np

BURA = Path(__file__).resolve().parent
KOK = BURA.parent
OLCEK = 3.0       # src/Ayar.luau ile ayni
HUCRE = 30.0      # arazi izgarasi, m
KORIDOR = 55.0    # bu uzakliga kadar arazi yolun altinda, m
GECIS = 100.0
ARAZI_UZAK = 250.0
ALT = 1.6         # voksel yuvarlamasi yolu delmesin diye ek indirme, m

pist = json.loads((KOK / "parcalar/pist/pist.json").read_text(encoding="utf-8"))
C = np.array(json.loads((KOK / "parcalar/pist/cizgi.json").read_text(encoding="utf-8"))["noktalar"])
ox, oy = (C[:, 0].max() + C[:, 0].min()) / 2, (C[:, 1].max() + C[:, 1].min()) / 2
metin = "".join(
    f"{(x - ox) * OLCEK:.2f},{z * OLCEK:.2f},{-(y - oy) * OLCEK:.2f},{k / OLCEK:.6f},{kar:g};"
    for x, y, z, k, kar in C[::2])
virajlar = []
for p in pist["parcalar"]:
    virajlar.append(f'\t{{ i = {int(p["baslangic_m"] / pist["ozet"]["uzunluk_m"] * len(C[::2])) + 1}, ad = "{p["ad"]}" }},')
VeriCizgi = ("-- uret.py tarafindan uretildi. (c) OpenStreetMap katkicilari, ODbL 1.0.\n"
             f"return {{\n\tuzunluk_m = {pist['ozet']['uzunluk_m']},\n\tvirajlar = {{\n" + "\n".join(virajlar)
             + f'\n\t}},\n\tcizgi = "{metin}",\n}}\n')

# --- arazi ---
v = np.load(KOK / "veri/yukseklik.npz")
ex, ey, H = v["x"], v["y"], v["h"] - pist["ozet"]["z0_m"]
xs, ys = np.arange(ex[0], ex[-1], HUCRE), np.arange(ey[0], ey[-1], HUCRE)
H = np.array([np.interp(xs, ex, satir) for satir in H])
H = np.array([np.interp(ys, ey, sutun) for sutun in H.T]).T
X, Y = np.meshgrid(xs, ys)
uzak, yol_z, tavan = np.full(H.shape, np.inf), np.zeros(H.shape), np.full(H.shape, np.inf)
for px, py, pz, _, kar in C:
    i0, i1 = np.searchsorted(xs, [px - ARAZI_UZAK, px + ARAZI_UZAK])
    j0, j1 = np.searchsorted(ys, [py - ARAZI_UZAK, py + ARAZI_UZAK])
    dilim = (slice(j0, j1), slice(i0, i1))
    d = np.hypot(X[dilim] - px, Y[dilim] - py)
    yakin = d < uzak[dilim]
    uzak[dilim][yakin], yol_z[dilim][yakin] = d[yakin], pz
    t = tavan[dilim]
    t[d < KORIDOR] = np.minimum(t[d < KORIDOR], pz - ALT - 1.8 * kar)
w = np.clip((uzak - KORIDOR) / GECIS, 0, 1)
w = w * w * (3 - 2 * w)
Z = np.minimum(np.where(np.isfinite(uzak), (yol_z - ALT) * (1 - w) + H * w, H), tavan)
satirlar = []
for j in range(len(ys)):
    satirlar.append(",".join(f"{Z[j, i] * OLCEK:.0f}" if uzak[j, i] < ARAZI_UZAK else "_" for i in range(len(xs))))
VeriArazi = f'''-- uret.py tarafindan uretildi: yukseklik izgarasi (stud). "_" = pistten uzak, doldurulmaz.
local ham = [[
{chr(10).join(satirlar)}
]]
local satirlar = {{}}
for satir in string.gmatch(ham, "[^\\n]+") do
	local s, i = {{}}, 0
	for deger in string.gmatch(satir, "[^,]+") do
		i += 1
		s[i] = tonumber(deger)
	end
	table.insert(satirlar, s)
end
return {{ hucre = {HUCRE * OLCEK}, x0 = {(xs[0] - ox) * OLCEK:.2f}, z0 = {-(ys[0] - oy) * OLCEK:.2f},
	sutun = {len(xs)}, satirlar = satirlar }}
'''
(BURA / "src/VeriCizgi.luau").write_text(VeriCizgi, encoding="utf-8")
(BURA / "src/VeriArazi.luau").write_text(VeriArazi, encoding="utf-8")

# --- kisa deneme pisti (ozgun, duz; koordinatlar m) ---
KONTROL = [(0, 0), (130, 0), (260, 0), (330, 25), (345, 90), (300, 130), (235, 125), (195, 165),
           (215, 230), (180, 265), (115, 250), (90, 185), (30, 170), (-55, 140), (-75, 65), (-55, 15)]
ADLAR = [(260, 0, "First Turn"), (235, 125, "Esses"), (180, 265, "Hairpin"), (-55, 140, "Last Turn")]


def kapali_egri(kontrol, aralik):
    """merkezcil Catmull-Rom, sonra esit aralikli noktalar"""
    K = np.array(kontrol, float)
    n, ince = len(K), []
    for i in range(n):
        p = [K[(i + j - 1) % n] for j in range(4)]
        t = [0.0]
        for a, b in zip(p, p[1:]):
            t.append(t[-1] + np.linalg.norm(b - a) ** 0.5)
        for u in np.linspace(t[1], t[2], 60, endpoint=False):
            A = [((t[j + 1] - u) * p[j] + (u - t[j]) * p[j + 1]) / (t[j + 1] - t[j]) for j in range(3)]
            B = [((t[j + 2] - u) * A[j] + (u - t[j]) * A[j + 1]) / (t[j + 2] - t[j]) for j in range(2)]
            ince.append(((t[2] - u) * B[0] + (u - t[1]) * B[1]) / (t[2] - t[1]))
    ince = np.array(ince + [ince[0]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ince, axis=0), axis=1))])
    adet = round(s[-1] / aralik)
    u = np.arange(adet) * s[-1] / adet
    return np.column_stack([np.interp(u, s, ince[:, 0]), np.interp(u, s, ince[:, 1])]), float(s[-1])


T, boy = kapali_egri(KONTROL, 4.0)
ileri = np.roll(T, -1, axis=0) - T
onceki = np.roll(ileri, 1, axis=0)
donus = np.arctan2(onceki[:, 0] * ileri[:, 1] - onceki[:, 1] * ileri[:, 0], (onceki * ileri).sum(axis=1))
egrilik = donus / (boy / len(T))  # + sola
tx, ty = (T.max(axis=0) + T.min(axis=0)) / 2
TN = [((x - tx) * OLCEK, 0.0, -(y - ty) * OLCEK) for x, y in T]
tmetin = "".join(f"{x:.2f},{y:.2f},{z:.2f},{k / OLCEK:.6f},0;" for (x, y, z), k in zip(TN, egrilik))
tviraj = "\n".join(
    f'\t{{ i = {int(np.argmin(np.hypot(T[:, 0] - x, T[:, 1] - y))) + 1}, ad = "{ad}" }},' for x, y, ad in ADLAR)
PAY = 120.0
txs = np.arange(T[:, 0].min() - PAY, T[:, 0].max() + PAY, HUCRE)
tys = np.arange(T[:, 1].min() - PAY, T[:, 1].max() + PAY, HUCRE)
duz = ",".join(["-4"] * len(txs))  # stud: yolun hemen altinda
VeriTest = f'''-- uret.py tarafindan uretildi: kisa deneme pisti.
local satirlar = {{}}
for j = 1, {len(tys)} do
	satirlar[j] = {{ {duz} }}
end
return {{
	uzunluk_m = {boy:.0f},
	virajlar = {{
{tviraj}
	}},
	cizgi = "{tmetin}",
	arazi = {{ hucre = {HUCRE * OLCEK}, x0 = {(txs[0] - tx) * OLCEK:.2f}, z0 = {-(tys[0] - ty) * OLCEK:.2f},
		sutun = {len(txs)}, satirlar = satirlar }},
}}
'''
(BURA / "src/VeriTest.luau").write_text(VeriTest, encoding="utf-8")

# --- yer dosyasi ---
sayac = 0


def oge(sinif, ad, ozellik="", cocuk=""):
    global sayac
    sayac += 1
    return (f'<Item class="{sinif}" referent="R{sayac}"><Properties><string name="Name">{escape(ad)}</string>'
            f"{ozellik}</Properties>{cocuk}</Item>\n")


def betik(sinif, ad, dosya):
    kaynak = (BURA / "src" / dosya).read_text(encoding="utf-8")
    assert "]]>" not in kaynak and len(kaynak) < 200_000, f"{dosya}: {len(kaynak)} karakter"
    return oge(sinif, ad, f'<ProtectedString name="Source"><![CDATA[{kaynak}]]></ProtectedString>')


acilan = re.search(r'PIST = "(\w+)"', (BURA / "src/Ayar.luau").read_text(encoding="utf-8")).group(1)
if acilan == "sehir":
    bx, by, bz = -168.0, 0.0, -138.0  # merkez parki (Sehir.PARK)
elif acilan == "test":
    bx, by, bz = TN[-6]
else:
    i = len(C) - 12
    bx, by, bz = (C[i, 0] - ox) * OLCEK, C[i, 2] * OLCEK, -(C[i, 1] - oy) * OLCEK
dogma = oge("SpawnLocation", "Baslangic",
            '<bool name="Anchored">true</bool><bool name="CanCollide">false</bool>'
            '<bool name="CanQuery">false</bool><float name="Transparency">1</float>'
            f'<CoordinateFrame name="CFrame"><X>{bx:.1f}</X><Y>{by + (3 if acilan == 'sehir' else 12):.1f}</Y><Z>{bz:.1f}</Z>'
            "<R00>1</R00><R01>0</R01><R02>0</R02><R10>0</R10><R11>1</R11><R12>0</R12>"
            "<R20>0</R20><R21>0</R21><R22>1</R22></CoordinateFrame>"
            '<Vector3 name="size"><X>6</X><Y>1</Y><Z>6</Z></Vector3>')
moduller = "".join(betik("ModuleScript", a, f"{a}.luau")
                   for a in ("Ayar", "Geometri", "Fizik", "Pistler", "Rotalar", "YarisKurallari", "Arayuz", "Sehir", "Arabalar", "ArabaYap", "Cuzdan", "Ilerleme", "Trafik", "VeriCizgi", "VeriArazi", "VeriTest"))
govde = (
    oge("Workspace", "Workspace",
        '<bool name="StreamingEnabled">true</bool><int name="StreamingMinRadius">512</int>'
        '<int name="StreamingTargetRadius">2048</int>', dogma)
    + oge("Players", "Players", '<bool name="CharacterAutoLoads">false</bool>')
    + oge("ReplicatedStorage", "ReplicatedStorage", cocuk=oge("Folder", "Yaris", cocuk=moduller))
    + oge("ServerScriptService", "ServerScriptService", cocuk=betik("Script", "PistKur", "PistKur.server.luau")
          + betik("Script", "YarisSunucu", "YarisSunucu.server.luau")
          + betik("Script", "SehirSunucu", "SehirSunucu.server.luau")
          + betik("Script", "Isler", "Isler.server.luau"))
    + oge("StarterPlayer", "StarterPlayer", cocuk=oge(
        "StarterPlayerScripts", "StarterPlayerScripts", cocuk=betik("LocalScript", "Surus", "Surus.client.luau")
        + betik("LocalScript", "YarisArayuz", "YarisArayuz.client.luau")
        + betik("LocalScript", "Telefon", "Telefon.client.luau")
        + betik("LocalScript", "Dunya", "Dunya.client.luau")
        + betik("LocalScript", "TrafikCiz", "TrafikCiz.client.luau")))
)
(BURA / "yaris.rbxlx").write_text(f'<roblox version="4">\n{govde}</roblox>\n', encoding="utf-8")
print("cizgi", len(VeriCizgi), "arazi", len(VeriArazi), "karakter; hucre",
      int((uzak[:-1, :-1] < ARAZI_UZAK).sum()), "; yer dosyasi", (BURA / "yaris.rbxlx").stat().st_size)
