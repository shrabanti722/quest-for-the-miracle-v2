# World 4 - Valley of Thoughts (v2.1: cosmic day, no civilization, compressed).
#
# Executed inside tools/gen-art.py's namespace (all helpers are globals):
#     python3 tools/gen-art.py valley
#
# A misty valley high above a river, under the shared cosmic-day sky (cosmic_sky(),
# accent 'valley': a pale periwinkle band, the Milky Way across the open sky, a low pale
# sun on the right). The land is lit daytime: fresh green meadow, teal spruce groves,
# pale lavender-ivory stone, warm earth paths. The mist is the band's own luminous haze,
# never grey. Distant scenery is all nature: rounded rock pillars (like the forest's),
# ridges, pine groves, a waterfall, the river winding toward the light.
#
# At the centre a split standing stone (two plain weathered slabs leaning apart) holds
# one white flower in its crack. Paths curve away from it into the mist and every one of
# them bends back to the stone (two loops shaped like a figure eight, the stone at the
# waist). A quiet figure sits on a flat rock beside the stone. Below the rock the fourth
# path, there all along under a low bank of mist, goes down natural rock ledges to a lower
# path and stepping stones across a stream, then on toward the plateau. Nothing is built.
#
# Since the v1-style staging (3 October 2026) the scene covers the valley in runtime fog
# (src/scenes/valley/fog.ts): the traveller's loops are v1's (pushing on along a path into the
# fog closes it in to white and brings them back to the stone, ValleyScene EDGE_EAST /
# EDGE_WEST); the painted loops are walked by the doubles, mostly hidden in the fog.
#
# Walk (world x; the traveller walks ~150 px/s, a little slower further up the valley):
#       70  spawn on the entry path
#      525  the older traveller beside the path (v2.2; ValleyScene NPC_AT)     ~3 s
#      470  the west junction (the west loop's bend climbs from here)
#     1110  the split stone; the seat at 1186                                  ~4 s
#    loops  ~4 s on into the fog east (x 1690) or ~3 s back west (x 600), then the whiteout
#     1975  stepping stones (after the reveal)                                 ~5.5 s from the seat
#     2410  exit toward the plateau                                            ~3 s
#
# THE WALK NETWORK below is the single source of truth: it is painted here and exported to
# layout.json (points.net), where ValleyScene reads it for collision, routing, the doubles'
# routes and loop detection.
#
# Separate sprites (depth-sorted against the characters by the scene):
#   stone.svg   the split standing stone with the flower
#   grove.svg   spruces between the east loop's outward and return legs (hides the return)
#   pine.svg    one spruce in front of the west loop's bend

VALLEY_W = 2500
V_HAZE = '#e9e8fb'        # luminous periwinkle-ivory air (the band's lower colours)
V_HAZE_FAR = '#dcdcf7'    # the far land sinks into a slightly deeper periwinkle glow
V_FOG = '#f7f5ff'         # mist, lit
V_FOG_S = '#d2d0f2'       # mist, its cool lavender shade (never grey)
V_SHADOW = '#2e2a62'      # cool violet shade (vignette tint, shadows)
V_RIM = '#ffe4c6'         # warm rim from the low pale sun on the right
V_PAL = {
    # daylight under a deep-blue sky: saturated greens leaning a little teal (the valley's own),
    # pale lavender-ivory stone, warm earth paths, warm rims
    'trunk': '#4a3446', 'trunk_l': '#d08a62',
    'leaf_dd': '#1f5560', 'leaf_d': '#2a6d6a', 'leaf_m': '#3b927c', 'leaf_l': '#76c396', 'leaf_h': '#def3bc',
    'rock_dd': '#6660aa', 'rock_d': '#857dc0', 'rock_m': '#dcd0e8', 'rock_l': '#f8f0f8', 'moss': '#86c27a',
    'gr_dd': '#2a645a', 'gr_d': '#357c62', 'gr_m': '#4ea46e', 'gr_l': '#8ccf86', 'gr_h': '#e2f3aa',
    'path_d': '#c29e86', 'path_m': '#e6caa8', 'path_l': '#f8e8cc', 'path_h': '#fff5e2',
    'shadow': '#2e2a62',
}
# pale stone: cool lavender shade (the sky), lavender-ivory light (the band and the low sun)
# (the lit faces take a soft rose-lilac from the low pale sun, like the forest's far pillars)
V_ROCK_FAR = {'rock_dd': '#998ed2', 'rock_d': '#aca2dc', 'rock_m': '#efd6e6', 'rock_l': '#fcf0f4'}
V_ROCK_MID = {'rock_dd': '#7166b6', 'rock_d': '#8c80c8', 'rock_m': '#ebc8dc', 'rock_l': '#fce8ee'}
V_ROCK_NEAR = {'rock_dd': '#6a5fae', 'rock_d': '#857ac0', 'rock_m': '#e4c8dc', 'rock_l': '#f8e8f0'}

# ----------------------------------------------------------------- the walk network
# Loop geometry: a figure eight lying on the ground plane, the split stone at its waist.
# East loop: the outward leg leaves the stone along the near terrace (y~580->552), turns
# in a small clearing (e-turn) and comes back along the far terrace (y~500) behind a grove
# (grove.svg hides most of that return leg), dropping down beside the stone. West loop:
# the entry path itself is the outward leg (the returning double walks it back toward the
# junction); at the junction a branch bends up behind a spruce (pine.svg) and returns
# along the far terrace to the stone's other side. Both loops fit in about one screen each
# side of the stone, so the stone, the flower and the seated figure are what the traveller
# walks back into. The fourth path starts from the front of the same clearing (rock ledges
# down to the lower terrace and the stepping stones) and is only walkable once the mist
# has opened ('gate': 'open').
# Feet positions in world px. hw = half the walkable thickness (vertical px).
# Tags: 'w-turn' / 'e-turn' are the far ends of the two loops (loop detection),
# 'true' is the fourth path (walkable only once the mist has opened it).
V_STONE = (1110, 554)        # base centre of the split stone (sprite)
V_SEAT = (1186, 606)         # where the traveller sits (on the flat rock)
V_QUIET = (1230, 601)        # the quiet figure (seated on the same rock)
V_ROCK = (1212, 600)         # the flat seat rock (base centre)
V_CROSS = (1922, 2034, 651)  # the stepping stones: x0, x1, path y
V_STREAM = [(2066, 468), (2042, 494), (2018, 524), (2028, 558), (2006, 592), (1990, 624), (1979, 651), (1972, 690),
            (1988, 742)]
V_LEDGES = [(1318, 617), (1366, 631), (1414, 643)]
V_EXIT = 2410

V_PLAZAS = [
    {'id': 'hub', 'x': 1142, 'y': 590, 'rx': 192, 'ry': 36, 'tags': ['hub']},
    {'id': 'eturn', 'x': 1828, 'y': 538, 'rx': 80, 'ry': 31, 'tags': ['e-turn']},
    {'id': 'junction', 'x': 470, 'y': 601, 'rx': 58, 'ry': 21, 'tags': []},
]
V_CORRIDORS = [
    {'id': 'entry', 'hw': 17, 'tags': [], 'pts': [(28, 606), (200, 606), (340, 604), (470, 602)]},
    {'id': 'wfront', 'hw': 17, 'tags': ['w-front'], 'pts': [(470, 602), (640, 604), (810, 604), (970, 598)]},
    {'id': 'wbend', 'hw': 14, 'tags': ['w-turn'], 'pts': [(470, 600), (542, 581), (632, 562), (732, 548), (840, 540)]},
    {'id': 'wback', 'hw': 14, 'tags': ['w-back'], 'pts': [(840, 540), (928, 541), (1016, 557)]},
    {'id': 'eout', 'hw': 15, 'tags': ['e-out'], 'pts': [(1316, 581), (1440, 575), (1580, 569), (1700, 562), (1780, 552)]},
    {'id': 'eback', 'hw': 13, 'tags': ['e-back'], 'pts': [(1798, 511), (1690, 500), (1550, 496), (1410, 504), (1310, 524),
                                                           (1260, 553), (1244, 567)]},
    {'id': 'true', 'hw': 16, 'tags': ['true'], 'gate': 'open',
     'pts': [(1294, 609), (1362, 629), (1448, 646), (1600, 653), (1760, 654), (1900, 652), (1978, 651), (2056, 650),
             (2160, 643), (2280, 630), (2400, 618), (2490, 612)]},
]


def corridor(cid):
    return next(c for c in V_CORRIDORS if c['id'] == cid)


def pk(y):
    """Perspective scale at feet y (mirrors ValleyScene)."""
    return max(0.7, min(1.12, 1 + (y - 606) * 0.0026))


def v_rock(P, R):
    out = dict(P)
    out.update(R)
    return out


def spruce_pal(P):
    """spire_pine() paints its body in leaf_dd: lift the greens one step (daylight, not silhouettes)."""
    return dict(P, leaf_dd=P['leaf_d'], leaf_d=P['leaf_m'], leaf_m=P['leaf_l'])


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
    svg.path(scallop(tx, cy, R, R * 0.78, rng, 16, 0.12), P['leaf_d'])
    svg.path(scallop(tx + sun * R * 0.12, cy - R * 0.12, R * 0.8, R * 0.6, rng, 14, 0.14), P['leaf_m'])
    svg.path(scallop(tx + sun * R * 0.3, cy - R * 0.3, R * 0.5, R * 0.38, rng, 12, 0.16), P['leaf_l'])
    if lod > 0.4:
        svg.path(scallop(tx + sun * R * 0.45, cy - R * 0.45, R * 0.24, R * 0.18, rng, 10, 0.2), P['leaf_h'], 0.7)
        circles(svg, [(tx + sun * R * rng.uniform(0.2, 0.7), cy - R * rng.uniform(0.2, 0.6), max(1.0, R * 0.03))
                      for _ in range(int(8 * lod))], P['leaf_h'], 0.7)


def spire_pine(svg, x, base, h, rng, P, sun=1, lod=1.0):
    """Tall narrow spruce: drooping tiers with ragged needle edges, lit on the sun side."""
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
        svg.path(''.join(lt), P['leaf_m'], 0.75)


def standing_rock(svg, x, base, s, rng, P):
    """A small plain weathered rock standing beside the paths (no carving), lit from the right."""
    h, w = 34 * s * rng.uniform(0.85, 1.1), 22 * s
    svg.ellipse(x - 3 * s, base + 1, w * 0.9, 3.5 * s, P['shadow'], 0.3)
    pts = [(x - w * 0.5, base + 1), (x - w * 0.56, base - h * 0.5), (x - w * 0.34, base - h * 0.92),
           (x + w * 0.08, base - h), (x + w * 0.44, base - h * 0.8), (x + w * 0.54, base - h * 0.36),
           (x + w * 0.5, base + 1)]
    svg.path(smooth_closed(pts, 0.8), P['rock_d'])
    lit = [(x - w * 0.04, base), (x - w * 0.08, base - h * 0.88), (x + w * 0.36, base - h * 0.78),
           (x + w * 0.48, base - h * 0.36), (x + w * 0.46, base)]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'])
    svg.path(smooth_closed([(x - w * 0.2, base - h * 0.9), (x + w * 0.1, base - h * 0.98), (x + w * 0.36, base - h * 0.8),
                            (x + w * 0.04, base - h * 0.78)], 0.8), P['rock_l'], 0.8)
    svg.path(smooth_closed([(x + w * 0.34, base - h * 0.76), (x + w * 0.5, base - h * 0.38), (x + w * 0.44, base - h * 0.08),
                            (x + w * 0.38, base - h * 0.42)], 0.8), V_RIM, 0.45)
    svg.path('M%s %sq%s %s %s %s' % (f(x - w * 0.1), f(base - h * 0.6), f(2 * s), f(6 * s), f(-1 * s), f(14 * s)),
             'none', 1, ' stroke="%s" stroke-width="%s" stroke-opacity="0.45"' % (P['rock_dd'], f(max(0.8, s))))
    svg.path(scallop(x - w * 0.12, base - h * 0.95, w * 0.3, h * 0.06, rng, 10, 0.3), P['moss'], 0.9)
    svg.path(tufts_d([(x - w * 0.6, base + 1, 9 * s, 4), (x + w * 0.6, base + 1, 8 * s, 3)], rng), P['gr_d'])


def flat_rock(svg, x, base, w, h, rng, P):
    """The wide low seat rock beside the stone (lit top, mossy flanks)."""
    svg.ellipse(x - 4, base + 2, w * 0.6, 7, P['shadow'], 0.3)
    top = base - h
    pts = [(x - w * 0.5, base), (x - w * 0.53, top + h * 0.45), (x - w * 0.42, top + 3), (x - w * 0.12, top - 1),
           (x + w * 0.22, top), (x + w * 0.46, top + 4), (x + w * 0.54, top + h * 0.5), (x + w * 0.5, base + 1)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    # facets of the front face
    svg.path(smooth_closed([(x - w * 0.2, top + h * 0.45), (x + w * 0.1, top + h * 0.5), (x + w * 0.3, base - 2),
                            (x - w * 0.1, base - 1)], 0.8), P['rock_dd'], 0.35)
    svg.path(smooth_closed([(x + w * 0.05, top + h * 0.4), (x + w * 0.46, top + h * 0.45), (x + w * 0.48, base - 2),
                            (x + w * 0.2, base - 1)], 0.8), mix(P['rock_d'], P['rock_m'], 0.45), 0.8)
    svg.path(smooth_closed([(x - w * 0.44, top + 4), (x - w * 0.1, top + 1), (x + w * 0.3, top + 2), (x + w * 0.46, top + 5),
                            (x + w * 0.24, top + 10), (x - w * 0.34, top + 10)], 0.85), P['rock_m'])
    svg.path(smooth_closed([(x - w * 0.1, top + 2), (x + w * 0.28, top + 2.5), (x + w * 0.42, top + 5),
                            (x + w * 0.2, top + 6)], 0.85), P['rock_l'], 0.85)
    svg.path(smooth_closed([(x + w * 0.38, top + 5), (x + w * 0.52, top + h * 0.45), (x + w * 0.48, base - 3),
                            (x + w * 0.44, top + h * 0.5)], 0.8), V_RIM, 0.5)
    svg.path(scallop(x - w * 0.36, top + h * 0.75, w * 0.18, 6, rng, 12, 0.3), P['moss'], 0.9)
    svg.path(scallop(x + w * 0.3, base - 3, w * 0.16, 5, rng, 10, 0.3), P['moss'], 0.8)
    svg.path(tufts_d([(x - w * 0.52, base + 2, 12, 4), (x + w * 0.52, base + 3, 13, 4), (x, base + 3, 10, 3)], rng),
             P['gr_d'])


def rock_ledges(svg, pts, P, rng):
    """The fourth path's way down: a few natural rock shelves in the grassy bank, irregular and
    mossy, each a lit top over a shaded front (no cut slabs, nothing laid)."""
    # an outcrop the shelves belong to: pale rock showing through the bank around them
    x0, y0 = pts[0]
    x1, y1 = pts[-1]
    boulder(svg, x0 - 34, y0 + 14, 54, 24, rng, P, 1)
    boulder(svg, x1 + 58, y1 + 6, 66, 30, rng, P, 1)
    boulder(svg, (x0 + x1) / 2 + 40, y0 + 2, 38, 16, rng, P, 1, moss=False)
    for i, (x, y) in enumerate(pts):
        w = rng.uniform(64, 84) + i * 6
        face = rng.uniform(8, 12) + i * 1.5
        sk = rng.uniform(-6, 6)
        # the shaded front of the shelf (its broken, rounded lower edge)
        front = [(x - w * 0.5, y - 2), (x + w * 0.48, y - 3 + sk * 0.3)]
        for k in range(7, -1, -1):
            u = k / 7
            front.append((x - w * 0.5 + w * u, y + face * (0.75 + 0.35 * math.sin(u * 5 + i)) + rng.uniform(-1.5, 1.5)))
        svg.ellipse(x - 4, y + face + 2, w * 0.56, 5, P['shadow'], 0.28)
        svg.path(smooth_closed(front, 0.7), P['rock_d'])
        svg.path(smooth_closed([(x + w * 0.1, y), (x + w * 0.48, y - 2), (x + w * 0.46, y + face * 0.9),
                                (x + w * 0.16, y + face * 0.95)], 0.7), mix(P['rock_d'], P['rock_m'], 0.4), 0.85)
        # the walked top: an irregular rounded plate
        top = blob_pts(x, y - 3, w * 0.5, 7, rng, 10, 0.12)
        svg.path(smooth_closed(top, 0.85), P['rock_m'])
        svg.path(blob(x + w * 0.12, y - 5, w * 0.26, 3.2, rng, 8, 0.15), P['rock_l'], 0.85)
        # a crack, moss on the shaded end, grass where it meets the bank
        svg.path('M%s %sl%s %sl%s %s' % (f(x - w * 0.1), f(y - 6), f(6), f(4), f(-3), f(5)), 'none', 1,
                 ' stroke="%s" stroke-width="1" stroke-opacity="0.5"' % P['rock_dd'])
        svg.path(scallop(x - w * 0.36, y - 4, w * 0.16, 3.5, rng, 9, 0.3), P['moss'], 0.9)
        svg.path(tufts_d([(x - w * 0.52, y + face, 11, 4), (x + w * 0.52, y + face - 1, 10, 4)], rng), P['gr_d'])
        svg.path(tufts_d([(x + w * 0.3, y + face + 2, 8, 3)], rng), P['gr_l'], 0.9)


def stepping_stones(svg, rng, P):
    """Rounded flat stones across the stream where the fourth path crosses it."""
    x0, x1, y = V_CROSS
    stones = [(x0 + 2, y + 4, 22, 7), (1951, y - 1, 16, 6), (1980, y + 3, 17, 6.5), (2009, y - 2, 16, 6),
              (x1 + 4, y + 2, 21, 7)]
    for i, (x, yy, rx, ry) in enumerate(stones):
        wet = 0 < i < len(stones) - 1
        if wet:
            # the water parts around the stone: a pale foam ring and a darker reflection below
            svg.ellipse(x + 1, yy + ry * 0.9, rx * 1.35, ry * 0.9, '#2c3688', 0.35)
            svg.ellipse(x - 2, yy + ry * 0.55, rx * 1.3, ry * 0.75, '#f4f4ff', 0.35)
        else:
            svg.ellipse(x - 2, yy + ry * 0.7, rx * 1.15, ry * 0.6, P['shadow'], 0.28)
        # the body (shaded flank) and the lit, nearly flat top
        svg.path(smooth_closed(blob_pts(x, yy + ry * 0.2, rx, ry * 1.15, rng, 9, 0.08), 0.9), P['rock_d'])
        svg.path(smooth_closed(blob_pts(x + 1, yy - ry * 0.25, rx * 0.86, ry * 0.7, rng, 9, 0.1), 0.9), P['rock_m'])
        svg.path(blob(x + rx * 0.25, yy - ry * 0.4, rx * 0.36, ry * 0.26, rng, 7, 0.1), P['rock_l'], 0.85)
        svg.path(smooth_closed([(x + rx * 0.6, yy - ry * 0.3), (x + rx * 0.98, yy + ry * 0.1), (x + rx * 0.82, yy + ry * 0.7),
                                (x + rx * 0.7, yy + ry * 0.2)], 0.8), V_RIM, 0.45)
        if not wet or rng.random() < 0.5:
            svg.path(scallop(x - rx * 0.5, yy - ry * 0.1, rx * 0.3, 2.2, rng, 8, 0.3), P['moss'], 0.85)
        if wet:
            # a short ripple line downstream (toward the viewer)
            svg.add('<path d="M%s %sq%s %s %s 0" stroke="#f6f4ff" stroke-width="1.2" fill="none" opacity="0.6"/>'
                    % (f(x - rx * 0.8), f(yy + ry * 1.5), f(rx * 0.8), f(3), f(rx * 1.6)))


def ribbon(c, wfn):
    """Closed outline of a ribbon of variable width along the polyline c (wfn(x, y) -> width)."""
    left, right = [], []
    for i, (x, y) in enumerate(c):
        a = c[max(0, i - 1)]
        b = c[min(len(c) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy) or 1
        nx, ny = -dy / n, dx / n
        w = wfn(x, y) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return left + right[::-1]


def stream_w(x, y):
    """Width of the stream at y: a thread at the spring, ~100 px where the stepping stones cross."""
    if y < 560:
        return 8 + 34 * (y - 468) / 92
    if y < 651:
        return 42 + 58 * (y - 560) / 91
    return 100 + 40 * min(1.0, (y - 651) / 90)


def v_stream(s, rng):
    """The stream from a spring among rocks at the back, past the stepping stones, out of the frame.
    It mirrors the sky: luminous where it reflects the band (far), deep blue with a few stars near."""
    c = curve_pts(V_STREAM, 60)
    bank = ribbon(c, lambda x, y: stream_w(x, y) + 12)
    s.path(smooth_closed(bank, 0.9), '#5e8a5e', 0.9)
    s.path(smooth_closed(ribbon(c, lambda x, y: stream_w(x, y) + 5), 0.9), '#3d6a58', 0.9)
    water = ribbon(c, stream_w)
    s.path(smooth_closed(water, 0.9),
           s.lin([(0, '#f4f2ff'), (0.12, '#d4d4f6'), (0.34, '#9a98dc'), (0.6, '#5560b6'), (0.82, '#34408e'),
                  (1, '#283276')], 0, 468, 0, 742, user=True))
    # the luminous edge along the far bank, a few star glints in the deep water, current lines
    s.path(smooth_closed(ribbon(c[: len(c) // 3], lambda x, y: stream_w(x, y) * 0.5), 0.9), '#ffffff', 0.35)
    st = []
    for _ in range(26):
        i = rng.randrange(len(c) // 2, len(c))
        x, y = c[i]
        w = stream_w(x, y) * 0.4
        st.append((x + rng.uniform(-w, w), y + rng.uniform(-4, 4), rng.uniform(0.7, 1.5)))
    circles(s, st, '#eef0ff', 0.75)
    d = []
    for i in range(4, len(c) - 2, 3):
        x, y = c[i]
        if abs(y - V_CROSS[2]) < 14:
            continue
        w = stream_w(x, y) * 0.35
        xx = x + rng.uniform(-w, w)
        d.append('M%s %sq%s %s %s %s' % (f(xx), f(y), f(rng.uniform(-3, 3)), f(5), f(rng.uniform(-2, 2)),
                                          f(rng.uniform(9, 16))))
    s.add('<path d="%s" stroke="#fbf8ff" stroke-width="1.2" fill="none" opacity="0.45"/>' % ''.join(d))
    # mossy rocks and reeds along the banks (none at the crossing)
    for (x, y) in V_STREAM[1:-1]:
        if abs(y - V_CROSS[2]) < 30:
            continue
        k = pk(y)
        w = stream_w(x, y) / 2
        boulder(s, x - w - 12 * k, y + 6, 24 * k, 12 * k, rng, V_PAL, 1, moss=True)
        boulder(s, x + w + 12 * k, y + 8, 20 * k, 11 * k, rng, V_PAL, 1, moss=False)
        s.path(tufts_d([(x - w - 24 * k, y + 6, 12 * k, 5), (x + w + 22 * k, y + 7, 11 * k, 5)], rng), '#2f6a52')
    # the spring at the back, among rocks
    boulder(s, 2048, 476, 40, 20, rng, V_PAL, 1)
    boulder(s, 2090, 478, 30, 16, rng, V_PAL, 1, moss=False)
    s.ellipse(2066, 470, 14, 3, '#ffffff', 0.6)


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


def mist_bank(svg, cx, cy, w, h, rng, a=0.7, n=None):
    """Luminous mist: lit by the band from above, a cool lavender underside."""
    cloud(svg, cx, cy, w, h, rng, V_FOG, V_FOG_S, a, n=n, sun=1, flat=0.42)


def waterfall(svg, x, y0, y1, w, a=0.8):
    g = svg.lin([(0, '#fbfaff', a), (0.7, '#eeeefe', a * 0.6), (1, '#eeeefe', 0)], 0, y0, 0, y1, user=True)
    svg.path(poly([(x - w / 2, y0), (x + w / 2, y0), (x + w / 2 + w * 0.3, y1), (x - w / 2 - w * 0.2, y1)]), g)
    svg.path(poly([(x - w * 0.1, y0), (x + w * 0.1, y0), (x + w * 0.15, y1), (x - w * 0.05, y1)]), '#ffffff', a * 0.45)


# --------------------------------------------------------------------------
# build
# --------------------------------------------------------------------------
def build_valley():
    W = VALLEY_W
    sky, cosmic = valley_sky()
    out = {'sky': sky, 'far': valley_far(), 'mid': valley_mid(), 'near': valley_near(),
           'ground': valley_ground(), 'fore': valley_fore()}
    write_sprites()

    sx, sy = V_STONE
    layout = {
        'world': 'valley', 'width': W, 'height': VH, 'band': [490, 672],
        'spawn': {'x': 70, 'y': 606}, 'exit': {'x': V_EXIT},
        'tint': {'ambient': '#eeeaff', 'shadow': V_SHADOW},
        'points': {
            'net': {
                'plazas': V_PLAZAS,
                'corridors': [{'id': c['id'], 'hw': c['hw'], 'tags': c['tags'], 'gate': c.get('gate'),
                               'pts': [{'x': x, 'y': y} for x, y in c['pts']]} for c in V_CORRIDORS],
            },
            'stone': {'x': sx, 'y': sy},
            'seat': {'x': V_SEAT[0], 'y': V_SEAT[1]},
            'quiet': {'x': V_QUIET[0], 'y': V_QUIET[1]},
            'crossing': {'x0': V_CROSS[0], 'x1': V_CROSS[1], 'y': V_CROSS[2]},
            'ledges': {'x0': V_LEDGES[0][0] - 50, 'x1': V_LEDGES[-1][0] + 50},
            'grove': {'x': 1610, 'y': 543},
            'pine': {'x': 610, 'y': 584},
            'flower': {'x': sx + 3, 'y': sy - 139},
        },
        'cosmic': cosmic,
    }
    return out, layout


# --------------------------------------------------------------------------
# sky
# --------------------------------------------------------------------------
def valley_sky():
    # a high viewpoint over the valley: the band sits behind the far ranges; the Milky Way runs
    # through the open sky above them (shallow, rising to the right, clear of the chapter title)
    return cosmic_sky(
        accent=dict(COSMIC_ACCENTS['valley'], cloud='#aeb0e2'), horizon=420, band=290, sun=(870, 412, 22),
        milky={'x0': -60, 'y0': 170, 'x1': 1340, 'y1': 22, 'width': 210, 'strength': 1.35},
        clouds={'high': [(300, 112, 300), (880, 176, 320)],
                'low': [(130, 398, 360, 44), (600, 392, 240, 26), (1190, 402, 420, 48)]},
        seed='valley-sky')


# --------------------------------------------------------------------------
# far, mid, near
# --------------------------------------------------------------------------
def valley_far():
    lw = layer_w(VALLEY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('valley-far-v6')
    nz = Noise('valley-far-n6')
    back = v_rock(toward(V_PAL, V_HAZE_FAR, 0.7), V_ROCK_FAR)
    front = v_rock(toward(V_PAL, V_HAZE_FAR, 0.5), V_ROCK_FAR)
    # The far layer barely moves (x ~630-790 at the screen centre over the whole walk). At the
    # stone the screen shows x ~90-1300: the stone stands over x ~730, the low sun over ~900.
    # The valley opens there toward the light: no tall pillars between them.
    open_ = lambda x: 540 < x < 1100
    # the farthest ridges: soft and rounded, almost the colour of the band
    R1 = lambda x: 414 - 18 * (0.5 + 0.5 * nz.fbm(x / 180)) - 26 * smoothstep(0.0, 0.6, nz.fbm(x / 460 + 3))
    s.path(ridge_d(0, lw, R1, VH, 12), mix('#aeacdf', V_HAZE_FAR, 0.4))
    for x in place_along(rng, 10, lw, lambda x: rng.uniform(120, 220)):
        if open_(x):
            continue
        pillar(s, x, 446, rng.uniform(70, 130), rng.uniform(120, 230), rng, back, 1, lod=0.3)
    vband(s, lw, 230, 446, V_HAZE_FAR, 0, 0.42)
    tiny = lambda P: (lambda x, y: pine_tree(s, x, y + 4, rng.uniform(24, 40), rng, P, 1, lod=0.2))
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(190, 300)):
        big = not open_(x)
        if not big and rng.random() < 0.5:
            continue
        h = rng.uniform(150, 250) if big else rng.uniform(36, 70)
        pillar(s, x, 456, rng.uniform(110, 180) if big else rng.uniform(70, 110), h, rng, front, 1, lod=0.45,
               cap=tiny(toward(V_PAL, V_HAZE_FAR, 0.45)) if big and rng.random() < 0.6 else None)
    # the valley floor far below and the river winding toward the light
    floor = lambda x: 428 - 6 * (0.5 + 0.5 * nz.fbm(x / 120 + 9))
    s.path(ridge_d(0, lw, floor, VH, 10), mix(V_PAL['gr_m'], V_HAZE_FAR, 0.55))
    Pt = spruce_pal(toward(V_PAL, V_HAZE_FAR, 0.5))
    for x in place_along(rng, 10, lw, lambda x: rng.uniform(8, 20)):
        if nz.fbm(x / 70 + 4) > 0.1:
            continue
        spire_pine(s, x, floor(x) + 4, rng.uniform(8, 15), rng, Pt, 1, lod=0.1)
    rv = [(480, 470), (600, 452), (700, 446), (790, 438), (850, 432), (900, 428), (935, 425)]
    c = curve_pts(rv, 40)
    s.path(smooth_closed(taper(c, 22, 3), 0.9), s.lin([(0, '#c8caf2', 0.9), (0.6, '#eeecff', 0.97), (1, '#fffaf0', 1)],
                                                     480, 0, 935, 0, user=True))
    vband(s, lw, 396, 470, V_HAZE, 0.0, 0.5, extend=VH)
    return s


def valley_mid():
    lw = layer_w(VALLEY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('valley-mid-v5')
    nz = Noise('valley-mid-n5')
    P1 = v_rock(toward(V_PAL, V_HAZE, 0.3), V_ROCK_MID)
    P2 = toward(V_PAL, V_HAZE, 0.3)
    # (the mid layer's x at the screen centre runs ~630-1080 over the walk; at the stone the screen
    # shows ~190-1400, the stone over ~830, the low sun over ~1010)
    open_ = lambda x: 660 < x < 1180
    # the far side of the valley: rounded pillars framing both sides; the middle opens toward the light
    cap = lambda: (lambda px, py: pine_tree(s, px, py + 6, rng.uniform(46, 76), rng, P2, 1, lod=0.4))
    for x, w, h in ((30, 200, 300), (236, 150, 222), (420, 120, 150), (590, 90, 84), (1250, 96, 96),
                    (1390, 150, 214), (1560, 210, 312), (1720, 150, 250)):
        pillar(s, x, 480, w, h, rng, P1, 1, lod=0.7, cap=cap() if rng.random() < 0.65 else None)
    # waterfalls slipping off the big pillars into the mist
    waterfall(s, 1530, 196, 470, 9, 0.8)
    waterfall(s, 286, 290, 470, 6, 0.6)
    vband(s, lw, 330, 476, V_HAZE, 0, 0.26)
    # the valley floor: low wooded hills at the sides; in the open middle the river, wide and
    # luminous (it mirrors the band), winding away toward the low sun
    hill = lambda x: 468 - 16 * (0.5 + 0.5 * nz.fbm(x / 150)) + 18 * smoothstep(560, 700, x) * (1 - smoothstep(1140, 1280, x))
    s.path(ridge_d(0, lw, lambda x: min(hill(x), 452 + 4 * nz.fbm(x / 90)), VH, 12), mix(P2['gr_m'], V_HAZE, 0.32))
    rv = [(640, 492), (760, 478), (880, 470), (990, 462), (1090, 456), (1190, 451)]
    c = curve_pts(rv, 40)
    s.path(smooth_closed(taper(c, 58, 10), 0.9), mix(P2['gr_d'], V_HAZE, 0.2), 0.8)
    s.path(smooth_closed(taper(c, 48, 6), 0.9), s.lin([(0, '#8e90da'), (0.45, '#cfd0f6'), (1, '#fbf8ff')],
                                                      0, 492, 0, 451, user=True))
    s.path(smooth_closed(taper(c[len(c) // 3:], 12, 2), 0.9), '#ffffff', 0.5)
    s.path(ridge_d(0, lw, hill, VH, 16), mix(P2['gr_m'], V_HAZE, 0.18))
    Ps = spruce_pal(P2)
    for x in place_along(rng, 10, lw, lambda x: rng.uniform(26, 70)):
        if nz.fbm(x / 160 + 2) < -0.15:
            continue
        hmax = 34 if open_(x) else 70
        if rng.random() < 0.75:
            spire_pine(s, x, hill(x) + 6, rng.uniform(24, hmax), rng, Ps, 1, lod=0.4)
        else:
            round_tree(s, x, hill(x) + 6, rng.uniform(30, hmax * 0.9), rng, P2, 1, lod=0.3)
    # the valley's mist lying in the folds (thinner over the river)
    for x in place_along(rng, -60, lw, lambda x: rng.uniform(150, 260)):
        mist_bank(s, x, rng.uniform(462, 476), rng.uniform(300, 460), rng.uniform(22, 40), rng, 0.45 if open_(x) else 0.72)
    for x in place_along(rng, 30, lw, lambda x: rng.uniform(280, 440)):
        if open_(x):
            continue
        mist_bank(s, x, rng.uniform(400, 424), rng.uniform(200, 320), rng.uniform(16, 26), rng, 0.45)
    vband(s, lw, 440, 500, V_HAZE, 0, 0.6, extend=VH)
    return s


def valley_near():
    lw = layer_w(VALLEY_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('valley-near-v4')
    nz = Noise('valley-near-n4')
    P = toward(V_PAL, V_HAZE, 0.16)
    Ps = spruce_pal(P)
    # the plateau's far rim: spruces, round trees and pale boulders at the edge of the drop
    rim = lambda x: 478 - 10 * nz.fbm(x / 160)
    for x in place_along(rng, -20, lw, lambda x: rng.uniform(50, 150)):
        X = to_world(x, 0.7)
        if 900 < X < 1330 or X > 2230:   # keep the sky open over the stone and toward the plateau
            continue
        if nz.fbm(x / 260 + 3) > 0.25:
            continue
        low = 1330 < X < 1700            # the view past the stone toward the river and the low sun
        r = rng.random()
        if r < 0.58:
            spire_pine(s, x, rim(x) + 6, rng.uniform(70, 110) if low else rng.uniform(100, 200), rng, Ps, 1, lod=0.7)
        elif r < 0.8:
            round_tree(s, x, rim(x) + 6, rng.uniform(70, 110), rng, P, 1, lod=0.6)
        else:
            boulder(s, x, rim(x) + 8, rng.uniform(40, 80), rng.uniform(22, 40), rng, v_rock(P, V_ROCK_NEAR), 1)
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(240, 420)):
        mist_bank(s, x, rim(x) + 6, rng.uniform(320, 520), rng.uniform(22, 34), rng, 0.62)
    vband(s, lw, 440, 500, V_HAZE, 0, 0.3)
    return s


# --------------------------------------------------------------------------
# ground
# --------------------------------------------------------------------------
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
    ellipses(s, hl, P['path_h'], 0.45 * alpha)
    ellipses(s, [(x, y + 1, a, b) for x, y, a, b in peb], P['path_d'], 0.8 * alpha)
    ellipses(s, [(x - 0.6, y, a * 0.6, b * 0.5) for x, y, a, b in peb], P['path_l'], 0.7 * alpha)
    if not edges:
        return
    # the verges: grass leaning over both edges, a few stones and white flowers
    lit, dark, stones, fl = [], [], [], []
    for i in range(1, len(cp) - 1):
        x, y = cp[i]
        k = pk(y)
        for side in (-1, 1):
            if rng.random() < 0.75:
                ey = y + side * hw * 1.2 + rng.uniform(-2, 2)
                (lit if side < 0 else dark).append((x + rng.uniform(-6, 6), ey + (2 if side > 0 else 0), rng.uniform(7, 13) * k, 3))
            if rng.random() < 0.1:
                stones.append((x + rng.uniform(-6, 6), y + side * hw * 1.15, rng.uniform(3, 6) * k, rng.uniform(2, 3.5) * k))
            if rng.random() < 0.25:
                fl.append((x + rng.uniform(-8, 8), y + side * hw * rng.uniform(1.2, 1.9), rng.uniform(1.3, 2.3) * k))
    ellipses(s, [(x, y + 1, a, b) for x, y, a, b in stones], P['rock_d'], 0.9)
    ellipses(s, [(x - 0.8, y - 0.6, a * 0.6, b * 0.55) for x, y, a, b in stones], P['rock_l'], 0.7)
    s.path(tufts_d(dark, rng), P['gr_m'], 0.95)
    s.path(tufts_d(lit, rng), P['gr_l'], 0.9)
    flower_dots(s, fl, '#fffaf4', '#ffe28a')


def valley_ground():
    W = VALLEY_W
    s = Svg(W, VH)
    rng = random.Random('valley-ground-v3')
    nz = Noise('valley-ground-n3')
    P = V_PAL

    # the ground plane: its back edge rises a little behind the loops (the back terrace)
    def top(x):
        back = 470 - 10 * smoothstep(320, 720, x) * (1 - smoothstep(2070, 2320, x))
        return back - 6 * nz.fbm(x / 150)
    g = s.lin([(0, mix(P['gr_l'], V_HAZE, 0.42)), (0.1, mix(P['gr_l'], V_HAZE, 0.14)), (0.3, P['gr_m']),
               (0.66, P['gr_d']), (1, P['gr_dd'])], 0, 470, 0, 720, user=True)
    s.path(ridge_d(0, W, top, VH, 24), g)
    # broad light and soft cool shade (diffuse skylight, the low pale sun on the right)
    shd = glow_grad(s, '#3d3a8a', 0.26)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, rng.uniform(690, 720), rng.uniform(180, 300), rng.uniform(26, 40), shd)
    lightp = glow_grad(s, '#fff6dc', 0.4)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(220, 360)):
        s.ellipse(x, rng.uniform(560, 650), rng.uniform(100, 220), rng.uniform(14, 28), lightp)
    pale = glow_grad(s, V_HAZE, 0.5)
    for x in place_along(rng, 60, W, lambda x: rng.uniform(200, 340)):
        s.ellipse(x, rng.uniform(476, 490), rng.uniform(120, 220), rng.uniform(8, 14), pale)

    # grass clumps (lit tops) scattered over the meadow
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(top(x) + 10, 712)
        k = pk(y)
        w = rng.uniform(14, 34) * k
        s.path(scallop(x, y, w, w * 0.32, rng, 10, 0.28), P['gr_d'], 0.7)
        s.path(scallop(x + w * 0.15, y - w * 0.12, w * 0.6, w * 0.16, rng, 9, 0.3), P['gr_l'], 0.6)
    # ---- the back terrace: low shrubs, a few small spruces, pale boulders (behind the back paths)
    Pb = toward(P, V_HAZE, 0.24)
    for x in place_along(rng, 20, W, lambda x: rng.uniform(70, 160)):
        y = top(x) + rng.uniform(6, 18)
        if 1040 < x < 1200 or 1990 < x < 2110:
            continue
        r = rng.random()
        if r < 0.3:
            spire_pine(s, x, y, rng.uniform(56, 100), rng, spruce_pal(Pb), 1, lod=0.6)
        elif r < 0.55:
            bush(s, x, y + 4, rng.uniform(40, 80), rng.uniform(18, 30), rng, Pb, 1,
                 flowers='#fffaf4' if rng.random() < 0.4 else None)
        elif r < 0.7:
            boulder(s, x, y + 4, rng.uniform(26, 50), rng.uniform(14, 26), rng, Pb, 1)
        else:
            s.path(tufts_d([(x, y + 4, rng.uniform(12, 20), 6)], rng), Pb['gr_d'])

    # ---- the stream (from a spring at the back, past the stepping stones, out of the frame)
    v_stream(s, rng)
    # pale light pooling on the ground around the stone and the seat
    s.ellipse(1160, 600, 420, 70, glow_grad(s, '#fff2dc', 0.32))
    s.ellipse(1640, 650, 520, 50, glow_grad(s, '#fff0dc', 0.18))
    # ---- the paths (loops first, then the fourth path around the water, then the hub)
    for c in V_CORRIDORS:
        if c['id'] != 'true':
            paint_corridor(s, c, P, rng)
    tp = corridor('true')['pts'] + [(2580, 606)]
    x0, x1, _ = V_CROSS
    Pt = toward(P, '#c8b8b0', 0.08)
    paint_corridor(s, {'pts': [p for p in tp if p[0] < x0] + [(x0 - 4, V_CROSS[2])], 'hw': 16}, Pt, rng)
    paint_corridor(s, {'pts': [(x1 + 6, V_CROSS[2] - 1)] + [p for p in tp if p[0] > x1 + 8], 'hw': 16}, Pt, rng)
    rock_ledges(s, V_LEDGES, P, random.Random('valley-ledges'))
    stepping_stones(s, random.Random('valley-stones'), P)

    # ---- the hub: trodden ground around the stone, a few stones in it, flowers
    hub = V_PLAZAS[0]
    hx, hy = hub['x'], hub['y']
    s.path(blob(hx, hy + 2, hub['rx'] * 1.08, hub['ry'] * 1.3, rng, 14, 0.06), P['path_d'], 0.3)
    s.path(blob(hx, hy, hub['rx'] * 0.98, hub['ry'] * 1.08, rng, 14, 0.06), P['path_m'], 0.92)
    s.path(blob(hx + 10, hy - 4, hub['rx'] * 0.62, hub['ry'] * 0.6, rng, 12, 0.08), P['path_l'], 0.6)
    fl = []
    for _ in range(7):
        a = rng.uniform(0, TAU)
        r = rng.uniform(0.35, 0.85)
        fx, fy = hx + math.cos(a) * hub['rx'] * r, hy + math.sin(a) * hub['ry'] * r
        fl.append((fx, fy, rng.uniform(5, 11), rng.uniform(2, 3.4)))
    ellipses(s, fl, P['rock_d'], 0.55)
    ellipses(s, [(x + 0.8, y - 0.8, a * 0.7, b * 0.55) for x, y, a, b in fl], P['rock_m'], 0.7)
    for p in V_PLAZAS:
        if p['id'] == 'hub':
            continue
        s.path(blob(p['x'], p['y'], p['rx'] * 1.05, p['ry'] * 1.15, rng, 12, 0.08), P['path_d'], 0.3)
        s.path(blob(p['x'], p['y'], p['rx'] * 0.95, p['ry'] * 1.0, rng, 12, 0.08), P['path_m'], 0.95)
        s.path(blob(p['x'] - 4, p['y'] - 3, p['rx'] * 0.6, p['ry'] * 0.55, rng, 10, 0.1), P['path_l'], 0.6)
    # the stone's foot: moss, grass and white flowers (the stone itself is a sprite)
    stx, sty = V_STONE
    s.ellipse(stx - 8, sty + 2, 92, 10, P['shadow'], 0.3)
    s.path(scallop(stx - 4, sty - 2, 80, 9, rng, 18, 0.35), P['moss'], 0.85)
    s.path(tufts_d([(stx - 70, sty + 2, 16, 6), (stx + 66, sty + 3, 14, 6), (stx - 20, sty + 4, 12, 5)], rng), P['gr_d'])
    flower_dots(s, [(stx + rng.uniform(-90, 90), sty + rng.uniform(-6, 8), rng.uniform(1.4, 2.3)) for _ in range(12)],
                '#fffaf4', '#ffe28a')
    # the seat rock and the patch of ground around it (it clears as the mist opens)
    rx_, ry_ = V_ROCK
    flower_dots(s, [(rx_ + rng.uniform(-60, 120), ry_ + rng.uniform(26, 44), rng.uniform(1.5, 2.6)) for _ in range(16)],
                '#fffaf4', '#ffe28a')
    s.path(tufts_d([(rx_ + rng.uniform(-170, 170), ry_ + rng.uniform(8, 44), rng.uniform(8, 14), 4) for _ in range(16)], rng),
           P['gr_l'], 0.85)
    flat_rock(s, rx_, ry_, 120, 20, rng, P)
    # plain weathered rocks where the paths leave the stone
    standing_rock(s, 958, 566, 0.85, rng, P)
    standing_rock(s, 1336, 562, 0.9, rng, P)
    standing_rock(s, 1462, 622, 0.95, rng, P)   # beside the ledges (seen once the mist opens)
    standing_rock(s, 510, 576, 0.8, rng, P)     # at the west junction
    standing_rock(s, 1866, 576, 0.8, rng, P)    # at the far end of the east loop
    # boulders and shrubs between the loop legs (behind the outward legs)
    for x, y, w, h in ((720, 584, 50, 24), (820, 582, 38, 18), (1540, 548, 44, 20), (1710, 540, 36, 16)):
        boulder(s, x, y, w, h, rng, P, 1)
    for x, y in ((580, 590), (880, 584), (1440, 552), (1800, 586)):
        bush(s, x, y, rng.uniform(50, 80), rng.uniform(18, 28), rng, P, 1, flowers='#fffaf4' if rng.random() < 0.6 else None)
    # the open meadow inside the loops and along the entry: flowering shrubs, low rocks, wildflowers
    for x, y in ((250, 556), (140, 548), (2190, 566), (300, 650), (760, 652), (1110, 668)):
        if y < 600:
            bush(s, x, y, rng.uniform(46, 70), rng.uniform(16, 24), rng, toward(P, V_HAZE, 0.1), 1,
                 flowers=rng.choice(['#fffaf4', '#f6c6dc']))
        else:
            boulder(s, x, y, rng.uniform(30, 44), rng.uniform(12, 18), rng, P, 1)
            s.path(tufts_d([(x - 26, y + 2, 12, 5), (x + 24, y + 3, 10, 4)], rng), P['gr_d'])
    # the lower terrace bank between the east loop and the fourth path
    for x in range(1320, 1920, 30):
        y = 600 + 22 * smoothstep(1320, 1520, x)
        if rng.random() < 0.55:
            s.path(tufts_d([(x + rng.uniform(-10, 10), y + rng.uniform(12, 20), rng.uniform(10, 16), 5)], rng), P['gr_d'])
    # ---- toward the plateau: the land opens, a pale crest, luminous air where the path leaves
    for x in place_along(rng, 2100, W, lambda x: rng.uniform(140, 260)):
        y = rng.uniform(560, 590) - 20 * smoothstep(2200, 2500, x)
        boulder(s, x, y, rng.uniform(26, 50), rng.uniform(14, 24), rng, P, 1)
    standing_rock(s, 2236, 600, 0.9, rng, P)
    # ---- grass texture
    bl, bm, bd = [], [], []

    def on_path(x, y):
        for c in V_CORRIDORS:
            pts = c['pts']
            for (x0_, y0_), (x1_, y1_) in zip(pts, pts[1:]):
                if min(x0_, x1_) - 10 <= x <= max(x0_, x1_) + 10:
                    t = 0 if x1_ == x0_ else (x - x0_) / (x1_ - x0_)
                    yy = y0_ + (y1_ - y0_) * max(0, min(1, t))
                    if abs(y - yy) < c['hw'] * 1.3 + 4:
                        return True
        for p in V_PLAZAS:
            if ((x - p['x']) / (p['rx'] + 8)) ** 2 + ((y - p['y']) / (p['ry'] + 6)) ** 2 < 1:
                return True
        return False

    def in_water(x, y):
        if y < 466:
            return False
        c = min(V_STREAM, key=lambda p: abs(p[1] - y))
        return abs(x - c[0]) < stream_w(x, y) / 2 + 14

    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 30)):
        y = rng.uniform(top(x) + 4, 700)
        if on_path(x, y) or in_water(x, y):
            continue
        hh = 6 + 14 * (y - 470) / 230
        (bm if y < 640 else bd).append((x, y, hh, 3 if y < 600 else 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 40)):
        y = top(x) + rng.uniform(2, 14)
        bl.append((x, y, rng.uniform(6, 10), 3))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.45)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.65)
    s.path(tufts_d(bd, rng), P['gr_dd'], 0.9)
    # grass bunches with warm-lit tips
    tips, bunches = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(10, 26)):
        y = rng.uniform(top(x) + 14, 714)
        if on_path(x, y) or in_water(x, y):
            continue
        k = pk(y)
        bunches.append((x, y, rng.uniform(9, 17) * k, 5))
        if rng.random() < 0.55:
            tips.append((x + rng.uniform(-3, 3), y - rng.uniform(3, 7) * k, rng.uniform(5, 9) * k, 3))
    # the near meadow (closest to the viewer): denser, taller bunches
    for x in place_along(rng, 0, W, lambda x: rng.uniform(7, 16)):
        y = rng.uniform(618, 718)
        if on_path(x, y) or in_water(x, y):
            continue
        k = pk(y)
        bunches.append((x, y, rng.uniform(12, 22) * k, 6))
        if rng.random() < 0.5:
            tips.append((x + rng.uniform(-4, 4), y - rng.uniform(4, 9) * k, rng.uniform(6, 11) * k, 3))
    s.path(tufts_d(bunches, rng), P['gr_m'], 0.92)
    s.path(tufts_d(tips, rng), P['gr_h'], 0.55)
    # little white and pale violet flowers in the grass, in small clusters
    whites, violets = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 70)):
        y = rng.uniform(top(x) + 20, 712)
        if on_path(x, y) or in_water(x, y):
            continue
        k = pk(y)
        tgt = whites if rng.random() < 0.7 else violets
        for _ in range(rng.randint(2, 6)):
            tgt.append((x + rng.uniform(-14, 14) * k, y + rng.uniform(-5, 5) * k, rng.uniform(1.5, 2.7) * k))
    flower_dots(s, whites, '#fffaf4', '#ffe28a')
    flower_dots(s, violets, '#c8b8f4', '#fff2c4')
    # framing shrubs along the bottom edge (below the walk area; not over the stream)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(380, 700)):
        if 1880 < x < 2080:
            continue
        bush(s, x, 744, rng.uniform(140, 220), rng.uniform(40, 56), rng, toward(P, V_SHADOW, 0.12), 1,
             flowers='#fffaf4' if rng.random() < 0.5 else None)
    # the exit: the path rises into luminous air toward the plateau
    ex = V_EXIT
    s.circle(ex + 120, 540, 320, glow_grad(s, '#fbf8ff', 0.75))
    s.circle(ex + 180, 480, 220, glow_grad(s, '#e6e0ff', 0.35))
    s.rect(ex - 260, 440, W - ex + 260, 280, s.lin([(0, V_HAZE, 0), (1, V_HAZE, 0.55)], ex - 260, 0, W, 0, user=True))
    return s


# --------------------------------------------------------------------------
# fore
# --------------------------------------------------------------------------
def leaf_cluster(s, x, base, w, h, rng, P, flowers=True):
    """Broad-leaved foreground plants with a few white flowers (board, bottom left)."""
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
    s.path(''.join(d[: len(d) // 2]), P['leaf_d'])
    s.path(''.join(d[len(d) // 2:]), P['leaf_m'], 0.95)
    if flowers:
        for _ in range(rng.randint(2, 5)):
            fx, fy = x + rng.uniform(-w * 0.4, w * 0.4), base - h * rng.uniform(0.5, 0.95)
            r = rng.uniform(5, 9)
            for k in range(6):
                aa = k * TAU / 6 + rng.uniform(-0.1, 0.1)
                px, py = fx + math.cos(aa) * r, fy + math.sin(aa) * r * 0.8
                s.ellipse(px, py, r * 0.72, r * 0.42, '#fbf8ff', 0.9,
                          ' transform="rotate(%s %s %s)"' % (f(math.degrees(aa)), f(px), f(py)))
            s.circle(fx, fy, r * 0.32, '#f2cf6e', 0.95)


def valley_fore():
    W = layer_w(VALLEY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('valley-fore-v4')
    P = toward(toward(V_PAL, V_SHADOW, 0.2), '#9a96e0', 0.08)
    # a spruce framing the left edge at the start (defocused)
    s.open('filter="%s"' % s.blur(2.6))
    spire_pine(s, -10, 780, 820, random.Random('fore-pine'), spruce_pal(P), 1, lod=0.9)
    s.close()
    # low foliage along the bottom edge (below the walk area), defocused; a gap at the stream
    gap = (to_layer(V_CROSS[0] - 120, 1.25), to_layer(V_CROSS[1] + 120, 1.25))
    s.open('filter="%s"' % s.blur(2.4, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(160, 380)):
        if gap[0] < x < gap[1]:
            continue
        for _ in range(rng.randint(4, 8)):
            items.append((x + rng.uniform(-90, 90), rng.uniform(722, 746), rng.uniform(26, 50), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 200, W, lambda x: rng.uniform(560, 900)):
        if gap[0] - 120 < x < gap[1] + 120:
            continue
        leaf_cluster(s, x, 760, rng.uniform(160, 260), rng.uniform(70, 96), rng, P, flowers=rng.random() < 0.75)
    for x in place_along(rng, 520, W, lambda x: rng.uniform(900, 1300)):
        if gap[0] - 160 < x < gap[1] + 160:
            continue
        boulder(s, x, 762, rng.uniform(120, 180), rng.uniform(60, 80), rng, v_rock(P, V_ROCK_NEAR), 1)
    s.close()
    return s


# --------------------------------------------------------------------------
# sprites (depth-sorted by the scene)
# --------------------------------------------------------------------------
def write_sprites():
    P = V_PAL
    for name, svg in (('stone', sprite_stone(P)), ('grove', sprite_grove(P)), ('pine', sprite_pine(P))):
        svg.save(os.path.join('valley', name + '.svg'))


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


def moss_clump(svg, x, y, w, h, rng, dark='#4a7a5a', mid='#78aa66', light='#c4dc8c'):
    svg.path(smooth_closed(blob_pts(x, y, w, h, rng, 11, 0.32), 0.9), dark, 0.95)
    svg.path(smooth_closed(blob_pts(x + w * 0.1, y - h * 0.2, w * 0.72, h * 0.62, rng, 9, 0.3), 0.9), mid, 0.95)
    circles(svg, [(x + rng.uniform(-w, w) * 0.6, y - h * rng.uniform(0, 0.6), rng.uniform(0.8, 1.8)) for _ in range(int(3 + w / 3))],
            light, 0.85)


def slab(svg, outline, rng):
    """One plain weathered slab of pale stone: lit from the right (the low sun), the sky's cool
    lavender on the shaded left, big planes, lichen, cracks and moss. No carving."""
    pts = rough_pts(outline, rng, 1.6, 3)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w = x1 - x0
    body = svg.lin([(0, '#7770b6'), (0.38, '#a49cd2'), (0.7, '#dccfe6'), (1, '#f2e6ee')], x0, 0, x1, 0, user=True)
    svg.path(smooth_closed(pts, 0.55), body)
    # big planes: a vertical ridge splits the face into a shaded left plane and a lit right plane
    rx_ = x0 + w * rng.uniform(0.5, 0.58)
    ridge = [(rx_ + rng.uniform(-3, 3), y) for y in range(int(y0 + 14), int(y1 - 4), 14)]
    svg.path(smooth_closed([(rx_ + 2, y0 + 16)] + [(x1 - 3 - rng.uniform(0, 2), y0 + 20 + (y1 - y0 - 30) * t / 6) for t in range(7)]
                           + [(rx_ + 3, y1 - 6)], 0.6), '#fbf4f8', 0.3)
    svg.path(smooth_closed(taper(ridge, 2.4, 1.2), 0.8), '#5a529c', 0.3)
    # top bevel (sky light) and a cool shaded foot
    svg.path(smooth_closed([(x0 + w * 0.15, y0 + 14), (x0 + w * 0.45, y0 + 4), (x0 + w * 0.8, y0 + 10), (x0 + w * 0.6, y0 + 22),
                            (x0 + w * 0.25, y0 + 24)], 0.7), '#fdf8ff', 0.6)
    svg.rect(x0, y1 - 26, w, 26, svg.lin([(0, '#3d3a8a', 0), (1, '#3d3a8a', 0.4)], 0, y1 - 26, 0, y1, user=True))
    # small facets and chips
    for _ in range(16):
        fx = rng.uniform(x0 + 6, x1 - 10)
        fy = rng.uniform(y0 + 20, y1 - 24)
        fw = rng.uniform(5, 13)
        fh = rng.uniform(6, 16)
        pts2 = [(fx, fy), (fx + fw, fy + rng.uniform(-2, 2)), (fx + fw * rng.uniform(0.6, 1.0), fy + fh), (fx - fw * 0.1, fy + fh * 0.8)]
        lightc = fx > rx_
        svg.path(smooth_closed(pts2, 0.4), '#fffafd' if lightc else '#5e56a0', rng.uniform(0.12, 0.24))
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
    svg.path(''.join(d), '#463e86', 0.55)
    # lichen: pale rosettes, and fine speckles
    circles(svg, [(rng.uniform(x0 + 6, x1 - 6), rng.uniform(y0 + 16, y1 - 20), rng.uniform(1.4, 3.4)) for _ in range(12)],
            '#eef2cc', 0.45)
    circles(svg, [(rng.uniform(x0 + 4, x1 - 4), rng.uniform(y0 + 10, y1 - 6), rng.uniform(0.5, 1.1)) for _ in range(70)],
            '#fbf6ff', 0.35)
    circles(svg, [(rng.uniform(x0 + 4, x1 - 4), rng.uniform(y0 + 10, y1 - 6), rng.uniform(0.5, 1.0)) for _ in range(50)],
            '#4e4690', 0.3)
    # warm rim light down the right edge (the low sun)
    rim = sorted([p for p in pts if p[0] > x0 + w * 0.72], key=lambda p: p[1])
    if len(rim) > 3:
        inner = [(px - 3.5, py) for px, py in rim[::-1]]
        svg.path(smooth_closed(rim + inner, 0.6), V_RIM, 0.55)
    # moss: a cap on top, clumps on ledges, a trail down the shaded edge
    moss_clump(svg, x0 + w * 0.36, y0 + 8, w * 0.2, 3.6, rng)
    moss_clump(svg, x0 + w * 0.62, y0 + 11, w * 0.12, 2.8, rng)
    for _ in range(3):
        my = rng.uniform(y0 + 40, y1 - 30)
        moss_clump(svg, x0 + rng.uniform(4, 10), my, rng.uniform(3, 5), rng.uniform(4, 8), rng)
    moss_clump(svg, x0 + w * rng.uniform(0.3, 0.7), y1 - 8, w * 0.3, 6, rng)


def lean(pts, base, k):
    """Shear an outline so it leans (k px per px of height; negative leans left)."""
    return [(x + k * (base - y), y) for x, y in pts]


def sprite_stone(P):
    """The split standing stone: two plain weathered slabs leaning a little apart, one white
    flower in the crack. Canvas 220 x 250; the base centre is at (110, 240)."""
    s = Svg(220, 250)
    rng = random.Random('valley-stone-3')
    base = 240
    s.ellipse(106, base - 2, 100, 10, P['shadow'], 0.35)
    left = [(36, base), (31, base - 60), (34, base - 130), (44, base - 186), (62, base - 218), (86, base - 228), (104, base - 210),
            (110, base - 160), (112, base - 90), (110, base - 30), (106, base)]
    right = [(114, base), (113, base - 60), (116, base - 128), (126, base - 170), (148, base - 190), (166, base - 182),
             (178, base - 140), (184, base - 80), (182, base)]
    left = lean(left, base, -0.055)
    right = lean(right, base, 0.07)
    # the crack between them: deep violet shade, a little sky light at its top
    crack = lean([(102, base - 4), (106, base - 175)], base, -0.055) + lean([(118, base - 186), (126, base - 170)], base, 0.07) + \
        lean([(116, base - 120), (116, base - 4)], base, 0.07)
    s.path(poly(crack), '#2c2866')
    s.path(poly(lean([(108, base - 150), (112, base - 182)], base, 0) + [(124, base - 186), (118, base - 140)]), '#6a62b0', 0.5)
    slab(s, left, rng)
    slab(s, right, rng)
    # the flower in the crack: a thin stem and one white six-petal flower
    sx, sy = 113, base - 122
    s.path(smooth_closed(taper([(112, base - 46), (110, base - 78), (113, base - 102), (sx, sy + 4)], 2.2, 1.2), 0.8), '#5e9a52')
    s.path(smooth_closed([(111, base - 76), (101, base - 84), (97, base - 94), (106, base - 88)], 0.8), '#7cb860')
    s.path(smooth_closed([(113, base - 92), (122, base - 99), (126, base - 108), (117, base - 101)], 0.8), '#5e9a52')
    s.circle(sx, sy, 15, glow_grad(s, '#ffffff', 0.55))
    for k in range(6):
        a = k * TAU / 6 - math.pi / 2
        px, py = sx + math.cos(a) * 4.6, sy + math.sin(a) * 4.0
        s.add('<ellipse cx="%s" cy="%s" rx="4.2" ry="2.2" fill="#ffffff" transform="rotate(%s %s %s)"/>'
              % ('%.1f' % px, '%.1f' % py, '%.1f' % math.degrees(a), '%.1f' % px, '%.1f' % py))
    s.circle(sx, sy, 1.9, '#f0c85a')
    # grass and flowers at the foot
    s.path(tufts_d([(44, base + 2, 18, 8), (180, base + 2, 16, 8), (112, base + 3, 12, 6), (80, base + 2, 15, 6),
                    (150, base + 2, 13, 6)], rng), '#357c62')
    s.path(tufts_d([(60, base + 2, 12, 5), (130, base + 2, 11, 5), (170, base + 3, 10, 4)], rng), '#8ccf86', 0.95)
    flower_dots(s, [(rng.uniform(30, 194), base - rng.uniform(-2, 8), rng.uniform(1.4, 2.4)) for _ in range(18)],
                '#fffaf4', '#ffe28a')
    return s


def sprite_grove(P):
    """Trees standing between the east loop's legs. Canvas 520 x 300, base line at y=290 (world y 543)."""
    s = Svg(520, 300)
    rng = random.Random('valley-grove')
    Pg = toward(P, V_HAZE, 0.2)
    Ps = spruce_pal(Pg)
    base = 290
    s.ellipse(250, base, 240, 10, P['shadow'], 0.28)
    spire_pine(s, 120, base, 230, rng, Ps, 1, lod=0.9)
    round_tree(s, 230, base + 2, 170, rng, Pg, 1, lod=0.9)
    spire_pine(s, 330, base, 270, rng, Ps, 1, lod=0.9)
    spire_pine(s, 420, base + 2, 190, rng, Ps, 1, lod=0.8)
    for x, w, h in ((70, 80, 30), (190, 100, 34), (290, 90, 28), (380, 110, 36), (470, 70, 26)):
        bush(s, x, base + 4, w, h, rng, P, 1, flowers='#fffaf4' if rng.random() < 0.5 else None)
    return s


def sprite_pine(P):
    """One spruce and a bush in front of the west loop's bend. Canvas 200 x 290, base at y=280 (world y 584)."""
    s = Svg(200, 290)
    rng = random.Random('valley-pine')
    base = 280
    s.ellipse(96, base, 80, 7, P['shadow'], 0.28)
    spire_pine(s, 92, base, 250, rng, spruce_pal(toward(P, V_HAZE, 0.06)), 1, lod=0.9)
    bush(s, 70, base + 4, 90, 30, rng, P, 1)
    bush(s, 140, base + 4, 70, 24, rng, P, 1, flowers='#fffaf4')
    return s
