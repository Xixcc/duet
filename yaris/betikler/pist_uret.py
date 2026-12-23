"""Nordschleife'yi viraj adlarina gore parcalar: her parca icin .blend ve .glb + fizik bilgisi.

    pip install bpy==5.3.1
    python yaris/betikler/pist_uret.py
"""
import json
import math
import unicodedata
from pathlib import Path

import bpy

KOK = Path(__file__).resolve().parent.parent
CIKTI = KOK / "parcalar" / "pist"
ADIM = 2.0            # ornekleme araligi, m
GENISLIK = 9.0        # OSM'de olculmus genislik yok, sabit kabul
KERB, CIM, BARIYER_Y = 1.0, 4.0, 1.0
KERB_YARICAP = 150.0  # bundan keskin virajlara kerb
KARUSEL_ACI = 20.0    # derece; yaklasik deger, olculmedi
G = 9.81

veri = json.loads((KOK / "veri" / "nordschleife.geojson").read_text())
fizik = json.loads((KOK / "fizik.json").read_text())


def xy(p):
    return ((p[0] - 6.95) * 111320 * math.cos(math.radians(50.36)), (p[1] - 50.36) * 111132)


# --- merkez cizgi: esit aralikli, kapali, yumusatilmis ---
ham = [(*xy(p), p[2]) for p in veri["properties"]["lap_profile"]]
s_ham = [0.0]
for a, b in zip(ham, ham[1:]):
    s_ham.append(s_ham[-1] + math.dist(a[:2], b[:2]))
BOY = s_ham[-1]
N = round(BOY / ADIM)
ds = BOY / N

cizgi, j = [], 0
for i in range(N):
    s = i * ds
    while s_ham[j + 1] < s:
        j += 1
    t = (s - s_ham[j]) / (s_ham[j + 1] - s_ham[j] or 1)
    cizgi.append([a + (b - a) * t for a, b in zip(ham[j], ham[j + 1])])


def yumusat(d, sigma_m):
    r = int(3 * sigma_m / ds)
    w = [math.exp(-0.5 * (k * ds / sigma_m) ** 2) for k in range(-r, r + 1)]
    top = sum(w)
    return [sum(w[k + r] * d[(i + k) % N] for k in range(-r, r + 1)) / top for i in range(N)]


X = yumusat([p[0] for p in cizgi], 4)
Y = yumusat([p[1] for p in cizgi], 4)
Z = yumusat([p[2] for p in cizgi], 60)  # arazi verisindeki puruzu alir
z0 = min(Z)


def yon(i, k=3):
    dx, dy = X[(i + k) % N] - X[(i - k) % N], Y[(i + k) % N] - Y[(i - k) % N]
    u = math.hypot(dx, dy)
    return dx / u, dy / u


def egrilik(i, k=5):
    (ax, ay), (bx, by) = yon((i - k) % N), yon((i + k) % N)
    return math.atan2(ax * by - ay * bx, ax * bx + ay * by) / (2 * k * ds)  # + sola


K = [egrilik(i) for i in range(N)]
EGIM = [(Z[(i + 5) % N] - Z[(i - 5) % N]) / (10 * ds) for i in range(N)]

# --- parca sinirlari: ardisik iki virajin ortasi ---
virajlar = []
for f in veri["features"]:
    p = f["properties"]
    if p.get("kind") == "turn":
        q = xy(f["geometry"]["coordinates"])
        i = min(range(N), key=lambda i: math.dist(q, (X[i], Y[i])))
        virajlar.append((int(p["number"]), p["name"], i))
virajlar.sort()
sinir = [0] + [(a[2] + b[2]) // 2 for a, b in zip(virajlar, virajlar[1:])] + [N]

# Karussell: adli noktaya yakin, yaricapi 60 m'den kucuk kesintisiz bolum
merkez = next(v[2] for v in virajlar if v[1] == "Caracciola-Karussell")
merkez = max(range(merkez - 60, merkez + 60), key=lambda i: abs(K[i % N])) % N
a = b = merkez
while abs(K[(a - 1) % N]) > 1 / 60:
    a -= 1
while abs(K[(b + 1) % N]) > 1 / 60:
    b += 1
karusel = {i: min(1.0, (i - a) / 8, (b - i) / 8) for i in range(a, b + 1)}


def kimlik(no, ad):
    ad = ad.replace("ß", "ss").replace("(", "").replace(")", "")
    ad = unicodedata.normalize("NFKD", ad).encode("ascii", "ignore").decode()
    return f"{no:02d}-" + "-".join(ad.lower().replace("-", " ").split())


RENK = {"asfalt": (0.04, 0.04, 0.045), "beton": (0.35, 0.34, 0.31), "kerb_k": (0.5, 0.02, 0.02),
        "kerb_b": (0.8, 0.8, 0.8), "cim": (0.05, 0.17, 0.03), "bariyer": (0.35, 0.37, 0.4)}


def malzeme(ad):
    m = bpy.data.materials.new(ad)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"]
    n.inputs["Base Color"].default_value = (*RENK[ad], 1)
    n.inputs["Roughness"].default_value = 0.85
    m.diffuse_color = (*RENK[ad], 1)
    yuzey = "kerb" if ad.startswith("kerb") else ad
    m["yuzey"] = yuzey
    for anahtar, deger in fizik["yuzeyler"][yuzey].items():
        m[anahtar] = deger  # glTF "extras" olarak disari gider
    return m


def nokta(i, yana, yukari, bas):
    i %= N
    tx, ty = yon(i)
    return (X[i] - ty * yana - bas[0], Y[i] + tx * yana - bas[1], Z[i] + yukari - z0 - bas[2])


def kesit(i):
    """Soldan saga (yana, yukseklik). Karussell'de ic yari egimli."""
    y = GENISLIK / 2
    h = [0.0, 0.0, 0.0]
    if i % N in karusel:
        ic = 1 if K[i % N] > 0 else -1
        d = y * math.tan(math.radians(KARUSEL_ACI)) * max(0.0, karusel[i % N])
        # ic kenar cukurda, orta cizgi ile dis yari yukarida kalir
        h = [-d, 0.0, 0.0] if ic > 0 else [0.0, 0.0, -d]
    return (y, h[0]), (0.0, h[1]), (-y, h[2])


def parca(ad, i0, i1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mal = {k: malzeme(k) for k in RENK}
    bas = (X[i0 % N], Y[i0 % N], Z[i0 % N] - z0)
    kose, yuz, ym = [], [], []
    sira = list(mal)

    def dortgen(p, malz):
        n = len(kose)
        kose.extend(p)
        yuz.append((n, n + 1, n + 2, n + 3))
        ym.append(sira.index(malz))

    for i in range(i0, i1):
        sol0, orta0, sag0 = kesit(i)
        sol1, orta1, sag1 = kesit(i + 1)

        def serit(u0, v0, u1, v1, malz):  # u: sol kenar, v: sag kenar
            dortgen([nokta(i, *u0, bas), nokta(i, *v0, bas), nokta(i + 1, *v1, bas), nokta(i + 1, *u1, bas)], malz)

        ic_sol = i % N in karusel and K[i % N] > 0
        ic_sag = i % N in karusel and K[i % N] <= 0
        serit(sol0, orta0, sol1, orta1, "beton" if ic_sol else "asfalt")
        serit(orta0, sag0, orta1, sag1, "beton" if ic_sag else "asfalt")
        kerbli = abs(K[i % N]) > 1 / KERB_YARICAP
        for isaret, k0, k1 in ((1, sol0, sol1), (-1, sag0, sag1)):
            a0, a1 = (k0[0] + isaret * KERB, k0[1]), (k1[0] + isaret * KERB, k1[1])
            c0, c1 = (a0[0] + isaret * CIM, a0[1]), (a1[0] + isaret * CIM, a1[1])
            t0, t1 = (c0[0], c0[1] + BARIYER_Y), (c1[0], c1[1] + BARIYER_Y)
            km = ("kerb_k" if int(i * ds // 4) % 2 else "kerb_b") if kerbli else "cim"
            for u0, v0, u1, v1, m in ((k0, a0, k1, a1, km), (a0, c0, a1, c1, "cim"), (c0, t0, c1, t1, "bariyer")):
                if isaret > 0:
                    serit(v0, u0, v1, u1, m)
                else:
                    serit(u0, v0, u1, v1, m)

    ag = bpy.data.meshes.new(ad)
    ag.from_pydata(kose, [], yuz)
    for m in mal.values():
        ag.materials.append(m)
    ag.polygons.foreach_set("material_index", ym)
    ag.update()
    nesne = bpy.data.objects.new(ad, ag)
    bpy.context.collection.objects.link(nesne)
    bpy.ops.wm.save_as_mainfile(filepath=str(CIKTI / f"{ad}.blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(CIKTI / f"{ad}.glb"), export_format="GLB", export_extras=True)
    return bas


def tur(kosul):
    """Basit tur hesabi: surtunme dairesi + motor gucu + egim. Yere basma kuvveti ve tumsek yok."""
    a = fizik["ornek_arac"]
    mu = [fizik["yuzeyler"]["asfalt"][f"surtunme_{kosul}"]] * N
    for i in karusel:
        mu[i % N] = fizik["yuzeyler"]["beton"][f"surtunme_{kosul}"]
    yanal = []
    for i in range(N):
        k = abs(K[i])
        bank = math.tan(math.radians(KARUSEL_ACI * max(0, karusel.get(i, 0))))
        pay = (mu[i] + bank) / max(0.2, 1 - mu[i] * bank)
        yanal.append(min(90.0, math.sqrt(G * pay / k)) if k > 1e-6 else 90.0)
    v = yanal[:]

    def kalan(i, hiz):  # viraj alirken boyuna kullanilabilen tutunma
        return mu[i] * G * math.sqrt(max(0.0, 1 - (hiz / yanal[i]) ** 4))

    surukle = 0.5 * a["hava_yogunlugu"] * a["cd_a_m2"] / a["kutle_kg"]
    yuv = fizik["yuzeyler"]["asfalt"]["yuvarlanma_direnci"] * G
    for _ in range(2):
        for i in range(N):  # hizlanma
            j = (i + 1) % N
            u = max(v[i], 5.0)
            itis = min(a["guc_kw"] * 1000 / (a["kutle_kg"] * u), kalan(i, v[i]))
            ivme = itis - surukle * u * u - yuv - G * EGIM[i]
            v[j] = min(v[j], math.sqrt(max(25.0, v[i] ** 2 + 2 * ivme * ds)))
        for i in range(N - 1, -1, -1):  # fren
            j = (i + 1) % N
            yavas = kalan(j, v[j]) + surukle * v[j] ** 2 + yuv + G * EGIM[i]
            v[i] = min(v[i], math.sqrt(v[j] ** 2 + 2 * max(0.5, yavas) * ds))
    return v, sum(2 * ds / (v[i] + v[(i + 1) % N]) for i in range(N))


CIKTI.mkdir(parents=True, exist_ok=True)
# merkez cizgi: arazi/cevre betigi ve oyun (yapay zeka, sira takibi) icin
(CIKTI / "cizgi.json").write_text(json.dumps({
    "sutunlar": ["x", "y", "z", "egrilik", "karusel"], "aralik_m": round(ds, 4),
    "noktalar": [[round(X[i], 2), round(Y[i], 2), round(Z[i] - z0, 2), round(K[i], 5),
                  round(max(0.0, karusel.get(i, 0.0)), 2)] for i in range(N)],
}, separators=(",", ":")) + "\n")
(v_kuru, t_kuru), (v_islak, t_islak) = tur("kuru"), tur("islak")
liste = []
for (no, ad, _), i0, i1 in zip(virajlar, sinir, sinir[1:]):
    kim = kimlik(no, ad)
    bas = parca(kim, i0, i1)
    r = [i % N for i in range(i0, i1)]
    kmax = max(abs(K[i]) for i in r)
    liste.append({
        "dosya": kim, "ad": ad, "baslangic_m": round(i0 * ds), "uzunluk_m": round((i1 - i0) * ds),
        "konum_blender": [round(c, 3) for c in bas],
        "egim_yuzde": {"en_dik_cikis": round(100 * max(0, max(EGIM[i] for i in r)), 1),
                       "en_dik_inis": round(100 * min(0, min(EGIM[i] for i in r)), 1)},
        "en_dar_yaricap_m": round(1 / kmax) if kmax > 1 / 2000 else None,
        "en_dusuk_hiz_kmh": {"kuru": round(3.6 * min(v_kuru[i] for i in r)),
                             "islak": round(3.6 * min(v_islak[i] for i in r))},
    })

ozet = {
    "uzunluk_m": round(N * ds), "z0_m": round(z0, 2), "yukseklik_farki_m": round(max(Z) - min(Z), 1),
    "en_dik_cikis_yuzde": round(100 * max(EGIM), 1), "en_dik_inis_yuzde": round(100 * min(EGIM), 1),
    "ornek_tur_sn": {"kuru": round(t_kuru, 1), "islak": round(t_islak, 1)},
    "en_yuksek_hiz_kmh": round(3.6 * max(v_kuru)),
    "karusel_m": [round(a * ds), round(b * ds)],
}
(CIKTI / "pist.json").write_text(json.dumps({"ozet": ozet, "parcalar": liste}, ensure_ascii=False, indent=1) + "\n")
print(json.dumps(ozet))
