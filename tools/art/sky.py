# World 5 - The Silent Sky (v2.2: the cliff; the richest cosmic-day sky, nothing built, 1500 px).
#
# Executed inside tools/gen-art.py's namespace (every helper there is a global here).
# Defines build_sky() -> (layers, layout).
#
# v2.2 (docs/CHANGES-v2.2.md point 4): v1 had a cliff. The traveller arrives a few steps from
# it: a short high grassy plateau with white flowers and boulders that simply ENDS at a cliff
# (a broken rocky lip running back in perspective, the rock face falling away into a sea of
# luminous cloud far below). Past the lip there is only air and the deepest sky of the journey:
# cosmic_sky(accent='sky') - the deepest blue with almost no band, the Milky Way kept to the
# upper left so the open sky past the cliff (where the journey constellation draws itself) is
# dark and clear. Cosmic day, not night: the land stays lit - pale grass and flowers take the
# starlight-blue sky from above and a faint warm horizon from the east. Tall rounded rock
# pillars (the forest's) frame the west only. Nothing built anywhere (rule 4).
#
# Everything very far away (stars, Milky Way, the far range) lives in the fixed sky layer, so
# the journey constellation and the warm star (drawn by SkyScene) stay aligned with it.
#
# Walk (world x, 150 px/s):
#      560  spawn (the valley's last mist thins)
#      800  the older traveller sits a little way back from the edge, gazing up
#      ~925 the edge: the walk stops a step before the lip (S_LIP)        ~2.5 s
# The camera's design window D runs 0..220 (it is 220 at the edge).

exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())

SKY_W = 1500
S_H = 452                 # horizon in the sky layer (the cloud sea's far edge)
S_LIP = (984, 520, 896, 720)   # the plateau's lip: back (x, y) -> front (x, y), world px
S_SPAWN = 560
S_NPC = (800, 566)        # the older traveller, sitting at the back of the trail, gazing up
S_EDGE_PAD = 24           # the walk stops this far before the lip
S_BAND = (562, 632)
S_D_END = SKY_W - 1280    # the design window's left edge at the cliff (220)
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


def lip_x(y):
    """The lip's x at screen-depth y (it runs back in perspective from the front to the back)."""
    xb, yb, xf, yf = S_LIP
    return xb + (xf - xb) * (y - yb) / (yf - yb)


def lip_inv(x):
    """For a ground x, the y below which the plateau is gone (large left of the lip)."""
    xb, yb, xf, yf = S_LIP
    if x <= xf:
        return 9999
    if x >= xb:
        return yb
    return yb + (xb - x) / (xb - xf) * (yf - yb)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def s_sky():
    # the Milky Way stays upper left; the open sky past the cliff (upper right) is deep and clear
    s, cosmic = cosmic_sky(
        accent='sky', horizon=S_H, band=170, sun=None,
        milky={'x0': -90, 'y0': 420, 'x1': 760, 'y1': -90, 'width': 250, 'strength': 1.6},
        clouds={'high': [(320, 140, 240)], 'low': [(190, 430, 360, 28), (1130, 436, 300, 24)]},
        stars=1.6, seed='sky-cliff', twinklers=48)
    nz = Noise('sky-range-n')
    H = S_H
    # the faint warm horizon in the east, far out past the cliff
    s.ellipse(1060, H - 6, 640, 92, glow_grad(s, S_WARM, 0.5))
    s.ellipse(1030, H - 2, 300, 22, glow_grad(s, '#fff2e2', 0.5))
    # the far range on the horizon: low, hazy lilac, its east faces catching the warm glow
    peaks = [(70, 50, 220), (330, 32, 200), (610, 40, 230), (1240, 26, 200)]

    def ry(x):
        y = H + 2 - 6 * (0.5 + 0.5 * nz.fbm(x / 90))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 2 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.2 * (0.94 + 0.06 * nz(x / 25)))
        return y
    s.path(ridge_d(0, VW, ry, VH, 8), s.lin([(0, '#a796d0'), (1, '#9a8ccc')], 0, H - 60, 0, H + 10, user=True))
    for px, ph, pw in peaks:
        warm = max(0.25, 1 - abs(px - 1040) / 900)
        pts = [(px, ry(px))]
        for i in range(1, 9):
            xx = px + i * pw / 8
            pts.append((xx, ry(xx) + 1))
        pts += [(px + pw * 0.9, H + 8), (px + pw * 0.1, H + 8)]
        s.path(smooth_open(pts) + 'Z', '#f0c4cc', 0.42 * warm)
        sp_stroke(s, smooth_open(pts[:5]), '#ffe0d0', 1.1, 0.35 * warm)
    vband(s, VW, H - 50, H + 6, S_HAZE_FAR, 0, 0.42)
    vband(s, VW, H + 2, H + 52, S_HAZE, 0.35, 0.85, extend=VH)
    return s, cosmic


def s_far():
    lw = layer_w(SKY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('sky-far2')
    P = with_rock(toward(S_PAL, S_HAZE_FAR, 0.6), S_ROCK_FAR)
    # far pillars rising from the cloud: a group in the west, one far out in the east
    for x, w, h in ((-10, 90, 200), (66, 66, 140), (130, 42, 92), (1262, 54, 104)):
        pillar(s, x, 478, w, h, rng, P, 1, lod=0.3, shoulder=False)
    # the sea of luminous cloud far below, out to the horizon (warmest in the east)
    s.rect(0, 464, lw, VH - 464, s.lin([(0, '#f4e6f2'), (0.25, '#dccbee'), (1, '#b8a8dc')], 0, 464, 0, VH, user=True))
    for i, (y, a) in enumerate(((470, 0.9), (488, 0.95), (512, 1.0), (546, 1.0), (596, 1.0))):
        k = i / 4
        cloud_bank(s, -20, lw + 20, y, 80 + 110 * k, 160 + 180 * k, 4 + 7 * k, 9 + 12 * k, 60 + 90 * k, rng,
                   mix('#fbf0f6', '#f2e2f0', k), mix('#ddd0ee', '#c4b6e4', k), mix('#beb0e2', '#a698d6', k),
                   '#fff8fa', 0.3 + 0.15 * k, a)
    s.ellipse(lw - 280, 478, 560, 34, glow_grad(s, '#ffe2d2', 0.4))
    return s


def s_mid():
    lw = layer_w(SKY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('sky-mid2')
    P = with_rock(toward(S_PAL, S_HAZE, 0.4), S_ROCK_MID)
    PT = toward(S_PAL, S_HAZE, 0.34)
    pine = lambda sz: (lambda px, py: pine_tree(s, px, py + 6, sz, rng, PT, 1, lod=0.45))
    # west: a cluster of tall rounded pillars rising from the cloud (right edge <= ~250)
    for x, w, h, cap in ((-30, 170, 360, 70), (90, 120, 270, 0), (182, 70, 160, 46)):
        pillar(s, x, 560, w, h, rng, P, 1, lod=0.7, cap=pine(cap) if cap else None, shoulder=False)
    # east, far out past the cliff: two low pillars standing in the cloud (tops below ~440)
    for x, w, h in ((1210, 70, 110), (1290, 110, 150)):
        pillar(s, x, 590, w, h, rng, P, 1, lod=0.6, shoulder=False)
    # the cloud sea at this distance: billowing banks, lit on top
    for i, (y, a) in enumerate(((548, 0.85), (590, 0.95), (640, 1.0), (690, 1.0))):
        k = i / 3
        cloud_bank(s, -20, lw + 20, y, 100 + 120 * k, 200 + 200 * k, 8 + 8 * k, 16 + 14 * k, 80 + 90 * k, rng,
                   mix('#fff4f8', '#f6e8f2', k), mix('#e2d6f0', '#cdbfe8', k), mix('#c4b6e6', '#ac9edc', k),
                   '#fffafc', 0.35 + 0.15 * k, a)
    vband(s, lw, 380, 560, S_HAZE, 0, 0.3)
    return s


def s_near():
    sf = 0.7
    lw = layer_w(SKY_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('sky-near2')
    nz = Noise('sky-near2-n')
    P = with_rock(toward(S_PAL, S_HAZE, 0.14), S_ROCK_NEAR)
    end_l = S_LIP[0] - (1 - sf) * S_D_END - 40       # the plateau's back rim ends before the lip (end camera)

    def rim(x):
        y = 500 - 8 * (0.5 + 0.5 * nz.fbm(x / 240))
        y -= 56 * math.exp(-((x - 120) / 240) ** 2)        # the west rise under the tall pillars
        if x > end_l - 80:
            y += (x - (end_l - 80)) ** 1.35 * 0.5           # falls away toward the lip
        return y
    # west: tall rounded pillars (the first stays below the chapter title at the top left)
    for x, w, h, cap in ((30, 190, 370, 0), (190, 130, 310, 92), (286, 64, 140, 0)):
        pillar(s, x, rim(x) + 30, w, h, rng, P, 1, lod=1.0, shoulder=False,
               cap=(lambda px, py, c=cap: pine_tree(s, px, py + 8, c, rng, P, 1, lod=0.8)) if cap else None)
    xs = list(range(-20, int(end_l) + 40, 20))
    pts = [(x, rim(x)) for x in xs]
    d = 'M-20 %s L%s %s' % (f(VH), f(pts[0][0]), f(pts[0][1])) + smooth_open(pts, move=False) + \
        'L%s %s Z' % (f(end_l + 30), f(VH))
    s.path(d, s.lin([(0, mix(P['gr_l'], S_HAZE, 0.3)), (0.12, P['gr_l']), (0.5, P['gr_m']), (1, P['gr_d'])],
                    0, 440, 0, 600, user=True))
    sp_stroke(s, smooth_open([(x, rim(x) + 1) for x in range(300, int(end_l) - 40, 20)]), '#fff4ea', 1.3, 0.35)
    for x, h in ((360, 96), (412, 70)):
        pine_tree(s, x, rim(x) + 6, h, rng, P, 1, lod=0.8)
    for x, w, h in ((470, 56, 26), (520, 30, 16), (700, 44, 20)):
        rock(s, x, rim(x) + 6, w, h, rng, P, 1)
    fl = [(x, rim(x) + rng.uniform(3, 14), rng.uniform(1.0, 1.8)) for x in place_along(rng, 0, end_l - 30, lambda x: rng.uniform(5, 16))]
    daisies(s, fl, '#f6f2ee', '#e8c460', 0.8)
    items = [(x, rim(x) + rng.uniform(2, 10), rng.uniform(5, 9), 3) for x in place_along(rng, 0, end_l - 20, lambda x: rng.uniform(14, 34))]
    s.path(tufts_d(items, rng), P['gr_h'], 0.4)
    vband(s, lw, 430, 520, S_HAZE, 0, 0.2)
    # past the cliff, far below: the nearest cloud, billowing up
    cloud_bank(s, end_l - 60, lw + 20, 680, 160, 300, 20, 36, 90, rng, '#fff6fa', '#e6dcf2', '#c8bae8', '#fffcfd', 0.5, 0.95)
    return s


def sky_ground():
    W = SKY_W
    s = Svg(W, VH)
    rng = random.Random('sky-ground2')
    nz = Noise('sky-ground2-n')
    P = S_PAL
    top = lambda x: 520 - 7 * nz.fbm(x / 210)
    xb, yb, xf, yf = S_LIP
    # the plateau ends at a softly bulging, broken lip running back in perspective (v1's cliff)
    xs = list(range(-20, int(xb) - 20, 30))
    tp = [(x, top(x)) for x in xs] + [(xb - 10, yb + 1)]
    lip = []
    for i in range(1, 17):
        y = yb + (yf + 10 - yb) * i / 16
        t = (y - yb) / (yf - yb)
        lip.append((lip_x(y) + 12 * math.sin(math.pi * min(1, t)) + 7 * nz(y / 31 + 3) + 2.5 * nz(y / 7 + 1), y))
    plat = 'M-20 %s L%s %s' % (f(VH), f(tp[0][0]), f(tp[0][1])) + smooth_open(tp, move=False) + \
        smooth_open([tp[-1]] + lip, move=False) + 'L-20 %s Z' % f(VH)
    # the cliff face below the lip: stacked weathered strata, lavender in shade with a rose light on
    # their upper edges, dissolving into the cloud below
    RK = with_rock(P, S_ROCK_NEAR)
    rx_ = lambda y: xb + 14 + 40 * ((y - yb) / (VH - yb)) ** 1.3 + 6 * nz(y / 17 + 9)
    face = [(xb - 14, yb + 4)] + lip + [(xb + 90, VH + 10)]
    for i in range(10, 0, -1):
        y = yb + 4 + (VH - yb) * i / 10
        face.append((rx_(y), y))
    face.append((xb + 4, yb + 12))
    s.path(smooth_open(face) + 'Z', s.lin([(0, RK['rock_d']), (0.45, mix(RK['rock_d'], S_HAZE, 0.3)),
                                           (1, mix(RK['rock_m'], S_HAZE, 0.75))], 0, yb, 0, VH, user=True))
    y = yb + 10
    k = 0
    while y < VH - 10:
        hgt = rng.uniform(20, 36) * (1 + (y - yb) / 300)
        lx0 = lip_x(y) + 8
        rx0 = rx_(y) - rng.uniform(2, 8)
        lx1 = lip_x(y + hgt) + 6
        rx1 = rx_(y + hgt) - rng.uniform(4, 12)
        slab = [(lx0, y + 3), (lx0 + (rx0 - lx0) * 0.5, y - 1), (rx0, y + 2), (rx1, y + hgt), (lx1, y + hgt)]
        fade = max(0.0, 1 - (y - yb) / (VH - yb)) ** 0.7
        s.path(smooth_closed(slab, 0.5), RK['rock_dd'] if k % 2 == 0 else RK['rock_d'], 0.4 * fade)
        sp_stroke(s, smooth_open([(lx0 + 4, y + 3), (lx0 + (rx0 - lx0) * 0.5, y - 1), (rx0 - 2, y + 2)]),
                  RK['rock_l'], 1.3, 0.42 * fade)
        y += hgt + rng.uniform(2, 6)
        k += 1
    g = s.lin([(0, mix(P['gr_l'], S_HAZE, 0.35)), (0.1, mix(P['gr_l'], S_HAZE, 0.12)), (0.3, P['gr_m']),
               (0.62, P['gr_d']), (1, P['gr_dd'])], 0, 500, 0, 720, user=True)
    s.path(plat, g)
    clip = 'M-20 -10 L%s -10 L%s %s' % (f(xb - 10), f(xb - 10), f(yb + 1)) + \
        smooth_open([(xb - 10, yb + 1)] + lip, move=False) + 'L-20 %s Z' % f(VH + 10)
    s.defs.append('<clipPath id="plat"><path d="%s"/></clipPath>' % clip)
    s.open('clip-path="url(#plat)"')
    # broad light and soft cool shade (starlight from above, a faint warmth from the east)
    shd = glow_grad(s, '#3d3a8a', 0.24)
    for x in place_along(rng, 0, xb, lambda x: rng.uniform(300, 460)):
        s.ellipse(x, rng.uniform(640, 700), rng.uniform(200, 320), rng.uniform(26, 44), shd)
    sunp = glow_grad(s, '#fff0e6', 0.4)
    for x in place_along(rng, 100, xb - 60, lambda x: rng.uniform(240, 380)):
        s.ellipse(x, rng.uniform(540, 600), rng.uniform(120, 240), rng.uniform(12, 24), sunp)
    # the trail: a faint trodden way that simply gives out a few steps before the lip
    ptop, pbot = path_edges(nz, W, 586, 612, 5)
    pe = int(lip_x(600)) - 6
    xs2 = list(range(-20, pe + 1, 30))
    up = [(x, ptop(x)) for x in xs2]
    dn = [(x, pbot(x)) for x in reversed(xs2)]
    gp = s.lin([(0, P['path_m'], 0.0), (0.04, P['path_m'], 0.6), (0.82, P['path_m'], 0.6), (1, P['path_m'], 0)],
               -20, 0, pe, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    peb = []
    for x in place_along(rng, 0, pe - 30, lambda x: rng.uniform(50, 130)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(2.5, 5.5), rng.uniform(1.4, 2.6)))
    ellipses(s, [(a, b + 1, c, d) for a, b, c, d in peb], P['path_d'], 0.7)
    ellipses(s, [(a - 1, b, c * 0.7, d * 0.6) for a, b, c, d in peb], P['path_l'], 0.8)
    # back-edge boulders and low flowering bushes (none right behind the older traveller)
    things = []
    for x, w, h in ((140, 64, 30), (300, 40, 18), (470, 70, 32), (590, 36, 16), (900, 58, 26)):
        things.append((top(x) + 22, x, w, h))
    things.sort()
    for y_, x, w, h in things:
        rock(s, x, y_, w, h, rng, P, 1)
    for x, w, h, fl in ((220, 90, 34, '#fff6fb'), (520, 70, 28, '#e6d6f8'), (640, 96, 36, '#fff6fb')):
        bush(s, x, top(x) + 18, w, h, rng, toward(P, S_HAZE, 0.06), 1, flowers=fl)
    # grass: lit tips along the back, texture mid-plateau, dark clumps in front
    bl, bm, bd, bh = [], [], [], []
    for x in place_along(rng, 0, xb - 20, lambda x: rng.uniform(12, 30)):
        bl.append((x, top(x) + rng.uniform(3, 20), rng.uniform(7, 13), 3))
    for x in place_along(rng, 0, xb - 30, lambda x: rng.uniform(12, 30)):
        y_ = rng.uniform(545, 668)
        if y_ > lip_inv(x) - 6:
            continue
        if ptop(x) - 4 < y_ < pbot(x) + 4 and x < pe:
            y_ = rng.choice([ptop(x) - 3, pbot(x) + 7])
        k = (y_ - 545) / 123
        bm.append((x, y_, rng.uniform(8, 14) * (0.8 + 0.5 * k), 4))
        if rng.random() < 0.55:
            bh.append((x + rng.uniform(-6, 6), y_ - 2, rng.uniform(7, 12) * (0.8 + 0.5 * k), 2))
    for x in place_along(rng, 0, xf - 10, lambda x: rng.uniform(14, 32)):
        y_ = rng.uniform(665, 732)
        if y_ > lip_inv(x) + 4:
            continue
        bd.append((x, y_, rng.uniform(16, 30), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.55)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bh, rng), P['gr_h'], 0.45)
    s.path(tufts_d(bd, rng), P['gr_d'])
    # flowers: drifts of white daisies, pale lavender, a few pinks (thinning toward the lip)
    fl, lv, pk = [], [], []
    for x in place_along(rng, 0, xb - 30, lambda x: rng.uniform(6, 20)):
        y_ = rng.uniform(top(x) + 8, 712)
        if ptop(x) < y_ < pbot(x) and x < pe or y_ > lip_inv(x) - 8:
            continue
        k = (y_ - 520) / 190
        r = (1.3 + 2.6 * k) * rng.uniform(0.8, 1.2)
        c = rng.random()
        if c < 0.78:
            fl.append((x, y_, r))
        elif c < 0.9:
            lv.append((x, y_, r * 6))
        else:
            pk.append((x, y_, r * 0.8))
    stems(s, [(x, y_, r * 3) for x, y_, r in fl if r > 2.4], P['gr_m'], 0.8)
    lavender(s, sorted(lv, key=lambda t: t[1]), '#a68ad8', '#dccaf6', P['gr_d'])
    small_flowers(s, pk, '#f4a6cc', '#ffe6f2')
    daisies(s, fl, '#fbf8f2', '#efc65a')
    dew = glow_grad(s, '#fff0dc', 0.6)
    for x in place_along(rng, 200, xb - 120, lambda x: rng.uniform(300, 520)):
        y_ = rng.uniform(560, 690)
        if y_ > lip_inv(x) - 10:
            continue
        s.circle(x, y_, 9, dew)
        s.circle(x, y_, 1.4, '#fffaf0')
    # a front boulder, half cut by the frame (left)
    rock(s, 120, 766, 220, 92, rng, toward(P, S_SHADOW, 0.12), 1, rim_a=0.45)
    s.close()
    # the lip: overhanging grass, a few loose stones, a fine rim of faint warm light
    over = []
    for x_, y_ in lip[:12]:
        over.append((x_ - 6, y_ + 4, rng.uniform(10, 18), 4))
    s.path(tufts_d(over, rng), P['gr_d'])
    s.path(tufts_d(over[::2], rng), P['gr_h'], 0.5)
    for i in (2, 6):
        x_, y_ = lip[i]
        rock(s, x_ - 22, y_ + 8, rng.uniform(26, 40), rng.uniform(12, 18), rng, P, 1, rim_a=0.4)
    sp_stroke(s, smooth_open([(xb - 140, top(xb - 140) + 1), (xb - 10, yb + 1)] + lip[:11]), S_RIM, 2.0, 0.55)
    # cloud breathing up the cliff from below
    puff = puff_grad(s, '#ece2f6', 0.5)
    for _ in range(14):
        y_ = rng.uniform(610, 760)
        x_ = rng.uniform(lip_x(y_) + 10, W + 40)
        r = rng.uniform(40, 100) * (0.6 + 0.6 * (y_ - 610) / 150)
        s.ellipse(x_, y_, r * 1.9, r * 0.65, puff)
    return s


def sky_fore():
    W = layer_w(SKY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('sky-fore2')
    P = toward(toward(S_PAL, S_SHADOW, 0.14), '#b8a6e0', 0.08)
    end_l = S_LIP[2] + 0.25 * S_D_END - 40           # the lip's front in fore-layer coords (end camera)
    s.open('filter="%s"' % s.blur(2.0))
    items = []
    for x in place_along(rng, 40, end_l, lambda x: rng.uniform(260, 480)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(718, 742), rng.uniform(30, 64), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    rock(s, 380, 772, 200, 74, rng, with_rock(P, S_ROCK_NEAR), 1, rim_a=0.3, moss=False)
    fl = []
    for x in place_along(rng, 60, end_l - 30, lambda x: rng.uniform(40, 120)):
        fl.append((x, rng.uniform(690, 716), rng.uniform(3.2, 4.6)))
    stems(s, [(x, y, 26) for x, y, r in fl], P['gr_d'], 0.9)
    daisies(s, fl, mix('#fbf8f2', S_SHADOW, 0.12), '#d8a848')
    s.close()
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
    stale = os.path.join(OUT, 'sky', 'horizon-tree.svg')
    if os.path.exists(stale):
        os.remove(stale)
    xb, yb, xf, yf = S_LIP
    layout = {
        'world': 'sky', 'width': W, 'height': VH, 'band': list(S_BAND),
        'spawn': {'x': S_SPAWN, 'y': 600}, 'exit': {'x': 99999},
        'tint': {'ambient': '#f6e6ee', 'shadow': S_SHADOW},
        'points': {
            # the plateau's lip (back -> front, world px); the walk stops edgePad before it
            'lip': {'xb': xb, 'yb': yb, 'xf': xf, 'yf': yf},
            'edgePad': S_EDGE_PAD,
            'npc': {'x': S_NPC[0], 'y': S_NPC[1]},
            'horizonY': S_H,
        },
        'cosmic': cosmic,
    }
    return out, layout
