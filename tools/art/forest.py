# World 1 - Forest of Whispers (v1: Forest of Noise).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_forest() -> (layers, layout). Moved out of gen-art.py in v2 Phase 1 (byte-identical output).

# ==========================================================================
# FOREST (prologue trailhead + Forest of Noise)
# ==========================================================================
FOREST_W = 3840
F_HAZE = '#ecd6ee'
F_PAL = {
    'trunk': '#4a3140', 'trunk_l': '#a3705a',
    'leaf_dd': '#1c4449', 'leaf_d': '#2a615f', 'leaf_m': '#468a74', 'leaf_l': '#80bd86', 'leaf_h': '#dcedaa',
    'bl_dd': '#7d4396', 'bl_d': '#a95db4', 'bl_m': '#d98bd0', 'bl_l': '#f4b4df', 'bl_h': '#ffe4f3',
    'rock_dd': '#545b80', 'rock_d': '#737b9f', 'rock_m': '#9ea5c6', 'rock_l': '#d6d6ea', 'moss': '#7fb07a',
    'gr_dd': '#1f4644', 'gr_d': '#2f6656', 'gr_m': '#4f8f66', 'gr_l': '#84bb78', 'gr_h': '#d2e6a0',
    'path_d': '#b79c86', 'path_m': '#d8c1a4', 'path_l': '#efdfc4',
}
F_SHADOW = '#3a2f5c'


def forest_density(X):
    """0..1 tree density along the forest (world coords)."""
    d = 0.35 + 0.65 * smoothstep(700, 1300, X)
    d *= 1 - 0.45 * smoothstep(3150, 3400, X)
    d *= 1 - 0.6 * smoothstep(3550, 3800, X)
    return d


def build_forest():
    W = FOREST_W
    out = {}
    # ---------------- sky
    sky = sky_layer(
        [(0, '#6d88d2'), (0.26, '#9a9ade'), (0.46, '#c8a8e2'), (0.64, '#edc2de'), (0.8, '#fad7d6'), (1, '#fde6dc')],
        sun=(1070, 105), sun_r=46, glow_cols=('#fff4d6', '#ffe0bf', '#ffc9d8'),
        clouds=[(520, 260, 760, 170, '#fff3f4', '#dcaedd', 0.8), (180, 110, 360, 70, '#f7e6f6', '#b6a2df', 0.55),
                (930, 330, 420, 90, '#fff1ee', '#e2b1d8', 0.6), (1180, 250, 260, 60, '#fff6ee', '#e8bcd8', 0.5)],
        haze=F_HAZE, horizon=470,
        rays=[(2.2, 60, 0.14), (2.45, 90, 0.1), (2.0, 40, 0.12), (1.8, 70, 0.07)], seed='forest-sky')
    out['sky'] = sky
    # ---------------- far: pale karst cliffs fading into haze
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('forest-far')
    nz = Noise('forest-far-n')
    back = toward(F_PAL, F_HAZE, 0.8)
    front = toward(F_PAL, F_HAZE, 0.66)
    far.path(ridge_d(0, lwf, lambda x: 420 - 60 * (0.5 + 0.5 * nz.fbm(x / 260)), VH), back['rock_m'])
    tiny = lambda P: (lambda x, y: pine_tree(far, x, y + 4, rng.uniform(34, 56), rng, P, 1, lod=0.2))
    for x in place_along(rng, 40, lwf, lambda x: rng.uniform(170, 320)):
        pillar(far, x, 470, rng.uniform(80, 160), rng.uniform(150, 330), rng, back, 1, lod=0.3)
    vband(far, lwf, 250, 470, F_HAZE, 0, 0.55)
    for x in place_along(rng, 110, lwf, lambda x: rng.uniform(260, 420)):
        if rng.random() < 0.8:
            big = rng.random() < 0.3
            pillar(far, x, 480, rng.uniform(170, 240) if big else rng.uniform(100, 170),
                   rng.uniform(380, 450) if big else rng.uniform(200, 320), rng, front, 1, lod=0.5,
                   cap=tiny(front) if rng.random() < 0.6 else None)
    far.path(ridge_d(0, lwf, lambda x: 452 - 22 * (0.5 + 0.5 * nz.fbm(x / 140 + 9)), VH),
             mix(front['gr_m'], F_HAZE, 0.3))
    vband(far, lwf, 330, 470, F_HAZE, 0, 0.75, extend=VH)
    out['far'] = far
    # ---------------- mid: hazy pines, blossom trees and pillars
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('forest-mid')
    nz = Noise('forest-mid-n')
    P1 = toward(F_PAL, F_HAZE, 0.5)
    P2 = toward(F_PAL, F_HAZE, 0.4)
    for x in place_along(rng, 0, lwm, lambda x: rng.uniform(380, 640)):
        pillar(mid, x, 470, rng.uniform(120, 200), rng.uniform(170, 290), rng, P1, 1, lod=0.7,
               cap=(lambda px, py: pine_tree(mid, px, py + 6, rng.uniform(50, 80), rng, P1, 1, lod=0.4))
               if rng.random() < 0.5 else None)
    base = lambda x: 470 - 14 * nz.fbm(x / 200)
    mid.path(ridge_d(0, lwm, base, VH), mix(P2['gr_m'], F_HAZE, 0.1))
    items = []
    for x in place_along(rng, 30, lwm, lambda x: rng.uniform(110, 220) / (0.3 + forest_density(to_world(x, 0.35)))):
        items.append(x)
    for x in items:
        by = base(x) + rng.uniform(2, 10)
        if rng.random() < 0.4:
            pine_tree(mid, x, by, rng.uniform(130, 220), rng, P2, 1, lod=0.55)
        else:
            blossom_tree(mid, x, by, rng.uniform(140, 210), rng, P2, 1, depth=2, lod=0.45)
    vband(mid, lwm, 400, 480, F_HAZE, 0, 0.55, extend=VH)
    out['mid'] = mid
    # ---------------- near: full-colour trees, rocks, shafts of light
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('forest-near')
    nz = Noise('forest-near-n')
    P = toward(F_PAL, F_HAZE, 0.14)
    nbase = lambda x: 494 - 10 * nz.fbm(x / 180)
    g = near.lin([(0, mix(P['gr_l'], F_HAZE, 0.2)), (0.25, P['gr_m']), (1, P['gr_d'])], 0, 480, 0, 720, user=True)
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
    vband(near, lwn, 430, 520, F_HAZE, 0, 0.4)
    # soft shafts of sunlight between the trees (from the upper right)
    for i in range(0, len(shafts) - 1, 2):
        xm = (shafts[i] + shafts[i + 1]) / 2
        if rng.random() < 0.75:
            light_shaft(near, xm + 140, rng.uniform(40, 90), xm - 60, rng.uniform(120, 200), -20, 520,
                        '#fff3d0', rng.uniform(0.12, 0.2))
    out['near'] = near
    # ---------------- ground
    out['ground'] = forest_ground()
    # ---------------- fore
    out['fore'] = forest_fore()
    layout = {
        'world': 'forest', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 160, 'y': 590}, 'exit': {'x': 3720},
        'tint': {'ambient': '#f6e9ff', 'shadow': F_SHADOW},
        'points': {
            'npc': {'x': 600, 'y': 578},
            'chime': {'x': 3420, 'y': 548},
            'falseGlimmers': [{'x': 1180, 'y': 492}, {'x': 1960, 'y': 668}, {'x': 2640, 'y': 486}],
            'hiddenLights': [{'x': 1500, 'y': 586}, {'x': 1850, 'y': 578}, {'x': 2200, 'y': 592},
                             {'x': 2550, 'y': 582}, {'x': 2900, 'y': 590}, {'x': 3200, 'y': 580}],
            'exitMist': {'x': 3700, 'y': 560},
        },
    }
    return out, layout


def forest_ground():
    W = FOREST_W
    s = Svg(W, VH)
    rng = random.Random('forest-ground')
    nz = Noise('forest-ground-n')
    P = F_PAL
    top = lambda x: 506 - 8 * nz.fbm(x / 160)
    ground_base(s, W, top, P, F_HAZE)
    # broad sun patches and cool shade patches (dappled light)
    sunp = glow_grad(s, '#fff0b8', 0.5)
    shd = glow_grad(s, '#3b3a78', 0.35)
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
                  '#fff6dc', rng.uniform(0.18, 0.32))
    # pebbles
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 110)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(3, 7), rng.uniform(1.6, 3)))
    s.add('<g fill="%s">%s</g>' % (P['path_d'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a), f(b + 1), f(c), f(d)) for a, b, c, d in peb)))
    s.add('<g fill="%s">%s</g>' % (P['path_l'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a - 1), f(b), f(c * 0.7), f(d * 0.6)) for a, b, c, d in peb)))
    # back edge: shrubs, boulders, flowers (behind the walk band)
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(90, 200)):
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
    # trailhead: stone lantern + small blossom tree near the start
    blossom_tree(s, 90, 540, 300, random.Random('trail-tree'), P, 1, depth=3, lod=1.0, spread=1.1, lean=0.15)
    stone_lantern(s, 330, 536, 1.0, P)
    # the chime clearing: a flat stone base behind the chime point
    s.ellipse(3420, 552, 60, 10, P['path_m'], 0.6)
    # grass texture over everything
    blades_d, blades_m, blades_l = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 34)):
        y = top(x) + rng.uniform(4, 26)
        blades_l.append((x, y, rng.uniform(9, 16), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(540, 660)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 6])
        blades_m.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 40)):
        blades_d.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(blades_l, rng), P['gr_h'], 0.7)
    s.path(tufts_d(blades_m, rng), P['gr_l'], 0.8)
    s.path(tufts_d(blades_d, rng), P['gr_d'])
    # low flowering clumps cut by the bottom edge (below the walk band)
    for x in place_along(rng, 150, W, lambda x: rng.uniform(420, 760)):
        bush(s, x, 742, rng.uniform(130, 210), rng.uniform(44, 64), rng, P, 1,
             flowers=rng.choice([P['bl_m'], '#fff4fb', P['bl_l']]))
    # flowers: pink, white, a few softly glowing gold ones (slightly magical)
    pinks, whites, glows = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 70)):
        y = rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 715)])
        (pinks if rng.random() < 0.55 else whites).append((x, y, rng.uniform(1.8, 3.4)))
    for x in place_along(rng, 200, W, lambda x: rng.uniform(260, 520)):
        y = rng.choice([rng.uniform(top(x) + 14, ptop(x) - 8), rng.uniform(pbot(x) + 14, 690)])
        glows.append((x, y))
    flower_dots(s, pinks, '#f39bd0', '#ffe6f4')
    flower_dots(s, whites, '#fbf4ff', '#ffe9a8')
    gg = glow_grad(s, '#ffe9a8', 0.8)
    for x, y in glows:
        s.circle(x, y, 16, gg)
        s.circle(x, y, 2.6, '#fff8d8')
    # exit: path dissolves into luminous mist
    s.circle(3800, 540, 360, glow_grad(s, '#fff4f2', 0.85))
    s.rect(3500, 440, W - 3500, 280, s.lin([(0, F_HAZE, 0), (1, F_HAZE, 0.7)], 3500, 0, W, 0, user=True))
    return s


def forest_fore():
    W = layer_w(FOREST_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('forest-fore')
    P = toward(toward(F_PAL, F_SHADOW, 0.1), '#c7a3dc', 0.12)
    bl = s.blur(2.4)
    # blossom branches dipping in from the top (framing only)
    for lx, side in ((200, -1), (1750, 1), (3000, -1), (4300, 1)):
        fore_branch(s, lx, side, rng, P, rng.uniform(380, 460), bl)
    # grass & blossom shrubs along the bottom edge (below the walk band)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 520)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 740), rng.uniform(30, 64), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 600, W, lambda x: rng.uniform(900, 1400)):
        bush(s, x, 745, rng.uniform(140, 220), rng.uniform(60, 90), rng, P, 1, flowers=P['bl_m'])
    s.close()
    return s
