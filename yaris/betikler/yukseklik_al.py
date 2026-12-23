"""AWS Terrain Tiles'tan pist cevresinin yukseklik izgarasini cikarir (veri/yukseklik.npz)."""
import gzip
import json
import math
import urllib.request
from pathlib import Path

import numpy as np

KOK = Path(__file__).resolve().parent.parent
HUCRE, PAY = 20.0, 400.0  # izgara araligi ve pist cevresindeki pay, m
KX, KY = 111320 * math.cos(math.radians(50.36)), 111132  # pist_uret.py ile ayni izdusum

veri = json.loads((KOK / "veri" / "nordschleife.geojson").read_text())
p = veri["properties"]["lap_profile"]
x = [(a[0] - 6.95) * KX for a in p]
y = [(a[1] - 50.36) * KY for a in p]
xs = np.arange(math.floor((min(x) - PAY) / HUCRE), math.ceil((max(x) + PAY) / HUCRE) + 1) * HUCRE
ys = np.arange(math.floor((min(y) - PAY) / HUCRE), math.ceil((max(y) + PAY) / HUCRE) + 1) * HUCRE

karolar = {}
h = np.zeros((len(ys), len(xs)), np.float32)
boylam, enlem = np.meshgrid(xs / KX + 6.95, ys / KY + 50.36)
for d in np.unique(np.floor(boylam).astype(int)):
    ad = f"N50E{d:03d}.hgt.gz"
    ham = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/skadi/N50/{ad}").read()
    karo = np.frombuffer(gzip.decompress(ham), ">i2").reshape(3601, 3601).astype(np.float32)
    m = np.floor(boylam).astype(int) == d
    sut, sat = (boylam[m] - d) * 3600, (51 - enlem[m]) * 3600
    i, j = np.minimum(sat.astype(int), 3599), np.minimum(sut.astype(int), 3599)
    u, v = sat - i, sut - j
    h[m] = (karo[i, j] * (1 - u) * (1 - v) + karo[i + 1, j] * u * (1 - v)
            + karo[i, j + 1] * (1 - u) * v + karo[i + 1, j + 1] * u * v)
np.savez_compressed(KOK / "veri" / "yukseklik.npz", x=xs, y=ys, h=h)
print(len(xs), len(ys), h.min(), h.max())
