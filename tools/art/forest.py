# World 1 - Forest of Whispers. GDD §3 "Forest of Whispers", board-01 (top half).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_forest() -> (layers, layout).
#
# Board: golden late light from the upper right, warm earth path, sage and moss green,
# blossom pink, ruined stone arches / an aqueduct with small waterfalls in the middle
# distance, misty cliffs far away, a stream with cascades along the front, ferns and
# stone cairns, and a giant mossy tree whose low branch holds a bamboo wind chime with
# a paper slip. Cyan belongs only to the fireflies around the chime (dynamic, scene).
#
# Walk (world x):  0 trailhead (continues the village road, stone lantern)
#                  ~1360 spur A: a short climb to a mossy ledge with flowers (upper bank)
#                  ~2510 spur B: a pebble bank down to the stream (lower bank)
#                  ~2900.. cairns lead to the chime clearing under the giant tree (~3470)
#                  ~4200 exit mist (toward the lake: a hint of dusk lilac beyond)
#
# Dynamic parts (ForestScene): the chime sprite (forest/chime.svg) hanging at `chime`,
# fireflies, the warm light in the stream, the exit mist, the constellation.

FOREST_W = 4400
F_HAZE = '#efe0b8'
F_SHADOW = '#2a3420'
F_PAL = {
    'trunk': '#3e2c22', 'trunk_l': '#9a7448',
    'leaf_dd': '#20321c', 'leaf_d': '#324c26', 'leaf_m': '#587632', 'leaf_l': '#91aa48', 'leaf_h': '#e6dc7c',
    'bl_dd': '#9a4a68', 'bl_d': '#c86a88', 'bl_m': '#ea98b0', 'bl_l': '#f8c2cc', 'bl_h': '#fff0e6',
    'rock_dd': '#463f34', 'rock_d': '#665c4a', 'rock_m': '#938868', 'rock_l': '#d6c89c', 'moss': '#7c9a3a',
    'gr_dd': '#1c3016', 'gr_d': '#304c26', 'gr_m': '#587634', 'gr_l': '#8ca846', 'gr_h': '#dcd886',
    'path_d': '#94704a', 'path_m': '#c09a68', 'path_l': '#e4c892',
    'shadow': '#1e2a18',
}
F_LEAF = {'bl_dd': '#1a2a16', 'bl_d': '#2c4422', 'bl_m': '#4e6c2c', 'bl_l': '#80a03e', 'bl_h': '#a6b44e',
          'trunk': F_PAL['trunk'], 'trunk_l': F_PAL['trunk_l']}
F_SUN = '#fff1c4'

F_LANTERN = 300
F_FLOWERS = (1360, 486)          # the flower ledge (feet on the ledge)
F_FLOWER_SPAN = (1240, 1500)
F_BANK = (2510, 680)             # the pebble bank by the water
F_BANK_SPAN = (2370, 2650)
F_STREAM = (1860, 3420, 662)     # x0, x1, water line
F_TREE = (3470, 548)             # giant tree: trunk centre, base
F_CHIME = (3668, 318)            # where the chime's cord meets the branch
F_CAIRNS = (2900, 3150, 3360, 3590)
F_EXIT_MIST = (4210, 560)


# --------------------------------------------------------------------------
# pieces
# --------------------------------------------------------------------------
def waterfall(s, x, y0, y1, w, a=0.85, col='#f4fbff', mist=True):
    """A thin fall: a soft vertical strip, brighter in the middle, a little mist at the foot."""
    g = s.lin([(0, col, a * 0.5), (0.2, col, a), (1, col, a * 0.7)], 0, y0, 0, y1, user=True)
    s.path('M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (f(x - w / 2), f(y0), f(x - w * 0.62), f((y0 + y1) / 2),
                                                     f(x - w * 0.7), f(y1), f(x + w * 0.7), f(y1), f(x + w * 0.62),
                                                     f((y0 + y1) / 2), f(x + w / 2), f(y0)), g)
    s.rect(x - w * 0.12, y0, w * 0.24, y1 - y0, '#ffffff', a * 0.5)
    if mist:
        s.ellipse(x, y1, w * 2.6, w * 0.9, glow_grad(s, '#ffffff', a * 0.7))


def arch_ruin(s, x0, base, n, span, h, rng, P, sun=1, moss='#7c9a3a', falls=(), broken=0.5, vines=True):
    """Ruined aqueduct / arcade: piers, round arches, a broken parapet, moss on the top, vines,
    lit right faces. falls = arch indices that pour a little waterfall from the channel."""
    pier = span * 0.3
    x1 = x0 + n * span + pier
    top = base - h
    rad = (span - pier) / 2
    spring = base - h * 0.42
    # body with the openings cut out (evenodd)
    tops = []
    x = x0
    while x < x1:
        dy = rng.uniform(0, h * 0.16) if rng.random() < broken else rng.uniform(0, h * 0.03)
        tops.append((x, top + dy))
        x += rng.uniform(14, 34)
    tops.append((x1, top + rng.uniform(0, h * 0.05)))
    d = ['M%s %s' % (f(x0), f(base))] + ['L%s %s' % (f(px), f(py)) for px, py in tops] + ['L%s %sZ' % (f(x1), f(base))]
    for i in range(n):
        cx = x0 + pier + rad + i * span
        d.append('M%s %sL%s %sA%s %s 0 0 1 %s %sL%s %sZ' % (f(cx - rad), f(base + 1), f(cx - rad), f(spring),
                                                             f(rad), f(rad), f(cx + rad), f(spring), f(cx + rad),
                                                             f(base + 1)))
    s.path(''.join(d), P['rock_d'], 1, ' fill-rule="evenodd"')
    # lit faces of the piers (right side) and the deck
    for i in range(n + 1):
        px = x0 + i * span
        s.rect(px + pier * 0.55, top + h * 0.12, pier * 0.45, h * 0.88, P['rock_m'], 0.85)
        s.rect(px + pier * 0.86, top + h * 0.12, pier * 0.14, h * 0.88, P['rock_l'], 0.6)
    s.rect(x0, top + h * 0.06, x1 - x0, h * 0.06, P['rock_m'], 0.8)
    # inner shadow of each arch (cool, from the left) and voussoir hints
    for i in range(n):
        cx = x0 + pier + rad + i * span
        s.path('M%s %sL%s %sA%s %s 0 0 1 %s %sL%s %sZ' % (f(cx - rad), f(base), f(cx - rad), f(spring), f(rad), f(rad),
                                                          f(cx - rad * 0.2), f(spring - rad * 0.98), f(cx - rad * 0.55),
                                                          f(base)), P['rock_dd'], 0.35)
        s.add('<path d="M%s %sA%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="%s" opacity="0.5"/>' % (
            f(cx - rad - 3), f(spring), f(rad + 3), f(rad + 3), f(cx + rad + 3), f(spring), P['rock_l'], f(max(1, span * 0.03))))
    # stone courses
    dd = []
    for k in range(1, 6):
        yy = top + h * (0.12 + k * 0.15)
        dd.append('M%s %sH%s' % (f(x0), f(yy), f(x1)))
    s.add('<path d="%s" stroke="%s" stroke-width="1" opacity="0.25" fill="none"/>' % (''.join(dd), P['rock_dd']))
    # moss along the broken top, vines hanging down the piers
    mp = [(px, py + 2) for px, py in tops]
    s.path(smooth_open([(x0, top + h * 0.1)] + mp + [(x1, top + h * 0.1)]) + 'Z', moss, 0.9)
    if vines:
        dv = []
        for px, py in tops[::3]:
            if rng.random() < 0.5:
                L = h * rng.uniform(0.15, 0.5)
                dv.append('M%s %sq%s %s %s %s' % (f(px), f(py + 2), f(rng.uniform(-6, 6)), f(L / 2), f(rng.uniform(-4, 4)), f(L)))
        s.add('<path d="%s" stroke="%s" stroke-width="%s" fill="none" opacity="0.85" stroke-linecap="round"/>' % (
            ''.join(dv), moss, f(max(1.2, span * 0.025))))
    for i in falls:
        cx = x0 + pier + rad + i * span
        waterfall(s, cx, top + h * 0.1, base, max(4, span * 0.12), 0.8)
    return tops


def mossy_trunk(s, pts, w0, w1, P, moss, sun=1):
    limb(s, pts, w0, w1, P['trunk'], P['trunk_l'], sun, 0.55)
    mp = [(px - sun * w0 * 0.22, py) for px, py in pts]
    s.path(smooth_closed(taper(mp, w0 * 0.5, w1 * 0.3), 0.9), moss, 0.75)


def f_fern(s, x, base, h, rng, dark='#2a4a22', mid='#4c7a30', light='#9ab84a', lit=0.5):
    """Fern clump: arching fronds with paired leaflets, lit on the sun side."""
    for k in range(rng.randint(5, 8)):
        a = rng.uniform(-1.25, 1.25)
        pts, _ = bend_line(x, base, a, h * rng.uniform(0.7, 1.1), rng, bend=0.2, n=8, wob=0.02, droop=1.8)
        col = light if (a > 0.3 and rng.random() < lit) else (mid if a > -0.3 else dark)
        d = []
        for i in range(1, len(pts)):
            (ax, ay), (bx, by) = pts[i - 1], pts[i]
            dx, dy = bx - ax, by - ay
            L = math.hypot(dx, dy) or 1
            nx, ny = -dy / L, dx / L
            r = h * 0.13 * (1 - i / len(pts) * 0.75)
            for sd in (-1, 1):
                tx, ty = bx + nx * r * sd + dx * 0.3, by + ny * r * sd + dy * 0.3 + r * 0.25
                d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(ax), f(ay), f((ax + tx) / 2 + ny * 2), f((ay + ty) / 2 - nx * 2),
                                                             f(tx), f(ty), f((ax + tx) / 2 - ny), f((ay + ty) / 2 + nx),
                                                             f(bx), f(by)))
        s.path(''.join(d), col)
        s.add('<path d="%s" stroke="%s" stroke-width="1" fill="none"/>' % (smooth_open(pts), dark))


def cairn(s, x, base, n, rng, P, sun=1):
    """A stack of flat stones, largest at the bottom, a little moss."""
    y = base
    w = rng.uniform(34, 44)
    s.ellipse(x - sun * 4, base + 2, w * 0.7, 4, P['shadow'], 0.35)
    for i in range(n):
        hh = w * rng.uniform(0.32, 0.42)
        cx = x + rng.uniform(-3, 3)
        s.path(blob(cx, y - hh / 2, w / 2, hh / 2, rng, 9, 0.08), P['rock_d'])
        s.path(blob(cx + sun * w * 0.08, y - hh * 0.62, w * 0.36, hh * 0.3, rng, 8, 0.1), P['rock_m'])
        s.ellipse(cx + sun * w * 0.14, y - hh * 0.86, w * 0.18, hh * 0.1, P['rock_l'], 0.8)
        if rng.random() < 0.4:
            s.path(scallop(cx - sun * w * 0.15, y - hh * 0.9, w * 0.2, hh * 0.14, rng, 8, 0.3), P['moss'], 0.9)
        y -= hh * 0.86
        w *= rng.uniform(0.7, 0.82)


def light_pool(s, x, y, rx, ry, a=0.4):
    s.ellipse(x, y, rx, ry, glow_grad(s, '#fff0b8', a))


def giant_tree(s, x, base, rng, P, moss):
    """The giant mossy tree of the chime clearing: huge buttressed trunk, a long low branch reaching
    right (the chime hangs from it), hanging moss, a crown that leaves the frame at the top."""
    trunk = P['trunk']
    # buttress roots spreading over the ground (behind the walk band)
    for side, ln, a in ((-1, 210, 0.0), (-1, 130, 0.3), (1, 190, 0.0), (1, 120, 0.25), (-1, 70, 0.5)):
        pts = [(x + side * 30, base - 120 - a * 60), (x + side * 70, base - 40), (x + side * (ln * 0.7), base - 4),
               (x + side * ln, base + 10)]
        limb(s, pts, 70 - a * 30, 6, trunk, P['trunk_l'], 1, 0.45)
    # trunk
    pts = [(x, base + 4), (x - 8, base - 120), (x - 6, base - 260), (x + 6, base - 400), (x + 14, base - 520),
           (x + 8, base - 640)]
    limb(s, pts, 180, 120, trunk, None)
    # bark: vertical furrows, lit right edge, deep moss on the shaded left
    d = []
    for k in range(9):
        ox = rng.uniform(-60, 60)
        y0 = base - rng.uniform(20, 200)
        L = rng.uniform(120, 360)
        d.append('M%s %sq%s %s %s %s' % (f(x + ox), f(y0), f(rng.uniform(-10, 10)), f(-L / 2), f(rng.uniform(-6, 12)), f(-L)))
    s.add('<path d="%s" stroke="%s" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round"/>' % (''.join(d), P['rock_dd']))
    rim = [(px + 70 - i * 6, py) for i, (px, py) in enumerate(pts)]
    s.path(smooth_closed(taper(rim, 22, 12), 0.9), P['trunk_l'], 0.6)
    s.path(smooth_closed(taper([(px + 84 - i * 8, py) for i, (px, py) in enumerate(pts)], 6, 3), 0.9), F_SUN, 0.45)
    mb, ml_ = [], []
    for i in range(len(pts) - 1):
        (ax, ay), (bx, by) = pts[i], pts[i + 1]
        for k in range(22):
            t = k / 22
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            wdt = 90 - (i + t) * 7
            fade = 1 - (i + t) / len(pts)
            if rng.random() < 0.3 + 0.7 * fade:
                mb.append((px - wdt * rng.uniform(0.3, 0.88), py + rng.uniform(-8, 8), rng.uniform(4, 9)))
            if rng.random() < 0.35 * fade:
                ml_.append((px - wdt * rng.uniform(0.25, 0.6), py + rng.uniform(-6, 6), rng.uniform(2.5, 5)))
    circles(s, mb, '#4a5e2a', 0.85)
    circles(s, ml_, '#8aa646', 0.55)
    # the long low branch reaching right (the chime branch)
    cx, cy = F_CHIME
    br = [(x + 40, base - 330), (x + 110, base - 300), (cx - 90, cy + 4), (cx, cy - 2), (cx + 120, cy - 30), (cx + 210, cy - 70)]
    limb(s, br, 58, 12, trunk, P['trunk_l'], 1, 0.5)
    bm = []
    for i in range(len(br) - 2):
        (ax, ay), (bx, by) = br[i], br[i + 1]
        for k in range(18):
            t = k / 18
            bm.append((ax + (bx - ax) * t + rng.uniform(-6, 6), ay + (by - ay) * t - rng.uniform(12, 22), rng.uniform(3.5, 8)))
    circles(s, bm, '#55702c', 0.9)
    circles(s, [(x_ + 2, y_ - 2, r_ * 0.5) for x_, y_, r_ in bm[::3]], '#9ab450', 0.6)
    # a second branch up-left
    br2 = [(x - 20, base - 470), (x - 120, base - 540), (x - 260, base - 590), (x - 380, base - 640)]
    limb(s, br2, 50, 14, trunk, P['trunk_l'], 1, 0.4)
    # hanging moss strands from the branches
    dv = []
    for px, py in [br[1], br[2], (cx - 40, cy + 2), (cx + 80, cy - 20), br2[1], br2[2]]:
        for _ in range(3):
            ox = rng.uniform(-30, 30)
            L = rng.uniform(30, 90)
            dv.append('M%s %sq%s %s %s %s' % (f(px + ox), f(py + 6), f(rng.uniform(-4, 4)), f(L / 2), f(rng.uniform(-3, 3)), f(L)))
    s.add('<path d="%s" stroke="%s" stroke-width="2.6" fill="none" opacity="0.75" stroke-linecap="round"/>' % (''.join(dv), '#8aa646'))
    # crown: big leaf masses, mostly above the frame; lit on the right
    cl = []
    for i in range(26):
        u = rng.uniform(-1, 1)
        cl.append((x + 60 + u * 480, rng.uniform(-60, 150) + abs(u) * 60, rng.uniform(70, 120)))
    for px, py in (br[4], br[5], (cx + 40, cy - 60)):
        cl.append((px, py - 30, rng.uniform(50, 70)))
    canopy(s, cl, rng, F_LEAF, 1, 0.9)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def f_sky():
    return sky_layer(
        [(0, '#bccdc8'), (0.28, '#dfe0c4'), (0.52, '#f4e8c0'), (0.74, '#faecc6'), (1, '#fdf2d8')],
        sun=(1140, 40), sun_r=52, glow_cols=('#fff8e2', '#ffeab4', '#f6dca4'),
        clouds=[(380, 210, 560, 90, '#fff8ea', '#d8cfb0', 0.6), (860, 300, 420, 70, '#fff6e4', '#d6c8a6', 0.5),
                (130, 120, 300, 50, '#fbf4e4', '#c8c8b4', 0.45)],
        haze=F_HAZE, horizon=470,
        rays=[(2.2, 70, 0.16), (2.45, 100, 0.12), (2.0, 46, 0.14), (1.8, 80, 0.08)], seed='forest-sky')


def f_far():
    W = FOREST_W
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('forest-far')
    nz = Noise('forest-far-n')
    back = toward(F_PAL, '#d8d4bc', 0.78)
    front = toward(F_PAL, '#d0ccb0', 0.62)
    far.path(ridge_d(0, lwf, lambda x: 400 - 70 * (0.5 + 0.5 * nz.fbm(x / 260)), VH), back['rock_m'])
    for x in place_along(rng, 30, lwf, lambda x: rng.uniform(160, 300)):
        pillar(far, x, 470, rng.uniform(90, 170), rng.uniform(170, 340), rng, back, 1, lod=0.3)
    vband(far, lwf, 230, 470, F_HAZE, 0, 0.5)
    falls = []
    for x in place_along(rng, 120, lwf, lambda x: rng.uniform(240, 400)):
        big = rng.random() < 0.35
        h = rng.uniform(360, 440) if big else rng.uniform(200, 310)
        pillar(far, x, 480, rng.uniform(170, 240) if big else rng.uniform(100, 170), h, rng, front, 1, lod=0.5,
               cap=(lambda px, py: far.path(scallop(px, py + 6, 40, 14, rng, 12, 0.2), mix(front['leaf_m'], F_HAZE, 0.2)))
               if rng.random() < 0.6 else None)
        if big and rng.random() < 0.7:
            falls.append((x + rng.uniform(-20, 30), 480 - h * 0.86, 480))
    for fx, y0, y1 in falls:
        waterfall(far, fx, y0, y1, 7, 0.55, mist=True)
    far.path(ridge_d(0, lwf, lambda x: 452 - 22 * (0.5 + 0.5 * nz.fbm(x / 140 + 9)), VH), mix(front['gr_m'], F_HAZE, 0.35))
    vband(far, lwf, 330, 470, F_HAZE, 0, 0.7, extend=VH)
    return far


def f_mid():
    W = FOREST_W
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('forest-mid')
    nz = Noise('forest-mid-n')
    P1 = toward(F_PAL, F_HAZE, 0.5)
    P2 = toward(F_PAL, F_HAZE, 0.38)
    L2 = toward(F_LEAF, F_HAZE, 0.42)
    B2 = toward(F_PAL, F_HAZE, 0.3)
    base = lambda x: 472 - 14 * nz.fbm(x / 200)
    # hazy cliffs behind the ruins
    for x in place_along(rng, 0, lwm, lambda x: rng.uniform(420, 700)):
        pillar(mid, x, 470, rng.uniform(130, 210), rng.uniform(180, 300), rng, P1, 1, lod=0.6)
    vband(mid, lwm, 300, 470, F_HAZE, 0, 0.35)
    mid.path(ridge_d(0, lwm, base, VH), mix(P2['gr_m'], F_HAZE, 0.15))
    # the ruined aqueduct (with small falls) and a lone arch
    aq = to_layer(2300, 0.35)
    arch_ruin(mid, aq, base(aq) + 6, 5, 74, 190, rng, toward(F_PAL, F_HAZE, 0.32), 1,
              mix(F_PAL['moss'], F_HAZE, 0.25), falls=(1, 3), broken=0.6)
    ar = to_layer(860, 0.35)
    arch_ruin(mid, ar, base(ar) + 6, 2, 70, 150, rng, toward(F_PAL, F_HAZE, 0.36), 1,
              mix(F_PAL['moss'], F_HAZE, 0.3), broken=0.8)
    ar2 = to_layer(3900, 0.35)
    arch_ruin(mid, ar2, base(ar2) + 6, 3, 66, 170, rng, toward(F_PAL, F_HAZE, 0.34), 1,
              mix(F_PAL['moss'], F_HAZE, 0.28), falls=(2,), broken=0.7)
    # trees: hazy broadleaves and blossom trees
    for x in place_along(rng, 20, lwm, lambda x: rng.uniform(110, 210)):
        by = base(x) + rng.uniform(4, 12)
        r = rng.random()
        if r < 0.45:
            blossom_tree(mid, x, by, rng.uniform(150, 230), rng, L2, 1, depth=2, lod=0.45)
        elif r < 0.75:
            blossom_tree(mid, x, by, rng.uniform(140, 200), rng, B2, 1, depth=2, lod=0.45)
        else:
            mid.path(scallop(x, by - 30, 50, 36, rng, 14, 0.14), L2['bl_d'])
            mid.path(scallop(x + 10, by - 40, 30, 22, rng, 12, 0.16), L2['bl_m'])
    vband(mid, lwm, 400, 490, F_HAZE, 0, 0.45, extend=VH)
    return mid


def f_near():
    W = FOREST_W
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('forest-near')
    nz = Noise('forest-near-n')
    P = toward(F_PAL, F_HAZE, 0.08)
    L = toward(F_LEAF, F_HAZE, 0.06)
    nbase = lambda x: 496 - 10 * nz.fbm(x / 180)
    g = near.lin([(0, mix(P['gr_l'], F_HAZE, 0.25)), (0.25, P['gr_m']), (1, P['gr_d'])], 0, 480, 0, 720, user=True)
    near.path(ridge_d(0, lwn, nbase, VH), g)

    def density(X):
        d = 0.5 + 0.5 * smoothstep(500, 1100, X)
        d *= 1 - 0.75 * smoothstep(3150, 3350, X) * (1 - smoothstep(3850, 4050, X))   # the clearing stays open
        d *= 1 - 0.6 * smoothstep(4000, 4300, X)
        return d

    trees = []
    x = -60
    while x < lwn + 60:
        X = to_world(x, 0.7)
        dns = density(X)
        if rng.random() < 0.25 + 0.75 * dns:
            trees.append((x + rng.uniform(-30, 30), rng.random()))
        x += rng.uniform(170, 280) / (0.35 + 0.8 * dns)
    for tx, kind in trees:
        by = nbase(tx) + rng.uniform(6, 18)
        hs = rng.uniform(380, 620) if rng.random() > 0.3 else rng.uniform(240, 340)
        if kind < 0.3:
            blossom_tree(near, tx, by, hs * 0.8, rng, P, 1, depth=3, lod=0.75, spread=1.05)
        else:
            blossom_tree(near, tx, by, hs, rng, L, 1, depth=3, lod=0.75, spread=0.9, crown=1.15)
            if rng.random() < 0.6:
                near.path(smooth_closed(taper([(tx - 6, by), (tx - 10, by - hs * 0.12), (tx - 4, by - hs * 0.24)],
                                              hs * 0.05, hs * 0.02), 0.9), P['moss'], 0.7)
        if rng.random() < 0.5:
            boulder(near, tx + rng.uniform(-90, 90), by + 6, rng.uniform(40, 90), rng.uniform(26, 50), rng, P, 1)
        if rng.random() < 0.6:
            bush(near, tx + rng.uniform(-120, 120), by + 8, rng.uniform(60, 110), rng.uniform(30, 50), rng,
                 {'leaf_d': L['bl_d'], 'leaf_m': L['bl_m'], 'leaf_l': L['bl_l'], 'shadow': P['shadow']}, 1,
                 flowers=P['bl_l'] if rng.random() < 0.5 else None)
    vband(near, lwn, 440, 520, F_HAZE, 0, 0.22)
    # golden shafts slanting down from the upper right
    for x in place_along(rng, 80, lwn, lambda x: rng.uniform(240, 380)):
        if rng.random() < 0.85:
            light_shaft(near, x + 200, rng.uniform(60, 120), x - 80, rng.uniform(160, 260), -20, 560, F_SUN,
                        rng.uniform(0.3, 0.42))
    return near


def forest_ground():
    W = FOREST_W
    s = Svg(W, VH)
    rng = random.Random('forest-ground')
    nz = Noise('forest-ground-n')
    P = F_PAL
    fx0, fx1 = F_FLOWER_SPAN
    # the back edge rises into a mossy mound at the flower ledge
    top = lambda x: 508 - 8 * nz.fbm(x / 160) - 64 * smoothstep(fx0 - 60, fx0 + 60, x) * (1 - smoothstep(fx1 - 60, fx1 + 60, x))
    ground_base(s, W, top, P, F_HAZE)
    # dappled light and shade over the ground
    shd = glow_grad(s, '#2c3a28', 0.35)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, rng.uniform(610, 700), rng.uniform(160, 300), rng.uniform(26, 50), shd)
    sunp = glow_grad(s, '#fff0b0', 0.42)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(180, 320)):
        s.ellipse(x, rng.uniform(540, 640), rng.uniform(90, 200), rng.uniform(14, 30), sunp)
    # cooler shade at the trailhead (it continues the village road)
    s.rect(0, 440, 700, 280, s.lin([(0, '#283050', 0.32), (1, '#283050', 0)], 0, 0, 700, 0, user=True))

    # ---- the flower ledge (spur A): a mossy rise with a short worn climb
    fx = F_FLOWERS[0]
    s.path(smooth_closed([(fx0 - 40, 548), (fx0 + 10, 470), (fx - 60, 452), (fx + 70, 448), (fx1 - 10, 470),
                          (fx1 + 40, 548)], 0.9), P['gr_m'])
    s.path(smooth_closed([(fx0 + 20, 520), (fx0 + 50, 474), (fx, 460), (fx1 - 50, 472), (fx1 - 20, 518), (fx, 530)], 0.9),
           P['gr_l'], 0.7)
    s.path(smooth_closed([(fx - 130, 566), (fx - 110, 536), (fx - 60, 500), (fx - 10, 486), (fx + 20, 492),
                          (fx - 30, 508), (fx - 80, 540), (fx - 96, 566)], 0.9), P['path_m'], 0.8)
    for bx, by, bw in ((fx0 - 10, 540, 60), (fx1 + 10, 536, 70), (fx + 110, 470, 50)):
        boulder(s, bx, by, bw, bw * 0.55, rng, P, 1)
    cairn(s, fx + 70, 470, 4, random.Random('cairn-ledge'), P)
    blossom_tree(s, fx + 40, 452, 360, random.Random('ledge-blossom'), P, 1, depth=3, lod=1.0, spread=1.0, lean=0.1)
    # the flower patch itself (white and pink, a few gold)
    fl_p, fl_w = [], []
    for _ in range(90):
        a = rng.uniform(0, TAU)
        r = math.sqrt(rng.random())
        x = fx + 10 + math.cos(a) * 110 * r
        y = 484 + math.sin(a) * 24 * r
        (fl_p if rng.random() < 0.5 else fl_w).append((x, y, rng.uniform(2.2, 3.8)))
    s.path(tufts_d([(x, y + 3, 10, 2) for x, y, _ in fl_p + fl_w][::2], rng), P['gr_d'], 0.8)
    flower_dots(s, fl_p, '#f6a8c6', '#fff0d0')
    flower_dots(s, fl_w, '#fffaf2', '#ffe08a')
    light_pool(s, fx + 10, 478, 150, 34, 0.35)

    # ---- path
    ptop, pbot = path_edges(nz, W, 568, 612)

    def path_shape(pad):
        xs = list(range(-20, W + 40, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    s.path(path_shape(6), P['path_d'], 0.4)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.5, P['path_m']), (1, P['path_d'])]))
    for x in place_along(rng, 60, W, lambda x: rng.uniform(70, 160)):
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-12, 12), rng.uniform(26, 70), rng.uniform(3, 7),
                  '#fff6d8', rng.uniform(0.18, 0.32))
    # flat stepping stones set into the path, roots crossing it
    st = []
    for x in place_along(rng, 200, W, lambda x: rng.uniform(80, 200)):
        st.append((x, rng.uniform(ptop(x) + 6, pbot(x) - 6), rng.uniform(10, 18), rng.uniform(4, 6)))
    ellipses(s, st, P['path_d'], 0.7)
    ellipses(s, [(a - 1, b - 1, c * 0.8, d * 0.6) for a, b, c, d in st], '#e8d4a8', 0.6)
    peb = [(x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(3, 6), rng.uniform(1.6, 2.6))
           for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 110))]
    ellipses(s, peb, P['path_d'])
    ellipses(s, [(a - 1, b - 0.6, c * 0.7, d * 0.6) for a, b, c, d in peb], P['path_l'])

    # ---- back edge: shrubs, boulders, ferns, flowers
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(80, 180)):
        if fx0 - 40 < x < fx1 + 40 or abs(x - F_TREE[0]) < 260:
            continue
        items.append((top(x) + rng.uniform(8, 30), x))
    items.sort()
    LB = {'leaf_d': P['leaf_d'], 'leaf_m': P['leaf_m'], 'leaf_l': P['leaf_l'], 'shadow': P['shadow']}
    for y, x in items:
        r = rng.random()
        if r < 0.35:
            bush(s, x, y + 14, rng.uniform(50, 110), rng.uniform(26, 46), rng, LB, 1,
                 flowers=rng.choice([P['bl_l'], '#fff4fb', P['bl_m']]) if rng.random() < 0.6 else None)
        elif r < 0.55:
            boulder(s, x, y + 14, rng.uniform(34, 80), rng.uniform(22, 44), rng, P, 1)
        else:
            f_fern(s, x, y + 16, rng.uniform(36, 60), rng)
    # trailhead: the stone lantern (as in the village) and a blossom tree
    blossom_tree(s, 110, 540, 320, random.Random('trail-tree'), P, 1, depth=3, lod=1.0, spread=1.1, lean=0.15)
    stone_lantern(s, F_LANTERN, 538, 1.0, P)

    # ---- cairns along the way to the clearing
    for i, cx in enumerate(F_CAIRNS):
        cairn(s, cx, top(cx) + 30 + (i % 2) * 6, 3 + (i % 3), random.Random('cairn-%d' % cx), P)
    # ---- the giant tree and the chime clearing
    gx, gb = F_TREE
    giant_tree(s, gx, gb, random.Random('giant-tree'), P, '#6e8e34')
    for bx, bw in ((gx - 190, 70), (gx + 210, 60)):
        boulder(s, bx, gb + 6, bw, bw * 0.55, rng, P, 1)
    for x in (gx - 250, gx - 120, gx + 140, gx + 300):
        f_fern(s, x, gb + rng.uniform(4, 14), rng.uniform(50, 76), rng)
    light_pool(s, F_CHIME[0] - 20, 590, 230, 40, 0.5)
    light_shaft(s, F_CHIME[0] + 260, 120, F_CHIME[0] - 40, 260, -40, 620, F_SUN, 0.22)

    # ---- the stream along the front, with cascades; the pebble bank (spur B)
    f_stream(s, rng, nz)

    # ---- grass texture
    blades_d, blades_m, blades_l = [], [], []
    sx0, sx1, swy = F_STREAM
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 34)):
        if fx0 < x < fx1:
            continue
        blades_l.append((x, top(x) + rng.uniform(4, 26), rng.uniform(9, 16), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(24, 56)):
        y = rng.uniform(540, 660)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 6])
        if sx0 - 20 < x < sx1 + 20 and y > swy - 10:
            continue
        if F_BANK_SPAN[0] - 30 < x < F_BANK_SPAN[1] + 30 and y > 610:
            continue
        blades_m.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 40)):
        if sx0 - 20 < x < sx1 + 20:
            continue
        blades_d.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(blades_l, rng), P['gr_h'], 0.6)
    s.path(tufts_d(blades_m, rng), P['gr_l'], 0.8)
    s.path(tufts_d(blades_d, rng), P['gr_d'])
    # flowers: pink, white, a few gold ones by the path
    pinks, whites = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(22, 70)):
        y = rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 650)])
        if sx0 < x < sx1 and y > swy - 6:
            continue
        (pinks if rng.random() < 0.55 else whites).append((x, y, rng.uniform(1.8, 3.2)))
    flower_dots(s, pinks, '#f39bc0', '#ffe6f0')
    flower_dots(s, whites, '#fffaf0', '#ffe08a')
    # exit: the path dissolves into luminous mist with a hint of the lake's dusk beyond
    ex, ey = F_EXIT_MIST
    s.circle(ex + 170, 520, 340, glow_grad(s, '#fff1e6', 0.55))
    s.circle(ex + 240, 470, 240, glow_grad(s, '#e8c8e6', 0.35))
    s.rect(ex - 200, 420, W - ex + 200, 300, s.lin([(0, F_HAZE, 0), (1, '#f6e6ea', 0.4)], ex - 200, 0, W, 0, user=True))
    return s


def f_stream(s, rng, nz):
    W = FOREST_W
    x0, x1, wy = F_STREAM
    bx0, bx1 = F_BANK_SPAN
    bank_dip = lambda x: 30 * smoothstep(bx0 - 20, bx0 + 90, x) * (1 - smoothstep(bx1 - 90, bx1 + 20, x))
    edge = lambda x: wy + 5 * nz.fbm(x / 110 + 30) + bank_dip(x)
    xs = list(range(int(x0 + 60), int(x1 - 40), 30))
    # earth bank lip
    lip = [(x0 - 60, 735), (x0 - 20, 700), (x0 + 30, edge(x0 + 30) - 4)] + [(x, edge(x) - 5) for x in xs] + \
          [(x1 - 10, edge(x1 - 10) - 2), (x1 + 50, 700), (x1 + 90, 735)]
    s.path(smooth_open(lip) + 'Z', '#5a4a34')
    # the pebble bank of spur B: a warm sandy slope down to the water
    s.path(smooth_closed([(bx0 - 40, 630), (bx0 + 40, 616), (bx1 - 40, 616), (bx1 + 40, 630), (bx1 - 10, 690),
                          (F_BANK[0] + 40, 704), (F_BANK[0] - 60, 704), (bx0 + 10, 690)], 0.9), '#a8946e')
    s.path(smooth_closed([(bx0 + 20, 636), (bx1 - 20, 636), (bx1 - 40, 684), (bx0 + 40, 684)], 0.9), '#c8b48a', 0.75)
    peb = [(rng.uniform(bx0 + 10, bx1 - 10), rng.uniform(628, 696), rng.uniform(3, 7), rng.uniform(2, 4)) for _ in range(70)]
    ellipses(s, peb, '#9a8466')
    ellipses(s, [(a - 1, b - 1, c * 0.7, d * 0.6) for a, b, c, d in peb], '#f2e2bc', 0.8)
    # water: glassy, reflecting the warm light and the green
    wat = [(x0 - 10, 735), (x0 + 10, 706), (x0 + 40, edge(x0 + 40) + 3)] + [(x, edge(x) + 3) for x in xs] + \
          [(x1 - 20, edge(x1 - 20) + 6), (x1 + 30, 712), (x1 + 60, 735)]
    s.path(smooth_open(wat) + 'Z', s.lin([(0, '#a8c4a0'), (0.25, '#6e9a8a'), (0.7, '#3e6a68'), (1, '#2a4a50')],
                                         0, wy, 0, 720, user=True))
    s.rect(x0, wy, x1 - x0, 60, s.lin([(0, '#fff2c0', 0), (0.5, '#fff2c0', 0.2), (1, '#fff2c0', 0)], x0, 0, x1, 0, user=True))
    # current lines and glints flowing right
    d = []
    for x in place_along(rng, x0 + 50, x1 - 40, lambda x: rng.uniform(22, 50)):
        y = rng.uniform(edge(x) + 10, 714)
        d.append('M%s %sq%s %s %s 0' % (f(x), f(y), f(rng.uniform(12, 24)), f(-2), f(rng.uniform(26, 60))))
    s.add('<path d="%s" stroke="#f4fbf4" stroke-width="1.4" fill="none" opacity="0.5"/>' % ''.join(d))
    # cascades: low rock steps with white water spilling over
    for cx in (2140, 3010, 3330):
        for k in range(4):
            boulder(s, cx - 50 + k * 34 + rng.uniform(-6, 6), edge(cx) + 30 + rng.uniform(-4, 6), rng.uniform(28, 44),
                    rng.uniform(16, 24), rng, F_PAL, 1, moss=rng.random() < 0.6)
        for k in range(5):
            wx = cx - 46 + k * 26
            waterfall(s, wx, edge(cx) + 14, edge(cx) + 46, 12, 0.8, mist=False)
        s.ellipse(cx, edge(cx) + 48, 90, 10, glow_grad(s, '#ffffff', 0.8))
    # mossy rocks and reeds along the bank (not on spur B)
    for x in place_along(rng, x0 + 30, x1, lambda x: rng.uniform(80, 170)):
        if bx0 - 20 < x < bx1 + 20:
            continue
        boulder(s, x, edge(x) + 6, rng.uniform(26, 50), rng.uniform(12, 22), rng, F_PAL, 1, moss=True)
    reeds = [(x, edge(x) + 4, rng.uniform(18, 32), 5) for x in place_along(rng, x0 + 50, x1, lambda x: rng.uniform(60, 140))
             if not (bx0 - 20 < x < bx1 + 20)]
    s.path(tufts_d(reeds, rng), '#3c5a2c')


def forest_fore():
    W = layer_w(FOREST_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('forest-fore')
    P = toward(toward(F_PAL, F_SHADOW, 0.55), '#0e160c', 0.25)
    DL = {'bl_dd': '#0e170c', 'bl_d': '#182614', 'bl_m': '#22361a', 'bl_l': '#34502a', 'bl_h': '#58743a',
          'trunk': '#120e0a', 'trunk_l': '#3a2a1c'}
    bl = s.blur(2.4)
    # leafy branches dipping in from the top (framing only; not over the chime)
    for lx, side in ((260, -1), (1900, 1), (3000, -1), (5300, 1)):
        fore_branch(s, lx, side, rng, DL, rng.uniform(360, 440), bl)
    # dark ferns and grass along the bottom edge (below the walk band), away from the bank spur
    bank = (to_layer(F_BANK_SPAN[0] - 120, 1.25), to_layer(F_BANK_SPAN[1] + 120, 1.25))
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(240, 480)):
        if bank[0] < x < bank[1]:
            continue
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(718, 742), rng.uniform(30, 64), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 300, W, lambda x: rng.uniform(520, 900)):
        if bank[0] - 150 < x < bank[1] + 150:
            continue
        f_fern(s, x, 770, rng.uniform(130, 180), rng, '#0c160a', '#14220e', '#20321a', lit=0.3)
        if rng.random() < 0.5:
            bush(s, x + rng.uniform(-140, 140), 760, rng.uniform(160, 240), rng.uniform(70, 100), rng,
                 {'leaf_d': '#0e180c', 'leaf_m': '#16240f', 'leaf_l': '#22341a', 'shadow': '#0a1008'}, 1)
    s.close()
    return s


def build_forest():
    W = FOREST_W
    out = {
        'sky': f_sky(), 'far': f_far(), 'mid': f_mid(), 'near': f_near(),
        'ground': forest_ground(), 'fore': forest_fore(),
    }
    chime_sprite().save(os.path.join('forest', 'chime.svg'))
    layout = {
        'world': 'forest', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 160, 'y': 590}, 'exit': {'x': 4290},
        'tint': {'ambient': '#fff2d4', 'shadow': F_SHADOW},
        'points': {
            'chime': {'x': F_CHIME[0], 'y': F_CHIME[1]},
            'tree': {'x': F_TREE[0], 'y': F_TREE[1]},
            'flowers': {'x': F_FLOWERS[0], 'y': F_FLOWERS[1], 'x0': F_FLOWER_SPAN[0], 'x1': F_FLOWER_SPAN[1]},
            'bank': {'x': F_BANK[0], 'y': F_BANK[1], 'x0': F_BANK_SPAN[0], 'x1': F_BANK_SPAN[1]},
            'stream': {'x0': F_STREAM[0], 'x1': F_STREAM[1], 'y': F_STREAM[2]},
            'cairns': [{'x': x} for x in F_CAIRNS],
            'exitMist': {'x': F_EXIT_MIST[0], 'y': F_EXIT_MIST[1]},
            'lantern': {'x': F_LANTERN, 'y': 492},
        },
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
