# World 2 - Lake of Reflections (golden hour).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_lake() -> (layers, layout). Moved out of gen-art.py in v2 Phase 1 (byte-identical output).

# ==========================================================================
# LAKE OF REFLECTIONS (golden hour)
# ==========================================================================
LAKE_W = 3200
L_HAZE = '#f4d2cf'
L_WATER_TOP = 450
L_PAL = {
    'trunk': '#4d3143', 'trunk_l': '#c98a62',
    'leaf_dd': '#243f52', 'leaf_d': '#325a62', 'leaf_m': '#55826f', 'leaf_l': '#a5b97a', 'leaf_h': '#f4e0a0',
    'bl_dd': '#8a4690', 'bl_d': '#b861ad', 'bl_m': '#e693c4', 'bl_l': '#fbbfd4', 'bl_h': '#fff0dc',
    'rock_dd': '#57557f', 'rock_d': '#7a74a2', 'rock_m': '#b49dbf', 'rock_l': '#f1d2c8', 'moss': '#a0b36e',
    'gr_dd': '#2d4d45', 'gr_d': '#46704f', 'gr_m': '#76975b', 'gr_l': '#b8b86e', 'gr_h': '#f0dc98',
    'path_d': '#b59478', 'path_m': '#dcbd98', 'path_l': '#f5dcb6',
}
L_SHADOW = '#3d3566'
L_SUN = (770, 372)


def build_lake():
    W = LAKE_W
    WT = L_WATER_TOP
    out = {}
    out['sky'] = sky_layer(
        [(0, '#7f86cf'), (0.22, '#a99bdb'), (0.42, '#dcabd2'), (0.56, '#f6bcc0'), (0.66, '#fdd3a8'),
         (0.8, '#ffe4bd'), (1, '#ffeccd')],
        sun=L_SUN, sun_r=52, glow_cols=('#fff0c0', '#ffd08a', '#ffab9c'),
        clouds=[(300, 150, 620, 34, '#ffe6d8', '#c9a0cf', 0.75, 0.45), (1010, 110, 560, 30, '#ffe9d6', '#cf9fc9', 0.7, 0.45),
                (560, 272, 440, 22, '#fff0d2', '#eaa3b4', 0.7, 0.4), (1130, 300, 360, 20, '#fff0d2', '#e3a3b6', 0.6, 0.4),
                (120, 330, 300, 18, '#ffe8d2', '#d8a0c0', 0.55, 0.4), (820, 205, 300, 16, '#fff4dc', '#eeb0b8', 0.5, 0.4)],
        haze=L_HAZE, horizon=WT,
        rays=[(1.9, 50, 0.1), (1.3, 50, 0.1), (2.4, 70, 0.07), (0.8, 70, 0.07), (-0.3, 60, 0.06), (3.4, 60, 0.06)],
        seed='lake-sky', hglow=('#ffe2a8', 760, 110, 0.9))
    # ---------------- far: pale cliffs on both sides, open gap around the sun
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('lake-far')
    nz = Noise('lake-far-n')
    back = toward(L_PAL, L_HAZE, 0.78)
    front = toward(L_PAL, L_HAZE, 0.62)
    far.open('')
    far.path(ridge_d(0, lwf, lambda x: WT - 18 - 50 * (0.5 + 0.5 * nz.fbm(x / 240)), WT + 1), back['rock_m'])
    sun_l = L_SUN[0] + 0.12 * (W - 1280) / 2  # sun position in far-layer coords (mid camera)
    for x in place_along(rng, 20, lwf, lambda x: rng.uniform(120, 200)):
        if abs(x - sun_l) < 260:
            continue
        pillar(far, x, WT + 10, rng.uniform(80, 150), rng.uniform(150, 280) * (0.6 + 0.4 * smoothstep(0, 500, abs(x - sun_l))),
               rng, back, 1 if x < sun_l else -1, lod=0.3)
    vband(far, lwf, 250, WT, L_HAZE, 0, 0.5)
    for x in place_along(rng, 60, lwf, lambda x: rng.uniform(200, 320)):
        if abs(x - sun_l) < 330:
            continue
        pillar(far, x, WT + 10, rng.uniform(120, 200), rng.uniform(200, 330) * (0.55 + 0.45 * smoothstep(0, 600, abs(x - sun_l))),
               rng, front, 1 if x < sun_l else -1, lod=0.5,
               cap=(lambda px, py: pine_tree(far, px, py + 4, rng.uniform(34, 50), rng, front, 1, lod=0.2))
               if rng.random() < 0.5 else None)
    vband(far, lwf, 330, WT + 1, L_HAZE, 0, 0.7)
    far.close()
    # everything must stop at the water line: cut with a clip
    far.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwf, WT + 1))
    far.body.insert(0, '<g clip-path="url(#wl)">')
    far.body.append('</g>')
    out['far'] = far
    # ---------------- mid: wooded far shore
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('lake-mid')
    nz = Noise('lake-mid-n')
    P1 = toward(L_PAL, L_HAZE, 0.5)
    P2 = toward(L_PAL, L_HAZE, 0.42)
    sun_m = L_SUN[0] + 0.35 * (W - 1280) / 2
    mid.body.append('<g clip-path="url(#wl)">')
    mid.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwm, WT + 1))
    for x in (90, 420, lwm - 330, lwm - 60):
        pillar(mid, x, WT + 10, rng.uniform(130, 190), rng.uniform(190, 280), rng, P1, 1 if x < sun_m else -1,
               lod=0.7, cap=(lambda px, py: pine_tree(mid, px, py + 6, rng.uniform(50, 80), rng, P1, 1, lod=0.4)))
    shore = lambda x: WT - 8 - 26 * (0.5 + 0.5 * nz.fbm(x / 160)) * (0.4 + 0.6 * smoothstep(0, 700, abs(x - sun_m)))
    mid.path(ridge_d(0, lwm, shore, WT + 1), mix(P2['gr_d'], L_HAZE, 0.25))
    for x in place_along(rng, 20, lwm, lambda x: rng.uniform(60, 140) * (1 + 1.4 * (1 - smoothstep(150, 600, abs(x - sun_m))))):
        by = shore(x) + 6
        sd = 1 if x < sun_m else -1
        k = smoothstep(100, 700, abs(x - sun_m))
        hh = rng.uniform(70, 170) * (0.45 + 0.55 * k)
        if rng.random() < 0.6:
            pine_tree(mid, x, by, hh, rng, P2, sd, lod=0.5)
        else:
            blossom_tree(mid, x, by, hh, rng, P2, sd, depth=2, lod=0.45)
    vband(mid, lwm, WT - 70, WT + 1, L_HAZE, 0, 0.6)
    # thin lit shoreline
    mid.rect(0, WT - 2, lwm, 3, '#fff1d6', 0.55)
    mid.body.append('</g>')
    out['mid'] = mid
    # ---------------- near: islets with pines standing in the lake (bases on the water line)
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('lake-near')
    P = toward(L_PAL, L_HAZE, 0.22)
    sun_n = L_SUN[0] + 0.7 * (W - 1280) / 2
    near.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwn, WT + 1))
    near.body.append('<g clip-path="url(#wl)">')
    for lx, kind, h in ((300, 'pine', 210), (1250, 'rock', 0), (1900, 'blossom', 190), (2420, 'pine', 240)):
        sd = 1 if lx < sun_n else -1
        boulder(near, lx, WT + 8, rng.uniform(150, 220), rng.uniform(46, 70), rng, P, sd)
        boulder(near, lx + rng.uniform(60, 110), WT + 8, rng.uniform(70, 110), rng.uniform(26, 40), rng, P, sd)
        if kind == 'pine':
            pine_tree(near, lx - 10, WT - 34, h, rng, P, sd, lod=0.8, lean=rng.choice([-0.5, 0.5]))
        elif kind == 'blossom':
            blossom_tree(near, lx, WT - 34, h, rng, P, sd, depth=2, lod=0.8)
        near.rect(lx - 130, WT - 3, 260, 4, '#ffe8c8', 0.5)
    vband(near, lwn, WT - 30, WT + 1, L_HAZE, 0, 0.35)
    near.body.append('</g>')
    out['near'] = near
    out['ground'] = lake_ground()
    out['water'] = lake_water()
    out['fore'] = lake_fore()
    layout = {
        'world': 'lake', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 140, 'y': 596}, 'exit': {'x': 3080},
        'tint': {'ambient': '#ffe9cf', 'shadow': L_SHADOW},
        'points': {
            'shore': {'x0': 880, 'x1': 1230},
            'waterTop': WT,
            'stones': [{'x': 1380, 'y': 604}, {'x': 1600, 'y': 590}, {'x': 1820, 'y': 606},
                       {'x': 2040, 'y': 592}, {'x': 2260, 'y': 604}, {'x': 2460, 'y': 594}],
            'reflectionAxisY': WT,
        },
    }
    return out, layout


LAKE_LAND_L = 1250   # left shore: land ends ~here at the back edge
LAKE_LAND_R = 2600   # right bank starts ~here at the back edge


def lake_ground():
    W = LAKE_W
    s = Svg(W, VH)
    rng = random.Random('lake-ground')
    nz = Noise('lake-ground-n')
    P = L_PAL
    top = lambda x: 522 - 6 * nz.fbm(x / 150)

    def land(x0, x1, side):
        """side=+1: land on the left ending at x1 with a curved shoreline; -1: land on the right."""
        xs = list(range(int(x0), int(x1) + 1, 30))
        pts_top = [(x, top(x)) for x in xs]
        if side > 0:
            edge = [(x1 + 30, top(x1) + 16), (x1 + 70, 560), (x1 + 80, 620), (x1 + 120, 680), (x1 + 150, 740)]
            outline = [(x0, 740)] + pts_top + edge
        else:
            edge = [(x0 - 150, 740), (x0 - 120, 680), (x0 - 80, 620), (x0 - 70, 560), (x0 - 30, top(x0) + 16)]
            outline = edge + pts_top + [(x1, 740)]
        return outline

    g = s.lin([(0, P['gr_l']), (0.2, P['gr_m']), (0.7, P['gr_d']), (1, P['gr_dd'])], 0, 515, 0, 720, user=True)
    wet = P['path_l']
    for x0, x1, sd in ((-30, LAKE_LAND_L, 1), (LAKE_LAND_R, W + 30, -1)):
        o = land(x0, x1, sd)
        # wet sandy rim slightly larger than the land, then the land itself
        rim = [(px + sd * 8, py + 3) for px, py in o]
        s.path(smooth_open(rim) + 'Z', wet, 0.85)
        s.path(smooth_open(o) + 'Z', g)
    # golden light across the shore
    sunp = glow_grad(s, '#ffe6a8', 0.55)
    for x in place_along(rng, 60, W, lambda x: rng.uniform(200, 340)):
        if LAKE_LAND_L + 60 < x < LAKE_LAND_R - 60:
            continue
        s.ellipse(x, rng.uniform(540, 620), rng.uniform(120, 220), rng.uniform(16, 30), sunp)
    # path: fades out at the shore, resumes on the right bank
    ptop, pbot = path_edges(nz, W, 574, 614, 6)
    for x0, x1, fade_right in ((-20, LAKE_LAND_L + 40, True), (LAKE_LAND_R - 40, W + 20, False)):
        xs = list(range(int(x0), int(x1) + 1, 40))
        up = [(x, ptop(x)) for x in xs]
        dn = [(x, pbot(x)) for x in reversed(xs)]
        stops = [(0, P['path_m'], 0), (0.12, P['path_m'], 1), (0.8, P['path_m'], 1), (1, P['path_m'], 0)] if fade_right \
            else [(0, P['path_m'], 0), (0.2, P['path_m'], 1), (1, P['path_m'], 1)]
        if fade_right:
            stops = [(0, P['path_m'], 1), (0.75, P['path_m'], 1), (1, P['path_m'], 0)]
        gp = s.lin(stops, x0, 0, x1, 0, user=True)
        s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # golden dapples on the path
    for x in place_along(rng, 40, W, lambda x: rng.uniform(80, 170)):
        if LAKE_LAND_L - 20 < x < LAKE_LAND_R + 20:
            continue
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-8, 8), rng.uniform(26, 64), rng.uniform(3, 6), '#fff0c8', 0.25)
    # big blossom tree at the start (frames the lake), leaning pine at the shore, trees on the far bank
    blossom_tree(s, 330, 530, 430, random.Random('lake-bt'), P, 1, depth=3, lod=1.0, spread=1.15, lean=0.1)
    pine_tree(s, 1090, 532, 380, random.Random('lake-pine'), P, 1, lod=1.0, lean=0.55, branches=4)
    pine_tree(s, 2780, 530, 400, random.Random('lake-pine2'), P, -1, lod=1.0, lean=-0.4, branches=4)
    blossom_tree(s, 3060, 532, 380, random.Random('lake-bt2'), P, -1, depth=3, lod=1.0, spread=1.1)
    # rocks at the water edges
    for x, y, w, h in ((1210, 548, 90, 46), (1290, 600, 70, 34), (1150, 530, 60, 30), (2640, 548, 100, 50),
                       (2560, 610, 70, 34), (700, 528, 60, 32)):
        boulder(s, x, y, w, h, rng, P, 1 if x < 1600 else -1)
    # reeds along both water edges
    reeds = []
    for x in place_along(rng, LAKE_LAND_L - 60, LAKE_LAND_L + 150, lambda x: rng.uniform(14, 30)):
        reeds.append((x, rng.uniform(560, 700), rng.uniform(26, 50), 3))
    for x in place_along(rng, LAKE_LAND_R - 150, LAKE_LAND_R + 60, lambda x: rng.uniform(14, 30)):
        reeds.append((x, rng.uniform(560, 700), rng.uniform(26, 50), 3))
    s.path(tufts_d(reeds, rng), P['gr_d'])
    # grass texture & flowers
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 40)):
        if LAKE_LAND_L + 40 < x < LAKE_LAND_R - 40:
            continue
        bl.append((x, top(x) + rng.uniform(4, 22), rng.uniform(8, 15), 3))
        if rng.random() < 0.5:
            y = rng.choice([rng.uniform(ptop(x) - 20, ptop(x) - 3), rng.uniform(pbot(x) + 6, 650)])
            bm.append((x, y, rng.uniform(10, 18), 4))
        if rng.random() < 0.7:
            bd.append((x, rng.uniform(670, 730), rng.uniform(18, 32), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bd, rng), P['gr_d'])
    for x in (260, 820, 2980):  # low flowering clumps cut by the bottom edge
        bush(s, x, 744, rng.uniform(150, 220), rng.uniform(46, 62), rng, P, 1 if x < 1600 else -1,
             flowers=rng.choice([P['bl_m'], '#fff4e8']))
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(24, 70)):
        if LAKE_LAND_L < x < LAKE_LAND_R:
            continue
        fl.append((x, rng.choice([rng.uniform(top(x) + 8, ptop(x) - 6), rng.uniform(pbot(x) + 8, 712)]),
                   rng.uniform(1.8, 3.2)))
    flower_dots(s, fl[::2], '#f6a4c8', '#fff0f4')
    flower_dots(s, fl[1::2], '#fff4e8', '#ffd98a')
    # lily pads with glowing lotus near the banks (sit on the water surface)
    for x, y, r in ((1420, 680, 26), (1470, 700, 18), (1395, 706, 14), (2400, 690, 24), (2350, 708, 16)):
        s.ellipse(x, y, r, r * 0.32, '#4f7d62')
        s.ellipse(x - r * 0.1, y - r * 0.05, r * 0.8, r * 0.22, '#79a472')
    for x, y in ((1430, 676), (2395, 686)):
        s.circle(x, y - 6, 26, glow_grad(s, '#ffe6f0', 0.8))
        s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - 8), f(y - 2), f(x - 4), f(y - 16), f(x), f(y - 18),
                                                   f(x + 4), f(y - 16), f(x + 8), f(y - 2)), '#fbd0e4')
        s.path('M%s %sQ%s %s %s %sZ' % (f(x - 4), f(y - 3), f(x), f(y - 14), f(x + 4), f(y - 3)), '#fff4f8')
    return s


def lake_water():
    W = LAKE_W
    WT = L_WATER_TOP
    s = Svg(W, VH)
    rng = random.Random('lake-water')
    g = s.lin([(0, '#ffe2c4', 0.28), (0.08, '#e6c2d6', 0.4), (0.3, '#a7a3d6', 0.55), (0.7, '#6f78b8', 0.72),
               (1, '#4f5a9c', 0.86)], 0, WT, 0, VH, user=True)
    s.rect(0, WT, W, VH - WT, g)
    # bright line where the far shore meets the water
    s.rect(0, WT, W, 2, '#fff2dc', 0.7)
    s.rect(0, WT + 2, W, 5, '#fff2dc', 0.22)
    # horizontal shimmer strokes: thin and dense near the horizon, longer and wider near the viewer
    d_l, d_d = [], []
    for _ in range(420):
        t = rng.random() ** 1.6
        y = WT + 6 + t * (VH - WT - 6)
        x = rng.uniform(0, W)
        ln = 10 + t * rng.uniform(40, 160)
        th = 0.6 + t * 2.4
        dd = 'M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - ln / 2), f(y), f(x), f(y - th), f(x + ln / 2), f(y),
                                                f(x), f(y + th * 0.6), f(x - ln / 2), f(y))
        (d_l if rng.random() < 0.6 else d_d).append(dd)
    s.path(''.join(d_l), '#fff4e4', 0.28)
    s.path(''.join(d_d), '#39427e', 0.18)
    return s


def lake_fore():
    W = layer_w(LAKE_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('lake-fore')
    P = toward(L_PAL, L_SHADOW, 0.2)
    bl = s.blur(2.4)
    # one blossom branch dipping in at the start, one at the far bank
    for lx, side in ((160, -1), (3520, 1)):
        fore_branch(s, lx, side, rng, P, 400, bl)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(300, 600)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(716, 740), rng.uniform(34, 70), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    s.close()
    return s
