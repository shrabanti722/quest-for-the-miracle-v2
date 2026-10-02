# World 3 - Mountain of Effort (late afternoon at altitude).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_mountain() -> (layers, layout), like build_lake().
#
# One source of truth for the slope: MT_CTRL (band centre control points) is
# interpolated with a monotone cubic, sampled every 20 px and exported as
# layout.points.path = [[x, yCentre, halfDepth], ...]. The scene interpolates
# those samples linearly, the ground layer paints the path from the same samples.
#
# Composition notes:
#  * the low sun is on the LEFT (sky x~420), so lit faces point left (sun=-1);
#  * the wind blows downhill from the RIGHT, pines lean left;
#  * below the climbing path the mountain face dissolves into cloud: under it the
#    near/mid/far layers show the mountain falling away into cloud, and far
#    below the whole journey (pink forest, golden lake glint, valley mist);
#  * the goal peak (with the light) is a separate sprite (peak.svg) so the
#    scene can let cloud take it during the last stretch.

MT_W = 5000
MT_HAZE = '#d9cde6'
MT_LOW = '#e6d8e8'          # the haze far below (cloud sea / lowlands)
MT_SHADOW = '#2f3460'
MT_SUN = (420, 236)
MT_PAL = {
    'trunk': '#3d2c42', 'trunk_l': '#c08a6c',
    'leaf_dd': '#1c3446', 'leaf_d': '#29505c', 'leaf_m': '#41736d', 'leaf_l': '#86a983', 'leaf_h': '#f3dca2',
    'bl_dd': '#8a4a8f', 'bl_d': '#b067a8', 'bl_m': '#df95c6', 'bl_l': '#f7c0d8', 'bl_h': '#fff0e0',
    'rock_dd': '#3c3f70', 'rock_d': '#575b90', 'rock_m': '#8586b8', 'rock_l': '#ecd3d2', 'moss': '#9aae7c',
    'gr_dd': '#29434e', 'gr_d': '#3c5f5f', 'gr_m': '#678a70', 'gr_l': '#a8b383', 'gr_h': '#f1dba2',
    'path_d': '#8f8398', 'path_m': '#c2b5bf', 'path_l': '#efdccf',
    'snow': '#f7f3fb', 'snow_sh': '#c4c4e4', 'shadow': '#2a2c58',
}
MT_SUMMIT = (3740, 298)
MT_SUM_X0, MT_SUM_X1 = 3640, 3880
MT_GATE_X = 3905
MT_CTRL = [(0, 612), (420, 612), (700, 602), (950, 578), (1150, 548), (1330, 536), (1560, 504), (1800, 470),
           (1980, 462), (2220, 430), (2440, 404), (2620, 396), (2860, 364), (3100, 340), (3280, 332),
           (3460, 316), (3600, 302), (3740, 296), (3860, 301), (4000, 328), (4240, 400), (4480, 488),
           (4720, 560), (5000, 592)]
MT_CAIRNS = [300, 1330, 1980, 2620, 3280]
MT_SUMMIT_CAIRN = 3800


def _monotone(pts):
    """Fritsch-Carlson monotone cubic through pts -> f(x)."""
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    n = len(pts)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(1, n - 1)] + [d[-1]]
    for i in range(n - 1):
        if d[i] == 0:
            m[i] = m[i + 1] = 0.0
            continue
        a, b = m[i] / d[i], m[i + 1] / d[i]
        s = a * a + b * b
        if s > 9:
            t = 3 / math.sqrt(s)
            m[i], m[i + 1] = t * a * d[i], t * b * d[i]

    def fn(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = 0
        while xs[i + 1] < x:
            i += 1
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        h00 = 2 * t ** 3 - 3 * t ** 2 + 1
        h10 = t ** 3 - 2 * t ** 2 + t
        h01 = -2 * t ** 3 + 3 * t ** 2
        h11 = t ** 3 - t ** 2
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return fn


_PYc = _monotone(MT_CTRL)
_SAMPLES = [(x, round(_PYc(x), 1)) for x in range(0, MT_W + 1, 20)]


def MPY(x):
    """Band centre y at world x (linear between the exported samples, exactly like the scene)."""
    if x <= 0:
        return _SAMPLES[0][1]
    if x >= MT_W:
        return _SAMPLES[-1][1]
    i = int(x // 20)
    x0, y0 = _SAMPLES[i]
    x1, y1 = _SAMPLES[min(i + 1, len(_SAMPLES) - 1)]
    return y0 + (y1 - y0) * ((x - x0) / 20.0)


def MHB(x):
    """Half depth of the walkable band."""
    h = 26 - 5 * smoothstep(700, 1150, x) + 3 * smoothstep(3450, 3650, x) + 4 * smoothstep(4300, 4800, x)
    return round(h, 1)


def mslope(x):
    return (MPY(x + 12) - MPY(x - 12)) / 24.0


def alt(x):
    """0 at the base .. 1 at the summit (by height)."""
    return max(0.0, min(1.0, (612 - MPY(x)) / (612 - MT_SUMMIT[1])))


def face_depth(x):
    """How far below the path's front edge the mountain face stays opaque before dissolving into cloud."""
    full = 2.4 * (760 - (MPY(x) + MHB(x)))   # on the meadows the fade lies far below the frame
    k = smoothstep(860, 1500, x) * (1 - smoothstep(4150, 4650, x))
    d = 150 + 40 * smoothstep(1500, 3000, x)
    d *= 1 - 0.45 * smoothstep(2900, 3550, x) * (1 - smoothstep(3950, 4450, x))   # the summit is a narrow crest
    return full * (1 - k) + d * k


# ---------------------------------------------------------------- elements
def outcrop(svg, x, base, w, h, rng, P, sun=-1, snow=0.0, lod=1.0):
    """Low, wide, rounded rock outcrop with a warm lit face and optional snow on top."""
    svg.ellipse(x - sun * w * 0.06, base + 1, w * 0.56, max(3, h * 0.12), P['shadow'], 0.25)
    pts = []
    n = 10
    ph = rng.uniform(0, 6)
    for i in range(n):
        a = math.pi + i * math.pi / (n - 1)          # upper half, left -> right
        k = 1 + 0.12 * math.sin(i * 1.7 + ph)
        yy = base - math.sin(a - math.pi) * h * k * (0.75 + 0.25 * math.sin(a - math.pi) ** 0.3)
        pts.append((x + math.cos(a) * w / 2 * (1 + 0.05 * math.cos(i + ph)), yy))
    pts += [(x + w * 0.5, base + 4), (x - w * 0.5, base + 4)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    edge = x + sun * w / 2
    svg.path(smooth_closed([(edge - (edge - px) * 0.55, py + 2) for px, py in pts[:n]] +
                           [(edge - (edge - x) * 0.55, base + 2), (edge, base)], 0.85), P['rock_m'])
    svg.path(smooth_closed([(edge - (edge - px) * 0.25, py + h * 0.05) for px, py in pts[1:n - 3]] +
                           [(edge - sun * w * 0.08, base - h * 0.35)], 0.85), P['rock_l'], 0.6)
    if lod > 0.5:
        d = []
        for _ in range(rng.randint(1, 3)):
            cx = x + rng.uniform(-0.3, 0.3) * w
            y0 = base - h * rng.uniform(0.35, 0.7)
            ww = max(1.5, w * 0.018)
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(cx - ww), f(y0), f(cx - ww * 2), f(y0 + h * 0.2), f(cx),
                                                         f(base - 2), f(cx + ww * 1.5), f(y0 + h * 0.2), f(cx + ww),
                                                         f(y0)))
        svg.path(''.join(d), P['rock_dd'], 0.4)
    if snow > 0.05:
        top = [(px, py) for px, py in pts[1:n - 1]]
        cap = [(px, py - 1) for px, py in top] + [(px + rng.uniform(-2, 2), py + h * 0.16 * snow + 2)
                                                  for px, py in reversed(top)]
        svg.path(smooth_closed(cap, 0.8), P['snow'], min(1.0, 0.6 + 0.4 * snow))


def spire(svg, x, base, w, h, rng, P, sun=-1, snow=0.0, pine=None):
    """Tapering rock pinnacle (seen far below the ledges), lit on the sun side."""
    top = base - h
    lean = rng.uniform(-0.08, 0.08) * h
    L, R = [], []
    n = 7
    for i in range(n):
        t = i / (n - 1)
        wt = w / 2 * (1 - 0.72 * t ** 1.2) * (1 + 0.08 * math.sin(t * 9 + x))
        cx = x + lean * t
        yy = base - t * h
        L.append((cx - wt, yy))
        R.append((cx + wt * (0.9 + 0.1 * math.cos(t * 7)), yy))
    tip = [(x + lean - w * 0.12, top - h * 0.01), (x + lean + w * 0.1, top + h * 0.02)]
    pts = L + tip + R[::-1]
    svg.path(smooth_closed(pts, 0.8), P['rock_d'])
    lit = [(px, py) for px, py in L] + [tip[0]] + [((px + L[i][0] * 1.4) / 2.4, py) for i, (px, py) in
                                                   reversed(list(enumerate(R)))]
    if sun > 0:
        lit = [(px, py) for px, py in R] + [tip[1]] + [((px + R[i][0] * 1.4) / 2.4, py) for i, (px, py) in
                                                       reversed(list(enumerate(L)))]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'])
    svg.path(smooth_closed([(px + w * 0.04, py) for px, py in L[2:]] + [tip[0], (x + lean * 0.8, top + h * 0.3)],
                           0.8), P['rock_l'], 0.45)
    if snow > 0:
        svg.path(smooth_closed([L[-2], tip[0], tip[1], R[-2], (x + lean * 0.9, top + h * 0.2)], 0.8), P['snow'],
                 0.85 * snow)
    if pine:
        pine(x + lean, top + 4)


def wind_pine(svg, x, base, h, rng, P, lod=1.0, lean=-0.42, sun=-1):
    """Windswept pine: trunk leaning downwind (left), limbs and needle tiers streaming left."""
    trunk, _ = bend_line(x, base, lean, h * 0.82, rng, bend=0.45, n=8, wob=0.05)
    w = h * 0.055
    roots(svg, x, base, w * 0.9, P['trunk'])
    limbs, pads = [], []
    nb = rng.randint(3, 4)
    for i in range(nb):
        t = 0.38 + 0.52 * i / max(1, nb) + rng.uniform(-0.03, 0.03)
        idx = min(len(trunk) - 2, int(t * (len(trunk) - 1)))
        bx, by = trunk[idx]
        side = -1 if (i % 3 != 2) else 1
        L = h * rng.uniform(0.18, 0.3) * (1.15 - t * 0.5) * (1.0 if side < 0 else 0.45)
        bpts, _ = bend_line(bx, by, side * rng.uniform(1.25, 1.5), L, rng, bend=0.25, n=5, wob=0.05)
        limbs.append((bpts, w * 0.55 * (1 - t * 0.4), w * 0.22))
        ex, ey = bpts[-1]
        pw = h * rng.uniform(0.3, 0.42) * (1.1 - t * 0.35) * (1.0 if side < 0 else 0.7)
        pads.append((ex - h * 0.05, ey + 2, pw))
    tx, ty = trunk[-1]
    pads.append((tx - h * 0.06, ty + 5, h * rng.uniform(0.3, 0.38)))
    limb(svg, trunk, w, w * 0.32, P['trunk'], P['trunk_l'] if lod > 0.3 else None, sun, 0.55)
    for bpts, w0, w1 in limbs:
        limb(svg, bpts, w0, w1, P['trunk'], None, sun)
    pads.sort(key=lambda p: -p[1])
    for px, py, pw in pads:
        # elongated, streaming tiers: squash vertically, stretch downwind
        svg.open('transform="translate(%s %s) scale(1.25 0.82) translate(%s %s)"' % (f(px), f(py), f(-px), f(-py)))
        pine_pad(svg, px, py, pw, rng, P, sun, lod)
        svg.close()


def tiny_pines(svg, items, col):
    """Distant windswept pines as one path: a leaning stem and three flat tiers each. items: (x, base, h)."""
    d = []
    for x, base, h in items:
        tx = x - h * 0.25
        d.append('M%s %sL%s %sL%s %sZ' % (f(x - h * 0.03), f(base), f(tx), f(base - h), f(x + h * 0.04), f(base)))
        for k, (t, w) in enumerate(((0.45, 0.5), (0.7, 0.42), (0.95, 0.3))):
            cx = x + (tx - x) * t - h * 0.08
            cy = base - h * t
            ww, hh = h * w, h * 0.09
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(cx - ww), f(cy), f(cx), f(cy - hh * 2.2), f(cx + ww * 0.7),
                                                         f(cy), f(cx), f(cy + hh), f(cx - ww), f(cy)))
    svg.path(''.join(d), col)


def cairn(svg, x, base, s, rng, P, pole=True):
    """Stacked flat stones, a slim pole on top (the engine ties the ribbons to its tip)."""
    svg.ellipse(x + 6 * s, base + 1, 24 * s, 4 * s, P['shadow'], 0.3)
    y = base
    wv = 24 * s
    for i in range(6):
        hh = (8.5 - i * 0.8) * s
        cx = x + rng.uniform(-2.2, 2.2) * s
        pts = blob_pts(cx, y - hh / 2, wv / 2, hh / 2, rng, 8, 0.08)
        svg.path(smooth_closed(pts), P['rock_d'])
        svg.path(blob(cx - wv * 0.12, y - hh * 0.62, wv * 0.34, hh * 0.3, rng, 7, 0.08), P['rock_m'])
        svg.path(blob(cx - wv * 0.22, y - hh * 0.8, wv * 0.16, hh * 0.16, rng, 6, 0.08), P['rock_l'], 0.8)
        y -= hh * 0.86
        wv *= 0.8
    if pole:
        svg.add('<path d="M%s %sL%s %s" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (
            f(x), f(y + 2), f(x + 1.5 * s), f(y - 28 * s), '#6b5446', f(max(1.4, 1.9 * s))))
    return (x + 1.5 * s, y - 28 * s)


def flat_clouds(svg, items, rng, lit, shade, a=0.85):
    for cx, cy, w, h in items:
        cloud(svg, cx, cy, w, h, rng, lit, shade, a, sun=-1, flat=0.42)


def mband(svg, x0, x1, y_top_fn, y_bot_fn, fill, op=1.0, step=40):
    xs = list(range(int(x0), int(x1) + step, step))
    up = [(x, y_top_fn(x)) for x in xs]
    dn = [(x, y_bot_fn(x)) for x in reversed(xs)]
    svg.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', fill, op)


def massif(svg, lw, top_fn, bottom, P, rng, snow_fn=lambda x: 0.5, step=16, lit_a=0.4):
    """A mountain mass from a ridge line: body, warm planes on the sun-facing (left) slopes,
    snow in the gullies below the high points, cool shade on the right-facing slopes."""
    svg.path(ridge_d(-20, lw + 20, top_fn, bottom, step), P['rock_m'])
    xs = list(range(-20, int(lw) + 40, step))
    lit, shade, snow = [], [], []
    for x in xs:
        y0, y1 = top_fn(x), top_fn(x + step)
        if y1 < y0 - 1.0:      # rising to the right: this slope faces the low sun on the left
            dd = min(46, 12 + (y0 - y1) * 3)
            lit.append(poly([(x, y0 + 1), (x + step, y1 + 1), (x + step, y1 + dd), (x, y0 + dd)]))
        elif y1 > y0 + 1.0:
            dd = min(40, 10 + (y1 - y0) * 3)
            shade.append(poly([(x, y0 + 1), (x + step, y1 + 1), (x + step, y1 + dd), (x, y0 + dd)]))
    svg.path(''.join(shade), P['rock_d'], 0.35)
    svg.path(''.join(lit), P['rock_l'], lit_a)
    # gullies: thin snow streaks running down from the crest
    for x in place_along(rng, 0, lw, lambda x: rng.uniform(18, 46)):
        s = snow_fn(x)
        if rng.random() > s:
            continue
        y = top_fn(x) + rng.uniform(2, 8)
        ln = rng.uniform(30, 90) * (0.5 + s)
        dx = rng.uniform(-14, 6)
        w = rng.uniform(2.5, 6)
        snow.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(x + dx * 0.5 - w * 0.6), f(y + ln * 0.5),
                                                        f(x + dx), f(y + ln), f(x + dx * 0.5 + w * 0.5), f(y + ln * 0.5),
                                                        f(x + w), f(y)))
    svg.path(''.join(snow), P['snow'], 0.7)
    # snow along the crest of the highest parts
    crest = []
    for x in xs:
        s = snow_fn(x)
        if s > 0.45:
            crest.append((x, top_fn(x), s))
    d = []
    for x, y, s in crest:
        d.append(poly([(x, y - 0.5), (x + step, top_fn(x + step) - 0.5), (x + step, top_fn(x + step) + 5 * s),
                       (x, y + 7 * s)]))
    svg.path(''.join(d), P['snow'], 0.8)


# ==========================================================================
def mountain_sky():
    s = sky_layer(
        [(0, '#5767ae'), (0.2, '#7f84c8'), (0.4, '#ad9fd6'), (0.55, '#d4b3d8'), (0.68, '#f0c6cb'),
         (0.8, '#fbd8c2'), (1, '#fde4cc')],
        sun=MT_SUN, sun_r=40, glow_cols=('#fff0c6', '#ffd29a', '#f7b4b4'),
        clouds=[(260, 120, 520, 18, '#fff0e2', '#b9a6d6', 0.6, 0.35), (900, 86, 620, 16, '#ffeee4', '#b3a3d8', 0.5, 0.35),
                (1120, 190, 340, 14, '#fff2e6', '#c8a8d2', 0.5, 0.35), (640, 300, 420, 12, '#fff3e2', '#dcaec8', 0.45, 0.35),
                (80, 330, 260, 12, '#fff0e0', '#d6a9c6', 0.4, 0.35)],
        haze=MT_HAZE, horizon=470,
        rays=[(0.35, 60, 0.08), (0.75, 50, 0.08), (1.1, 70, 0.06), (2.5, 50, 0.05), (2.9, 70, 0.05)],
        seed='mt-sky', hglow=('#ffe0b0', 520, 90, 0.55))
    return s


def mountain_far():
    sf = 0.12
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-far')
    nz = Noise('mt-far-n')
    back = toward(MT_PAL, MT_HAZE, 0.78)
    front = toward(MT_PAL, MT_HAZE, 0.6)
    # back range: a long, soft, snowy line along the horizon
    r1 = lambda x: 468 - 150 * (0.5 + 0.5 * nz.fbm(x / 210)) ** 1.8
    massif(s, lw, r1, VH, back, rng, snow_fn=lambda x: smoothstep(400, 330, r1(x)), step=14, lit_a=0.35)
    vband(s, lw, 300, 472, MT_HAZE, 0, 0.55)
    # nearer range: separate snowy peaks
    peaks = []
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(200, 340)):
        peaks.append((x, rng.uniform(60, 130), rng.uniform(120, 200)))

    def r2(x):
        y = 472 - 20 * (0.5 + 0.5 * nz.fbm(x / 120 + 30))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 472 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.3 * (0.95 + 0.05 * nz(x / 26)))
        return y
    massif(s, lw, r2, VH, front, rng, snow_fn=lambda x: smoothstep(430, 380, r2(x)), step=10, lit_a=0.5)
    vband(s, lw, 400, 478, MT_HAZE, 0, 0.6)
    # --------- far below: the lowlands, in warm low light
    s.rect(0, 462, lw, VH - 462, s.lin([(0, '#efcdbd', 0), (0.1, '#efcdbd', 1), (0.25, '#d9bccf'), (0.5, '#aeaad2'),
                                        (0.8, '#a0a5cc'), (1, MT_LOW)], 0, 462, 0, VH, user=True))
    s.ellipse(820, 530, 700, 46, glow_grad(s, '#ffe0b4', 0.6))
    # soft rolling hills, each with a warm rim where the low sun skims it
    for k, (yb, col, a) in enumerate(((524, '#b7aed2', 0.75), (566, '#a4abcc', 0.8), (618, '#97a2c6', 0.85),
                                      (668, '#8f9cc0', 0.85))):
        fn = lambda x, yb=yb, k=k: yb - 18 * (0.5 + 0.5 * nz.fbm(x / (150 + k * 30) + 50 + k * 9))
        s.path(ridge_d(0, lw, fn, VH, 20), col, a)
        s.path(ridge_d(0, lw, fn, VH, 20), s.lin([(0, '#ffe6cc', 0.5), (0.06, '#ffe6cc', 0)], 0, yb - 22, 0, yb + 120,
                                                 user=True))
    # the blossom forest (where the journey began): pale karst pillars in a pink haze of canopies
    fx0, fx1 = 640, 990
    pr = random.Random('mt-far-forest')
    PF = toward(MT_PAL, '#d8c8e4', 0.45)
    s.ellipse((fx0 + fx1) / 2, 548, 230, 30, glow_grad(s, '#f6b0d4', 0.75))
    for _ in range(10):
        px = pr.uniform(fx0 + 20, fx1 - 20)
        pillar(s, px, 548 + pr.uniform(-6, 6), pr.uniform(12, 20), pr.uniform(26, 48), pr, PF, -1, lod=0.2,
               shoulder=False)
    blobs_d, blobs_m, blobs_l = [], [], []
    for _ in range(300):
        px = pr.gauss((fx0 + fx1) / 2, (fx1 - fx0) / 4.4)
        py = 552 + pr.gauss(0, 9) + 0.02 * (px - fx0)
        r = pr.uniform(3.5, 7.5)
        blobs_d.append((px, py + 1.8, r))
        if pr.random() < 0.75:
            blobs_m.append((px - 1, py - 1, r * 0.72))
        if pr.random() < 0.45:
            blobs_l.append((px - 1.6, py - 2.2, r * 0.42))
    circles(s, blobs_d, '#b674b0', 0.95)
    circles(s, blobs_m, '#e796c8', 1)
    circles(s, blobs_l, '#ffd6e8', 1)
    # the lake: golden, glinting under the low sun
    lx, ly = 1110, 584
    s.ellipse(lx, ly + 3, 200, 19, '#8d8fc4', 0.75)
    s.ellipse(lx - 4, ly, 184, 13, s.lin([(0, '#b8b0dc'), (0.3, '#ffcf96'), (0.5, '#fff2d2'), (0.7, '#ffcf96'),
                                         (1, '#b8b0dc')], 0, 0, 1, 0))
    s.ellipse(lx - 18, ly - 1, 70, 3.5, '#fffbf0', 0.95)
    s.ellipse(lx - 18, ly - 1, 160, 26, glow_grad(s, '#ffe3a8', 0.7))
    # a few dark pines on its shore
    for px in (lx - 190, lx - 160, lx + 170, lx + 196):
        pine_tree(s, px, ly + 4, 22, pr, toward(MT_PAL, '#b8b4d8', 0.35), -1, lod=0.15)
    s.path('M%s %sQ%s %s %s %sQ%s %s %s %s' % (f(lx + 190), f(ly + 4), f(lx + 260), f(ly + 26), f(lx + 350), f(ly + 16),
                                              f(lx + 450), f(ly + 6), f(lx + 540), f(ly + 30)),
           'none', 1, ' stroke="#f8dcc4" stroke-width="2.6" stroke-linecap="round" opacity="0.85"')
    # the valley ahead: pools of soft mist
    for cx, cy, w, h in ((1470, 556, 240, 26), (1610, 592, 280, 32), (1700, 548, 180, 22), (1380, 630, 220, 26)):
        s.ellipse(cx, cy, w, h, glow_grad(s, '#f8f2fb', 0.9))
    flat_clouds(s, [(250, 520, 260, 9), (1500, 516, 240, 9), (120, 650, 240, 11), (1350, 690, 300, 12)], rng,
                '#fff6f2', '#cdbfe0', 0.75)
    vband(s, lw, 700, 720, MT_LOW, 0, 1)
    return s


def mountain_peak():
    """The goal peak (sprite): a single tall snowy summit, lit warm from the left. Tip at (350, 24)."""
    s = Svg(700, 500)
    P = toward(MT_PAL, MT_HAZE, 0.4)
    tipx, tipy = 350, 24
    L = [(20, 500), (90, 440), (160, 350), (215, 262), (262, 176), (300, 108), (330, 56), (tipx, tipy)]
    R = [(tipx, tipy), (372, 52), (402, 104), (430, 146), (466, 214), (510, 282), (566, 360), (630, 430), (690, 500)]
    body = smooth_open(L + R) + 'Z'
    s.path(body, P['rock_d'])
    ridge = [(tipx, tipy), (346, 80), (334, 150), (340, 230), (322, 320), (330, 410), (314, 500)]
    s.path(smooth_open(L) + 'L' + smooth_open(ridge[::-1])[1:] + 'Z', P['rock_m'])
    s.path(smooth_open(L[3:]) + 'L' + smooth_open([(tipx, tipy), (340, 90), (318, 170), (300, 250), (262, 176)][::-1])[1:]
           + 'Z', P['rock_l'], 0.75)
    s.path(smooth_open([(372, 52), (420, 160), (486, 270), (546, 380), (600, 500)]) + 'L430 500L380 330L360 170Z',
           P['rock_dd'], 0.3)
    # snow cap and couloirs
    s.path(smooth_closed([(292, 124), (316, 74), (338, 38), (tipx, tipy), (374, 58), (408, 120), (392, 134),
                          (370, 112), (352, 140), (334, 116), (312, 146)], 0.8), P['snow'])
    s.path(smooth_closed([(352, 44), (374, 60), (406, 120), (390, 132), (368, 108), (356, 90)], 0.8), P['snow_sh'], 0.9)
    d = []
    for x0, y0, x1, y1, w in ((320, 140, 270, 270, 8), (352, 142, 344, 290, 7), (384, 130, 424, 250, 6),
                              (254, 270, 226, 350, 6), (430, 236, 474, 316, 5), (338, 300, 326, 390, 5),
                              (200, 340, 172, 410, 4)):
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x0 - w), f(y0), f((x0 + x1) / 2 - w), f((y0 + y1) / 2), f(x1),
                                                     f(y1), f((x0 + x1) / 2 + w * 0.6), f((y0 + y1) / 2), f(x0 + w),
                                                     f(y0)))
    s.path(''.join(d), P['snow'], 0.8)
    s.path(smooth_open([(262, 176), (300, 108), (330, 56), (tipx, tipy)]) + 'L340 56L314 112L276 180Z', '#ffe6c8', 0.75)
    g = s.lin([(0, MT_HAZE, 0), (0.45, MT_HAZE, 0.45), (1, MT_HAZE, 1)], 0, 200, 0, 500, user=True)
    s.path(body, g)
    return s


def mountain_mid():
    sf = 0.35
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-mid')
    nz = Noise('mt-mid-n')
    P1 = toward(MT_PAL, MT_HAZE, 0.44)
    P2 = toward(MT_PAL, MT_HAZE, 0.38)
    W2 = lambda lx: to_world(lx, sf)

    # the massif behind the climb: shoulders that never reach the goal peak, sinking below the summit line
    def mtop(lx):
        X = W2(lx)
        hi = max(350, MPY(X) - 140) - 60 * (0.5 + 0.5 * nz.fbm(lx / 140)) ** 1.4
        lo = 612 - 40 * (0.5 + 0.5 * nz.fbm(lx / 100 + 7))
        k = smoothstep(2200, 3000, X)
        y = hi * (1 - k) + lo * k
        v = smoothstep(4150, 4650, X)
        return y * (1 - v) + (540 - 30 * (0.5 + 0.5 * nz.fbm(lx / 70))) * v
    massif(s, lw, mtop, 700, P1, rng, snow_fn=lambda lx: 0.2 + 0.6 * smoothstep(400, 280, mtop(lx)), step=12,
           lit_a=0.55)
    # sparse pines along the lower shoulders
    tp = []
    for lx in place_along(rng, 20, lw, lambda x: rng.uniform(50, 130)):
        y = mtop(lx)
        if y < 330:
            continue
        tp.append((lx, y + rng.uniform(10, 30), rng.uniform(26, 44)))
    tiny_pines(s, tp, P2['leaf_d'])
    vband(s, lw, 440, 640, MT_HAZE, 0, 0.22)
    # cloud sea well below the path: dense on the climb, opening up under the summit
    items = []
    for lx in place_along(rng, -80, lw + 80, lambda x: rng.uniform(90, 170)):
        X = W2(lx)
        if 3250 < X < 4350:   # keep the summit vista open
            continue
        items.append((lx, rng.uniform(570, 640), rng.uniform(220, 380), rng.uniform(18, 30)))
    flat_clouds(s, items, rng, '#fff7f4', '#cbbfe0', 0.9)
    # lower ridges below the clouds (dark, hazy, pine-clad)
    lr = lambda lx: 680 + 20 * nz.fbm(lx / 120 + 60)
    s.path(ridge_d(0, lw, lr, VH, 20), mix(P1['gr_d'], MT_LOW, 0.5), 0.85)
    tp = []
    for lx in place_along(rng, 10, lw, lambda x: rng.uniform(24, 60)):
        X = W2(lx)
        if 3450 < X < 4000:
            continue
        tp.append((lx, lr(lx) + 8, rng.uniform(18, 30)))
    tiny_pines(s, tp, mix(toward(MT_PAL, MT_LOW, 0.55)['leaf_d'], '#7a86a8', 0.3))
    vband(s, lw, 660, 720, MT_LOW, 0, 1)
    return s


def mountain_near():
    sf = 0.7
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-near')
    nz = Noise('mt-near-n')
    P = toward(MT_PAL, MT_HAZE, 0.24)
    PL = toward(toward(MT_PAL, MT_LOW, 0.32), '#f0c8b8', 0.06)
    W2 = lambda lx: to_world(lx, sf)
    L2 = lambda X: to_layer(X, sf)

    # upper flank behind the path (its bottom is hidden by the ground layer)
    def ntop(lx):
        X = W2(lx)
        y = MPY(X) - (130 + 80 * (0.5 + 0.5 * nz.fbm(lx / 190)) ** 1.3) * (1 - 0.8 * smoothstep(2200, 3100, X))
        k = smoothstep(3000, 3450, X) * (1 - smoothstep(4350, 4750, X))
        return y * (1 - k) + (MPY(X) + 40) * k

    def nbot(lx):
        return min(760, MPY(W2(lx)) + 40)
    # alpine meadow low down, rock and snow higher up (horizontal colour drift by altitude)
    g = s.lin([(0, mix(P['gr_m'], MT_HAZE, 0.12)), (L2(1300) / lw, P['gr_m']),
               (L2(2300) / lw, mix(P['gr_m'], P['rock_m'], 0.55)), (L2(3000) / lw, mix(P['rock_m'], MT_HAZE, 0.15)),
               (L2(4300) / lw, mix(P['rock_m'], MT_HAZE, 0.2)), (L2(4700) / lw, mix(P['gr_m'], MT_HAZE, 0.3)), (1, P['gr_m'])],
              0, 0, 1, 0)
    mband(s, -20, lw + 20, ntop, nbot, g, 1, 20)
    # sunlit crest rim
    mband(s, -20, lw + 20, ntop, lambda lx: ntop(lx) + 8 + 5 * nz.fbm(lx / 30), '#f3dcc0', 0.45, 20)
    # outcrops, snow and windswept pines on the flank
    for lx in place_along(rng, 30, lw, lambda x: rng.uniform(170, 300)):
        X = W2(lx)
        if 3150 < X < 4300:
            continue
        a = alt(X)
        outcrop(s, lx, ntop(lx) + rng.uniform(34, 60), rng.uniform(70, 140), rng.uniform(24, 46) * (0.8 + 0.6 * a), rng,
                P, -1, snow=max(0.0, a * 1.3 - 0.3), lod=0.8)
    for lx in place_along(rng, 0, lw, lambda x: rng.uniform(150, 300)):
        X = W2(lx)
        if 3150 < X < 4300 or rng.random() < alt(X) * 0.5:
            continue
        wind_pine(s, lx, ntop(lx) + rng.uniform(24, 48), rng.uniform(64, 120), rng, P, lod=0.5)
    for lx in place_along(rng, 0, lw, lambda x: rng.uniform(50, 120)):
        X = W2(lx)
        a = alt(X)
        if a < 0.35 or 3150 < X < 4300:
            continue
        y = ntop(lx) + rng.uniform(14, 46)
        w = rng.uniform(18, 44) * a
        pts = [(lx - w, y + 1), (lx - w * 0.4, y - 3), (lx + w * 0.5, y - 2), (lx + w, y + 1.5), (lx + w * 0.2, y + 3.5),
               (lx - w * 0.5, y + 3)]
        s.path(smooth_closed(pts, 0.8), P['snow'], 0.85)
    # far below the ledges: pinnacles rising out of the clouds
    for lx in place_along(rng, 40, lw, lambda x: rng.uniform(260, 460)):
        X = W2(lx)
        if X < 1250 or 3350 < X < 4100 or X > 4350:
            continue
        top = MPY(X) + rng.uniform(200, 270)
        w = rng.uniform(56, 96)
        spire(s, lx, 770, w, 770 - top, rng, PL, -1, snow=0.3,
              pine=(lambda px, py: wind_pine(s, px, py, rng.uniform(34, 54), rng, PL, lod=0.4)))
    # the summit view is framed by two pinnacles at its edges
    for X, top, w in ((3260, 560, 100), (4260, 548, 110)):
        r2 = random.Random('mt-frame%d' % X)
        spire(s, L2(X), 790, w, 790 - top, r2, PL, -1, snow=0.4,
              pine=(lambda px, py, r2=r2: wind_pine(s, px, py, 60, r2, PL, lod=0.5)))
    flat_clouds(s, [(lx, rng.uniform(655, 700), rng.uniform(240, 380), rng.uniform(16, 24))
                    for lx in place_along(rng, 0, lw, lambda x: rng.uniform(200, 340))
                    if not (3250 < W2(lx) < 4350)], rng, '#fff8f4', '#d3c6e2', 0.85)
    vband(s, lw, 660, 721, MT_LOW, 0, 1)
    return s


def mountain_ground():
    W = MT_W
    s = Svg(W, VH)
    rng = random.Random('mt-ground')
    nz = Noise('mt-ground-n')
    P = MT_PAL
    xs = list(range(-20, W + 40, 20))
    ptop = lambda x: MPY(x) - MHB(x)
    pbot = lambda x: MPY(x) + MHB(x)

    def btop(x):
        """Top of the bank behind the path (low on the summit crest, so the crest is skyline)."""
        hgt = 40 + 70 * (0.5 + 0.5 * nz.fbm(x / 210)) * (0.6 + 0.6 * smoothstep(900, 2000, x))
        hgt *= 1 - 0.5 * smoothstep(2500, 3300, x) * (1 - smoothstep(4000, 4400, x))
        hgt *= 1 - 0.85 * smoothstep(3380, 3600, x) * (1 - smoothstep(3900, 4250, x))
        return ptop(x) - hgt

    def band_path(top_fn, bot_fn, x0=-20, x1=W + 20, step=40):
        xx = list(range(int(x0), int(x1) + step, step))
        up = [(x, top_fn(x)) for x in xx]
        dn = [(x, bot_fn(x)) for x in reversed(xx)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    # colour drift along the climb: meadow -> alpine grass -> rock & snow -> meadow
    def hgrad(stops):
        return s.lin([(x / W, c) for x, c in stops], 0, 0, W, 0, user=True)
    GRASS = [(0, '#7d9874'), (900, '#6f8c72'), (1800, '#7f8f84'), (2700, '#9a9ab4'), (3500, '#b9b6d0'),
             (4000, '#b3b1cc'), (4500, '#8a9c88'), (W, '#869c86')]
    FACE = [(0, '#5d7c6e'), (800, '#5b7a6d'), (1400, '#677197'), (2500, '#6c71a0'), (3600, '#7e80ad'),
            (4200, '#6f7a93'), (4650, '#5d7c6e'), (W, '#5d7c6e')]

    def col_at(stops, x):
        for (x0, c0), (x1, c1) in zip(stops, stops[1:]):
            if x <= x1:
                return mix(c0, c1, (x - x0) / max(1, x1 - x0))
        return stops[-1][1]

    fd = lambda x: pbot(x) + face_depth(x)
    # ---- the mountain face below the path: opaque top part, then dissolving into cloud
    # The face is painted opaque down to fd(x) and faded by a luminance mask made of nested bands
    # that follow the slope (one long path each: no vertical seams).
    N = 8
    mx0, mx1 = 820, 4720     # only the climb needs the fade (the meadows run off the bottom edge)
    mask = ['<mask id="facefade" maskUnits="userSpaceOnUse" x="-40" y="0" width="%d" height="%d">' % (W + 80, VH)]
    mask.append('<rect x="-40" y="0" width="%d" height="%d" fill="#fff"/>' % (mx0 + 40, VH))
    mask.append('<rect x="%d" y="0" width="%d" height="%d" fill="#fff"/>' % (mx1, W + 40 - mx1, VH))
    mask.append('<path d="%s" fill="#fff"/>' % band_path(lambda x: 0, lambda x: pbot(x) + face_depth(x) * 0.42,
                                                          mx0, mx1, 60))
    for m_ in range(1, N + 1):
        a_ = 1.0 / (N - m_ + 1)
        kk = 0.42 + 0.58 * (N - m_ + 1) / N
        mask.append('<path d="%s" fill="#fff" fill-opacity="%.3f"/>' % (
            band_path(lambda x, kk=kk: pbot(x) + face_depth(x) * 0.42 - 1,
                      lambda x, kk=kk: pbot(x) + face_depth(x) * kk, mx0, mx1, 60), a_))
    mask.append('</mask>')
    s.defs.append(''.join(mask))
    s.open('mask="url(#facefade)"')
    s.path(band_path(lambda x: pbot(x) - 4, fd), hgrad(FACE))
    # cool depth toward the bottom of the opaque face
    s.path(band_path(lambda x: pbot(x) + face_depth(x) * 0.45, fd), '#3e4670', 0.22)
    seg = 100
    # big lit facets (the low sun on the left catches every left-facing plane) and dark crevices
    facets, crev, ledges = [], [], []
    for x in place_along(rng, 880, 4560, lambda x: rng.uniform(50, 120)):
        dep = face_depth(x) * rng.uniform(0.45, 0.7)
        w = rng.uniform(24, 60)
        y0 = pbot(x) + rng.uniform(8, 16)
        sk = rng.uniform(10, 30)
        facets.append(smooth_closed([(x, y0), (x + w * 0.6, MPY(x + w * 0.6) + MHB(x) + 10), (x + w * 0.55 - sk, y0 + dep),
                                     (x - sk * 0.6, y0 + dep * 0.8)], 0.6))
        cx = x + w * 0.62
        cy0 = pbot(cx) + rng.uniform(10, 20)
        cl = dep * rng.uniform(0.5, 0.9)
        crev.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(cx - 2), f(cy0), f(cx - 3 - sk * 0.3), f(cy0 + cl * 0.5),
                                                        f(cx - sk * 0.5), f(cy0 + cl), f(cx + 1 - sk * 0.3),
                                                        f(cy0 + cl * 0.5), f(cx + 2), f(cy0)))
        if rng.random() < 0.5:
            ly = rng.uniform(0.2, 0.5)
            lx0 = x + rng.uniform(-20, 20)
            ln = rng.uniform(30, 70)
            ledges.append(band_path(lambda xx, lx0=lx0, ly=ly: pbot(xx) + face_depth(xx) * ly,
                                    lambda xx, lx0=lx0, ly=ly: pbot(xx) + face_depth(xx) * ly + 3 + 3 * math.sin(
                                        (xx - lx0) / ln * math.pi), lx0, lx0 + ln, 10))
    s.path(''.join(facets), '#b9a6c4', 0.2)
    s.path(''.join(crev), P['rock_dd'], 0.4)
    s.path(''.join(ledges), '#8aa07e', 0.75)
    # strata and lit ledges on the face
    d_dark, d_lit = [], []
    for x in place_along(rng, 900, 4600, lambda x: rng.uniform(22, 50)):
        t0 = pbot(x) + 18
        t1 = pbot(x) + face_depth(x) * 0.6
        if t1 - t0 < 14:
            continue
        y = rng.uniform(t0, t1)
        ln = rng.uniform(20, 56)
        th = rng.uniform(1.2, 2.6)
        m = mslope(x)
        q = 'M%s %sQ%s %s %s %sQ%s %s %s %sZ'
        d_dark.append(q % (f(x - ln / 2), f(y - m * ln / 2), f(x), f(y + th), f(x + ln / 2), f(y + m * ln / 2), f(x),
                           f(y - th * 0.3), f(x - ln / 2), f(y - m * ln / 2)))
        if rng.random() < 0.6:
            y2 = rng.uniform(t0, t1)
            d_lit.append(q % (f(x - ln / 3), f(y2 - m * ln / 3), f(x), f(y2 - th), f(x + ln / 3), f(y2 + m * ln / 3),
                              f(x), f(y2 + th * 0.4), f(x - ln / 3), f(y2 - m * ln / 3)))
    s.path(''.join(d_dark), P['rock_dd'], 0.35)
    s.path(''.join(d_lit), '#f2d6cc', 0.3)
    s.close()
    # clouds banking against the face (also hide the gradient seams)
    puff = glow_grad(s, '#f8eef6', 0.85)
    puff2 = glow_grad(s, '#ffffff', 0.7)
    for x in place_along(rng, 860, 4700, lambda x: rng.uniform(60, 190)):
        y = pbot(x) + face_depth(x) * rng.uniform(0.6, 0.95)
        s.ellipse(x, y, rng.uniform(80, 180), rng.uniform(20, 40), puff if rng.random() < 0.6 else puff2)
    # rocks and small pines clinging to the face
    for x in place_along(rng, 1000, 4500, lambda x: rng.uniform(220, 400)):
        if MT_SUM_X0 - 40 < x < MT_SUM_X1 + 40:
            continue
        y = pbot(x) + rng.uniform(30, face_depth(x) * 0.45)
        if rng.random() < 0.6:
            outcrop(s, x, y, rng.uniform(50, 100), rng.uniform(16, 30), rng, P, -1, snow=max(0.0, alt(x) - 0.3), lod=1)
        else:
            wind_pine(s, x, y, rng.uniform(60, 100), rng, toward(P, MT_HAZE, 0.1), lod=0.8, lean=-0.6)
    # ---- the bank behind the path
    s.path(band_path(btop, lambda x: ptop(x) + 6), hgrad(GRASS))
    s.path(band_path(btop, lambda x: btop(x) + 10 + 6 * nz.fbm(x / 40)), '#f3dfb4', 0.5)   # sunlit rim
    s.path(band_path(lambda x: ptop(x) - 16, lambda x: ptop(x) + 2),
           s.lin([(0, P['gr_dd'], 0), (1, P['gr_dd'], 0.3)], 0, 0, 0, 1))
    # grass verge in front of the path
    s.path(band_path(lambda x: pbot(x) - 3, lambda x: pbot(x) + 10 + 4 * nz.fbm(x / 50)), hgrad(GRASS))
    # ---- the meadow at the base: cool shade low down, warm patches near the path
    for x in place_along(rng, -60, 1150, lambda x: rng.uniform(180, 300)):
        s.ellipse(x, rng.uniform(670, 720), rng.uniform(160, 260), rng.uniform(24, 40), glow_grad(s, '#22325c', 0.35))
    for x in place_along(rng, 40, 1050, lambda x: rng.uniform(150, 260)):
        s.ellipse(x, rng.uniform(650, 680), rng.uniform(70, 150), rng.uniform(8, 16), glow_grad(s, '#ffe9b8', 0.35))
    for x in place_along(rng, 4500, W + 60, lambda x: rng.uniform(180, 300)):
        s.ellipse(x, rng.uniform(670, 720), rng.uniform(160, 260), rng.uniform(24, 40), glow_grad(s, '#3a4466', 0.25))
    # ---- path: packed earth with flat stones; on the steep stretches the stones become steps
    s.path(band_path(lambda x: ptop(x) - 2, lambda x: pbot(x) + 2), P['path_d'], 0.5)
    s.path(band_path(ptop, pbot), s.lin([(0, '#e6d3c6'), (0.5, P['path_m']), (1, '#a99cab')]))
    stones_l, stones_m, edges = [], [], []
    x = 0
    while x < W:
        sl = mslope(x)
        steep = abs(sl) > 0.085
        if steep:
            # a step: two or three worn slabs across the path, a thin dark riser at the step edge
            L = rng.uniform(22, 32)
            x0 = x + 2
            parts = 2
            for k in range(parts):
                a0 = k / parts
                a1 = (k + 1) / parts
                j = rng.uniform(-3, 3)
                yt = lambda xx: ptop(xx) + (pbot(xx) - ptop(xx)) * a0 + 2.5
                yb = lambda xx: ptop(xx) + (pbot(xx) - ptop(xx)) * a1 - 2.5
                q = [(x0 + j, yt(x0 + j)), (x0 + j + L - 5, yt(x0 + j + L - 5)), (x0 + j + L - 4, yb(x0 + j + L - 4)),
                     (x0 + j + 1, yb(x0 + j + 1))]
                r = rng.random()
                if r < 0.85:
                    (stones_l if r < 0.4 else stones_m).append(smooth_closed(q, 0.45))
            ex = x0 - 1
            edges.append('M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (
                f(ex), f(ptop(ex) + 3), f(ex + 1.5), f(MPY(ex)), f(ex + 0.5), f(pbot(ex) - 2), f(ex + 2), f(pbot(ex) - 2),
                f(ex + 3), f(MPY(ex)), f(ex + 1.6), f(ptop(ex) + 3)))
            x += L
        else:
            L = rng.uniform(26, 60)
            if rng.random() < 0.4:
                cx = x + L / 2
                cy = MPY(cx) + rng.uniform(-MHB(cx) * 0.5, MHB(cx) * 0.5)
                rx, ry = rng.uniform(8, 18), rng.uniform(3, 6)
                (stones_l if rng.random() < 0.5 else stones_m).append(
                    smooth_closed(blob_pts(cx, cy, rx, ry, rng, 7, 0.12)))
            x += L
    s.path(''.join(stones_m), P['path_m'], 0.6)
    s.path(''.join(stones_l), '#eadad0', 0.55)
    s.path(''.join(edges), P['path_d'], 0.3)
    for x in place_along(rng, 30, W, lambda x: rng.uniform(90, 200)):
        s.ellipse(x, MPY(x) + rng.uniform(-6, 6), rng.uniform(20, 56), rng.uniform(2, 4), '#fff2dc', 0.22)
    # ---- props on the bank: boulders, outcrops, windswept pines, snow
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(120, 240)):
        if MT_SUM_X0 - 80 < x < MT_SUM_X1 + 60 or any(abs(x - c) < 64 for c in MT_CAIRNS):
            continue
        items.append((x, rng.random()))
    pines = []
    for x, r in items:
        a = alt(x)
        yb = ptop(x) - rng.uniform(4, max(6, (ptop(x) - btop(x)) * 0.5))
        if r < 0.32:
            boulder(s, x, yb, rng.uniform(36, 70), rng.uniform(22, 40), rng, P, -1, moss=a < 0.45)
            if a > 0.4:
                s.ellipse(x + 3, yb - rng.uniform(24, 32), rng.uniform(10, 18), 3.2, P['snow'], 0.85)
        elif r < 0.55:
            outcrop(s, x, yb, rng.uniform(70, 130), rng.uniform(28, 52) * (0.8 + 0.5 * a), rng, P, -1,
                    snow=max(0.0, a * 1.4 - 0.4))
        elif r < 0.8:
            pines.append(x)
        else:
            s.path(tufts_d([(x + k * 12, yb - rng.uniform(0, 10), rng.uniform(14, 24), 5) for k in range(3)], rng),
                   P['gr_d'])
    for x in pines:
        a = alt(x)
        wind_pine(s, x, ptop(x) - rng.uniform(6, 22), rng.uniform(150, 250) * (1 - 0.3 * a), rng, P, lod=0.75)
    sn_sh, sn = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(60, 150)):
        a = alt(x)
        if a < 0.42 or rng.random() > a:
            continue
        y = rng.uniform(btop(x) + 10, ptop(x) - 6)
        w = rng.uniform(16, 44) * a
        pts = [(x - w, y + 1), (x - w * 0.5, y - 2.5), (x, y - 1.5 + mslope(x) * w * 0.3), (x + w * 0.6, y - 2),
               (x + w, y + 1.5), (x + w * 0.3, y + 3), (x - w * 0.4, y + 2.5)]
        sn_sh.append(smooth_closed([(px + 1, py + 2) for px, py in pts], 0.8))
        sn.append(smooth_closed(pts, 0.8))
    s.path(''.join(sn_sh), P['snow_sh'], 0.6)
    s.path(''.join(sn), P['snow'], 0.9)
    # trailhead: a big windswept pine framing the first screen
    wind_pine(s, 110, ptop(110) - 6, 340, random.Random('mt-trail-pine'), P, lod=1.0, lean=-0.5)
    outcrop(s, 520, ptop(520) - 4, 120, 40, rng, P, -1)
    # ---- cairns (the scene ties ribbons to the anchors)
    anchors = []
    for x in MT_CAIRNS:
        anchors.append(cairn(s, x, ptop(x) - 2, 1.0, random.Random('cairn%d' % x), P))
    # the summit crest: low snowy rocks, one cairn, nothing else
    for cx, cw, ch in ((3610, 110, 26), (3990, 130, 30)):
        outcrop(s, cx, ptop(cx) + 2, cw, ch, random.Random('sumrock%d' % cx), P, -1, snow=1.0)
    summit_anchor = cairn(s, MT_SUMMIT_CAIRN, ptop(MT_SUMMIT_CAIRN) - 2, 1.15, random.Random('summit-cairn'), P)
    # ---- grass blades & alpine flowers (lower slopes)
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 44)):
        a = alt(x)
        if rng.random() < a * 0.85:
            continue
        bl.append((x, btop(x) + rng.uniform(4, 14), rng.uniform(8, 13), 3))
        bm.append((x + rng.uniform(-6, 6), pbot(x) + rng.uniform(3, 9), rng.uniform(8, 14), 3))
        if face_depth(x) > 700 - pbot(x) and rng.random() < 0.8:
            bd.append((x, rng.uniform(670, 735), rng.uniform(16, 30), 4))
            bm.append((x, rng.uniform(pbot(x) + 16, 660), rng.uniform(10, 16), 3))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.75)
    s.path(tufts_d(bd, rng), P['gr_dd'], 0.9)
    fl_w, fl_b = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 64)):
        if alt(x) > 0.5:
            continue
        lo = pbot(x) + 14
        hi = min(712, pbot(x) + face_depth(x) * 0.5)
        y = rng.choice([rng.uniform(btop(x) + 8, ptop(x) - 6), rng.uniform(lo, max(lo + 1, hi))])
        (fl_w if rng.random() < 0.6 else fl_b).append((x, y, rng.uniform(1.5, 2.6)))
    flower_dots(s, fl_w, '#fbf4ff', '#ffd98a')
    flower_dots(s, fl_b, '#b8b6ec', '#fff2f8')
    # ---- the descent: soft valley mist swallowing the path
    mist = glow_grad(s, '#f1ecf6', 0.8)
    for x, y, rx, ry in ((4520, 560, 260, 120), (4700, 520, 320, 160), (4880, 580, 340, 200), (4990, 480, 300, 220)):
        s.ellipse(x, y, rx, ry, mist)
    s.circle(4990, 560, 400, glow_grad(s, '#fbf7ff', 0.85))
    return s, anchors, summit_anchor


def mountain_fore():
    W = layer_w(MT_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('mt-fore')
    P = toward(toward(MT_PAL, MT_SHADOW, 0.25), '#b7a6d8', 0.1)
    # a windswept pine bough dipping in at the start (framing only)
    s.open('filter="%s"' % s.blur(2.6))
    pts, _ = bend_line(-40, -40, 2.0, 330, rng, bend=0.2, n=7, wob=0.04)
    limb(s, pts, 22, 6, P['trunk'], P['trunk_l'], -1, 0.35)
    for i in (2, 4, 6):
        bx, by = pts[i]
        s.open('transform="translate(%s %s) scale(1.3 0.8) translate(%s %s)"' % (f(bx), f(by + 20), f(-bx), f(-by - 20)))
        pine_pad(s, bx, by + 20, rng.uniform(90, 130), rng, P, -1, 0.8)
        s.close()
    s.close()
    # dark grass at the bottom edge (only where the meadow reaches the frame)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for X in list(range(0, 1000, 50)) + list(range(4600, MT_W + 300, 50)):
        lx = to_layer(X, 1.25)
        if rng.random() < 0.6:
            items.append((lx + rng.uniform(-30, 30), rng.uniform(718, 740), rng.uniform(30, 60), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    s.close()
    return s


def build_mountain():
    out = {}
    out['sky'] = mountain_sky()
    out['far'] = mountain_far()
    out['mid'] = mountain_mid()
    out['near'] = mountain_near()
    ground, anchors, summit_anchor = mountain_ground()
    out['ground'] = ground
    out['fore'] = mountain_fore()
    mountain_peak().save(os.path.join('mountain', 'peak.svg'))
    sx, sy = MT_SUMMIT
    layout = {
        'world': 'mountain', 'width': MT_W, 'height': VH,
        'band': [int(MPY(0) - MHB(0)), int(MPY(0) + MHB(0))],
        'spawn': {'x': 150, 'y': round(MPY(150))}, 'exit': {'x': 4900},
        'tint': {'ambient': '#ffe3c6', 'shadow': MT_SHADOW},
        'points': {
            'path': [[x, y, MHB(x)] for x, y in _SAMPLES],
            'summit': {'x': sx, 'y': sy, 'x0': MT_SUM_X0, 'x1': MT_SUM_X1},
            'gateX': MT_GATE_X,
            'climb': {'x0': 1050, 'x1': MT_SUM_X0 - 30},
            'npc': {'x': 780, 'y': round(MPY(780) + 4)},
            'cairns': [{'x': round(ax, 1), 'y': round(ay, 1)} for ax, ay in anchors],
            'summitCairn': {'x': round(summit_anchor[0], 1), 'y': round(summit_anchor[1], 1)},
            # the goal peak sprite lives in the far plane (scroll factor 0.12); (lx, ly) = its tip
            'peak': {'file': 'peak.svg', 'w': 700, 'h': 500, 'tipX': 350, 'tipY': 24, 'sf': 0.12,
                     'lx': round(to_layer(sx, 0.12)), 'ly': 118},
            # far-layer anchors of the journey seen from the top
            'vista': {'sf': 0.12, 'lake': {'x': 1092, 'y': 583}, 'forest': {'x': 815, 'y': 550}},
            'exitMist': {'x': 4760, 'y': 560},
        },
    }
    return out, layout
