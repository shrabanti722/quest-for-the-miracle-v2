# World 5 - The Silent Sky (v2.1: the richest cosmic-day sky, nothing built, 2000 px).
#
# Executed inside tools/gen-art.py's namespace (every helper there is a global here).
# Defines build_sky() -> (layers, layout).
#
# A high grassy plateau with white flowers, boulders and tall rounded rock pillars (the
# forest's, met again near the end of the journey) under the richest sky of the game:
# cosmic_sky(accent='sky') - the deepest blue with almost no band, a broad Milky Way and
# many more stars. Cosmic day, not night: the land stays lit - pale grass, flowers and
# rocks take the starlight-blue sky from above and a faint warm horizon from the east
# (sun = 1), where the final tree will appear on a far knoll. Below the plateau lies a
# valley of luminous cloud. Nothing built anywhere (rule 4): the overlooks are flat rocks.
#
# Everything very far away (stars, Milky Way, the far range and the knoll where the final
# tree appears) lives in the fixed sky layer, so the journey constellation, the warm star
# and the horizon tree (drawn by SkyScene) stay aligned with it.
#
# Open sky for the constellation (sky-layer x 130-975, y < ~400): every tall land shape
# stays clear of it while the traveller stands at the central overlook (camera D ~300-420)
# and near the exit (D = 720, where the small version plays), and clear of the far knoll
# (sky x ~880-1040) at every camera position. So the tall pillars frame the west (left)
# and the far east only; the middle of each layer stays low.
#
# Walk (world x, 150 px/s):
#      150  spawn (the valley's last fog thins)
#      520  a small overlook (a low flat rock): pausing brings a shooting star    ~2.5 s
#      960  the central overlook (a broad flat rock): the sky event              ~3 s
#     1420  a second small overlook                                              ~3 s
#     1560  walked past without stopping: the small sky event (SkyScene)
#     1900  exit: the trail goes on east, down toward the clearing                ~3 s

exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())

SKY_W = 2000
S_H = 448                 # horizon in the sky layer (the far range's foot)
S_TREE = (962, 446)       # the final tree's foot on the far knoll (sky-layer coords)
S_STAR = (962, 380)       # the warm star at the end of the constellation
S_OVERLOOK = 960          # the central overlook (a broad flat rock), world x
S_OVERLOOK_Y = 562
S_SMALL = (520, 1420)     # small overlooks (a low flat rock each)
S_SMALL_Y = 560
S_EXIT = 1900
S_HAZE = '#ecd8ea'        # luminous lavender-ivory air near the horizon
S_HAZE_FAR = '#dccaee'    # the far land sinks into a cooler lilac glow
S_SHADOW = '#2e2a62'      # cool violet shade (vignette tint, shadows)
S_RIM = '#ffd8c0'         # faint warm rim light from the east horizon
S_WARM = '#ffd0b0'        # the faint warm horizon glow
S_PAL = {
    # cosmic day under the deepest sky: pale, cool-fresh greens, pale stone, white flowers
    'trunk': '#4a3446', 'trunk_l': '#c88c80',
    'leaf_dd': '#1f4a58', 'leaf_d': '#2a6668', 'leaf_m': '#3c8c7a', 'leaf_l': '#78c092', 'leaf_h': '#e0f0c0',
    'bl_dd': '#7a4a96', 'bl_d': '#a26ab4', 'bl_m': '#cc98d4', 'bl_l': '#ecc4e8', 'bl_h': '#fff0f6',
    'rock_dd': '#5c5498', 'rock_d': '#8078ba', 'rock_m': '#dcc2d6', 'rock_l': '#fae8ec', 'moss': '#86c290',
    'gr_dd': '#2a5c66', 'gr_d': '#367a72', 'gr_m': '#54a684', 'gr_l': '#92d09a', 'gr_h': '#e4f2c0',
    'path_d': '#c4a4b0', 'path_m': '#e8d2d0', 'path_l': '#fcefe6',
    'shadow': S_SHADOW,
}
# rock pillars: cool lavender shade (the deep sky), pale rose light (the faint warm east)
S_ROCK_NEAR = {'rock_dd': '#6a60aa', 'rock_d': '#8a80c4', 'rock_m': '#ecc6d0', 'rock_l': '#ffe8e4'}
S_ROCK_MID = {'rock_dd': '#7a70b6', 'rock_d': '#988ecc', 'rock_m': '#ecccd8', 'rock_l': '#fde8ea'}
S_ROCK_FAR = {'rock_dd': '#958ac8', 'rock_d': '#aa9fd6', 'rock_m': '#ead4e4', 'rock_l': '#faeef2'}


def with_rock(P, R):
    out = dict(P)
    out.update(R)
    return out


def rock(svg, x, base, w, h, rng, P, sun=1, rim=S_RIM, rim_a=0.5, moss=True):
    """A rounded boulder: lavender shade, a pale lit east shoulder, a warm rim, a little moss."""
    svg.ellipse(x - sun * w * 0.15, base + 1, w * 0.66, max(2, h * 0.16), P['shadow'], 0.3)
    pts = blob_pts(x, base - h * 0.48, w / 2, h / 2, rng, 10, 0.1)
    pts = [(px, min(py, base + 2)) for px, py in pts]
    svg.path(smooth_closed(pts), P['rock_d'])
    lit = blob_pts(x + sun * w * 0.14, base - h * 0.58, w * 0.32, h * 0.32, rng, 8, 0.12)
    svg.path(smooth_closed(lit), P['rock_m'], 0.9)
    svg.path(blob(x + sun * w * 0.2, base - h * 0.82, w * 0.15, h * 0.09, rng, 7, 0.1), P['rock_l'], 0.7)
    cx, cy = x, base - h * 0.48
    arc = sorted([p for p in pts if p[1] < cy + h * 0.1 and (p[0] - cx) * sun > -w * 0.1],
                 key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
    if len(arc) >= 3:
        sp_stroke(svg, smooth_open(arc), rim, max(1.0, w * 0.025), rim_a)
    if moss and 'moss' in P:
        svg.path(scallop(x - sun * w * 0.08, base - h * 0.92, w * 0.24, h * 0.08, rng, 10, 0.25), P['moss'], 0.75)


def flat_rock(svg, x, base, w, h, rng, P, sun=1):
    """A low, naturally flat slab of rock to stand or sit on (the overlooks)."""
    svg.ellipse(x - sun * w * 0.05, base + 3, w * 0.62, max(3, h * 0.45), P['shadow'], 0.3)
    pts = [(x - w / 2, base), (x - w * 0.46, base - h * 0.75), (x - w * 0.2, base - h), (x + w * 0.25, base - h * 0.98),
           (x + w * 0.5, base - h * 0.62), (x + w * 0.46, base + 1)]
    svg.path(smooth_closed(pts, 0.6), P['rock_d'])
    top = [(x - w * 0.42, base - h * 0.72), (x - w * 0.18, base - h * 0.98), (x + w * 0.24, base - h * 0.96),
           (x + w * 0.45, base - h * 0.62), (x + w * 0.1, base - h * 0.52), (x - w * 0.3, base - h * 0.55)]
    svg.path(smooth_closed(top, 0.7), P['rock_m'], 0.95)
    svg.path(blob(x + w * 0.12, base - h * 0.8, w * 0.16, h * 0.12, rng, 7, 0.1), P['rock_l'], 0.6)
    # weathered cracks and a little moss at the foot
    d = []
    for _ in range(2):
        cx = x + rng.uniform(-0.3, 0.2) * w
        d.append('M%s %sq%s %s %s %s' % (f(cx), f(base - h * 0.7), f(rng.uniform(-4, 4)), f(h * 0.3), f(rng.uniform(-3, 5)), f(h * 0.62)))
    sp_stroke(svg, ''.join(d), P['rock_dd'], 1.4, 0.45)
    sp_stroke(svg, smooth_open(top[1:4]), S_RIM, 1.4, 0.6)
    svg.path(scallop(x - w * 0.36, base - h * 0.12, w * 0.12, h * 0.16, rng, 9, 0.25), P['moss'], 0.7)


def cloud_bank(svg, x0, x1, y, w0, w1, h0, h1, depth, rng, lit, mid, shade, crest=None, crest_a=0.5, op=1.0):
    """One row of a cloud sea seen at a grazing angle: billows lit on top, shade below."""
    pts = []
    crests = []
    x = x0 - rng.uniform(0, w1)
    while x < x1 + w1:
        w = rng.uniform(w0, w1)
        h = rng.uniform(h0, h1)
        n = max(3, int(w / 26))
        for i in range(n):
            u = i / n
            pts.append((x + w * u, y - h * math.sin(math.pi * u) ** 0.75))
        crests.append((x + w * 0.5, y - h, w, h))
        x += w * rng.uniform(0.82, 1.0)
    pts.append((x, y))
    hm = h1 * 1.1
    g = svg.lin([(0, lit), (0.3, mid), (1, shade)], 0, y - hm, 0, y + depth, user=True)
    d = 'M%s %s L%s %s' % (f(pts[0][0]), f(y + depth), f(pts[0][0]), f(pts[0][1])) + \
        smooth_open(pts, move=False) + 'L%s %s Z' % (f(x), f(y + depth))
    svg.path(d, g, op)
    if crest:
        gl = puff_grad(svg, crest, crest_a)
        for cx, cy, w, h in crests:
            svg.ellipse(cx + w * 0.08, cy + h * 0.45, w * 0.36, h * 0.55, gl)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def s_sky():
    s, cosmic = cosmic_sky(
        accent='sky', horizon=S_H, band=190, sun=None,
        milky={'x0': 120, 'y0': -100, 'x1': 1420, 'y1': 330, 'width': 260, 'strength': 1.7},
        clouds={'high': [(1130, 150, 240)],
                'low': [(230, 422, 380, 34), (690, 436, 240, 22), (1210, 418, 300, 32)]},
        stars=2.0, seed='sky-sky', twinklers=48)
    rng = random.Random('sky-range')
    nz = Noise('sky-range-n')
    H = S_H
    kx, ky = S_TREE
    # the faint warm horizon in the east, where the final tree will stand
    s.ellipse(kx + 30, H - 8, 640, 100, glow_grad(s, S_WARM, 0.55))
    s.ellipse(kx + 10, H - 3, 260, 24, glow_grad(s, '#fff2e2', 0.55))
    # the far range on the horizon: hazy lilac, its east faces catching the warm glow
    peaks = [(60, 62, 230), (300, 42, 210), (560, 66, 250), (740, 26, 130), (1180, 52, 230)]

    def ry(x):
        y = H + 2 - 8 * (0.5 + 0.5 * nz.fbm(x / 90))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 2 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.2 * (0.94 + 0.06 * nz(x / 25)))
        return y
    s.path(ridge_d(0, VW, ry, VH, 8), s.lin([(0, '#a796d0'), (1, '#9a8ccc')], 0, H - 70, 0, H + 10, user=True))
    for px, ph, pw in peaks:
        warm = max(0.25, 1 - abs(px - kx) / 900)
        pts = [(px, ry(px))]
        for i in range(1, 9):
            xx = px + i * pw / 8
            pts.append((xx, ry(xx) + 1))
        pts += [(px + pw * 0.9, H + 8), (px + pw * 0.1, H + 8)]
        s.path(smooth_open(pts) + 'Z', '#f0c4cc', 0.42 * warm)
        sp_stroke(s, smooth_open(pts[:5]), '#ffe0d0', 1.1, 0.35 * warm)
    vband(s, VW, H - 56, H + 6, S_HAZE_FAR, 0, 0.42)
    # the knoll where the tree will stand: a little nearer, warm-rimmed
    s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(kx - 160), f(H + 14), f(kx - 40), f(ky - 6), f(kx), f(ky - 4),
                                                 f(kx + 60), f(ky - 4), f(kx + 180), f(H + 14)), '#9486c6')
    sp_stroke(s, 'M%s %sQ%s %s %s %s' % (f(kx - 40), f(ky - 4), f(kx + 40), f(ky - 6), f(kx + 130), f(ky + 5)),
              '#ffd8c4', 1.3, 0.6)
    vband(s, VW, H + 2, H + 52, S_HAZE, 0.35, 0.85, extend=VH)
    return s, cosmic


def s_far():
    lw = layer_w(SKY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('sky-far')
    nz = Noise('sky-far-n')
    P = with_rock(toward(S_PAL, S_HAZE_FAR, 0.6), S_ROCK_FAR)
    # west: hazy hills with a few far rock pillars (x <= ~150: clear of the constellation)
    hills = [(30, 76, 220), (250, 40, 200)]

    def hy(x):
        y = 486
        for px, ph, pw in hills:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 486 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.1 * (0.95 + 0.05 * nz(x / 30)))
        return y
    for x, w, h in ((-10, 90, 210), (64, 70, 150), (128, 44, 96)):
        pillar(s, x, 470, w, h, rng, P, 1, lod=0.3, shoulder=False)
    # east, beyond the knoll: two far pillars (x >= ~1150)
    for x, w, h in ((1200, 60, 130), (1290, 96, 190), (1360, 60, 120)):
        pillar(s, x, 476, w, h, rng, P, 1, lod=0.3, shoulder=False)
    s.path(ridge_d(0, 520, hy, 560, 12), s.lin([(0, mix(P['gr_l'], S_HAZE_FAR, 0.3)), (1, mix(P['gr_m'], S_HAZE_FAR, 0.2))],
                                              0, 400, 0, 520, user=True))
    sp_stroke(s, smooth_open([(x, hy(x) + 1) for x in range(20, 470, 12)]), '#fff0f0', 1.2, 0.35)
    vband(s, lw, 300, 486, S_HAZE_FAR, 0, 0.42)
    # the valley of luminous cloud below the plateau, warmest in the east
    s.rect(0, 474, lw, VH - 474, s.lin([(0, '#f4e6f2'), (0.25, '#d8c8ec'), (1, '#b4a6dc')], 0, 474, 0, VH, user=True))
    for i, (y, a) in enumerate(((478, 0.9), (494, 0.95), (516, 1.0), (548, 1.0))):
        k = i / 3
        cloud_bank(s, -20, lw + 20, y, 80 + 100 * k, 160 + 160 * k, 4 + 6 * k, 9 + 10 * k, 60 + 80 * k, rng,
                   mix('#fbf0f6', '#f2e2f0', k), mix('#ddd0ee', '#c4b6e4', k), mix('#beb0e2', '#a698d6', k),
                   '#fff8fa', 0.3 + 0.15 * k, a)
    s.ellipse(lw - 300, 486, 560, 34, glow_grad(s, '#ffe2d2', 0.4))
    return s


def s_mid():
    lw = layer_w(SKY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('sky-mid')
    nz = Noise('sky-mid-n')
    P = with_rock(toward(S_PAL, S_HAZE, 0.4), S_ROCK_MID)
    PT = toward(S_PAL, S_HAZE, 0.34)
    pine = lambda sz: (lambda px, py: pine_tree(s, px, py + 6, sz, rng, PT, 1, lod=0.45))
    # west: a cluster of tall rounded pillars (right edge <= ~225)
    for x, w, h, cap in ((-30, 170, 340, 70), (88, 120, 250, 0), (178, 70, 150, 46)):
        pillar(s, x, 486, w, h, rng, P, 1, lod=0.7, cap=pine(cap) if cap else None, shoulder=False)
    # east, beyond the knoll (x >= ~1300): a second group
    for x, w, h, cap in ((1352, 90, 190, 0), (1450, 160, 300, 64), (1540, 110, 220, 0)):
        pillar(s, x, 490, w, h, rng, P, 1, lod=0.7, cap=pine(cap) if cap else None, shoulder=False)
    # low hills rising out of the cloud, with small groves (kept low: tops below ~430)
    hy = lambda x: 506 - 16 * (0.5 + 0.5 * nz.fbm(x / 160 + 4)) - 20 * math.exp(-((x - 640) / 200) ** 2) \
        - 30 * math.exp(-((x - 120) / 160) ** 2)
    s.path(ridge_d(-20, lw + 20, hy, VH, 18),
           s.lin([(0, mix(PT['gr_l'], S_HAZE, 0.3)), (0.4, mix(PT['gr_m'], S_HAZE, 0.15)), (1, PT['gr_d'])], 0, 470, 0, 560, user=True))
    sp_stroke(s, smooth_open([(x, hy(x) + 1) for x in range(260, 1300, 16)]), '#fff2ec', 1.2, 0.3)
    for x in (300, 330, 352, 600, 628, 1080, 1104, 1240):
        pine_tree(s, x, hy(x) + 4, rng.uniform(36, 54), rng, PT, 1, lod=0.4)
    for x in (470, 800, 960, 1180):
        rock(s, x, hy(x) + 6, rng.uniform(30, 48), rng.uniform(14, 22), rng, P, 1, rim_a=0.35, moss=False)
    vband(s, lw, 330, 540, S_HAZE, 0, 0.36, extend=VH)
    return s


def s_near():
    lw = layer_w(SKY_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('sky-near')
    nz = Noise('sky-near-n')
    P = with_rock(toward(S_PAL, S_HAZE, 0.14), S_ROCK_NEAR)

    def rim(x):
        y = 500 - 8 * (0.5 + 0.5 * nz.fbm(x / 240))
        y -= 56 * math.exp(-((x - 120) / 240) ** 2)        # the west rise under the tall pillars
        if x > lw - 360:
            y += (x - (lw - 360)) * 0.08                    # easing down toward the descent
        return y
    # west: tall rounded pillars (right edge <= ~330)
    # (the first stays below the chapter title at the top left)
    for x, w, h, cap in ((30, 190, 370, 0), (190, 130, 310, 92), (286, 64, 140, 0)):
        pillar(s, x, rim(x) + 30, w, h, rng, P, 1, lod=1.0, shoulder=False,
               cap=(lambda px, py, c=cap: pine_tree(s, px, py + 8, c, rng, P, 1, lod=0.8)) if cap else None)
    # far east, framing the way down (x >= ~1580)
    for x, w, h in ((1640, 150, 340), (1745, 110, 250)):
        pillar(s, x, rim(x) + 30, w, h, rng, P, 1, lod=1.0, shoulder=False)
    s.path(ridge_d(-20, lw + 20, rim, VH, 20),
           s.lin([(0, mix(P['gr_l'], S_HAZE, 0.3)), (0.12, P['gr_l']), (0.5, P['gr_m']), (1, P['gr_d'])], 0, 440, 0, 600, user=True))
    sp_stroke(s, smooth_open([(x, rim(x) + 1) for x in range(300, lw, 20)]), '#fff4ea', 1.3, 0.35)
    # a few low pines on the west rise (tops below ~300)
    for x, h in ((360, 96), (412, 70)):
        pine_tree(s, x, rim(x) + 6, h, rng, P, 1, lod=0.8)
    # boulders, low outcrops and white flowers along the rim (the middle stays low)
    for x, w, h in ((470, 56, 26), (520, 30, 16), (760, 44, 20), (1080, 70, 28), (1300, 40, 18), (1500, 60, 24)):
        rock(s, x, rim(x) + 6, w, h, rng, P, 1)
    fl = [(x, rim(x) + rng.uniform(3, 14), rng.uniform(1.0, 1.8)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(5, 16))]
    daisies(s, fl, '#f6f2ee', '#e8c460', 0.8)
    items = [(x, rim(x) + rng.uniform(2, 10), rng.uniform(5, 9), 3) for x in place_along(rng, 0, lw, lambda x: rng.uniform(14, 34))]
    s.path(tufts_d(items, rng), P['gr_h'], 0.4)
    vband(s, lw, 430, 520, S_HAZE, 0, 0.2)
    return s


def sky_ground():
    W = SKY_W
    s = Svg(W, VH)
    rng = random.Random('sky-ground')
    nz = Noise('sky-ground-n')
    P = S_PAL
    top = lambda x: 520 - 7 * nz.fbm(x / 210)
    ground_base(s, W, top, P, S_HAZE)
    # broad light and soft cool shade (starlight from above, a faint warmth from the east)
    shd = glow_grad(s, '#3d3a8a', 0.24)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(300, 460)):
        s.ellipse(x, rng.uniform(640, 700), rng.uniform(200, 320), rng.uniform(26, 44), shd)
    sunp = glow_grad(s, '#fff0e6', 0.4)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(240, 380)):
        s.ellipse(x, rng.uniform(540, 600), rng.uniform(120, 240), rng.uniform(12, 24), sunp)
    # the trail: a faint trodden way along the plateau, toward the east
    ptop, pbot = path_edges(nz, W, 584, 610, 6)
    xs = list(range(-20, W + 40, 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.0), (0.05, P['path_m'], 0.6), (0.9, P['path_m'], 0.6), (1, P['path_l'], 0.7)],
               -20, 0, W + 40, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    s.path(smooth_open([(x, ptop(x) + 2) for x in xs]) + 'L' + smooth_open([(x, ptop(x) + 6) for x in reversed(xs)])[1:] + 'Z',
           P['path_l'], 0.3)
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(50, 130)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(2.5, 5.5), rng.uniform(1.4, 2.6)))
    ellipses(s, [(a, b + 1, c, d) for a, b, c, d in peb], P['path_d'], 0.7)
    ellipses(s, [(a - 1, b, c * 0.7, d * 0.6) for a, b, c, d in peb], P['path_l'], 0.8)
    # back-edge boulders (none right behind the overlooks)
    things = []
    for x, w, h in ((250, 64, 30), (380, 40, 18), (700, 70, 32), (820, 36, 16), (1180, 58, 26), (1290, 44, 20),
                    (1640, 76, 34), (1760, 48, 22), (1960, 60, 28)):
        things.append((top(x) + 22, x, w, h))
    things.sort()
    for y, x, w, h in things:
        rock(s, x, y, w, h, rng, P, 1)
    # a few low flowering bushes at the back edge (pale lilac and white blossoms)
    for x, w, h, fl in ((300, 90, 34, '#fff6fb'), (640, 70, 28, '#e6d6f8'), (1110, 96, 36, '#fff6fb'), (1560, 80, 30, '#e6d6f8'),
                        (1840, 110, 40, '#fff6fb')):
        bush(s, x, top(x) + 18, w, h, rng, toward(P, S_HAZE, 0.06), 1, flowers=fl)
    # the central overlook: a broad flat rock at the back of the trail, flowers around it
    flat_rock(s, S_OVERLOOK, S_OVERLOOK_Y, 124, 18, rng, P)
    rock(s, S_OVERLOOK - 98, S_OVERLOOK_Y - 12, 32, 16, rng, P, 1)
    # small overlooks: a low flat rock each, a boulder leaning beside it
    for x in S_SMALL:
        flat_rock(s, x, S_SMALL_Y, 80, 14, rng, P)
        rock(s, x + 56, S_SMALL_Y - 6, 26, 14, rng, P, 1)
    # grass: lit tips along the back, texture mid-plateau, dark clumps in front
    bl, bm, bd, bh = [], [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(12, 30)):
        bl.append((x, top(x) + rng.uniform(3, 20), rng.uniform(7, 13), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(12, 30)):
        y = rng.uniform(545, 668)
        if ptop(x) - 4 < y < pbot(x) + 4:
            y = rng.choice([ptop(x) - 3, pbot(x) + 7])
        k = (y - 545) / 123
        bm.append((x, y, rng.uniform(8, 14) * (0.8 + 0.5 * k), 4))
        if rng.random() < 0.55:
            bh.append((x + rng.uniform(-6, 6), y - 2, rng.uniform(7, 12) * (0.8 + 0.5 * k), 2))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 32)):
        bd.append((x, rng.uniform(665, 732), rng.uniform(16, 30), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.55)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bh, rng), P['gr_h'], 0.45)
    s.path(tufts_d(bd, rng), P['gr_d'])
    # flowers: drifts of white daisies (denser around the overlooks), pale lavender, a few pinks
    fl, lv, pk = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(6, 20)):
        y = rng.uniform(top(x) + 8, 712)
        if ptop(x) < y < pbot(x):
            continue
        k = (y - 520) / 190
        r = (1.3 + 2.6 * k) * rng.uniform(0.8, 1.2)
        c = rng.random()
        if c < 0.78:
            fl.append((x, y, r))
        elif c < 0.9:
            lv.append((x, y, r * 6))
        else:
            pk.append((x, y, r * 0.8))
    for cx in (S_OVERLOOK, ) + S_SMALL:
        for _ in range(46):
            x = cx + rng.gauss(0, 90)
            y = rng.uniform(548, 580) if rng.random() < 0.6 else rng.uniform(616, 700)
            k = (y - 520) / 190
            fl.append((x, y, (1.4 + 2.6 * k) * rng.uniform(0.8, 1.2)))
    stems(s, [(x, y, r * 3) for x, y, r in fl if r > 2.4], P['gr_m'], 0.8)
    lavender(s, sorted(lv, key=lambda t: t[1]), '#a68ad8', '#dccaf6', P['gr_d'])
    small_flowers(s, pk, '#f4a6cc', '#ffe6f2')
    daisies(s, fl, '#fbf8f2', '#efc65a')
    # dew catching the faint warm light
    dew = glow_grad(s, '#fff0dc', 0.6)
    for x in place_along(rng, 200, W, lambda x: rng.uniform(300, 520)):
        y = rng.uniform(560, 690)
        s.circle(x, y, 9, dew)
        s.circle(x, y, 1.4, '#fffaf0')
    # front boulders, half cut by the frame
    for x, w, h in ((120, 220, 92), (760, 130, 50), (1240, 240, 90), (1880, 160, 60)):
        rock(s, x, 766, w, h, rng, toward(P, S_SHADOW, 0.12), 1, rim_a=0.45)
    # the way on: the trail brightens into a soft glow at the edge of the plateau
    s.circle(S_EXIT + 90, 556, 280, glow_grad(s, '#fff0e6', 0.6))
    return s


def sky_fore():
    W = layer_w(SKY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('sky-fore')
    P = toward(toward(S_PAL, S_SHADOW, 0.14), '#b8a6e0', 0.08)
    s.open('filter="%s"' % s.blur(2.0))
    items = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(320, 620)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(718, 742), rng.uniform(30, 64), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 300, W, lambda x: rng.uniform(900, 1500)):
        rock(s, x, 772, rng.uniform(160, 230), rng.uniform(64, 84), rng, with_rock(P, S_ROCK_NEAR), 1, rim_a=0.3, moss=False)
    fl = []
    for x in place_along(rng, 60, W, lambda x: rng.uniform(40, 120)):
        fl.append((x, rng.uniform(690, 716), rng.uniform(3.2, 4.6)))
    stems(s, [(x, y, 26) for x, y, r in fl], P['gr_d'], 0.9)
    daisies(s, fl, mix('#fbf8f2', S_SHADOW, 0.12), '#d8a848')
    s.close()
    return s


def horizon_tree():
    """The final tree, far away on the knoll (sky/horizon-tree.svg, 160 x 110, foot at
    (80, 108)): the clearing's great tree in miniature - a broad trunk, a wide crown with
    one long limb sweeping east. Hazy lilac like the far land, its east side and rim lit
    by the faint warm horizon (a far shape, not a dark silhouette). Drawn by SkyScene."""
    s = Svg(160, 110)
    rng = random.Random('sky-htree')
    s.ellipse(84, 58, 78, 50, glow_grad(s, '#ffdcc0', 0.42))
    trunk, trunk_l = '#6c5c9c', '#e8bcbc'
    body = [(70, 109), (73, 92), (75, 74), (70, 62), (64, 56), (72, 58), (78, 64), (84, 56), (96, 50), (88, 60),
            (85, 74), (87, 92), (91, 109)]
    s.path(smooth_closed(body, 0.5), trunk)
    s.path(poly([(84, 76), (88, 74), (89, 106), (85, 106)]), trunk_l, 0.45)
    s.path(smooth_closed(taper([(88, 56), (108, 48), (128, 46), (146, 50)], 5, 1.6), 0.8), trunk)
    s.path(smooth_closed(taper([(70, 60), (56, 52), (40, 50)], 4.5, 1.4), 0.8), trunk)
    cl = []
    for i in range(22):
        t = i / 21
        x = 26 + t * 124
        y = 36 + 6 * math.sin(t * 3.1) - 20 * (1 - abs(2 * t - 0.5)) + rng.uniform(-3, 3)
        cl.append((x, y, rng.uniform(9, 14) * (1.15 - 0.4 * t)))
    for cx, cy, r in cl:
        s.circle(cx, cy, r, '#7a6aa8')
    for cx, cy, r in cl:
        s.circle(cx - r * 0.2, cy + r * 0.3, r * 0.7, '#6a5c9c', 0.8)
    for cx, cy, r in cl:
        if cx > 60:
            s.circle(cx + r * 0.3, cy - r * 0.35, r * 0.5, '#f0c2c0', 0.45)
    sp_stroke(s, smooth_open([(70, 22), (100, 18), (130, 26), (150, 40)]), '#ffdcb8', 1.2, 0.65)
    return s


def build_sky():
    W = SKY_W
    sky, cosmic = s_sky()
    out = {
        'sky': sky,
        'far': s_far(),
        'mid': s_mid(),
        'near': s_near(),
        'ground': sky_ground(),
        'fore': sky_fore(),
    }
    G = f.__globals__          # f() reads gen-art's own DEC
    G['DEC'] = 1
    horizon_tree().save(os.path.join('sky', 'horizon-tree.svg'))
    G['DEC'] = 0
    layout = {
        'world': 'sky', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 150, 'y': 600}, 'exit': {'x': S_EXIT},
        'tint': {'ambient': '#f6e6ee', 'shadow': S_SHADOW},
        'points': {
            'overlook': {'x': S_OVERLOOK, 'y': S_OVERLOOK_Y},
            'smallOverlooks': [{'x': x, 'y': S_SMALL_Y} for x in S_SMALL],
            'warmStar': {'x': S_STAR[0], 'y': S_STAR[1]},
            'tree': {'x': S_TREE[0], 'y': S_TREE[1]},
            'horizonY': S_H,
        },
        'cosmic': cosmic,
    }
    return out, layout
