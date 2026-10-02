# World 5 - The Silent Sky (awareness).
#
# Executed inside tools/gen-art.py's namespace (every helper there is a global here).
# Defines build_sky() -> (layers, layout), exactly like build_lake().
#
# Full night on a high open plateau: a deep indigo-violet sky with a faint band of
# galaxy, low silver grass, a few weathered standing stones (and the ruin of an old
# stone ring - a quiet foreshadowing), the ground falling away at the right edge into
# a vast sea of moonlit cloud. The emptiest world: most of the frame is sky.
#
# Moonlight comes softly from the upper right (east, where the unreachable light
# sits on the horizon), so lit planes face +x (sun = 1).
#
# The bright eastern light and all the dynamic stars are drawn by SkyScene; the sky
# layer only carries the dim, always-present things (galaxy dust, a handful of faint
# stars, airglow), so that stillness has something to add.

SKY_W = 3000
S_HORIZON = 432          # where the cloud sea meets the sky (sky-layer / screen y)
S_LIGHT = (1062, 419)    # the unreachable light (sky-layer coords; drawn by the scene)
S_EDGE = (2800, 508, 2652, 720)   # plateau lip: back (x, y) -> front (x, y)
S_HAZE = '#7472b0'
GAL_BEND = -46          # the galaxy arches gently (offset along its normal at mid-length)
S_PAL = {
    'rock_dd': '#1b1f45', 'rock_d': '#2e3466', 'rock_m': '#4b5290', 'rock_l': '#9aa3d8', 'moss': '#5a7898',
    'gr_dd': '#121b3c', 'gr_d': '#1d3053', 'gr_m': '#2b4a6d', 'gr_l': '#4f7898', 'gr_h': '#bcd5ee',
    'path_d': '#3d4776', 'path_m': '#5a6492', 'path_l': '#8089b8',
    'shadow': '#0b0f2c',
}
S_SHADOW = '#10143a'
S_CLOUD_L = '#cdcaf0'
S_CLOUD_M = '#9592cc'
S_CLOUD_D = '#50528f'


def s_edge_x(y):
    xb, yb, xf, yf = S_EDGE
    t = (y - yb) / (yf - yb)
    return xb + (xf - xb) * t


def s_dots(svg, items, col, op):
    """Tiny star dots with one-decimal radii (the global DEC is 0 for big layers)."""
    if not items:
        return
    svg.add('<g fill="%s" fill-opacity="%.2f">%s</g>' % (col, op, ''.join(
        '<circle cx="%.1f" cy="%.1f" r="%.2g"/>' % (x, y, r) for x, y, r in items)))


def menhir(svg, x, base, w, h, rng, P, sun=1, lean=0.0, lichen=True, rim='#c9d1f6'):
    """A weathered standing stone: tapering slab, rounded worn top, moonlit east face."""
    svg.ellipse(x - sun * w * 0.7, base + 2, w * 1.25, max(3, w * 0.17), P['shadow'], 0.4)
    n = 7
    ph = rng.uniform(0, 6)
    L, R = [], []
    for i in range(n):
        t = i / (n - 1)
        hw = w / 2 * (1 - 0.22 * t) * (1 + 0.07 * math.sin(t * 6.5 + ph))
        cx = x + lean * h * t
        y = base - t * h * 0.88
        L.append((cx - hw + rng.uniform(-0.03, 0.03) * w, y))
        R.append((cx + hw + rng.uniform(-0.03, 0.03) * w, y))
    tx = x + lean * h
    tilt = rng.uniform(-0.06, 0.06) * h
    top = [(tx - w * 0.3, base - h * 0.95 + tilt), (tx - w * 0.04, base - h - tilt * 0.3),
           (tx + w * 0.22, base - h * 0.97 - tilt)]
    pts = L + top + R[::-1] + [(x + w * 0.5, base + 5), (x - w * 0.5, base + 5)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    # lit east plane: from the sunward edge in to ~35 % of the width
    side = R if sun > 0 else L
    other = L if sun > 0 else R
    inner = [(sx + (ox - sx) * 0.38, sy) for (sx, sy), (ox, oy) in zip(side, other)]
    lit = inner + [top[2] if sun > 0 else top[0]] + side[::-1] + [(side[0][0], base + 5)]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'], 0.9)
    # worn cap catching the light
    svg.path(blob(tx + sun * w * 0.08, base - h * 0.93, w * 0.26, h * 0.05, rng, 7, 0.15), P['rock_l'], 0.55)
    # cracks / weathering streaks
    d = []
    for _ in range(rng.randint(2, 3)):
        cx = x + rng.uniform(-0.25, 0.2) * w
        y0 = base - h * rng.uniform(0.45, 0.85)
        y1 = y0 + h * rng.uniform(0.15, 0.35)
        ww = max(1.2, w * 0.03)
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
            f(cx - ww), f(y0), f(cx - ww * 2 + rng.uniform(-3, 3)), f((y0 + y1) / 2), f(cx), f(y1),
            f(cx + ww * 1.2), f((y0 + y1) / 2), f(cx + ww), f(y0)))
    svg.path(''.join(d), P['rock_dd'], 0.55)
    if lichen:
        for _ in range(rng.randint(1, 3)):
            lx = x + rng.uniform(-0.3, 0.3) * w
            ly = base - h * rng.uniform(0.2, 0.7)
            svg.path(scallop(lx, ly, w * rng.uniform(0.1, 0.18), w * rng.uniform(0.06, 0.1), rng, 8, 0.3),
                     P['moss'], 0.45)
    # thin moonlit rim along the east edge
    rp = [(px - sun * 1.2, py) for px, py in side[1:]] + [top[2] if sun > 0 else top[0]]
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.6" stroke-opacity="0.55" '
            'stroke-linecap="round"/>' % (smooth_open(rp), rim))
    # grass at the foot
    items = [(x + rng.uniform(-w * 0.7, w * 0.7), base + rng.uniform(1, 6), rng.uniform(8, 15), 4)
             for _ in range(3)]
    svg.path(tufts_d(items, rng), P['gr_d'])
    svg.path(tufts_d(items[:2], rng), P['gr_l'], 0.6)


def low_stone(svg, x, base, w, h, rng, P, sun=1):
    """A low, half-sunk rounded stone (fallen menhir, ring stone)."""
    svg.ellipse(x - sun * w * 0.25, base + 1, w * 0.7, max(2, h * 0.2), P['shadow'], 0.35)
    pts = blob_pts(x, base - h * 0.45, w / 2, h / 2, rng, 9, 0.1)
    pts = [(px, min(py, base + 2)) for px, py in pts]
    svg.path(smooth_closed(pts), P['rock_d'])
    lit = blob_pts(x + sun * w * 0.14, base - h * 0.55, w * 0.32, h * 0.34, rng, 8, 0.1)
    svg.path(smooth_closed(lit), P['rock_m'], 0.85)
    svg.path(blob(x + sun * w * 0.18, base - h * 0.84, w * 0.16, h * 0.1, rng, 7, 0.1), P['rock_l'], 0.5)


def cloud_bank(svg, x0, x1, y, w0, w1, h0, h1, depth, rng, lit, mid, shade, crest=None, crest_a=0.5, op=1.0):
    """One row of a cloud sea seen at a grazing angle: a band whose top edge is a chain of
    soft rounded billows, lit on top and sinking into shade below. Rows drawn far -> near
    overlap like painted banks of cloud."""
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


def cloud_sea(svg, x0, x1, y0, y1, rows, rng, haze, far_lit, near_lit, far_shade, near_shade, crest, k0=0.0):
    """Stack of cloud banks from y0 (horizon) to y1, growing toward the viewer."""
    for i in range(rows):
        t = (i / max(1, rows - 1))
        k = k0 + (1 - k0) * t
        y = y0 + (y1 - y0) * t ** 1.6
        s = 0.25 + 1.6 * k
        lit = mix(far_lit, near_lit, k)
        sh = mix(far_shade, near_shade, k)
        mid = mix(lit, sh, 0.45)
        cloud_bank(svg, x0, x1, y, 90 * s, 190 * s, 5 * s, 13 * s, 40 + 120 * s, rng,
                   mix(lit, haze, 0.3 * (1 - k)), mid, sh, crest if k > 0.25 else None, 0.25 + 0.3 * k)


# --------------------------------------------------------------------------
def sky_night():
    s = Svg(VW, VH)
    rng = random.Random('sky-night')
    H = S_HORIZON
    s.rect(0, 0, VW, VH, s.lin([(0, '#11173f'), (0.2, '#1a2152'), (0.4, '#2b3068'), (0.52, '#423d7c'),
                                (0.58, '#5f5292'), (H / VH, '#7a689f'), (1, '#7a689f')]))
    # a very soft moon-glow from the upper right, off-frame (keeps the zenith from going flat)
    s.circle(1320, -120, 760, s.rad([(0, '#6d74c0', 0.22), (0.5, '#5a5fae', 0.08), (1, '#5a5fae', 0)]))
    # --- the galaxy: a faint band rising from the low west toward the upper east
    ax0, ay0, ax1, ay1 = 60, 470, 1240, -40
    ang = math.atan2(ay1 - ay0, ax1 - ax0)
    deg = math.degrees(ang)
    nx, ny = -math.sin(ang), math.cos(ang)
    L = math.hypot(ax1 - ax0, ay1 - ay0)
    glow1 = s.rad([(0, '#9d93d6', 0.16), (0.5, '#8a82c8', 0.07), (1, '#8a82c8', 0)])
    glow2 = s.rad([(0, '#e0c4e4', 0.12), (0.45, '#cdb0dc', 0.05), (1, '#cdb0dc', 0)])
    dust = s.rad([(0, '#121641', 0.3), (0.6, '#121641', 0.12), (1, '#121641', 0)])
    for i in range(11):
        t = (i + rng.uniform(-0.3, 0.3)) / 10
        off = rng.gauss(0, 14)
        off += GAL_BEND * math.sin(math.pi * t)
        cx, cy = ax0 + (ax1 - ax0) * t + nx * off, ay0 + (ay1 - ay0) * t + ny * off
        wv = 0.6 + 0.4 * math.sin(t * math.pi)
        s.ellipse(cx, cy, rng.uniform(170, 260), rng.uniform(55, 85) * wv, glow1,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg, f(cx), f(cy)))
    for i in range(7):
        t = 0.12 + (i + rng.uniform(-0.3, 0.3)) / 7 * 0.8
        b = GAL_BEND * math.sin(math.pi * t)
        cx, cy = ax0 + (ax1 - ax0) * t + nx * b, ay0 + (ay1 - ay0) * t + ny * b
        s.ellipse(cx, cy, rng.uniform(110, 170), rng.uniform(22, 36), glow2,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg, f(cx), f(cy)))
    for i in range(6):
        t = 0.18 + (i + rng.uniform(-0.2, 0.2)) / 6 * 0.7
        off = rng.uniform(-10, 14) + GAL_BEND * math.sin(math.pi * t)
        cx, cy = ax0 + (ax1 - ax0) * t + nx * off, ay0 + (ay1 - ay0) * t + ny * off
        s.ellipse(cx, cy, rng.uniform(70, 130), rng.uniform(5, 10), dust,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg + rng.uniform(-6, 6), f(cx), f(cy)))
    # star dust along the band
    buckets = {}
    for _ in range(520):
        t = rng.random()
        off = rng.gauss(0, 34) * (0.6 + 0.4 * math.sin(t * math.pi)) + GAL_BEND * math.sin(math.pi * t)
        x = ax0 + (ax1 - ax0) * t + nx * off
        y = ay0 + (ay1 - ay0) * t + ny * off
        if y > H - 30 or x < 0 or x > VW or y < 0:
            continue
        col = rng.choice(['#ffffff', '#e4e6ff', '#f4e2f4'])
        op = rng.choice([0.25, 0.4, 0.55])
        buckets.setdefault((col, op), []).append((x, y, rng.uniform(0.45, 0.9)))
    # a handful of faint field stars everywhere (all you see while walking)
    for _ in range(46):
        x, y = rng.uniform(10, VW - 10), rng.uniform(8, H - 60) ** 1.0
        if math.hypot(x - S_LIGHT[0], y - S_LIGHT[1]) < 90:
            continue
        op = rng.choice([0.3, 0.45, 0.6])
        buckets.setdefault(('#eef0ff', op), []).append((x, y, rng.uniform(0.7, 1.15)))
    for (col, op), items in sorted(buckets.items()):
        s_dots(s, items, col, op)
    # a few long, thin veils of high cloud catching the moon, low in the west and the south
    veil = puff_grad(s, '#8f8acb', 0.22)
    veil_d = puff_grad(s, '#262a60', 0.25)
    for cx, cy, w in ((250, 322, 560), (760, 356, 640), (1150, 304, 320), (470, 384, 480)):
        for k in range(6):
            u = (k + 0.5) / 6 * 2 - 1
            x = cx + u * w * 0.42 + rng.uniform(-20, 20)
            y = cy + rng.uniform(-3, 3) + u * 4
            rx = w * rng.uniform(0.18, 0.26) * (1 - 0.35 * abs(u))
            s.ellipse(x - 8, y + 4, rx, rng.uniform(5, 9), veil_d)
            s.ellipse(x + 6, y, rx * 0.9, rng.uniform(3.5, 7), veil)
    # airglow over the horizon and a faint warmth around the eastern light
    vband(s, VW, H - 150, H + 4, '#a585b8', 0, 0.55, extend=VH)
    s.ellipse(S_LIGHT[0], H - 4, 520, 70, glow_grad(s, '#d9a9c0', 0.4))
    s.ellipse(S_LIGHT[0], H - 2, 240, 26, glow_grad(s, '#ffe2c8', 0.35))
    return s


def spire(svg, x, base, w, h, rng, col, rim_col, rim_a=0.35):
    """A distant karst spire as a soft hazy silhouette with a faint moonlit east edge."""
    ph = rng.uniform(0, 6)
    L, R = [], []
    for i in range(6):
        t = i / 5
        hw = w / 2 * (1 - 0.18 * t) * (1 + 0.08 * math.sin(t * 5 + ph))
        L.append((x - hw, base - t * h * 0.9))
        R.append((x + hw, base - t * h * 0.9))
    top = [(x - w * 0.3, base - h * 0.97), (x + rng.uniform(-0.1, 0.1) * w, base - h), (x + w * 0.32, base - h * 0.96)]
    svg.path(smooth_closed(L + top + R[::-1], 0.9), col)
    rp = [(px - 2, py) for px, py in R[1:]] + [top[2], top[1]]
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="2" stroke-opacity="%.2f" stroke-linecap="round"/>'
            % (smooth_open(rp[::-1]), rim_col, rim_a))


def sky_far():
    lw = layer_w(SKY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('sky-far')
    nz = Noise('sky-far-n')
    H = S_HORIZON
    # one far, soft mountain line low on the western horizon (where the journey came from)
    peaks = [(250, 52, 300), (470, 28, 200)]

    def mount(x):
        y = H + 6
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 6 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.1 * (0.95 + 0.05 * nz(x / 30)))
        return y
    s.path(ridge_d(0, 760, mount, H + 30, 16), '#6a5d97')
    s.add('<path d="%s" fill="none" stroke="#a796c8" stroke-width="1.5" stroke-opacity="0.45"/>'
          % smooth_open([(x, mount(x)) for x in range(130, 560, 16)]))
    # the cloud sea: a luminous plain of banked cloud from the horizon down
    s.rect(0, H, lw, VH - H, s.lin([(0, '#a39ccb'), (0.15, '#7e7bb9'), (1, '#4e5394')], 0, H, 0, VH, user=True))
    cloud_sea(s, -20, lw + 20, H + 3, VH - 40, 9, rng, '#a59dcc', '#a8a3d4', '#d4d0f2', '#706dae', '#4a4e8f',
              '#f2f0ff')
    # haze where cloud meets sky
    vband(s, lw, H - 34, H + 10, '#a28cbe', 0, 0.55)
    s.rect(0, H + 10, lw, 26, s.lin([(0, '#a28cbe', 0.55), (1, '#a28cbe', 0)], 0, H + 10, 0, H + 36, user=True))
    return s


def sky_mid():
    lw = layer_w(SKY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('sky-mid')
    H = S_HORIZON
    # a few distant karst spires standing out of the cloud sea, almost lost in the night haze
    for x, w, h in ((150, 70, 112), (214, 42, 70), (1742, 38, 58), (1790, 26, 36)):
        spire(s, x, H + 40, w, h + 40, rng, '#5f5a95', '#b9b4e6')
    vband(s, lw, H - 70, H + 40, '#8a7cb6', 0, 0.4)
    # nearer cloud banks wrapping the spires' feet
    cloud_bank(s, -40, lw + 40, H + 42, 120, 240, 8, 16, 60, rng, '#c9c5ec', '#8986c2', '#5c5e9e', '#f4f2ff', 0.35, 0.92)
    # the void beyond the plateau's edge: deep, billowing cloud far below (seen at the end)
    x0 = 1250
    cloud_sea(s, x0, lw + 40, 540, 760, 4, rng, '#a59dcc', '#b4afe0', '#d8d4f4', '#6a68aa', '#43478a', '#f6f4ff', k0=0.45)
    return s


def sky_near():
    lw = layer_w(SKY_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('sky-near')
    nz = Noise('sky-near-n')
    P = toward(S_PAL, S_HAZE, 0.32)
    end_l = s_edge_x(498) - 0.3 * (SKY_W - VW)     # plateau lip in near-layer coords (end camera)

    def rim(x):
        y = 500 - 10 * (0.5 + 0.5 * nz.fbm(x / 260))
        y -= 34 * math.exp(-((x - 420) / 260) ** 2)   # a long gentle rise in the west
        y -= 14 * math.exp(-((x - 1500) / 200) ** 2)
        if x > end_l - 60:
            y += (x - (end_l - 60)) * 1.6               # falls away to the lip
        return y
    xs = list(range(-20, int(end_l) + 40, 24))
    pts = [(x, rim(x)) for x in xs]
    d = 'M-20 %s L%s %s' % (f(VH), f(pts[0][0]), f(pts[0][1])) + smooth_open(pts, move=False) + \
        'L%s %s Z' % (f(end_l + 30), f(VH))
    s.path(d, s.lin([(0, mix(P['gr_l'], S_HAZE, 0.25)), (0.12, P['gr_m']), (1, P['gr_d'])], 0, 455, 0, 560, user=True))
    # silver grass catching the moon along the rim
    items = [(x, rim(x) + rng.uniform(2, 8), rng.uniform(5, 9), 3) for x in place_along(rng, 0, end_l - 20, lambda x: rng.uniform(18, 40))]
    s.path(tufts_d(items, rng), P['gr_h'], 0.35)
    # far standing stones on the rise, a cairn, low boulders
    for x, w, h, ln in ((360, 14, 40, -0.04), (392, 9, 26, 0.05), (1500, 12, 30, 0.03)):
        menhir(s, x, rim(x) + 4, w, h, rng, P, 1, ln, lichen=False, rim='#b7bfe8')
    for x, w, h in ((830, 40, 14), (1160, 26, 10), (1980, 34, 12)):
        low_stone(s, x, rim(x) + 5, w, h, rng, P, 1)
    vband(s, lw, 440, 520, S_HAZE, 0, 0.3)
    return s


def sky_ground():
    W = SKY_W
    s = Svg(W, VH)
    rng = random.Random('sky-ground')
    nz = Noise('sky-ground-n')
    P = S_PAL
    top = lambda x: 510 - 6 * nz.fbm(x / 200)
    xb, yb, xf, yf = S_EDGE
    # plateau surface, ending at a softly bulging, broken lip
    xs = list(range(-20, int(xb) - 20, 30))
    tp = [(x, top(x)) for x in xs] + [(xb - 10, yb + 1)]
    lip = []
    for i in range(1, 17):
        y = yb + (yf + 10 - yb) * i / 16
        t = (y - yb) / (yf - yb)
        lip.append((s_edge_x(y) + 16 * math.sin(math.pi * min(1, t)) + 9 * nz(y / 31 + 3) + 3 * nz(y / 7 + 1), y))
    d = 'M-20 %s L%s %s' % (f(VH), f(tp[0][0]), f(tp[0][1])) + smooth_open(tp, move=False) + \
        smooth_open([tp[-1]] + lip, move=False) + 'L-20 %s Z' % f(VH)
    g = s.lin([(0, mix(P['gr_l'], S_HAZE, 0.45)), (0.08, mix(P['gr_l'], S_HAZE, 0.15)), (0.28, P['gr_m']),
               (0.65, P['gr_d']), (1, P['gr_dd'])], 0, 500, 0, 720, user=True)
    # the cliff face below the lip: stacked, weathered strata, moonlit on their upper edges,
    # dissolving into the cloud below
    rx_ = lambda y: xb + 10 + 34 * ((y - yb) / (VH - yb)) ** 1.3 + 6 * nz(y / 17 + 9)
    face = [(xb - 14, yb + 4)] + lip + [(xb + 80, VH + 10)]
    for i in range(10, 0, -1):
        y = yb + 4 + (VH - yb) * i / 10
        face.append((rx_(y), y))
    face.append((xb + 2, yb + 12))
    s.path(smooth_open(face) + 'Z', s.lin([(0, P['rock_dd']), (0.4, mix(P['rock_dd'], S_HAZE, 0.25)),
                                           (1, mix(P['rock_d'], S_HAZE, 0.75))], 0, yb, 0, VH, user=True))
    y = yb + 10
    k = 0
    while y < VH - 10:
        hgt = rng.uniform(22, 40) * (1 + (y - yb) / 300)
        lx0 = s_edge_x(y) + 10
        rx0 = rx_(y) - rng.uniform(2, 8)
        lx1 = s_edge_x(y + hgt) + 8
        rx1 = rx_(y + hgt) - rng.uniform(4, 12)
        slab = [(lx0, y + 3), (lx0 + (rx0 - lx0) * 0.5, y - 1), (rx0, y + 2), (rx1, y + hgt), (lx1, y + hgt)]
        fade = max(0.0, 1 - (y - yb) / (VH - yb)) ** 0.7
        s.path(smooth_closed(slab, 0.5), P['rock_d'] if k % 2 == 0 else P['rock_dd'], 0.35 * fade)
        s.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.2" stroke-opacity="%.2f" stroke-linecap="round"/>' % (
            smooth_open([(lx0 + 4, y + 3), (lx0 + (rx0 - lx0) * 0.5, y - 1), (rx0 - 2, y + 2)]), P['rock_l'], 0.22 * fade))
        y += hgt + rng.uniform(2, 6)
        k += 1
    s.path(d, g)
    clip = 'M-20 -10 L%s -10 L%s %s' % (f(xb - 10), f(xb - 10), f(yb + 1)) + \
        smooth_open([(xb - 10, yb + 1)] + lip, move=False) + 'L-20 %s Z' % f(VH + 10)
    s.defs.append('<clipPath id="plat"><path d="%s"/></clipPath>' % clip)
    s.open('clip-path="url(#plat)"')
    # broad moonlit and shadowed patches (the light is soft and comes from the east)
    moon = glow_grad(s, '#b8c2f0', 0.26)
    shd = glow_grad(s, '#0c1030', 0.4)
    for x in place_along(rng, 0, xb, lambda x: rng.uniform(300, 460)):
        s.ellipse(x, rng.uniform(620, 700), rng.uniform(200, 320), rng.uniform(30, 50), shd)
    for x in place_along(rng, 120, xb - 80, lambda x: rng.uniform(240, 380)):
        s.ellipse(x, rng.uniform(548, 620), rng.uniform(120, 240), rng.uniform(14, 26), moon)
    # violet hollows and long wind-combed sheens of moonlight across the grass
    vio = glow_grad(s, '#4b4886', 0.32)
    for x in place_along(rng, 60, xb, lambda x: rng.uniform(380, 620)):
        s.ellipse(x, rng.uniform(570, 690), rng.uniform(160, 300), rng.uniform(22, 40), vio)
    sheen = []
    for x in place_along(rng, 0, xb, lambda x: rng.uniform(60, 160)):
        y = rng.uniform(530, 700)
        ln = rng.uniform(60, 180) * (0.6 + 0.6 * (y - 530) / 170)
        th = rng.uniform(1.2, 2.6) * (0.7 + (y - 530) / 170)
        sheen.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - ln / 2), f(y), f(x), f(y - th), f(x + ln / 2), f(y),
                                                         f(x), f(y + th * 0.5), f(x - ln / 2), f(y)))
    s.path(''.join(sheen), P['gr_h'], 0.1)
    # a faint trodden track that simply gives out in the middle of the plateau
    ptop, pbot = path_edges(nz, W, 582, 610, 5)
    pe = 1500
    xs = list(range(-20, pe, 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.55), (0.55, P['path_m'], 0.35), (1, P['path_m'], 0)], -20, 0, pe, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # back-edge stones, the old ring (a ruin: only the far arc still stands), the sentinel
    stones = []
    for x, b, w, h, ln in ((520, 530, 34, 96, -0.05), (566, 534, 20, 54, 0.06), (1220, 526, 42, 124, 0.07),
                           (2620, 534, 38, 112, -0.06)):
        stones.append((b, 'm', x, w, h, ln))
    ring_c, ring_r = 1860, 150
    for i, a in enumerate((-2.85, -2.45, -2.0, -1.45, -0.95, -0.5, -0.2)):
        x = ring_c + math.cos(a) * ring_r
        b = 546 + math.sin(a) * 30
        near_k = 1 - (546 - b) / 30
        h = (30 + 8 * rng.random()) * (0.8 + 0.35 * near_k)
        if i in (3, 6):
            stones.append((b + 4, 'l', x, 40 + 10 * near_k, 13, 0))       # fallen
        else:
            stones.append((b, 'm', x, (15 + rng.uniform(0, 4)) * (0.85 + 0.3 * near_k), h, rng.uniform(-0.05, 0.05)))
    for x, b, w, h in ((900, 536, 54, 22), (1500, 528, 40, 16), (2300, 538, 62, 24), (2480, 530, 30, 12)):
        stones.append((b, 'l', x, w, h, 0))
    stones.sort()
    for b, kind, x, w, h, ln in stones:
        if kind == 'm':
            menhir(s, x, b, w, h, rng, P, 1, ln)
        else:
            low_stone(s, x, b, w, h, rng, P, 1)
    # silver grass: pale tips along the back edge, texture mid-plateau, dark clumps in front
    bl, bm, bd, bh = [], [], [], []
    for x in place_along(rng, 0, xb - 30, lambda x: rng.uniform(14, 32)):
        bl.append((x, top(x) + rng.uniform(3, 20), rng.uniform(7, 13), 3))
    for x in place_along(rng, 0, xb - 40, lambda x: rng.uniform(14, 34)):
        y = rng.uniform(545, 668)
        if y > s_edge_x_inv(x) - 6:
            continue
        if ptop(x) - 6 < y < pbot(x) + 6 and x < pe:
            y = rng.choice([ptop(x) - 3, pbot(x) + 6])
        k = (y - 545) / 123
        bm.append((x, y, rng.uniform(8, 14) * (0.8 + 0.5 * k), 4))
        if rng.random() < 0.5:
            bh.append((x + rng.uniform(-6, 6), y - 2, rng.uniform(7, 12) * (0.8 + 0.5 * k), 2))
    for x in place_along(rng, 0, xf - 10, lambda x: rng.uniform(16, 36)):
        y = rng.uniform(665, 730)
        if y > s_edge_x_inv(x) + 4:
            continue
        bd.append((x, y, rng.uniform(16, 30), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.5)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.75)
    s.path(tufts_d(bh, rng), P['gr_h'], 0.45)
    s.path(tufts_d(bd, rng), P['gr_dd'])
    # tiny closed night flowers and a few points of dew catching the light
    fl = []
    for x in place_along(rng, 0, xb - 40, lambda x: rng.uniform(40, 110)):
        y = rng.uniform(top(x) + 12, 712)
        if y > s_edge_x_inv(x) - 4:
            continue
        fl.append((x, y, rng.uniform(1.4, 2.4)))
    flower_dots(s, fl[::2], '#c9cff4')
    flower_dots(s, fl[1::2], '#e9dcf4')
    dew = glow_grad(s, '#dfe6ff', 0.6)
    for x in place_along(rng, 300, xb - 100, lambda x: rng.uniform(360, 620)):
        y = rng.uniform(560, 690)
        if y > s_edge_x_inv(x) - 10:
            continue
        s.circle(x, y, 9, dew)
        s.circle(x, y, 1.4, '#f4f6ff')
    s.close()
    # the lip: overhanging grass, a few loose stones, a thin line of moonlight
    over = []
    for x_, y_ in lip[:12]:
        over.append((x_ - 6, y_ + 4, rng.uniform(10, 18), 4))
    s.path(tufts_d(over, rng), P['gr_d'])
    s.path(tufts_d(over[::2], rng), P['gr_h'], 0.45)
    for i in (2, 6):
        x_, y_ = lip[i]
        low_stone(s, x_ - 20, y_ + 6, rng.uniform(26, 40), rng.uniform(12, 18), rng, P, 1)
    s.add('<path d="%s" fill="none" stroke="#c4cdf4" stroke-width="2" stroke-opacity="0.5" stroke-linecap="round"/>'
          % smooth_open([(xb - 140, top(xb - 140) + 1), (xb - 10, yb + 1)] + lip[:11]))
    # cloud breathing up the cliff from below
    puff = puff_grad(s, '#c9c5ee', 0.42)
    for _ in range(12):
        y = rng.uniform(600, 750)
        x = rng.uniform(s_edge_x(y) - 10, W + 40)
        r = rng.uniform(40, 100) * (0.6 + 0.6 * (y - 600) / 150)
        s.ellipse(x, y, r * 1.9, r * 0.65, puff)
    return s


def s_edge_x_inv(x):
    """For a ground x, the y below which the plateau is gone (big when far from the lip)."""
    xb, yb, xf, yf = S_EDGE
    if x <= xf:
        return 9999
    if x >= xb:
        return yb
    return yb + (xb - x) / (xb - xf) * (yf - yb)


def sky_fore():
    W = layer_w(SKY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('sky-fore')
    P = toward(S_PAL, S_SHADOW, 0.3)
    s.open('filter="%s"' % s.blur(2.2))
    items = []
    # only where the plateau is under the fore layer (it ends before the lip at the end camera)
    end_fore = 2950
    for x in place_along(rng, 40, end_fore, lambda x: rng.uniform(380, 720)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(718, 742), rng.uniform(30, 62), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    # a few tall seed-heads, silver at the tips
    tips = []
    for x in place_along(rng, 300, end_fore, lambda x: rng.uniform(700, 1200)):
        for k in range(rng.randint(2, 4)):
            bx = x + rng.uniform(-30, 30)
            ht = rng.uniform(70, 120)
            lean = rng.uniform(-14, 14)
            s.add('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="%s" stroke-width="2"/>' % (
                f(bx), f(VH + 4), f(bx + lean * 0.3), f(VH - ht * 0.6), f(bx + lean), f(VH - ht), P['gr_d']))
            tips.append((bx + lean, VH - ht, 3.5, 7))
    s.add('<g fill="%s" fill-opacity="0.55">%s</g>' % (mix(P['gr_h'], S_SHADOW, 0.2), ''.join(
        '<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (f(x), f(y), f(rx), f(ry)) for x, y, rx, ry in tips)))
    s.close()
    return s


def build_sky():
    W = SKY_W
    out = {
        'sky': sky_night(),
        'far': sky_far(),
        'mid': sky_mid(),
        'near': sky_near(),
        'ground': sky_ground(),
        'fore': sky_fore(),
    }
    xb, yb, xf, yf = S_EDGE
    layout = {
        'world': 'sky', 'width': W, 'height': VH, 'band': [550, 640],
        'spawn': {'x': 150, 'y': 600}, 'exit': {'x': 99999},
        'tint': {'ambient': '#a9b0e8', 'shadow': S_SHADOW},
        'points': {
            'horizonLight': {'x': S_LIGHT[0], 'y': S_LIGHT[1]},
            'horizonY': S_HORIZON,
            'edge': {'xBack': xb, 'yBack': yb, 'xFront': xf, 'yFront': yf},
            'galaxy': {'x0': 60, 'y0': 470, 'x1': 1240, 'y1': -40, 'width': 70, 'bend': GAL_BEND},
            'ring': {'x': 1860, 'y': 534},
        },
    }
    return out, layout
