# World 1 - Forest of Whispers (v2.1: v1's forest, compressed, under the cosmic-day sky).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_forest() -> (layers, layout).
#
# The owner liked v1's forest (git show bdb29ac:tools/art/forest.py): tall rounded rock
# pillars in the background, a few blossom trees and bonsai pines ("not too many trees"),
# bushes and a sandy path. This keeps v1's objects and their relative arrangement,
# compressed from 3840 to 2600 px, under the shared cosmic sky (cosmic_sky(), accent
# 'forest': soft peach-gold with a touch of teal). Nothing man-made except the wind chime.
#
# Cosmic day, not night: the land stays lit and saturated. Light comes from the bright
# horizon on the right (the low sun): warm peach on the right faces of the pillars, warm
# rims on trunks; shade sides take the cool lavender of the deep sky; mist is luminous
# peach-ivory, never grey.
#
# Walk (world x, 150 px/s):
#      150  spawn at the trailhead (a blossom tree, v1)
#      780  the older traveller (v1's lines; seen ahead from the spawn) ~4 s
#   780-1580  a brook in the meadow below the path; the warm light
#            glints in it beside the path at ~1150                    ~4.5 s
#     1975  the old pine; its long low branch holds the wind chime at ~2140   ~6.5 s
#     2430  exit mist (the lake beyond); exit at 2510                  ~2.5 s
#
# Dynamic parts (ForestScene): the chime (forest/chime.svg) on its cord at `chime`, the
# fireflies, the warm light in the brook, the exit mist, the constellation, the NPC.

FOREST_W = 2600
F_HAZE = '#fde2cc'          # luminous peach-ivory air near the horizon
F_HAZE_FAR = '#f2d2d6'      # the far pillars sink into a rosier glow
F_SHADOW = '#2e2a62'        # cool violet shade (vignette tint, shadows)
F_PAL = {
    # v1's palette re-tuned for daylight under a deep-blue sky: more saturated, warm rims
    'trunk': '#4e2f3c', 'trunk_l': '#d08a62',
    'leaf_dd': '#1d4c4c', 'leaf_d': '#2a6b5e', 'leaf_m': '#3e9473', 'leaf_l': '#7cc688', 'leaf_h': '#ecf3a6',
    'bl_dd': '#8c3f8c', 'bl_d': '#bd5ea6', 'bl_m': '#ea8cc0', 'bl_l': '#ffb9d3', 'bl_h': '#fff0e4',
    'rock_dd': '#57508e', 'rock_d': '#7c74b2', 'rock_m': '#d7b4c4', 'rock_l': '#ffe2cc', 'moss': '#82c27a',
    'gr_dd': '#2a6658', 'gr_d': '#357c5e', 'gr_m': '#4ea866', 'gr_l': '#8ecf74', 'gr_h': '#e6f29e',
    'path_d': '#c29a7a', 'path_m': '#e6c6a0', 'path_l': '#f8e6c4',
    'shadow': '#2e2a62',
}
# the pillars: cool lavender shade (sky), warm peach light (the horizon on the right)
F_ROCK_FAR = {'rock_dd': '#8c80c2', 'rock_d': '#a596d0', 'rock_m': '#f6c8b6', 'rock_l': '#ffe8d4'}
F_ROCK_FRONT = {'rock_dd': '#7166b0', 'rock_d': '#8f80c4', 'rock_m': '#f2bca6', 'rock_l': '#ffe4cc'}
F_ROCK_MID = {'rock_dd': '#6a5fa8', 'rock_d': '#8476bc', 'rock_m': '#ebb3a6', 'rock_l': '#ffdcc6'}

F_NPC = (780, 578)          # v2.2 polish: ~4 s from the spawn, seen ahead the whole way
F_STREAM = (760, 1600, 646)      # x0, x1, water line (the brook in the meadow below the path)
F_GLINT = (1150, 664)            # the warm light in the brook, beside the path
F_PINE = (1975, 548)             # the old pine: trunk base
F_CHIME = (2140, 318)            # where the chime's cord meets the pine's low branch
F_EXIT_MIST = (2430, 560)
F_EXIT = 2510
F_GLIMMERS = ((560, 470), (1300, 486), (1820, 470), (2320, 500))


def forest_density(X):
    """0..1 tree density along the forest (world coords): open trailhead, fuller middle,
    an open clearing around the old pine, thinning into the exit mist (v1, compressed)."""
    d = 0.35 + 0.65 * smoothstep(560, 1000, X)
    d *= 1 - 0.55 * smoothstep(1700, 1880, X)
    d *= 1 - 0.6 * smoothstep(2250, 2450, X)
    return d


def with_rock(P, R):
    out = dict(P)
    out.update(R)
    return out


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def f_sky():
    return cosmic_sky(
        accent='forest', horizon=452, band=310, sun=(1010, 410, 24),
        milky={'x0': -60, 'y0': 250, 'x1': 1340, 'y1': -20, 'width': 200, 'strength': 1.2},
        clouds={'high': [(250, 120, 360), (760, 70, 300), (1120, 178, 320)],
                'low': [(150, 404, 380, 54), (600, 372, 300, 40), (1170, 398, 420, 58)]},
        seed='forest-sky')


def f_far():
    W = FOREST_W
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('forest-far')
    nz = Noise('forest-far-n')
    back = with_rock(toward(F_PAL, F_HAZE_FAR, 0.7), F_ROCK_FAR)
    front = with_rock(toward(F_PAL, F_HAZE_FAR, 0.55), F_ROCK_FRONT)
    far.path(ridge_d(0, lwf, lambda x: 424 - 56 * (0.5 + 0.5 * nz.fbm(x / 260)), VH), mix(back['rock_d'], F_HAZE_FAR, 0.35))
    tiny = lambda P: (lambda x, y: pine_tree(far, x, y + 4, rng.uniform(34, 56), rng, P, 1, lod=0.2))
    for x in place_along(rng, 40, lwf, lambda x: rng.uniform(170, 320)):
        pillar(far, x, 470, rng.uniform(80, 160), rng.uniform(150, 330), rng, back, 1, lod=0.3)
    vband(far, lwf, 250, 470, F_HAZE_FAR, 0, 0.5)
    for x in place_along(rng, 110, lwf, lambda x: rng.uniform(260, 420)):
        if rng.random() < 0.8:
            big = rng.random() < 0.3
            pillar(far, x, 480, rng.uniform(170, 240) if big else rng.uniform(100, 170),
                   rng.uniform(380, 450) if big else rng.uniform(200, 320), rng, front, 1, lod=0.5,
                   cap=tiny(toward(F_PAL, F_HAZE_FAR, 0.45)) if rng.random() < 0.6 else None)
    far.path(ridge_d(0, lwf, lambda x: 452 - 22 * (0.5 + 0.5 * nz.fbm(x / 140 + 9)), VH),
             mix(F_PAL['gr_m'], F_HAZE, 0.45))
    vband(far, lwf, 330, 470, F_HAZE, 0, 0.62, extend=VH)
    return far


def f_mid():
    W = FOREST_W
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('forest-mid')
    nz = Noise('forest-mid-n')
    P1 = with_rock(toward(F_PAL, F_HAZE, 0.42), F_ROCK_MID)
    P2 = toward(F_PAL, F_HAZE, 0.32)
    for x in place_along(rng, 0, lwm, lambda x: rng.uniform(380, 640)):
        pillar(mid, x, 470, rng.uniform(120, 200), rng.uniform(170, 290), rng, P1, 1, lod=0.7,
               cap=(lambda px, py: pine_tree(mid, px, py + 6, rng.uniform(50, 80), rng, P2, 1, lod=0.4))
               if rng.random() < 0.5 else None)
    base = lambda x: 470 - 14 * nz.fbm(x / 200)
    vband(mid, lwm, 330, 470, F_HAZE, 0, 0.3)
    mid.path(ridge_d(0, lwm, base, VH), mix(P2['gr_m'], F_HAZE, 0.12))
    items = []
    for x in place_along(rng, 30, lwm, lambda x: rng.uniform(110, 220) / (0.3 + forest_density(to_world(x, 0.35)))):
        items.append(x)
    for x in items:
        by = base(x) + rng.uniform(2, 10)
        if rng.random() < 0.4:
            pine_tree(mid, x, by, rng.uniform(130, 220), rng, P2, 1, lod=0.55)
        else:
            blossom_tree(mid, x, by, rng.uniform(140, 210), rng, P2, 1, depth=2, lod=0.45)
    vband(mid, lwm, 410, 486, F_HAZE, 0, 0.5, extend=VH)
    return mid


def f_near():
    W = FOREST_W
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('forest-near')
    nz = Noise('forest-near-n')
    P = toward(F_PAL, F_HAZE, 0.1)
    nbase = lambda x: 494 - 10 * nz.fbm(x / 180)
    g = near.lin([(0, mix(P['gr_l'], F_HAZE, 0.25)), (0.25, P['gr_m']), (1, P['gr_d'])], 0, 480, 0, 720, user=True)
    near.path(ridge_d(0, lwn, nbase, VH), g)
    trees = []
    x = -60
    while x < lwn + 60:
        X = to_world(x, 0.7)
        dns = forest_density(X)
        gap = nz.fbm(x / 500 + 3) > 0.35   # occasional clearings = negative space
        if not gap and rng.random() < 0.3 + 0.7 * dns:
            trees.append((x + rng.uniform(-30, 30), rng.random()))
        x += rng.uniform(190, 300) / (0.35 + 0.8 * dns)
    shafts = []
    for tx, kind in trees:
        by = nbase(tx) + rng.uniform(6, 18)
        size = rng.random()
        hs = rng.uniform(600, 720) if size > 0.85 else (rng.uniform(230, 310) if size < 0.25 else rng.uniform(350, 520))
        if kind < 0.5:
            blossom_tree(near, tx, by, hs, rng, P, 1, depth=3, lod=1.0, spread=1.05)
        else:
            pine_tree(near, tx, by, hs * 0.92, rng, P, 1, lod=1.0)
        if rng.random() < 0.6:
            boulder(near, tx + rng.uniform(-90, 90), by + 6, rng.uniform(40, 90), rng.uniform(26, 50), rng, P, 1)
        if rng.random() < 0.7:
            bush(near, tx + rng.uniform(-120, 120), by + 8, rng.uniform(60, 110), rng.uniform(30, 50), rng, P, 1,
                 flowers=P['bl_l'] if rng.random() < 0.6 else None)
        shafts.append(tx)
    vband(near, lwn, 430, 520, F_HAZE, 0, 0.36)
    # soft low shafts of light between the trees, slanting from the bright horizon on the right
    # (they begin under the canopies: no sunbeams across the starry sky)
    for i in range(0, len(shafts) - 1, 2):
        xm = (shafts[i] + shafts[i + 1]) / 2
        if rng.random() < 0.75:
            light_shaft(near, xm + 120, rng.uniform(50, 90), xm - 50, rng.uniform(120, 190), 280, 540,
                        '#ffe6c0', rng.uniform(0.2, 0.3))
    return near


def chime_pine(s, x, base, rng, P):
    """The old pine of the chime clearing (v1's bonsai pine, grown large): an S-curved trunk,
    a long low branch reaching right over the path (the chime hangs from it at F_CHIME),
    flat tiers of needles, warm rim light on the right."""
    cx, cy = F_CHIME
    trunk = [(x, base + 4), (x - 26, base - 80), (x - 40, base - 170), (x - 18, base - 250), (x + 30, base - 320),
             (x + 44, base - 390), (x + 20, base - 450), (x - 6, base - 486)]
    roots(s, x, base, 34, P['trunk'])
    for side, ln in ((-1, 84), (1, 76)):
        limb(s, [(x + side * 12, base - 30), (x + side * 40, base - 6), (x + side * ln, base + 4)], 26, 4, P['trunk'])
    # the low branch: leaves the trunk, dips a little, passes over the chime point, lifts at the tip
    br = [(x - 30, base - 210), (x + 40, base - 226), (cx - 70, cy + 2), (cx, cy - 1), (cx + 60, cy - 12), (cx + 104, cy - 36)]
    limb(s, br, 26, 7, P['trunk'], P['trunk_l'], 1, 0.55)
    # upper limbs
    up1 = [(x + 34, base - 340), (x + 96, base - 372), (x + 170, base - 380)]
    up2 = [(x + 6, base - 296), (x - 64, base - 326), (x - 150, base - 336)]
    up3 = [(x + 30, base - 430), (x + 76, base - 460), (x + 130, base - 466)]
    for b, w0 in ((up1, 18), (up2, 18), (up3, 14)):
        limb(s, b, w0, 6, P['trunk'], P['trunk_l'], 1, 0.5)
    limb(s, trunk, 56, 18, P['trunk'], P['trunk_l'], 1, 0.6)
    # warm rim along the trunk's right edge (the horizon light)
    s.path(smooth_closed(taper([(px + 15 - i * 1.4, py) for i, (px, py) in enumerate(trunk)], 4, 2), 0.9), '#ffd9a8', 0.55)
    # bark creases
    d = []
    for k in range(6):
        ox = rng.uniform(-14, 10)
        y0 = base - rng.uniform(20, 160)
        L = rng.uniform(60, 160)
        d.append('M%s %sq%s %s %s %s' % (f(x + ox), f(y0), f(rng.uniform(-6, 6)), f(-L / 2), f(rng.uniform(-4, 6)), f(-L)))
    s.add('<path d="%s" stroke="%s" stroke-width="3" fill="none" opacity="0.3" stroke-linecap="round"/>' % (''.join(d), '#2a1a26'))
    # tiers of needles (flat pads), lower ones over the branch tip, a crown on top
    pads = [(cx + 70, cy - 40, 150), (cx - 40, cy - 18, 120), (up1[-1][0] + 20, up1[-1][1] - 4, 190),
            (up2[-1][0] - 10, up2[-1][1] - 2, 180), (up3[-1][0] - 10, up3[-1][1] - 6, 200), (x - 20, base - 486, 210)]
    pads.sort(key=lambda p: -p[1])
    for px, py, pw in pads:
        pine_pad(s, px, py, pw, rng, P, 1, 1.0)
    # moss on the branch where the cord is tied, a little light on the clearing floor
    s.path(scallop(cx - 26, cy - 9, 30, 6, rng, 10, 0.3), P['moss'], 0.85)


def forest_ground():
    W = FOREST_W
    s = Svg(W, VH)
    rng = random.Random('forest-ground')
    nz = Noise('forest-ground-n')
    P = F_PAL
    top = lambda x: 506 - 8 * nz.fbm(x / 160)
    ground_base(s, W, top, P, F_HAZE)
    # broad warm light and soft cool shade over the ground (dappled day light)
    sunp = glow_grad(s, '#fff0b8', 0.5)
    shd = glow_grad(s, '#3d3a8a', 0.26)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, rng.uniform(600, 690), rng.uniform(160, 300), rng.uniform(26, 50), shd)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(180, 320)):
        s.ellipse(x, rng.uniform(540, 640), rng.uniform(90, 200), rng.uniform(14, 30), sunp)
    # path
    ptop, pbot = path_edges(nz, W, 568, 612)

    def path_shape(pad):
        xs = list(range(-20, W + 40, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    s.path(path_shape(6), P['path_d'], 0.35)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.5, P['path_m']), (1, P['path_d'])]))
    # dappled light on the path
    for x in place_along(rng, 60, W, lambda x: rng.uniform(70, 160)):
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-12, 12), rng.uniform(26, 70), rng.uniform(3, 7),
                  '#fff6dc', rng.uniform(0.2, 0.36))
    # pebbles
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 110)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(3, 7), rng.uniform(1.6, 3)))
    ellipses(s, [(a, b + 1, c, d) for a, b, c, d in peb], P['path_d'])
    ellipses(s, [(a - 1, b, c * 0.7, d * 0.6) for a, b, c, d in peb], P['path_l'])
    # back edge: shrubs, boulders, tufts (behind the walk band); the clearing stays open
    px0, _ = F_PINE
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(90, 200)):
        if abs(x - px0) < 120:
            continue
        items.append((top(x) + rng.uniform(8, 30), x))
    items.sort()
    for y, x in items:
        r = rng.random()
        if r < 0.45:
            bush(s, x, y + 14, rng.uniform(50, 110), rng.uniform(26, 46), rng, P, 1,
                 flowers=rng.choice([P['bl_l'], '#fff4fb', P['bl_m']]) if rng.random() < 0.7 else None)
        elif r < 0.7:
            boulder(s, x, y + 14, rng.uniform(34, 80), rng.uniform(22, 44), rng, P, 1)
        else:
            s.path(tufts_d([(x, y + 14, rng.uniform(18, 30), 7)], rng), P['gr_d'])
    # trailhead: a small blossom tree near the start (v1)
    blossom_tree(s, 90, 540, 300, random.Random('trail-tree'), P, 1, depth=3, lod=1.0, spread=1.1, lean=0.15)
    # the chime clearing: the old pine, a pool of warm light under the branch
    s.ellipse(F_CHIME[0] - 10, 586, 220, 34, glow_grad(s, '#fff0c4', 0.45))
    chime_pine(s, F_PINE[0], F_PINE[1], random.Random('chime-pine'), P)
    boulder(s, F_PINE[0] - 120, F_PINE[1] + 8, 62, 34, rng, P, 1)
    bush(s, F_PINE[0] + 96, F_PINE[1] + 10, 90, 40, rng, P, 1, flowers='#fff4fb')
    # the brook in the meadow below the path (the warm light glints in it)
    f_brook(s, rng, nz)
    # grass texture over everything
    sx0, sx1, swy = F_STREAM
    blades_d, blades_m, blades_l = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 34)):
        blades_l.append((x, top(x) + rng.uniform(4, 26), rng.uniform(9, 16), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(540, 660)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 6])
        if sx0 - 20 < x < sx1 + 20 and y > swy - 14:
            continue
        blades_m.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 40)):
        if sx0 - 30 < x < sx1 + 30:
            continue
        blades_d.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(blades_l, rng), P['gr_h'], 0.7)
    s.path(tufts_d(blades_m, rng), P['gr_l'], 0.8)
    s.path(tufts_d(blades_d, rng), P['gr_d'])
    # low flowering clumps cut by the bottom edge (below the walk band; not over the brook)
    for x in place_along(rng, 150, W, lambda x: rng.uniform(420, 760)):
        if sx0 - 80 < x < sx1 + 80:
            continue
        bush(s, x, 742, rng.uniform(130, 210), rng.uniform(44, 64), rng, P, 1,
             flowers=rng.choice([P['bl_m'], '#fff4fb', P['bl_l']]))
    # flowers: pink, white, a few softly glowing gold ones (slightly magical)
    pinks, whites, glows = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 70)):
        y = rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 715)])
        if sx0 < x < sx1 and y > swy - 10:
            continue
        (pinks if rng.random() < 0.55 else whites).append((x, y, rng.uniform(1.8, 3.4)))
    for x in place_along(rng, 200, W, lambda x: rng.uniform(260, 520)):
        y = rng.choice([rng.uniform(top(x) + 14, ptop(x) - 8), rng.uniform(pbot(x) + 14, 690)])
        if sx0 < x < sx1 and y > swy - 10:
            continue
        glows.append((x, y))
    flower_dots(s, pinks, '#ff9cc8', '#ffe6f4')
    flower_dots(s, whites, '#fffaf4', '#ffe9a8')
    gg = glow_grad(s, '#ffe9a8', 0.8)
    for x, y in glows:
        s.circle(x, y, 16, gg)
        s.circle(x, y, 2.6, '#fff8d8')
    # exit: the path dissolves into luminous mist (a hint of the lake's rose-lilac beyond)
    ex, ey = F_EXIT_MIST
    s.circle(ex + 130, 530, 330, glow_grad(s, '#fff2e4', 0.8))
    s.circle(ex + 200, 470, 220, glow_grad(s, '#f4cadc', 0.35))
    s.rect(ex - 240, 440, W - ex + 240, 280, s.lin([(0, F_HAZE, 0), (1, F_HAZE, 0.6)], ex - 240, 0, W, 0, user=True))
    return s


def f_brook(s, rng, nz):
    """A small brook crossing the meadow below the path: it comes up from the bottom edge,
    runs beside the path and leaves through the bottom edge again. It mirrors the sky:
    a luminous band along its far edge, deep blue with a few star glints toward the front."""
    x0, x1, wy = F_STREAM
    gx = F_GLINT[0]
    # the far edge: rises out of the bottom edge, runs at ~wy, sinks again
    rise = lambda x: smoothstep(x0, x0 + 220, x) * (1 - smoothstep(x1 - 220, x1, x))
    edge = lambda x: 732 - (732 - (wy + 4 * nz.fbm(x / 120 + 30))) * rise(x)
    near_ = lambda x: 740 - (740 - (wy + 30 + 6 * nz.fbm(x / 90 + 50))) * rise(x) * 0.35
    xs = list(range(int(x0), int(x1) + 1, 24))
    # the earthy lip of the far bank, then the water
    lip = [(x, edge(x) - 6) for x in xs]
    s.path(smooth_open([(x0 - 30, 740)] + lip + [(x1 + 30, 740)]) + 'Z', '#5e7a52')
    s.path(smooth_open([(x0 - 30, 740)] + [(x, edge(x) - 2) for x in xs] + [(x1 + 30, 740)]) + 'Z', '#3d5e4e')
    wat = [(x, edge(x) + 1) for x in xs]
    s.path(smooth_open([(x0 - 10, 742)] + wat + [(x1 + 10, 742)]) + 'Z',
           s.lin([(0, '#ffe6cc'), (0.05, '#d2bce8'), (0.18, '#8a86d4'), (0.42, '#4a56b0'), (0.7, '#2c3688'), (1, '#20286e')],
                 0, wy, 0, 730, user=True))
    # the luminous reflection along the far edge and a few star glints in the deep water
    s.rect(x0, wy - 2, x1 - x0, 12, s.lin([(0, '#fff2d8', 0), (0.5, '#fff2d8', 0.3), (1, '#fff2d8', 0)],
                                          x0, 0, x1, 0, user=True))
    stars = []
    for _ in range(46):
        x = rng.uniform(x0 + 120, x1 - 120)
        y = rng.uniform(edge(x) + 22, 726)
        stars.append((x, y, rng.uniform(0.7, 1.6)))
    circles(s, stars, '#eef0ff', 0.75)
    # current lines flowing right
    d = []
    for x in place_along(rng, x0 + 80, x1 - 80, lambda x: rng.uniform(26, 56)):
        y = rng.uniform(edge(x) + 8, 720)
        if y > edge(x) + 4:
            d.append('M%s %sq%s %s %s 0' % (f(x), f(y), f(rng.uniform(12, 24)), f(-2), f(rng.uniform(26, 60))))
    s.add('<path d="%s" stroke="#fdf6ff" stroke-width="1.3" fill="none" opacity="0.45"/>' % ''.join(d))
    # a calm glassy spot by the path where the warm light shows (the scene adds the light)
    s.ellipse(gx + 20, F_GLINT[1] + 4, 80, 9, glow_grad(s, '#fff6e2', 0.35))
    # mossy stones and reeds along the far bank (none right at the glint)
    for x in place_along(rng, x0 + 140, x1 - 120, lambda x: rng.uniform(90, 180)):
        if abs(x - gx) < 90:
            continue
        boulder(s, x, edge(x) + 4, rng.uniform(26, 46), rng.uniform(12, 20), rng, F_PAL, 1, moss=True)
    reeds = [(x, edge(x) + 2, rng.uniform(16, 28), 5) for x in place_along(rng, x0 + 160, x1 - 140, lambda x: rng.uniform(60, 130))
             if abs(x - gx) > 80]
    s.path(tufts_d(reeds, rng), '#2f6a52')


def forest_fore():
    W = layer_w(FOREST_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('forest-fore')
    P = toward(toward(F_PAL, F_SHADOW, 0.12), '#d49ad6', 0.1)
    bl = s.blur(2.4)
    # blossom branches dipping in from the top (framing only; clear of the chime)
    # (none at the top left at the trailhead: the chapter title sits there)
    for lx, side in ((1020, 1), (1900, -1), (2860, 1)):
        fore_branch(s, lx, side, rng, P, rng.uniform(380, 460), bl)
    # grass & blossom shrubs along the bottom edge (below the walk band); a gap at the brook glint
    glint = (to_layer(F_GLINT[0] - 160, 1.25), to_layer(F_GLINT[0] + 160, 1.25))
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 520)):
        if glint[0] < x < glint[1]:
            continue
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 740), rng.uniform(30, 64), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 600, W, lambda x: rng.uniform(900, 1400)):
        if glint[0] - 160 < x < glint[1] + 160:
            continue
        bush(s, x, 745, rng.uniform(140, 220), rng.uniform(60, 90), rng, P, 1, flowers=P['bl_m'])
    s.close()
    return s


def build_forest():
    W = FOREST_W
    sky, cosmic = f_sky()
    out = {
        'sky': sky, 'far': f_far(), 'mid': f_mid(), 'near': f_near(),
        'ground': forest_ground(), 'fore': forest_fore(),
    }
    chime_sprite().save(os.path.join('forest', 'chime.svg'))
    layout = {
        'world': 'forest', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 150, 'y': 590}, 'exit': {'x': F_EXIT},
        'tint': {'ambient': '#ffe9d2', 'shadow': F_SHADOW},
        'points': {
            'npc': {'x': F_NPC[0], 'y': F_NPC[1]},
            'chime': {'x': F_CHIME[0], 'y': F_CHIME[1]},
            'tree': {'x': F_PINE[0], 'y': F_PINE[1]},
            'stream': {'x0': F_STREAM[0], 'x1': F_STREAM[1], 'y': F_STREAM[2]},
            'glint': {'x': F_GLINT[0], 'y': F_GLINT[1]},
            'glimmers': [{'x': x, 'y': y} for x, y in F_GLIMMERS],
            'exitMist': {'x': F_EXIT_MIST[0], 'y': F_EXIT_MIST[1]},
        },
        'cosmic': cosmic,
    }
    return out, layout


def chime_sprite():
    """The bamboo wind chime with a paper slip (board): cord, a round wooden top, five bamboo tubes
    of different lengths, a wooden striker and a long cream paper slip with a faint ink leaf.
    64 x 160 design px; the hang point (cord top) is (32, 0); the scene rotates it about that point."""
    G = f.__globals__          # gen-art's own DEC controls f(); use 2 decimals for this small sprite
    old = G['DEC']
    G['DEC'] = 2
    s = Svg(64, 160)
    bam, bam_d, bam_l = '#c8a058', '#8a6a34', '#f0d8a0'
    wood, wood_d = '#7a5432', '#4a3220'
    s.add('<path d="M32 0V22" stroke="#e8d6b0" stroke-width="0.9"/>')
    s.path('M14 24Q16 17 32 16Q48 17 50 24Q48 28 32 28.6Q16 28 14 24Z', wood)
    s.path('M14 24Q16 17 32 16Q40 16.4 44 18Q30 19 20 25Q16 25.6 14 24Z', '#a87a4c', 0.8)
    s.path('M14 24Q16 27.8 32 28.6Q48 28 50 24L50 26Q48 30 32 30.6Q16 30 14 26Z', wood_d)
    for x, ln in ((18.5, 44), (25, 56), (32, 64), (39, 52), (45.5, 40)):
        s.add('<path d="M%s 29V33" stroke="#e8d6b0" stroke-width="0.5"/>' % f(x))
        s.rect(x - 2.4, 33, 4.8, ln, bam)
        s.rect(x - 2.4, 33, 1.4, ln, bam_l, 0.85)
        s.rect(x + 1.2, 33, 1.2, ln, bam_d, 0.7)
        for k in range(1, 3):
            s.rect(x - 2.6, 33 + ln * k / 3, 5.2, 1.1, bam_d)
        s.ellipse(x, 33 + ln, 2.4, 0.9, bam_d)
    # striker and the paper slip
    s.add('<path d="M32 30V104" stroke="#e8d6b0" stroke-width="0.6"/>')
    s.path(blob(32, 80, 6, 2.4, random.Random('striker'), 8, 0.05), wood)
    s.path('M26.5 104L37.5 104L38 156L26 156Z', '#fbf5e8')
    s.path('M34.6 104L37.5 104L38 156L34.4 156Z', '#e6dcc6', 0.8)
    s.add('<path d="M32 112Q29 122 32.6 134Q35 124 32 112Z" fill="#9aa88c" opacity="0.7"/>')
    s.add('<path d="M32.2 114V138" stroke="#7a8a6c" stroke-width="0.5" opacity="0.7"/>')
    G['DEC'] = old
    return s
