# World 5 - The Silent Sky (v2.2: the cliff; owner 4 October 2026: the cliff is an extension of the
# mountain - the same ridge, further along, where it ends above a sea of cloud. 1500 px.)
#
# Executed inside tools/gen-art.py's namespace (every helper there is a global here).
# Defines build_sky() -> (layers, layout).
#
# It executes tools/art/mountain.py too, so the cliff is painted in the mountain's own rock
# language and palette: the same level crest path at the same height (tread 314, the mountain's
# ridge is 312-317) with its low bank of alpine grass, the massif's rounded rock columns under it
# dissolving into luminous air, weathered boulders, windswept pines leaning downwind, flowering
# shrubs (the scene adds petals on the wind and swaying grass), a sparse cyan thread in a crag. The
# crest ends at the cliff: the last rounded column falls sheer into a sea of luminous cloud (warm on
# its sun-side face). Past it there is only air: rounded pillars standing in the cloud far below,
# the far ranges, and the richest, deepest sky of the journey above (the Milky Way kept to the upper
# left, so the open sky past the cliff, where the journey constellation draws itself, is dark and
# clear). At the horizon the mountain's warm peach-gold band carries on, a little lower and deeper
# (the low sun has just gone under the cloud sea; its glow still spreads along the horizon).
# Nothing built anywhere (rule 4).
#
# Everything very far away (stars, Milky Way, the far range) lives in the fixed sky layer, so
# the journey constellation and the warm star (drawn by SkyScene) stay aligned with it.
#
# Walk (world x, 150 px/s):
#      560  spawn (arriving along the ridge from the mountain, the light a step ahead)
#      812  the older traveller sits on a low flat rock at the back of the path, gazing up
#      ~965 the edge: the walk stops a step before the lip (S_LIP)        ~2.7 s
# The camera's design window D runs 0..220 (it is 220 at the edge).
exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())
exec(open(os.path.join(ROOT, 'tools', 'art', 'mountain.py')).read(), globals())

SKY_W = 1500
S_H = 392                 # horizon in the sky layer (the cloud sea's far edge), as on the mountain (380)
S_TREAD = 314             # the crest path's centre (the mountain's ridge: 312-317)
S_HALF = 22
S_BAND = (S_TREAD - S_HALF, S_TREAD + S_HALF)
S_LIP = (994, 290, 982, 340)   # the end of the crest: back (x, y) -> front (x, y), world px
S_SPAWN = 560
S_NPC = (812, 295)        # the older traveller, sitting on a low flat rock at the back of the path
S_EDGE_PAD = 24           # the walk stops this far before the lip
S_D_END = SKY_W - 1280    # the design window's left edge at the cliff (220)
S_HAZE = MT_HAZE          # the mountain's luminous peach-ivory air
S_SHADOW = MT_SHADOW
S_SUN = (1046, 408, 22)   # just under the horizon now: its glow spreads along the cloud sea's far edge
# the mountain's peach-gold band, lower and deeper (more of the sky stays deep blue above it)
S_ACCENT = {'band': ['#5a3f98', '#9a5f9f', '#d98e96', '#f8b98e', '#ffe2b8'], 'glow': '#ffd2a0',
            'tint': '#8a8ad6', 'cloud': '#9a6a9a', 'height': 190}
# the mountain's palette, a touch further into the evening (cooler shade, the same warm light)
S_PAL = dict(toward(MT_PAL, '#8a7cc8', 0.05))
S_PAL['shadow'] = S_SHADOW
S_COL = {'rock_dd': '#766ab4', 'rock_d': '#988aca', 'rock_m': '#efbaa6', 'rock_l': '#ffe2cc'}


def c_ptop(x):
    return S_TREAD - S_HALF + 1.2 * math.sin(x / 90.0)


def c_pbot(x):
    return S_TREAD + S_HALF + 1.4 * math.sin(x / 70.0 + 1)


def lip_x(y):
    """The lip's x at band depth y (it runs back a little in perspective from the front to the back)."""
    xb, yb, xf, yf = S_LIP
    return xb + (xf - xb) * (y - yb) / (yf - yb)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def s_sky():
    # the Milky Way stays upper left; the open sky past the cliff (upper right) is deep and clear
    s, cosmic = cosmic_sky(
        accent=S_ACCENT, horizon=S_H, band=190, sun=S_SUN,
        milky={'x0': -90, 'y0': 360, 'x1': 720, 'y1': -90, 'width': 250, 'strength': 1.6},
        clouds={'high': [(300, 120, 240)], 'low': [(190, 372, 360, 30), (1180, 378, 300, 26)]},
        stars=1.6, seed='sky-cliff2', twinklers=48)
    return s, cosmic


def s_far():
    """The far ranges and the sea of clouds out to the horizon (the mountain's far plane, further on)."""
    sf = 0.12
    lw = layer_w(SKY_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('sky-far3')
    nz = Noise('sky-far3-n')
    H = MT_HAZE_FAR
    sunx = S_SUN[0] + S_D_END * sf          # the sun's x in this layer at the cliff
    # the most distant ranges: soft, luminous, low
    r0 = lambda x: 352 - 34 * (0.5 + 0.5 * nz.fbm(x / 150)) ** 1.4 + 30 * math.exp(-((x - sunx) / 260) ** 2)
    ridge(s, lw, r0, VH, mix('#b8a0d0', H, 0.45), '#ffe8d0', 0.6, sun_x=sunx)
    haze_under(s, lw, r0, 300, 396, H, 0.45)
    # a snowy range far behind the climb (west) and one far out east, both low and hazy
    left = [(120, 286, 150), (330, 262, 170), (560, 300, 120)]
    snow_range(s, left, -20, 700, 392, nz, mix('#9e90c8', H, 0.45), mix('#f4c4b6', H, 0.3),
               mix('#887cc0', H, 0.4), '#fff3ec', '#d4c8f0', sunx, 320)
    right = [(sunx + 170, 300, 120), (sunx + 300, 318, 90)]
    snow_range(s, right, sunx + 60, lw + 20, 396, nz, mix('#9a8ec8', H, 0.4), mix('#f6c6b4', H, 0.25),
               mix('#857ac0', H, 0.35), '#fff6ee', '#d2c6f0', sunx, 330)
    # the sea of clouds far below, luminous toward the sunken sun
    s.rect(0, 396, lw, VH - 396, s.lin([(0, '#fbe2d4'), (0.06, '#ecd0dc'), (0.3, '#d6c0e0'), (1, '#bfaedc')],
                                       0, 396, 0, VH, user=True))
    s.ellipse(sunx, 402, 360, 26, glow_grad(s, '#fff0d0', 0.85))

    def bank(y0, y1, rmin, rmax, dens, seed):
        r6 = random.Random(seed)
        items = []
        for x in place_along(r6, -60, lw + 60, lambda x: r6.uniform(30, 60) / dens):
            items.append((x, r6.uniform(y0, y1), r6.uniform(80, 200), r6.uniform(rmin, rmax)))
        billows(s, items, r6, MT_CLOUD_LIT, MT_CLOUD_MID, '#c4acd8', 0.85, sunx, '#fff6dc')
    bank(400, 418, 4, 7, 0.45, 'sfc-a')
    s.ellipse(sunx - 20, 404, 260, 14, glow_grad(s, '#fff4d8', 0.7))
    bank(450, 520, 10, 18, 0.65, 'sfc-b')
    bank(560, 640, 14, 26, 0.7, 'sfc-c')
    bank(660, 720, 18, 30, 0.7, 'sfc-d')
    # a few far pillars standing in the cloud (hazed): west, and far out east past the cliff
    P = dict(toward(MT_PAL, H, 0.55))
    P.update({k: mix(v, H, 0.5) for k, v in S_COL.items()})
    for x, w, h in ((40, 70, 120), (110, 46, 80), (sunx + 120, 44, 66), (sunx + 230, 60, 92)):
        pillar(s, x, 452, w, h, rng, P, 1, lod=0.3, shoulder=False)
    vband(s, lw, 430, 470, H, 0, 0.35)
    return s


def s_mid():
    """Rounded rock pillars (v1's rock language) rising from the sea of clouds, the mountain's mid plane."""
    sf = 0.35
    lw = layer_w(SKY_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('sky-mid3')
    sunx = S_SUN[0] + S_D_END * sf
    R = {'rock_dd': '#7468b0', 'rock_d': '#9284c6', 'rock_m': '#efb8a8', 'rock_l': '#ffdcc8'}
    P = dict(toward(MT_PAL, MT_HAZE, 0.38))
    P.update({k: mix(v, MT_HAZE, 0.3) for k, v in R.items()})
    P2 = toward(MT_PAL, MT_HAZE, 0.3)
    # west (behind the ridge, seen below it) and two low ones out past the cliff, tops well below the
    # sky where the constellation draws itself
    for lx, top, w, cap in ((90, 360, 150, 1), (330, 410, 120, 0), (560, 440, 130, 1), (1150, 470, 110, 0),
                            (1290, 452, 140, 1)):
        r7 = random.Random('smpil%d' % lx)
        pillar(s, lx, 700, w, 700 - top, r7, P, 1, lod=0.7, shoulder=False,
               cap=(lambda px, py, r7=r7: pine_tree(s, px, py + 6, r7.uniform(40, 60), r7, P2, 1, lod=0.45))
               if cap else None)
    vband(s, lw, 380, 600, MT_HAZE, 0, 0.2)
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(70, 140)):
        items.append((lx, rng.uniform(560, 610), rng.uniform(220, 380), rng.uniform(16, 26)))
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.9, sunx, '#fff6dc')
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(90, 180)):
        items.append((lx, rng.uniform(640, 690), rng.uniform(260, 420), rng.uniform(18, 30)))
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.9, sunx, '#fff6dc')
    s.ellipse(sunx, 560, 420, 46, glow_grad(s, '#fff0cc', 0.45))
    vband(s, lw, 670, 720, '#f2d6dc', 0, 1)
    return s


def s_near():
    """A pine-topped pillar rising from below the crest in the west, and the nearest cloud under the cliff."""
    sf = 0.7
    lw = layer_w(SKY_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('sky-near3')
    P = dict(toward(MT_PAL, MT_HAZE, 0.2))
    PR = dict(toward(MT_PAL, MT_HAZE, 0.16))
    PR.update({'rock_dd': '#6e62ac', 'rock_d': '#8e80c4', 'rock_m': '#f0b8a4', 'rock_l': '#ffe0c8'})
    sunx = S_SUN[0] + S_D_END * sf
    for X, top_y, w, sd in ((260, 440, 120, 'snpil1'), (700, 470, 104, 'snpil2'), (1240, 486, 120, 'snpil3')):
        r8 = random.Random(sd)
        pillar(s, to_layer(X, sf), 760, w, 760 - top_y, r8, PR, 1, lod=0.8, shoulder=False,
               cap=(lambda px, py, r8=r8: wind_pine(s, px, py + 4, r8.uniform(44, 64), r8, P, lod=0.5)))
    vband(s, lw, 560, 700, MT_HAZE, 0, 0.3)
    items = [(lx, rng.uniform(668, 706), rng.uniform(220, 360), rng.uniform(16, 24))
             for lx in place_along(rng, 0, lw, lambda x: rng.uniform(180, 300))]
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.85, sunx, '#fff6dc')
    vband(s, lw, 690, 721, '#f2d8dc', 0, 1)
    return s


def sky_ground():
    W = SKY_W
    s = Svg(W, VH)
    rng = random.Random('sky-ground3')
    nz = Noise('sky-ground3-n')
    P = S_PAL
    xb, yb, xf, yf = S_LIP
    tufts_out, sprigs_out, threads_out = [], [], []
    xend = xb + 8                                   # the crest's last column ends here (its sunlit face)

    def btop(x):
        """Top of the low bank behind the path (the crest: the vista shows over it)."""
        hgt = 10 + 9 * (0.5 + 0.5 * nz.fbm(x / 170))
        hgt += 26 * math.exp(-((x - 120) / 160) ** 2)       # a little higher in the west, under the pines
        return c_ptop(x) - hgt * (1 - smoothstep(xb - 90, xb - 10, x) * 0.7)

    def face_d(x):
        """How deep the crest's face shows before it dissolves into the air (deepest at the cliff)."""
        d = 150 + 30 * math.sin(x / 97.0) * math.sin(x / 41.0)
        return d + 220 * smoothstep(xb - 260, xb - 40, x)

    fd = lambda x: c_pbot(x) + face_d(x)
    op_bot = lambda x: c_pbot(x) + face_d(x) * 0.5

    # ---- the crest's face: the massif's rounded rock columns under the path, dissolving into luminous
    # air a little way down (the last ones, at the cliff, fall much further)
    N = 8
    mask = ['<mask id="cfade" maskUnits="userSpaceOnUse" x="-40" y="0" width="%d" height="%d">' % (W + 80, VH)]
    mask.append('<path d="%s" fill="#fff"/>' % band_path(lambda x: 0, op_bot, -40, xend + 30, 20))
    for m_ in range(1, N + 1):
        kk = (N - m_ + 1) / N
        mask.append('<path d="%s" fill="#fff" fill-opacity="%.3f"/>' % (
            band_path(lambda x: op_bot(x) - 1, lambda x, kk=kk: op_bot(x) + (fd(x) - op_bot(x)) * kk, -40, xend + 30, 20),
            1.0 / (N - m_ + 1)))
    mask.append('</mask>')
    s.defs.append(''.join(mask))
    s.open('mask="url(#cfade)"')
    PC = dict(P)
    PC.update(S_COL)
    cols = []
    for x in place_along(rng, -60, xend - 70, lambda v: rng.uniform(56, 96)):
        cols.append((x, c_pbot(x) + rng.uniform(-4, 18), rng.uniform(96, 150)))
    # the last column: the end of the crest, its sunlit face falling sheer into the cloud
    cols.append((xend - 58, c_pbot(xend - 58) - 2, 128))
    for x, top, w in sorted(cols, key=lambda c: -c[0]):
        pillar(s, x, 790, w, 790 - top, random.Random('scol%d' % int(x)), PC, 1, lod=0.95, shoulder=False)
    for x, top, w in cols:
        r7 = random.Random('stop%d' % int(x))
        if r7.random() < 0.55:
            s.path(scallop(x + 6, top + 9, w * 0.26, 5, r7, 12, 0.3), P['gr_m'], 0.9)
            flower_dots(s, [(x + r7.uniform(-w * 0.25, w * 0.25), top + r7.uniform(2, 8), r7.uniform(1.3, 2.2))
                            for _ in range(3)], '#fff6f0', '#ffd27a')
    led = [(x, rng.uniform(c_pbot(x) + 40, c_pbot(x) + 120), rng.uniform(16, 36))
           for x in place_along(rng, 40, xend - 80, lambda v: rng.uniform(90, 170))]
    s.path(''.join('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(x), f(y - 7), f(x + w), f(y), f(x), f(y + 3),
                                                       f(x - w), f(y)) for x, y, w in led), P['gr_l'], 0.85)
    for x, y, h, sd in ((330, c_pbot(330) + 92, 96, 'cp1'), (760, c_pbot(760) + 80, 104, 'cp2')):
        wind_pine(s, x, y, h, random.Random(sd), P, lod=0.6, lean=-0.6)
    # the cyan thread in the face of the last column
    r3 = random.Random('sky-thread')
    pts = thread_pts(xend - 70, c_pbot(xend) + 70, xend - 48, c_pbot(xend) + 132, r3, 6, 5)
    thread(s, pts, 0.8)
    threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
    # the lowest rock sinks into the luminous air
    s.rect(-20, 560, xend + 60, 170, s.lin([(0, MT_HAZE, 0), (1, MT_HAZE, 0.45)], 0, 560, 0, 730, user=True))
    s.close()
    # luminous mist where the face dissolves, and cloud breathing up the cliff from below
    puff = glow_grad(s, '#fff0e4', 0.7)
    for x in place_along(rng, -40, xend, lambda v: rng.uniform(70, 150)):
        s.ellipse(x, fd(x) - rng.uniform(0, 40), rng.uniform(80, 170), rng.uniform(18, 34), puff)
    puff2 = puff_grad(s, '#fbe8ec', 0.55)
    for _ in range(10):
        y_ = rng.uniform(560, 760)
        x_ = rng.uniform(xend - 40, W + 40)
        r = rng.uniform(40, 100) * (0.6 + 0.6 * (y_ - 560) / 200)
        s.ellipse(x_, y_, r * 1.9, r * 0.65, puff2)

    # ---- the low bank behind the path: alpine grass, lit along its crest; it rounds off at the lip
    xs = list(range(-20, int(xb) - 6, 10))
    top_pts = [(x, btop(x)) for x in xs] + [(xb - 2, c_ptop(xb) + 2)]
    bank = 'M%s %s' % (f(-20), f(c_ptop(-20) + 6)) + ''.join('L%s %s' % (f(x), f(y)) for x, y in top_pts) + \
        ''.join('L%s %s' % (f(x), f(c_ptop(x) + 6)) for x in reversed(xs)) + 'Z'
    s.path(bank, P['gr_m'])
    s.path(band_path(btop, lambda x: btop(x) + 8, -20, xb - 14, 10), P['gr_l'], 0.7)
    s.path(band_path(btop, lambda x: btop(x) + 3 + 2 * nz.fbm(x / 40), -20, xb - 14, 10), '#ffe4a8', 0.7)

    # ---- the path along the crest: warm earth and gravel (nothing laid); it ends at the lip
    lipe = []
    for i in range(13):
        y = c_ptop(xb) - 2 + (c_pbot(xf) + 3 - (c_ptop(xb) - 2)) * i / 12
        lipe.append((lip_x(y) + 5 * math.sin(math.pi * i / 12) + 2.5 * nz(y / 9 + 3), y))
    xs = list(range(-20, int(xf) - 4, 6))

    def tread_band(top_fn, bot_fn, col, a=1.0):
        up = [(x, top_fn(x)) for x in xs]
        dn = [(x, bot_fn(x)) for x in reversed(xs)]
        d = 'M' + 'L'.join('%s %s' % (f(x), f(y)) for x, y in up)
        d += ''.join('L%s %s' % (f(x), f(y)) for x, y in lipe)
        d += ''.join('L%s %s' % (f(x), f(y)) for x, y in dn) + 'Z'
        s.path(d, col, a)
    tread_band(lambda x: c_ptop(x) - 2, lambda x: c_pbot(x) + 2, '#b88c80', 0.6)
    tread_band(c_ptop, c_pbot, P['path_m'])
    s.path(band_path(c_ptop, lambda x: c_ptop(x) + 10, -20, xf - 10, 4), '#b48a86', 0.35)        # bank shade
    s.path(band_path(lambda x: c_pbot(x) - 12, c_pbot, -20, xf - 10, 4), P['path_l'], 0.7)       # lit front
    s.path(band_path(lambda x: c_pbot(x) - 1, lambda x: c_pbot(x) + 4, -20, xf - 4, 4), '#b08a86', 0.55)
    # bare rock where the path reaches the end of the crest, warm on its sun side
    s.path(smooth_closed([(xb - 70, c_ptop(xb) + 4), (xb - 20, c_ptop(xb) + 1), (xb + 2, c_ptop(xb) + 10),
                          (xf + 2, c_pbot(xf) - 6), (xf - 60, c_pbot(xf) - 3), (xb - 86, (c_ptop(xb) + c_pbot(xf)) / 2)], 0.6),
           '#e6c4b2', 0.95)
    s.path(smooth_closed([(xb - 40, c_ptop(xb) + 8), (xb - 6, c_ptop(xb) + 6), (xb - 4, c_ptop(xb) + 20),
                          (xb - 34, c_ptop(xb) + 22)], 0.6), '#f8e0cc', 0.8)
    peb = []
    for x in place_along(rng, 0, xf - 30, lambda x: rng.uniform(16, 40)):
        peb.append((x, rng.uniform(c_ptop(x) + 6, c_pbot(x) - 4), rng.uniform(2.5, 6), rng.uniform(1.4, 2.6)))
    ellipses(s, [(a_, b_ + 1, c, d) for a_, b_, c, d in peb], P['path_d'], 0.8)
    ellipses(s, [(a_ - 1, b_, c * 0.7, d * 0.6) for a_, b_, c, d in peb], '#fff0d8', 0.8)
    for x in place_along(rng, 30, xf - 40, lambda x: rng.uniform(70, 160)):
        s.ellipse(x, S_TREAD + rng.uniform(-4, 8), rng.uniform(20, 50), rng.uniform(2, 4), '#fff6dc', 0.3)
    # the lip: a fine rim of warm light, a few loose stones, grass overhanging the drop
    sp_stroke(s, smooth_open(lipe), '#ffd8b0', 1.6, 0.6)
    for i in (3, 8):
        x_, y_ = lipe[i]
        stone(s, x_ - 12, y_ + 6, rng.uniform(18, 26), rng.uniform(8, 12), rng, dict(P, **S_COL), 1, lod=0.4,
              moss=False, sq=2.6)

    # ---- props on the bank: windswept pines, weathered boulders, flowering shrubs (none right behind the
    # older traveller, none at the lip)
    for x, h, lean in ((110, 250, -0.42), (440, 190, -0.5)):
        pads = wind_pine(s, x, c_ptop(x) - 6, h, random.Random('cliff-pine%d' % x), P, lod=1.0 if h > 200 else 0.8,
                         lean=lean)
        for px, py, pw in sorted(pads, key=lambda p: -p[1])[:3]:
            sprigs_out.append([round(px - pw * 0.5, 1), round(py - 2, 1), round(min(1.4, pw / 70), 2)])
    r3 = random.Random('cliff-crag')
    out = crag(s, 250, c_ptop(250) - 2, 80, 104, r3, P, 1)
    cx, yb_, bw, bh = out[0]
    pts = thread_pts(cx - bw * 0.2, yb_ - bh * 0.8, cx + bw * 0.1, yb_ - bh * 0.2, r3, 6, 4)
    thread(s, pts, 0.9)
    threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
    for x, w, h in ((150, 46, 24), (560, 52, 26), (690, 36, 18), (930, 40, 18)):
        stone(s, x, c_ptop(x) - 2, w, h, random.Random('cst%d' % x), P, 1, lod=0.8)
    shrubs_out = []
    for x in (360, 640):
        r4 = random.Random('cshrub%d' % x)
        yb2 = c_ptop(x) - 3
        w, h = r4.uniform(56, 70), r4.uniform(32, 40)
        bush(s, x, yb2, w, h, r4, P, 1, flowers=P['bl_m'])
        d = []
        for _ in range(int(w / 3)):
            a = r4.uniform(math.pi * 1.05, math.pi * 1.95)
            rr = r4.uniform(0.3, 0.95)
            d.append((x + math.cos(a) * w * 0.45 * rr, yb2 - h * 0.5 + math.sin(a) * h * 0.5 * rr, r4.uniform(2, 3.4)))
        flower_dots(s, d, P['bl_l'], '#fff0e4')
        shrubs_out.append({'x': x, 'y': round(yb2 - h * 0.62, 1), 'r': round(w * 0.4, 1)})
    for x in (520, 880):
        bush(s, x, c_ptop(x) - 1, 40, 18, random.Random('ccush%d' % x), P, 1, flowers=random.Random(x).choice(['#fff4fb', '#ffe9a8']))
    # the older traveller's seat: a low flat weathered rock at the back of the path (its top at his seat)
    bx, by = S_NPC[0], S_NPC[1] + 1
    s.ellipse(bx - 6, by + 13, 36, 4, S_SHADOW, 0.3)
    s.path(smooth_closed([(bx - 30, by + 13), (bx - 31, by + 4), (bx - 22, by - 1), (bx + 14, by - 1.5), (bx + 28, by + 2),
                          (bx + 30, by + 13)], 0.6), '#9a8cca')
    s.path(smooth_closed([(bx + 4, by + 12), (bx + 8, by + 4), (bx + 27, by + 3), (bx + 29, by + 12)], 0.6), '#e8b2a2', 0.7)
    s.path(smooth_closed([(bx - 24, by + 1), (bx - 10, by - 2.5), (bx + 14, by - 2.5), (bx + 26, by + 1.5), (bx + 4, by + 3.5)], 0.6),
           '#fbd2a8', 0.95)
    s.path(scallop(bx - 26, by + 3, 7, 2.6, random.Random('seat'), 10, 0.3), P['moss'], 0.85)

    # ---- grass blades & flowers along the edges (static; the scene adds swaying tufts)
    bl, bm = [], []
    for x in place_along(rng, 0, xb - 10, lambda x: rng.uniform(14, 36)):
        bl.append((x, btop(x) + rng.uniform(3, 10), rng.uniform(8, 13), 3))
        if x < xf - 10:
            bm.append((x + rng.uniform(-6, 6), c_pbot(x) + rng.uniform(2, 7), rng.uniform(6, 11), 3))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.75)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.85)
    fl_w, fl_p, fl_y = [], [], []
    for x in place_along(rng, 0, xb - 20, lambda x: rng.uniform(14, 44)):
        y = rng.choice([rng.uniform(btop(x) + 4, c_ptop(x) - 4), c_pbot(x) + rng.uniform(4, 14)])
        r = rng.random()
        (fl_w if r < 0.45 else fl_p if r < 0.8 else fl_y).append((x, y, rng.uniform(1.4, 2.6)))
    flower_dots(s, fl_w, '#fffaf4', '#ffe9a8')
    flower_dots(s, fl_p, '#ff9cc8', '#ffe6f4')
    flower_dots(s, fl_y, '#ffd27a', '#fff6ec')
    over = [(x_ - 4, y_ + 3, rng.uniform(8, 14), 3) for x_, y_ in lipe[2:12:2]]
    s.path(tufts_d(over, rng), P['gr_l'], 0.9)
    # ---- engine tufts (positions only): back and front edges, clear of the lip and the seat
    for x in place_along(rng, 40, xf - 30, lambda x: rng.uniform(44, 100)):
        if abs(x - S_NPC[0]) < 40:
            continue
        side = rng.random() < 0.6
        y = c_ptop(x) - rng.uniform(1, 5) if side else c_pbot(x) + rng.uniform(1, 4)
        tufts_out.append([round(x), round(y, 1), round(rng.uniform(0.8, 1.25), 2), 0 if side else 1])
    return s, tufts_out, sprigs_out, threads_out, shrubs_out


def sky_fore():
    """Soft defocused cloud drifting up past the bottom of the frame (no framing in the open sky)."""
    W = layer_w(SKY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('sky-fore3')
    s.open('filter="%s"' % s.blur(3.0, 'b3'))
    puff = puff_grad(s, '#f6e4ec', 0.6)
    for x in place_along(rng, -60, W + 60, lambda v: rng.uniform(140, 260)):
        r = rng.uniform(60, 110)
        s.ellipse(x, rng.uniform(712, 748), r * 2.0, r * 0.5, puff)
    s.close()
    return s


def build_sky():
    W = SKY_W
    sky, cosmic = s_sky()
    ground, tufts, sprigs, threads, shrubs = sky_ground()
    out = {
        'sky': sky,
        'far': s_far(),
        'mid': s_mid(),
        'near': s_near(),
        'ground': ground,
        'fore': sky_fore(),
    }
    stale = os.path.join(OUT, 'sky', 'horizon-tree.svg')
    if os.path.exists(stale):
        os.remove(stale)
    xb, yb, xf, yf = S_LIP
    layout = {
        'world': 'sky', 'width': W, 'height': VH, 'band': list(S_BAND),
        'spawn': {'x': S_SPAWN, 'y': S_TREAD}, 'exit': {'x': 99999},
        'tint': {'ambient': '#ffe6c8', 'shadow': S_SHADOW},
        'points': {
            # the end of the crest (back -> front, world px); the walk stops edgePad before it
            'lip': {'xb': xb, 'yb': yb, 'xf': xf, 'yf': yf},
            'edgePad': S_EDGE_PAD,
            'npc': {'x': S_NPC[0], 'y': S_NPC[1]},
            'horizonY': S_H,
            # the light's height over the path (as on the mountain's ridge: just above the head)
            'lightY': S_TREAD - 72,
            'tufts': tufts,
            'sprigs': sprigs,
            'threads': threads,
            'shrubs': shrubs,
        },
        'cosmic': cosmic,
    }
    return out, layout
