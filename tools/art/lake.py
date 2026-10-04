# World 2 - Lake of Reflections (v2.1: cosmic day, no civilization, compressed).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_lake() -> (layers, layout).
#
# Look (docs/CHANGES-v2.1.md §A, §C): the shared cosmic sky (cosmic_sky(), accent 'lake':
# a rose-lilac band, a low sun on the right, the Milky Way through the open upper sky) over
# a lit, saturated daytime lake shore. The far shore is natural: hazy soft ranges with a
# taller peak to the right (the mountain ahead), rounded rock pillars like the forest's,
# wooded hills, cypress groves and blossom trees, a small islet. The observation spot is a
# plain weathered standing rock (no carving). The far bank is reached over natural rocks;
# a patch of softly glowing flowers there is the crossing marker. Nothing man-made.
#
# The water is drawn at runtime (LakeScene: the flipped sky / land reflection, the lake's
# own deeper, brighter starfield, the reflected star line, ripples); water.svg is only the
# base colour beneath it.
#
# Light: the low sun is right of centre (sky x ~860), like the forest: lit planes face right
# and take the band's warm rose-peach; shade sides take the sky's cool lavender-violet.
#
# Walk (world x, 150 px/s; v2.2 polish: L_OX = 440 px of shore trail added on the left, so the
# older traveller is seen ahead and met a few seconds in; every point below is in the lake's own
# frame (LAKE_W0) and is shifted by L_OX when written to layout.json):
#      140  spawn on the shore trail (world)
#      720  the older traveller under the blossom tree (frame 280)              ~4 s
#      800-1130  the shoreline observation zone; the standing rock at 920       ~0.5-2.5 s
#     1240-1940  six broad stepping stones (140 px apart)                       ~5 s
#     2130  the landing on the far bank (the glowing flowers at 2185)           ~1.3 s
#     2500  exit into luminous mist (the mountain beyond)                       ~2.5 s
#
# The layers are drawn in the lake's frame inside a translate(L_OX * scroll factor), so the
# composition at every point of the walk is exactly as before; the added strip on the left is
# filled with its own seeded detail (`*_west` randoms), so nothing to its right changes.
LAKE_W0 = 2200
L_OX = 440
LAKE_W = LAKE_W0 + L_OX
L_WATER_TOP = 455
L_SUN = (860, 410, 22)          # sky-layer x, y, r (just above the far water line)
L_HAZE = '#fde4e8'              # luminous rose-ivory air near the horizon
L_HAZE_FAR = '#f4d4e2'          # the far ranges sink into a rosier glow
L_SHADOW = '#2e2a62'            # cool violet shade (vignette tint, shadows)
L_PAL = {
    # the forest's daylight palette, the stone tuned to the lake's rose-lilac light
    'trunk': '#58344a', 'trunk_l': '#d88c76',
    'leaf_dd': '#1d4c4c', 'leaf_d': '#2a6b5e', 'leaf_m': '#3e9473', 'leaf_l': '#7cc688', 'leaf_h': '#ecf3a6',
    'bl_dd': '#8c3f8c', 'bl_d': '#bd5ea6', 'bl_m': '#ea8cc0', 'bl_l': '#ffb9d3', 'bl_h': '#fff0e4',
    'rock_dd': '#6a5fa8', 'rock_d': '#8a7cc0', 'rock_m': '#efbcb8', 'rock_l': '#ffe4dc', 'moss': '#82c27a',
    'gr_dd': '#2a6658', 'gr_d': '#357c5e', 'gr_m': '#4ea866', 'gr_l': '#8ecf74', 'gr_h': '#e6f29e',
    'path_d': '#c69c8e', 'path_m': '#e8c8b4', 'path_l': '#faeadc',
    'shadow': '#2e2a62',
}
L_ROCK_FAR = {'rock_dd': '#9486c8', 'rock_d': '#ab9cd4', 'rock_m': '#f6cac4', 'rock_l': '#ffeae0'}
L_ROCK_MID = {'rock_dd': '#7468b4', 'rock_d': '#9284c8', 'rock_m': '#f0bcb6', 'rock_l': '#ffe2d8'}

LAKE_LAND_L = 640    # left shore: land ends here at the back edge
LAKE_LAND_R = 1640   # far bank starts here at the back edge
STONES = [800, 940, 1080, 1220, 1360, 1500]
STONE_Y = [602, 594, 604, 596, 606, 597]
SHORE = (360, 690)
STANDING_ROCK = (480, 548)
LANDING = (1690, 598)
FAR_MARKER = (1745, 556)       # the softly glowing flowers on the far bank
EXIT_X = 2060
EXIT_MIST = (1990, 560)
L_NPC = (280, 568)             # the older traveller, under the blossom tree before the shore (v2.2)


def lake_frame(s, sf):
    """Open the lake's frame on a layer: (lw0, ox) = its old width and the left strip's width."""
    lw0 = layer_w(LAKE_W0, sf)
    ox = layer_w(LAKE_W, sf) - lw0
    s.open('transform="translate(%d 0)"' % ox)
    return lw0, ox


def lband(s, x0, x1, y0, y1, col, a0, a1, extend=None):
    """vband() over x0..x1 (the lake's frame reaches left of 0 into the added strip)."""
    g = s.lin([(0, col, a0), (1, col, a1)], 0, y0, 0, y1, user=True)
    s.rect(x0, y0, x1 - x0, y1 - y0, g)
    if extend is not None:
        s.rect(x0, y1, x1 - x0, extend - y1, col, a1)


def with_rock(P, R):
    out = dict(P)
    out.update(R)
    return out


# --------------------------------------------------------------------------
# lake helpers
# --------------------------------------------------------------------------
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
             rng=None, gullies=True, x0=-4):
    """A soft mountain range: shade faces turn away from the sun, a lit band runs down the
    sun-facing ridge of each peak."""
    yf = lk_ridge(peaks, base, nz)
    g = s.lin([(0, fill_top), (1, fill_bot)], 0, base - max(p[1] for p in peaks), 0, base + 10, user=True)
    s.path(ridge_d(x0, W + 4, yf, base + 12, 6), g)
    for px, ph, pw in peaks:
        sd = -1 if px < sun_x else 1   # the shaded side points away from the sun
        side = [(px + sd * pw * t, yf(px + sd * pw * t) + 1) for t in (0, 0.1, 0.22, 0.36, 0.52, 0.7, 0.88)]
        inner = [(px + sd * pw * 0.55, base + 6), (px + sd * pw * 0.22, base - ph * 0.3),
                 (px + sd * pw * 0.06, base - ph * 0.72)]
        gs = s.lin([(0, shade, shade_a), (0.6, shade, shade_a * 0.7), (1, shade, shade_a * 0.15)], 0, base - ph, 0, base, user=True)
        s.path(smooth_closed(side + [(side[-1][0], base + 6)] + inner, 0.7), gs)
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


def lk_cypress(s, x, base, h, w, col, lit=None, sun=1, lit_a=0.45, rng=None):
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


def lk_cypress_full(s, x, base, h, rng, P, sun=1, rim='#ffd9a8'):
    """A near cypress: dark-green body, a mid-green lit half and a warm rim on the sun side."""
    w = h * 0.17
    lk_cypress(s, x, base, h, w, P['leaf_dd'], P['leaf_d'], sun, 0.95, rng)
    lk_cypress(s, x + sun * w * 0.12, base - h * 0.04, h * 0.9, w * 0.62, P['leaf_m'], None, sun, 1, rng)
    s.path(smooth_closed([(x + sun * w * 0.2, base - h * 0.15), (x + sun * w * 0.34, base - h * 0.45),
                          (x + sun * w * 0.2, base - h * 0.82), (x + sun * w * 0.1, base - h * 0.5)], 0.8),
           rim, 0.35)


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


def lk_lily(s, x, y, r, rng, pad='#2f7a5e', pad_l='#7cc688', bloom=None):
    """Lily pad seen at a low angle (with its notch) and an optional pink water lily."""
    a = rng.uniform(-0.6, 0.6)
    s.path('M%s %sA%s %s 0 1 1 %s %sL%s %sZ' % (f(x + math.cos(a) * r), f(y + math.sin(a) * r * 0.3), f(r),
                                                 f(r * 0.3), f(x + math.cos(a + 0.5) * r),
                                                 f(y + math.sin(a + 0.5) * r * 0.3), f(x), f(y)), pad)
    s.ellipse(x + r * 0.15, y - r * 0.06, r * 0.6, r * 0.13, pad_l, 0.55)
    if bloom:
        bx, by = x + rng.uniform(-r * 0.3, r * 0.3), y - 2
        s.circle(bx, by - 4, r * 0.9, glow_grad(s, '#ffd6e6', 0.35))
        for k, (dx, hh) in enumerate(((-6, 7), (6, 7), (-3, 10), (3, 10), (0, 12))):
            s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(bx + dx * 0.4 - 3), f(by), f(bx + dx - 2), f(by - hh * 0.6),
                                                       f(bx + dx), f(by - hh), f(bx + dx + 2), f(by - hh * 0.6),
                                                       f(bx + dx * 0.4 + 3), f(by)),
                   bloom if k < 2 else mix(bloom, '#fff4f8', 0.5))


def lk_standing_rock(s, x, base, rng, P):
    """The observation spot: a plain weathered standing rock (natural, no carving), a little
    taller than wide, leaning, with an uneven top and a fissure; a small boulder rests at its
    foot. Lit warm on the right (the low sun), cool lavender on the left; lichen and moss."""
    s.ellipse(x - 10, base + 2, 66, 9, L_SHADOW, 0.3)
    body = [(-40, 3), (-43, -22), (-37, -60), (-38, -88), (-28, -106), (-16, -114), (-6, -112), (4, -126),
            (16, -130), (26, -120), (30, -100), (36, -70), (40, -38), (48, -12), (52, 3)]
    body = [(x + dx, base + dy) for dx, dy in body]
    s.path(smooth_closed(body, 0.6), s.lin([(0, '#8a7cc2'), (1, '#6a5eaa')], x - 40, base - 130, x + 10, base, user=True))
    # the lit face (right, toward the low sun)
    face = [(-4, 2), (0, -36), (-4, -78), (2, -108), (4, -124), (16, -129), (26, -119), (30, -99), (36, -69),
            (40, -37), (48, -11), (51, 2)]
    face = [(x + dx, base + dy) for dx, dy in face]
    s.path(smooth_closed(face, 0.6), s.lin([(0, '#ffdccc'), (0.5, '#f2bcb4'), (1, '#d6a0b4')],
                                            x, base - 130, x + 20, base, user=True))
    # the uneven top catches the most light; a warm rim down the right edge
    s.path(smooth_closed([(x - 26, base - 104), (x - 14, base - 112), (x - 6, base - 108), (x - 12, base - 102)], 0.6),
           '#fff0e4', 0.6)
    s.path(smooth_closed([(x + 4, base - 122), (x + 16, base - 129), (x + 26, base - 119), (x + 14, base - 118)], 0.6),
           '#fff2e6', 0.8)
    s.path(smooth_closed([(x + 27, base - 116), (x + 31, base - 98), (x + 37, base - 68), (x + 41, base - 36),
                          (x + 50, base - 8), (x + 46, base - 8), (x + 37, base - 36), (x + 33, base - 68),
                          (x + 27, base - 98)], 0.6), '#ffe4c8', 0.6)
    # a fissure from the notch in the top, and soft runnels; all cool and faint
    s.add('<path d="M%s %sq%s %s %s %sq%s %s %s %s" stroke="#4e4490" stroke-opacity="0.55" stroke-width="2" '
          'fill="none" stroke-linecap="round"/>' % (f(x - 6), f(base - 111), f(4), f(18), f(1), f(36), f(-3), f(20), f(4), f(44)))
    d = []
    for _ in range(6):
        xx = x + rng.uniform(-30, 30)
        yy = base - rng.uniform(26, 100)
        d.append('M%s %sq%s %s %s %s' % (f(xx), f(yy), f(rng.uniform(-3, 3)), f(rng.uniform(8, 14)),
                                         f(rng.uniform(-2, 2)), f(rng.uniform(14, 30))))
    s.add('<path d="%s" stroke="#5a4e98" stroke-opacity="0.32" stroke-width="1.2" fill="none" stroke-linecap="round"/>'
          % ''.join(d))
    # lichen (pale gold) and pits
    ellipses(s, [(x + rng.uniform(-30, 34), base - rng.uniform(16, 118), rng.uniform(2, 5), rng.uniform(1.4, 3))
                 for _ in range(12)], '#f2eaa8', 0.45)
    ellipses(s, [(x + rng.uniform(-30, 30), base - rng.uniform(12, 110), rng.uniform(1, 2.2), rng.uniform(0.8, 1.5))
                 for _ in range(12)], '#5e5298', 0.32)
    # moss on the shaded shoulder, a small boulder resting at the foot, grass and flowers
    s.path(scallop(x - 22, base - 106, 14, 5, rng, 10, 0.3), P['moss'], 0.85)
    s.path(scallop(x - 36, base - 60, 6, 18, rng, 8, 0.3), P['leaf_d'], 0.7)
    boulder(s, x - 44, base + 4, 46, 26, rng, P, 1)
    s.path(scallop(x + 2, base - 3, 50, 10, rng, 14, 0.3), P['gr_d'])
    s.path(scallop(x + 16, base - 8, 26, 6, rng, 10, 0.3), P['gr_l'], 0.9)
    flower_dots(s, [(x - 50 + rng.uniform(0, 104), base - rng.uniform(0, 10), rng.uniform(1.6, 2.8)) for _ in range(12)],
                '#ff9cc8', '#fff0f4')


def lk_glow_flowers(s, x, y, rng):
    """The far-bank crossing marker: a patch of small, softly glowing ivory-gold flowers."""
    s.ellipse(x, y + 2, 64, 16, glow_grad(s, '#fff1c8', 0.45))
    stems = []
    heads = []
    for _ in range(16):
        fx = x + rng.uniform(-44, 44)
        fy = y + rng.uniform(-6, 10)
        h = rng.uniform(10, 22)
        stems.append('M%s %sq%s %s %s %s' % (f(fx), f(fy), f(rng.uniform(-3, 3)), f(-h * 0.5), f(rng.uniform(-4, 4)), f(-h)))
        heads.append((fx + rng.uniform(-3, 3), fy - h, rng.uniform(2.2, 3.4)))
    s.add('<path d="%s" stroke="#3e9473" stroke-width="1.4" fill="none" stroke-linecap="round"/>' % ''.join(stems))
    gg = glow_grad(s, '#fff2c0', 0.7)
    for hx, hy, r in heads[::2]:
        s.circle(hx, hy, r * 4, gg)
    flower_dots(s, heads, '#fffaf0', '#ffe9a8')


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def lake_sky():
    sx, sy, sr = L_SUN
    return cosmic_sky(
        accent='lake', horizon=L_WATER_TOP, band=270, sun=(sx, sy, sr),
        milky={'x0': -60, 'y0': 236, 'x1': 1340, 'y1': -24, 'width': 190, 'strength': 1.15},
        clouds={'high': [(300, 110, 340), (1060, 150, 300)],
                'low': [(170, 418, 380, 50), (600, 404, 280, 38), (1200, 424, 360, 48)]},
        seed='lake-sky')


def lake_far(W):
    s = Svg(layer_w(W, 0.12), VH)
    rng = random.Random('lake-far')
    WT = L_WATER_TOP
    sun_l = L_SUN[0] + 55   # the sun's far-layer x for the middle of the walk
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (layer_w(W, 0.12), WT + 1))
    s.open('clip-path="url(#wl)"')
    lw, ox = lake_frame(s, 0.12)
    # back range: pale, hazy; a taller peak to the right (the mountain ahead), a notch for the sun
    back = [(60, 170, 230), (300, 120, 200), (560, 96, 170), (740, 60, 150), (1235, 262, 232), (1400, 200, 200)]
    lk_range(s, lw, back, WT - 8, Noise('lake-far-a'), mix('#b4a2dc', L_HAZE_FAR, 0.35), mix('#e6c4dc', L_HAZE_FAR, 0.3),
             '#9c8ed2', '#ffdcd0', sun_l, 0.3, 0.45, rng, x0=-ox - 4)
    # snow-pale cap on the mountain, lit from the right
    s.path(smooth_closed([(1213, WT - 262), (1237, WT - 272), (1269, WT - 250), (1287, WT - 226), (1261, WT - 232),
                          (1239, WT - 244), (1221, WT - 236)], 0.7), '#fff4ee', 0.65)
    lband(s, -ox, lw, WT - 120, WT, L_HAZE_FAR, 0, 0.4)
    # hazy rock pillars rising from the far shore (the forest's karst, far away)
    PF = with_rock(toward(L_PAL, L_HAZE_FAR, 0.62), L_ROCK_FAR)
    for x, w, h in ((130, 70, 200), (215, 56, 150), (1300, 64, 170)):
        pillar(s, x, WT - 4, w, h, rng, PF, 1, lod=0.3, shoulder=False)
    # front range: lower, a little more colour
    front = [(140, 96, 200), (420, 70, 160), (660, 44, 140), (1210, 104, 180), (1370, 128, 210)]
    lk_range(s, lw, front, WT - 2, Noise('lake-far-b'), mix('#9a86c8', L_HAZE_FAR, 0.2), mix('#d6a8c8', L_HAZE_FAR, 0.2),
             '#8070be', '#ffc8b8', sun_l, 0.36, 0.42, rng, x0=-ox - 4)
    # wooded foothills along the far shore (tiny crowns), flat under the sun
    nzf = Noise('lake-far-f')
    foot = lambda x: WT - 6 - 14 * (0.5 + 0.5 * nzf.fbm(x / 70)) * (0.3 + 0.7 * smoothstep(40, 220, abs(x - sun_l)))
    fc = mix('#5f9a7e', L_HAZE_FAR, 0.45)
    s.path(ridge_d(-ox - 4, lw + 4, foot, WT + 2, 8), fc)
    crowns = [(x, foot(x) + 2, rng.uniform(3, 6)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(4, 8))
              if abs(x - sun_l) > 70]
    rw = random.Random('lake-far-west')
    crowns += [(x, foot(x) + 2, rw.uniform(3, 6)) for x in place_along(rw, -ox, 0, lambda x: rw.uniform(4, 8))]
    circles(s, crowns, fc)
    circles(s, [(x + 1, y - 1, r * 0.5) for x, y, r in crowns[::3]], mix('#bfe0a0', L_HAZE_FAR, 0.4), 0.6)
    lband(s, -ox, lw, WT - 60, WT + 1, L_HAZE, 0, 0.5)
    s.close()
    s.close()
    return s


def lake_mid(W):
    s = Svg(layer_w(W, 0.35), VH)
    rng = random.Random('lake-mid')
    nz = Noise('lake-mid-n')
    WT = L_WATER_TOP
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (layer_w(W, 0.35), WT + 1))
    s.open('clip-path="url(#wl)"')
    lw, ox = lake_frame(s, 0.35)
    sun_m = L_SUN[0] + 160
    P = toward(L_PAL, L_HAZE, 0.4)
    PR = with_rock(toward(L_PAL, L_HAZE, 0.4), L_ROCK_MID)
    # rock pillars on the far shore: a group on the left, a taller group on the right
    for x, w, h in ((120, 96, 190), (230, 70, 128), (1380, 110, 236), (1480, 84, 168), (1560, 70, 120)):
        pillar(s, x, WT - 8, w, h, rng, PR, 1, lod=0.6, shoulder=False,
               cap=(lambda px, py: pine_tree(s, px, py + 6, rng.uniform(44, 64), rng, P, 1, lod=0.4))
               if h > 150 else None)
    lband(s, -ox, lw, WT - 160, WT - 10, L_HAZE, 0, 0.2)
    # low wooded far shore, flat under the sun
    hc = mix(L_PAL['gr_d'], L_HAZE, 0.42)
    hills = lambda x: WT - 4 - (12 + 30 * (0.5 + 0.5 * nz.fbm(x / 140))) * (0.3 + 0.7 * smoothstep(80, 420, abs(x - sun_m)))
    s.path(ridge_d(-ox, lw, hills, WT + 2, 10), hc)
    d = []
    for x in place_along(rng, 0, lw, lambda x: rng.uniform(6, 14)):
        k = smoothstep(60, 380, abs(x - sun_m))
        if k < 0.2:
            continue
        r = rng.uniform(5, 11) * k
        d.append((x, hills(x) + r * 0.3, r))
    rw = random.Random('lake-mid-west')
    for x in place_along(rw, -ox, 0, lambda x: rw.uniform(6, 14)):
        r = rw.uniform(5, 11)
        d.append((x, hills(x) + r * 0.3, r))
    circles(s, d, hc)
    circles(s, [(x + r * 0.3, y - r * 0.3, r * 0.55) for x, y, r in d[::2]], mix(L_PAL['gr_l'], L_HAZE, 0.4), 0.7)
    # cypress groves and small blossom trees on the far shore
    for x0, n in ((330, 4), (720, 3), (1290, 4)):
        for i in range(n):
            x = x0 + i * rng.uniform(12, 22)
            h = rng.uniform(46, 84)
            lk_cypress(s, x, hills(x) + 6, h, h * 0.16, mix(L_PAL['leaf_d'], L_HAZE, 0.38),
                       mix(L_PAL['leaf_l'], L_HAZE, 0.3), 1, 0.5, rng)
    for x in (470, 610, 1200):
        blossom_tree(s, x, hills(x) + 6, rng.uniform(70, 96), rng, P, 1, depth=2, lod=0.45)
    # (the added strip: a small cypress grove and a blossom tree on the far shore)
    for i in range(3):
        x = -ox * 0.6 + i * rw.uniform(12, 22)
        h = rw.uniform(46, 80)
        lk_cypress(s, x, hills(x) + 6, h, h * 0.16, mix(L_PAL['leaf_d'], L_HAZE, 0.38),
                   mix(L_PAL['leaf_l'], L_HAZE, 0.3), 1, 0.5, rw)
    # haze at the foot, lit water line
    lband(s, -ox, lw, WT - 50, WT + 1, L_HAZE, 0, 0.45)
    s.rect(-ox, WT - 1, lw + ox, 2, '#fff0e6', 0.6)
    s.close()
    s.close()
    return s


def lake_near(W):
    s = Svg(layer_w(W, 0.7), VH)
    rng = random.Random('lake-near')
    WT = L_WATER_TOP
    s.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (layer_w(W, 0.7), WT + 1))
    s.open('clip-path="url(#wl)"')
    lw, ox = lake_frame(s, 0.7)
    P = toward(L_PAL, L_HAZE, 0.22)
    PR = with_rock(toward(L_PAL, L_HAZE, 0.2), L_ROCK_MID)
    # a small islet out on the lake: a rock, cypresses, a blossom tree
    ix = 690
    isl = [(ix - 120, WT + 2), (ix - 84, WT - 10), (ix - 20, WT - 20), (ix + 60, WT - 16), (ix + 130, WT + 2)]
    s.path(smooth_open(isl) + 'Z', s.lin([(0, mix(P['gr_l'], L_HAZE, 0.2)), (1, P['gr_d'])], 0, WT - 22, 0, WT, user=True))
    s.path(smooth_open([(ix - 116, WT + 2), (ix - 96, WT - 3), (ix + 40, WT - 4), (ix + 126, WT + 2)]) + 'Z', PR['rock_d'], 0.8)
    s.path(smooth_open([(ix + 30, WT - 3), (ix + 90, WT - 4), (ix + 124, WT + 1)]) + 'Z', PR['rock_m'], 0.8)
    bush(s, ix + 92, WT - 6, 46, 16, rng, P, 1, flowers=P['bl_l'])
    for x, h in ((ix - 60, 92), (ix - 40, 118), (ix - 18, 84)):
        lk_cypress(s, x, WT - 12, h, h * 0.16, P['leaf_d'], P['leaf_l'], 1, 0.5, rng)
    blossom_tree(s, ix + 40, WT - 16, 110, rng, P, 1, depth=2, lod=0.6)
    # the rise behind the far bank: low on the left (the sun sets behind it), rocky on the right
    px = 1560
    rock = [(px - 220, WT + 2), (px - 120, WT - 18), (px - 20, WT - 40), (px + 90, WT - 80), (px + 200, WT - 120),
            (px + 330, WT - 140), (px + 460, WT - 150), (px + 460, WT + 2)]
    s.path(smooth_open(rock) + 'Z', s.lin([(0, mix(P['gr_m'], L_HAZE, 0.2)), (1, P['gr_d'])], 0, WT - 150, 0, WT, user=True))
    s.path(smooth_open([(px + 60, WT - 70), (px + 200, WT - 116), (px + 330, WT - 136), (px + 300, WT - 110),
                        (px + 160, WT - 82)]) + 'Z', mix(P['gr_l'], '#fff0d8', 0.2), 0.6)
    # small tree crowns and bushes along the rise, lit on the right
    ridge = lambda x: WT + 2 - (0 if x < px - 220 else min(150, max(0, (x - (px - 220)) * 0.22)))
    crowns = [(x, ridge(x) + 4, rng.uniform(8, 15)) for x in place_along(rng, px - 150, lw, lambda x: rng.uniform(14, 26))]
    circles(s, crowns, P['leaf_d'])
    circles(s, [(x + r * 0.3, y - r * 0.35, r * 0.55) for x, y, r in crowns], P['leaf_m'])
    circles(s, [(x + r * 0.45, y - r * 0.55, r * 0.25) for x, y, r in crowns[::2]], P['leaf_l'], 0.8)
    pillar(s, px + 340, WT - 120, 120, 230, rng, PR, 1, lod=0.8, shoulder=True,
           cap=lambda cx, cy: pine_tree(s, cx, cy + 6, 70, rng, P, 1, lod=0.6))
    blossom_tree(s, px + 140, WT - 100, 170, rng, P, 1, depth=2, lod=0.7)
    for x in (px + 230, px + 250, px + 440):
        lk_cypress(s, x, WT - 132, rng.uniform(80, 120), 16, P['leaf_d'], P['leaf_l'], 1, 0.45, rng)
    lband(s, -ox, lw, WT - 40, WT + 1, L_HAZE, 0, 0.3)
    s.rect(-ox, WT - 1, lw + ox, 2, '#fff0e6', 0.5)
    s.close()
    s.close()
    return s


def lake_ground():
    W = LAKE_W0
    s = Svg(LAKE_W, VH)
    rng = random.Random('lake-ground')
    rw = random.Random('lake-ground-west')     # the added strip's own detail (x < 0 in the lake's frame)
    X0 = -L_OX
    nz = Noise('lake-ground-n')
    P = L_PAL
    top = lambda x: 520 - 6 * nz.fbm(x / 150)
    lake_frame(s, 1.0)

    def land(x0, x1, side):
        xs = list(range(int(x0), int(x1) + 1, 30))
        pts_top = [(x, top(x)) for x in xs]
        if side > 0:
            edge = [(x1 + 30, top(x1) + 18), (x1 + 66, 560), (x1 + 84, 620), (x1 + 120, 680), (x1 + 150, 740)]
            return [(x0, 740)] + pts_top + edge
        edge = [(x0 - 150, 740), (x0 - 120, 680), (x0 - 84, 620), (x0 - 66, 560), (x0 - 30, top(x0) + 18)]
        return edge + pts_top + [(x1, 740)]

    g = s.lin([(0, mix(P['gr_l'], L_HAZE, 0.4)), (0.08, mix(P['gr_l'], L_HAZE, 0.12)), (0.3, P['gr_m']),
               (0.65, P['gr_d']), (1, P['gr_dd'])], 0, 512, 0, 720, user=True)
    for x0, x1, sd in ((X0 - 30, LAKE_LAND_L, 1), (LAKE_LAND_R, W + 30, -1)):
        o = land(x0, x1, sd)
        rim = [(px + sd * 7, py + 3) for px, py in o]
        s.path(smooth_open(rim) + 'Z', '#b4a2cc', 0.9)       # wet pale-stone rim
        s.path(smooth_open(o) + 'Z', g)
        # the lit back edge (bright skylight grazing the shore)
        xs = [x for x in range(int(x0), int(x1) + 1, 30)]
        s.path(poly([(x, top(x)) for x in xs] + [(x, top(x) + 4) for x in reversed(xs)]), '#fff0dc', 0.5)
    # broad warm light and soft cool shade on the land (dappled day light)
    sunp = glow_grad(s, '#fff0c0', 0.45)
    shd = glow_grad(s, '#3d3a8a', 0.24)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        if LAKE_LAND_L + 40 < x < LAKE_LAND_R - 40:
            continue
        s.ellipse(x, rng.uniform(640, 700), rng.uniform(140, 240), rng.uniform(22, 40), shd)
    for x in place_along(rng, 60, W, lambda x: rng.uniform(180, 300)):
        if LAKE_LAND_L - 20 < x < LAKE_LAND_R + 20:
            continue
        s.ellipse(x, rng.uniform(540, 620), rng.uniform(80, 170), rng.uniform(12, 24), sunp)
    for x in place_along(rw, X0 + 60, 0, lambda x: rw.uniform(260, 420)):
        s.ellipse(x, rw.uniform(640, 700), rw.uniform(140, 240), rw.uniform(22, 40), shd)
    for x in place_along(rw, X0 + 100, 0, lambda x: rw.uniform(180, 300)):
        s.ellipse(x, rw.uniform(540, 620), rw.uniform(80, 170), rw.uniform(12, 24), sunp)
    # the path along the left shore and on the far bank
    ptop, pbot = path_edges(nz, W, 574, 616, 6)
    for x0, x1, fade_right in ((-20, LAKE_LAND_L + 60, True), (LAKE_LAND_R - 60, W + 20, False)):
        g0 = x0
        if fade_right:
            x0 = X0 - 20         # the trail runs on through the added strip (its fade is unchanged)
        xs = list(range(int(x0), int(x1) + 1, 40))
        up = [(x, ptop(x)) for x in xs]
        dn = [(x, pbot(x)) for x in reversed(xs)]
        stops = [(0, P['path_m'], 1), (0.8, P['path_m'], 1), (1, P['path_m'], 0)] if fade_right \
            else [(0, P['path_m'], 0), (0.15, P['path_m'], 1), (1, P['path_m'], 1)]
        gp = s.lin(stops, g0, 0, x1, 0, user=True)
        s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
        s.path(smooth_open(up) + 'L' + smooth_open([(x, ptop(x) + 5) for x in reversed(xs)])[1:] + 'Z', P['path_l'], 0.55)
        s.path(smooth_open([(x, pbot(x) - 4) for x in xs]) + 'L' + smooth_open(dn)[1:] + 'Z', P['path_d'], 0.4)
    # dappled light and pebbles on the path
    for x in place_along(rng, 40, W, lambda x: rng.uniform(80, 170)):
        if LAKE_LAND_L + 40 < x < LAKE_LAND_R - 40:
            continue
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-10, 10), rng.uniform(24, 60), rng.uniform(3, 6),
                  '#fff6e4', rng.uniform(0.2, 0.34))
    for x in place_along(rw, X0 + 20, 40, lambda x: rw.uniform(80, 170)):
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rw.uniform(-10, 10), rw.uniform(24, 60), rw.uniform(3, 6),
                  '#fff6e4', rw.uniform(0.2, 0.34))
    fl = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(40, 90)):
        if LAKE_LAND_L + 30 < x < LAKE_LAND_R - 30:
            continue
        y = (ptop(x) + pbot(x)) / 2 + rng.uniform(-10, 10)
        fl.append((x, y, rng.uniform(4, 9), rng.uniform(1.8, 3)))
    for x in place_along(rw, X0 + 20, 40, lambda x: rw.uniform(40, 90)):
        fl.append((x, (ptop(x) + pbot(x)) / 2 + rw.uniform(-10, 10), rw.uniform(4, 9), rw.uniform(1.8, 3)))
    ellipses(s, [(a, b + 1, c, d) for a, b, c, d in fl], P['path_d'], 0.8)
    ellipses(s, [(a - 1, b, c * 0.7, d * 0.6) for a, b, c, d in fl], P['path_l'])
    # the added strip (the trail toward the lake): a boulder, flowering bushes, a slim cypress pair and
    # a young blossom tree at the back edge, clear of the walk band
    for x, y, kind in ((X0 + 60, 534, 'b'), (X0 + 190, 531, 'r'), (X0 + 330, 535, 'b')):
        if kind == 'b':
            bush(s, x, y, rw.uniform(80, 120), rw.uniform(32, 46), rw, P, 1, flowers=P['bl_l'])
        else:
            boulder(s, x, y, rw.uniform(50, 72), rw.uniform(24, 34), rw, P, 1)
    for x, h in ((X0 + 236, 168), (X0 + 258, 206)):
        lk_cypress_full(s, x, 530, h, rw, P, 1)
    blossom_tree(s, X0 + 120, 534, 300, random.Random('lake-bt0'), P, 1, depth=3, lod=0.9, spread=1.0, lean=-0.15)
    # back edge of the left shore: bushes, boulders
    for x, y, kind in ((30, 534, 'b'), (236, 530, 'r'), (350, 536, 'b'), (586, 530, 'r')):
        if kind == 'b':
            bush(s, x, y, rng.uniform(70, 110), rng.uniform(30, 44), rng, P, 1, flowers=P['bl_l'])
        else:
            boulder(s, x, y, rng.uniform(46, 70), rng.uniform(24, 34), rng, P, 1)
    # the trail into the lake: cypresses and a big blossom tree framing the shore
    for x, h in ((100, 200), (126, 246), (152, 176)):
        lk_cypress_full(s, x, 530, h, rng, P, 1)
    blossom_tree(s, 300, 536, 470, random.Random('lake-bt1'), P, 1, depth=3, lod=1.0, spread=1.2, lean=0.3)
    # the standing rock: the observation spot
    lk_standing_rock(s, STANDING_ROCK[0], STANDING_ROCK[1], random.Random('lake-rock'), P)
    # far bank: natural rocks from the water up to the landing, the glowing flowers,
    # cypresses and a blossom tree; the path leaves into the mist
    for x, y, w, h in ((1572, 622, 92, 22), (1620, 606, 84, 24), (1662, 590, 70, 20), (1668, 550, 66, 30)):
        boulder(s, x, y, w, h, rng, P, 1)
    lk_glow_flowers(s, FAR_MARKER[0], FAR_MARKER[1], random.Random('lake-glow'))
    for x, h in ((1892, 230), (1918, 272), (1944, 196)):
        lk_cypress_full(s, x, 530, h, rng, P, 1)
    bush(s, 1830, 538, 96, 40, rng, P, 1, flowers='#fff4fb')
    blossom_tree(s, 2060, 534, 420, random.Random('lake-bt2'), P, 1, depth=3, lod=1.0, spread=1.1, lean=-0.2)
    # rocks at the water edges of the left shore
    for x, y, w, h in ((636, 552, 78, 30), (690, 610, 62, 24), (566, 534, 50, 22), (726, 650, 44, 16)):
        boulder(s, x, y, w, h, rng, P, 1)
    # reeds at both water edges
    items = []
    for x in place_along(rng, LAKE_LAND_L - 50, LAKE_LAND_L + 150, lambda x: rng.uniform(8, 18)):
        y = rng.uniform(560, 700)
        if 590 < y < 625 and x > LAKE_LAND_L + 20:
            continue   # keep the first step onto the stones clear
        items.append((x, y, rng.uniform(36, 72)))
    for x in place_along(rng, LAKE_LAND_R - 160, LAKE_LAND_R + 30, lambda x: rng.uniform(8, 18)):
        y = rng.uniform(570, 700)
        if 585 < y < 630:
            continue
        items.append((x, y, rng.uniform(36, 72)))
    lk_reeds(s, items, rng, '#3e8a62', '#9a6448')
    lk_reeds(s, [(x + 3, y, h * 0.8) for x, y, h in items[::3]], rng, '#8ecf74')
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
    for x in place_along(rw, X0, 0, lambda x: rw.uniform(14, 34)):
        bl.append((x, top(x) + rw.uniform(4, 20), rw.uniform(8, 15), 3))
        if rw.random() < 0.5:
            y = rw.choice([rw.uniform(ptop(x) - 22, ptop(x) - 3), rw.uniform(pbot(x) + 6, 660)])
            bm.append((x, y, rw.uniform(10, 18), 4))
        if rw.random() < 0.75:
            bd.append((x, rw.uniform(660, 730), rw.uniform(18, 34), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bd, rng), P['gr_d'])
    # flowers: pink, white, a few softly glowing gold ones
    pinks, whites, glows = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 50)):
        if LAKE_LAND_L < x < LAKE_LAND_R:
            continue
        y = rng.choice([rng.uniform(top(x) + 8, ptop(x) - 6), rng.uniform(pbot(x) + 8, 712)])
        (pinks if rng.random() < 0.55 else whites).append((x, y, rng.uniform(1.8, 3.4)))
    for x in place_along(rng, 100, W, lambda x: rng.uniform(300, 520)):
        if LAKE_LAND_L - 60 < x < LAKE_LAND_R + 120:
            continue
        glows.append((x, rng.choice([rng.uniform(top(x) + 14, ptop(x) - 8), rng.uniform(pbot(x) + 14, 690)])))
    for x in place_along(rw, X0, 0, lambda x: rw.uniform(18, 50)):
        y = rw.choice([rw.uniform(top(x) + 8, ptop(x) - 6), rw.uniform(pbot(x) + 8, 712)])
        (pinks if rw.random() < 0.55 else whites).append((x, y, rw.uniform(1.8, 3.4)))
    flower_dots(s, pinks, '#ff9cc8', '#ffe6f4')
    flower_dots(s, whites, '#fffaf4', '#ffe9a8')
    gg = glow_grad(s, '#ffe9a8', 0.8)
    for x, y in glows:
        s.circle(x, y, 14, gg)
        s.circle(x, y, 2.4, '#fff8d8')
    # low flowering clumps cut by the bottom edge (below the walk band), on both shores
    for x in (70, 330, 1860, 2130):
        bush(s, x + rng.uniform(-30, 30), 744, rng.uniform(140, 200), rng.uniform(44, 60), rng, P, 1,
             flowers=rng.choice([P['bl_m'], '#fff4fb', P['bl_l']]))
    for x in (X0 + 90, X0 + 300):
        bush(s, x + rw.uniform(-30, 30), 744, rw.uniform(140, 200), rw.uniform(44, 60), rw, P, 1,
             flowers=rw.choice([P['bl_m'], '#fff4fb', P['bl_l']]))
    # lily pads with pink water lilies on the near water (clear of the stone line)
    lr = random.Random('lake-lily')
    for x in place_along(lr, LAKE_LAND_L + 110, LAKE_LAND_R - 90, lambda x: lr.uniform(40, 110)):
        y = lr.uniform(648, 712)
        lk_lily(s, x, y, lr.uniform(10, 20), lr, bloom='#f6a6c8' if lr.random() < 0.32 else None)
    # exit: the path dissolves into luminous mist (a hint of the mountain's peach-gold beyond)
    ex, ey = EXIT_MIST
    s.circle(ex + 220, 540, 240, glow_grad(s, '#fff2e4', 0.7))
    s.circle(ex + 230, 470, 170, glow_grad(s, '#ffd9a2', 0.3))
    s.rect(ex - 60, 440, W - ex + 60, 280, s.lin([(0, L_HAZE, 0), (1, L_HAZE, 0.5)], ex - 60, 0, W, 0, user=True))
    s.close()
    return s


def lake_water():
    W = LAKE_W0
    WT = L_WATER_TOP
    s = Svg(LAKE_W, VH)
    rng = random.Random('lake-water')
    lake_frame(s, 1.0)
    g = s.lin([(0, '#ffe6ec'), (0.08, '#dcaed2'), (0.28, '#6e5eb4'), (0.6, '#28307e'), (1, '#161e62')],
              0, WT, 0, VH, user=True)
    s.rect(-L_OX, WT, W + L_OX, VH - WT, g)
    s.rect(-L_OX, WT, W + L_OX, 2, '#fff2e8', 0.7)
    d_l = []
    for _ in range(200):
        t = rng.random() ** 1.6
        y = WT + 6 + t * (VH - WT - 6)
        x = rng.uniform(0, W)
        ln = 10 + t * rng.uniform(30, 120)
        th = 0.5 + t * 1.6
        d_l.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - ln / 2), f(y), f(x), f(y - th), f(x + ln / 2), f(y),
                                                       f(x), f(y + th * 0.6), f(x - ln / 2), f(y)))
    s.path(''.join(d_l), '#f6dcea', 0.14)
    s.close()
    return s


def lake_fore():
    s = Svg(layer_w(LAKE_W, 1.25), VH)
    rng = random.Random('lake-fore')
    W, ox = lake_frame(s, 1.25)
    P = toward(toward(L_PAL, L_SHADOW, 0.14), '#d49ad6', 0.08)
    bl = s.blur(2.4)
    # one blossom branch dipping in from the top over the far bank (none over the title)
    fore_branch(s, to_layer(2000, 1.25), -1, rng, P, 400, bl)
    # reeds, leaves and pink flowers along the bottom edge (short: never over the stone line)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    for x in place_along(rng, -40, W, lambda x: rng.uniform(380, 620)):
        n = rng.randint(8, 14)
        items = [(x + rng.uniform(-70, 70), rng.uniform(728, 750), rng.uniform(50, 104)) for _ in range(n)]
        lk_reeds(s, items, rng, P['gr_dd'], '#7a4a40')
        leaves = [(x + rng.uniform(-60, 60), rng.uniform(720, 742), rng.uniform(36, 64), 4) for _ in range(4)]
        s.path(tufts_d(leaves, rng), P['gr_d'])
        for _ in range(rng.randint(2, 5)):
            fx = x + rng.uniform(-80, 80)
            fy = rng.uniform(670, 712)
            s.add('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="2" fill="none"/>' % (
                f(fx), f(fy), f(fx + rng.uniform(-8, 8)), f((fy + 740) / 2), f(fx + rng.uniform(-10, 10)), f(745),
                P['gr_dd']))
            lk_flower(s, fx, fy, rng.uniform(7, 11), rng.choice(['#f29cc2', '#ffc2d8', '#e684b4']), '#ffe6a8', rng)
    # the added strip
    rw = random.Random('lake-fore-west')
    for x in place_along(rw, -ox - 40, -40, lambda x: rw.uniform(380, 620)):
        items = [(x + rw.uniform(-70, 70), rw.uniform(728, 750), rw.uniform(50, 104)) for _ in range(rw.randint(8, 14))]
        lk_reeds(s, items, rw, P['gr_dd'], '#7a4a40')
        leaves = [(x + rw.uniform(-60, 60), rw.uniform(720, 742), rw.uniform(36, 64), 4) for _ in range(4)]
        s.path(tufts_d(leaves, rw), P['gr_d'])
    s.close()
    s.close()
    return s


def build_lake():
    W = LAKE_W
    sky, cosmic = lake_sky()
    out = {
        'sky': sky,
        'far': lake_far(W),
        'mid': lake_mid(W),
        'near': lake_near(W),
        'ground': lake_ground(),
        'water': lake_water(),
        'fore': lake_fore(),
    }
    o = L_OX   # the lake's frame → world x
    layout = {
        'world': 'lake', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 140, 'y': 596}, 'exit': {'x': EXIT_X + o},
        'tint': {'ambient': '#ffe8ee', 'shadow': L_SHADOW},
        'points': {
            'shore': {'x0': SHORE[0] + o, 'x1': SHORE[1] + o},
            'waterTop': L_WATER_TOP,
            'reflectionAxisY': L_WATER_TOP,
            'stones': [{'x': x + o, 'y': y} for x, y in zip(STONES, STONE_Y)],
            'standingStone': {'x': STANDING_ROCK[0] + o, 'y': STANDING_ROCK[1]},
            'farMarker': {'x': FAR_MARKER[0] + o, 'y': FAR_MARKER[1]},
            'landing': {'x': LANDING[0] + o, 'y': LANDING[1]},
            'npc': {'x': L_NPC[0] + o, 'y': L_NPC[1]},
            'sunX': L_SUN[0],
        },
        'cosmic': cosmic,
    }
    return out, layout
