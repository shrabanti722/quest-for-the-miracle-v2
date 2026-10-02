# World 0 - The Village (prologue, dusk). PLACEHOLDER from v2 Phase 1: the village
# agent replaces it. Minimal but complete: dusk sky with no star, slate hills,
# village silhouettes with warm windows, the well near the start, a road east.
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_village() -> (layers, layout).
#
# Points (ground coords): well = base of the well at the back edge of the band,
# wellWater = centre of the water surface inside the well (the reflected light),
# npc = the older traveller.

VILLAGE_W = 2400
V_HAZE = '#b79aa6'
V_SHADOW = '#232a4a'
V_PAL = {
    'trunk': '#2a2234', 'trunk_l': '#6e5050',
    'leaf_dd': '#16202f', 'leaf_d': '#223040', 'leaf_m': '#34485a', 'leaf_l': '#5d6f7a', 'leaf_h': '#c99a7a',
    'bl_dd': '#4a3048', 'bl_d': '#6c4560', 'bl_m': '#a3708a', 'bl_l': '#d6a0a8', 'bl_h': '#f4d0b8',
    'rock_dd': '#262a44', 'rock_d': '#3a3f5e', 'rock_m': '#5a5f80', 'rock_l': '#a89cae', 'moss': '#4f6a5c',
    'gr_dd': '#141d2a', 'gr_d': '#1f2d38', 'gr_m': '#33483f', 'gr_l': '#5d6e58', 'gr_h': '#b9a079',
    'path_d': '#5e4c4e', 'path_m': '#8a7068', 'path_l': '#b9927a',
    'shadow': '#10142a',
}
V_WELL = (430, 552)
V_WATER = (430, 515)
V_NPC = (1000, 574)
V_WIN = '#ffcf7a'


def v_house(s, x, base, w, h, rng, wall, roof, lit=0.6, win=V_WIN, glow=True):
    """A simple cottage silhouette: walls, pitched roof, chimney, warm windows."""
    roof_h = h * rng.uniform(0.45, 0.6)
    s.rect(x - w / 2, base - h, w, h, wall)
    over = w * 0.08
    s.path(poly([(x - w / 2 - over, base - h + 2), (x - w * 0.05, base - h - roof_h), (x + w * 0.05, base - h - roof_h),
                 (x + w / 2 + over, base - h + 2)]), roof)
    if rng.random() < 0.7:
        cx = x + rng.uniform(-0.3, 0.3) * w
        s.rect(cx - 5, base - h - roof_h * 0.75, 10, roof_h * 0.6, roof)
    n = max(1, int(w / 46))
    for i in range(n):
        if rng.random() > lit:
            continue
        wx = x - w / 2 + (i + 0.5) * w / n
        wy = base - h * rng.uniform(0.45, 0.62)
        ww, wh = min(16, w / n * 0.45), min(18, h * 0.3)
        if glow:
            s.circle(wx, wy + wh / 2, ww * 2.6, glow_grad(s, '#ffb85c', 0.45))
        s.rect(wx - ww / 2, wy, ww, wh, win)
        s.rect(wx - 0.6, wy, 1.2, wh, wall, 0.7)


def build_village():
    W = VILLAGE_W
    out = {}
    # ---------------- sky: slate blue above, amber at the horizon, no star anywhere
    out['sky'] = sky_layer(
        [(0, '#27305a'), (0.3, '#3f4776'), (0.52, '#6c6890'), (0.7, '#b98a8e'), (0.84, '#e6a777'), (1, '#f2c48c')],
        sun=(980, 560), sun_r=30, glow_cols=('#ffd9a0', '#f2a878', '#c98a96'),
        clouds=[(300, 240, 520, 90, '#e7b49a', '#5b5a82', 0.75), (860, 170, 640, 110, '#f0bf9c', '#58557e', 0.7),
                (1150, 330, 300, 60, '#f6c9a0', '#7a6a8a', 0.55)],
        haze=V_HAZE, horizon=500, seed='village-sky')
    # ---------------- far: slate hills
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    nz = Noise('village-far-n')
    far.path(ridge_d(0, lwf, lambda x: 430 - 70 * (0.5 + 0.5 * nz.fbm(x / 300)), VH), mix('#4b5378', V_HAZE, 0.45))
    far.path(ridge_d(0, lwf, lambda x: 470 - 36 * (0.5 + 0.5 * nz.fbm(x / 180 + 7)), VH), mix('#3d4468', V_HAZE, 0.3))
    vband(far, lwf, 360, 500, V_HAZE, 0, 0.5, extend=VH)
    out['far'] = far
    # ---------------- mid: the village rooftops, warm windows
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('village-mid')
    nz = Noise('village-mid-n')
    base = lambda x: 492 - 10 * nz.fbm(x / 220)
    mid.path(ridge_d(0, lwm, base, VH), '#2c3350')
    for x in place_along(rng, 30, lwm, lambda x: rng.uniform(70, 150)):
        w = rng.uniform(60, 120)
        v_house(mid, x, base(x) + 4, w, rng.uniform(40, 70), rng, '#353a5a', '#2a2c48', lit=0.55)
    for x in place_along(rng, 80, lwm, lambda x: rng.uniform(220, 380)):
        pine_tree(mid, x, base(x) + 6, rng.uniform(90, 150), rng, toward(V_PAL, '#3a4060', 0.35), 1, lod=0.4)
    vband(mid, lwm, 420, 500, V_HAZE, 0, 0.35, extend=VH)
    out['mid'] = mid
    # ---------------- near: closer cottages and trees
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('village-near')
    nz = Noise('village-near-n')
    nbase = lambda x: 512 - 8 * nz.fbm(x / 180)
    near.path(ridge_d(0, lwn, nbase, VH), '#1d2536')
    for x in place_along(rng, 120, lwn, lambda x: rng.uniform(260, 420)):
        if rng.random() < 0.65:
            v_house(near, x, nbase(x) + 6, rng.uniform(120, 190), rng.uniform(80, 120), rng, '#2a2f48', '#1f2236', lit=0.7)
        else:
            blossom_tree(near, x, nbase(x) + 8, rng.uniform(200, 280), rng, V_PAL, 1, depth=2, lod=0.6)
    out['near'] = near
    # ---------------- ground, fore
    out['ground'] = village_ground()
    out['fore'] = village_fore()
    layout = {
        'world': 'village', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 250, 'y': 592}, 'exit': {'x': 2290},
        'tint': {'ambient': '#f1d6c4', 'shadow': V_SHADOW},
        'points': {
            'well': {'x': V_WELL[0], 'y': V_WELL[1]},
            'wellWater': {'x': V_WATER[0], 'y': V_WATER[1]},
            'npc': {'x': V_NPC[0], 'y': V_NPC[1]},
        },
    }
    return out, layout


def village_well(s, x, base):
    """Round stone well with a little wooden roof, crossbar, rope and bucket."""
    stone_d, stone_m, stone_l = '#3b3a55', '#5c5874', '#9d8c98'
    wood_d, wood_m = '#3a2a2a', '#6a4a3e'
    s.ellipse(x, base + 4, 60, 9, V_PAL['shadow'], 0.45)
    # posts and roof (behind and in front of the opening)
    for px in (x - 40, x + 40):
        s.rect(px - 3, base - 104, 6, 104, wood_d)
        s.rect(px - 3, base - 104, 2, 104, wood_m, 0.6)
    s.path(poly([(x - 58, base - 98), (x, base - 132), (x + 58, base - 98), (x + 50, base - 94), (x, base - 122),
                 (x - 50, base - 94)]), '#2c2436')
    s.path(poly([(x, base - 132), (x + 58, base - 98), (x + 50, base - 94), (x, base - 122)]), '#4a3a44', 0.8)
    s.rect(x - 40, base - 86, 80, 4, wood_m)
    s.add('<path d="M%s %sV%s" stroke="#a89070" stroke-width="1.2"/>' % (f(x + 6), f(base - 84), f(base - 60)))
    s.path(poly([(x + 1, base - 60), (x + 11, base - 60), (x + 9.5, base - 50), (x + 2.5, base - 50)]), wood_m)
    # stone ring: body, rim, dark water opening
    s.path('M%s %sL%s %sQ%s %s %s %sL%s %sZ' % (f(x - 48), f(base - 36), f(x - 48), f(base - 2), f(x), f(base + 10),
                                                f(x + 48), f(base - 2), f(x + 48), f(base - 36)),
           s.lin([(0, stone_l), (0.35, stone_m), (1, stone_d)], 0, 0, 1, 0))
    for row in range(3):
        y = base - 30 + row * 11
        for i in range(6):
            bx = x - 44 + i * 16 + (8 if row % 2 else 0)
            if bx > x + 40:
                continue
            s.add('<path d="M%s %sh%s" stroke="%s" stroke-width="1.2" opacity="0.45"/>' % (f(bx), f(y + 3), f(12), stone_d))
    s.ellipse(x, base - 36, 50, 13, stone_l)
    s.ellipse(x, base - 36, 41, 9, '#0b0f26')
    s.ellipse(x + 2, base - 35, 36, 7, s.rad([(0, '#25305e', 1), (0.7, '#121838', 1), (1, '#0b0f26', 1)]))


def village_ground():
    W = VILLAGE_W
    s = Svg(W, VH)
    rng = random.Random('village-ground')
    nz = Noise('village-ground-n')
    P = V_PAL
    top = lambda x: 520 - 6 * nz.fbm(x / 160)
    ground_base(s, W, top, P, V_HAZE)
    ptop, pbot = path_edges(nz, W, 570, 612, 6)

    def path_shape(pad):
        xs = list(range(-20, W + 40, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    s.path(path_shape(6), P['path_d'], 0.4)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.5, P['path_m']), (1, P['path_d'])]))
    # warm window light spilling on the road
    for x in place_along(rng, 600, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, 594, rng.uniform(70, 130), 10, '#ffc77a', 0.12)
    # back edge: low walls, shrubs, a lantern post
    items = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(110, 220)):
        if abs(x - V_WELL[0]) < 110 or abs(x - V_NPC[0]) < 60:
            continue
        items.append((top(x) + rng.uniform(10, 26), x))
    items.sort()
    for y, x in items:
        r = rng.random()
        if r < 0.5:
            bush(s, x, y + 12, rng.uniform(50, 100), rng.uniform(24, 40), rng, P, 1,
                 flowers=P['bl_l'] if rng.random() < 0.4 else None)
        elif r < 0.75:
            boulder(s, x, y + 12, rng.uniform(30, 60), rng.uniform(20, 34), rng, P, 1, moss=False)
        else:
            s.path(tufts_d([(x, y + 12, rng.uniform(16, 26), 7)], rng), P['gr_d'])
    for lx in (820, 1620, 2160):
        s.rect(lx - 2, 470, 4, 82, '#2a2230')
        s.circle(lx, 470, 26, glow_grad(s, '#ffc46a', 0.5))
        s.rect(lx - 6, 462, 12, 14, '#ffd88e')
    # the well, near the start
    village_well(s, *V_WELL)
    # front edge grass
    tuft = [(x, rng.uniform(640, 700), rng.uniform(14, 28), 8) for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 60))]
    s.path(tufts_d(tuft, rng), P['gr_d'])
    return s


def village_fore():
    W = VILLAGE_W
    lw = layer_w(W, 1.25)
    s = Svg(lw, VH)
    rng = random.Random('village-fore')
    P = V_PAL
    for x in place_along(rng, 200, lw, lambda x: rng.uniform(700, 1100)):
        s.path(tufts_d([(x + i * 14, 728, rng.uniform(40, 70), 10) for i in range(5)], rng), P['gr_dd'])
    return s
