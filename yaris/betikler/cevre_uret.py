"""Arazi karolari (parcalar/arazi) ve cevre nesneleri (parcalar/cevre) + yerlesim.json.

Once pist_uret.py ve yukseklik_al.py calismis olmali.
"""
import json
import math
import random
from pathlib import Path

import bpy
import numpy as np

KOK = Path(__file__).resolve().parent.parent
PIST, ARAZI, CEVRE = (KOK / "parcalar" / a for a in ("pist", "arazi", "cevre"))
ARAZI.mkdir(exist_ok=True)
CEVRE.mkdir(exist_ok=True)
KARO = 50          # karo kenari, hucre sayisi (1 km)
KORIDOR = 40.0     # bu uzakliga kadar arazi yolun altinda tutulur, m
GECIS = 100.0      # sonra gercek araziye donus mesafesi, m
AGAC_ARALIK, AGAC_UZAK, AGAC_YAKIN = 22.0, 140.0, 16.0

pist = json.loads((PIST / "pist.json").read_text())
C = np.array(json.loads((PIST / "cizgi.json").read_text())["noktalar"])
N, DS = len(C), pist["ozet"]["uzunluk_m"] / len(C)
veri = np.load(KOK / "veri" / "yukseklik.npz")
xs, ys = veri["x"], veri["y"]
H = veri["h"] - pist["ozet"]["z0_m"]
HUCRE = xs[1] - xs[0]

# --- her izgara noktasi icin: en yakin pist noktasi ve yol altinda kalma siniri ---
uzak = np.full(H.shape, np.inf)
yol_z = np.zeros(H.shape)
tavan = np.full(H.shape, np.inf)
R = KORIDOR + GECIS
for px, py, pz, _, kar in C[::2]:
    i0, i1 = np.searchsorted(xs, [px - R, px + R])
    j0, j1 = np.searchsorted(ys, [py - R, py + R])
    d = np.hypot(xs[i0:i1][None, :] - px, ys[j0:j1][:, None] - py)
    yakin = d < uzak[j0:j1, i0:i1]
    uzak[j0:j1, i0:i1][yakin] = d[yakin]
    yol_z[j0:j1, i0:i1][yakin] = pz
    alt = pz - 0.6 - 1.8 * kar  # Karussell cukuru
    t = tavan[j0:j1, i0:i1]
    t[d < KORIDOR] = np.minimum(t[d < KORIDOR], alt)
w = np.clip((uzak - KORIDOR) / GECIS, 0, 1)
w = w * w * (3 - 2 * w)
Z = np.where(np.isfinite(uzak), (yol_z - 0.6) * (1 - w) + H * w, H)
Z = np.minimum(Z, tavan)


def yukseklik(px, py):
    """Arazi aginin kendisiyle ayni ucgenleme."""
    fx, fy = (px - xs[0]) / HUCRE, (py - ys[0]) / HUCRE
    i, j = int(fx), int(fy)
    u, v = fx - i, fy - j
    a, b, c, d = Z[j, i], Z[j, i + 1], Z[j + 1, i + 1], Z[j + 1, i]
    return a + (b - a) * u + (c - b) * v if u >= v else a + (c - d) * u + (d - a) * v


def yeni_sahne():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def malzeme(ad, renk, **ozellik):
    m = bpy.data.materials.get(ad)
    if m:
        return m
    m = bpy.data.materials.new(ad)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"]
    n.inputs["Base Color"].default_value = (*renk, 1)
    n.inputs["Roughness"].default_value = 0.9
    m.diffuse_color = (*renk, 1)
    for k, v in ozellik.items():
        m[k] = v
    return m


def ag_nesne(ad, kose, yuz, malzemeler, yuz_malzeme=None):
    ag = bpy.data.meshes.new(ad)
    ag.from_pydata(kose, [], yuz)
    for m in malzemeler:
        ag.materials.append(m)
    if yuz_malzeme:
        ag.polygons.foreach_set("material_index", yuz_malzeme)
    ag.update()
    n = bpy.data.objects.new(ad, ag)
    bpy.context.collection.objects.link(n)
    return n


def kaydet(klasor, ad):
    bpy.ops.wm.save_as_mainfile(filepath=str(klasor / f"{ad}.blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(klasor / f"{ad}.glb"), export_format="GLB", export_extras=True)


# --- arazi karolari ---
cim = json.loads((KOK / "fizik.json").read_text())["yuzeyler"]["cim"]
karolar = []
for kj, j0 in enumerate(range(0, len(ys) - 1, KARO)):
    for ki, i0 in enumerate(range(0, len(xs) - 1, KARO)):
        i1, j1 = min(i0 + KARO, len(xs) - 1), min(j0 + KARO, len(ys) - 1)
        yeni_sahne()
        nx, ny = i1 - i0 + 1, j1 - j0 + 1
        bas = (float(xs[i0]), float(ys[j0]), 0.0)
        kose = [(float(xs[i] - bas[0]), float(ys[j] - bas[1]), float(Z[j, i]))
                for j in range(j0, j1 + 1) for i in range(i0, i1 + 1)]
        yuz = []
        for j in range(ny - 1):
            for i in range(nx - 1):
                a = j * nx + i
                yuz += [(a, a + 1, a + nx + 1), (a, a + nx + 1, a + nx)]
        ad = f"arazi-{kj}-{ki}"
        ag_nesne(ad, kose, yuz, [malzeme("orman-zemini", (0.035, 0.09, 0.025), yuzey="cim", **cim)])
        kaydet(ARAZI, ad)
        karolar.append({"dosya": ad, "konum_blender": list(bas)})


# --- cevre modelleri ---
def koni(kose, yuz, ym, r, z0, z1, n, m):
    a = len(kose)
    kose += [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z0) for k in range(n)]
    kose.append((0, 0, z1))
    yuz += [(a + k, a + (k + 1) % n, a + n) for k in range(n)]
    ym += [m] * n


def kutu(kose, yuz, ym, merkez, boyut, m):
    a = len(kose)
    (cx, cy, cz), (bx, by, bz) = merkez, (v / 2 for v in boyut)
    kose += [(cx + sx * bx, cy + sy * by, cz + sz * bz) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        yuz.append(tuple(a + i for i in f))
        ym.append(m)


def model(ad, kur, yazi=None):
    yeni_sahne()
    kose, yuz, ym, mal = [], [], [], []
    kur(kose, yuz, ym, mal)
    nesne = ag_nesne(ad, kose, yuz, mal, ym)
    if yazi:
        metin, boy, yer = yazi
        egri = bpy.data.curves.new("yazi", "FONT")
        egri.body, egri.size, egri.align_x, egri.align_y = metin, boy, "CENTER", "CENTER"
        egri.resolution_u = 2
        t = bpy.data.objects.new(f"{ad}-yazi", egri)
        t.location, t.rotation_euler = yer, (math.radians(90), 0, 0)
        egri.materials.append(malzeme("yazi", (0.9, 0.9, 0.9)))
        bpy.context.collection.objects.link(t)
        bpy.context.view_layer.update()
        if t.dimensions.x > 5.6:  # levhaya sigdir
            egri.size *= 5.6 / t.dimensions.x
        bpy.ops.object.select_all(action="DESELECT")
        t.select_set(True)
        bpy.context.view_layer.objects.active = t
        bpy.ops.object.convert(target="MESH")
        t.parent = nesne
    kaydet(CEVRE, ad)


def ladin(k, y, ym, mal):
    mal += [malzeme("govde", (0.09, 0.045, 0.02)), malzeme("ibre", (0.012, 0.06, 0.025))]
    koni(k, y, ym, 0.35, 0, 5, 6, 0)
    for r, a, b in ((2.8, 2.0, 7.0), (2.2, 4.5, 9.5), (1.5, 7.0, 12.0)):
        koni(k, y, ym, r, a, b, 7, 1)


def kayin(k, y, ym, mal):
    mal += [malzeme("govde", (0.09, 0.045, 0.02)), malzeme("yaprak", (0.05, 0.14, 0.02))]
    koni(k, y, ym, 0.45, 0, 7, 6, 0)
    koni(k, y, ym, 3.4, 6.0, 10.5, 7, 1)
    koni(k, y, ym, 3.4, 6.0, 3.6, 7, 1)


def tribun(k, y, ym, mal):
    mal += [malzeme("beton-acik", (0.4, 0.39, 0.37)), malzeme("koltuk", (0.05, 0.12, 0.35)),
            malzeme("cati", (0.12, 0.13, 0.15))]
    for s in range(6):  # -y yonu piste bakar
        kutu(k, y, ym, (0, s * 1.2, (s + 1) * 0.3), (30, 1.2, (s + 1) * 0.6), 0)
        kutu(k, y, ym, (0, s * 1.2 + 0.2, (s + 1) * 0.6 + 0.2), (29, 0.6, 0.4), 1)
    for x in (-14.7, 0, 14.7):
        kutu(k, y, ym, (x, 7.0, 3.5), (0.35, 0.35, 7), 0)
    kutu(k, y, ym, (0, 3.6, 7.1), (31, 8.4, 0.25), 2)


def kapi(k, y, ym, mal):
    mal += [malzeme("direk", (0.25, 0.26, 0.28)), malzeme("pano", (0.02, 0.02, 0.025))]
    for x in (-7.0, 7.0):
        kutu(k, y, ym, (x, 0, 3.25), (0.4, 0.4, 6.5), 0)
    kutu(k, y, ym, (0, 0, 6.6), (14.4, 0.5, 1.4), 1)


def levha(renk_ad, renk, en, boy, ayak):
    def kur(k, y, ym, mal):
        mal += [malzeme("direk", (0.25, 0.26, 0.28)), malzeme(renk_ad, renk)]
        for x in (-en / 3, en / 3):
            kutu(k, y, ym, (x, 0, ayak / 2), (0.12, 0.12, ayak), 0)
        kutu(k, y, ym, (0, 0, ayak + boy / 2), (en, 0.1, boy), 1)
    return kur


model("agac-ladin", ladin)
model("agac-kayin", kayin)
model("tribun", tribun)
model("start-kapisi", kapi, ("START", 1.0, (0, -0.27, 6.6)))
for m in (150, 100, 50):
    model(f"fren-{m}", levha("sari", (0.75, 0.5, 0.02), 1.4, 1.2, 0.8), (str(m), 0.8, (0, -0.07, 1.4)))
for p in pist["parcalar"]:
    model(f"tabela-{p['dosya']}", levha("yesil", (0.01, 0.12, 0.06), 6.0, 1.4, 1.6), (p["ad"], 0.8, (0, -0.07, 2.3)))


# --- yerlesim ---
def pist_yani(i, yana, donuk="surucu"):
    """Cizginin i noktasinda, yana m solda (+) / sagda (-). Modellerin on yuzu -y."""
    i %= N
    a, b = C[(i - 3) % N], C[(i + 3) % N]
    aci = math.atan2(b[1] - a[1], b[0] - a[0])
    px = C[i][0] - math.sin(aci) * yana
    py = C[i][1] + math.cos(aci) * yana
    if donuk == "surucu":   # gelen surucuye bakar
        don = aci - math.pi / 2
    else:                   # piste bakar
        don = aci if yana > 0 else aci + math.pi
    return [round(float(px), 2), round(float(py), 2), round(float(C[i][2]), 2)], round(don, 4)


yerlesim = []


def koy(model_ad, konum, donus, olcek=1.0):
    yerlesim.append({"model": model_ad, "konum_blender": konum, "donus_z": donus, "olcek": olcek})


koy("start-kapisi", *pist_yani(0, 0))
for s in range(40, 241, 40):
    koy("tribun", *pist_yani(int(s / DS), -14.0, "pist"))
tribunler = [e["konum_blender"][:2] for e in yerlesim if e["model"] == "tribun"]

for p in pist["parcalar"]:
    koy(f"tabela-{p['dosya']}", *pist_yani(int(p["baslangic_m"] / DS) + 10, -8.0))

# fren levhalari: yaricapi 60 m'den dar virajin girisinden onceki duzlukte
keskin = np.abs(C[:, 3]) > 1 / 60
son = -10**9
for i in range(N):
    if keskin[i] and not keskin[i - 1] and (i - son) * DS > 250:
        giris = i
        while abs(C[(giris - 1) % N, 3]) > 1 / 150:
            giris -= 1
        if not any(abs(C[(giris - k) % N, 3]) > 1 / 150 for k in range(1, int(160 / DS))):
            disyan = -8.0 if C[i, 3] > 0 else 8.0
            for m in (150, 100, 50):
                koy(f"fren-{m}", *pist_yani(giris - int(m / DS), disyan))
        son = i


class Izgara:
    def __init__(self, noktalar, k=50.0):
        self.k, self.d = k, {}
        for x, y in noktalar:
            self.d.setdefault((int(x // k), int(y // k)), []).append((x, y))

    def yakinlik(self, x, y, r):
        n, i, j = int(r // self.k) + 1, int(x // self.k), int(y // self.k)
        return min((math.hypot(x - a, y - b) for di in range(-n, n + 1) for dj in range(-n, n + 1)
                    for a, b in self.d.get((i + di, j + dj), ())), default=math.inf)


yol = Izgara(C[:, :2].tolist())
rast = random.Random(1927)  # pistin acilis yili; ayni tohum ayni orman
for gy in np.arange(ys[0] + AGAC_ARALIK, ys[-1] - AGAC_ARALIK, AGAC_ARALIK):
    for gx in np.arange(xs[0] + AGAC_ARALIK, xs[-1] - AGAC_ARALIK, AGAC_ARALIK):
        px = float(gx) + rast.uniform(-7, 7)
        py = float(gy) + rast.uniform(-7, 7)
        d = yol.yakinlik(px, py, AGAC_UZAK)
        if not AGAC_YAKIN < d < AGAC_UZAK or any(math.dist((px, py), t) < 30 for t in tribunler):
            continue
        koy("agac-ladin" if rast.random() < 0.6 else "agac-kayin",
            [round(px, 2), round(py, 2), round(float(yukseklik(px, py)) - 0.2, 2)],
            round(rast.uniform(0, 6.283), 3), round(rast.uniform(0.75, 1.3), 2))

(CEVRE / "yerlesim.json").write_text(json.dumps(
    {"arazi": karolar, "nesneler": yerlesim}, ensure_ascii=False, separators=(",", ":")) + "\n")

# --- denetim: arazi yolun veya kenar seridinin ustune cikiyor mu? ---
en_kotu = -math.inf
for i in range(N):
    for yana in (-9.5, -4.5, 0, 4.5, 9.5):
        (px, py, pz), _ = pist_yani(i, yana)
        cukur = 1.7 * C[i, 4] if abs(yana) >= 4.5 else 0
        en_kotu = max(en_kotu, yukseklik(px, py) - (pz - cukur))
say = {}
for e in yerlesim:
    a = e["model"].split("-")[0]
    say[a] = say.get(a, 0) + 1
print("karo", len(karolar), "yerlesim", say, "arazi-yol en kotu fark m", round(float(en_kotu), 2))
