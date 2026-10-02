# World 4 - Valley of Doubt (dusk, soft lavender / blue-grey fog).
#
# Executed inside tools/gen-art.py's namespace (all helpers are globals):
#     python3 tools/gen-art.py valley
#
# The journey simplifies as it nears the end: muted colour, few warm accents,
# dark willow and pine silhouettes fading into fog at every depth, mossy
# boulders, small cairns, one standing stone with a single cloth ribbon (the
# loop landmark) and a flat rock just off the path (where the still double
# sits). Paths branch at several depths and fade into the fog; the plain main
# path rises gently to the right toward an open night plateau.
#
# The dynamic fog (density, the visibility pocket, the loop white-out) is
# drawn by the engine (src/scenes/ValleyScene.ts); the art only carries a
# moderate atmospheric haze so the valley still reads when the fog lifts.

VALLEY_W = 3600
V_HAZE = '#cfc9e0'
V_FOG_L = '#ece7f3'
V_FOG_S = '#b4adca'
V_PAL = {
    'trunk': '#383246', 'trunk_l': '#7a7290',
    'leaf_dd': '#232f3e', 'leaf_d': '#304556', 'leaf_m': '#4a6470', 'leaf_l': '#7b958f', 'leaf_h': '#b8c6b2',
    'bl_dd': '#5e4f78', 'bl_d': '#7e6b98', 'bl_m': '#a593bb', 'bl_l': '#cbbcd8', 'bl_h': '#ebe2ee',
    'rock_dd': '#46465f', 'rock_d': '#5f6180', 'rock_m': '#8487a5', 'rock_l': '#b9b8d0', 'moss': '#6f8c76',
    'gr_dd': '#223236', 'gr_d': '#304645', 'gr_m': '#4a645d', 'gr_l': '#738f80', 'gr_h': '#aebfa8',
    'path_d': '#8c8497', 'path_m': '#b1a8b9', 'path_l': '#d0c7d3',
    'shadow': '#2c2b4c',
}
V_SHADOW = '#2d2c4e'
V_RIBBON = ('#7e3f4f', '#b0605c', '#d98a7a')

V_PATH_Y = 594
V_RIBBON_STONE = (1000, 546)
V_SITTER = (1560, 541)
V_LOOP_X = 2760
V_RISE = (2850, 3450, 30)   # the main path rises gently by dy between x0..x1


def v_rise(x):
    x0, x1, dy = V_RISE
    return dy * smoothstep(x0, x1, x)


def v_path_y(x):
    return V_PATH_Y - v_rise(x)


# ---------------------------------------------------------------- forks
# (world coords) the painted branches the doubles take; all fade into fog
V_FORKS = {
    'up': [(1990, 592), (2120, 572), (2250, 548), (2380, 530), (2500, 520)],
    'down': [(2110, 602), (2230, 626), (2350, 660), (2460, 700), (2540, 740)],
    'up2': [(2390, 590), (2510, 566), (2640, 540), (2780, 522), (2880, 514)],
    'straight': [(2520, 594), (2760, 594), (3000, 590)],
}


# --------------------------------------------------------------------------
# elements
# --------------------------------------------------------------------------
def strand_d(items):
    """Hanging willow strands: items (x, y_top, length, width, bow). One path string."""
    d = []
    for x, y, L, w, bow in items:
        tx, ty = x + bow, y + L
        cx, cy = x + bow * 0.55, y + L * 0.5
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(cx - w * 0.45), f(cy), f(tx), f(ty),
                                                     f(cx + w * 0.45), f(cy), f(x + w), f(y)))
    return ''.join(d)


def lobe_pts(x, y, r, L, rng, bow=0.0, n=5):
    """A hanging willow lobe: rounded top at (x, y), drooping to a ragged fringe L below."""
    pts = []
    # left side going down
    for i in range(n + 1):
        t = i / n
        w = r * (1.0 - 0.7 * t ** 1.3) * (1 + rng.uniform(-0.06, 0.06))
        pts.append((x - w + bow * t * t, y + t * L))
    # ragged fringe at the bottom
    k = rng.randint(2, 4)
    for i in range(1, k):
        u = i / k
        xx = x - r * 0.3 + r * 0.6 * u + bow
        pts.append((xx, y + L * (0.84 + 0.12 * rng.random()) + (r * 0.4 if i % 2 else 0)))
    # right side going up
    for i in range(n, -1, -1):
        t = i / n
        w = r * (1.0 - 0.7 * t ** 1.3) * (1 + rng.uniform(-0.06, 0.06))
        pts.append((x + w + bow * t * t, y + t * L))
    # rounded top
    for i in range(1, n + 1):
        a = -i / (n + 1) * math.pi
        pts.append((x + math.cos(a) * r, y + math.sin(a) * r * 0.75))
    return pts


def willow(svg, x, base, h, rng, P, sun=-1, lod=1.0, lean=None):
    """Weeping willow: short gnarled trunk, a soft crown of drooping lobes, fine strands at the hem."""
    if lean is None:
        lean = rng.uniform(-0.22, 0.22)
    w = h * 0.06
    trunk, ae = bend_line(x, base, lean, h * 0.42, rng, bend=0.7, n=7, wob=0.05)
    roots(svg, x, base, w, P['trunk'])
    tx, ty = trunk[-1]
    limbs = []
    for i in range(3):
        a = ae + (i - 1) * rng.uniform(0.7, 0.95) + rng.uniform(-0.12, 0.12)
        pts, _ = bend_line(tx, ty, a, h * rng.uniform(0.16, 0.24), rng, bend=0.6, n=5, wob=0.06)
        limbs.append((pts, w * 0.55, w * 0.18))
    limb(svg, trunk, w, w * 0.5, P['trunk'], P['trunk_l'] if lod > 0.45 else None, sun, 0.35)
    for pts, w0, w1 in limbs:
        limb(svg, pts, w0, w1, P['trunk'])
    cx = tx + rng.uniform(-0.04, 0.04) * h
    cy = ty - h * 0.04
    R = h * rng.uniform(0.3, 0.36)
    floor = base - h * 0.1
    layers = [('leaf_dd', 13, 0.0, 1.0), ('leaf_d', 11, 0.05, 0.85), ('leaf_m', 7, 0.16, 0.6)]
    if lod > 0.3:
        layers.append(('leaf_l', 4, 0.3, 0.36))
    # the crown: a soft dome the curtains fall from
    svg.path(scallop(cx, cy - R * 0.32, R * 0.92, R * 0.52, rng, 16, 0.1), P['leaf_dd'])
    svg.path(scallop(cx + sun * R * 0.2, cy - R * 0.48, R * 0.55, R * 0.3, rng, 12, 0.14), P['leaf_d'])
    for ci, (col, n, shift, spread) in enumerate(layers):
        n = max(3, int(n * (0.15 + 0.85 * lod)))
        d = []
        for i in range(n):
            u = (i + 0.5) / n * 2 - 1
            u = u * spread + sun * shift + rng.uniform(-0.08, 0.08)
            prof = math.sqrt(max(0.0, 1 - min(1.0, abs(u)) ** 2))
            lx = cx + u * R
            ly = cy - prof * R * 0.72 + ci * R * 0.1 + rng.uniform(-0.06, 0.06) * R
            r = R * rng.uniform(0.15, 0.23) * (1.1 - ci * 0.12)
            L = min(floor - ly - rng.uniform(0, 0.1) * h, h * rng.uniform(0.16, 0.52) * (0.5 + 0.5 * prof) * (1 - ci * 0.15))
            d.append(smooth_closed(lobe_pts(lx, ly, r, max(r, L), rng, u * R * 0.08, 5 if lod > 0.5 else 3), 0.85))
        svg.path(''.join(d), P[col], 0.95 if ci == 3 else 1.0)
    if lod > 0.5:
        st = []
        for _ in range(int(26 * lod)):
            u = rng.uniform(-1, 1)
            prof = math.sqrt(max(0.0, 1 - u * u))
            sx = cx + u * R * 1.05
            sy = cy + R * 0.2 + rng.uniform(0, 0.3) * h * prof
            L = min(floor + h * 0.04 - sy, rng.uniform(0.08, 0.2) * h)
            if L > 4:
                st.append((sx, sy, L, max(1.0, h * 0.006), u * rng.uniform(2, 8)))
        svg.path(strand_d(st), P['leaf_d'], 0.9)
        dots = []
        for _ in range(int(14 * lod)):
            a = rng.uniform(-math.pi * 0.95, -math.pi * 0.05)
            if sun < 0:
                a = -math.pi - a
            dots.append((cx + sun * R * 0.25 + math.cos(a) * R * rng.uniform(0.2, 0.75),
                         cy - R * 0.1 + math.sin(a) * R * rng.uniform(0.15, 0.4), max(1.0, R * 0.018)))
        circles(svg, dots, P['leaf_h'], 0.5)
    return (cx, cy, R)


def cairn(svg, x, base, s, rng, P):
    """A small stack of rounded stones (a marker by the path)."""
    svg.ellipse(x, base + 1, 24 * s, 4 * s, P['shadow'], 0.3)
    y = base
    for w, h in ((28, 13), (21, 11), (15, 10), (9, 7)):
        w *= s
        h *= s
        cx = x + rng.uniform(-2.5, 2.5) * s
        svg.path(blob(cx, y - h * 0.5, w / 2, h / 2, rng, 8, 0.07), P['rock_d'])
        svg.path(blob(cx - w * 0.1, y - h * 0.64, w * 0.34, h * 0.26, rng, 7, 0.08), P['rock_m'])
        svg.path(blob(cx - w * 0.16, y - h * 0.8, w * 0.14, h * 0.1, rng, 6, 0.08), P['rock_l'], 0.7)
        y -= h * 0.86
    svg.path(scallop(x + 3 * s, base - 4 * s, 12 * s, 4 * s, rng, 10, 0.3), P['moss'], 0.85)


def ribbon_stone(svg, x, base, rng, P):
    """The loop landmark: a leaning mossy standing stone with one cloth ribbon tied round it."""
    h, w = 92, 44
    svg.ellipse(x + 8, base + 2, 46, 7, P['shadow'], 0.35)
    pts = [(x - w * 0.5, base + 4), (x - w * 0.56, base - h * 0.3), (x - w * 0.46, base - h * 0.72),
           (x - w * 0.22, base - h * 0.98), (x + w * 0.1, base - h * 1.02), (x + w * 0.38, base - h * 0.86),
           (x + w * 0.52, base - h * 0.5), (x + w * 0.56, base - h * 0.1), (x + w * 0.5, base + 4)]
    svg.path(smooth_closed(pts, 0.9), P['rock_d'])
    # afterglow from the west lights the left face
    lit = [(x - w * 0.5, base), (x - w * 0.55, base - h * 0.3), (x - w * 0.45, base - h * 0.72),
           (x - w * 0.22, base - h * 0.96), (x - w * 0.02, base - h * 0.97), (x - w * 0.14, base - h * 0.6),
           (x - w * 0.12, base - h * 0.2), (x - w * 0.16, base)]
    svg.path(smooth_closed(lit, 0.9), P['rock_m'])
    svg.path(smooth_closed([(x - w * 0.42, base - h * 0.74), (x - w * 0.22, base - h * 0.93),
                            (x - w * 0.08, base - h * 0.9), (x - w * 0.3, base - h * 0.66)], 0.9), P['rock_l'], 0.7)
    # a soft crease
    svg.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x + 6), f(base - h * 0.8), f(x + 2), f(base - h * 0.5),
                                                 f(x + 7), f(base - h * 0.2), f(x + 10), f(base - h * 0.5),
                                                 f(x + 9), f(base - h * 0.8)), P['rock_dd'], 0.5)
    # moss cap and moss at the foot
    svg.path(scallop(x - w * 0.1, base - h * 0.97, w * 0.34, h * 0.07, rng, 12, 0.3), P['moss'], 0.95)
    svg.path(scallop(x - w * 0.16, base - h * 0.99, w * 0.18, h * 0.04, rng, 10, 0.3), mix(P['moss'], '#d8e4c0', 0.35), 0.9)
    svg.path(scallop(x - 6, base - 3, w * 0.6, 7, rng, 14, 0.35), P['moss'], 0.9)
    svg.path(tufts_d([(x - 22, base + 2, 14, 5), (x + 18, base + 3, 12, 4)], rng), P['gr_d'])
    # the ribbon: a band across the stone, a knot on the right, two soft tails
    dk, md, lt = V_RIBBON
    by = base - h * 0.56
    band = [(x - w * 0.55, by - 4), (x - w * 0.1, by + 1), (x + w * 0.52, by - 5), (x + w * 0.52, by + 4),
            (x - w * 0.1, by + 9), (x - w * 0.56, by + 4)]
    svg.path(smooth_closed(band, 0.6), md)
    svg.path(smooth_closed([(x - w * 0.5, by - 2), (x - w * 0.12, by + 2), (x - w * 0.12, by + 4),
                            (x - w * 0.5, by + 1)], 0.6), lt, 0.8)
    kx, ky = x + w * 0.54, by
    tail1 = [(kx, ky), (kx + 8, ky + 6), (kx + 12, ky + 18), (kx + 20, ky + 28), (kx + 30, ky + 33)]
    tail2 = [(kx, ky + 1), (kx + 4, ky + 10), (kx + 3, ky + 24), (kx + 8, ky + 36), (kx + 14, ky + 44)]
    svg.path(smooth_closed(taper(tail2, 5.0, 3.2), 0.9), dk)
    svg.path(smooth_closed(taper(tail1, 5.4, 3.6), 0.9), md)
    svg.path(smooth_closed(taper([(p[0] - 1, p[1] - 1) for p in tail1[:3]], 1.8, 1.0), 0.9), lt, 0.8)
    svg.ellipse(kx, ky + 1, 4.6, 4.0, dk)
    svg.ellipse(kx - 0.8, ky, 2.4, 2.0, lt, 0.8)


def sitting_rock(svg, x, top, rng, P):
    """Low flat rock just off the path - the still one sits here."""
    w, h = 84, 18
    svg.ellipse(x + 6, top + h + 4, w * 0.62, 7, P['shadow'], 0.35)
    pts = [(x - w * 0.5, top + h), (x - w * 0.52, top + h * 0.45), (x - w * 0.4, top + 2), (x - w * 0.1, top - 1),
           (x + w * 0.25, top), (x + w * 0.47, top + 3), (x + w * 0.54, top + h * 0.55), (x + w * 0.48, top + h + 1)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    svg.path(smooth_closed([(x - w * 0.42, top + 4), (x - w * 0.1, top + 1), (x + w * 0.3, top + 2),
                            (x + w * 0.44, top + 5), (x + w * 0.2, top + 8), (x - w * 0.3, top + 8)], 0.85),
             P['rock_m'])
    svg.path(smooth_closed([(x - w * 0.34, top + 3), (x - w * 0.05, top + 1.5), (x + w * 0.12, top + 3),
                            (x - w * 0.2, top + 5)], 0.85), P['rock_l'], 0.6)
    svg.path(scallop(x - w * 0.36, top + h * 0.8, w * 0.2, 6, rng, 12, 0.3), P['moss'], 0.9)
    svg.path(scallop(x + w * 0.4, top + h * 0.9, w * 0.14, 5, rng, 10, 0.3), P['moss'], 0.85)
    svg.path(tufts_d([(x - w * 0.5, top + h + 3, 12, 4), (x + w * 0.5, top + h + 4, 13, 4)], rng), P['gr_d'])
    # a smaller companion stone
    boulder(svg, x + w * 0.62, top + h + 2, 26, 14, rng, P, -1)


def curve_pts(pts, n=24):
    """Catmull-Rom resample of a polyline (for smooth tapered trails)."""
    out = []
    m = len(pts)
    for i in range(m - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, m - 1)]
        steps = max(2, n // (m - 1))
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def trail(svg, pts, w0, w1, col, a0=0.95, a1=0.0, mid=0.4):
    """A path branch that fades toward its end (into the fog)."""
    c = curve_pts(pts)
    g = svg.lin([(0, col, a0), (mid, col, a0 * 0.85), (1, col, a1)], pts[0][0], pts[0][1], pts[-1][0], pts[-1][1],
                user=True)
    svg.path(smooth_closed(taper(c, w0, w1), 0.9), g)


def fog_bank(svg, cx, cy, w, h, rng, a=0.7, n=None):
    """Low flat fog puffs (lit top, shaded underside)."""
    cloud(svg, cx, cy, w, h, rng, V_FOG_L, V_FOG_S, a, n=n, sun=-1, flat=0.42)


# --------------------------------------------------------------------------
# sky
# --------------------------------------------------------------------------
def valley_sky():
    s = Svg(VW, VH)
    rng = random.Random('valley-sky')
    s.rect(0, 0, VW, VH, s.lin([(0, '#4c5285'), (0.22, '#676a9c'), (0.42, '#8e8bb8'), (0.58, '#b4abcb'),
                                 (0.7, '#d2c3d4'), (0.8, '#e2d1d8'), (1, '#e7dde4')]))
    # the night arrives from the east (ahead, right); the day lingers in the west (behind, left)
    s.rect(0, 0, VW, VH, s.lin([(0, '#3a3f74', 0), (0.45, '#3a3f74', 0.06), (1, '#2f3468', 0.3)], 0, 0, VW, 0, user=True))
    s.ellipse(140, 470, 760, 260, glow_grad(s, '#f6d3c6', 0.55))
    s.ellipse(80, 440, 380, 120, glow_grad(s, '#ffe2c8', 0.5))
    # long thin clouds, last light on their undersides
    for c in [(330, 262, 760, 24, '#efd6dc', '#8f8ab6', 0.55), (880, 186, 560, 18, '#e2d2e2', '#7f7eae', 0.45),
              (640, 338, 520, 15, '#f2dcdc', '#a39ec4', 0.5), (130, 160, 420, 16, '#efd6dc', '#8885b3', 0.4),
              (1160, 300, 360, 12, '#dcd0e0', '#8a87b4', 0.35)]:
        cloud(s, *c[:4], rng, c[4], c[5], c[6], sun=-1, flat=0.38)
    # a thin new moon ahead, low in the east
    mx, my, r = 1030, 140, 13
    s.circle(mx, my, 90, glow_grad(s, '#eef0ff', 0.35))
    s.path('M%s %sA%s %s 0 0 1 %s %sA%s %s 0 0 0 %s %sZ' % (f(mx), f(my - r), f(r), f(r), f(mx), f(my + r),
                                                           f(r * 0.45), f(r), f(mx), f(my - r)), '#f8f5ec')
    # a few first stars in the darkest corner
    for x, y, rr in ((1180, 60, 1.6), (1240, 140, 1.2), (950, 52, 1.1), (1110, 228, 1.0), (1215, 262, 0.9)):
        s.circle(x, y, rr * 5, glow_grad(s, '#f2f0ff', 0.35))
        s.circle(x, y, rr, '#f6f4ff')
    vband(s, VW, 300, 470, V_HAZE, 0, 0.8, extend=VH)
    return s


# --------------------------------------------------------------------------
# build
# --------------------------------------------------------------------------
def build_valley():
    W = VALLEY_W
    out = {'sky': valley_sky()}

    # ---------------- far: the mountain behind (west), soft ranges ahead fading east
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('valley-far')
    nz = Noise('valley-far-n')
    back = toward(V_PAL, V_HAZE, 0.8)
    front = toward(V_PAL, V_HAZE, 0.64)
    peaks = [(250, 300, 360), (640, 170, 230), (1060, 120, 260), (1420, 150, 220)]

    def mount(x):
        y = 440 - 36 * (0.5 + 0.5 * nz.fbm(x / 260))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 440 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.25 * (0.94 + 0.06 * nz(x / 30)))
        return y
    far.path(ridge_d(0, lwf, mount, VH, 18), back['rock_m'])
    # snow-pale lit western faces (the mountain the traveller came down)
    for px, ph, pw in peaks:
        pts = [(px - pw * 0.92, 440)]
        for i in range(0, 11):
            xx = px - pw + i * pw / 10
            pts.append((xx, mount(xx) + 2))
        pts.append((px + pw * 0.02, mount(px) + ph * 0.4))
        pts.append((px + pw * 0.18, 440))
        far.path(smooth_open(pts) + 'Z', mix(back['rock_l'], '#f4dcd6', 0.35), 0.4)
    vband(far, lwf, 200, 450, V_HAZE, 0, 0.6)
    ridge2 = lambda x: 462 - 46 * (0.5 + 0.5 * nz.fbm(x / 190 + 7))
    far.path(ridge_d(0, lwf, ridge2, VH, 24), mix(front['gr_d'], V_HAZE, 0.25))
    for x in place_along(rng, 30, lwf, lambda x: rng.uniform(26, 70)):
        if nz.fbm(x / 120 + 3) > 0.15:
            continue
        pine_tree(far, x, ridge2(x) + 6, rng.uniform(22, 40), rng, front, -1, lod=0.15)
    vband(far, lwf, 380, 480, V_HAZE, 0, 0.75, extend=VH)
    out['far'] = far

    # ---------------- mid: valley sides, rows of willow/pine silhouettes dissolving into fog
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('valley-mid')
    nz = Noise('valley-mid-n')
    P1 = toward(V_PAL, V_HAZE, 0.62)
    P2 = toward(V_PAL, V_HAZE, 0.48)
    open_x = to_layer(2950, 0.35)   # the plateau: open sky ahead
    h1 = lambda x: 432 - 58 * (0.5 + 0.5 * nz.fbm(x / 300)) + 30 * smoothstep(open_x - 200, open_x + 300, x)
    mid.path(ridge_d(0, lwm, h1, VH, 26), mix(P1['gr_m'], V_HAZE, 0.25))
    for x in place_along(rng, 10, lwm, lambda x: rng.uniform(55, 120)):
        if x > open_x + 120:
            continue
        hh = rng.uniform(50, 90)
        if rng.random() < 0.55:
            pine_tree(mid, x, h1(x) + 8, hh, rng, P1, -1, lod=0.25)
        else:
            willow(mid, x, h1(x) + 8, hh * 1.05, rng, P1, -1, lod=0.2)
    vband(mid, lwm, 380, 470, V_HAZE, 0, 0.7)
    h2 = lambda x: 470 - 30 * (0.5 + 0.5 * nz.fbm(x / 240 + 20)) + 26 * smoothstep(open_x, open_x + 400, x)
    mid.path(ridge_d(0, lwm, h2, VH, 26), mix(P2['gr_m'], V_HAZE, 0.15))
    for x in place_along(rng, 40, lwm, lambda x: rng.uniform(90, 200)):
        if x > open_x:
            continue
        if nz.fbm(x / 160 + 5) > 0.3:  # clearings: negative space
            continue
        hh = rng.uniform(100, 160)
        if rng.random() < 0.5:
            willow(mid, x, h2(x) + 10, hh, rng, P2, -1, lod=0.4)
        else:
            pine_tree(mid, x, h2(x) + 10, hh * 0.95, rng, P2, -1, lod=0.4)
    for x in place_along(rng, 100, lwm, lambda x: rng.uniform(260, 420)):
        fog_bank(mid, x, h2(x) + 4, rng.uniform(260, 420), rng.uniform(26, 40), rng, 0.55)
    vband(mid, lwm, 430, 500, V_HAZE, 0, 0.7, extend=VH)
    out['mid'] = mid

    # ---------------- near: big willows and pines, mossy boulders, fog pooling at their roots
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('valley-near')
    nz = Noise('valley-near-n')
    P = toward(V_PAL, V_HAZE, 0.3)
    nbase = lambda x: 492 - 10 * nz.fbm(x / 200) + 18 * smoothstep(to_layer(2900, 0.7), to_layer(3500, 0.7), x)
    g = near.lin([(0, mix(P['gr_l'], V_HAZE, 0.35)), (0.3, P['gr_m']), (1, P['gr_d'])], 0, 480, 0, 720, user=True)
    near.path(ridge_d(0, lwn, nbase, VH, 24), g)
    trees = []
    x = -40
    while x < lwn + 60:
        X = to_world(x, 0.7)
        if X > 3000:
            break
        open_ = nz.fbm(x / 420 + 3) > 0.38
        if not open_:
            trees.append(x + rng.uniform(-30, 30))
        x += rng.uniform(220, 380)
    for i, tx in enumerate(trees):
        by = nbase(tx) + rng.uniform(6, 16)
        X = to_world(tx, 0.7)
        hs = rng.uniform(300, 430) if rng.random() < 0.6 else rng.uniform(200, 280)
        if X < 700 or rng.random() < 0.42:
            pine_tree(near, tx, by, hs * 0.92, rng, P, -1, lod=0.85)
        else:
            willow(near, tx, by, hs, rng, P, -1, lod=0.85)
        if rng.random() < 0.6:
            boulder(near, tx + rng.uniform(-110, 110), by + 6, rng.uniform(46, 96), rng.uniform(26, 50), rng, P, -1)
    # small markers along the way
    cairn(near, to_layer(1400, 0.7), nbase(to_layer(1400, 0.7)) + 12, 1.0, rng, P)
    cairn(near, to_layer(2600, 0.7), nbase(to_layer(2600, 0.7)) + 12, 0.9, rng, P)
    vband(near, lwn, 410, 515, V_HAZE, 0, 0.5)
    for x in place_along(rng, 60, lwn, lambda x: rng.uniform(300, 520)):
        fog_bank(near, x, nbase(x) + 10, rng.uniform(320, 520), rng.uniform(26, 40), rng, 0.5)
    out['near'] = near

    out['ground'] = valley_ground()
    out['fore'] = valley_fore()

    def pts(k):
        return [{'x': int(x), 'y': int(y)} for x, y in V_FORKS[k]]
    rx, ry = V_RIBBON_STONE
    sx, sy = V_SITTER
    layout = {
        'world': 'valley', 'width': W, 'height': VH, 'band': [548, 636],
        'spawn': {'x': 140, 'y': 594}, 'exit': {'x': 3480},
        'tint': {'ambient': '#e9e4f4', 'shadow': V_SHADOW},
        'points': {
            'ribbonStone': {'x': rx, 'y': ry},
            'loopBack': {'x': rx - 110, 'y': 598},
            'sitter': {'x': sx, 'y': sy},
            'doublesFrom': 640,
            'loopX': V_LOOP_X,
            'pathY': V_PATH_Y,
            'rise': {'x0': V_RISE[0], 'x1': V_RISE[1], 'dy': V_RISE[2]},
            'forks': {k: pts(k) for k in V_FORKS},
            'trueWay': [{'x': int(x), 'y': int(v_path_y(x))} for x in range(1800, 3500, 240)],
        },
    }
    return out, layout


def valley_ground():
    W = VALLEY_W
    s = Svg(W, VH)
    rng = random.Random('valley-ground')
    nz = Noise('valley-ground-n')
    P = V_PAL
    top = lambda x: 510 - 7 * nz.fbm(x / 170) - 0.6 * v_rise(x)
    g = s.lin([(0, mix(P['gr_l'], V_HAZE, 0.45)), (0.12, mix(P['gr_l'], V_HAZE, 0.15)), (0.32, P['gr_m']),
               (0.65, P['gr_d']), (1, P['gr_dd'])], 0, 500, 0, 720, user=True)
    s.path(ridge_d(0, W, top, VH, 30), g)
    # cool pools of shade and a few pale patches where the fog lies on the grass
    shd = glow_grad(s, '#28284e', 0.32)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(280, 440)):
        s.ellipse(x, rng.uniform(640, 700), rng.uniform(170, 300), rng.uniform(26, 46), shd)
    pale = glow_grad(s, '#e8e2f2', 0.4)
    for x in place_along(rng, 80, W, lambda x: rng.uniform(220, 360)):
        s.ellipse(x, rng.uniform(530, 560), rng.uniform(120, 240), rng.uniform(10, 18), pale)
    # the main path (plain, rising gently to the right at the end)
    ptop = lambda x: v_path_y(x) - 18 + 5 * nz.fbm(x / 300)
    pbot = lambda x: v_path_y(x) + 18 + 5 * nz.fbm(x / 260 + 40)

    def path_shape(pad, x0=-20, x1=W + 40):
        xs = list(range(x0, x1, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'
    s.path(path_shape(5), P['path_d'], 0.3)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.5, P['path_m']), (1, P['path_d'])]))
    # worn centre line (lighter) and a few pebbles
    for x in place_along(rng, 40, W, lambda x: rng.uniform(80, 170)):
        s.ellipse(x, v_path_y(x) + rng.uniform(-8, 8), rng.uniform(26, 66), rng.uniform(2.5, 5), '#ece6f0', 0.22)
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(46, 120)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(3, 6.5), rng.uniform(1.5, 2.8)))
    s.add('<g fill="%s">%s</g>' % (P['path_d'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a), f(b + 1), f(c), f(d)) for a, b, c, d in peb)))
    s.add('<g fill="%s">%s</g>' % (P['path_l'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a - 1), f(b), f(c * 0.7), f(d * 0.6)) for a, b, c, d in peb)))
    # branching paths: each fades into the fog at a different depth
    trail(s, V_FORKS['up'], 34, 9, P['path_m'], 0.9, 0.0)
    trail(s, V_FORKS['up2'], 32, 8, P['path_m'], 0.85, 0.0)
    trail(s, [(2090, 598)] + V_FORKS['down'][1:], 34, 70, P['path_m'], 0.9, 0.0, 0.5)
    trail(s, [(1700, 600), (1600, 576), (1480, 556), (1340, 540), (1220, 528)], 30, 8, P['path_m'], 0.7, 0.0)
    trail(s, [(900, 598), (820, 625), (720, 668), (640, 720), (600, 760)], 34, 64, P['path_m'], 0.6, 0.0, 0.5)
    # back edge: shrubs, boulders, tufts (behind the walk band)
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(110, 230)):
        items.append((top(x) + rng.uniform(10, 30), x))
    items.sort()
    rsx, rsy = V_RIBBON_STONE
    stx, sty = V_SITTER
    for y, x in items:
        if abs(x - rsx) < 90 or abs(x - stx) < 110 or 1960 < x < 2560:
            continue
        r = rng.random()
        if r < 0.35:
            bush(s, x, y + 14, rng.uniform(50, 100), rng.uniform(24, 40), rng, P, -1,
                 flowers='#d8d0e6' if rng.random() < 0.3 else None)
        elif r < 0.65:
            boulder(s, x, y + 14, rng.uniform(34, 76), rng.uniform(20, 40), rng, P, -1)
        else:
            s.path(tufts_d([(x, y + 14, rng.uniform(16, 28), 7)], rng), P['gr_d'])
    # landmarks
    cairn(s, 560, 552, 0.95, rng, P)
    cairn(s, 1975, 556, 1.05, rng, P)    # the fork marker
    cairn(s, 3180, 548 - v_rise(3180), 0.9, rng, P)
    ribbon_stone(s, rsx, rsy, random.Random('ribbon-stone'), P)
    sitting_rock(s, stx, sty + 1, random.Random('sit-rock'), P)
    # the entrance: a big dark pine at the foot of the descent
    pine_tree(s, 70, 540, 430, random.Random('valley-pine'), toward(P, V_SHADOW, 0.08), -1, lod=1.0, lean=0.35,
              branches=4)
    boulder(s, 210, 548, 90, 46, rng, P, -1)
    # grass texture
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 38)):
        bl.append((x, top(x) + rng.uniform(4, 24), rng.uniform(8, 15), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(540, 670)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 7])
        bm.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 40)):
        bd.append((x, rng.uniform(664, 730), rng.uniform(18, 32), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.55)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.7)
    s.path(tufts_d(bd, rng), P['gr_dd'])
    for x in place_along(rng, 300, W, lambda x: rng.uniform(520, 900)):
        bush(s, x, 744, rng.uniform(130, 200), rng.uniform(40, 58), rng, P, -1)
    # pale dusk flowers (few, dim) - the journey simplifies
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 110)):
        fl.append((x, rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 708)]),
                   rng.uniform(1.6, 2.8)))
    flower_dots(s, fl, '#ddd6ec', '#f4efd6')
    # the plateau ahead: a low pale crest where the land opens to the sky
    s.ellipse(3420, 520 - v_rise(3420), 420, 40, glow_grad(s, '#e6e2f4', 0.45))
    return s


def valley_fore():
    W = layer_w(VALLEY_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('valley-fore')
    P = toward(V_PAL, V_SHADOW, 0.25)
    bl = s.blur(3.4)
    # a few willow strands hanging in from the top edge (framing only)
    s.open('filter="%s"' % bl)
    for lx in (140, 1650, 2900, 3950):
        cx = lx + rng.uniform(-40, 40)
        dk, md = [], []
        for _ in range(16):
            u = rng.uniform(-1, 1)
            prof = math.sqrt(max(0.0, 1 - u * u))
            L = rng.uniform(80, 240) * (0.4 + 0.6 * prof)
            item = (cx + u * 150, -20, L, rng.uniform(2.2, 4.2), u * rng.uniform(6, 22))
            (md if rng.random() < 0.4 else dk).append(item)
        s.path(strand_d(dk), P['leaf_d'], 0.55)
        s.path(strand_d(md), P['leaf_m'], 0.5)
    s.close()
    # dark grass along the bottom edge (below the walk band)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(240, 480)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 740), rng.uniform(30, 66), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 500, W, lambda x: rng.uniform(900, 1400)):
        bush(s, x, 745, rng.uniform(140, 220), rng.uniform(56, 84), rng, P, -1)
    s.close()
    return s
