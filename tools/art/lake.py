# World 3 - Lake of Reflections (dusk). v2: concept board 01, bottom half.
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_lake() -> (layers, layout).
#
# Look: dusk lilac / violet sky with heavy clouds and a low sun between layered purple
# mountains; a distant castle village with warm windows, a tower and an aqueduct; cypress
# trees; a pink blossom tree framing the shore; a carved standing stone with a crescent;
# reeds, lily pads and pink flowers in a dark foreground. The water itself is mostly drawn
# at runtime (LakeScene: flipped reflection + a deep blue starfield + ripple shader); the
# water.svg here is only the base colour beneath it.
#
# Light: the low sun sits at screen x ~470, so on the shore things are lit from the left
# side of the frame and the far bank (right) is lit from the left as well.
LAKE_W = 3200
L_WATER_TOP = 455
L_HAZE = '#b79bc4'
L_SUN = (470, 430)
L_PAL = {
    'trunk': '#33243a', 'trunk_l': '#8a6478',
    'leaf_dd': '#18202a', 'leaf_d': '#243038', 'leaf_m': '#3c4c4a', 'leaf_l': '#66745e', 'leaf_h': '#c9a98e',
    'bl_dd': '#4f2550', 'bl_d': '#7c3d6e', 'bl_m': '#a95a8c', 'bl_l': '#d184aa', 'bl_h': '#f2b6c8',
    'rock_dd': '#2c2840', 'rock_d': '#464060', 'rock_m': '#6d6582', 'rock_l': '#ab9cb2', 'moss': '#5d6a4c',
    'gr_dd': '#121820', 'gr_d': '#1f2a2c', 'gr_m': '#34433c', 'gr_l': '#56634f', 'gr_h': '#a39577',
    'path_d': '#4e3f48', 'path_m': '#6f5c63', 'path_l': '#9c8584',
    'shadow': '#160f26',
}
L_SHADOW = '#241a3c'
L_LIGHTS = '#ffcf7e'   # warm village windows (not the ivory of the recurring light)


# --------------------------------------------------------------------------
# lake helpers
# --------------------------------------------------------------------------
def lk_heavy_cloud(s, cx, cy, w, h, rng, top, bot, rim, rim_a, sun_dx, lit=None, flat=1.0):
    """A heavy dusk cloud: a cauliflower of puffs, flat-ish underside, a lit rim on the
    sun-facing underside, darker body above. flat < 1 squashes it into a long bank."""
    n = max(10, int(w / 12))
    puffs = []
    for _ in range(n):
        u = rng.uniform(-1, 1)
        prof = max(0.0, 1 - u * u) ** 0.6
        r = h * rng.uniform(0.18, 0.32) * (0.55 + 0.6 * prof)
        puffs.append((cx + u * w / 2, cy - prof * h * flat * rng.uniform(0.05, 0.8), r))
    for _ in range(n // 2):
        u = rng.uniform(-0.92, 0.92)
        puffs.append((cx + u * w / 2, cy + rng.uniform(-0.06, 0.04) * h, h * rng.uniform(0.12, 0.2)))
    sd = 1 if sun_dx > 0 else -1
    el = lambda items: [(x, y, r, r * flat) for x, y, r in items]
    # soft outer edge: a blurred-looking skirt from radial gradients
    s.ellipse(cx, cy - h * 0.3, w * 0.6, h * 0.75 * flat + 10, puff_grad(s, bot, 0.3))
    ellipses(s, el([(x + sd * r * 0.12, y + r * 0.2 * flat, r) for x, y, r in puffs]), rim, rim_a)
    g = s.lin([(0, top), (0.55, mix(top, bot, 0.45)), (1, bot)], 0, cy - h * 0.9 * flat, 0, cy + h * 0.25, user=True)
    ellipses(s, el(puffs), g)
    # gentle shading inside the mass (no hard discs)
    s.ellipse(cx - sd * w * 0.12, cy - h * 0.35 * flat, w * 0.32, h * 0.3 * flat, puff_grad(s, top, 0.35))
    if lit:
        s.ellipse(cx + sd * w * 0.22, cy - h * 0.1 * flat, w * 0.2, h * 0.22 * flat, puff_grad(s, lit, 0.28))


def lk_ridge(peaks, base, nz, rough=0.07, scale=90):
    def y(x):
        hm = 0.0
        for px, ph, pw in peaks:
            u = abs(x - px) / pw
            if u < 1:
                hm = max(hm, ph * (0.55 * (1 - u) ** 1.4 + 0.45 * (1 - u * u)))
        return base - hm - hm * rough * (0.5 + 0.5 * nz.fbm(x / scale)) - 6 * nz.fbm(x / 40 + 9)
    return y


def lk_range(s, W, peaks, base, nz, fill_top, fill_bot, shade, lit, sun_x, shade_a=0.4, lit_a=0.35,
             rng=None, gullies=True):
    yf = lk_ridge(peaks, base, nz)
    g = s.lin([(0, fill_top), (1, fill_bot)], 0, base - max(p[1] for p in peaks), 0, base + 10, user=True)
    s.path(ridge_d(-4, W + 4, yf, base + 12, 6), g)
    for px, ph, pw in peaks:
        sd = 1 if px > sun_x else -1   # shaded side points away from the sun
        # shaded face: the ridge on the far side, then a soft inner curve back to the summit
        side = [(px + sd * pw * t, yf(px + sd * pw * t) + 1) for t in (0, 0.1, 0.22, 0.36, 0.52, 0.7, 0.88)]
        inner = [(px + sd * pw * 0.55, base + 6), (px + sd * pw * 0.22, base - ph * 0.3),
                 (px + sd * pw * 0.06, base - ph * 0.72)]
        gs = s.lin([(0, shade, shade_a), (0.6, shade, shade_a * 0.7), (1, shade, shade_a * 0.15)], 0, base - ph, 0, base, user=True)
        s.path(smooth_closed(side + [(side[-1][0], base + 6)] + inner, 0.7), gs)
        # lit band down the sun-facing ridge, fading into the slope
        lp = [(px - sd * pw * t, yf(px - sd * pw * t) + 1) for t in (0.02, 0.12, 0.25, 0.4, 0.55)]
        lo = [(x + sd * (4 + 10 * i), y + 8 + ph * 0.12 * i) for i, (x, y) in enumerate(lp)]
        gl = s.lin([(0, lit, lit_a), (1, lit, 0)], 0, base - ph, 0, base - ph * 0.35, user=True)
        s.path(smooth_closed(lp + lo[::-1], 0.7), gl)
        if gullies and rng:
            d = []
            for _ in range(rng.randint(2, 4)):
                t = rng.uniform(0.15, 0.7)
                gx = px + sd * pw * t
                gy = yf(gx) + 4
                L = ph * rng.uniform(0.25, 0.5)
                ww = rng.uniform(1.0, 2.0)
                d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
                    f(gx - ww), f(gy), f(gx - sd * L * 0.25), f(gy + L * 0.5), f(gx - sd * L * 0.15), f(gy + L),
                    f(gx - sd * L * 0.2 + ww * 2), f(gy + L * 0.5), f(gx + ww), f(gy)))
            s.path(''.join(d), shade, shade_a * 0.6)
    return yf


def lk_cypress(s, x, base, h, w, col, lit=None, sun=-1, lit_a=0.45, rng=None):
    r = rng or random.Random(int(x * 7 + h))
    pts = [(x - w * 0.45, base + 2)]
    for t in (0.12, 0.3, 0.5, 0.7, 0.86):
        k = math.sin(math.pi * (0.18 + 0.82 * (1 - t))) * (1 - t) ** 0.25
        pts.append((x - w * 0.55 * k * r.uniform(0.9, 1.08), base - h * t))
    pts.append((x + r.uniform(-1.5, 1.5), base - h))
    for t in (0.86, 0.7, 0.5, 0.3, 0.12):
        k = math.sin(math.pi * (0.18 + 0.82 * (1 - t))) * (1 - t) ** 0.25
        pts.append((x + w * 0.55 * k * r.uniform(0.9, 1.08), base - h * t))
    pts.append((x + w * 0.45, base + 2))
    s.path(smooth_closed(pts, 0.8), col)
    if lit:
        li = [(x + sun * (abs(px - x) * 0.55) if (px - x) * sun > 0 else x + sun * w * 0.08, py)
              for px, py in pts]
        s.path(smooth_closed(li, 0.8), lit, lit_a)


def lk_house(s, x, base, w, h, wall, wall_l, roof, sun, rng, windows=2, roof_h=None, lights=L_LIGHTS):
    roof_h = roof_h if roof_h is not None else w * rng.uniform(0.3, 0.45)
    s.rect(x - w / 2, base - h, w, h, wall)
    lw = w * 0.38
    s.rect(x - w / 2 if sun < 0 else x + w / 2 - lw, base - h, lw, h, wall_l, 0.55)
    s.path(poly([(x - w / 2 - 3, base - h), (x + w / 2 + 3, base - h), (x + w * 0.1, base - h - roof_h),
                 (x - w * 0.1, base - h - roof_h)]), roof)
    out = []
    for i in range(windows):
        if rng.random() < 0.25:
            continue
        wx = x - w / 2 + w * (i + 0.5) / windows + rng.uniform(-1, 1)
        wy = base - h * rng.uniform(0.45, 0.75)
        out.append((wx, wy))
    for wx, wy in out:
        s.circle(wx, wy, 9, glow_grad(s, '#ffb860', 0.55))
        s.rect(wx - 1.6, wy - 2.4, 3.2, 4.4, lights)
    return out


def lk_tower(s, x, base, w, h, wall, wall_l, roof, sun, cone=True):
    s.rect(x - w / 2, base - h, w, h, wall)
    s.rect(x - w / 2 if sun < 0 else x + w / 2 - w * 0.4, base - h, w * 0.4, h, wall_l, 0.55)
    if cone:
        s.path(poly([(x - w / 2 - 2, base - h), (x + w / 2 + 2, base - h), (x, base - h - w * 1.6)]), roof)
    else:
        for i in range(3):
            s.rect(x - w / 2 + i * w / 2.5, base - h - 5, w / 5, 5, wall)
    s.circle(x, base - h * 0.78, 10, glow_grad(s, '#ffb860', 0.6))
    s.rect(x - 1.6, base - h * 0.78 - 3, 3.2, 6, L_LIGHTS)


def lk_aqueduct(s, x0, x1, top, base, n, col, lit, sun):
    """Two-tier arcade with real holes (evenodd), so the far layer shows through."""
    d = ['M%s %sL%s %sL%s %sL%s %sZ' % (f(x0), f(top), f(x1), f(top), f(x1), f(base), f(x0), f(base))]
    span = (x1 - x0) / n
    pier = span * 0.24
    mid = top + (base - top) * 0.36
    for i in range(n):
        a0 = x0 + i * span + pier / 2
        a1 = a0 + span - pier
        r = (a1 - a0) / 2
        spring = base - (base - mid) * 0.15 - r * 0.2
        spring = max(spring, mid + r + 6)
        d.append('M%s %sL%s %sA%s %s 0 0 1 %s %sL%s %sZ' % (f(a0), f(base + 1), f(a0), f(spring), f(r), f(r),
                                                          f(a1), f(spring), f(a1), f(base + 1)))
    m = n * 2
    sp2 = (x1 - x0) / m
    for i in range(m):
        a0 = x0 + i * sp2 + sp2 * 0.18
        a1 = a0 + sp2 * 0.64
        r = (a1 - a0) / 2
        sy = mid - 4
        d.append('M%s %sL%s %sA%s %s 0 0 1 %s %sL%s %sZ' % (f(a0), f(sy), f(a0), f(top + 6 + r), f(r), f(r),
                                                          f(a1), f(top + 6 + r), f(a1), f(sy)))
    s.path(''.join(d), col, 1.0, ' fill-rule="evenodd"')
    s.rect(x0, top - 3, x1 - x0, 4, lit, 0.5)
    s.rect(x0, mid - 4, x1 - x0, 3, lit, 0.3)


def lk_reeds(s, items, rng, col, head=None):
    """items: (x, base, h). Thin curved blades; some carry a cattail head."""
    d, heads = [], []
    for x, base, h in items:
        lean = rng.uniform(-0.25, 0.25) * h
        w = max(1.0, h * 0.022)
        tx, ty = x + lean, base - h
        cx, cy = x + lean * 0.2, base - h * 0.55
        d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(base), f(cx - w * 0.5), f(cy), f(tx), f(ty),
                                                     f(cx + w * 0.5), f(cy), f(x + w), f(base)))
        if head and rng.random() < 0.35:
            heads.append((x + lean * 0.78, base - h * 0.82, w * 1.9, h * 0.07))
    s.path(''.join(d), col)
    if heads:
        ellipses(s, heads, head)


def lk_flower(s, x, y, r, petal, centre, rng, n=5):
    d = []
    a0 = rng.uniform(0, TAU)
    for i in range(n):
        a = a0 + i * TAU / n
        px, py = x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.5
        d.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" transform="rotate(%d %s %s)"/>' % (
            f(px), f(py), f(r * 0.55), f(r * 0.32), int(math.degrees(a)), f(px), f(py)))
    s.add('<g fill="%s">%s</g>' % (petal, ''.join(d)))
    s.circle(x, y, max(1, r * 0.24), centre)


def lk_lily(s, x, y, r, rng, pad='#1f3b3a', pad_l='#3f6658', bloom=None):
    """Lily pad seen at a low angle (with its notch) and an optional pink water lily."""
    a = rng.uniform(-0.6, 0.6)
    s.path('M%s %sA%s %s 0 1 1 %s %sL%s %sZ' % (f(x + math.cos(a) * r), f(y + math.sin(a) * r * 0.3), f(r),
                                                 f(r * 0.3), f(x + math.cos(a + 0.5) * r),
                                                 f(y + math.sin(a + 0.5) * r * 0.3), f(x), f(y)), pad)
    s.ellipse(x - r * 0.15, y - r * 0.06, r * 0.6, r * 0.13, pad_l, 0.6)
    if bloom:
        bx, by = x + rng.uniform(-r * 0.3, r * 0.3), y - 2
        s.circle(bx, by - 4, r * 0.9, glow_grad(s, '#ffc4dc', 0.35))
        for k, (dx, hh) in enumerate(((-6, 7), (6, 7), (-3, 10), (3, 10), (0, 12))):
            s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(bx + dx * 0.4 - 3), f(by), f(bx + dx - 2), f(by - hh * 0.6),
                                                       f(bx + dx), f(by - hh), f(bx + dx + 2), f(by - hh * 0.6),
                                                       f(bx + dx * 0.4 + 3), f(by)),
                   bloom if k < 2 else mix(bloom, '#fff2f6', 0.45))


def lk_standing_stone(s, x, base, rng, sun=-1):
    """Weathered standing stone with a crescent carved inside a ring (the shoreline landmark)."""
    s.ellipse(x + 14, base + 2, 52, 8, '#0d0a18', 0.5)
    pts = [(x - 26, base + 3), (x - 29, base - 30), (x - 27, base - 74), (x - 30, base - 108), (x - 22, base - 128),
           (x - 6, base - 134), (x + 10, base - 131), (x + 21, base - 122), (x + 24, base - 96), (x + 27, base - 52),
           (x + 30, base + 3)]
    s.path(smooth_closed(pts, 0.55), '#3a3550')
    # lit face (left, toward the low sun) and a cool shaded right flank
    face = [(x - 26, base + 2), (x - 29, base - 30), (x - 27, base - 74), (x - 30, base - 108), (x - 22, base - 128),
            (x - 6, base - 134), (x + 8, base - 130), (x + 12, base - 100), (x + 14, base - 50), (x + 12, base + 2)]
    s.path(smooth_closed(face, 0.55), s.lin([(0, '#8c8198'), (1, '#5d5670')], x - 30, base - 130, x + 14, base, user=True))
    s.path(smooth_closed([(x - 28, base - 96), (x - 30, base - 110), (x - 22, base - 127), (x - 6, base - 133),
                          (x - 12, base - 122), (x - 22, base - 108)], 0.6), '#d9b8b8', 0.45)
    # cracks and pits
    d = []
    for _ in range(7):
        yy = base - rng.uniform(10, 120)
        xx = x + rng.uniform(-22, 14)
        d.append('M%s %sq%s %s %s %s' % (f(xx), f(yy), f(rng.uniform(2, 5)), f(rng.uniform(2, 5)),
                                         f(rng.uniform(3, 7)), f(rng.uniform(5, 12))))
    s.add('<path d="%s" stroke="#262238" stroke-opacity="0.5" stroke-width="1.1" fill="none"/>' % ''.join(d))
    ellipses(s, [(x + rng.uniform(-20, 12), base - rng.uniform(15, 115), rng.uniform(1, 2.4), rng.uniform(0.8, 1.6))
                 for _ in range(14)], '#2c283e', 0.45)
    # carving: a ring with a crescent inside, cut into the lit face
    cx, cy, R = x - 7, base - 82, 16
    s.add('<circle cx="%s" cy="%s" r="%s" stroke="#2a2540" stroke-width="2.4" fill="none" stroke-opacity="0.8"/>'
          % (f(cx), f(cy), f(R)))
    s.add('<circle cx="%s" cy="%s" r="%s" stroke="#d6c6d2" stroke-width="0.9" fill="none" stroke-opacity="0.4"/>'
          % (f(cx - 0.9), f(cy - 0.9), f(R + 1.8)))
    s.path('M%s %sA10 10 0 1 0 %s %sA7.4 7.4 0 1 1 %s %sZ' % (f(cx + 3), f(cy - 9.6), f(cx + 3), f(cy + 9.6),
                                                            f(cx + 3), f(cy - 9.6)), '#2a2540', 0.85)
    s.path('M%s %sA10 10 0 0 0 %s %s' % (f(cx + 2), f(cy - 10.4), f(cx - 9), f(cy + 3)), 'none', 1.0,
           ' stroke="#ead8de" stroke-opacity="0.5" stroke-width="1"')
    # moss and small flowers at the foot
    s.path(scallop(x - 4, base - 4, 34, 10, rng, 14, 0.3), '#2f3a30')
    s.path(scallop(x - 12, base - 9, 20, 6, rng, 10, 0.3), '#55624a', 0.9)
    s.path(scallop(x - 26, base - 60, 6, 14, rng, 8, 0.3), '#4c5a44', 0.7)
    flower_dots(s, [(x - 30 + rng.uniform(0, 64), base - rng.uniform(0, 10), rng.uniform(1.6, 2.6)) for _ in range(9)],
                '#e590b6', '#fff0f4')


def lk_steps(s, x0, base0, n, dx, dy, rng):
    """Stone steps climbing out of the water to the far-bank landing."""
    for i in range(n):
        x = x0 + i * dx
        y = base0 - i * dy
        w = rng.uniform(80, 104)
        s.path(smooth_closed([(x - w / 2, y), (x - w / 2 + 4, y - 12), (x + w / 2 - 2, y - 13), (x + w / 2, y),
                              (x + w / 2 - 6, y + 9), (x - w / 2 + 6, y + 9)], 0.6), '#3a3550')
        s.path(smooth_closed([(x - w / 2 + 3, y - 10), (x - w / 2 + 10, y - 16), (x + w / 2 - 8, y - 16),
                              (x + w / 2 - 2, y - 11), (x + w / 2 - 12, y - 7), (x - w / 2 + 10, y - 7)], 0.6),
               '#7a7088')
        s.rect(x - w / 2 + 8, y - 16, w * 0.4, 2, '#d8c2c4', 0.4)
        if rng.random() < 0.6:
            s.path(scallop(x + rng.uniform(-20, 20), y - 14, rng.uniform(10, 18), 3, rng, 8, 0.3), '#5d6a4c', 0.85)


def lk_arch(s, x, base, w, h, rng, P):
    """Ruined stone arch on the far bank, a lantern glowing inside."""
    t = 22
    stone = '#4b4462'
    lit = '#8c7f98'
    # pillars
    for sx in (x - w / 2, x + w / 2 - t):
        s.rect(sx, base - h, t, h, stone)
        s.rect(sx, base - h, t * 0.4, h, lit, 0.45)
        for k in range(5):
            s.rect(sx, base - h + k * h / 5, t, 1.4, '#2c2840', 0.5)
    # arch ring
    r_out = w / 2
    r_in = w / 2 - t
    cy = base - h
    s.path('M%s %sA%s %s 0 0 1 %s %sL%s %sA%s %s 0 0 0 %s %sZ' % (
        f(x - r_out), f(cy), f(r_out), f(r_out), f(x + r_out), f(cy), f(x + r_in), f(cy), f(r_in), f(r_in),
        f(x - r_in), f(cy)), stone)
    s.path('M%s %sA%s %s 0 0 1 %s %s' % (f(x - r_out + 2), f(cy), f(r_out - 2), f(r_out - 2), f(x), f(cy - r_out + 2)),
           'none', 1, ' stroke="%s" stroke-width="5" stroke-opacity="0.5"' % lit)
    # broken top on the right
    s.path(poly([(x + r_out * 0.35, cy - r_out * 0.94), (x + r_out * 0.62, cy - r_out * 0.78),
                 (x + r_out * 0.5, cy - r_out * 0.98)]), P['rock_d'])
    # ivy
    for sx in (x - w / 2 + 4, x + w / 2 - 10):
        it = [(sx + rng.uniform(-6, 10), base - h - rng.uniform(-10, 40), rng.uniform(4, 8)) for _ in range(10)]
        circles(s, it, '#2f3d34')
        circles(s, it[::3], '#4d5d45')
    # lantern hanging inside
    lx, ly = x, cy - r_in * 0.15
    s.add('<path d="M%s %sL%s %s" stroke="#2c2840" stroke-width="1.2"/>' % (f(lx), f(cy - r_in + 2), f(lx), f(ly - 8)))
    s.circle(lx, ly, 70, glow_grad(s, '#ffb45c', 0.45))
    s.rect(lx - 5, ly - 8, 10, 13, '#3a2a30')
    s.rect(lx - 3, ly - 6, 6, 9, '#ffd28a')
    s.circle(lx, ly - 1, 16, glow_grad(s, '#fff0c8', 0.8))


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def lake_sky():
    s = Svg(VW, VH)
    rng = random.Random('lake-sky')
    WT = L_WATER_TOP
    sx, sy = L_SUN
    s.rect(0, 0, VW, VH, s.lin([(0, '#2e2856'), (0.16, '#463b72'), (0.32, '#695592'), (0.45, '#9473a6'),
                                (0.54, '#bd85a6'), (0.6, '#e09ba0'), (0.635, '#f4b896'), (0.7, '#f8c99c'),
                                (1, '#f8c99c')]))
    # wide warm glow around the low sun
    s.ellipse(sx, sy, 760, 300, s.rad([(0, '#ffd9a0', 0.7), (0.25, '#f6a98e', 0.4), (0.6, '#c886a8', 0.14),
                                      (1, '#c886a8', 0)]))
    # high thin streaks
    for cx, cy, w, h in ((220, 205, 380, 10), (600, 250, 300, 8), (980, 230, 340, 9), (1180, 300, 260, 7),
                         (380, 320, 260, 6), (820, 335, 300, 6)):
        s.ellipse(cx, cy, w / 2, h, puff_grad(s, '#e7a7b4', 0.35))
    # heavy clouds: big masses up high, smaller lit banks near the horizon
    big = [(1010, 110, 760, 170, '#2f2856', '#5f4c80', '#e7a0a8', 0.75),
           (170, 70, 560, 130, '#2c2652', '#574878', '#d897aa', 0.6),
           (610, 40, 420, 90, '#2c2652', '#4f4274', '#c98aa6', 0.45),
           (1230, 250, 360, 90, '#3e3468', '#7a5f8e', '#f2ad9c', 0.8),
           (90, 250, 300, 70, '#3a3266', '#6e5888', '#e8a3a6', 0.7)]
    for cx, cy, w, h, top, bot, rim, ra in big:
        lk_heavy_cloud(s, cx, cy, w, h, rng, top, bot, rim, ra, sx - cx, lit='#c88fb0')
    low = [(800, 352, 560, 110, '#6e5690', '#c4869e', '#ffcfa4', 0.9), (230, 374, 440, 96, '#64508a', '#b77e9c', '#ffc39e', 0.85),
           (1130, 384, 420, 96, '#64508a', '#ad7898', '#f7b49c', 0.8), (540, 294, 400, 90, '#5a4882', '#a57498', '#ffc39e', 0.75)]
    for cx, cy, w, h, top, bot, rim, ra in low:
        lk_heavy_cloud(s, cx, cy, w, h, rng, top, bot, rim, ra, sx - cx, lit='#f0b4b0', flat=0.38)
    # haze down to the horizon
    vband(s, VW, WT - 120, WT + 4, '#f1b39a', 0, 0.55, extend=VH)
    s.ellipse(sx, WT - 8, 420, 60, glow_grad(s, '#ffe0a8', 0.75))
    # the sun itself, low and soft
    s.circle(sx, sy, 70, s.rad([(0, '#fff6e2', 1), (0.32, '#ffefcc', 0.95), (0.42, '#ffd9a0', 0.5),
                                (1, '#ffc890', 0)]))
    return s


def lake_far(W):
    lw = layer_w(W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('lake-far')
    WT = L_WATER_TOP
    sun_l = 560  # the sun's far-layer x for most of the walk
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lw, WT + 1))
    s.open('clip-path="url(#wl)"')
    # back range: tall, pale, pinkish toward the sun
    back = [(60, 230, 230), (300, 170, 200), (930, 250, 260), (1180, 215, 230), (1430, 245, 230), (720, 90, 170)]
    lk_range(s, lw, back, WT - 8, Noise('lake-far-a'), '#6c5c92', '#a383a8', '#53457a', '#e0a6aa', sun_l,
             0.22, 0.2, rng)
    vband(s, lw, WT - 150, WT, L_HAZE, 0, 0.55)
    # front range: darker violet, lower, a deep notch for the sun
    front = [(130, 150, 210), (230, 105, 110), (360, 95, 150), (840, 160, 220), (960, 118, 120), (1060, 120, 170),
             (1330, 175, 230), (1210, 110, 120), (590, 30, 120)]
    lk_range(s, lw, front, WT - 2, Noise('lake-far-b'), '#46396c', '#6c5486', '#2f2754', '#c9909f', sun_l,
             0.4, 0.3, rng)
    # forested foothills along the far shore (tiny tree crowns), fading into the haze
    nzf = Noise('lake-far-f')
    foot = lambda x: WT - 10 - 16 * (0.5 + 0.5 * nzf.fbm(x / 70)) * (0.3 + 0.7 * smoothstep(30, 200, abs(x - sun_l)))
    s.path(ridge_d(-4, lw + 4, foot, WT + 2, 8), '#4a3c6c')
    crowns = [(x, foot(x) + 2, rng.uniform(3, 6)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(4, 8))
              if abs(x - sun_l) > 60]
    circles(s, crowns, '#4a3c6c')
    circles(s, [(x + 1, y - 1, r * 0.5) for x, y, r in crowns[::3]], '#7a6090', 0.5)
    vband(s, lw, WT - 80, WT + 1, '#c99ab4', 0, 0.5)
    s.close()
    return s


def lake_mid(W):
    lw = layer_w(W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('lake-mid')
    nz = Noise('lake-mid-n')
    WT = L_WATER_TOP
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lw, WT + 1))
    s.open('clip-path="url(#wl)"')
    sun_m = 640
    tree_col = '#3a3160'
    tree_far = '#4d4274'
    # low wooded far shore on the left, flat under the sun
    hills = lambda x: WT - 4 - (14 + 36 * (0.5 + 0.5 * nz.fbm(x / 140))) * (0.35 + 0.65 * smoothstep(80, 420, abs(x - sun_m)))
    s.path(ridge_d(0, lw, hills, WT + 2, 10), tree_far)
    d = []
    for x in place_along(rng, 0, lw, lambda x: rng.uniform(6, 14)):
        k = smoothstep(60, 380, abs(x - sun_m))
        if k < 0.2:
            continue
        r = rng.uniform(5, 11) * k
        d.append((x, hills(x) + r * 0.3, r))
    circles(s, d, tree_far)
    s.rect(0, WT - 2, lw, 3, '#f4c0a0', 0.4)
    # cypress groves on the far shore
    for x0, n in ((240, 4), (980, 6), (1700, 3)):
        for i in range(n):
            x = x0 + i * rng.uniform(12, 22)
            h = rng.uniform(46, 84)
            lk_cypress(s, x, hills(x) + 6, h, h * 0.16, '#2a2550', '#7d6492', -1, 0.35, rng)
    # village on a rocky rise: cliff, houses, tower, aqueduct (centre right of the layer)
    vx = 1180
    cliff = [(vx - 210, WT + 2), (vx - 190, WT - 40), (vx - 150, WT - 62), (vx - 60, WT - 74), (vx + 40, WT - 80),
             (vx + 120, WT - 70), (vx + 175, WT - 96), (vx + 200, WT - 60), (vx + 230, WT + 2)]
    s.path(smooth_open(cliff) + 'Z', s.lin([(0, '#5e4f7e'), (1, '#3c3260')], 0, WT - 100, 0, WT, user=True))
    s.path(smooth_open([(vx - 200, WT - 30), (vx - 150, WT - 58), (vx - 60, WT - 70), (vx - 20, WT - 60),
                        (vx - 90, WT - 40)]) + 'Z', '#a07e9c', 0.35)
    wall, wall_l, roof = '#6c5a80', '#c29a98', '#2e2648'
    houses = [(vx - 150, 26, 30), (vx - 118, 22, 40), (vx - 86, 30, 34), (vx - 50, 24, 52), (vx - 18, 34, 38),
              (vx + 22, 26, 46), (vx + 56, 30, 32), (vx + 92, 22, 40), (vx + 128, 28, 30)]
    for hx, hw, hh in houses:
        base = WT - 64 - 8 * math.sin(hx * 0.05)
        lk_house(s, hx, base, hw, hh, wall, wall_l, roof, -1, rng, windows=2)
    lk_tower(s, vx - 30, WT - 72, 20, 120, wall, wall_l, roof, -1, cone=True)
    lk_tower(s, vx + 150, WT - 92, 16, 70, wall, wall_l, roof, -1, cone=False)
    # cypress among the houses
    for x in (vx - 175, vx - 165, vx + 10, vx + 110, vx + 186):
        lk_cypress(s, x, WT - 62, rng.uniform(50, 76), 11, '#252048', '#7d6492', -1, 0.3, rng)
    # aqueduct from the village rise to a right-hand cliff
    lk_aqueduct(s, vx + 220, vx + 520, WT - 112, WT + 2, 4, '#55476f', '#d4a2a0', -1)
    rc = [(vx + 500, WT + 2), (vx + 505, WT - 120), (vx + 540, WT - 190), (vx + 600, WT - 214), (vx + 660, WT - 200),
          (vx + 700, WT - 170), (vx + 730, WT + 2)]
    s.path(smooth_open(rc) + 'Z', s.lin([(0, '#57487a'), (1, '#33295a')], 0, WT - 220, 0, WT, user=True))
    s.path(smooth_open([(vx + 505, WT - 110), (vx + 540, WT - 185), (vx + 590, WT - 205), (vx + 560, WT - 150),
                        (vx + 530, WT - 60)]) + 'Z', '#b88ea4', 0.35)
    # ruined colonnade on top of the right cliff
    for k in range(4):
        cx = vx + 560 + k * 26
        s.rect(cx, WT - 250 + (k % 2) * 8, 7, 42 - (k % 2) * 8, '#5a4b78')
    s.rect(vx + 556, WT - 254, 64, 6, '#5a4b78')
    for x in (vx + 640, vx + 655, vx + 690):
        lk_cypress(s, x, WT - 196 + (x - vx - 640) * 0.5, rng.uniform(46, 70), 11, '#252048', '#7d6492', -1, 0.3, rng)
    # haze at the foot, lit water line
    vband(s, lw, WT - 60, WT + 1, '#c99ab4', 0, 0.5)
    s.rect(0, WT - 1, lw, 2, '#ffd2b0', 0.5)
    s.close()
    return s


def lake_near(W):
    lw = layer_w(W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('lake-near')
    WT = L_WATER_TOP
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lw, WT + 1))
    s.open('clip-path="url(#wl)"')
    P = toward(L_PAL, '#4a3f6e', 0.35)
    # a low islet with cypresses on the left
    s.path(smooth_open([(150, WT + 2), (190, WT - 12), (260, WT - 20), (340, WT - 16), (400, WT + 2)]) + 'Z', '#2c2648')
    for x, h in ((230, 110), (252, 136), (276, 96), (320, 84)):
        lk_cypress(s, x, WT - 10, h, h * 0.15, '#211c3c', '#8a6a92', -1, 0.35, rng)
    # the far bank promontory on the right: rocks, a blossom tree, a small lit shrine
    px = 2160
    rock = [(px - 300, WT + 2), (px - 250, WT - 40), (px - 170, WT - 70), (px - 60, WT - 96), (px + 60, WT - 120),
            (px + 200, WT - 140), (px + 330, WT - 150), (px + 470, WT - 160), (px + 470, WT + 2)]
    s.path(smooth_open(rock) + 'Z', s.lin([(0, '#4a3f66'), (1, '#2a2444')], 0, WT - 160, 0, WT, user=True))
    s.path(smooth_open([(px - 240, WT - 40), (px - 170, WT - 66), (px - 60, WT - 92), (px - 80, WT - 60),
                        (px - 190, WT - 30)]) + 'Z', '#a7849e', 0.4)
    for bx in (px - 230, px - 150):
        boulder(s, bx, WT + 2, rng.uniform(60, 90), rng.uniform(20, 30), rng, P, -1)
    lk_house(s, px + 40, WT - 112, 34, 40, '#5e4f74', '#b08a96', '#28203f', -1, rng, windows=1)
    blossom_tree(s, px - 60, WT - 90, 170, rng, P, -1, depth=2, lod=0.6)
    for x in (px + 120, px + 140, px + 250, px + 270):
        lk_cypress(s, x, WT - 136, rng.uniform(80, 120), 16, '#1f1a38', '#8a6a92', -1, 0.3, rng)
    vband(s, lw, WT - 40, WT + 1, '#b993b8', 0, 0.35)
    s.rect(0, WT - 1, lw, 2, '#ffd2b0', 0.45)
    s.close()
    return s


LAKE_LAND_L = 1240   # left shore: land ends here at the back edge
LAKE_LAND_R = 2590   # right bank starts here at the back edge
STONES = [1400, 1550, 1700, 1850, 2000, 2150, 2300, 2450]
STONE_Y = [602, 594, 604, 596, 606, 597, 603, 595]


def lake_ground():
    W = LAKE_W
    s = Svg(W, VH)
    rng = random.Random('lake-ground')
    nz = Noise('lake-ground-n')
    P = L_PAL
    top = lambda x: 520 - 6 * nz.fbm(x / 150)

    def land(x0, x1, side):
        xs = list(range(int(x0), int(x1) + 1, 30))
        pts_top = [(x, top(x)) for x in xs]
        if side > 0:
            edge = [(x1 + 30, top(x1) + 18), (x1 + 66, 560), (x1 + 84, 620), (x1 + 120, 680), (x1 + 150, 740)]
            return [(x0, 740)] + pts_top + edge
        edge = [(x0 - 150, 740), (x0 - 120, 680), (x0 - 84, 620), (x0 - 66, 560), (x0 - 30, top(x0) + 18)]
        return edge + pts_top + [(x1, 740)]

    g = s.lin([(0, '#6d7262'), (0.05, P['gr_l']), (0.22, P['gr_m']), (0.6, P['gr_d']), (1, P['gr_dd'])],
              0, 512, 0, 720, user=True)
    for x0, x1, sd in ((-30, LAKE_LAND_L, 1), (LAKE_LAND_R, W + 30, -1)):
        o = land(x0, x1, sd)
        rim = [(px + sd * 7, py + 3) for px, py in o]
        s.path(smooth_open(rim) + 'Z', '#6b5d6a', 0.9)       # wet stony rim
        s.path(smooth_open(o) + 'Z', g)
        # lit back edge (the low sun grazes the shore)
        xs = [x for x in range(int(x0), int(x1) + 1, 30)]
        s.path(poly([(x, top(x)) for x in xs] + [(x, top(x) + 4) for x in reversed(xs)]), '#c9a48e', 0.45)
    # path along the left shore and on the far bank
    ptop, pbot = path_edges(nz, W, 574, 616, 6)
    for x0, x1, fade_right in ((-20, LAKE_LAND_L + 60, True), (LAKE_LAND_R - 60, W + 20, False)):
        xs = list(range(int(x0), int(x1) + 1, 40))
        up = [(x, ptop(x)) for x in xs]
        dn = [(x, pbot(x)) for x in reversed(xs)]
        stops = [(0, P['path_m'], 1), (0.8, P['path_m'], 1), (1, P['path_m'], 0)] if fade_right \
            else [(0, P['path_m'], 0), (0.15, P['path_m'], 1), (1, P['path_m'], 1)]
        gp = s.lin(stops, x0, 0, x1, 0, user=True)
        s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
        # lit upper edge of the path
        s.path(smooth_open(up) + 'L' + smooth_open([(x, ptop(x) + 5) for x in reversed(xs)])[1:] + 'Z', P['path_l'], 0.35)
    # flat stones set in the path
    fl = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(40, 90)):
        if LAKE_LAND_L + 30 < x < LAKE_LAND_R - 30:
            continue
        y = (ptop(x) + pbot(x)) / 2 + rng.uniform(-10, 10)
        fl.append((x, y, rng.uniform(9, 18), rng.uniform(3, 5)))
    ellipses(s, fl, '#857077', 0.55)
    ellipses(s, [(x - 1, y - 1.5, rx * 0.7, ry * 0.5) for x, y, rx, ry in fl], '#b39c98', 0.35)
    # trees: blossom trees framing the start and the shore (light from the right of them), cypress, far bank
    blossom_tree(s, 120, 534, 400, random.Random('lake-bt0'), P, 1, depth=3, lod=1.0, spread=1.1, lean=0.15)
    for x, h in ((470, 170), (492, 210), (520, 150)):
        lk_cypress(s, x, 528, h, h * 0.16, '#141b24', '#5e5a6e', 1, 0.35, rng)
    blossom_tree(s, 640, 532, 520, random.Random('lake-bt1'), P, 1, depth=3, lod=1.0, spread=1.3, lean=0.42)
    # carved standing stone at the shore
    lk_standing_stone(s, STANDING_STONE[0], STANDING_STONE[1], random.Random('lake-ss'), sun=-1)
    # far bank: steps, landing, arch, cypress, blossom tree
    lk_steps(s, 2540, 606, 3, 46, 9, random.Random('lake-steps'))
    for x, h in ((2700, 230), (2722, 270), (2746, 200)):
        lk_cypress(s, x, 528, h, h * 0.15, '#141b24', '#7a6a80', -1, 0.4, rng)
    lk_arch(s, 2900, 560, 120, 108, random.Random('lake-arch'), P)
    blossom_tree(s, 3070, 534, 440, random.Random('lake-bt2'), P, -1, depth=3, lod=1.0, spread=1.1, lean=-0.2)
    # far-bank lantern (the crossing marker: lit at runtime once the stones show)
    stone_lantern(s, FAR_LANTERN[0], FAR_LANTERN[1], 0.75, P, light='#57506a')
    # rocks at the water edges
    for x, y, w, h in ((1240, 556, 80, 32), (1300, 610, 60, 24), (1170, 534, 50, 22), (2610, 548, 90, 40),
                       (2560, 626, 64, 24), (700, 530, 54, 26), (1020, 540, 40, 18)):
        boulder(s, x, y, w, h, rng, P, -1)
    # reeds at both water edges
    items = []
    for x in place_along(rng, LAKE_LAND_L - 40, LAKE_LAND_L + 150, lambda x: rng.uniform(8, 18)):
        items.append((x, rng.uniform(560, 700), rng.uniform(40, 80)))
    for x in place_along(rng, LAKE_LAND_R - 160, LAKE_LAND_R + 40, lambda x: rng.uniform(8, 18)):
        items.append((x, rng.uniform(570, 700), rng.uniform(40, 80)))
    lk_reeds(s, items, rng, '#28332e', '#3b2a26')
    # grass texture
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 34)):
        if LAKE_LAND_L + 40 < x < LAKE_LAND_R - 40:
            continue
        bl.append((x, top(x) + rng.uniform(4, 20), rng.uniform(8, 15), 3))
        if rng.random() < 0.5:
            y = rng.choice([rng.uniform(ptop(x) - 22, ptop(x) - 3), rng.uniform(pbot(x) + 6, 660)])
            bm.append((x, y, rng.uniform(10, 18), 4))
        if rng.random() < 0.75:
            bd.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(bl, rng), '#8a8670', 0.55)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.7)
    s.path(tufts_d(bd, rng), '#0e141a')
    # pink flowers in the grass (more of them toward the bottom)
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 50)):
        if LAKE_LAND_L < x < LAKE_LAND_R:
            continue
        fl.append((x, rng.choice([rng.uniform(top(x) + 8, ptop(x) - 6), rng.uniform(pbot(x) + 8, 712)]),
                   rng.uniform(1.8, 3.4)))
    flower_dots(s, fl[::2], '#e58fb6', '#fff0f4')
    flower_dots(s, fl[1::2], '#f4c2d6', '#ffd98a')
    # lily pads with pink water lilies on the near water
    lr = random.Random('lake-lily')
    for x in place_along(lr, LAKE_LAND_L + 120, LAKE_LAND_R - 100, lambda x: lr.uniform(40, 110)):
        y = lr.uniform(652, 712)
        lk_lily(s, x, y, lr.uniform(10, 20), lr, bloom='#f3a2c4' if lr.random() < 0.3 else None)
    return s


STANDING_STONE = (1060, 548)
FAR_LANTERN = (2640, 560)


def lake_water():
    W = LAKE_W
    WT = L_WATER_TOP
    s = Svg(W, VH)
    rng = random.Random('lake-water')
    g = s.lin([(0, '#e8b2a6'), (0.1, '#b48aac'), (0.3, '#4a3f7a'), (0.6, '#1a1d52'), (1, '#0b0e30')],
              0, WT, 0, VH, user=True)
    s.rect(0, WT, W, VH - WT, g)
    s.rect(0, WT, W, 2, '#ffe2c4', 0.6)
    d_l = []
    for _ in range(260):
        t = rng.random() ** 1.6
        y = WT + 6 + t * (VH - WT - 6)
        x = rng.uniform(0, W)
        ln = 10 + t * rng.uniform(30, 120)
        th = 0.5 + t * 1.6
        d_l.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - ln / 2), f(y), f(x), f(y - th), f(x + ln / 2), f(y),
                                                       f(x), f(y + th * 0.6), f(x - ln / 2), f(y)))
    s.path(''.join(d_l), '#f0c6d0', 0.12)
    return s


def lake_fore():
    W = layer_w(LAKE_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('lake-fore')
    s.open('filter="%s"' % s.blur(2.2, 'b2'))
    for x in place_along(rng, -40, W, lambda x: rng.uniform(420, 720)):
        n = rng.randint(10, 18)
        items = [(x + rng.uniform(-70, 70), rng.uniform(724, 750), rng.uniform(70, 170)) for _ in range(n)]
        lk_reeds(s, items, rng, '#0b0f16', '#1c1416')
        leaves = [(x + rng.uniform(-60, 60), rng.uniform(718, 740), rng.uniform(40, 80), 4) for _ in range(4)]
        s.path(tufts_d(leaves, rng), '#0d1218')
        for _ in range(rng.randint(3, 7)):
            fx = x + rng.uniform(-80, 80)
            fy = rng.uniform(650, 705)
            s.add('<path d="M%s %sQ%s %s %s %s" stroke="#121820" stroke-width="2" fill="none"/>' % (
                f(fx), f(fy), f(fx + rng.uniform(-8, 8)), f((fy + 740) / 2), f(fx + rng.uniform(-10, 10)), f(745)))
            lk_flower(s, fx, fy, rng.uniform(7, 12), rng.choice(['#e48fb4', '#f2b0c8', '#d47aa2']), '#ffe0a0', rng)
    s.close()
    return s


def build_lake():
    W = LAKE_W
    out = {
        'sky': lake_sky(),
        'far': lake_far(W),
        'mid': lake_mid(W),
        'near': lake_near(W),
        'ground': lake_ground(),
        'water': lake_water(),
        'fore': lake_fore(),
    }
    layout = {
        'world': 'lake', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 140, 'y': 596}, 'exit': {'x': 3080},
        'tint': {'ambient': '#e6c8e6', 'shadow': L_SHADOW},
        'points': {
            'shore': {'x0': 930, 'x1': 1290},
            'waterTop': L_WATER_TOP,
            'reflectionAxisY': L_WATER_TOP,
            'stones': [{'x': x, 'y': y} for x, y in zip(STONES, STONE_Y)],
            'standingStone': {'x': STANDING_STONE[0], 'y': STANDING_STONE[1]},
            'farLantern': {'x': FAR_LANTERN[0], 'y': FAR_LANTERN[1]},
            'landing': {'x': 2640, 'y': 598},
            'sunX': L_SUN[0],
        },
    }
    return out, layout
