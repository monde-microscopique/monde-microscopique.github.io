#!/usr/bin/env python3
"""Glace Ih et eau liquide pour la scène « flocon » (surprise de Noël du 24.12.2026).

Écrit scenes/flocon/glace.json :
  - coin : un coin de glace de 120° (bout d'une branche du flocon), vu de dessus ;
  - cube_glace et cube_liquide : deux cubes de 2 nm de côté, pour compter les molécules.

Glace Ih (hexagonale), maille vers 0 °C : a = 452,4 pm, c = 736,6 pm, 4 molécules par maille, soit
30,6 molécules par nm³ et 0,917 g/cm³. Oxygènes aux positions idéales (tétraèdres réguliers, O–O 276 pm).
Hydrogènes (règles de la glace) : chaque O porte 2 H, chaque liaison O···O porte exactement 1 H. On les place
au hasard en respectant ces règles : dans une super-maille périodique, chaque O a 4 voisins ; on oriente les
liaisons le long d'un circuit qui passe une fois par chacune (circuit d'Euler) : chaque O a alors exactement
2 liaisons sortantes, qui portent ses 2 H. H sur la droite O···O, à 100 pm de son O.
Eau liquide à 0 °C : 0,9998 g/cm³, soit 33,4 molécules par nm³ ; positions tirées au hasard (deux O jamais à
moins de 250 pm), orientations au hasard.

Usage : python3 outils/glace.py
"""
import json
import math
import random
from pathlib import Path

import numpy as np

RACINE = Path(__file__).resolve().parent.parent
A, C = 452.4, 736.6          # pm
Z = 1 / 16                   # position des O le long de c (idéale)
OH = 100.0                   # pm
N1, N2, N3 = 22, 22, 4       # super-maille (périodique)
RNG = random.Random(2412)

a1 = np.array([A, 0.0, 0.0])
a2 = np.array([-A / 2, A * math.sqrt(3) / 2, 0.0])
a3 = np.array([0.0, 0.0, C])
BASE = [(1 / 3, 2 / 3, Z), (1 / 3, 2 / 3, 0.5 - Z), (2 / 3, 1 / 3, 0.5 + Z), (2 / 3, 1 / 3, 1 - Z)]


def cart(i, j, k, s):
    f = BASE[s]
    return (i + f[0]) * a1 + (j + f[1]) * a2 + (k + f[2]) * a3


# Voisins de chaque site de la maille : décalages (di, dj, dk, s') trouvés une fois sur quelques mailles.
DECALAGES = []
for s in range(4):
    p = cart(0, 0, 0, s)
    v = []
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            for dk in (-1, 0, 1):
                for t in range(4):
                    d = np.linalg.norm(cart(di, dj, dk, t) - p)
                    if 1 < d < 300:
                        v.append((di, dj, dk, t, d))
    assert len(v) == 4, (s, len(v))
    DECALAGES.append(v)

N = 4 * N1 * N2 * N3
idx = lambda i, j, k, s: ((i % N1) * N2 * N3 + (j % N2) * N3 + (k % N3)) * 4 + s
sites = [(i, j, k, s) for i in range(N1) for j in range(N2) for k in range(N3) for s in range(4)]
assert all(idx(*q) == n for n, q in enumerate(sites))

# Arêtes (non orientées), chacune une fois.
aretes = {}
for n, (i, j, k, s) in enumerate(sites):
    for di, dj, dk, t, _ in DECALAGES[s]:
        m = idx(i + di, j + dj, k + dk, t)
        cle = (min(n, m), max(n, m))
        aretes.setdefault(cle, (n, (di, dj, dk, t)))
liste = list(aretes.keys())
adj = [[] for _ in range(N)]
for e, (u, v) in enumerate(liste):
    adj[u].append(e)
    adj[v].append(e)
assert all(len(a) == 4 for a in adj)
for a in adj:
    RNG.shuffle(a)

# Circuit d'Euler (Hierholzer) : chaque arête prise dans le sens du parcours ; donneur = sommet de départ.
utilise = [False] * len(liste)
donneur = [None] * len(liste)
ptr = [0] * N
pile = [0]
while pile:
    v = pile[-1]
    while ptr[v] < 4 and utilise[adj[v][ptr[v]]]:
        ptr[v] += 1
    if ptr[v] == 4:
        pile.pop()
        continue
    e = adj[v][ptr[v]]
    utilise[e] = True
    u, w = liste[e]
    autre = w if v == u else u
    donneur[e] = v
    pile.append(autre)
assert all(utilise)
sortants = [[] for _ in range(N)]
for e, (u, v) in enumerate(liste):
    d = donneur[e]
    sortants[d].append(v if d == u else u)
assert all(len(x) == 2 for x in sortants), "règles de la glace"


def voisin_image(n, m):
    """Position (non repliée) du voisin m de n, vu depuis n."""
    i, j, k, s = sites[n]
    for di, dj, dk, t, _ in DECALAGES[s]:
        if idx(i + di, j + dj, k + dk, t) == m:
            return cart(i + di, j + dj, k + dk, t), (i + di, j + dj, k + dk, t)
    raise ValueError


def molecule(n):
    p = cart(*sites[n])
    hs = []
    for m in sortants[n]:
        q, _ = voisin_image(n, m)
        u = (q - p) / np.linalg.norm(q - p)
        hs.append(p + OH * u)
    return p, hs


# ---- coin de 120° : pointe vers +x, faces {10-10} de normales à ±30°, vu de dessus (z vers le haut).
n1 = np.array([math.cos(math.radians(30)), math.sin(math.radians(30)), 0.0])
n2 = np.array([math.cos(math.radians(-30)), math.sin(math.radians(-30)), 0.0])
RAYON, EPAISSEUR = 3700.0, 1300.0
centre_sm = 0.5 * (N1 * a1 + N2 * a2)
# Pointe : juste au-delà d'une colonne d'oxygènes, près du milieu de la super-maille ; haut : une couche du dessus.
k_haut = N3 - 1
z_haut = cart(0, 0, k_haut, 2)[2] + 1  # couche « 0,5 + Z » de la maille du haut
candidats = [n for n, q in enumerate(sites) if abs(cart(*q)[2] - (z_haut - 1)) < 1]
pointe0 = min(candidats, key=lambda n: np.linalg.norm(cart(*sites[n])[:2] - centre_sm[:2] - np.array([1800.0, 0.0])))
P = cart(*sites[pointe0])
pointe = np.array([P[0] + 40.0, P[1], z_haut])


def dans_coin(p):
    d = p - pointe
    return d @ n1 <= 1e-6 and d @ n2 <= 1e-6 and math.hypot(d[0], d[1]) <= RAYON and -EPAISSEUR <= d[2] <= 0.5


choisis = [n for n in range(N) if dans_coin(cart(*sites[n]))]
pos_index = {n: k for k, n in enumerate(choisis)}
coin_O, coin_H, ponts, voisins = [], [], [], []
for k, n in enumerate(choisis):
    p, hs = molecule(n)
    coin_O.append(p - pointe)
    coin_H.extend([h - pointe for h in hs])
    for h_rang, m in enumerate(sortants[n]):
        if m in pos_index:
            ponts.append([2 * k + h_rang, pos_index[m]])
    vs = []
    i, j, kk, s = sites[n]
    for di, dj, dk, t, _ in DECALAGES[s]:
        m = idx(i + di, j + dj, kk + dk, t)
        if m in pos_index:
            vs.append(pos_index[m])
    voisins.append(vs)
# Contrôle : la région ne touche pas les bords de la super-maille (pas de repli).
for n in choisis:
    i, j, k, s = sites[n]
    for di, dj, dk, t, _ in DECALAGES[s]:
        ii, jj, kk2 = i + di, j + dj, k + dk
        m = idx(ii, jj, kk2, t)
        if m in pos_index:
            assert 0 <= ii < N1 and 0 <= jj < N2 and 0 <= kk2 < N3, "le coin touche le bord de la super-maille"


# ---- cube de glace de 2 nm : on cherche un placement qui contient 245 molécules (30,64 × 8 = 245,1).
COTE = 2000.0
tous = np.array([cart(*q) for q in sites])
cible_glace = 245
meilleur = None
for ox in np.linspace(0, A, 9):
    for oy in np.linspace(0, A, 9):
        for oz in np.linspace(0, C / 2, 5):
            o = centre_sm + np.array([ox - COTE / 2, oy - COTE / 2, 0]) + np.array([0, 0, 200 + oz])
            dedans = np.all((tous >= o) & (tous < o + COTE), axis=1)
            nb = int(dedans.sum())
            if nb == cible_glace:
                meilleur = (o, np.nonzero(dedans)[0])
                break
        if meilleur:
            break
    if meilleur:
        break
assert meilleur, "aucun placement à 245 molécules"
o, ids = meilleur
cube_g_O, cube_g_H = [], []
for n in ids:
    p, hs = molecule(int(n))
    cube_g_O.append(p - o - COTE / 2)
    cube_g_H.extend([h - o - COTE / 2 for h in hs])

# ---- cube d'eau liquide de 2 nm : 33,43 × 8 = 267 molécules, bords périodiques pour la distance minimale.
n_liq = round(0.99984 / 18.015 * 6.02214076e23 / 1e21 * 8)
DMIN = 250.0
liq = []
essais = 0
while len(liq) < n_liq:
    essais += 1
    assert essais < 2_000_000
    q = np.array([RNG.random() * COTE for _ in range(3)])
    ok = True
    for r in liq:
        d = q - r
        d -= COTE * np.round(d / COTE)
        if d @ d < DMIN * DMIN:
            ok = False
            break
    if ok:
        liq.append(q)
theta = math.radians(104.5)
cube_l_O, cube_l_H = [], []
for q in liq:
    b = np.array([RNG.gauss(0, 1) for _ in range(3)])
    b /= np.linalg.norm(b)
    t = np.cross(b, [1, 0, 0] if abs(b[0]) < 0.9 else [0, 1, 0])
    t /= np.linalg.norm(t)
    ang = RNG.random() * 2 * math.pi
    t = math.cos(ang) * t + math.sin(ang) * np.cross(b, t)
    p = q - COTE / 2
    cube_l_O.append(p)
    for sgn in (1, -1):
        cube_l_H.append(p + 96.0 * (math.cos(theta / 2) * b + sgn * math.sin(theta / 2) * t))


def r1(x):
    return [round(float(v), 1) for v in x]


densite_glace = 4 / ((math.sqrt(3) / 2) * A * A * C) * 1e9
out = {
    "source": "outils/glace.py (Glace Ih : a = 452,4 pm, c = 736,6 pm ; H placés par circuit d'Euler, règles de la glace ; eau liquide : tirage au hasard à 33,4 molécules par nm³)",
    "maille_pm": {"a": A, "c": C},
    "OH_pm": OH,
    "densite_glace_nm3": round(densite_glace, 2),
    "masse_volumique_glace_g_cm3": round(densite_glace * 18.015 / 602.214076, 4),
    "coin": {
        "rayon_pm": RAYON, "epaisseur_pm": EPAISSEUR,
        "O": [r1(p) for p in coin_O], "H": [r1(h) for h in coin_H],
        "ponts": ponts, "voisins": voisins,
    },
    "cube_glace": {"cote_pm": COTE, "n": len(cube_g_O), "O": [r1(p) for p in cube_g_O], "H": [r1(h) for h in cube_g_H]},
    "cube_liquide": {"cote_pm": COTE, "n": len(cube_l_O), "distance_min_O_pm": DMIN, "O": [r1(p) for p in cube_l_O], "H": [r1(h) for h in cube_l_H]},
}
chemin = RACINE / "scenes/flocon/glace.json"
chemin.parent.mkdir(parents=True, exist_ok=True)
chemin.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"coin : {len(coin_O)} molécules, {len(ponts)} ponts hydrogène ; cube de glace : {len(cube_g_O)} ; "
      f"cube d'eau liquide : {len(cube_l_O)} ; glace {out['masse_volumique_glace_g_cm3']} g/cm³ → {chemin.relative_to(RACINE)}")
