# World 6 - The Clearing (finale meadow with the lone tree).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_clearing() -> (layers, layout). Moved out of gen-art.py in v2 Phase 1 (byte-identical output).

# ==========================================================================
# CLEARING (finale: open luminous meadow with one lone glowing tree)
# ==========================================================================
CLEAR_W = 2560
C_HAZE = '#f8ecee'
C_PAL = {
    'trunk': '#54384a', 'trunk_l': '#e0a878',
    'leaf_dd': '#2b5352', 'leaf_d': '#3f7465', 'leaf_m': '#679d78', 'leaf_l': '#a9cf8e', 'leaf_h': '#eef5c0',
    'bl_dd': '#c982bf', 'bl_d': '#e6a6d3', 'bl_m': '#f8c9e2', 'bl_l': '#ffe6f0', 'bl_h': '#fff3d2',
    'rock_dd': '#6d6e98', 'rock_d': '#8d8fb8', 'rock_m': '#b5b6d8', 'rock_l': '#e6e2f2', 'moss': '#9cc486',
    'gr_dd': '#3d6a55', 'gr_d': '#5b8f63', 'gr_m': '#88b873', 'gr_l': '#bddc8e', 'gr_h': '#eef3b8',
    'path_d': '#c7b19a', 'path_m': '#e3d3bc', 'path_l': '#f6ecd8',
}
C_SHADOW = '#4a4070'
C_TREE = (1700, 536)


def build_clearing():
    W = CLEAR_W
    out = {}
    out['sky'] = sky_layer(
        [(0, '#98aee6'), (0.3, '#c3c2ee'), (0.55, '#ecd8ee'), (0.75, '#fbe8ea'), (1, '#fff5ea')],
        sun=(230, 110), sun_r=44, glow_cols=('#fffbe8', '#fff0cf', '#fde2e6'),
        clouds=[(780, 180, 520, 70, '#ffffff', '#e3d2ee', 0.6), (1150, 320, 300, 40, '#fffaf4', '#ecd6ea', 0.45)],
        haze=C_HAZE, horizon=440, rays=[(0.75, 70, 0.12), (1.0, 50, 0.1), (0.5, 60, 0.08)], seed='clear-sky')
    # far: distant pale peaks and a long low ridge
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('clear-far')
    nz = Noise('clear-far')
    P = toward(C_PAL, C_HAZE, 0.8)
    peaks = [(260, 230, 330), (700, 300, 260), (1180, 200, 380)]

    def mount(x):
        y = 430 - 40 * (0.5 + 0.5 * nz.fbm(x / 300))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 430 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.3 * (0.92 + 0.08 * nz(x / 40)))
        return y
    far.path(ridge_d(0, lwf, mount, VH, 20), P['rock_m'])
    # sunlit faces (sun is to the upper left)
    for px, ph, pw in peaks:
        pts = [(px - pw * 0.9, 430)]
        for i in range(0, 11):
            xx = px - pw + i * pw / 10
            pts.append((xx, mount(xx) + 2))
        pts.append((px + pw * 0.02, mount(px) + ph * 0.35))
        pts.append((px + pw * 0.22, 430))
        far.path(smooth_open(pts) + 'Z', P['rock_l'], 0.25)
    vband(far, lwf, 250, 440, C_HAZE, 0, 0.6)
    far.path(ridge_d(0, lwf, lambda x: 452 - 34 * (0.5 + 0.5 * nz.fbm(x / 200 + 7)), VH, 30),
             mix(P['gr_m'], C_HAZE, 0.25))
    vband(far, lwf, 380, 470, C_HAZE, 0, 0.6, extend=VH)
    out['far'] = far
    # mid: soft rolling hills in two overlapping rows, a few tiny tree groups
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('clear-mid')
    nz = Noise('clear-mid-n')
    P = toward(C_PAL, C_HAZE, 0.5)
    h1 = lambda x: 468 - 46 * (0.5 + 0.5 * nz.fbm(x / 380))
    h2 = lambda x: 492 - 50 * (0.5 + 0.5 * nz.fbm(x / 420 + 20))
    mid.path(ridge_d(0, lwm, h1, VH, 30), mid.lin([(0, mix(P['gr_l'], C_HAZE, 0.2)), (1, P['gr_m'])], 0, 410, 0, 520, user=True))
    for x, n in ((180, 3), (1300, 2)):
        for k in range(n):
            xx = x + k * rng.uniform(26, 40)
            if rng.random() < 0.5:
                pine_tree(mid, xx, h1(xx) + 4, rng.uniform(50, 80), rng, P, -1, lod=0.4)
            else:
                blossom_tree(mid, xx, h1(xx) + 4, rng.uniform(50, 76), rng, P, -1, depth=2, lod=0.3)
    vband(mid, lwm, 400, 480, C_HAZE, 0, 0.3)
    mid.path(ridge_d(0, lwm, h2, VH, 30), mid.lin([(0, P['gr_l']), (1, P['gr_d'])], 0, 440, 0, 560, user=True))
    for x in (700, 1600):
        blossom_tree(mid, x, h2(x) + 4, rng.uniform(60, 80), rng, P, -1, depth=2, lod=0.3)
    vband(mid, lwm, 470, 520, C_HAZE, 0, 0.35, extend=VH)
    out['mid'] = mid
    # near: gentle swells with drifts of pink flowers, a couple of blossom shrubs
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('clear-near')
    nz = Noise('clear-near-n')
    P = toward(C_PAL, C_HAZE, 0.2)
    hill = lambda x: 516 - 44 * (0.5 + 0.5 * nz.fbm(x / 420))
    near.path(ridge_d(0, lwn, hill, VH, 30), near.lin([(0, P['gr_l']), (0.4, P['gr_m']), (1, P['gr_d'])],
                                                         0, 480, 0, 720, user=True))
    for cxd in (420, 1350, 2000):
        dots = []
        for _ in range(60):
            xx = cxd + rng.gauss(0, 90)
            dots.append((xx, hill(xx) + 4 + abs(rng.gauss(0, 10)), rng.uniform(1.2, 2.4)))
        circles(near, dots, P['bl_m'])
    for x in (160, 1900):
        bush(near, x, hill(x) + 10, rng.uniform(80, 120), rng.uniform(36, 50), rng, P, -1, flowers=P['bl_l'])
    vband(near, lwn, 470, 530, C_HAZE, 0, 0.3)
    out['near'] = near
    out['ground'] = clearing_ground()
    out['fore'] = clearing_fore()
    layout = {
        'world': 'clearing', 'width': W, 'height': VH, 'band': [548, 636],
        'spawn': {'x': 160, 'y': 596}, 'exit': {'x': 2460},
        'tint': {'ambient': '#fff6e8', 'shadow': C_SHADOW},
        'points': {'tree': {'x': C_TREE[0], 'y': C_TREE[1]}, 'center': {'x': 1560, 'y': 598}},
    }
    return out, layout


def clearing_ground():
    W = CLEAR_W
    s = Svg(W, VH)
    rng = random.Random('clear-ground')
    nz = Noise('clear-ground-n')
    P = C_PAL
    top = lambda x: 528 - 6 * nz.fbm(x / 200)
    tx, ty = C_TREE
    ground_base(s, W, top, P, C_HAZE)
    for x, y, rx in ((300, 660, 420), (1000, 690, 380), (2350, 650, 360)):
        s.ellipse(x, y, rx, 46, glow_grad(s, '#3d5a6a', 0.22))
    for x, y, rx in ((620, 580, 300), (2100, 600, 260)):
        s.ellipse(x, y, rx, 30, glow_grad(s, '#fff4c4', 0.45))
    s.ellipse(tx - 40, 590, 620, 90, glow_grad(s, '#fff1c4', 0.75))
    # faint path that fades before the tree
    ptop, pbot = path_edges(nz, W, 580, 612, 5)
    xs = list(range(-20, int(tx - 150), 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.9), (0.6, P['path_m'], 0.7), (1, P['path_m'], 0)], -20, 0, tx - 150, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # the lone tree: huge, luminous
    grand_tree(s, tx, ty, random.Random('lone-tree'), P, glow='#fff3d8')
    # glowing motes hanging in the canopy
    gg = glow_grad(s, '#fff2c0', 1.0)
    for _ in range(26):
        x = tx + rng.uniform(-420, 420)
        y = rng.uniform(80, 330)
        if abs(x - tx) / 440 + abs(y - 210) / 150 > 1.1:
            continue
        s.circle(x, y, rng.uniform(8, 16), gg)
        s.circle(x, y, 1.8, '#fffdf0')
    # sparse grass & flowers
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 50)):
        bl.append((x, top(x) + rng.uniform(4, 18), rng.uniform(7, 13), 3))
        if rng.random() < 0.45:
            bm.append((x, rng.uniform(560, 660), rng.uniform(9, 16), 3))
        if rng.random() < 0.6:
            bd.append((x, rng.uniform(675, 730), rng.uniform(16, 28), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.7)
    s.path(tufts_d(bd, rng), P['gr_d'], 0.9)
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 50)):
        fl.append((x, rng.uniform(top(x) + 10, 712), rng.uniform(1.6, 3.0)))
    flower_dots(s, fl[::3], '#f6b0d6', '#fff2f8')
    flower_dots(s, fl[1::3], '#fffaf0', '#ffd98a')
    flower_dots(s, fl[2::3], '#ffe7a0', '#fff8e0')
    # fallen petals beneath the tree
    pet = []
    for _ in range(90):
        a = rng.uniform(0, TAU)
        r = rng.random() ** 0.6
        pet.append((tx + math.cos(a) * r * 420, 560 + math.sin(a) * r * 40 + 20, rng.uniform(1.6, 2.6)))
    flower_dots(s, pet, '#ffd2e8')
    return s


def clearing_fore():
    W = layer_w(CLEAR_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('clear-fore')
    P = toward(C_PAL, C_SHADOW, 0.25)
    s.open('filter="%s"' % s.blur(2.0))
    items = []
    for x in (60, 1100, 2700):
        for k in range(5):
            items.append((x + rng.uniform(-80, 80), rng.uniform(718, 740), rng.uniform(30, 60), 5))
    s.path(tufts_d(items, rng), P['gr_d'])
    s.close()
    return s
