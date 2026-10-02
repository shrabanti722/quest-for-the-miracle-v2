# World 7 - The Clearing (v2, board 03 bottom).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_clearing() -> (layers, layout).
#
# A great old tree in a flower meadow (daisies, lavender, small orange flowers), a flat
# sitting stone at its roots, a small pool in front that reflects the dusk, a distant
# lake with a castle on its cliff, violet-peach dusk with a few stars. The trunk carries
# fine veins (like the app's cosmic tree); their cyan glow is a separate sprite
# (clearing/veins.svg) that the scene lights during the ending. Nothing here suggests a
# chest, a prize or a missing objective.
#
# Light: the sun has just set behind the hills on the right of the frame, so the warm
# after-glow lights every form from the right (sun = 1) under a cooling violet sky.

exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())

CLEAR_W = 2800
C_HAZE = '#c9a6c0'
C_PAL = {
    'trunk': '#3a3529', 'trunk_d': '#25221b', 'trunk_l': '#6f6548', 'trunk_rim': '#e2b77c',
    'leaf_dd': '#122219', 'leaf_d': '#1d3524', 'leaf_m': '#304d2e', 'leaf_l': '#58753a', 'leaf_h': '#86964c',
    'rock_dd': '#2a2a38', 'rock_d': '#4a4858', 'rock_m': '#77737e', 'rock_l': '#d6c0a6', 'moss': '#6f8048',
    'gr_dd': '#16241c', 'gr_d': '#28402b', 'gr_m': '#4a6a38', 'gr_l': '#86984c', 'gr_h': '#e2d690',
    'path_d': '#7c7058', 'path_m': '#a8967a', 'path_l': '#d8c6a0',
    'shadow': '#1a1626',
}
C_SHADOW = '#2a2440'
C_RIM = '#f2c48e'
TX, TY = 1460, 566                 # the tree's foot
SEAT = (1582, 568)                 # where the traveller sits (top of the flat stone)
POOL = (1990, 664, 236, 36)        # the pool (cx, cy, rx, ry), in front of the walking band
VEINS = (TX - 150, 280, 300, 320)  # veins sprite box (x, y, w, h) in world coords


def leaf_pal(P):
    """canopy() reads bl_* keys: map them onto the leaf greens."""
    Q = dict(P)
    Q.update({'bl_dd': P['leaf_dd'], 'bl_d': P['leaf_d'], 'bl_m': P['leaf_m'], 'bl_l': P['leaf_l'], 'bl_h': P['leaf_h']})
    return Q


# --------------------------------------------------------------------------
def clear_sky():
    s = Svg(VW, VH)
    rng = random.Random('clear2-sky')
    H = 452
    s.rect(0, 0, VW, VH, s.lin([(0, '#272c66'), (0.2, '#3d428a'), (0.38, '#6c64a6'), (0.5, '#a87fac'),
                                (0.58, '#d896a2'), (H / VH, '#f2b48c'), (1, '#f6c494')]))
    # the after-glow of the set sun, low on the right
    gx, gy = 900, H + 6
    s.ellipse(gx, gy, 820, 240, s.rad([(0, '#ffd2a0', 0.7), (0.35, '#f4a690', 0.35), (0.7, '#b884ac', 0.1), (1, '#b884ac', 0)]))
    s.ellipse(gx, gy - 4, 260, 46, glow_grad(s, '#fff0cc', 0.8))
    # clouds: violet bodies with peach-lit bellies
    for cx, cy, w, h, a in ((980, 300, 380, 54, 0.8), (1180, 220, 300, 46, 0.75), (720, 352, 300, 30, 0.6),
                            (330, 260, 380, 34, 0.5), (1230, 330, 200, 26, 0.6), (560, 196, 260, 24, 0.35)):
        warm = max(0.0, 1 - abs(cx - gx) / 800)
        n = max(6, int(w / 30))
        puffs = []
        for _ in range(n):
            u = rng.uniform(-1, 1)
            prof = math.sqrt(max(0.0, 1 - u * u))
            r = h * (0.4 + 0.6 * prof) * rng.uniform(0.75, 1.15)
            puffs.append((cx + u * w / 2, cy - prof * h * rng.uniform(0.15, 0.5), r))
        flat = min(1.0, h / 56)
        sx, sy = 1.3 + (1 - flat) * 1.4, 0.95 - (1 - flat) * 0.45
        gs = puff_grad(s, mix('#5d5a9c', '#8a70a6', warm), a * 0.8)
        gm = puff_grad(s, mix('#8c86c0', '#c79ab8', warm), a * 0.45)
        gl = puff_grad(s, mix('#e7b6c0', '#ffd0a6', warm), a * 0.7)
        for px, py, r in puffs:
            s.ellipse(px, py + r * 0.15, r * sx, r * sy, gs)
        for px, py, r in puffs:
            s.ellipse(px - r * 0.1, py - r * 0.2, r * sx * 0.6, r * sy * 0.5, gm)
        for px, py, r in puffs:
            s.ellipse(px + r * 0.2, py + r * 0.45, r * sx * 0.72, r * 0.28, gl)
    # a few stars, mostly high on the right (the night is coming)
    items = []
    for _ in range(70):
        x, y = rng.uniform(10, VW - 10), rng.uniform(8, 240)
        k = (x / VW) * (1 - y / 260)
        if rng.random() > 0.25 + k:
            continue
        items.append((x, y, rng.uniform(0.5, 1.1)))
    star_dots(s, items, '#f4f2ff', 0.6)
    for x, y, r in ((1092, 214, 6), (1188, 250, 5), (1010, 262, 4), (1236, 196, 4), (900, 226, 3.5)):
        s.circle(x, y, r * 2.4, glow_grad(s, '#bfeaff', 0.35))
        sparkle(s, x, y, r, '#f2fbff', 0.85)
    # horizon haze
    vband(s, VW, H - 80, H + 10, '#f2b8a0', 0, 0.55, extend=VH)
    return s


def clear_far():
    lw = layer_w(CLEAR_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('clear2-far')
    nz = Noise('clear2-far-n')
    H = 452
    peaks = [(150, 64, 260), (420, 40, 200), (700, 78, 240), (930, 46, 180), (1180, 56, 220), (1380, 36, 160)]

    def mount(x):
        y = H + 2 - 8 * (0.5 + 0.5 * nz.fbm(x / 80))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 2 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.25 * (0.94 + 0.06 * nz(x / 22)))
        return y
    s.path(ridge_d(0, lw, mount, VH, 10), s.lin([(0, '#7a6ea8'), (1, '#6a6198')], 0, H - 80, 0, H + 20, user=True))
    for px, ph, pw in peaks:   # peach-lit faces toward the after-glow
        pts = [(px, mount(px))]
        for i in range(1, 9):
            xx = px + i * pw / 8
            pts.append((xx, mount(xx) + 1))
        pts += [(px + pw * 0.9, H + 6), (px + pw * 0.1, H + 6)]
        s.path(smooth_open(pts) + 'Z', '#e3a49c', 0.3)
    vband(s, lw, H - 50, H + 8, '#e9aea4', 0, 0.55)
    # the distant lake, holding the sky's colours
    s.rect(0, H + 4, lw, 60, s.lin([(0, '#f0b49a'), (0.5, '#c89ab4'), (1, '#8a80b4')], 0, H + 4, 0, H + 64, user=True))
    d = []
    for _ in range(40):
        x = rng.uniform(0, lw)
        y = rng.uniform(H + 8, H + 56)
        d.append('M%s %sL%s %s' % (f(x), f(y), f(x + rng.uniform(16, 60)), f(y)))
    sp_stroke(s, ''.join(d), '#ffe2c4', 1.0, 0.35, 'butt')
    # the castle on its cliff above the lake (right), with an aqueduct and warm windows
    cx, cb = 1300, H - 6
    cliff = [(1150, H + 30), (1180, H - 4), (1214, cb - 2), (1290, cb - 6), (1370, cb - 2), (1410, H + 6), (1434, H + 30)]
    s.path(smooth_open(cliff) + 'Z', '#5a5288')
    sp_stroke(s, smooth_open(cliff[1:6]), '#f0b496', 1.2, 0.45)
    castle(s, cx, cb - 2, 0.62, rng, '#5a5288', '#c79aa8', '#ffcf86', glow='#ffc896')
    arcade(s, 1040, 1160, H - 8, H + 20, 6, '#62598f', '#e9b49c', rng=rng, pier=0.32)
    # far shore with tiny groves
    shore = lambda x: H + 64 - 6 * nz.fbm(x / 60 + 30)
    s.path(ridge_d(0, lw, shore, VH, 12), '#5d6a8a')
    for x in place_along(rng, 30, lw, lambda x: rng.uniform(60, 180)):
        for k in range(rng.randint(1, 3)):
            cypress(s, x + k * 8, shore(x) + 2, rng.uniform(12, 22), '#4a5478', None, 1, rng)
    vband(s, lw, H + 40, H + 90, '#c9a6c0', 0.35, 0.0)
    return s


def clear_mid():
    lw = layer_w(CLEAR_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('clear2-mid')
    nz = Noise('clear2-mid-n')
    P = toward(C_PAL, C_HAZE, 0.55)
    h1 = lambda x: 512 - 26 * (0.5 + 0.5 * nz.fbm(x / 300)) - 22 * math.exp(-((x - 200) / 260) ** 2)
    s.path(ridge_d(0, lw, h1, VH, 24), s.lin([(0, mix(P['gr_l'], '#f0b49a', 0.3)), (0.3, P['gr_m']), (1, P['gr_d'])],
                                              0, 470, 0, 600, user=True))
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(110, 260)):
        if rng.random() < 0.55:
            for k in range(rng.randint(1, 3)):
                cypress(s, x + k * rng.uniform(9, 14), h1(x) + 4, rng.uniform(40, 74), P['leaf_dd'], mix(P['leaf_l'], C_RIM, 0.4), 1, rng)
        else:
            cl = [(x + rng.uniform(-30, 30), h1(x) - rng.uniform(14, 26), rng.uniform(16, 26)) for _ in range(4)]
            canopy(s, cl, rng, leaf_pal(P), 1, 0.4)
    # a glimpse of the lake's near water between the hills (right)
    s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(1100), f(h1(1100) + 2), f(1300), f(h1(1300) - 6), f(1560), f(h1(1560) + 4),
                                                 f(1330), f(h1(1330) + 14), f(1100), f(h1(1100) + 2)), '#d9a8ac', 0.7)
    vband(s, lw, 470, 540, C_HAZE, 0.35, 0)
    return s


def clear_near():
    lw = layer_w(CLEAR_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('clear2-near')
    nz = Noise('clear2-near-n')
    P = toward(C_PAL, C_HAZE, 0.22)
    hill = lambda x: 530 - 22 * (0.5 + 0.5 * nz.fbm(x / 360)) - 16 * math.exp(-((x - 1700) / 300) ** 2)
    s.path(ridge_d(0, lw, hill, VH, 24), s.lin([(0, mix(P['gr_l'], C_RIM, 0.2)), (0.25, P['gr_m']), (1, P['gr_d'])],
                                              0, 490, 0, 640, user=True))
    for x in (240, 268, 1880, 1910, 1932):
        cypress(s, x, hill(x) + 6, rng.uniform(80, 120), P['leaf_dd'], mix(P['leaf_l'], C_RIM, 0.45), 1, rng)
    for x in (620, 1250, 2050):
        cl = [(x + rng.uniform(-40, 40), hill(x) - rng.uniform(26, 46), rng.uniform(26, 40)) for _ in range(5)]
        canopy(s, cl, rng, leaf_pal(P), 1, 0.6)
    lv = [(x, hill(x) + rng.uniform(8, 20), rng.uniform(8, 14)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(10, 30))
          if (x // 300) % 2 == 0]
    lavender(s, lv, mix('#8e74c6', C_HAZE, 0.2), '#c9b4ec', P['gr_d'])
    fl = [(x, hill(x) + rng.uniform(6, 24), rng.uniform(1.1, 1.9)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(6, 18))]
    daisies(s, fl, '#f4eee6', '#e8b850', 0.85)
    vband(s, lw, 480, 560, C_HAZE, 0.22, 0)
    return s


# --------------------------------------------------------------------------
def vein_paths(ox=0.0, oy=0.0):
    """The tree's veins (world coords minus (ox, oy)): three rising from the roots,
    branching up the trunk into the two great limbs."""
    base = [
        [(TX - 52, 572), (TX - 46, 540), (TX - 52, 500), (TX - 40, 460), (TX - 46, 420), (TX - 34, 380), (TX - 40, 336), (TX - 70, 300)],
        [(TX + 6, 576), (TX + 2, 536), (TX + 12, 496), (TX + 4, 452), (TX + 14, 410), (TX + 6, 366), (TX + 30, 324), (TX + 62, 296)],
        [(TX + 58, 572), (TX + 50, 534), (TX + 56, 500), (TX + 44, 468)],
        [(TX - 46, 420), (TX - 66, 404), (TX - 76, 380)],
        [(TX + 14, 410), (TX + 34, 392), (TX + 40, 366)],
        [(TX + 4, 452), (TX - 14, 430), (TX - 20, 404)],
        [(TX - 52, 500), (TX - 70, 486)],
    ]
    return [[(x - ox, y - oy) for x, y in v] for v in base]


def veins_svg():
    """clearing/veins.svg: the glowing veins alone (the scene tints and fades them)."""
    x0, y0, w, h = VEINS
    s = Svg(w, h)
    paths = [smooth_open(v, 0.9) for v in vein_paths(x0, y0)]
    s.open('filter="%s"' % s.blur(2.6))
    for i, d in enumerate(paths):
        sp_stroke(s, d, '#7fe6ff', 4.2 if i < 3 else 3.0, 0.5)
    s.close()
    for i, d in enumerate(paths):
        sp_stroke(s, d, '#aef0ff', 1.3 if i < 3 else 0.9, 0.95)
    for i, d in enumerate(paths[:3]):
        sp_stroke(s, d, '#ffffff', 0.5, 0.7)
    # a few nodes where veins branch
    for v in vein_paths(x0, y0)[3:]:
        x, y = v[0]
        s.circle(x, y, 6, glow_grad(s, '#bff4ff', 0.9))
    return s


def great_tree(s, rng, P):
    """The great old tree: a massive gnarled trunk with flared roots, two huge limbs
    (the east one sweeping far across the sky), a dark-green crown lit from the east."""
    LP = leaf_pal(P)
    # ground shadow + warm bounce at the roots
    s.ellipse(TX - 30, TY + 10, 300, 30, glow_grad(s, '#0e0c16', 0.55))
    # roots
    for side, ln, ang in ((-1, 150, 0.3), (-1, 90, 0.7), (1, 130, 0.25), (1, 70, 0.8), (1, 190, 0.12)):
        pts = [(TX + side * 30, TY - 30), (TX + side * (ln * 0.4), TY - 8 * ang), (TX + side * ln, TY + 4 + 6 * ang)]
        limb(s, pts, 40, 5, P['trunk'], None, 1)
    # trunk: broad, leaning a little west, splitting at ~y 300
    L = [(TX - 92, TY + 4), (TX - 74, TY - 40), (TX - 66, TY - 110), (TX - 72, TY - 170), (TX - 64, TY - 230),
         (TX - 82, TY - 280), (TX - 120, TY - 320)]
    R = [(TX + 96, TY + 4), (TX + 70, TY - 44), (TX + 60, TY - 120), (TX + 66, TY - 180), (TX + 56, TY - 236),
         (TX + 70, TY - 280), (TX + 104, TY - 314)]
    body = L + [(TX - 70, TY - 330), (TX - 10, TY - 300), (TX + 40, TY - 322), (TX + 80, TY - 330)] + R[::-1]
    bark = s.lin([(0, P['trunk_d']), (0.45, P['trunk']), (0.8, mix(P['trunk'], P['trunk_l'], 0.45)), (1, P['trunk_l'])],
                 TX - 100, 0, TX + 100, 0, user=True)
    s.path(smooth_closed(body, 0.7), bark)
    # the two great limbs
    west, _ = bend_line(TX - 60, TY - 300, -1.0, 340, rng, bend=0.25, n=8, wob=0.04)
    east = [(TX + 40, TY - 310), (TX + 140, TY - 380), (TX + 260, TY - 430), (TX + 400, TY - 452), (TX + 540, TY - 450),
            (TX + 680, TY - 430), (TX + 800, TY - 400), (TX + 900, TY - 380)]
    up, _ = bend_line(TX + 10, TY - 320, 0.15, 380, rng, bend=0.3, n=8, wob=0.05)
    for pts, w0, w1 in ((west, 92, 20), (east, 84, 14), (up, 70, 16)):
        limb(s, [(x, y + 5) for x, y in pts], w0, w1, P['trunk_d'], None, 1)
        limb(s, pts, w0 * 0.92, w1 * 0.9, P['trunk'], mix(P['trunk_l'], P['trunk_rim'], 0.2), 1, 0.35)
    twigs = []
    for src, picks in ((east, (2, 3, 4, 5, 6, 7)), (west, (3, 4, 5, 6, 7)), (up, (3, 4, 5, 6))):
        for i in picks:
            bx, by = src[i]
            for da in (-0.7, 0.6):
                pts, _ = bend_line(bx, by, rng.uniform(-0.9, 0.9) + da * 0.5, rng.uniform(70, 140), rng, bend=0.5, n=5, wob=0.08)
                limb(s, pts, 16, 4, P['trunk'], P['trunk_l'], 1, 0.4)
                twigs.append(pts[-1])
    # bark: long furrows following the trunk, lit ridges on the east side, a warm rim
    d_dark, d_lit = [], []
    for k in range(9):
        u = -0.8 + k * 0.2
        pts = []
        for j in range(8):
            t = j / 7
            y = TY - 6 - t * 300
            half = 80 - 18 * math.sin(t * 2.4) + 10 * t
            pts.append((TX + u * half + 6 * math.sin(t * 7 + k), y))
        if u < 0.7:
            (d_lit if u > 0.25 else d_dark).append(smooth_open(pts))
    sp_stroke(s, ''.join(d_dark), P['trunk_d'], 4.5, 0.65)
    sp_stroke(s, ''.join(d_lit), mix(P['trunk_l'], P['trunk'], 0.3), 2.6, 0.45)
    rim = [(x - 3, y) for x, y in R[::-1]]
    sp_stroke(s, smooth_open(rim[:-1], 0.7), P['trunk_rim'], 3.2, 0.7)
    sp_stroke(s, smooth_open([(x, y - 4) for x, y in east[:6]], 0.8), P['trunk_rim'], 2.6, 0.55)
    # knots and moss
    for x, y, r in ((TX - 30, TY - 150, 14), (TX + 24, TY - 230, 10), (TX - 50, TY - 60, 9)):
        s.ellipse(x, y, r, r * 1.4, P['trunk_d'])
        sp_stroke(s, 'M%s %sQ%s %s %s %s' % (f(x + r * 0.4), f(y - r), f(x + r * 1.1), f(y), f(x + r * 0.4), f(y + r)), P['trunk_l'], 2, 0.6)
    for x, y, rx, ry in ((TX - 50, TY - 30, 46, 40), (TX - 60, TY - 210, 30, 60), (TX - 30, TY - 300, 40, 24)):
        s.ellipse(x, y, rx, ry, glow_grad(s, P['moss'], 0.45))
    # the veins, faint in the bark (their glow is the separate sprite)
    for i, v in enumerate(vein_paths()):
        sp_stroke(s, smooth_open(v, 0.9), '#4f8e96', 1.6 if i < 3 else 1.1, 0.28)
    # crown: dark masses over the limbs, lit from the east and from above
    cl = []
    for (x, y) in twigs:
        cl.append((x, y - 10, rng.uniform(48, 74)))
    for pts in (west, east, up):
        for (x, y) in pts[-3:]:
            cl.append((x, y - 16, rng.uniform(56, 78)))
    for i in range(24):
        t = i / 23
        x = TX - 380 + t * 1380
        y = TY - 470 + 70 * math.sin(t * 3.1) - 50 * (1 - abs(2 * t - 0.6)) + rng.uniform(-30, 30)
        cl.append((x, y, rng.uniform(60, 92)))
    for i in range(6):
        cl.append((TX + 760 + i * 34, TY - 400 + i * 22 + rng.uniform(-10, 10), rng.uniform(40, 56)))
    cl.sort(key=lambda c: c[1])
    canopy(s, cl, rng, LP, 1, 0.7)
    # warm light filtering through the lower crown
    s.ellipse(TX + 380, TY - 400, 340, 70, glow_grad(s, '#ffd89a', 0.25))
    return cl


def clearing_ground():
    W = CLEAR_W
    s = Svg(W, VH)
    rng = random.Random('clear2-ground')
    nz = Noise('clear2-ground-n')
    P = C_PAL
    top = lambda x: 536 - 8 * nz.fbm(x / 220)
    g = s.lin([(0, mix(P['gr_l'], '#f0c08e', 0.35)), (0.1, P['gr_l']), (0.32, P['gr_m']), (0.66, P['gr_d']), (1, P['gr_dd'])],
              0, 520, 0, 720, user=True)
    s.path(ridge_d(-20, W + 20, top, VH, 30), g)
    # broad light: warm glow over the meadow around the tree, cooler hollows in front
    s.ellipse(TX + 300, 560, 900, 60, glow_grad(s, '#ffd79a', 0.3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(320, 480)):
        s.ellipse(x, rng.uniform(650, 710), rng.uniform(240, 360), rng.uniform(26, 44), glow_grad(s, '#0f1418', 0.35))
    # the path from the west, fading before the tree
    ptop, pbot = path_edges(nz, W, 586, 612, 5)
    xs = list(range(-20, TX - 120, 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.55), (0.7, P['path_m'], 0.4), (1, P['path_m'], 0)], -20, 0, TX - 120, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # back-edge shrubs and stones
    for x, w, h in ((300, 120, 50), (820, 90, 40), (2350, 140, 56)):
        bush(s, x, top(x) + 16, w, h, rng, leaf_pal(toward(P, C_HAZE, 0.1)), 1)
    great_tree(s, rng, P)
    # the sitting stone at the roots (flat top at SEAT y)
    sx, sy = SEAT
    s.ellipse(sx, sy + 16, 70, 9, P['shadow'], 0.5)
    stone = [(sx - 58, sy + 14), (sx - 60, sy + 4), (sx - 44, sy - 2), (sx + 10, sy - 4), (sx + 52, sy - 1), (sx + 62, sy + 8), (sx + 56, sy + 16)]
    s.path(smooth_closed(stone, 0.6), P['rock_d'])
    s.path(smooth_closed([(sx - 50, sy + 2), (sx - 40, sy - 2), (sx + 10, sy - 3), (sx + 50, sy), (sx + 30, sy + 4), (sx - 30, sy + 5)], 0.7),
           P['rock_m'], 0.9)
    sp_stroke(s, smooth_open([(sx - 10, sy - 3), (sx + 30, sy - 2), (sx + 56, sy + 4)]), C_RIM, 1.4, 0.6)
    # stones around the roots and the pool
    for x, y, w, h in ((TX - 170, 560, 60, 26), (TX + 150, 556, 40, 18), (POOL[0] - 250, 640, 60, 22), (POOL[0] + 240, 650, 80, 30),
                       (POOL[0] - 90, 624, 46, 12), (POOL[0] + 120, 626, 56, 14)):
        boulder(s, x, y, w, h, rng, P, 1)
    # the pool: it holds the dusk (pale near the far edge, deep violet-blue toward us)
    px, py, rx, ry = POOL
    s.ellipse(px, py + 2, rx + 14, ry + 8, '#24301f')
    s.ellipse(px, py, rx, ry, s.lin([(0, '#f0b8a0'), (0.25, '#b88ab0'), (0.6, '#4c4a8a'), (1, '#272a5a')], 0, py - ry, 0, py + ry, user=True))
    s.ellipse(px + 60, py - ry * 0.5, rx * 0.5, 5, glow_grad(s, '#ffe2c0', 0.5))
    d = []
    for _ in range(14):
        x = px + rng.uniform(-rx * 0.7, rx * 0.7)
        y = py + rng.uniform(-ry * 0.5, ry * 0.6)
        d.append('M%s %sL%s %s' % (f(x), f(y), f(x + rng.uniform(14, 40)), f(y)))
    sp_stroke(s, ''.join(d), '#ffe8d0', 1.0, 0.3, 'butt')
    # reflected tree silhouette at the far rim and lily-ish stones
    s.path(scallop(px - 150, py - ry * 0.45, 70, 8, rng, 12, 0.3), '#2a3a2a', 0.5)
    rimp = [(px - rx - 8, py)] + [(px + math.cos(a) * (rx + 4), py + math.sin(a) * (ry + 3)) for a in [math.pi * (1 + i / 12) for i in range(13)]]
    sp_stroke(s, smooth_open(rimp), '#e2d690', 1.4, 0.4)
    # meadow grass
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(12, 30)):
        bl.append((x, top(x) + rng.uniform(4, 18), rng.uniform(7, 13), 3))
        y = rng.uniform(560, 660)
        if not (abs(x - px) < rx + 20 and abs(y - py) < ry + 14):
            bm.append((x, y, rng.uniform(9, 16), 4))
        y2 = rng.uniform(675, 730)
        if not (abs(x - px) < rx + 30 and abs(y2 - py) < ry + 30):
            bd.append((x, y2, rng.uniform(16, 28), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.55)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.75)
    s.path(tufts_d(bd, rng), P['gr_dd'], 0.9)
    # flowers: daisies everywhere, clumps of lavender and small orange flowers
    in_pool = lambda x, y: ((x - px) / (rx + 16)) ** 2 + ((y - py) / (ry + 12)) ** 2 < 1
    on_seat = lambda x, y: abs(x - sx) < 70 and abs(y - sy - 6) < 18
    fl, lv, orx = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(5, 16)):
        y = rng.uniform(top(x) + 6, 714)
        if in_pool(x, y) or on_seat(x, y) or abs(x - TX) < 90 and y < TY + 6:
            continue
        k = (y - 536) / 180
        r = (1.3 + 2.8 * k) * rng.uniform(0.8, 1.2)
        c = rng.random()
        if c < 0.6:
            fl.append((x, y, r))
        elif c < 0.8:
            orx.append((x, y, r * 0.8))
        else:
            lv.append((x, y, r * 7))
    stems(s, [(x, y, r * 3) for x, y, r in fl + orx if r > 2.3], P['gr_m'], 0.8)
    lavender(s, sorted(lv, key=lambda t: t[1]), '#8a6cc4', '#c8b2ee', P['gr_d'])
    small_flowers(s, orx, '#f29a48', '#ffd27a')
    daisies(s, fl, '#f6f1e8', '#efbe4e')
    # fireflies of warm dust hanging low near the tree
    gg = glow_grad(s, '#ffe2a0', 0.8)
    for _ in range(10):
        x = TX + rng.uniform(-260, 520)
        y = rng.uniform(470, 560)
        s.circle(x, y, 7, gg)
        s.circle(x, y, 1.2, '#fff8e0')
    return s


def clearing_fore():
    W = layer_w(CLEAR_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('clear2-fore')
    P = toward(C_PAL, C_SHADOW, 0.4)
    s.open('filter="%s"' % s.blur(2.2))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 520)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 742), rng.uniform(34, 70), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    # big foreground flowers: lavender spikes and daisies (board: lower left)
    for cx in (60, 1500, 2900):
        lv = [(cx + rng.uniform(-110, 110), rng.uniform(712, 736), rng.uniform(60, 110)) for _ in range(12)]
        lavender(s, sorted(lv, key=lambda t: t[1]), mix('#7a5cb4', C_SHADOW, 0.35), mix('#b49ce0', C_SHADOW, 0.3), P['gr_d'])
        fl = [(cx + rng.uniform(-140, 140), rng.uniform(660, 712), rng.uniform(4.5, 7.5)) for _ in range(10)]
        stems(s, [(x, y, 720 - y + 20) for x, y, r in fl], P['gr_d'], 0.9)
        daisies(s, fl, mix('#f6f1e8', C_SHADOW, 0.3), '#c99a40')
        small_flowers(s, [(cx + rng.uniform(-140, 140), rng.uniform(670, 712), rng.uniform(3, 4.5)) for _ in range(6)],
                      mix('#f29a48', C_SHADOW, 0.3))
    s.close()
    return s


def build_clearing():
    W = CLEAR_W
    out = {
        'sky': clear_sky(),
        'far': clear_far(),
        'mid': clear_mid(),
        'near': clear_near(),
        'ground': clearing_ground(),
        'fore': clearing_fore(),
    }
    G = f.__globals__
    G['DEC'] = 1
    veins_svg().save(os.path.join('clearing', 'veins.svg'))
    G['DEC'] = 0
    vx, vy, vw, vh = VEINS
    layout = {
        'world': 'clearing', 'width': W, 'height': VH, 'band': [548, 626],
        'spawn': {'x': 160, 'y': 598}, 'exit': {'x': 99999},
        'tint': {'ambient': '#ffe8dc', 'shadow': C_SHADOW},
        'points': {
            'tree': {'x': TX, 'y': TY},
            'center': {'x': SEAT[0], 'y': SEAT[1]},
            'seat': {'x': SEAT[0], 'y': SEAT[1]},
            'pool': {'x': POOL[0], 'y': POOL[1], 'rx': POOL[2], 'ry': POOL[3]},
            'veins': {'x': vx, 'y': vy, 'w': vw, 'h': vh},
        },
    }
    return out, layout
