# World 5 - Valley of Thoughts (v2, concept board 02, bottom half).
#
# Executed inside tools/gen-art.py's namespace (all helpers are globals):
#     python3 tools/gen-art.py valley
#
# A soft mist-blue evening valley. At its centre a split standing stone (two
# leaning slabs with carved spirals) holds one white flower in its crack. Paths
# curve away from it into the fog and every one of them bends back to the stone
# (two loops shaped like a figure eight, the stone at the waist). A quiet
# figure sits on a flat rock beside the stone. Below the rock, stone steps lead
# down to a lower terrace path and a small stone bridge over a stream: the
# fourth path, there all along, hidden by low fog until the traveller sits.
# Distant aqueduct, river and village lights; dark framing foliage in front.
#
# THE WALK NETWORK below is the single source of truth: it is painted here and
# exported to layout.json (points.net), where ValleyScene reads it for
# collision, routing, the doubles' routes and loop detection.
#
# Separate sprites (depth-sorted against the characters by the scene):
#   stone.svg   the split standing stone with the flower
#   grove.svg   a few trees between the east loop's outward and return legs
#               (hides the short return segment)
#   pine.svg    one tree in front of the west loop's bend

VALLEY_W = 3300
V_HAZE = '#8f9cc3'      # distance haze (mist blue)
V_FOG = '#dbe3f0'       # fog white-blue
V_FOG_S = '#9aa7c6'     # fog shade
V_SHADOW = '#1d2340'
V_RIM = '#f3cdbf'       # last rose light on the right-hand edges
V_PAL = {
    'trunk': '#2b2c3c', 'trunk_l': '#6a6a84',
    'leaf_dd': '#16232e', 'leaf_d': '#1f3240', 'leaf_m': '#2f4a55', 'leaf_l': '#56727a', 'leaf_h': '#93aeae',
    'rock_dd': '#333a52', 'rock_d': '#4b546d', 'rock_m': '#717b93', 'rock_l': '#a7afc3', 'moss': '#7d8f58',
    'gr_dd': '#142428', 'gr_d': '#21403a', 'gr_m': '#356150', 'gr_l': '#5f8c71', 'gr_h': '#c4cc95',
    'path_d': '#7f6d76', 'path_m': '#b39b98', 'path_l': '#d8c1b2', 'path_h': '#f0dccb',
    'shadow': '#1d2340',
}
V_WATER = ('#24345a', '#3e5482', '#9fb4dc')

# ----------------------------------------------------------------- the walk network
# Loop geometry: a figure eight lying on the ground plane, the split stone at its
# waist. East loop: the outward leg leaves the stone along the near terrace
# (y≈580→552), turns in a small clearing by the stream (e-turn) and comes back along
# the far terrace (y≈500) behind a grove (grove.svg hides most of that return leg),
# dropping down beside the stone. West loop: the entry path itself is the outward leg
# (the returning double walks it back toward the junction); at the junction a branch
# bends up behind a spruce (pine.svg) and returns along the far terrace to the stone's
# other side. Both loops fit in about one screen each side of the stone, so the stone,
# the flower and the seated figure are what the traveller walks back into. The fourth
# path starts from the front of the same clearing (steps down to the lower terrace and
# the bridge) and is only walkable once the fog has opened ('gate': 'open').
# Feet positions in world px. hw = half the walkable thickness (vertical px).
# Tags: 'w-turn' / 'e-turn' are the far ends of the two loops (loop detection),
# 'true' is the fourth path (walkable only once the fog has opened it).
V_STONE = (1290, 554)        # base centre of the split stone (sprite)
V_SEAT = (1366, 606)         # where the traveller sits (on the flat rock)
V_QUIET = (1410, 601)        # the quiet figure (seated on the same rock)
V_ROCK = (1392, 600)         # the flat seat rock (base centre)
V_BRIDGE = (2075, 2225, 652)  # x0, x1, deck y
V_STREAM = [(2236, 466), (2212, 492), (2190, 522), (2200, 556), (2178, 590), (2162, 624), (2150, 660), (2142, 696), (2160, 740)]

V_PLAZAS = [
    {'id': 'hub', 'x': 1322, 'y': 590, 'rx': 192, 'ry': 36, 'tags': ['hub']},
    {'id': 'eturn', 'x': 2008, 'y': 538, 'rx': 80, 'ry': 31, 'tags': ['e-turn']},
    {'id': 'junction', 'x': 650, 'y': 601, 'rx': 58, 'ry': 21, 'tags': []},
]
V_CORRIDORS = [
    {'id': 'entry', 'hw': 17, 'tags': [], 'pts': [(28, 606), (220, 606), (420, 604), (650, 602)]},
    {'id': 'wfront', 'hw': 17, 'tags': ['w-front'], 'pts': [(650, 602), (820, 604), (990, 604), (1150, 598)]},
    {'id': 'wbend', 'hw': 14, 'tags': ['w-turn'], 'pts': [(650, 600), (722, 581), (812, 562), (912, 548), (1020, 540)]},
    {'id': 'wback', 'hw': 14, 'tags': ['w-back'], 'pts': [(1020, 540), (1108, 541), (1196, 557)]},
    {'id': 'eout', 'hw': 15, 'tags': ['e-out'], 'pts': [(1496, 581), (1620, 575), (1760, 569), (1880, 562), (1960, 552)]},
    {'id': 'eback', 'hw': 13, 'tags': ['e-back'], 'pts': [(1978, 511), (1870, 500), (1730, 496), (1590, 504), (1490, 524),
                                                           (1440, 553), (1424, 567)]},
    {'id': 'true', 'hw': 16, 'tags': ['true'], 'gate': 'open',
     'pts': [(1474, 609), (1542, 629), (1628, 646), (1780, 653), (1960, 653), (2075, 652), (2225, 651), (2380, 645),
             (2560, 633), (2760, 617), (2960, 605), (3150, 599), (3290, 597)]},
]


def corridor(cid):
    return next(c for c in V_CORRIDORS if c['id'] == cid)


def pk(y):
    """Perspective scale at feet y (mirrors ValleyScene)."""
    return max(0.7, min(1.12, 1 + (y - 606) * 0.0026))


# --------------------------------------------------------------------------
# elements
# --------------------------------------------------------------------------
def round_tree(svg, x, base, h, rng, P, sun=1, lod=1.0):
    """Broadleaf tree: short trunk, a soft crown of round clumps lit from the sun side."""
    w = h * 0.05
    trunk, _ = bend_line(x, base, rng.uniform(-0.12, 0.12), h * 0.5, rng, bend=0.5, n=6, wob=0.05)
    roots(svg, x, base, w, P['trunk'])
    limb(svg, trunk, w, w * 0.5, P['trunk'], P['trunk_l'] if lod > 0.5 else None, sun, 0.4)
    tx, ty = trunk[-1]
    R = h * rng.uniform(0.3, 0.36)
    cy = ty - R * 0.3
    svg.path(scallop(tx, cy, R, R * 0.78, rng, 16, 0.12), P['leaf_dd'])
    svg.path(scallop(tx + sun * R * 0.12, cy - R * 0.12, R * 0.8, R * 0.6, rng, 14, 0.14), P['leaf_d'])
    svg.path(scallop(tx + sun * R * 0.3, cy - R * 0.3, R * 0.5, R * 0.38, rng, 12, 0.16), P['leaf_m'])
    if lod > 0.4:
        svg.path(scallop(tx + sun * R * 0.45, cy - R * 0.45, R * 0.24, R * 0.18, rng, 10, 0.2), P['leaf_l'], 0.85)
        circles(svg, [(tx + sun * R * rng.uniform(0.2, 0.7), cy - R * rng.uniform(0.2, 0.6), max(1.0, R * 0.03))
                      for _ in range(int(8 * lod))], P['leaf_h'], 0.6)


def spire_pine(svg, x, base, h, rng, P, sun=1, lod=1.0):
    """Tall narrow spruce (the board's dark conifers): drooping tiers with ragged needle edges, lit on the sun side."""
    w = h * 0.24
    svg.path(poly([(x - h * 0.013, base), (x + h * 0.013, base), (x + h * 0.004, base - h), (x - h * 0.004, base - h)]),
             P['trunk'])
    n = max(5, int(11 * (0.45 + 0.55 * lod)))
    dk, md, lt = [], [], []
    for i in range(n):
        t = i / (n - 1)
        y = base - h * (0.1 + 0.88 * t)
        ww = w * (1 - t) ** 0.85 * rng.uniform(0.82, 1.12) + h * 0.018
        hh = h * 0.15 * (1 - 0.45 * t)
        # one tier: a peak at the trunk, the right arm out, a ragged hem back to the left tip
        k = max(3, int(4 + ww / 9 * lod))
        right = [(x + ww * j / k, y - hh * (1 - j / k) * 0.9 + hh * 0.35 * (j / k) ** 2) for j in range(1, k + 1)]
        hem = []
        for j in range(k * 2, -1, -1):
            u = j / (k * 2)
            hx = x - ww + 2 * ww * u
            hy = y + hh * 0.3 * (1 - abs(u - 0.5) * 2) + (hh * rng.uniform(0.15, 0.45) if j % 2 else 0)
            hem.append((hx, hy))
        tier = [(x, y - hh)] + right + hem
        dk.append(poly(tier))
        lit = [(x + sun * ww * 0.08, y - hh * 0.85)] + [(x + sun * ww * u, y - hh * (1 - u) * 0.85 + hh * 0.3 * u * u)
                                                         for u in (0.35, 0.7, 0.95)] + \
              [(x + sun * ww * 0.6, y + hh * 0.05), (x + sun * ww * 0.25, y - hh * 0.2)]
        md.append(poly(lit))
        if lod > 0.55:
            lt.append(poly([(x + sun * ww * 0.3, y - hh * 0.55), (x + sun * ww * 0.8, y - hh * 0.05),
                            (x + sun * ww * 0.5, y - hh * 0.08)]))
    svg.path(''.join(dk), P['leaf_dd'])
    svg.path(''.join(md), P['leaf_d'], 0.9)
    if lt:
        svg.path(''.join(lt), P['leaf_m'], 0.7)


def carved_stone(svg, x, base, s, rng, P):
    """Small upright marker stone with a carved spiral (board: beside the paths)."""
    h, w = 38 * s, 20 * s
    svg.ellipse(x + 3 * s, base + 1, w * 0.9, 3.5 * s, P['shadow'], 0.35)
    pts = [(x - w * 0.5, base + 1), (x - w * 0.54, base - h * 0.55), (x - w * 0.36, base - h * 0.94),
           (x + w * 0.05, base - h * 1.02), (x + w * 0.42, base - h * 0.86), (x + w * 0.52, base - h * 0.4),
           (x + w * 0.5, base + 1)]
    svg.path(smooth_closed(pts, 0.8), P['rock_d'])
    lit = [(x + w * 0.02, base), (x + w * 0.0, base - h * 0.9), (x + w * 0.38, base - h * 0.82),
           (x + w * 0.48, base - h * 0.4), (x + w * 0.46, base)]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'])
    svg.path(smooth_closed([(x + w * 0.3, base - h * 0.8), (x + w * 0.46, base - h * 0.45), (x + w * 0.4, base - h * 0.1),
                            (x + w * 0.36, base - h * 0.5)], 0.8), V_RIM, 0.35)
    cx, cy = x + w * 0.02, base - h * 0.55
    for r, a in ((w * 0.34, 0.7), (w * 0.2, 0.6), (w * 0.07, 0.6)):
        svg.add('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="%.2f"/>'
                % (f(cx), f(cy), f(r), P['rock_dd'], f(max(0.9, 1.2 * s)), a))
    svg.add('<path d="M%s %sA%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="0.5"/>'
            % (f(cx - w * 0.34), f(cy), f(w * 0.34), f(w * 0.34), f(cx + w * 0.34), f(cy), P['rock_l'], f(max(0.7, 0.8 * s))))
    svg.path(scallop(x - w * 0.1, base - h * 0.97, w * 0.3, h * 0.06, rng, 10, 0.3), P['moss'], 0.9)
    svg.path(tufts_d([(x - w * 0.6, base + 1, 9 * s, 4), (x + w * 0.6, base + 1, 8 * s, 3)], rng), P['gr_d'])


def flat_rock(svg, x, base, w, h, rng, P):
    """The wide low seat rock beside the stone (lit top, mossy flanks)."""
    svg.ellipse(x + 6, base + 2, w * 0.6, 7, P['shadow'], 0.45)
    top = base - h
    pts = [(x - w * 0.5, base), (x - w * 0.53, top + h * 0.45), (x - w * 0.42, top + 3), (x - w * 0.12, top - 1),
           (x + w * 0.22, top), (x + w * 0.46, top + 4), (x + w * 0.54, top + h * 0.5), (x + w * 0.5, base + 1)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    # facets of the front face
    svg.path(smooth_closed([(x - w * 0.2, top + h * 0.45), (x + w * 0.1, top + h * 0.5), (x + w * 0.3, base - 2),
                            (x - w * 0.1, base - 1)], 0.8), P['rock_dd'], 0.45)
    svg.path(smooth_closed([(x - w * 0.44, top + 4), (x - w * 0.1, top + 1), (x + w * 0.3, top + 2), (x + w * 0.46, top + 5),
                            (x + w * 0.24, top + 10), (x - w * 0.34, top + 10)], 0.85), P['rock_m'])
    svg.path(smooth_closed([(x - w * 0.1, top + 2), (x + w * 0.28, top + 2.5), (x + w * 0.42, top + 5),
                            (x + w * 0.2, top + 6)], 0.85), P['rock_l'], 0.7)
    svg.path(smooth_closed([(x + w * 0.38, top + 5), (x + w * 0.52, top + h * 0.45), (x + w * 0.48, base - 3),
                            (x + w * 0.44, top + h * 0.5)], 0.8), V_RIM, 0.3)
    svg.path(scallop(x - w * 0.36, top + h * 0.75, w * 0.18, 6, rng, 12, 0.3), P['moss'], 0.9)
    svg.path(scallop(x + w * 0.3, base - 3, w * 0.16, 5, rng, 10, 0.3), P['moss'], 0.8)
    svg.path(tufts_d([(x - w * 0.52, base + 2, 12, 4), (x + w * 0.52, base + 3, 13, 4), (x, base + 3, 10, 3)], rng),
             P['gr_d'])


def stone_steps(svg, pts, P, rng):
    """A few flat stone slabs descending along the first part of the fourth path."""
    for i, (x, y) in enumerate(pts):
        w = 54 + i * 4
        h = 9 + i
        svg.ellipse(x + 2, y + h * 0.7, w * 0.55, h * 0.5, P['shadow'], 0.35)
        sl = [(x - w * 0.5, y + h * 0.5), (x - w * 0.46, y - h * 0.3), (x + w * 0.44, y - h * 0.34), (x + w * 0.5, y + h * 0.45)]
        svg.path(smooth_closed(sl, 0.5), P['rock_d'])
        svg.path(smooth_closed([(x - w * 0.44, y - h * 0.25), (x + w * 0.42, y - h * 0.3), (x + w * 0.38, y + h * 0.02),
                                (x - w * 0.4, y + h * 0.05)], 0.5), P['rock_m'])
        svg.path(smooth_closed([(x - w * 0.1, y - h * 0.22), (x + w * 0.36, y - h * 0.26), (x + w * 0.3, y - h * 0.08)], 0.5),
                 P['rock_l'], 0.6)
        svg.path(tufts_d([(x - w * 0.5, y + h * 0.5, 9, 3), (x + w * 0.5, y + h * 0.5, 8, 3)], rng), P['gr_d'])


def stone_bridge(s, br, P, rng):
    """A small arched bridge seen from the side the stream flows toward: a deck the path crosses,
    a coursed stone face with voussoirs round the arch, water pouring out from under it."""
    bx0, bx1, by = br
    cx = (bx0 + bx1) / 2
    st = toward(P, '#8f93a8', 0.12)
    half = (bx1 - bx0) / 2 + 30
    far = lambda x: by - 16 - 5 * (1 - ((x - cx) / half) ** 2)       # far parapet
    front = lambda x: by + 11 - 3 * (1 - ((x - cx) / half) ** 2)     # near edge of the deck
    xs = [cx - half + i * 2 * half / 20 for i in range(21)]
    base = by + 46
    body = [(x, far(x)) for x in xs] + [(cx + half + 8, base), (cx - half - 8, base)]
    s.path(smooth_closed(body, 0.4), st['rock_d'])
    # far parapet (low wall behind the walker), its lit top
    s.path(smooth_closed(taper([(x, far(x)) for x in xs], 8, 8), 0.6), st['rock_m'])
    s.path(smooth_closed(taper([(x, far(x) - 3) for x in xs], 2, 2), 0.6), V_RIM, 0.3)
    # the deck surface the path crosses
    deck = [(x, far(x) + 5) for x in xs] + [(x, front(x)) for x in xs[::-1]]
    s.path(smooth_closed(deck, 0.4), mix(P['path_m'], '#9a9cb0', 0.25))
    s.path(smooth_closed([(x, far(x) + 7) for x in xs] + [(x, (far(x) + front(x)) / 2) for x in xs[::-1]], 0.4), P['path_l'], 0.35)
    # the face below the near edge: coursed blocks around the arch opening
    ar = 38
    ay = base
    s.rect(cx - half - 4, front(cx) + 1, 2 * half + 8, 5, st['rock_m'])
    rows = []
    y = front(cx) + 7
    while y < base - 3:
        x = cx - half - 6 + rng.uniform(0, 10)
        while x < cx + half + 4:
            w = rng.uniform(13, 22)
            inside = ((x + w / 2 - cx) / (ar + 10)) ** 2 + ((y + 3 - ay) / ((ar + 10) * 0.8)) ** 2 < 1
            if not inside:
                rows.append((x, y, w - 2, 5.4))
            x += w
        y += 7
    for x, yy, w, h in rows:
        s.rect(x, yy, w, h, st['rock_m'], rng.uniform(0.3, 0.55))
        s.rect(x, yy, w, 1.4, st['rock_l'], 0.3)
    s.path('M%s %s A%s %s 0 0 1 %s %s Z' % (f(cx - ar), f(ay), f(ar), f(ar * 0.78), f(cx + ar), f(ay)), '#0e1428')
    s.path('M%s %s A%s %s 0 0 1 %s %s Z' % (f(cx - ar + 8), f(ay), f(ar - 8), f(12), f(cx + ar - 8), f(ay)), V_WATER[1], 0.85)
    for i in range(13):
        a0 = math.pi + i * math.pi / 13
        a1 = a0 + math.pi / 13 * 0.86
        r0, r1 = ar + 1, ar + 10
        pts = [(cx + math.cos(a0) * r0, ay + math.sin(a0) * r0 * 0.78), (cx + math.cos(a0) * r1, ay + math.sin(a0) * r1 * 0.8),
               (cx + math.cos(a1) * r1, ay + math.sin(a1) * r1 * 0.8), (cx + math.cos(a1) * r0, ay + math.sin(a1) * r0 * 0.78)]
        s.path(poly(pts), st['rock_m'] if i % 2 else mix(st['rock_m'], st['rock_l'], 0.3), 0.92)
    # the water pouring out under the arch, a little foam
    g = s.lin([(0, '#e9eff9', 0.85), (1, '#e9eff9', 0)], 0, ay - 4, 0, ay + 24, user=True)
    s.path(poly([(cx - 26, ay - 4), (cx + 26, ay - 4), (cx + 36, ay + 24), (cx - 34, ay + 24)]), g)
    # moss and grass
    for _ in range(3):
        mx = rng.uniform(bx0, bx1)
        moss_clump(s, mx, far(mx) - 1, rng.uniform(8, 14), 3.5, rng)
    moss_clump(s, cx - half + 6, base - 14, 14, 8, rng)
    moss_clump(s, cx + half - 4, base - 18, 12, 7, rng)
    s.path(tufts_d([(cx - half - 8, base, 14, 6), (cx + half + 8, base, 12, 6)], rng), P['gr_d'])


def signpost(svg, x, base, s, P, rng):
    """Weathered wooden signpost: two blank arms carved with small spirals."""
    wood_d, wood, wood_l = '#3a2f33', '#5c4a4a', '#86706a'
    svg.ellipse(x + 4 * s, base + 1, 16 * s, 3 * s, P['shadow'], 0.4)
    svg.path(poly([(x - 4 * s, base), (x + 4 * s, base), (x + 3.4 * s, base - 96 * s), (x - 3.4 * s, base - 96 * s)]), wood_d)
    svg.path(poly([(x + 0.5 * s, base), (x + 4 * s, base), (x + 3.4 * s, base - 96 * s), (x + 0.5 * s, base - 96 * s)]), wood,
             0.9)
    for (ay, dirn, L) in ((base - 86 * s, 1, 46), (base - 66 * s, -1, 40)):
        x0 = x - dirn * 6 * s
        x1 = x + dirn * L * s
        tip = x1 + dirn * 8 * s
        arm = [(x0, ay - 6 * s), (x1, ay - 6 * s), (tip, ay), (x1, ay + 6 * s), (x0, ay + 6 * s)]
        svg.path(poly(arm), wood_d)
        svg.path(poly([(x0, ay - 6 * s), (x1, ay - 6 * s), (tip, ay), (x1, ay - 1 * s), (x0, ay - 1 * s)]), wood, 0.9)
        svg.path(poly([(x0, ay - 6 * s), (x1, ay - 6 * s), (x1 + dirn * 2 * s, ay - 4.6 * s), (x0, ay - 4.6 * s)]), wood_l, 0.6)
        cx = (x0 + x1) / 2
        svg.add('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="0.8"/>'
                % (f(cx), f(ay), f(3.6 * s), wood_d, f(0.9 * s)))
        svg.add('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="0.8"/>'
                % (f(cx), f(ay), f(1.5 * s), wood_d, f(0.8 * s)))
    svg.path(scallop(x - 2 * s, base - 96 * s, 5 * s, 2 * s, rng, 8, 0.3), P['moss'], 0.8)
    svg.path(tufts_d([(x - 6 * s, base + 1, 12 * s, 5), (x + 7 * s, base + 1, 10 * s, 4)], rng), P['gr_d'])


def aqueduct(svg, x0, x1, top, base, n, P, rng, rim=0.0):
    """A long ruined aqueduct: a deck on tall arches, the arches open onto the fog behind."""
    span = (x1 - x0) / n
    d = ['M%s %s' % (f(x0), f(base)), 'L%s %s' % (f(x0), f(top)), 'L%s %s' % (f(x1), f(top)), 'L%s %s' % (f(x1), f(base))]
    for i in range(n - 1, -1, -1):
        ax0 = x0 + span * i + span * 0.16
        ax1 = x0 + span * (i + 1) - span * 0.16
        spring = top + (base - top) * 0.42
        r = (ax1 - ax0) / 2
        d.append('L%s %s' % (f(ax1), f(base)))
        d.append('L%s %s' % (f(ax1), f(spring)))
        d.append('A%s %s 0 0 0 %s %s' % (f(r), f(r * 1.05), f(ax0), f(spring)))
        d.append('L%s %s' % (f(ax0), f(base)))
    d.append('Z')
    svg.path(''.join(d), P['rock_d'])
    # deck lip and lit right faces of the piers
    svg.rect(x0 - 2, top - 3, x1 - x0 + 4, 5, P['rock_m'])
    for i in range(n + 1):
        px = x0 + span * i
        svg.rect(px + span * 0.1, top + 4, max(1.5, span * 0.05), (base - top) * 0.9, P['rock_m'], 0.5)
    if rim:
        svg.rect(x0 - 2, top - 3, x1 - x0 + 4, 2, V_RIM, rim)
    # broken end
    svg.path(poly([(x1, top - 3), (x1 + span * 0.3, top + 4), (x1 + span * 0.1, top + 14), (x1, top + 12)]), P['rock_d'])


def water_band(svg, pts, w0, w1, rng):
    dk, md, lt = V_WATER
    c = curve_pts(pts, 40)
    svg.path(smooth_closed(taper(c, w0 * 1.25, w1 * 1.2), 0.9), '#1a2440', 0.7)
    svg.path(smooth_closed(taper(c, w0, w1), 0.9), svg.lin([(0, md), (1, dk)], 0, pts[0][1], 0, pts[-1][1], user=True))
    hl = []
    for i in range(2, len(c) - 1, 2):
        x, y = c[i]
        t = i / len(c)
        ww = (w0 + (w1 - w0) * t) * 0.35
        hl.append((x + rng.uniform(-ww, ww), y, ww * rng.uniform(0.3, 0.8), max(0.8, 1.2 + 2 * t)))
    ellipses(svg, hl, lt, 0.45)


def curve_pts(pts, n=24):
    """Catmull-Rom resample of a polyline."""
    out = []
    m = len(pts)
    for i in range(m - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, m - 1)]
        steps = max(2, n // (m - 1))
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def fog_bank(svg, cx, cy, w, h, rng, a=0.7, n=None, col=None, shade=None):
    cloud(svg, cx, cy, w, h, rng, col or V_FOG, shade or V_FOG_S, a, n=n, sun=1, flat=0.42)


# --------------------------------------------------------------------------
# sky
# --------------------------------------------------------------------------
def valley_sky():
    s = Svg(VW, VH)
    rng = random.Random('valley-sky-v4')
    # a high viewpoint: the horizon sits high, the dusk glow low behind the far ranges
    s.rect(0, 0, VW, VH, s.lin([(0, '#161d3b'), (0.16, '#232b55'), (0.28, '#3c4479'), (0.36, '#6a609a'),
                                 (0.42, '#a47fae'), (0.47, '#c597b4'), (0.55, '#9d8fb8'), (1, '#8e98c0')]))
    s.ellipse(900, 300, 900, 120, glow_grad(s, '#e7a9c0', 0.55))
    s.ellipse(1000, 290, 380, 50, glow_grad(s, '#f7d0cf', 0.5))
    for c in [(240, 120, 520, 12, '#8484b6', '#262e58', 0.35), (760, 74, 420, 10, '#918cc0', '#26305c', 0.3),
              (980, 210, 560, 14, '#d8a6c2', '#4b5186', 0.5), (500, 236, 460, 11, '#c2a0c4', '#545a92', 0.42),
              (1180, 160, 300, 10, '#c9a2c0', '#3c4478', 0.38), (90, 200, 300, 9, '#9a96c2', '#3a4272', 0.3)]:
        cloud(s, *c[:4], rng, c[4], c[5], c[6], sun=1, flat=0.34)
    stars = [(80, 40, 1.5), (210, 92, 1.0), (380, 34, 1.2), (612, 58, 0.9), (830, 30, 1.3), (1010, 70, 1.0),
             (1120, 38, 1.4), (1236, 104, 1.0), (472, 136, 0.8), (700, 150, 0.7), (1060, 130, 0.8), (150, 170, 0.7),
             (930, 110, 0.6), (330, 180, 0.6)]
    for x, y, rr in stars:
        s.circle(x, y, rr * 5, glow_grad(s, '#dfe8ff', 0.3))
        s.circle(x, y, rr, '#f4f6ff')
    return s


def jag_ridge(nz, base, peaks, rough=1.0):
    """A rugged ridge line: sharp peaks with concave flanks, plus fine jagged noise."""
    def y(x):
        v = base - 14 * (0.5 + 0.5 * nz.fbm(x / 110))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                # a little asymmetry: steeper on the shaded (left) side
                u = abs(t) * (1.15 if t < 0 else 0.92)
                v = min(v, base - ph * max(0.0, 1 - u) ** 1.6 * (1 + 0.08 * nz(x / 20 + px)))
        return v + rough * (5 * nz(x / 8) + 2.5 * nz(x / 3 + 50))
    return y


def cliff(svg, x, top, bottom, w, rng, P, sun=1, lod=1.0, cap=True):
    """A sheer cliff rising out of the fog: flat-ish grassy top, vertical striations, lit right face."""
    pts = []
    n = 7
    for i in range(n + 1):
        t = i / n
        pts.append((x - w / 2 + rng.uniform(-0.04, 0.04) * w - w * 0.06 * t, top + (bottom - top) * t))
    topl = [(x - w / 2 + w * 0.06, top - rng.uniform(2, 8)), (x - w * 0.15, top - rng.uniform(4, 12)),
            (x + w * 0.2, top - rng.uniform(2, 10)), (x + w / 2 - w * 0.05, top - rng.uniform(0, 6))]
    right = [(x + w / 2 + rng.uniform(-0.04, 0.04) * w + w * 0.05 * (i / n), top + (bottom - top) * (i / n)) for i in range(n + 1)]
    outline = pts[::-1] + topl + right
    svg.path(smooth_closed(outline, 0.4), P['rock_d'])
    lit = [(x + w * 0.08, top + 4)] + right + [(x + w * 0.1, bottom)]
    svg.path(smooth_closed(lit, 0.4), P['rock_m'], 0.75)
    if lod > 0.3:
        d = []
        for _ in range(int(4 + w / 18)):
            sx = rng.uniform(x - w * 0.42, x + w * 0.42)
            sy = rng.uniform(top + 10, top + (bottom - top) * 0.4)
            L = rng.uniform(0.3, 0.7) * (bottom - top)
            d.append(poly([(sx, sy), (sx + 1.6, sy), (sx + rng.uniform(-3, 3) + 1, sy + L), (sx + rng.uniform(-3, 3), sy + L)]))
        svg.path(''.join(d), P['rock_dd'], 0.45)
        ld = []
        for _ in range(int(2 + w / 40)):
            ly = rng.uniform(top + 14, bottom - 20)
            lx = rng.uniform(x - w * 0.35, x + w * 0.3)
            ld.append(poly([(lx, ly), (lx + rng.uniform(14, 40), ly - 1), (lx + rng.uniform(14, 40), ly + 2), (lx, ly + 2.5)]))
        svg.path(''.join(ld), P['rock_l'], 0.4)
    svg.path(smooth_closed([(x + w / 2 - w * 0.08, top), (x + w / 2 + 2, top + 6), (x + w / 2 + 3, top + (bottom - top) * 0.6),
                            (x + w / 2 - 2, top + (bottom - top) * 0.5)], 0.6), V_RIM, 0.22)
    if cap:
        svg.path(scallop(x, top - 2, w * 0.52, 7, rng, 16, 0.3), P['gr_m'])
        svg.path(scallop(x + sun * w * 0.1, top - 4, w * 0.3, 4, rng, 12, 0.3), P['gr_l'], 0.8)


def village(svg, x, top, rng, P, s=1.0):
    """The far village on its cliff: towers, roofs and warm windows (the only warm lights in the valley)."""
    dark = P['rock_dd']
    win = []
    for i, (dx, w, h, roof) in enumerate([(-60, 22, 54, 'cone'), (-30, 34, 30, 'gable'), (2, 26, 40, 'gable'),
                                          (34, 18, 74, 'cone'), (58, 30, 26, 'gable'), (88, 22, 44, 'gable'),
                                          (-92, 26, 22, 'gable')]):
        bx = x + dx * s
        bw, bh = w * s, h * s
        svg.rect(bx - bw / 2, top - bh, bw, bh + 6, dark)
        svg.rect(bx + bw * 0.1, top - bh, bw * 0.4, bh + 6, P['rock_d'], 0.6)
        if roof == 'cone':
            svg.path(poly([(bx - bw * 0.62, top - bh), (bx, top - bh - bw * 1.1), (bx + bw * 0.62, top - bh)]), dark)
        else:
            svg.path(poly([(bx - bw * 0.6, top - bh), (bx, top - bh - bw * 0.45), (bx + bw * 0.6, top - bh)]), dark)
        for _ in range(rng.randint(1, 3)):
            win.append((bx + rng.uniform(-0.3, 0.3) * bw, top - bh * rng.uniform(0.25, 0.8)))
    for wx, wy in win:
        svg.circle(wx, wy, 9 * s, glow_grad(svg, '#ffb764', 0.45))
        svg.rect(wx - 1.6 * s, wy - 2.2 * s, 3.2 * s, 4.4 * s, '#ffd58e')


def waterfall(svg, x, y0, y1, w, a=0.8):
    g = svg.lin([(0, '#e8eef8', a), (0.7, '#dfe6f4', a * 0.6), (1, '#dfe6f4', 0)], 0, y0, 0, y1, user=True)
    svg.path(poly([(x - w / 2, y0), (x + w / 2, y0), (x + w / 2 + w * 0.3, y1), (x - w / 2 - w * 0.2, y1)]), g)
    svg.path(poly([(x - w * 0.1, y0), (x + w * 0.1, y0), (x + w * 0.15, y1), (x - w * 0.05, y1)]), '#ffffff', a * 0.35)


# --------------------------------------------------------------------------
# build
# --------------------------------------------------------------------------
def build_valley():
    W = VALLEY_W
    out = {'sky': valley_sky()}
    out['far'] = valley_far()
    out['mid'] = valley_mid()
    out['near'] = valley_near()
    out['ground'] = valley_ground()
    out['fore'] = valley_fore()
    write_sprites()

    sx, sy = V_STONE
    layout = {
        'world': 'valley', 'width': W, 'height': VH, 'band': [490, 672],
        'spawn': {'x': 110, 'y': 606}, 'exit': {'x': 3180},
        'tint': {'ambient': '#dfe4f4', 'shadow': V_SHADOW},
        'points': {
            'net': {
                'plazas': V_PLAZAS,
                'corridors': [{'id': c['id'], 'hw': c['hw'], 'tags': c['tags'], 'gate': c.get('gate'),
                               'pts': [{'x': x, 'y': y} for x, y in c['pts']]} for c in V_CORRIDORS],
            },
            'stone': {'x': sx, 'y': sy},
            'seat': {'x': V_SEAT[0], 'y': V_SEAT[1]},
            'quiet': {'x': V_QUIET[0], 'y': V_QUIET[1]},
            'bridge': {'x0': V_BRIDGE[0], 'x1': V_BRIDGE[1], 'y': V_BRIDGE[2]},
            'grove': {'x': 1790, 'y': 543},
            'pine': {'x': 790, 'y': 584},
            'flower': {'x': sx + 1, 'y': sy - 139},
        },
    }
    return out, layout


def mountain_faces(s, R, peaks, base, shade, lit, rng, a_sh=0.5, a_lit=0.4):
    """Shade the left face of each peak, light the right, and draw a few gullies down from the crest."""
    for px, ph, pw in peaks:
        xs = [px - pw + i * 2 * pw / 60 for i in range(61)]
        ax = min(xs, key=R)
        ay = R(ax)
        # shadow face: from the apex down the left flank to the base, back up a spur line
        left = [(x, R(x) + 1) for x in xs if x <= ax]
        spur = [(ax + (px - pw * 0.4 - ax) * t + rng.uniform(-6, 6), ay + (base - ay) * t) for t in (0.25, 0.5, 0.75, 1.0)]
        if len(left) > 2:
            s.path(poly(left + spur[::-1][:0] + [(px - pw * 0.4, base)] + [(left[0][0], base)]), shade, a_sh)
            s.path(poly([(ax, ay + 1)] + spur + [(ax - 2, base)]), shade, a_sh * 0.6)
        right = [(x, R(x) + 1) for x in xs if x >= ax]
        if len(right) > 2:
            s.path(poly([(ax, ay + 1)] + right[:len(right) // 2] + [(ax + pw * 0.25, ay + (base - ay) * 0.6)]), lit, a_lit)
        # gullies
        d = []
        for _ in range(5):
            gx = ax + rng.uniform(-pw * 0.6, pw * 0.6)
            gy = R(gx) + 4
            L = (base - gy) * rng.uniform(0.3, 0.7)
            d.append(poly([(gx, gy), (gx + 1.2, gy), (gx + rng.uniform(-10, 10) + 1, gy + L), (gx + rng.uniform(-10, 10), gy + L)]))
        s.path(''.join(d), shade, 0.35)


def ridge_layer(s, lw, R, col, rim_col, rim_a, step=4, rim_w=2.6):
    """One ridge silhouette with a rose rim on its right-facing slopes (light from the right)."""
    s.path(ridge_d(0, lw, R, VH, step), col)
    segs = []
    x = 0
    while x < lw:
        y0, y1 = R(x), R(x + step)
        if y1 > y0 + 0.3:   # descending to the right: faces the light
            segs.append(poly([(x, y0 + 0.6), (x + step, y1 + 0.6), (x + step, y1 + rim_w), (x, y0 + rim_w)]))
        x += step
    s.path(''.join(segs), rim_col, rim_a)


def valley_far():
    lw = layer_w(VALLEY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('valley-far-v5')
    # layered ranges: far → near, lighter → darker (atmospheric depth), each with a rose rim
    ranges = [
        ('valley-r1', 262, [(160, 120, 200), (520, 90, 180), (860, 140, 220), (1180, 170, 200), (1460, 130, 190)], '#6d6ca4', '#f1c3d0', 0.6, 0.6),
        ('valley-r2', 292, [(40, 80, 160), (330, 110, 190), (700, 90, 170), (1010, 120, 200), (1330, 90, 180)], '#555890', '#e2acc4', 0.55, 0.9),
        ('valley-r3', 322, [(200, 60, 150), (520, 50, 140), (880, 70, 170), (1240, 60, 160)], '#40467a', '#c497bb', 0.5, 1.2),
        ('valley-r4', 350, [(100, 30, 120), (420, 40, 140), (760, 26, 120), (1100, 36, 140), (1420, 30, 120)], '#30365f', '#a183ad', 0.45, 1.4),
    ]
    for seed, base, peaks, col, rim, ra, rough in ranges:
        R = jag_ridge(Noise(seed), base, peaks, rough)
        ridge_layer(s, lw, R, col, rim, ra)
        vband(s, lw, base - 50, base + 20, '#9c98c8', 0, 0.2)
    # the valley floor far below and the river winding into the dusk
    nz = Noise('valley-far-floor')
    H = lambda x: 378 - 8 * (0.5 + 0.5 * nz.fbm(x / 120 + 9))
    s.path(ridge_d(0, lw, H, VH, 10), '#323c64')
    for x in place_along(rng, 10, lw, lambda x: rng.uniform(8, 22)):
        if nz.fbm(x / 70 + 4) > 0.15:
            continue
        spire_pine(s, x, H(x) + 3, rng.uniform(8, 16), rng, toward(V_PAL, '#323c64', 0.6), 1, lod=0.1)
    rv = [(380, 410), (520, 402), (660, 406), (790, 396), (920, 390), (1040, 384), (1180, 378), (1523, 372)]
    c = curve_pts(rv, 40)
    s.path(smooth_closed(taper(c, 3, 13), 0.9), s.lin([(0, '#8d93c4', 0.55), (0.6, '#dcc5dc', 0.92), (1, '#f8d4da', 0.95)],
                                                       380, 0, 1523, 0, user=True))
    vband(s, lw, 380, 450, '#a2a6cf', 0.0, 0.8, extend=VH)
    return s


def valley_mid():
    lw = layer_w(VALLEY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('valley-mid-v4')
    P1 = toward(V_PAL, '#55608e', 0.4)
    P2 = toward(V_PAL, '#4c5684', 0.2)
    # far cliffs across the chasm (hazier)
    for x, top, w in ((60, 352, 160), (300, 372, 120), (520, 362, 140), (760, 380, 110), (1700, 316, 180), (1880, 340, 160)):
        cliff(s, x, top, 470, w, rng, P1, 1, lod=0.5)
        for _ in range(rng.randint(1, 3)):
            spire_pine(s, x + rng.uniform(-0.4, 0.4) * w, top + 2, rng.uniform(24, 44), rng, P1, 1, lod=0.3)
    vband(s, lw, 400, 470, '#b3bbdc', 0, 0.45)
    # the aqueduct across the chasm, waterfalls falling into the fog
    aq = toward(V_PAL, '#7682b0', 0.36)
    cliff(s, 930, 336, 500, 90, rng, P2, 1, lod=0.6)
    cliff(s, 1290, 326, 500, 100, rng, P2, 1, lod=0.6)
    aqueduct(s, 970, 1245, 340, 420, 6, aq, rng, 0.35)
    for x in (1010, 1100, 1205):
        waterfall(s, x, 422, 470, 7, 0.7)
    # the village on the right-hand cliffs, warm windows
    for x, top, w in ((1400, 300, 150), (1560, 272, 170), (1720, 292, 120)):
        cliff(s, x, top, 520, w, rng, P2, 1, lod=0.7)
    village(s, 1470, 302, random.Random('village-a'), P2, 0.6)
    village(s, 1600, 274, random.Random('village-b'), P2, 0.66)
    waterfall(s, 1505, 330, 480, 10, 0.75)
    waterfall(s, 1655, 312, 480, 8, 0.65)
    for x in place_along(rng, 1380, 1800, lambda x: rng.uniform(30, 70)):
        spire_pine(s, x, 292 + rng.uniform(-14, 14) + (20 if x > 1680 else 0), rng.uniform(30, 60), rng, P2, 1, lod=0.4)
    # left-hand cliffs nearer, with pines
    for x, top, w in ((120, 382, 180), (360, 398, 150)):
        cliff(s, x, top, 520, w, rng, P2, 1, lod=0.6)
        for _ in range(3):
            spire_pine(s, x + rng.uniform(-0.4, 0.4) * w, top + 2, rng.uniform(40, 80), rng, P2, 1, lod=0.45)
    # the chasm's fog
    for x in place_along(rng, -60, lw, lambda x: rng.uniform(140, 240)):
        fog_bank(s, x, rng.uniform(440, 466), rng.uniform(300, 460), rng.uniform(30, 50), rng, 0.8)
    for x in place_along(rng, 30, lw, lambda x: rng.uniform(260, 420)):
        fog_bank(s, x, rng.uniform(400, 420), rng.uniform(200, 320), rng.uniform(18, 28), rng, 0.5)
    vband(s, lw, 430, 500, '#d3dcee', 0, 0.8, extend=VH)
    return s


def valley_near():
    lw = layer_w(VALLEY_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('valley-near-v3')
    nz = Noise('valley-near-n3')
    P = toward(V_PAL, '#7f8ab6', 0.2)
    # the plateau's far rim: low rocks and spruces at the edge of the drop
    rim = lambda x: 478 - 10 * nz.fbm(x / 160)
    for x in place_along(rng, -20, lw, lambda x: rng.uniform(50, 160)):
        X = to_world(x, 0.7)
        if 1120 < X < 1480 or X > 2650:   # keep the sky open over the stone and toward the plateau
            continue
        if nz.fbm(x / 260 + 3) > 0.25:
            continue
        r = rng.random()
        if r < 0.6:
            spire_pine(s, x, rim(x) + 6, rng.uniform(110, 210), rng, P, 1, lod=0.7)
        elif r < 0.8:
            round_tree(s, x, rim(x) + 6, rng.uniform(70, 110), rng, P, 1, lod=0.6)
        else:
            boulder(s, x, rim(x) + 8, rng.uniform(40, 80), rng.uniform(22, 40), rng, P, 1)
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(240, 420)):
        fog_bank(s, x, rim(x) + 6, rng.uniform(320, 520), rng.uniform(22, 34), rng, 0.6)
    return s


def paint_corridor(s, c, P, rng, alpha=1.0, edges=True):
    pts = c['pts']
    cp = curve_pts(pts, max(12, len(pts) * 10))
    hw = c['hw']
    w0, w1 = 2 * hw * 1.25, 2 * hw * 1.25
    s.path(smooth_closed(taper(cp, w0 + 10, w1 + 10), 0.9), P['path_d'], 0.3 * alpha)
    s.path(smooth_closed(taper(cp, w0, w1), 0.9), P['path_m'], 0.95 * alpha)
    s.path(smooth_closed(taper([(x, y - hw * 0.2) for x, y in cp], w0 * 0.55, w1 * 0.55), 0.9), P['path_l'], 0.75 * alpha)
    # worn highlights and pebbles
    hl, peb = [], []
    for i in range(0, len(cp) - 1, 2):
        x, y = cp[i]
        if rng.random() < 0.5:
            hl.append((x + rng.uniform(-6, 6), y + rng.uniform(-hw * 0.4, hw * 0.3), rng.uniform(8, 22) * pk(y),
                       rng.uniform(1.2, 2.4) * pk(y)))
        if rng.random() < 0.6:
            peb.append((x + rng.uniform(-8, 8), y + rng.uniform(-hw * 0.9, hw * 0.9), rng.uniform(1.6, 3.4) * pk(y),
                        rng.uniform(1, 1.9) * pk(y)))
    ellipses(s, hl, P['path_h'], 0.4 * alpha)
    ellipses(s, [(x, y + 1, a, b) for x, y, a, b in peb], P['path_d'], 0.8 * alpha)
    ellipses(s, [(x - 0.6, y, a * 0.6, b * 0.5) for x, y, a, b in peb], P['path_l'], 0.7 * alpha)
    if not edges:
        return
    # the verges: grass leaning over both edges, a few stones and pale flowers
    lit, dark, stones, fl = [], [], [], []
    for i in range(1, len(cp) - 1):
        x, y = cp[i]
        k = pk(y)
        for side in (-1, 1):
            if rng.random() < 0.75:
                ey = y + side * hw * 1.2 + rng.uniform(-2, 2)
                (lit if side < 0 else dark).append((x + rng.uniform(-6, 6), ey + (2 if side > 0 else 0), rng.uniform(7, 13) * k, 3))
            if rng.random() < 0.12:
                stones.append((x + rng.uniform(-6, 6), y + side * hw * 1.15, rng.uniform(3, 6) * k, rng.uniform(2, 3.5) * k))
            if rng.random() < 0.25:
                fl.append((x + rng.uniform(-8, 8), y + side * hw * rng.uniform(1.2, 1.9), rng.uniform(1.3, 2.3) * k))
    ellipses(s, [(x, y + 1, a, b) for x, y, a, b in stones], P['rock_d'], 0.9)
    ellipses(s, [(x - 0.8, y - 0.6, a * 0.6, b * 0.55) for x, y, a, b in stones], P['rock_l'], 0.6)
    s.path(tufts_d(dark, rng), P['gr_m'], 0.95)
    s.path(tufts_d(lit, rng), P['gr_l'], 0.9)
    flower_dots(s, fl, '#eef0f6', '#f2dc8c')


def valley_ground():
    W = VALLEY_W
    s = Svg(W, VH)
    rng = random.Random('valley-ground-v2')
    nz = Noise('valley-ground-n2')
    P = V_PAL
    # the ground plane: its back edge rises behind the loops (the back terrace) and falls toward the plateau
    def top(x):
        back = 470 - 10 * smoothstep(500, 900, x) * (1 - smoothstep(2250, 2500, x))
        return back - 6 * nz.fbm(x / 150) + 16 * smoothstep(2500, 3300, x) * 0 + 0
    g = s.lin([(0, mix(P['gr_l'], V_HAZE, 0.4)), (0.1, mix(P['gr_l'], V_HAZE, 0.12)), (0.3, P['gr_m']),
               (0.62, P['gr_d']), (1, P['gr_dd'])], 0, 470, 0, 720, user=True)
    s.path(ridge_d(0, W, top, VH, 24), g)
    # cool shade pools and pale patches of lying mist
    shd = glow_grad(s, '#0f1830', 0.35)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, rng.uniform(690, 720), rng.uniform(180, 300), rng.uniform(26, 40), shd)
    pale = glow_grad(s, '#cfd8ea', 0.35)
    for x in place_along(rng, 60, W, lambda x: rng.uniform(200, 340)):
        s.ellipse(x, rng.uniform(476, 490), rng.uniform(120, 220), rng.uniform(8, 14), pale)

    # grass clumps (lit tops) scattered over the meadow
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(top(x) + 10, 712)
        k = pk(y)
        w = rng.uniform(14, 34) * k
        s.path(scallop(x, y, w, w * 0.32, rng, 10, 0.28), P['gr_d'], 0.85)
        s.path(scallop(x + w * 0.15, y - w * 0.12, w * 0.6, w * 0.16, rng, 9, 0.3), P['gr_l'], 0.55)
    # ---- the back terrace: low shrubs, a few small trees (all behind the back paths)
    for x in place_along(rng, 20, W, lambda x: rng.uniform(70, 160)):
        y = top(x) + rng.uniform(6, 18)
        if 1220 < x < 1380:
            continue
        r = rng.random()
        Pb = toward(P, V_HAZE, 0.22)
        if r < 0.3:
            spire_pine(s, x, y, rng.uniform(60, 110), rng, Pb, 1, lod=0.6)
        elif r < 0.55:
            bush(s, x, y + 4, rng.uniform(40, 80), rng.uniform(18, 30), rng, Pb, 1)
        elif r < 0.7:
            boulder(s, x, y + 4, rng.uniform(26, 50), rng.uniform(14, 26), rng, Pb, 1)
        else:
            s.path(tufts_d([(x, y + 4, rng.uniform(12, 20), 6)], rng), Pb['gr_d'])

    # ---- the stream (flows from a small fall at the back, under the bridge, out of the frame)
    water_band(s, V_STREAM, 8, 66, rng)
    for (x, y) in V_STREAM[1:-1]:
        k = pk(y)
        boulder(s, x - 24 * k - 8, y + 6, 22 * k, 12 * k, rng, P, 1, moss=True)
        boulder(s, x + 26 * k + 8, y + 8, 20 * k, 11 * k, rng, P, 1, moss=False)
        s.path(tufts_d([(x - 30 * k - 10, y + 6, 10 * k, 4), (x + 32 * k + 10, y + 7, 9 * k, 4)], rng), P['gr_l'], 0.8)
    # the spring at the back, among dark rocks
    boulder(s, 2222, 474, 40, 20, rng, P, 1)
    boulder(s, 2262, 476, 30, 16, rng, P, 1, moss=False)
    s.ellipse(2236, 470, 14, 3, '#dfe6f4', 0.6)
    # last light pooling on the ground around the stone (the board's warm path)
    s.ellipse(1340, 600, 420, 70, glow_grad(s, '#f4c9b4', 0.22))
    s.ellipse(1800, 650, 520, 50, glow_grad(s, '#f0c3b0', 0.14))
    # ---- the paths (loops first, then the fourth path, then the hub)
    for c in V_CORRIDORS:
        if c['id'] != 'true':
            paint_corridor(s, c, P, rng)
    for p in V_PLAZAS:
        if p['id'] == 'hub':
            continue
        s.path(blob(p['x'], p['y'], p['rx'] * 1.05, p['ry'] * 1.15, rng, 12, 0.08), P['path_d'], 0.3)
        s.path(blob(p['x'], p['y'], p['rx'] * 0.95, p['ry'] * 1.0, rng, 12, 0.08), P['path_m'], 0.95)
        s.path(blob(p['x'] - 4, p['y'] - 3, p['rx'] * 0.6, p['ry'] * 0.55, rng, 10, 0.1), P['path_l'], 0.6)
    tp = dict(corridor('true'))
    tp['pts'] = tp['pts'] + [(3380, 596)]
    paint_corridor(s, tp, toward(P, '#a99aa0', 0.1), rng)
    # the steps down from the hub (start of the fourth path)
    stone_steps(s, [(1500, 616), (1546, 630), (1594, 642)], P, rng)
    stone_bridge(s, V_BRIDGE, P, random.Random('valley-bridge'))
    signpost(s, 2296, 712, 0.95, P, random.Random('valley-sign'))

    # ---- the hub: trodden ground around the stone, a few flagstones, flowers
    hub = V_PLAZAS[0]
    hx, hy = hub['x'], hub['y']
    s.path(blob(hx, hy + 2, hub['rx'] * 1.08, hub['ry'] * 1.3, rng, 14, 0.06), P['path_d'], 0.3)
    s.path(blob(hx, hy, hub['rx'] * 0.98, hub['ry'] * 1.08, rng, 14, 0.06), P['path_m'], 0.92)
    s.path(blob(hx + 10, hy - 4, hub['rx'] * 0.62, hub['ry'] * 0.6, rng, 12, 0.08), P['path_l'], 0.55)
    fl = []
    for _ in range(14):
        a = rng.uniform(0, TAU)
        r = rng.uniform(0.2, 0.85)
        fx, fy = hx + math.cos(a) * hub['rx'] * r, hy + math.sin(a) * hub['ry'] * r
        fl.append((fx, fy, rng.uniform(10, 22), rng.uniform(3, 5)))
    ellipses(s, fl, P['rock_d'], 0.5)
    ellipses(s, [(x - 1, y - 1, a * 0.8, b * 0.6) for x, y, a, b in fl], P['rock_m'], 0.45)
    # stone foot: moss, grass and white flowers (the stone itself is a sprite)
    stx, sty = V_STONE
    s.ellipse(stx + 10, sty + 2, 92, 10, P['shadow'], 0.45)
    s.path(scallop(stx - 4, sty - 2, 80, 9, rng, 18, 0.35), P['moss'], 0.85)
    s.path(tufts_d([(stx - 70, sty + 2, 16, 6), (stx + 66, sty + 3, 14, 6), (stx - 20, sty + 4, 12, 5)], rng), P['gr_d'])
    flower_dots(s, [(stx + rng.uniform(-90, 90), sty + rng.uniform(-6, 8), rng.uniform(1.4, 2.3)) for _ in range(12)],
                '#eef0f6', '#f2dc8c')
    # the seat rock and the patch of ground around it (revealed as the fog clears)
    rx_, ry_ = V_ROCK
    flower_dots(s, [(rx_ + rng.uniform(-60, 120), ry_ + rng.uniform(26, 44), rng.uniform(1.5, 2.6)) for _ in range(16)],
                '#eef0f6', '#f2dc8c')
    s.path(tufts_d([(rx_ + rng.uniform(-170, 170), ry_ + rng.uniform(8, 44), rng.uniform(8, 14), 4) for _ in range(16)], rng),
           P['gr_l'], 0.8)
    flat_rock(s, rx_, ry_, 120, 20, rng, P)
    # carved marker stones where the paths leave the stone
    carved_stone(s, 1138, 566, 0.85, rng, P)
    carved_stone(s, 1514, 562, 0.9, rng, P)
    carved_stone(s, 1615, 618, 0.95, rng, P)   # beside the steps (seen once the fog opens)
    carved_stone(s, 690, 576, 0.8, rng, P)     # at the west junction
    carved_stone(s, 2046, 576, 0.8, rng, P)    # at the far end of the east loop
    # boulders and shrubs between the loop legs (behind the outward legs)
    for x, y, w, h in ((900, 584, 50, 24), (1000, 582, 38, 18), (1720, 548, 44, 20), (1890, 540, 36, 16)):
        boulder(s, x, y, w, h, rng, P, 1)
    for x, y in ((760, 590), (1060, 584), (1620, 552), (1980, 586)):
        bush(s, x, y, rng.uniform(50, 80), rng.uniform(18, 28), rng, P, 1, flowers='#e6e8f2' if rng.random() < 0.5 else None)
    # the lower terrace bank between the east loop and the fourth path
    bank = [(x, 600 + 22 * smoothstep(1500, 1700, x)) for x in range(1500, 2100, 30)]
    for x, y in bank:
        if rng.random() < 0.55:
            s.path(tufts_d([(x + rng.uniform(-10, 10), y + rng.uniform(12, 20), rng.uniform(10, 16), 5)], rng), P['gr_d'])
    # ---- the plateau ahead: the land opens, a pale crest where the sky begins
    for x in place_along(rng, 2300, W, lambda x: rng.uniform(140, 260)):
        y = rng.uniform(560, 600) - 20 * smoothstep(2500, 3300, x)
        boulder(s, x, y, rng.uniform(26, 50), rng.uniform(14, 24), rng, P, 1)
    s.ellipse(3200, 560, 420, 40, glow_grad(s, '#c8cfe6', 0.4))
    carved_stone(s, 3020, 586, 0.9, rng, P)
    # ---- grass texture
    bl, bm, bd = [], [], []
    walk = [c for c in V_CORRIDORS]

    def on_path(x, y):
        for c in walk:
            pts = c['pts']
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                if min(x0, x1) - 10 <= x <= max(x0, x1) + 10:
                    t = 0 if x1 == x0 else (x - x0) / (x1 - x0)
                    yy = y0 + (y1 - y0) * max(0, min(1, t))
                    if abs(y - yy) < c['hw'] * 1.3 + 4:
                        return True
        for p in V_PLAZAS:
            if ((x - p['x']) / (p['rx'] + 8)) ** 2 + ((y - p['y']) / (p['ry'] + 6)) ** 2 < 1:
                return True
        return False
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 30)):
        y = rng.uniform(top(x) + 4, 700)
        if on_path(x, y):
            continue
        hh = 6 + 14 * (y - 470) / 230
        (bm if y < 640 else bd).append((x, y, hh, 3 if y < 600 else 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 40)):
        y = top(x) + rng.uniform(2, 14)
        bl.append((x, y, rng.uniform(6, 10), 3))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.4)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.6)
    s.path(tufts_d(bd, rng), P['gr_dd'])
    # grass bunches with warm-lit tips (the board's last light catches the blades)
    tips, bunches = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(10, 26)):
        y = rng.uniform(top(x) + 14, 714)
        if on_path(x, y):
            continue
        k = pk(y)
        bunches.append((x, y, rng.uniform(9, 17) * k, 5))
        if rng.random() < 0.55:
            tips.append((x + rng.uniform(-3, 3), y - rng.uniform(3, 7) * k, rng.uniform(5, 9) * k, 3))
    # the near meadow (closest to the viewer): denser, taller bunches
    for x in place_along(rng, 0, W, lambda x: rng.uniform(7, 16)):
        y = rng.uniform(618, 718)
        if on_path(x, y):
            continue
        k = pk(y)
        bunches.append((x, y, rng.uniform(12, 22) * k, 6))
        if rng.random() < 0.5:
            tips.append((x + rng.uniform(-4, 4), y - rng.uniform(4, 9) * k, rng.uniform(6, 11) * k, 3))
    s.path(tufts_d(bunches, rng), P['gr_m'], 0.92)
    s.path(tufts_d(tips, rng), P['gr_h'], 0.5)
    # pale little flowers in the grass, in small clusters
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 70)):
        y = rng.uniform(top(x) + 20, 712)
        if on_path(x, y):
            continue
        k = pk(y)
        for _ in range(rng.randint(2, 6)):
            fl.append((x + rng.uniform(-14, 14) * k, y + rng.uniform(-5, 5) * k, rng.uniform(1.5, 2.7) * k))
    flower_dots(s, fl, '#e6e9f2', '#efd88c')
    # dark front edge
    for x in place_along(rng, 100, W, lambda x: rng.uniform(380, 700)):
        bush(s, x, 742, rng.uniform(140, 220), rng.uniform(40, 56), rng, toward(P, V_SHADOW, 0.3), 1)
    return s


def leaf_cluster(s, x, base, w, h, rng, P, flowers=True):
    """Dark broad-leaved foreground plants with a few pale flowers (board, bottom left)."""
    d = []
    for _ in range(int(10 + w / 16)):
        lx = x + rng.uniform(-w / 2, w / 2)
        L = rng.uniform(0.5, 1.0) * h
        a = rng.uniform(-0.9, 0.9)
        tipx, tipy = lx + math.sin(a) * L, base - math.cos(a) * L
        wd = rng.uniform(7, 15)
        nx, ny = math.cos(a) * wd, math.sin(a) * wd
        mx, my = (lx + tipx) / 2, (base + tipy) / 2
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(lx), f(base), f(mx - nx), f(my - ny), f(tipx), f(tipy),
                                                     f(mx + nx), f(my + ny), f(lx), f(base)))
    s.path(''.join(d[: len(d) // 2]), P['leaf_dd'])
    s.path(''.join(d[len(d) // 2:]), P['leaf_d'], 0.95)
    if flowers:
        for _ in range(rng.randint(2, 5)):
            fx, fy = x + rng.uniform(-w * 0.4, w * 0.4), base - h * rng.uniform(0.5, 0.95)
            r = rng.uniform(5, 9)
            for k in range(6):
                aa = k * TAU / 6 + rng.uniform(-0.1, 0.1)
                px, py = fx + math.cos(aa) * r, fy + math.sin(aa) * r * 0.8
                s.ellipse(px, py, r * 0.72, r * 0.42, '#cfd5e4', 0.85,
                          ' transform="rotate(%s %s %s)"' % (f(math.degrees(aa)), f(px), f(py)))
            s.circle(fx, fy, r * 0.32, '#e2c46e', 0.9)


def valley_fore():
    W = layer_w(VALLEY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('valley-fore-v3')
    P = toward(V_PAL, V_SHADOW, 0.4)
    # the dark spruce framing the left edge of the descent
    s.open('filter="%s"' % s.blur(2.6))
    spire_pine(s, -10, 780, 820, random.Random('fore-pine'), P, 1, lod=0.9)
    s.close()
    # low foliage along the bottom edge (below the walk area), defocused
    s.open('filter="%s"' % s.blur(2.4, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(160, 380)):
        for _ in range(rng.randint(4, 8)):
            items.append((x + rng.uniform(-90, 90), rng.uniform(722, 746), rng.uniform(26, 50), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 200, W, lambda x: rng.uniform(560, 900)):
        leaf_cluster(s, x, 760, rng.uniform(160, 260), rng.uniform(70, 96), rng, P, flowers=rng.random() < 0.7)
    for x in place_along(rng, 520, W, lambda x: rng.uniform(900, 1300)):
        boulder(s, x, 762, rng.uniform(120, 180), rng.uniform(60, 80), rng, toward(V_PAL, V_SHADOW, 0.5), 1)
    s.close()
    return s


# --------------------------------------------------------------------------
# sprites (depth-sorted by the scene)
# --------------------------------------------------------------------------
def write_sprites():
    P = V_PAL
    for name, svg in (('stone', sprite_stone(P)), ('grove', sprite_grove(P)), ('pine', sprite_pine(P))):
        svg.save(os.path.join('valley', name + '.svg'))


def spiral_d(cx, cy, r, turns=2.6, n=90):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = t * turns * TAU
        rr = r * t
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.96))
    return 'M' + 'L'.join('%s %s' % ('%.1f' % x, '%.1f' % y) for x, y in pts)


def rough_pts(pts, rng, j=2.5, sub=3):
    """Subdivide a closed outline and jitter it (weathered stone edge)."""
    out = []
    n = len(pts)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        for k in range(sub):
            t = k / sub
            out.append((x0 + (x1 - x0) * t + rng.uniform(-j, j), y0 + (y1 - y0) * t + rng.uniform(-j, j)))
    return out


def moss_clump(svg, x, y, w, h, rng, dark='#56663a', mid='#7f8f48', light='#b4bc68'):
    svg.path(smooth_closed(blob_pts(x, y, w, h, rng, 11, 0.32), 0.9), dark, 0.95)
    svg.path(smooth_closed(blob_pts(x + w * 0.1, y - h * 0.2, w * 0.72, h * 0.62, rng, 9, 0.3), 0.9), mid, 0.95)
    circles(svg, [(x + rng.uniform(-w, w) * 0.6, y - h * rng.uniform(0, 0.6), rng.uniform(0.8, 1.8)) for _ in range(int(3 + w / 3))],
            light, 0.8)


def slab(svg, outline, P, rng, carve=None, key='a'):
    """One standing slab: weathered silhouette, light from the right, planes, lichen, cracks, moss, a carved spiral."""
    pts = rough_pts(outline, rng, 1.6, 3)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w = x1 - x0
    body = svg.lin([(0, '#3d3f50'), (0.42, '#666572'), (0.78, '#958e94'), (1, '#b7aca9')], x0, 0, x1, 0, user=True)
    svg.path(smooth_closed(pts, 0.55), body)
    # big planes: a vertical ridge splits the face into a shaded left plane and a lit right plane
    rx_ = x0 + w * rng.uniform(0.52, 0.6)
    ridge = [(rx_ + rng.uniform(-3, 3), y) for y in range(int(y0 + 14), int(y1 - 4), 14)]
    svg.path(smooth_closed([(rx_ + 2, y0 + 16)] + [(x1 - 3 - rng.uniform(0, 2), y0 + 20 + (y1 - y0 - 30) * t / 6) for t in range(7)]
                           + [(rx_ + 3, y1 - 6)], 0.6), '#a29fa8', 0.35)
    svg.path(smooth_closed(taper(ridge, 2.4, 1.2), 0.8), '#2f3142', 0.35)
    # top bevel (sky light) and a dark foot
    svg.path(smooth_closed([(x0 + w * 0.15, y0 + 14), (x0 + w * 0.45, y0 + 4), (x0 + w * 0.8, y0 + 10), (x0 + w * 0.6, y0 + 22),
                            (x0 + w * 0.25, y0 + 24)], 0.7), '#b7b4bf', 0.45)
    svg.rect(x0, y1 - 26, w, 26, svg.lin([(0, '#232636', 0), (1, '#232636', 0.55)], 0, y1 - 26, 0, y1, user=True))
    # small facets and chips
    for _ in range(16):
        fx = rng.uniform(x0 + 6, x1 - 10)
        fy = rng.uniform(y0 + 20, y1 - 24)
        fw = rng.uniform(5, 13)
        fh = rng.uniform(6, 16)
        pts2 = [(fx, fy), (fx + fw, fy + rng.uniform(-2, 2)), (fx + fw * rng.uniform(0.6, 1.0), fy + fh), (fx - fw * 0.1, fy + fh * 0.8)]
        lightc = fx > rx_
        svg.path(smooth_closed(pts2, 0.4), '#c3bfc6' if lightc else '#2d3040', rng.uniform(0.1, 0.22))
        svg.path('M%s %sL%s %s' % (f(fx), f(fy), f(fx + fw), f(fy)), '#2a2c3a', 0.0,
                 ' stroke="%s" stroke-width="0.8" stroke-opacity="0.35"' % ('#2a2c3a'))
    # cracks
    d = []
    for _ in range(5):
        cx = rng.uniform(x0 + 8, x1 - 8)
        cy = rng.uniform(y0 + 20, y1 - 40)
        pts2 = [(cx, cy)]
        for _k in range(4):
            cx += rng.uniform(-5, 5)
            cy += rng.uniform(7, 14)
            pts2.append((cx, cy))
        d.append(smooth_closed(taper(pts2, 1.5, 0.3), 0.8))
    svg.path(''.join(d), '#1f2130', 0.65)
    # lichen: pale rosettes, and fine speckles
    circles(svg, [(rng.uniform(x0 + 6, x1 - 6), rng.uniform(y0 + 16, y1 - 20), rng.uniform(1.4, 3.4)) for _ in range(12)],
            '#c8ccb4', 0.35)
    circles(svg, [(rng.uniform(x0 + 4, x1 - 4), rng.uniform(y0 + 10, y1 - 6), rng.uniform(0.5, 1.1)) for _ in range(70)],
            '#d6d3da', 0.3)
    circles(svg, [(rng.uniform(x0 + 4, x1 - 4), rng.uniform(y0 + 10, y1 - 6), rng.uniform(0.5, 1.0)) for _ in range(50)],
            '#262838', 0.35)
    if carve:
        ccx, ccy, r = carve
        sp = spiral_d(ccx, ccy, r)
        svg.add('<path d="%s" fill="none" stroke="#d2cfd6" stroke-width="2.2" stroke-opacity="0.35" transform="translate(0.9 1.1)"/>' % sp)
        svg.add('<path d="%s" fill="none" stroke="#1e2030" stroke-width="2.1" stroke-opacity="0.75"/>' % sp)
        svg.add('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#1e2030" stroke-width="1.6" stroke-opacity="0.55"/>'
                % (f(ccx), f(ccy), f(r + 4)))
    # rim light down the right edge
    rim = sorted([p for p in pts if p[0] > x0 + w * 0.72], key=lambda p: p[1])
    if len(rim) > 3:
        inner = [(px - 3.5, py) for px, py in rim[::-1]]
        svg.path(smooth_closed(rim + inner, 0.6), V_RIM, 0.32)
    # moss: a cap on top, clumps on ledges, a trail down the shaded edge
    moss_clump(svg, x0 + w * 0.42, y0 + 9, w * 0.34, 6.5, rng)
    for _ in range(5):
        my = rng.uniform(y0 + 30, y1 - 30)
        moss_clump(svg, x0 + rng.uniform(4, 12), my, rng.uniform(4, 8), rng.uniform(6, 12), rng)

    moss_clump(svg, x0 + w * rng.uniform(0.3, 0.7), y1 - 8, w * 0.3, 6, rng)


def sprite_stone(P):
    """The split standing stone: two leaning slabs, carved spirals, one white flower in the crack.
    Canvas 220 x 250; the base centre is at (110, 240)."""
    s = Svg(220, 250)
    rng = random.Random('valley-stone-2')
    base = 240
    s.ellipse(112, base - 2, 100, 10, P['shadow'], 0.55)
    left = [(36, base), (31, base - 60), (34, base - 130), (44, base - 186), (62, base - 218), (86, base - 228), (104, base - 210),
            (110, base - 160), (112, base - 90), (110, base - 30), (106, base)]
    right = [(114, base), (113, base - 60), (116, base - 128), (126, base - 170), (148, base - 190), (166, base - 182),
             (178, base - 140), (184, base - 80), (182, base)]
    # the dark crack between them (deep shadow)
    s.path(poly([(102, base - 4), (106, base - 175), (114, base - 186), (126, base - 170), (116, base - 120), (116, base - 4)]),
           '#0c1022')
    slab(s, left, P, rng, carve=(70, base - 120, 15))
    slab(s, right, P, rng, carve=(150, base - 104, 10))
    # the flower in the crack: a thin stem and one white six-petal flower
    sx, sy = 111, base - 122
    s.path(smooth_closed(taper([(112, base - 46), (110, base - 78), (112, base - 102), (sx, sy + 4)], 2.2, 1.2), 0.8), '#6f9a5a')
    s.path(smooth_closed([(111, base - 76), (101, base - 84), (97, base - 94), (106, base - 88)], 0.8), '#80a965')
    s.path(smooth_closed([(112, base - 92), (121, base - 99), (125, base - 108), (116, base - 101)], 0.8), '#6f9a5a')
    s.circle(sx, sy, 15, glow_grad(s, '#f4f8ff', 0.5))
    for k in range(6):
        a = k * TAU / 6 - math.pi / 2
        px, py = sx + math.cos(a) * 4.6, sy + math.sin(a) * 4.0
        s.add('<ellipse cx="%s" cy="%s" rx="4.2" ry="2.2" fill="#fbfcff" transform="rotate(%s %s %s)"/>'
              % ('%.1f' % px, '%.1f' % py, '%.1f' % math.degrees(a), '%.1f' % px, '%.1f' % py))
    s.circle(sx, sy, 1.9, '#f0d27a')
    # grass, ferns and flowers at the foot
    s.path(tufts_d([(44, base + 2, 18, 8), (180, base + 2, 16, 8), (112, base + 3, 12, 6), (80, base + 2, 15, 6),
                    (150, base + 2, 13, 6)], rng), '#2c4239')
    s.path(tufts_d([(60, base + 2, 12, 5), (130, base + 2, 11, 5), (170, base + 3, 10, 4)], rng), '#55705f', 0.9)
    flower_dots(s, [(rng.uniform(30, 194), base - rng.uniform(-2, 8), rng.uniform(1.4, 2.4)) for _ in range(18)],
                '#eef0f6', '#f2dc8c')
    return s


def sprite_grove(P):
    """Trees standing between the east loop's legs. Canvas 520 x 300, base line at y=290 (world y 543)."""
    s = Svg(520, 300)
    rng = random.Random('valley-grove')
    Pg = toward(P, V_HAZE, 0.3)
    base = 290
    s.ellipse(260, base, 240, 10, P['shadow'], 0.35)
    spire_pine(s, 120, base, 230, rng, Pg, 1, lod=0.9)
    round_tree(s, 230, base + 2, 170, rng, Pg, 1, lod=0.9)
    spire_pine(s, 330, base, 270, rng, Pg, 1, lod=0.9)
    spire_pine(s, 420, base + 2, 190, rng, Pg, 1, lod=0.8)
    for x, w, h in ((70, 80, 30), (190, 100, 34), (290, 90, 28), (380, 110, 36), (470, 70, 26)):
        bush(s, x, base + 4, w, h, rng, P, 1, flowers='#e6e8f2' if rng.random() < 0.4 else None)
    return s


def sprite_pine(P):
    """One spruce and a bush in front of the west loop's bend. Canvas 200 x 290, base at y=280 (world y 584)."""
    s = Svg(200, 290)
    rng = random.Random('valley-pine')
    base = 280
    s.ellipse(100, base, 80, 7, P['shadow'], 0.35)
    spire_pine(s, 92, base, 250, rng, toward(P, V_HAZE, 0.08), 1, lod=0.9)
    bush(s, 70, base + 4, 90, 30, rng, P, 1)
    bush(s, 140, base + 4, 70, 24, rng, P, 1, flowers='#e6e8f2')
    return s
