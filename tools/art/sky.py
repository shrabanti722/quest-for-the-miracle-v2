# World 6 - The Silent Sky (v2, board 03 top).
#
# Executed inside tools/gen-art.py's namespace (every helper there is a global here).
# Defines build_sky() -> (layers, layout).
#
# A grassy plateau with white flowers and scattered boulders under a midnight-blue
# sky with a soft Milky Way and clouds. Tall standing stones and cliff ruins with an
# aqueduct to the west (where the journey came from), a misty valley, and far to the
# east a castle with warm lights on its hill and the last warmth of dusk on the
# horizon. Light: the warm horizon glow from the east (sun = 1) plus a cool sky light.
#
# Everything very far away (stars, Milky Way, clouds, the far range, the castle and
# the knoll where the final tree will appear) lives in the fixed sky layer, so the
# journey constellation, the warm star and the horizon tree (drawn by SkyScene) stay
# aligned with it. The scene draws the constellation; the tree is a separate sprite
# (sky/horizon-tree.svg) that fades in when the constellation is complete.

exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())

SKY_W = 3200
S_H = 440                 # horizon in the sky layer
S_GLOW = (1090, 446)      # the last warmth of dusk, behind the castle
S_TREE = (962, 446)       # the final tree's foot on the far knoll (sky-layer coords)
S_STAR = (962, 380)       # the warm star at the end of the constellation
S_CASTLE = (1176, 452)
S_HAZE = '#56608f'
S_OVERLOOK = 1600
S_SMALL = (760, 2470)     # small overlooks (a flat stone each)
S_PAL = {
    'gr_dd': '#0d171d', 'gr_d': '#1a2b2a', 'gr_m': '#2d4636', 'gr_l': '#58724a', 'gr_h': '#cfcf8c',
    'rock_dd': '#171a28', 'rock_d': '#2e3244', 'rock_m': '#575b6c', 'rock_l': '#c2b29c', 'moss': '#5a6d48',
    'path_d': '#303c3e', 'path_m': '#4e5c58', 'path_l': '#7a8478',
    'shadow': '#070b18',
}
S_SHADOW = '#0c1124'
S_RIM = '#f3c493'          # warm rim light from the east horizon


def menhir(svg, x, base, w, h, rng, P, sun=1, lean=0.0, lichen=True, rim=S_RIM, rim_a=0.55):
    """A weathered standing stone: tapering slab, rounded worn top, warm-rimmed east face."""
    svg.ellipse(x - sun * w * 0.7, base + 2, w * 1.25, max(3, w * 0.17), P['shadow'], 0.45)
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
    top = [(tx - w * 0.36, base - h * 0.93 + tilt), (tx - w * 0.2, base - h * rng.uniform(0.96, 1.0)),
           (tx - w * 0.02, base - h * rng.uniform(0.93, 0.97) - tilt * 0.3), (tx + w * 0.14, base - h * rng.uniform(0.97, 1.01)),
           (tx + w * 0.3, base - h * 0.95 - tilt)]
    pts = L + top + R[::-1] + [(x + w * 0.5, base + 5), (x - w * 0.5, base + 5)]
    svg.path(smooth_closed(pts, 0.6), P['rock_d'])
    side = R if sun > 0 else L
    other = L if sun > 0 else R
    inner = [(sx + (ox - sx) * 0.4, sy) for (sx, sy), (ox, oy) in zip(side, other)]
    lit = inner + [top[-1] if sun > 0 else top[0]] + side[::-1] + [(side[0][0], base + 5)]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'], 0.85)
    svg.path(blob(tx + sun * w * 0.12, base - h * 0.92, w * 0.2, h * 0.035, rng, 7, 0.2), P['rock_l'], 0.25)
    d = []
    for _ in range(rng.randint(2, 4)):
        cx = x + rng.uniform(-0.25, 0.2) * w
        y0 = base - h * rng.uniform(0.35, 0.85)
        y1 = y0 + h * rng.uniform(0.12, 0.3)
        ww = max(1.2, w * 0.03)
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
            f(cx - ww), f(y0), f(cx - ww * 2 + rng.uniform(-3, 3)), f((y0 + y1) / 2), f(cx), f(y1),
            f(cx + ww * 1.2), f((y0 + y1) / 2), f(cx + ww), f(y0)))
    svg.path(''.join(d), P['rock_dd'], 0.55)
    if lichen:
        for _ in range(rng.randint(1, 3)):
            lx = x + rng.uniform(-0.3, 0.3) * w
            ly = base - h * rng.uniform(0.15, 0.6)
            svg.path(scallop(lx, ly, w * rng.uniform(0.1, 0.18), w * rng.uniform(0.06, 0.1), rng, 8, 0.3),
                     P['moss'], 0.5)
    rp = [(px - sun * 1.2, py) for px, py in side[1:]] + ([top[-1], top[-2]] if sun > 0 else [top[0], top[1]])
    sp_stroke(svg, smooth_open(rp), rim, max(1.2, w * 0.035), rim_a)
    items = [(x + rng.uniform(-w * 0.7, w * 0.7), base + rng.uniform(1, 6), rng.uniform(8, 15), 4) for _ in range(3)]
    svg.path(tufts_d(items, rng), P['gr_d'])
    svg.path(tufts_d(items[:2], rng), P['gr_l'], 0.6)


def rock(svg, x, base, w, h, rng, P, sun=1, rim=S_RIM, rim_a=0.5, moss=True):
    """A rounded boulder: dark mass, lit east shoulder, a warm rim, a little moss on top."""
    svg.ellipse(x - sun * w * 0.15, base + 1, w * 0.66, max(2, h * 0.16), P['shadow'], 0.45)
    pts = blob_pts(x, base - h * 0.48, w / 2, h / 2, rng, 10, 0.1)
    pts = [(px, min(py, base + 2)) for px, py in pts]
    svg.path(smooth_closed(pts), P['rock_d'])
    lit = blob_pts(x + sun * w * 0.14, base - h * 0.58, w * 0.32, h * 0.32, rng, 8, 0.12)
    svg.path(smooth_closed(lit), P['rock_m'], 0.8)
    svg.path(blob(x + sun * w * 0.2, base - h * 0.82, w * 0.15, h * 0.09, rng, 7, 0.1), P['rock_l'], 0.45)
    # rim along the upper east quarter of the outline
    cx, cy = x, base - h * 0.48
    arc = sorted([p for p in pts if p[1] < cy + h * 0.1 and (p[0] - cx) * sun > -w * 0.1],
                 key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
    if len(arc) >= 3:
        sp_stroke(svg, smooth_open(arc), rim, max(1.0, w * 0.025), rim_a)
    if moss and 'moss' in P:
        svg.path(scallop(x - sun * w * 0.08, base - h * 0.92, w * 0.24, h * 0.08, rng, 10, 0.25), P['moss'], 0.7)


def flat_stone(svg, x, base, w, h, rng, P, sun=1):
    """A low flat slab to stand or sit on (overlooks)."""
    svg.ellipse(x - sun * w * 0.05, base + 3, w * 0.62, max(3, h * 0.45), P['shadow'], 0.5)
    pts = [(x - w / 2, base), (x - w * 0.46, base - h * 0.75), (x - w * 0.2, base - h), (x + w * 0.25, base - h * 0.98),
           (x + w * 0.5, base - h * 0.62), (x + w * 0.46, base + 1)]
    svg.path(smooth_closed(pts, 0.6), P['rock_d'])
    top = [(x - w * 0.42, base - h * 0.72), (x - w * 0.18, base - h * 0.98), (x + w * 0.24, base - h * 0.96),
           (x + w * 0.45, base - h * 0.62), (x + w * 0.1, base - h * 0.52), (x - w * 0.3, base - h * 0.55)]
    svg.path(smooth_closed(top, 0.7), P['rock_m'], 0.9)
    sp_stroke(svg, smooth_open(top[1:4]), S_RIM, 1.2, 0.5)


def cairn(svg, x, base, s, rng, P):
    for i, (w, h) in enumerate(((22, 9), (16, 8), (11, 7), (7, 5))):
        y = base - sum(hh for _, hh in ((22, 9), (16, 8), (11, 7), (7, 5))[:i]) * s
        rock(svg, x + rng.uniform(-1.5, 1.5) * s, y + 1, w * s, h * s + 1, rng, P, 1, rim_a=0.4, moss=False)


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


def night_cloud(svg, cx, cy, w, h, rng, shade, mid, lit, a=0.8):
    """A soft night cloud: a dark body, a paler upper-west mass, and a lit belly / east edge."""
    n = max(6, int(w / 30))
    puffs = []
    for _ in range(n):
        u = rng.uniform(-1, 1)
        prof = math.sqrt(max(0.0, 1 - u * u))
        r = h * (0.4 + 0.6 * prof) * rng.uniform(0.75, 1.15)
        puffs.append((cx + u * w / 2, cy - prof * h * rng.uniform(0.15, 0.5), r))
    gs = puff_grad(svg, shade, a * 0.85)
    gm = puff_grad(svg, mid, a * 0.5)
    gl = puff_grad(svg, lit, a * 0.55)
    flat = min(1.0, h / 60)            # thin clouds are long wisps, big ones are billowy
    sx, sy = 1.25 + (1 - flat) * 1.4, 0.95 - (1 - flat) * 0.45
    for px, py, r in puffs:
        svg.ellipse(px, py + r * 0.15, r * sx, r * sy, gs)
    for px, py, r in puffs:
        svg.ellipse(px - r * 0.12, py - r * 0.2, r * sx * 0.62, r * sy * 0.55, gm)
    for px, py, r in puffs:
        if px > cx - w * 0.3:
            svg.ellipse(px + r * 0.25, py + r * 0.45, r * sx * 0.7, r * 0.26, gl)


# --------------------------------------------------------------------------
def sky_night():
    s = Svg(VW, VH)
    rng = random.Random('sky2-night')
    H = S_H
    s.rect(0, 0, VW, VH, s.lin([(0, '#0a1029'), (0.22, '#111b45'), (0.42, '#1c2a5e'), (0.54, '#2a3a72'),
                                (0.6, '#3d4a80'), (H / VH, '#5b5d8c'), (1, '#5b5d8c')]))
    # the last warmth of dusk low in the east, a cool glow in the west
    gx, gy = S_GLOW
    s.ellipse(gx, gy, 980, 300, s.rad([(0, '#f0aa7c', 0.7), (0.3, '#c07e8a', 0.36), (0.65, '#5e5a8c', 0.14),
                                       (1, '#5e5a8c', 0)]))
    s.ellipse(gx, gy - 2, 360, 70, glow_grad(s, '#ffc58e', 0.75))
    s.ellipse(gx - 20, gy - 4, 120, 18, glow_grad(s, '#fff0cf', 0.8))
    s.ellipse(120, 430, 520, 160, glow_grad(s, '#5f6fae', 0.25))
    # --- the Milky Way: a soft band from the low west up across the sky
    ax0, ay0, ax1, ay1 = 40, 400, 900, -70
    ang = math.atan2(ay1 - ay0, ax1 - ax0)
    deg = math.degrees(ang)
    nx, ny = -math.sin(ang), math.cos(ang)
    bend = -30
    glow1 = s.rad([(0, '#7f8fd6', 0.16), (0.5, '#6c7bc4', 0.07), (1, '#6c7bc4', 0)])
    glow2 = s.rad([(0, '#c9c6ee', 0.12), (0.45, '#aeb0e2', 0.05), (1, '#aeb0e2', 0)])
    core = s.rad([(0, '#f2e6f4', 0.2), (0.4, '#c6b8e6', 0.08), (1, '#c6b8e6', 0)])
    dust = s.rad([(0, '#080d26', 0.32), (0.6, '#080d26', 0.12), (1, '#080d26', 0)])
    P_ = lambda t, off: (ax0 + (ax1 - ax0) * t + nx * (off + bend * math.sin(math.pi * t)),
                         ay0 + (ay1 - ay0) * t + ny * (off + bend * math.sin(math.pi * t)))
    for i in range(12):
        t = (i + rng.uniform(-0.3, 0.3)) / 11
        cx, cy = P_(t, rng.gauss(0, 12))
        wv = 0.6 + 0.4 * math.sin(t * math.pi)
        s.ellipse(cx, cy, rng.uniform(170, 250), rng.uniform(60, 90) * wv, glow1,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg, f(cx), f(cy)))
    for i in range(8):
        t = 0.1 + (i + rng.uniform(-0.3, 0.3)) / 8 * 0.8
        cx, cy = P_(t, rng.uniform(-6, 6))
        s.ellipse(cx, cy, rng.uniform(110, 160), rng.uniform(22, 34), glow2,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg, f(cx), f(cy)))
    cx, cy = P_(0.55, 0)
    s.ellipse(cx, cy, 150, 46, core, extra=' transform="rotate(%.1f %s %s)"' % (deg, f(cx), f(cy)))
    for i in range(7):
        t = 0.16 + (i + rng.uniform(-0.2, 0.2)) / 7 * 0.72
        cx, cy = P_(t, rng.uniform(-10, 14))
        s.ellipse(cx, cy, rng.uniform(60, 120), rng.uniform(4, 9), dust,
                  extra=' transform="rotate(%.1f %s %s)"' % (deg + rng.uniform(-8, 8), f(cx), f(cy)))
    # star dust along the band
    buckets = {}
    for _ in range(820):
        t = rng.random()
        x, y = P_(t, rng.gauss(0, 30) * (0.6 + 0.4 * math.sin(t * math.pi)))
        if y > H - 40 or x < 0 or x > VW or y < 0:
            continue
        col = rng.choice(['#ffffff', '#dfe4ff', '#f2e4f4'])
        op = rng.choice([0.22, 0.38, 0.55])
        buckets.setdefault((col, op), []).append((x, y, rng.uniform(0.4, 0.85)))
    # field stars everywhere (thinning toward the warm horizon)
    for _ in range(230):
        x, y = rng.uniform(6, VW - 6), rng.uniform(6, H - 40)
        if y > 300 and abs(x - gx) < 380 and rng.random() < 0.7:
            continue
        op = rng.choice([0.3, 0.45, 0.6, 0.8])
        col = rng.choice(['#f4f6ff', '#f4f6ff', '#dfe8ff', '#fff2e0'])
        buckets.setdefault((col, op), []).append((x, y, rng.uniform(0.55, 1.15)))
    for (col, op), items in sorted(buckets.items()):
        star_dots(s, items, col, op)
    # a few brighter sparkles (kept away from the constellation's stars)
    for _ in range(16):
        x, y = rng.uniform(30, VW - 30), rng.uniform(20, 330)
        if min(math.hypot(x - a, y - b) for a, b in JOURNEY_STARS) < 46:
            continue
        r = rng.uniform(3.5, 6.5)
        s.circle(x, y, r * 2.2, glow_grad(s, '#c9d6ff', 0.3))
        sparkle(s, x, y, r, '#eef3ff', 0.75)
    # --- clouds: soft banks, deep blue on top, their bellies catching the warm east
    clouds = [(1150, 246, 340, 74, 1.0), (1010, 300, 250, 44, 0.85), (1236, 160, 220, 42, 0.7),
              (380, 330, 440, 40, 0.6), (150, 292, 240, 30, 0.5), (690, 376, 360, 26, 0.6)]
    for cx, cy, w, h, a in clouds:
        warm = max(0.0, 1 - abs(cx - gx) / 700)
        night_cloud(s, cx, cy, w, h, rng, '#26306a', mix('#5d6aa6', '#9c8fb6', warm),
                    mix('#8f9ad0', '#ffc9a6', warm), a)
    # --- far mountain range on the horizon (bluish, lit toward the glow)
    nz = Noise('sky2-range')
    peaks = [(90, 46, 220), (330, 34, 200), (640, 52, 260), (790, 26, 140), (1280, 30, 200)]

    def rng_y(x):
        y = H + 4 - 10 * (0.5 + 0.5 * nz.fbm(x / 90))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 4 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.2 * (0.94 + 0.06 * nz(x / 25)))
        # the far knoll where the tree will stand
        y = min(y, S_TREE[1] - 2 + 18 * ((x - S_TREE[0]) / 110) ** 2 if abs(x - S_TREE[0]) < 110 else y)
        return y
    s.path(ridge_d(0, VW, rng_y, VH, 8), s.lin([(0, '#4a5288'), (0.5, '#3a4176'), (1, '#323a6c')], 0, H - 50, 0, H + 40, user=True))
    # warm-lit east faces near the glow
    for px, ph, pw in peaks:
        if abs(px - gx) > 700:
            continue
        pts = [(px, rng_y(px))]
        for i in range(1, 9):
            xx = px + i * pw / 8
            pts.append((xx, rng_y(xx) + 1))
        pts.append((px + pw * 0.9, H + 8))
        pts.append((px + pw * 0.1, H + 8))
        s.path(smooth_open(pts) + 'Z', '#a07a8e', 0.35)
    vband(s, VW, H - 60, H + 12, '#8a7fa8', 0, 0.45)
    # the knoll itself, a little nearer and darker
    kx, ky = S_TREE
    s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(kx - 150), f(H + 14), f(kx - 40), f(ky - 6), f(kx), f(ky - 4),
                                                 f(kx + 60), f(ky - 4), f(kx + 170), f(H + 14)), '#2b3264')
    sp_stroke(s, 'M%s %sQ%s %s %s %s' % (f(kx - 30), f(ky - 4), f(kx + 40), f(ky - 6), f(kx + 120), f(ky + 4)),
              '#e7b08c', 1.2, 0.45)
    # --- the castle on its hill, with warm windows, and its bridge running west
    cx, cb = S_CASTLE
    hill = [(1000, H + 40), (1060, cb + 12), (1110, cb + 2), (1176, cb - 2), (1250, cb + 4), (1300, cb + 18), (1300, H + 40)]
    s.path(smooth_open(hill) + 'Z', '#262c58')
    sp_stroke(s, smooth_open(hill[1:6]), '#d79f86', 1.2, 0.4)
    arcade(s, 1004, 1104, cb + 14, cb + 36, 6, '#252b55', '#c99a8a', rng=rng, pier=0.34)
    castle(s, cx, cb + 1, 0.82, rng, '#2a2f5c', '#7c6c8c', '#ffc77e', glow='#ffbf86')
    vband(s, VW, H + 6, H + 60, '#6f6c98', 0.3, 0.9, extend=VH)
    return s


def sky_far():
    lw = layer_w(SKY_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('sky2-far')
    nz = Noise('sky2-far-n')
    # far blue hills in the west, sinking into a valley of cloud
    hills = [(60, 470 - 70, 260), (330, 470 - 40, 230), (560, 470 - 26, 180)]

    def hy(x):
        y = 490
        for px, ph, pw in hills:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 490 - (490 - ph) * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.1 * (0.95 + 0.05 * nz(x / 30)))
        return y
    s.path(ridge_d(0, 820, hy, 560, 12), s.lin([(0, '#3a4378'), (1, '#2b3266')], 0, 400, 0, 520, user=True))
    sp_stroke(s, smooth_open([(x, hy(x) + 1) for x in range(40, 700, 12)]), '#8e8fbf', 1.2, 0.35)
    # the misty valley: banked cloud from the horizon down, warm on the east side
    s.rect(0, 478, lw, VH - 478, s.lin([(0, '#7a77a6'), (0.2, '#59608f'), (1, '#323a6a')], 0, 478, 0, VH, user=True))
    for i, (y, a) in enumerate(((482, 0.9), (500, 0.95), (526, 1.0), (560, 1.0))):
        k = i / 3
        lit = mix('#a49cc0', '#c7b2c0', 0.3)
        cloud_bank(s, -20, lw + 20, y, 80 + 100 * k, 160 + 160 * k, 5 + 6 * k, 10 + 10 * k, 60 + 80 * k, rng,
                   lit, mix('#7a78a8', '#5b6292', k), mix('#525a8c', '#323a6a', k), '#f2e6ee', 0.25 + 0.15 * k, a)
    # a warm sheen on the east side of the mist
    s.ellipse(lw - 220, 492, 520, 34, glow_grad(s, '#e8b496', 0.3))
    vband(s, lw, 470, 500, '#8c86b0', 0.5, 0)
    return s


def sky_mid():
    lw = layer_w(SKY_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('sky2-mid')
    nz = Noise('sky2-mid-n')
    body, body_l, body_d = '#2b3158', '#9a8296', '#1e2346'

    def cliff(x0, x1, top, rng_):
        """A tall cliff with a flat, broken top and a stepped east face."""
        w = x1 - x0
        pts = [(x0 - 10, VH), (x0 - 6, top + 150), (x0 + 4, top + 70), (x0 + w * 0.08, top + 26),
               (x0 + w * 0.16, top + 4)]
        for i in range(1, 6):
            pts.append((x0 + w * (0.16 + 0.13 * i), top + rng_.uniform(-6, 8)))
        pts += [(x1 - w * 0.08, top + 10), (x1 - 4, top + 40), (x1 + 2, top + 64), (x1 - 2, top + 96),
                (x1 + 8, top + 130), (x1 + 12, top + 200), (x1 + 16, VH)]
        s.path(smooth_closed(pts, 0.35), body)
        # warm light on the east face and along the top edge
        face = [(x1 - w * 0.2, top + 14), (x1 - w * 0.08, top + 10), (x1 - 4, top + 40), (x1 + 2, top + 64),
                (x1 - 2, top + 96), (x1 + 8, top + 130), (x1 + 12, top + 200), (x1 + 16, VH), (x1 - w * 0.24, VH)]
        s.path(smooth_closed(face, 0.35), body_l, 0.22)
        sp_stroke(s, smooth_open(pts[4:-1], 0.35), '#d9a58c', 1.5, 0.5)
        # strata and crevices
        d = []
        for k in range(6):
            y = top + 30 + k * rng_.uniform(34, 56)
            xa = x0 + rng_.uniform(4, 30)
            xb = x1 - rng_.uniform(4, 30)
            d.append('M%s %sQ%s %s %s %s' % (f(xa), f(y), f((xa + xb) / 2), f(y + rng_.uniform(-5, 5)), f(xb), f(y + rng_.uniform(-3, 3))))
        for k in range(4):
            x = x0 + w * rng_.uniform(0.15, 0.85)
            y = top + rng_.uniform(20, 120)
            d.append('M%s %sL%s %s' % (f(x), f(y), f(x + rng_.uniform(-6, 6)), f(y + rng_.uniform(60, 140))))
        sp_stroke(s, ''.join(d), body_d, 2.2, 0.55)
        return pts
    cliff(-30, 200, 236, rng)
    cliff(612, 726, 318, rng)
    # ruined towers on the cliff tops
    for x, top, w, h in ((70, 238, 34, 70), (138, 240, 22, 46), (650, 320, 26, 48)):
        t0 = top - h
        s.path(poly([(x - w / 2, top + 6), (x - w / 2, t0 + 6), (x - w / 4, t0), (x - w / 8, t0 + 8), (x + w / 6, t0 + 2),
                     (x + w / 2, t0 + 10), (x + w / 2, top + 6)]), body_d)
        s.rect(x + w * 0.12, t0 + 14, w * 0.38, h - 16, body_l, 0.25)
        for k in range(2):
            s.rect(x - w * 0.18, t0 + 16 + k * 18, 4, 8, '#14183a', 0.8)
    # the aqueduct between the cliffs (one span has fallen)
    arcade(s, 200, 616, 356, 400, 9, body_d, '#d7a58e', ruined=[5], rng=rng, pier=0.24)
    arcade(s, 206, 610, 400, 560, 6, mix(body_d, '#3a4170', 0.3), '#b8968e', rng=rng, pier=0.14, open_k=0.86)
    # cypresses on the cliff tops
    for x, base, h in ((24, 246, 62), (176, 250, 50), (190, 252, 36), (626, 330, 50), (712, 332, 40)):
        cypress(s, x, base, h, '#1b2244', '#5a5a7c', 1, rng)
    # --- the middle: low dark hills over the misty gorge, cypress groves
    hy = lambda x: 506 - 18 * (0.5 + 0.5 * nz.fbm(x / 160 + 4)) - 20 * math.exp(-((x - 1050) / 220) ** 2)
    s.path(ridge_d(700, lw, hy, VH, 18), s.lin([(0, '#2f3a5e'), (1, '#1f2746')], 0, 470, 0, 560, user=True))
    for x in (860, 884, 900, 1080, 1100, 1700, 1724, 1745, 1890):
        cypress(s, x, hy(x) + 4, rng.uniform(34, 58), '#151c38', '#4c5276', 1, rng)
    # --- a long viaduct striding across the mist toward the east
    arcade(s, 1240, 1700, 456, 520, 10, '#283058', '#d7a58e', ruined=[6], rng=rng, pier=0.26)
    vband(s, lw, 330, 540, '#4d5584', 0, 0.42, extend=VH)
    return s


def sky_near():
    lw = layer_w(SKY_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('sky2-near')
    nz = Noise('sky2-near-n')
    P = toward(S_PAL, S_HAZE, 0.18)

    def rim(x):
        y = 498 - 8 * (0.5 + 0.5 * nz.fbm(x / 240))
        y -= 70 * math.exp(-((x - 130) / 260) ** 2)       # the west rise with the tall stones
        y -= 10 * math.exp(-((x - 1300) / 300) ** 2)
        if x > lw - 420:
            y += (x - (lw - 420)) * 0.12                   # easing down toward the descent
        return y
    s.path(ridge_d(-20, lw + 20, rim, VH, 20),
           s.lin([(0, mix(P['gr_l'], '#c8b08a', 0.25)), (0.1, P['gr_m']), (1, P['gr_d'])], 0, 420, 0, 560, user=True))
    # dark conifers behind the tall stones
    for x, h in ((250, 120), (282, 150), (318, 96), (2420, 70), (2452, 92)):
        cypress(s, x, rim(x) + 6, h, mix(P['gr_dd'], '#1b2340', 0.4), mix(P['gr_l'], S_RIM, 0.3), 1, rng)
    # the tall standing stones of the west (board: the ruined pillars on the left)
    for x, w, h, ln in ((52, 62, 330, 0.01), (128, 46, 250, -0.02), (190, 30, 140, 0.03), (1060, 22, 82, -0.04),
                        (1580, 26, 96, 0.05), (1612, 14, 44, -0.06)):
        menhir(s, x, rim(x) + 8, w, h, rng, P, 1, ln, rim_a=0.6)
    # a fallen lintel across two of them
    s.path(poly([(96, rim(96) - 238), (160, rim(160) - 226), (162, rim(160) - 214), (98, rim(96) - 226)]), P['rock_d'])
    # boulders and white flowers along the rim
    for x, w, h in ((380, 54, 26), (430, 30, 16), (760, 40, 18), (1240, 64, 26), (1880, 50, 22), (2200, 36, 16)):
        rock(s, x, rim(x) + 6, w, h, rng, P, 1)
    fl = [(x, rim(x) + rng.uniform(3, 14), rng.uniform(1.0, 1.8)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(5, 16))]
    daisies(s, fl, '#dcdcd8', '#d8b860', 0.7)
    items = [(x, rim(x) + rng.uniform(2, 10), rng.uniform(5, 9), 3) for x in place_along(rng, 0, lw, lambda x: rng.uniform(14, 34))]
    s.path(tufts_d(items, rng), P['gr_h'], 0.3)
    vband(s, lw, 420, 520, S_HAZE, 0.0, 0.18)
    return s


def sky_ground():
    W = SKY_W
    s = Svg(W, VH)
    rng = random.Random('sky2-ground')
    nz = Noise('sky2-ground-n')
    P = S_PAL
    top = lambda x: 520 - 7 * nz.fbm(x / 210)
    g = s.lin([(0, mix(P['gr_l'], '#9a9a80', 0.3)), (0.08, P['gr_l']), (0.3, P['gr_m']), (0.62, P['gr_d']), (1, P['gr_dd'])],
              0, 505, 0, 720, user=True)
    s.path(ridge_d(-20, W + 20, top, VH, 30), g)
    # broad light and shadow: warm sheen on the upper grass, cool hollows in front
    for x in place_along(rng, 0, W, lambda x: rng.uniform(300, 460)):
        s.ellipse(x, rng.uniform(630, 700), rng.uniform(220, 340), rng.uniform(28, 48), glow_grad(s, '#060a14', 0.4))
    for x in place_along(rng, 100, W, lambda x: rng.uniform(260, 400)):
        s.ellipse(x, rng.uniform(540, 590), rng.uniform(140, 260), rng.uniform(12, 24), glow_grad(s, '#a6a26a', 0.22))
    # the trail: a faint trodden way all along the plateau, toward the east
    ptop, pbot = path_edges(nz, W, 584, 610, 6)
    xs = list(range(-20, W + 40, 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.0), (0.04, P['path_m'], 0.5), (0.9, P['path_m'], 0.5), (1, P['path_l'], 0.6)],
               -20, 0, W + 40, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    s.path(smooth_open([(x, ptop(x) + 2) for x in xs]) + 'L' + smooth_open([(x, ptop(x) + 6) for x in reversed(xs)])[1:] + 'Z',
           P['path_l'], 0.18)
    # back-edge stones and boulders
    things = []
    for x, w, h in ((250, 64, 30), (420, 40, 18), (980, 70, 32), (1230, 46, 22), (1500, 58, 26), (1716, 44, 20),
                    (1950, 76, 34), (2210, 48, 22), (2700, 66, 30), (2990, 50, 24)):
        things.append((top(x) + 22, 'r', x, w, h))
    for x, w, h, ln in ((560, 30, 92, -0.04), (590, 18, 46, 0.05), (2620, 34, 112, 0.05), (3080, 22, 64, -0.05)):
        things.append((top(x) + 20, 'm', x, w, h, ln))
    things.sort(key=lambda t: t[0])
    for t in things:
        if t[1] == 'r':
            rock(s, t[2], t[0], t[3], t[4], rng, P, 1)
        else:
            menhir(s, t[2], t[0], t[3], t[4], rng, P, 1, t[5])
    # the central overlook: a broad flat stone at the back of the trail, flowers around it
    flat_stone(s, S_OVERLOOK, 562, 120, 18, rng, P)
    rock(s, S_OVERLOOK - 96, 548, 30, 16, rng, P, 1)
    # small overlooks: a flat stone and a little cairn each
    for x in S_SMALL:
        flat_stone(s, x, 560, 76, 14, rng, P)
        cairn(s, x + 52, 552, 0.8, rng, P)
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
    s.path(tufts_d(bl, rng), P['gr_h'], 0.45)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bh, rng), P['gr_h'], 0.4)
    s.path(tufts_d(bd, rng), P['gr_dd'])
    # white flowers: drifts of daisies, denser around the overlooks
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(6, 22)):
        y = rng.uniform(top(x) + 8, 712)
        if ptop(x) < y < pbot(x):
            continue
        k = (y - 520) / 190
        fl.append((x, y, (1.3 + 2.6 * k) * rng.uniform(0.8, 1.2)))
    for cx in (S_OVERLOOK, ) + S_SMALL:
        for _ in range(46):
            x = cx + rng.gauss(0, 90)
            y = rng.uniform(548, 580) if rng.random() < 0.6 else rng.uniform(616, 700)
            k = (y - 520) / 190
            fl.append((x, y, (1.4 + 2.6 * k) * rng.uniform(0.8, 1.2)))
    stems(s, [(x, y, r * 3) for x, y, r in fl if r > 2.4], P['gr_m'], 0.8)
    daisies(s, fl, '#ecebe2', '#e2bb55')
    # dew catching the warm light
    dew = glow_grad(s, '#ffe7c2', 0.5)
    for x in place_along(rng, 200, W, lambda x: rng.uniform(320, 560)):
        y = rng.uniform(560, 690)
        s.circle(x, y, 8, dew)
        s.circle(x, y, 1.3, '#fff6e6')
    # front boulders, half cut by the frame
    for x, w, h in ((120, 230, 96), (900, 130, 50), (1380, 250, 92), (2050, 140, 52), (2860, 240, 100)):
        rock(s, x, 766, w, h, rng, toward(P, S_SHADOW, 0.3), 1, rim_a=0.4)
    return s


def sky_fore():
    W = layer_w(SKY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('sky2-fore')
    P = toward(S_PAL, S_SHADOW, 0.45)
    s.open('filter="%s"' % s.blur(2.0))
    items = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(320, 620)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(718, 742), rng.uniform(30, 64), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 300, W, lambda x: rng.uniform(900, 1500)):
        rock(s, x, 770, rng.uniform(160, 230), rng.uniform(70, 90), rng, P, 1, rim_a=0.25, moss=False)
    fl = []
    for x in place_along(rng, 60, W, lambda x: rng.uniform(40, 120)):
        fl.append((x, rng.uniform(690, 716), rng.uniform(3.2, 4.6)))
    stems(s, [(x, y, 26) for x, y, r in fl], P['gr_d'], 0.9)
    daisies(s, fl, mix('#ecebe2', S_SHADOW, 0.45), '#8a7740')
    s.close()
    return s


def horizon_tree():
    """The final tree as a small far silhouette (sky/horizon-tree.svg, 160 x 110,
    foot at (80, 108)). Drawn by SkyScene on the knoll when the constellation completes."""
    s = Svg(160, 110)
    rng = random.Random('sky2-htree')
    s.ellipse(80, 54, 76, 50, glow_grad(s, '#ffd6a6', 0.35))
    trunk = '#1c2148'
    s.path(poly([(74, 108), (77, 80), (73, 66), (79, 70), (84, 60), (86, 72), (83, 82), (86, 108)]), trunk)
    s.path(poly([(79, 76), (60, 62), (62, 60), (80, 72)]), trunk)
    s.path(poly([(83, 74), (110, 58), (111, 61), (84, 77)]), trunk)
    cl = []
    for i in range(18):
        u = rng.uniform(-1, 1)
        tp = math.sqrt(max(0.0, 1 - u * u))
        cl.append((80 + u * 58, 52 - tp * 22 * rng.uniform(0.5, 1) + rng.uniform(0, 10), rng.uniform(9, 15)))
    for cx, cy, r in cl:
        s.circle(cx, cy, r, '#232a56')
    for cx, cy, r in cl:
        if cx > 84:
            s.circle(cx + r * 0.3, cy - r * 0.3, r * 0.55, '#b68a86', 0.35)
    sp_stroke(s, smooth_open([(96, 30), (124, 40), (138, 56)]), '#ffd2a0', 1.2, 0.6)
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
    G = f.__globals__          # f() reads gen-art's own DEC
    G['DEC'] = 1
    horizon_tree().save(os.path.join('sky', 'horizon-tree.svg'))
    G['DEC'] = 0
    layout = {
        'world': 'sky', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 150, 'y': 600}, 'exit': {'x': 3110},
        'tint': {'ambient': '#9fa6d8', 'shadow': S_SHADOW},
        'points': {
            'overlook': {'x': S_OVERLOOK, 'y': 562},
            'smallOverlooks': [{'x': x, 'y': 560} for x in S_SMALL],
            'warmStar': {'x': S_STAR[0], 'y': S_STAR[1]},
            'tree': {'x': S_TREE[0], 'y': S_TREE[1]},
            'horizonY': S_H,
        },
    }
    return out, layout
