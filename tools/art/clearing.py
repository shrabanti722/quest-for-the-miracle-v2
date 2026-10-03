# World 6 - The Clearing (v2.1: cosmic-day sky, nothing built, 1800 px).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_clearing() -> (layers, layout).
#
# A great old tree in a flower meadow (daisies, lavender, small orange flowers), a flat
# sitting stone at its roots, a small pool in front that mirrors the sky, and far away a
# lake among soft hills, hazy rock pillars (the forest's, seen once more) and groves.
# Above: cosmic_sky(accent='clearing') - the deep blue with the Milky Way and a violet-peach
# horizon band with a low sun half hidden by the far hills on the right. Cosmic day, not
# night: the meadow and the tree are lit by the warm horizon (sun = 1, from the right) and
# the deep-blue sky above. Nothing built anywhere (rule 4).
#
# The trunk carries fine veins (like the app's cosmic tree); their cyan glow is a separate
# sprite (clearing/veins.svg) that the scene lights during the ending. Nothing here
# suggests a chest, a prize or a missing objective.
#
# v2.2: the traveller arrives directly under the tree (spawn 768), beside the sitting stone (822).
# The crown sweeps east over the meadow but ends before the right of the ending's frame,
# so the Milky Way and the stars that share the light stay in open sky there.

exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())

CLEAR_W = 1800
C_H = 452                          # horizon (the far hills meet the sky)
C_SUN = (1010, 438, 22)            # the low sun, half hidden by the far hills
C_HAZE = '#fde2d2'                 # luminous peach-ivory air near the horizon
C_HAZE_FAR = '#f2d2dc'             # the far land sinks into a rosier glow
C_SHADOW = '#2e2a62'               # cool violet shade (vignette tint, shadows)
C_RIM = '#ffd9a8'                  # warm rim light from the horizon on the right
C_PAL = {
    # cosmic day: fresh greens, warm earth, pale stone (docs/CHANGES-v2.1.md §C.2)
    'trunk': '#4e3540', 'trunk_d': '#36242e', 'trunk_l': '#b07662', 'trunk_rim': C_RIM,
    'leaf_dd': '#1d4c4c', 'leaf_d': '#2a6b5e', 'leaf_m': '#3e9473', 'leaf_l': '#7cc688', 'leaf_h': '#ecf3a6',
    'rock_dd': '#57508e', 'rock_d': '#7c74b2', 'rock_m': '#d7b4c4', 'rock_l': '#ffe2cc', 'moss': '#82c27a',
    'gr_dd': '#2a6658', 'gr_d': '#357c5e', 'gr_m': '#4ea866', 'gr_l': '#8ecf74', 'gr_h': '#e6f29e',
    'path_d': '#c29a7a', 'path_m': '#e6c6a0', 'path_l': '#f8e6c4',
    'shadow': C_SHADOW,
}
C_ROCK_FAR = {'rock_dd': '#8c80c2', 'rock_d': '#a596d0', 'rock_m': '#f6c8b6', 'rock_l': '#ffe8d4'}
C_ROCK_MID = {'rock_dd': '#6a5fa8', 'rock_d': '#8476bc', 'rock_m': '#ebb3a6', 'rock_l': '#ffdcc6'}
TX, TY = 700, 566                  # the tree's foot
SEAT = (822, 568)                  # where the traveller sits (top of the flat stone)
POOL = (1210, 664, 236, 36)        # the pool (cx, cy, rx, ry), in front of the walking band
VEINS = (TX - 150, 280, 300, 320)  # veins sprite box (x, y, w, h) in world coords


def leaf_pal(P):
    """canopy() reads bl_* keys: map them onto the leaf greens."""
    Q = dict(P)
    Q.update({'bl_dd': P['leaf_dd'], 'bl_d': P['leaf_d'], 'bl_m': P['leaf_m'], 'bl_l': P['leaf_l'], 'bl_h': P['leaf_h']})
    return Q


def with_rock(P, R):
    out = dict(P)
    out.update(R)
    return out


def grove(s, x, base, rng, P, n=3, h=(40, 70), sun=1):
    """A small grove of round trees: overlapping crowns on short trunks (only the outer
    trunks show under the merged canopy)."""
    LP = leaf_pal(P)
    cl = []
    trunks = []
    for k in range(n):
        tx = x + (k - (n - 1) / 2) * rng.uniform(16, 24) * (sum(h) / 2) / 50
        th = rng.uniform(*h)
        trunks.append((tx, th))
        cl.append((tx + rng.uniform(-5, 5), base - th * 0.6, th * rng.uniform(0.4, 0.48)))
    for i, (tx, th) in enumerate(trunks):
        if i in (0, n - 1) or rng.random() < 0.3:
            limb(s, [(tx, base + 2), (tx + rng.uniform(-3, 3), base - th * 0.42)], max(2.5, th * 0.08), max(1.4, th * 0.04),
                 P['trunk'], P.get('trunk_l'), sun, 0.35)
    canopy(s, cl, rng, LP, sun, 0.55)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def clear_sky():
    return cosmic_sky(
        accent='clearing', horizon=C_H, band=230, sun=C_SUN,
        milky={'x0': -60, 'y0': 236, 'x1': 1340, 'y1': 30, 'width': 210, 'strength': 1.3},
        clouds={'high': [(300, 150, 300), (1130, 120, 260)],
                'low': [(220, 412, 380, 50), (660, 392, 300, 38), (1250, 404, 260, 44)]},
        stars=1.2, seed='clearing-sky', twinklers=40)


def clear_far():
    lw = layer_w(CLEAR_W, 0.12)
    s = Svg(lw, VH)
    rng = random.Random('clear-far')
    nz = Noise('clear-far-n')
    H = C_H
    P = with_rock(toward(C_PAL, C_HAZE_FAR, 0.66), C_ROCK_FAR)
    # hazy rock pillars rising behind the far hills (the forest's, seen from far away)
    for x, w, h in ((150, 70, 170), (214, 50, 120), (420, 44, 96), (1196, 60, 150), (1262, 84, 210), (1330, 50, 120)):
        pillar(s, x, H + 10, w, h, rng, P, 1, lod=0.3, shoulder=False)
    vband(s, lw, 300, H + 6, C_HAZE_FAR, 0, 0.45)
    # soft rounded hills along the horizon, peach-lit toward the low sun
    peaks = [(80, 54, 240), (340, 36, 200), (620, 66, 250), (840, 34, 150), (1250, 42, 200), (1340, 50, 150)]

    def hill(x):
        y = H + 2 - 8 * (0.5 + 0.5 * nz.fbm(x / 80))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, H + 2 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.25 * (0.94 + 0.06 * nz(x / 22)))
        return y
    s.path(ridge_d(0, lw, hill, VH, 10), s.lin([(0, '#b49ad0'), (1, '#a890c8')], 0, H - 80, 0, H + 20, user=True))
    for px, ph, pw in peaks:
        pts = [(px, hill(px))]
        for i in range(1, 9):
            xx = px + i * pw / 8
            pts.append((xx, hill(xx) + 1))
        pts += [(px + pw * 0.9, H + 6), (px + pw * 0.1, H + 6)]
        s.path(smooth_open(pts) + 'Z', '#ffc8b4', 0.38)
        sp_stroke(s, smooth_open(pts[:5]), '#ffe6d0', 1.1, 0.4)
    vband(s, lw, H - 50, H + 8, C_HAZE_FAR, 0, 0.5)
    # the distant lake, holding the sky: a luminous far edge, then lilac and deep blue
    s.rect(0, H + 4, lw, 64, s.lin([(0, '#fff0dc'), (0.12, '#f6c8c4'), (0.45, '#b49ad6'), (1, '#6c6ab8')], 0, H + 4, 0, H + 68, user=True))
    d = []
    for _ in range(40):
        x = rng.uniform(0, lw)
        y = rng.uniform(H + 8, H + 60)
        d.append('M%s %sL%s %s' % (f(x), f(y), f(x + rng.uniform(16, 60)), f(y)))
    sp_stroke(s, ''.join(d), '#fff2e2', 1.0, 0.4, 'butt')
    s.ellipse(C_SUN[0] + 4, H + 12, 140, 7, glow_grad(s, '#fff4dc', 0.7))
    stars = [(rng.uniform(0, lw), rng.uniform(H + 30, H + 64), rng.uniform(0.5, 1.0)) for _ in range(26)]
    circles(s, stars, '#eef0ff', 0.6)
    # the far shore with small groves and a few cypresses
    shore = lambda x: H + 68 - 6 * nz.fbm(x / 60 + 30)
    PS = toward(C_PAL, C_HAZE_FAR, 0.55)
    s.path(ridge_d(0, lw, shore, VH, 12), s.lin([(0, mix(PS['gr_l'], C_HAZE_FAR, 0.3)), (1, PS['gr_m'])], 0, H + 60, 0, H + 110, user=True))
    for x in place_along(rng, 30, lw, lambda x: rng.uniform(70, 180)):
        if rng.random() < 0.65:
            grove(s, x, shore(x) + 2, rng, PS, rng.randint(2, 4), (14, 24))
        else:
            for k in range(rng.randint(1, 3)):
                cypress(s, x + k * 8, shore(x) + 2, rng.uniform(14, 24), PS['leaf_d'], mix(PS['leaf_l'], C_RIM, 0.4), 1, rng)
    # (ramped in: a band starting at full strength drew a hard straight line across the shore)
    vband(s, lw, H + 16, H + 40, C_HAZE, 0, 0.35)
    vband(s, lw, H + 40, H + 100, C_HAZE, 0.35, 0.0)
    return s


def clear_mid():
    lw = layer_w(CLEAR_W, 0.35)
    s = Svg(lw, VH)
    rng = random.Random('clear-mid')
    nz = Noise('clear-mid-n')
    P = with_rock(toward(C_PAL, C_HAZE, 0.42), C_ROCK_MID)
    PT = toward(C_PAL, C_HAZE, 0.34)
    # a few rounded pillars at the edges of the meadow's view (low enough to keep the sky open)
    for x, w, h in ((40, 110, 230), (130, 70, 140), (1390, 90, 170), (1450, 60, 110)):
        pillar(s, x, 506, w, h, rng, P, 1, lod=0.6, shoulder=False,
               cap=(lambda px, py: pine_tree(s, px, py + 6, rng.uniform(40, 56), rng, PT, 1, lod=0.4)) if h > 200 else None)
    h1 = lambda x: 512 - 24 * (0.5 + 0.5 * nz.fbm(x / 300)) - 22 * math.exp(-((x - 260) / 260) ** 2)
    s.path(ridge_d(0, lw, h1, VH, 24), s.lin([(0, mix(PT['gr_l'], C_HAZE, 0.35)), (0.3, mix(PT['gr_m'], C_HAZE, 0.15)), (1, PT['gr_d'])],
                                              0, 470, 0, 600, user=True))
    sp_stroke(s, smooth_open([(x, h1(x) + 1) for x in range(0, lw, 16)]), '#fff2e0', 1.2, 0.3)
    for x in place_along(rng, 40, lw, lambda x: rng.uniform(110, 240)):
        if rng.random() < 0.6:
            grove(s, x, h1(x) + 4, rng, PT, rng.randint(2, 4), (34, 60))
        else:
            for k in range(rng.randint(1, 3)):
                cypress(s, x + k * rng.uniform(9, 14), h1(x) + 4, rng.uniform(40, 70), PT['leaf_d'], mix(PT['leaf_l'], C_RIM, 0.45), 1, rng)
    # a glimpse of the lake's near water between the hills (right)
    s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(980), f(h1(980) + 2), f(1150), f(h1(1150) - 6), f(1360), f(h1(1360) + 4),
                                                 f(1170), f(h1(1170) + 14), f(980), f(h1(980) + 2)), '#f0cad4', 0.75)
    vband(s, lw, 440, 540, C_HAZE, 0, 0.32, extend=VH)
    return s


def clear_near():
    lw = layer_w(CLEAR_W, 0.7)
    s = Svg(lw, VH)
    rng = random.Random('clear-near')
    nz = Noise('clear-near-n')
    P = toward(C_PAL, C_HAZE, 0.14)
    hill = lambda x: 530 - 22 * (0.5 + 0.5 * nz.fbm(x / 360)) - 16 * math.exp(-((x - 1300) / 300) ** 2)
    s.path(ridge_d(0, lw, hill, VH, 24), s.lin([(0, mix(P['gr_l'], C_HAZE, 0.3)), (0.25, P['gr_m']), (1, P['gr_d'])],
                                              0, 490, 0, 640, user=True))
    sp_stroke(s, smooth_open([(x, hill(x) + 1) for x in range(0, lw, 20)]), '#fff2dc', 1.3, 0.35)
    for x in (180, 206, 1380, 1408, 1430):
        cypress(s, x, hill(x) + 6, rng.uniform(80, 116), P['leaf_d'], mix(P['leaf_l'], C_RIM, 0.45), 1, rng)
    for x in (480, 1000, 1560):
        grove(s, x, hill(x) + 6, rng, P, rng.randint(3, 4), (70, 100))
    for x in (620, 1180):
        bush(s, x, hill(x) + 10, rng.uniform(80, 120), rng.uniform(34, 46), rng, leaf_pal(P), 1,
             flowers=rng.choice(['#fff4fb', '#d8c4f4']))
    lv = [(x, hill(x) + rng.uniform(8, 20), rng.uniform(8, 14)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(10, 30))
          if (x // 300) % 2 == 0]
    lavender(s, lv, '#a68ad8', '#dccaf6', P['gr_d'])
    fl = [(x, hill(x) + rng.uniform(6, 24), rng.uniform(1.1, 1.9)) for x in place_along(rng, 0, lw, lambda x: rng.uniform(6, 18))]
    daisies(s, fl, '#fbf6ee', '#efc050', 0.9)
    # (ramped in: a band starting at 0.2 cut a hard line through the cypresses and groves)
    vband(s, lw, 440, 480, C_HAZE, 0, 0.2)
    vband(s, lw, 480, 560, C_HAZE, 0.2, 0)
    return s


# --------------------------------------------------------------------------
def vein_paths(ox=0.0, oy=0.0):
    """The tree's veins (world coords minus (ox, oy)): three rising from the roots,
    branching up the trunk into the two great limbs."""
    base = [
        [(TX - 52, 572), (TX - 46, 540), (TX - 52, 500), (TX - 40, 460), (TX - 46, 420), (TX - 34, 380), (TX - 40, 336), (TX - 70, 300)],
        [(TX + 6, 576), (TX + 2, 536), (TX + 12, 496), (TX + 4, 452), (TX + 14, 410), (TX + 6, 366), (TX + 30, 324), (TX + 62, 296)],
        [(TX + 58, 572), (TX + 50, 534), (TX + 56, 500), (TX + 44, 468)],
        [(TX - 46, 420), (TX - 66, 404), (TX - 76, 380)],
        [(TX + 14, 410), (TX + 34, 392), (TX + 40, 366)],
        [(TX + 4, 452), (TX - 14, 430), (TX - 20, 404)],
        [(TX - 52, 500), (TX - 70, 486)],
    ]
    return [[(x - ox, y - oy) for x, y in v] for v in base]


def veins_svg():
    """clearing/veins.svg: the glowing veins alone (the scene tints and fades them)."""
    x0, y0, w, h = VEINS
    s = Svg(w, h)
    paths = [smooth_open(v, 0.9) for v in vein_paths(x0, y0)]
    s.open('filter="%s"' % s.blur(2.6))
    for i, d in enumerate(paths):
        sp_stroke(s, d, '#7fe6ff', 4.2 if i < 3 else 3.0, 0.5)
    s.close()
    for i, d in enumerate(paths):
        sp_stroke(s, d, '#aef0ff', 1.3 if i < 3 else 0.9, 0.95)
    for i, d in enumerate(paths[:3]):
        sp_stroke(s, d, '#ffffff', 0.5, 0.7)
    # a few nodes where veins branch
    for v in vein_paths(x0, y0)[3:]:
        x, y = v[0]
        s.circle(x, y, 6, glow_grad(s, '#bff4ff', 0.9))
    return s


def great_tree(s, rng, P):
    """The great old tree: a massive gnarled trunk with flared roots, two huge limbs (the
    east one sweeping out over the meadow), a broad fresh-green crown lit from the east."""
    LP = leaf_pal(P)
    # soft cool shadow at the roots
    s.ellipse(TX - 30, TY + 10, 300, 30, glow_grad(s, '#2e2a62', 0.35))
    # roots
    for side, ln, ang in ((-1, 150, 0.3), (-1, 90, 0.7), (1, 130, 0.25), (1, 70, 0.8), (1, 190, 0.12)):
        pts = [(TX + side * 30, TY - 30), (TX + side * (ln * 0.4), TY - 8 * ang), (TX + side * ln, TY + 4 + 6 * ang)]
        limb(s, pts, 40, 5, P['trunk'], P['trunk_l'] if side > 0 else None, 1, 0.35)
    # trunk: broad, leaning a little west, splitting at ~y 300
    L = [(TX - 92, TY + 4), (TX - 74, TY - 40), (TX - 66, TY - 110), (TX - 72, TY - 170), (TX - 64, TY - 230),
         (TX - 82, TY - 280), (TX - 120, TY - 320)]
    R = [(TX + 96, TY + 4), (TX + 70, TY - 44), (TX + 60, TY - 120), (TX + 66, TY - 180), (TX + 56, TY - 236),
         (TX + 70, TY - 280), (TX + 104, TY - 314)]
    body = L + [(TX - 70, TY - 330), (TX - 10, TY - 300), (TX + 40, TY - 322), (TX + 80, TY - 330)] + R[::-1]
    bark = s.lin([(0, P['trunk_d']), (0.45, P['trunk']), (0.8, mix(P['trunk'], P['trunk_l'], 0.45)), (1, P['trunk_l'])],
                 TX - 100, 0, TX + 100, 0, user=True)
    s.path(smooth_closed(body, 0.7), bark)
    # the two great limbs (the east one ends before the right of the ending's frame)
    west, _ = bend_line(TX - 60, TY - 300, -1.0, 340, rng, bend=0.25, n=8, wob=0.04)
    east = [(TX + 40, TY - 310), (TX + 130, TY - 372), (TX + 240, TY - 418), (TX + 360, TY - 436), (TX + 470, TY - 430),
            (TX + 560, TY - 410), (TX + 630, TY - 388)]
    up, _ = bend_line(TX + 10, TY - 320, 0.15, 380, rng, bend=0.3, n=8, wob=0.05)
    for pts, w0, w1 in ((west, 92, 20), (east, 84, 18), (up, 70, 16)):
        limb(s, [(x, y + 5) for x, y in pts], w0, w1, P['trunk_d'], None, 1)
        limb(s, pts, w0 * 0.92, w1 * 0.9, P['trunk'], mix(P['trunk_l'], P['trunk_rim'], 0.25), 1, 0.4)
    twigs = []
    for src, picks in ((east, (2, 3, 4, 5, 6)), (west, (3, 4, 5, 6, 7)), (up, (3, 4, 5, 6))):
        for i in picks:
            bx, by = src[i]
            for da in (-0.7, 0.6):
                pts, _ = bend_line(bx, by, rng.uniform(-0.9, 0.9) + da * 0.5, rng.uniform(70, 130), rng, bend=0.5, n=5, wob=0.08)
                limb(s, pts, 16, 4, P['trunk'], P['trunk_l'], 1, 0.45)
                twigs.append(pts[-1])
    # bark: long furrows following the trunk, lit ridges on the east side, a warm rim
    d_dark, d_lit = [], []
    for k in range(9):
        u = -0.8 + k * 0.2
        pts = []
        for j in range(8):
            t = j / 7
            y = TY - 6 - t * 300
            half = 80 - 18 * math.sin(t * 2.4) + 10 * t
            pts.append((TX + u * half + 6 * math.sin(t * 7 + k), y))
        if u < 0.7:
            (d_lit if u > 0.25 else d_dark).append(smooth_open(pts))
    sp_stroke(s, ''.join(d_dark), P['trunk_d'], 4.5, 0.55)
    sp_stroke(s, ''.join(d_lit), mix(P['trunk_l'], P['trunk'], 0.2), 2.6, 0.5)
    rim = [(x - 3, y) for x, y in R[::-1]]
    sp_stroke(s, smooth_open(rim[:-1], 0.7), P['trunk_rim'], 3.4, 0.75)
    sp_stroke(s, smooth_open([(x, y - 4) for x, y in east[:6]], 0.8), P['trunk_rim'], 2.6, 0.6)
    # knots and moss
    for x, y, r in ((TX - 30, TY - 150, 14), (TX + 24, TY - 230, 10), (TX - 50, TY - 60, 9)):
        s.ellipse(x, y, r, r * 1.4, P['trunk_d'])
        sp_stroke(s, 'M%s %sQ%s %s %s %s' % (f(x + r * 0.4), f(y - r), f(x + r * 1.1), f(y), f(x + r * 0.4), f(y + r)), P['trunk_l'], 2, 0.6)
    for x, y, rx, ry in ((TX - 50, TY - 30, 46, 40), (TX - 60, TY - 210, 30, 60), (TX - 30, TY - 300, 40, 24)):
        s.ellipse(x, y, rx, ry, glow_grad(s, P['moss'], 0.28))
    # the veins, faint in the bark (their glow is the separate sprite)
    for i, v in enumerate(vein_paths()):
        sp_stroke(s, smooth_open(v, 0.9), '#5e9aa6', 1.6 if i < 3 else 1.1, 0.3)
    # crown: broad masses over the limbs, lit from the east and from above
    cl = []
    for (x, y) in twigs:
        cl.append((x, y - 10, rng.uniform(48, 72)))
    for pts in (west, east, up):
        for (x, y) in pts[-3:]:
            cl.append((x, y - 16, rng.uniform(56, 76)))
    for i in range(22):
        t = i / 21
        x = TX - 380 + t * 1060
        y = TY - 470 + 60 * math.sin(t * 3.1) - 50 * (1 - abs(2 * t - 0.6)) + rng.uniform(-30, 30)
        cl.append((x, y, rng.uniform(58, 88) * (1 - 0.25 * t)))
    for i in range(3):
        cl.append((TX + 600 + i * 34, TY - 410 + i * 18 + rng.uniform(-10, 10), rng.uniform(40, 52)))
    cl.sort(key=lambda c: c[1])
    canopy(s, cl, rng, LP, 1, 0.75)
    # warm light filtering through the lower crown (the low sun on the right)
    s.ellipse(TX + 360, TY - 400, 320, 70, glow_grad(s, '#ffe2b0', 0.28))
    return cl


def clearing_ground():
    W = CLEAR_W
    s = Svg(W, VH)
    rng = random.Random('clear-ground')
    nz = Noise('clear-ground-n')
    P = C_PAL
    top = lambda x: 536 - 8 * nz.fbm(x / 220)
    ground_base(s, W, top, P, C_HAZE)
    # broad light: a warm glow over the meadow around the tree and toward the sun, cool hollows in front
    s.ellipse(TX + 420, 566, 760, 60, glow_grad(s, '#fff0c4', 0.4))
    shd = glow_grad(s, '#3d3a8a', 0.24)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(320, 480)):
        s.ellipse(x, rng.uniform(650, 710), rng.uniform(220, 340), rng.uniform(24, 40), shd)
    # the path from the west, fading before the tree
    ptop, pbot = path_edges(nz, W, 586, 612, 5)
    xs = list(range(-20, TX - 100, 40)) + [TX - 100]   # ends where the fade reaches 0 (no visible end edge)
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.9), (0.6, P['path_m'], 0.7), (1, P['path_m'], 0)], -20, 0, TX - 100, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    gl = s.lin([(0, P['path_l'], 0.6), (0.6, P['path_l'], 0.4), (1, P['path_l'], 0)], -20, 0, TX - 100, 0, user=True)
    s.path(smooth_open([(x, ptop(x) + 2) for x in xs]) + 'L' + smooth_open([(x, ptop(x) + 8) for x in reversed(xs)])[1:] + 'Z', gl)
    # back-edge shrubs (flowering) and stones
    for x, w, h, fl in ((220, 120, 50, '#fff4fb'), (420, 80, 36, None), (1080, 100, 40, '#ffd0e4'), (1500, 140, 56, '#fff4fb'),
                        (1700, 90, 40, None)):
        bush(s, x, top(x) + 16, w, h, rng, leaf_pal(toward(P, C_HAZE, 0.08)), 1, flowers=fl)
    great_tree(s, rng, P)
    # the sitting stone at the roots (flat top at SEAT y)
    sx, sy = SEAT
    s.ellipse(sx, sy + 16, 70, 9, P['shadow'], 0.3)
    stone = [(sx - 58, sy + 14), (sx - 60, sy + 4), (sx - 44, sy - 2), (sx + 10, sy - 4), (sx + 52, sy - 1), (sx + 62, sy + 8), (sx + 56, sy + 16)]
    s.path(smooth_closed(stone, 0.6), P['rock_d'])
    s.path(smooth_closed([(sx - 50, sy + 2), (sx - 40, sy - 2), (sx + 10, sy - 3), (sx + 50, sy), (sx + 30, sy + 4), (sx - 30, sy + 5)], 0.7),
           P['rock_m'], 0.95)
    s.path(blob(sx + 18, sy - 1, 18, 2.4, rng, 7, 0.1), P['rock_l'], 0.6)
    sp_stroke(s, smooth_open([(sx - 10, sy - 3), (sx + 30, sy - 2), (sx + 56, sy + 4)]), C_RIM, 1.4, 0.7)
    s.path(scallop(sx - 46, sy + 10, 12, 5, rng, 9, 0.25), P['moss'], 0.8)
    # stones around the roots and the pool
    px, py, rx, ry = POOL
    for x, y, w, h in ((TX - 170, 560, 60, 26), (TX + 150, 556, 40, 18), (px - 250, 640, 60, 22), (px + 240, 650, 80, 30),
                       (px - 90, 624, 46, 12), (px + 120, 626, 56, 14)):
        boulder(s, x, y, w, h, rng, P, 1)
    # the pool: it mirrors the sky (a luminous far edge, then lilac to deep blue)
    s.ellipse(px, py + 2, rx + 14, ry + 8, '#3d5e4e')
    s.ellipse(px, py + 1, rx + 6, ry + 3, '#5e7a52', 0.6)
    s.ellipse(px, py, rx, ry, s.lin([(0, '#ffe8d0'), (0.08, '#f4c4c4'), (0.3, '#a48ad0'), (0.62, '#4a50a8'), (1, '#262c78')],
                                    0, py - ry, 0, py + ry, user=True))
    s.ellipse(px + 60, py - ry * 0.55, rx * 0.5, 4, glow_grad(s, '#fff2dc', 0.6))
    d = []
    for _ in range(14):
        x = px + rng.uniform(-rx * 0.7, rx * 0.7)
        y = py + rng.uniform(-ry * 0.3, ry * 0.6)
        d.append('M%s %sL%s %s' % (f(x), f(y), f(x + rng.uniform(14, 40)), f(y)))
    sp_stroke(s, ''.join(d), '#f2eaff', 1.0, 0.3, 'butt')
    # the crown's reflection at the far rim, and a few faint star glints in the deep water
    s.path(scallop(px - 150, py - ry * 0.45, 70, 8, rng, 12, 0.3), '#3a6a5e', 0.45)
    circles(s, [(px + 30, py + 16, 0.8), (px - 110, py + 20, 0.7), (px + 150, py + 8, 0.7)], '#eef0ff', 0.5)
    rimp = [(px - rx - 8, py)] + [(px + math.cos(a) * (rx + 4), py + math.sin(a) * (ry + 3)) for a in [math.pi * (1 + i / 12) for i in range(13)]]
    sp_stroke(s, smooth_open(rimp), '#fff0c8', 1.4, 0.45)
    # meadow grass
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(12, 30)):
        bl.append((x, top(x) + rng.uniform(4, 18), rng.uniform(7, 13), 3))
        y = rng.uniform(560, 660)
        if not (abs(x - px) < rx + 20 and abs(y - py) < ry + 14):
            bm.append((x, y, rng.uniform(9, 16), 4))
        y2 = rng.uniform(675, 730)
        if not (abs(x - px) < rx + 30 and abs(y2 - py) < ry + 30):
            bd.append((x, y2, rng.uniform(16, 28), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.6)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bd, rng), P['gr_d'], 0.9)
    # flowers: daisies everywhere, clumps of lavender and small orange flowers
    in_pool = lambda x, y: ((x - px) / (rx + 16)) ** 2 + ((y - py) / (ry + 12)) ** 2 < 1
    on_seat = lambda x, y: abs(x - sx) < 70 and abs(y - sy - 6) < 18
    fl, lv, orx = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(5, 16)):
        y = rng.uniform(top(x) + 6, 714)
        if in_pool(x, y) or on_seat(x, y) or abs(x - TX) < 90 and y < TY + 6:
            continue
        k = (y - 536) / 180
        r = (1.3 + 2.8 * k) * rng.uniform(0.8, 1.2)
        c = rng.random()
        if c < 0.6:
            fl.append((x, y, r))
        elif c < 0.8:
            orx.append((x, y, r * 0.8))
        else:
            lv.append((x, y, r * 7))
    stems(s, [(x, y, r * 3) for x, y, r in fl + orx if r > 2.3], P['gr_m'], 0.8)
    lavender(s, sorted(lv, key=lambda t: t[1]), '#9a78d6', '#d8c4f4', P['gr_d'])
    small_flowers(s, orx, '#ffa452', '#ffe08a')
    daisies(s, fl, '#fffaf2', '#f2c44e')
    # motes of warm dust hanging low near the tree
    gg = glow_grad(s, '#ffe8a8', 0.8)
    for _ in range(10):
        x = TX + rng.uniform(-260, 520)
        y = rng.uniform(470, 560)
        s.circle(x, y, 7, gg)
        s.circle(x, y, 1.2, '#fffae6')
    return s


def clearing_fore():
    W = layer_w(CLEAR_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('clear-fore')
    P = toward(toward(C_PAL, C_SHADOW, 0.12), '#d49ad6', 0.08)
    s.open('filter="%s"' % s.blur(2.2))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 520)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 742), rng.uniform(34, 70), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    # big foreground flowers: lavender spikes and daisies (board: lower left)
    for cx in (60, 1000, 1860):
        lv = [(cx + rng.uniform(-110, 110), rng.uniform(712, 736), rng.uniform(60, 110)) for _ in range(12)]
        lavender(s, sorted(lv, key=lambda t: t[1]), mix('#8a6cc4', C_SHADOW, 0.15), mix('#c8b2ee', C_SHADOW, 0.12), P['gr_d'])
        fl = [(cx + rng.uniform(-140, 140), rng.uniform(660, 712), rng.uniform(4.5, 7.5)) for _ in range(10)]
        stems(s, [(x, y, 720 - y + 20) for x, y, r in fl], P['gr_d'], 0.9)
        daisies(s, fl, mix('#fffaf2', C_SHADOW, 0.1), '#e0aa40')
        small_flowers(s, [(cx + rng.uniform(-140, 140), rng.uniform(670, 712), rng.uniform(3, 4.5)) for _ in range(6)],
                      mix('#ffa452', C_SHADOW, 0.12))
    s.close()
    return s


def build_clearing():
    W = CLEAR_W
    sky, cosmic = clear_sky()
    out = {
        'sky': sky,
        'far': clear_far(),
        'mid': clear_mid(),
        'near': clear_near(),
        'ground': clearing_ground(),
        'fore': clearing_fore(),
    }
    G = f.__globals__
    G['DEC'] = 1
    veins_svg().save(os.path.join('clearing', 'veins.svg'))
    G['DEC'] = 0
    vx, vy, vw, vh = VEINS
    layout = {
        'world': 'clearing', 'width': W, 'height': VH, 'band': [548, 626],
        'spawn': {'x': 768, 'y': 596}, 'exit': {'x': 99999},
        'tint': {'ambient': '#ffe8d6', 'shadow': C_SHADOW},
        'points': {
            'tree': {'x': TX, 'y': TY},
            'center': {'x': SEAT[0], 'y': SEAT[1]},
            'seat': {'x': SEAT[0], 'y': SEAT[1]},
            'pool': {'x': POOL[0], 'y': POOL[1], 'rx': POOL[2], 'ry': POOL[3]},
            'veins': {'x': vx, 'y': vy, 'w': vw, 'h': vh},
        },
        'cosmic': cosmic,
    }
    return out, layout
