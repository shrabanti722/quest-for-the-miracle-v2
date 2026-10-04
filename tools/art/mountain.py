# World 4 - Mountain of Echoes (v2.1: cosmic-day sky, nature only; v2.2: the summit is a dead end
# at the lip of the massif in cloud; owner 4 October 2026: no descent - when the cloud clears it
# reveals a level ridge path running on along the mountain's crest toward the sun: the light leads
# the traveller along it at their own pace, and its far end becomes the cliff (the Silent Sky)).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_mountain() -> (layers, layout). tools/art/sky.py executes this file too, to paint the
# cliff in the same rock language (the ridge, further along).
#
# One source of truth for the trail: MT_SEGS (slopes, a crown, runs of natural rock ledges and the
# ridge) -> tread(x); the band is [tread - 22, tread + 22 + lip(x)] (overlook shelves jut
# forward). It is sampled every 5 px and exported as layout.points.path =
# [[x, yCentre, halfDepth], ...]; the scene interpolates those samples linearly, so the
# traveller steps up every painted ledge.
#
# Composition (board 02, docs/CHANGES-v2.1.md): the shared cosmic sky (accent 'mountain':
# a peach-gold band, the Milky Way through the open upper sky) with a low sun on the right,
# half hidden by the far range. Lit faces point right (sun=+1), long shadows fall left.
# A snow massif right of the sun; tall rounded rock pillars (v1's rock language) rising
# from a sea of clouds; a river valley glimpsed far below. A natural rocky trail of rock
# ledges climbs a mountainside of alpine grass, weathered boulders, windswept pines and
# flowering shrubs (their petals carry the wind), with sparse cyan mineral threads in a few
# rocks. The summit: the top of a great rock massif; the trail seems to end at its lip
# (MT_EDGE_X), where a small blossom tree leans out. Beyond the lip the scene lays a bank of
# cloud (mountain/cloud.svg, drawn by MountainScene) over the far side: the ridge running on
# along the crest (rounded rock columns under it dissolving into luminous air, low rocks and
# cushions of flowers on it, windswept pines further along) only shows when that cloud clears.
# Nothing built (rule 4). Wind blows from the right: pines lean left, petals stream left.
#
# Cosmic day, not night: land values mid to high and saturated; lit planes take the band's
# warm peach, shade sides the sky's cool lavender; mist is luminous peach-ivory.
#
# Walk (world x, 150 px/s, a little slower uphill):
#     90  spawn on the meadow at the foot
#    740  the older traveller beside the trail as the climb begins (seen from the spawn; he
#         speaks once the traveller is within ~150 px: ~4 s of walking)
#    850  overlook 1: a rock shelf over the sea of clouds
#    960  the first gust                                                     ~2 s
#   1240  the second gust                                                    ~2.5 s
#   1385  overlook 2: the river far below                                    ~1.5 s
#   1690  the summit; the lip at 1990 (the walk stops at 1982)              ~5 s
#   1990  after the summit: the ridge, level along the crest -> exit 2760   ~5 s
#         (it runs on past the world's end: the cliff is further along)
import bisect

MT_W = 3200
MT_HAZE = '#fde0c8'          # luminous peach-ivory air (the band's lower colours)
MT_HAZE_FAR = '#f4d0d4'      # the far ranges sink into a rosier glow
MT_CLOUD_LIT = '#fff1e2'     # sunlit cloud tops
MT_CLOUD_MID = '#f6d6d2'
MT_CLOUD_SH = '#d4bce0'      # cloud undersides: lavender, never grey
MT_SHADOW = '#2e2a62'        # cool violet shade (vignette tint, shadows)
MT_SUN = (1004, 366, 26)     # sky-layer px: low on the right, half hidden by the far range
MT_HORIZON = 380
MT_BAND = 250
MT_FRAME = 1960              # camera centre (world x) while the summit is framed
MT_CYAN = '#7fe6ff'
MT_PAL = {
    'trunk': '#4e2f3c', 'trunk_l': '#d08a62',
    'leaf_dd': '#1d4c4c', 'leaf_d': '#2a6b5e', 'leaf_m': '#3e9473', 'leaf_l': '#7cc688', 'leaf_h': '#ecf3a6',
    'bl_dd': '#8c3f8c', 'bl_d': '#bd5ea6', 'bl_m': '#ea8cc0', 'bl_l': '#ffb9d3', 'bl_h': '#fff0e4',
    'rock_dd': '#6c60aa', 'rock_d': '#8c7ec2', 'rock_m': '#f0bca6', 'rock_l': '#ffe4cc', 'moss': '#8cc47a',
    'gr_dd': '#2f6a58', 'gr_d': '#3f8460', 'gr_m': '#5eae68', 'gr_l': '#9ad27a', 'gr_h': '#eef2a0',
    'path_d': '#c99c86', 'path_m': '#e6c49e', 'path_l': '#f8e2c0',
    'snow': '#fff6ee', 'snow_sh': '#cfc4ee', 'shadow': MT_SHADOW,
}

# trail: (x0, x1, y0, y1, kind)
MT_SEGS = [
    (0, 400, 618, 606, 'slope'),
    (400, 790, 606, 518, 'ledges'),
    (790, 920, 518, 512, 'slope'),        # overlook 1
    (920, 1320, 512, 406, 'ledges'),
    (1320, 1450, 406, 400, 'slope'),      # overlook 2
    (1450, 1690, 400, 312, 'ledges'),
    (1690, 1990, 312, 312, 'crown'),      # the summit: the trail seems to end at the lip (1990)
    (1990, MT_W, 312, 317, 'ridge'),      # the ridge along the crest (in cloud until revealed), on past the end
]
MT_RAMP = 14
MT_HALF = 22
MT_OVERLOOKS = [(800, 912), (1326, 1444)]
MT_LOOKOUT = (1852, 1950)
MT_SEAT_X = 1770
MT_SEAT = 14
MT_SUM_X0, MT_SUM_X1 = 1690, 1990
MT_EDGE_X = 1982                     # the walk stops here (the lip) until the summit is understood
MT_SHRUBS = [330, 720, 1150, 1520, 2830]   # flowering shrubs whose petals carry the wind
MT_GUIDE_X = 1944                    # the small blossom tree at the lip, leaning over the drop
MT_NPC_X = 740                       # the older traveller beside the trail as the climb begins (v2.2 §C)
MT_SPAWN_X = 90
MT_GUSTS = (960, 1240)               # exactly two gusts during the climb (v2.2 point 4)
MT_CLOUD = (1920, 186, 900, 574)     # the cloud bank over the far side: world x, y, w, h (mountain/cloud.svg)
MT_RIDGE_LOW = 2650                  # the ridge's props stay low (under the cloud's top) up to here
MT_EXIT = 2760                       # the scene changes here (the light a step ahead, the ridge running on)


def _make_ledges():
    """Natural rock ledges: uneven runs and rises (seeded), per 'ledges' segment."""
    out = {}
    for x0, x1, y0, y1, kind in MT_SEGS:
        if kind != 'ledges':
            continue
        rng = random.Random('ledge%d' % x0)
        lo, hi = (72, 128) if y1 < y0 else (42, 66)
        xs = [float(x0)]
        while x1 - xs[-1] > hi + 20:
            xs.append(xs[-1] + rng.uniform(lo, hi))
        xs.append(float(x1))
        w = [rng.uniform(0.6, 1.4) for _ in range(len(xs) - 1)]
        rises = [(y1 - y0) * v / sum(w) for v in w]
        cum = [0.0]
        for r in rises:
            cum.append(cum[-1] + r)
        out[x0] = (xs, rises, cum)
    return out


MT_LEDGES = _make_ledges()


def tread(x):
    """Walking level (the tread under the feet) at world x."""
    for x0, x1, y0, y1, kind in MT_SEGS:
        if x < x0 or x > x1:
            continue
        if kind == 'slope':
            return y0 + (y1 - y0) * smoothstep(x0, x1, x)
        if kind == 'crown':
            u = (x - x0) / (x1 - x0)
            return y0 - 5 * math.sin(math.pi * u)
        if kind == 'ridge':
            # level along the crest: a shallow neck past the lip, then the slightest roll
            neck = 3.5 * math.exp(-((x - 2040) / 44.0) ** 2)
            roll = 2.2 * math.sin((x - x0) / 120.0) * smoothstep(x0, x0 + 160, x)
            return y0 + (y1 - y0) * smoothstep(x0, x1, x) + neck + roll
        xs, rises, cum = MT_LEDGES[x0]
        k = max(0, min(len(rises) - 1, bisect.bisect_right(xs, x) - 1))
        frac = x - xs[k]
        run = xs[k + 1] - xs[k]
        # most of the rise at the rock lip, the rest as a gentle tilt across the tread
        return y0 + cum[k] + rises[k] * (0.72 * smoothstep(0, MT_RAMP, frac) + 0.28 * min(1.0, frac / run))
    return MT_SEGS[-1][3] if x > MT_W / 2 else MT_SEGS[0][2]


def lip(x):
    """How far the band juts forward (overlook shelves, the summit lookout)."""
    e = 0.0
    for a, b in MT_OVERLOOKS:
        e = max(e, 20 * smoothstep(a - 30, a + 30, x) * (1 - smoothstep(b - 30, b + 30, x)))
    a, b = MT_LOOKOUT
    e = max(e, 18 * smoothstep(a - 30, a + 30, x) * (1 - smoothstep(b - 30, b + 30, x)))
    return e


def ptop(x):
    return tread(x) - MT_HALF


def pbot(x):
    return tread(x) + MT_HALF + lip(x)


def ledges_list():
    """Every rock ledge: (xr, run end, level before, level after, rising?)."""
    out = []
    for x0, x1, y0, y1, kind in MT_SEGS:
        if kind != 'ledges':
            continue
        xs, rises, cum = MT_LEDGES[x0]
        for k in range(len(rises)):
            out.append((xs[k], xs[k + 1], y0 + cum[k], y0 + cum[k] + rises[k] * 0.72, y1 < y0))
    return out


def in_ledges(x):
    return any(k == 'ledges' and a <= x <= b for a, b, _, _, k in MT_SEGS)


def alt(x):
    return max(0.0, min(1.0, (618 - tread(x)) / (618 - 312)))


def meadow_k(x):
    return 1 - smoothstep(380, 640, x)


def massif_k(x):
    """The summit massif: solid rock down to the bottom edge under the summit and the ridge's start."""
    return smoothstep(1480, 1600, x) * (1 - smoothstep(2030, 2160, x))


def face_depth(x):
    """How deep the mountainside below the front edge reaches before it dissolves into air."""
    full = 770 - pbot(x)
    d = 128 + 26 * math.sin(x / 170.0)
    for a, b in MT_OVERLOOKS:
        d -= 56 * smoothstep(a - 60, a + 40, x) * (1 - smoothstep(b - 40, b + 60, x))
    # the ridge: a deeper crest of rock, its columns hanging a little lower here and there
    d += (22 + 26 * math.sin(x / 97.0) * math.sin(x / 41.0)) * smoothstep(2060, 2200, x)
    k = max(meadow_k(x), massif_k(x))
    return full * k + d * (1 - k)


def frame_off(sf):
    """Layer offset (layer px) while the summit is framed."""
    return (MT_FRAME - 640) * sf


# ---------------------------------------------------------------- elements
def rock_block(cx, yb, bw, bh, rng, n=18, sq=3.0):
    """Outline of a rounded, roughly cubic weathered stone (superellipse with noise), flat-ish base."""
    pts = []
    ph = rng.uniform(0, 6)
    for i in range(n):
        a = i / n * TAU
        c, sn = math.cos(a), math.sin(a)
        ex = abs(c) ** (2 / sq) * (1 if c >= 0 else -1)
        ey = abs(sn) ** (2 / sq) * (1 if sn >= 0 else -1)
        k = 1 + 0.07 * math.sin(a * 3 + ph) + rng.uniform(-0.03, 0.03)
        y = yb - bh / 2 + ey * bh / 2 * k
        pts.append((cx + ex * bw / 2 * k, min(y, yb + 2)))
    return pts


def stone(svg, cx, yb, bw, bh, rng, P, sun=1, lod=1.0, moss=True, sq=3.0, rim=True):
    """One weathered rounded rock, painted in soft planes clipped to its silhouette: cool lavender
    shade on the far side and underneath, a mid tone, the warm peach plane toward the sun and an
    ivory light on its upper sun-side shoulder; cracks and moss on top."""
    pts = rock_block(cx, yb, bw, bh, rng, 16, sq)
    d = smooth_closed(pts, 0.8)
    cid = svg.uid('c')
    svg.defs.append('<clipPath id="%s"><path d="%s"/></clipPath>' % (cid, d))
    svg.path(d, P['rock_d'])
    my = yb - bh / 2

    def moved(dx, dy, k=1.0):
        return smooth_closed([(cx + (px - cx) * k + dx, my + (py - my) * k + dy) for px, py in pts], 0.8)
    svg.open('clip-path="url(#%s)"' % cid)
    svg.path(moved(sun * bw * 0.12, -bh * 0.08), mix(P['rock_d'], P['rock_m'], 0.45))
    svg.path(moved(sun * bw * 0.26, -bh * 0.17), P['rock_m'])
    if rim:
        svg.path(moved(sun * bw * 0.4, -bh * 0.34, 0.86), P['rock_l'], 0.6)
    if lod > 0.5:
        dd = []
        for _ in range(rng.randint(1, 2)):
            ccx = cx + rng.uniform(-0.3, 0.25) * bw
            y0 = yb - bh * rng.uniform(0.6, 0.95)
            L = bh * rng.uniform(0.25, 0.5)
            bend = rng.uniform(-4, 4)
            dd.append('M%s %sQ%s %s %s %s' % (f(ccx), f(y0), f(ccx + bend), f(y0 + L * 0.5), f(ccx + bend * 0.3), f(y0 + L)))
        svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.2" stroke-linecap="round" opacity="0.45"/>'
                % (''.join(dd), P['rock_dd']))
    svg.close()
    if moss and 'moss' in P:
        svg.path(scallop(cx + sun * bw * 0.04, yb - bh * 0.97, bw * 0.26, bh * 0.07, rng, 12, 0.35), P['moss'], 0.9)
        svg.path(scallop(cx + sun * bw * 0.1, yb - bh * 1.0, bw * 0.13, bh * 0.04, rng, 10, 0.35), '#d6ec98', 0.7)
    return pts


def crag(svg, x, base, w, h, rng, P, sun=1, lod=1.0):
    """Big weathered boulders stacked into a crag beside the trail. Returns the blocks."""
    blocks = []
    y = base
    ww = w
    for i in range(rng.randint(2, 3) if h < 200 else 2):
        bh = h * rng.uniform(0.4, 0.56)
        cx = x + rng.uniform(-0.14, 0.14) * w
        blocks.append((cx, y, ww, bh))
        if i == 0 and rng.random() < 0.7:
            sd = rng.choice([-1, 1])
            blocks.append((cx + sd * ww * 0.55, y + 2, ww * 0.6, bh * rng.uniform(0.55, 0.8)))
        y -= bh * rng.uniform(0.82, 0.92)
        ww *= rng.uniform(0.72, 0.9)
    svg.ellipse(x - sun * w * 0.15, base + 1, w * 0.7, max(4, h * 0.06), MT_SHADOW, 0.25)
    for cx, yb, bw, bh in blocks:
        stone(svg, cx, yb, bw, bh, rng, P, sun, lod)
    return blocks


def thread(svg, pts, a=1.0):
    """A sparse cyan mineral thread in the rock: a dim glow under a fine bright line."""
    d = smooth_open(pts, 0.8)
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="3.2" stroke-linecap="round" opacity="%.2f"/>'
            % (d, MT_CYAN, 0.12 * a))
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-linecap="round" opacity="%.2f"/>'
            % (d, '#b4f4ff', 0.75 * a))


def thread_pts(x0, y0, x1, y1, rng, n=6, amp=4):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        pts.append((x0 + (x1 - x0) * t + rng.uniform(-amp, amp) * (0 < i < n - 1),
                    y0 + (y1 - y0) * t + rng.uniform(-amp, amp) * 0.6 * (0 < i < n - 1)))
    return pts


def wind_pine(svg, x, base, h, rng, P, lod=1.0, lean=-0.42, sun=1):
    """Windswept pine: trunk leaning downwind (left), needle tiers streaming left.
    Returns the pads (x, y, width) as drawn (after the flattening)."""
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
    limb(svg, trunk, w, w * 0.32, P['trunk'], P['trunk_l'] if lod > 0.3 else None, sun, 0.6)
    for bpts, w0, w1 in limbs:
        limb(svg, bpts, w0, w1, P['trunk'], P['trunk_l'] if lod > 0.6 else None, sun, 0.4)
    pads.sort(key=lambda p: -p[1])
    for px, py, pw in pads:
        svg.open('transform="translate(%s %s) scale(1.25 0.82) translate(%s %s)"' % (f(px), f(py), f(-px), f(-py)))
        pine_pad(svg, px, py, pw, rng, P, sun, lod)
        svg.close()
    return [(px, py, pw * 1.25) for px, py, pw in pads]


def fir_pines(svg, items, col, lit=None):
    """Distant upright conifers. items: (x, base, h)."""
    d, dl = [], []
    for x, base, h in items:
        w = h * 0.34
        pts = [(x, base - h)]
        for k in range(1, 5):
            t = k / 4
            yy = base - h + t * h * 0.92
            ww = w * t
            pts.insert(0, (x - ww, yy))
            pts.append((x + ww * 0.95, yy))
            if k < 4:
                pts.insert(0, (x - ww * 0.45, yy + 1))
                pts.append((x + ww * 0.42, yy + 1))
        d.append(poly(pts))
        if lit:
            dl.append(poly([(x, base - h), (x + w * 0.9, base - h * 0.08), (x + w * 0.25, base - h * 0.1)]))
    svg.path(''.join(d), col)
    if lit:
        svg.path(''.join(dl), lit, 0.4)


def billows(svg, items, rng, lit, mid, shade, a=0.9, sun_x=None, hot=None):
    """Soft cloud banks of overlapping radial puffs: lavender undersides, peach-ivory tops
    (brighter toward the sun). items: (cx, cy, w, h)."""
    gs, gm, gl = puff_grad(svg, shade, a * 0.7), puff_grad(svg, mid, a * 0.85), puff_grad(svg, lit, a)
    gh = puff_grad(svg, hot, a) if hot else gl
    sh, md, lt = [], [], []
    for cx, cy, w, h in items:
        n = max(4, int(w / 36))
        for _ in range(n):
            u = rng.uniform(-1, 1)
            prof = math.sqrt(max(0.0, 1 - u * u))
            px = cx + u * w / 2
            r = h * (0.7 + 0.9 * prof) * rng.uniform(0.8, 1.2)
            py = cy - prof * h * 0.35
            sh.append((px - r * 0.15, py + r * 0.32, r * 2.1, r * 0.6))
            md.append((px, py, r * 1.8, r * 0.55))
            k = 0 if sun_x is None else max(0.0, 1 - abs(px - sun_x) / 480)
            lt.append((px + r * 0.15, py - r * 0.22, r * 1.35, r * 0.34, k))
    for x, y, rx, ry in sh:
        svg.ellipse(x, y, rx, ry, gs)
    for x, y, rx, ry in md:
        svg.ellipse(x, y, rx, ry, gm)
    for x, y, rx, ry, k in lt:
        svg.ellipse(x, y, rx, ry, gh if k > 0.35 else gl)


def ridge(svg, lw, top_fn, bottom, body, rim, rim_a=0.55, shade=None, step=12, sun_x=None):
    """A ridge lit from the low sun: body, a warm rim along the crest (brighter toward the
    sun) and a soft cool band under the crest."""
    svg.path(ridge_d(-20, lw + 20, top_fn, bottom, step), body)
    xs = list(range(-20, int(lw) + 40, step))
    if shade:
        svg.path(ridge_d(-20, lw + 20, lambda x: top_fn(x) + 16, bottom, step), shade, 0.22)
    k = (lambda x: 0.45 + 0.55 * max(0.0, 1 - abs(x - sun_x) / 700)) if sun_x is not None else (lambda x: 1.0)
    up = [(x, top_fn(x) - 0.4) for x in xs]
    dn = [(x, top_fn(x) + 2.0 + 2.8 * k(x)) for x in reversed(xs)]
    svg.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', rim, rim_a)


def haze_under(s, lw, top_fn, y0, y1, col, a, step=10):
    """Luminous haze over the land only (from its outline down), fading in from y0 to y1."""
    s.path(ridge_d(-20, lw + 20, top_fn, VH, step), s.lin([(0, col, 0), (1, col, a)], 0, y0, 0, y1, user=True))


def band_path(top_fn, bot_fn, x0, x1, step=10):
    xx = list(range(int(x0), int(x1) + step, step))
    up = [(x, top_fn(x)) for x in xx]
    dn = [(x, bot_fn(x)) for x in reversed(xx)]
    return 'M' + 'L'.join('%s %s' % (f(x), f(y)) for x, y in up + dn) + 'Z'


def snow_range(s, peaks, x0, x1, base_y, nz, body, lit, shade, snow, snow_sh, sun_x, snowline=290):
    """A range of peaks: (x, top, half-width). Lit planes face the sun (left of the sun they
    face right, right of it they face left); snow on the upper slopes."""
    def top(x):
        y = base_y
        for px_, py_, w_ in peaks:
            t = abs(x - px_) / w_
            if t < 1.7:
                y = min(y, py_ + (base_y - py_) * min(1.0, t ** 0.9) + 1.5 * nz(x / 20 + px_))
        return y + 1.2 * nz.fbm(x / 30 + 80)
    xs = list(range(int(x0), int(x1) + 6, 5))
    pts = [(x, top(x)) for x in xs]
    outline = 'M%s %sL' % (f(x0), f(VH)) + 'L'.join('%s %s' % (f(x), f(y)) for x, y in pts) + 'L%s %sZ' % (f(x1), f(VH))
    s.path(outline, body)
    ys = [y for _, y in pts]
    ext = [0]
    for i in range(1, len(ys) - 1):
        if (ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0 and abs(ys[i] - ys[ext[-1]]) > 6:
            ext.append(i)
    ext.append(len(ys) - 1)
    lits, shades = [], []
    for i0, i1 in zip(ext, ext[1:]):
        seg = pts[i0:i1 + 1]
        if len(seg) < 3:
            continue
        rising = seg[-1][1] < seg[0][1]
        mx = (seg[0][0] + seg[-1][0]) / 2
        faces_sun = rising if mx > sun_x else not rising
        dep = 36 + 0.55 * abs(seg[-1][1] - seg[0][1])
        hi = seg[-1] if rising else seg[0]
        lo = seg[0] if rising else seg[-1]
        under = [(hi[0] + (-8 if rising else 8), hi[1] + dep), (lo[0] + (4 if rising else -4), lo[1] + dep * 0.35)]
        if not rising:
            under = under[::-1]
        d = smooth_open(seg) + 'L' + smooth_open(under)[1:] + 'Z'
        (lits if faces_sun else shades).append(d)
    s.path(''.join(shades), shade, 0.55)
    s.path(''.join(lits), lit, 0.85)
    capk = lambda y: max(0.0, (snowline - y) / 150)
    up = [(x, y - 0.5) for x, y in pts]
    dn = [(x, y + (5 + 30 * capk(y)) * (1 if capk(y) > 0 else 0)) for x, y in reversed(pts)]
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', snow, 0.82)
    # cool snow shade on the faces away from the sun
    sh = []
    for x, y in pts[::3]:
        if capk(y) <= 0.05:
            continue
        side = 1 if x > sun_x else -1
        ln = 10 + 24 * capk(y)
        sh.append(poly([(x, y + 3), (x + side * ln * 0.45, y + ln), (x + side * 2, y + ln * 0.8)]))
    s.path(''.join(sh), snow_sh, 0.5)
    # snow streaks down the couloirs (detail)
    rng = random.Random('streaks%d' % int(x0))
    st = []
    for x in place_along(rng, x0 + 10, x1 - 10, lambda x: rng.uniform(6, 14)):
        y = top(x)
        if y > snowline + 10:
            continue
        ln = rng.uniform(10, 34) * (1.2 - (y - 150) / 300)
        dx = rng.uniform(-5, 5)
        w = rng.uniform(0.7, 1.7)
        st.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y + 3), f(x + dx * 0.5 - w * 0.4), f(y + ln * 0.5),
                                                      f(x + dx), f(y + ln), f(x + dx * 0.5 + w * 0.4), f(y + ln * 0.5),
                                                      f(x + w), f(y + 3)))
    s.path(''.join(st), '#fff8f2', 0.5)
    s.path(smooth_open([(x, y - 0.6) for x, y in pts]) + 'L' + smooth_open([(x, y + 1.8) for x, y in reversed(pts)])[1:] + 'Z',
           '#fff4e0', 0.6)
    return top


# ==========================================================================
def mountain_sky():
    return cosmic_sky(
        accent='mountain', horizon=MT_HORIZON, band=MT_BAND, sun=MT_SUN,
        milky={'x0': -60, 'y0': 250, 'x1': 1120, 'y1': -40, 'width': 190, 'strength': 1.15},
        clouds={'high': [(420, 112, 300), (880, 54, 240)],
                'low': [(170, 346, 380, 40), (640, 334, 280, 32), (1210, 352, 340, 44)]},
        seed='mountain-sky')


def mountain_far():
    sf = 0.12
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-far3')
    nz = Noise('mt-far3-n')
    H = MT_HAZE_FAR
    sunx = MT_SUN[0] + frame_off(sf)          # the sun's x in this layer while the summit is framed
    sady = lambda x: math.exp(-((x - (sunx - 70)) / 320) ** 2)   # a low saddle under the sun
    # 1. the most distant ranges: soft, luminous, a low saddle that half hides the sun
    r0 = lambda x: 326 - 44 * (0.5 + 0.5 * nz.fbm(x / 150)) ** 1.4 + 58 * sady(x)
    ridge(s, lw, r0, VH, mix('#c7a8d4', H, 0.45), '#fff0d6', 0.65, sun_x=sunx)
    haze_under(s, lw, r0, 270, 380, H, 0.45)
    # 2. a snowy range on the left (seen behind the climb) and the great snow massif right of the sun
    left = [(150, 262, 170), (410, 226, 190), (640, 262, 150), (790, 306, 110)]
    ltop = snow_range(s, left, -20, 930, 372, nz, mix('#a796cc', H, 0.42), mix('#f8cabb', H, 0.25),
                      mix('#8c80c2', H, 0.35), '#fff3ec', '#d8ccf0', sunx, 300)
    right = [(sunx + 190, 172, 200), (sunx + 92, 292, 70), (sunx + 320, 220, 140), (sunx + 420, 252, 110)]
    rtop = snow_range(s, right, sunx + 20, lw + 20, 384, nz, mix('#a092cc', H, 0.3), mix('#f8c8b6', H, 0.15),
                      mix('#887cc0', H, 0.25), '#fff6ee', '#d4c8f0', sunx, 300)
    # luminous air at the feet of the ranges (on the land only)
    land = lambda x: min(r0(x), ltop(x) if x < 930 else 999, rtop(x) if x > sunx + 20 else 999)
    haze_under(s, lw, land, 290, 392, H, 0.55, 6)
    # 3. lower ridges toward the sea of clouds, rims lit by the low sun
    for k, (base, amp, col) in enumerate(((372, 22, '#d2b4d8'), (384, 18, '#c6acd6'))):
        fn = lambda x, base=base, amp=amp, k=k: base - amp * (0.5 + 0.5 * nz.fbm(x / 120 + 31 * (k + 1))) ** 1.3 \
            + 16 * sady(x)
        ridge(s, lw, fn, VH, mix(col, H, 0.35), '#ffe2b8', 0.5 - k * 0.1, shade='#9c8cc8', sun_x=sunx)
    # 4. the sea of clouds far below, luminous under the sun
    s.rect(0, 392, lw, VH - 392, s.lin([(0, '#fbe4d8'), (0.06, '#ecd0dc'), (0.3, '#d8c2e0'), (1, '#c6b4dc')],
                                       0, 392, 0, VH, user=True))
    s.ellipse(sunx - 40, 398, 300, 24, glow_grad(s, '#fff2d2', 0.8))
    # the river valley: a gap in the clouds below the sun, lowland ridges lit warm on top
    gap = lambda x: math.exp(-((x - (sunx + 110)) / 280) ** 2)
    for k, (yb, col) in enumerate(((432, '#b8acdc'), (466, '#9cc4a6'), (512, '#82bc8e'), (572, '#6cb084'),
                                   (644, '#5aa47c'))):
        fn = lambda x, yb=yb, k=k: yb - 22 * (0.5 + 0.5 * nz.fbm(x / (90 + 24 * k) + 70 + 9 * k))
        ridge(s, lw, fn, VH, mix(col, H, 0.3 - 0.05 * k), '#ffe2b0', 0.65, shade='#7a6eb8', sun_x=sunx)
        vband(s, lw, yb - 24, yb + 26, H, 0, 0.1)
    # alpine meadows on the lowland ridges (soft green, hazed)
    for k, yb in enumerate((470, 516, 578)):
        items = []
        for x in place_along(rng, 0, lw, lambda x: rng.uniform(60, 140)):
            items.append((x, yb + rng.uniform(-6, 18), rng.uniform(40, 90), rng.uniform(5, 9)))
        ellipses(s, items, mix('#7cbf86', H, 0.45 - 0.08 * k), 0.55)
    # the river: from under the sun, winding down and left; it mirrors the sky (gold near the sun,
    # lilac then deep blue toward us), with a fine bright line along its far edge
    riv = [(sunx - 8, 397), (sunx + 26, 410), (sunx - 12, 428), (sunx + 46, 452), (sunx + 130, 476), (sunx + 84, 506),
           (sunx + 186, 546), (sunx + 262, 596), (sunx + 214, 650), (sunx + 300, 724), (sunx + 330, 770)]
    g = s.lin([(0, '#fff6de'), (0.16, '#ffe0a8'), (0.4, '#e8c4dc'), (0.7, '#a4a2e6'), (1, '#6c74cc')], 0, 396, 0, 740,
              user=True)
    for wmul, col, a in ((1.0, '#e6c8c8', 0.8), (0.7, g, 1.0), (0.22, '#fffaf0', 0.9)):
        pts = []
        for i, (x, y) in enumerate(riv):
            t = i / (len(riv) - 1)
            pts.append((x, y, (2.2 + 26 * t ** 1.3) * wmul))
        L = [(x - w, y) for x, y, w in pts]
        R = [(x + w, y) for x, y, w in pts][::-1]
        s.path(smooth_open(L) + 'L' + smooth_open(R)[1:] + 'Z', col, a)
    s.ellipse(sunx + 40, 446, 150, 20, glow_grad(s, '#fff0c8', 0.7))
    s.ellipse(sunx + 200, 580, 160, 24, glow_grad(s, '#ffe6c0', 0.4))
    # firs on the lowland ridges (soft blue-green, hazed: never dark silhouettes)
    items = []
    for x in place_along(rng, 20, lw, lambda x: rng.uniform(10, 34)):
        if rng.random() < 0.45:
            continue
        yb = 470 + rng.uniform(0, 150)
        items.append((x, yb, rng.uniform(8, 16) * (0.7 + (yb - 470) / 300)))
    fir_pines(s, items, mix('#4f8a84', H, 0.4), '#ffe0b0')
    # 5. cloud banks: thin at the far edge, billowing lower down; none in the valley gap
    def bank(y0, y1, gapk, rmin, rmax, dens, seed):
        r6 = random.Random(seed)
        items = []
        for x in place_along(r6, -60, lw + 60, lambda x: r6.uniform(30, 60) / dens):
            y = r6.uniform(y0, y1)
            if gap(x) * gapk > 0.4:
                continue
            items.append((x, y, r6.uniform(80, 200), r6.uniform(rmin, rmax)))
        billows(s, items, r6, MT_CLOUD_LIT, MT_CLOUD_MID, '#c8b0da', 0.85, sunx, '#fff6dc')
    bank(398, 416, 0.0, 4, 7, 0.45, 'fc-a')
    s.ellipse(sunx - 30, 402, 220, 14, glow_grad(s, '#fff4d8', 0.7))
    bank(470, 560, 1.0, 12, 22, 0.7, 'fc-b')
    bank(610, 700, 0.75, 16, 30, 0.7, 'fc-c')
    vband(s, lw, 690, 720, '#ecd0dc', 0, 1)
    return s


def mountain_mid():
    sf = 0.35
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-mid3')
    nz = Noise('mt-mid3-n')
    off = frame_off(sf)
    sunx = MT_SUN[0] + off
    R = {'rock_dd': '#7468b0', 'rock_d': '#9284c6', 'rock_m': '#efb8a8', 'rock_l': '#ffdcc8'}
    P = dict(toward(MT_PAL, MT_HAZE, 0.38))
    P.update({k: mix(v, MT_HAZE, 0.3) for k, v in R.items()})
    P2 = toward(MT_PAL, MT_HAZE, 0.3)
    # tall rounded rock pillars rising from the sea of clouds (v1's rock language)
    # (layer x, top y, width): at the summit frame the last three stand in the vista
    for lx, top, w in ((150, 330, 150), (430, 372, 120), (760, 404, 170), (1060, 452, 130), (1340, 436, 140),
                       (1720, 420, 150)):
        r7 = random.Random('mpil%d' % lx)
        pillar(s, lx, 700, w, 700 - top, r7, P, 1, lod=0.7,
               cap=(lambda px, py, r7=r7: pine_tree(s, px, py + 6, r7.uniform(46, 70), r7, P2, 1, lod=0.45))
               if r7.random() < 0.7 else None)
    vband(s, lw, 380, 600, MT_HAZE, 0, 0.2)
    # the sea of clouds around their feet: luminous tops, lavender undersides; thinner where the
    # valley shows through at the summit frame
    win = lambda lx: math.exp(-((lx - (sunx + 80)) / 220) ** 2)
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(70, 140)):
        if win(lx) > 0.5:
            continue
        items.append((lx, rng.uniform(560, 610), rng.uniform(220, 380), rng.uniform(16, 26)))
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.9, sunx, '#fff6dc')
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(90, 180)):
        items.append((lx, rng.uniform(640, 690), rng.uniform(260, 420), rng.uniform(18, 30)))
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.9, sunx, '#fff6dc')
    s.ellipse(sunx, 560, 420, 46, glow_grad(s, '#fff0cc', 0.45))
    vband(s, lw, 670, 720, '#f2d6dc', 0, 1)
    return s


def mountain_near():
    sf = 0.7
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-near3')
    nz = Noise('mt-near3-n')
    P = dict(toward(MT_PAL, MT_HAZE, 0.2))
    PR = dict(toward(MT_PAL, MT_HAZE, 0.16))
    PR.update({'rock_dd': '#6e62ac', 'rock_d': '#8e80c4', 'rock_m': '#f0b8a4', 'rock_l': '#ffe0c8'})
    W2 = lambda lx: to_world(lx, sf)
    sunx = MT_SUN[0] + frame_off(sf)

    # the mountainside behind the low climb (its foot is hidden by the ground's bank)
    def ntop(lx):
        X = W2(lx)
        h = (100 + 70 * (0.5 + 0.5 * nz.fbm(lx / 170)) ** 1.3) * (1 - smoothstep(700, 1150, X))
        return tread(min(X, 1500)) - h

    def nbot(lx):
        return min(760, tread(min(W2(lx), 1500)) + 40)
    xmax = to_layer(1360, sf)
    s.path(band_path(ntop, nbot, -20, xmax, 16), P['gr_m'])
    s.path(band_path(lambda lx: ntop(lx) + 8, lambda lx: ntop(lx) + 70, -20, xmax, 16), P['gr_l'], 0.5)
    s.path(band_path(lambda lx: ntop(lx) + 70, nbot, -20, xmax, 16), P['gr_d'], 0.35)
    s.path(band_path(ntop, lambda lx: ntop(lx) + 6 + 3 * nz.fbm(lx / 30), -20, xmax, 16), '#ffe6b0', 0.7)
    for lx in place_along(rng, 40, xmax - 80, lambda x: rng.uniform(150, 280)):
        stone(s, lx, ntop(lx) + rng.uniform(30, 60), rng.uniform(50, 90), rng.uniform(26, 42), rng, PR, 1, lod=0.6)
    for lx in place_along(rng, 0, xmax - 80, lambda x: rng.uniform(130, 260)):
        if ntop(lx) > tread(min(W2(lx), 1500)) - 60:
            continue
        wind_pine(s, lx, ntop(lx) + rng.uniform(22, 44), rng.uniform(70, 120), rng, P, lod=0.5)
    for lx in place_along(rng, 60, xmax - 60, lambda x: rng.uniform(160, 300)):
        bush(s, lx, ntop(lx) + rng.uniform(50, 80), rng.uniform(40, 70), rng.uniform(20, 30), rng, P, 1,
             flowers=rng.choice([P['bl_l'], '#fff4fb']))
    # rounded rock pillars rising from the clouds below the trail; at the summit frame a tall
    # pine-topped one stands at the right edge of the vista (lit on its left, toward the sun)
    for X, top_off, w in ((700, 132, 110), (1180, 118, 100), (1580, 150, 120)):
        lx = to_layer(X, sf)
        r8 = random.Random('npil%d' % X)
        pillar(s, lx, 760, w, 760 - (tread(X) + top_off), r8, PR, 1, lod=0.8,
               cap=(lambda px, py, r8=r8: wind_pine(s, px, py + 4, r8.uniform(40, 60), r8, P, lod=0.5)))
    r9 = random.Random('npil-vista')
    pillar(s, sunx - 116, 760, 104, 760 - 440, r9, PR, 1, lod=0.8, shoulder=False,
           cap=(lambda px, py: wind_pine(s, px, py + 4, 70, r9, P, lod=0.6, lean=-0.5)))
    r9 = random.Random('npil-edge')
    pillar(s, sunx + 262, 760, 140, 760 - 290, r9, PR, -1, lod=0.9, shoulder=False,
           cap=(lambda px, py: wind_pine(s, px, py + 6, 120, r9, P, lod=0.8, lean=-0.6)))
    # along the ridge: rounded pillars rising from the cloud sea below the crest
    for X, top_y, w, sd in ((2400, 452, 120, 'rpil1'), (2780, 430, 150, 'rpil2'), (3060, 470, 110, 'rpil3')):
        r8 = random.Random(sd)
        pillar(s, to_layer(X, sf), 760, w, 760 - top_y, r8, PR, 1, lod=0.8, shoulder=False,
               cap=(lambda px, py, r8=r8: wind_pine(s, px, py + 4, r8.uniform(44, 64), r8, P, lod=0.5)))
    vband(s, lw, 560, 700, MT_HAZE, 0, 0.3)
    # luminous cloud along the bottom
    items = [(lx, rng.uniform(668, 706), rng.uniform(220, 360), rng.uniform(16, 24))
             for lx in place_along(rng, 0, lw, lambda x: rng.uniform(180, 300))]
    billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.85, sunx, '#fff6dc')
    vband(s, lw, 690, 721, '#f2d8dc', 0, 1)
    return s


def mountain_ground():
    W = MT_W
    s = Svg(W, VH)
    rng = random.Random('mt-ground3')
    nz = Noise('mt-ground3-n')
    P = MT_PAL
    threads_out, tufts_out, sprigs_out, shrubs_out = [], [], [], []

    def btop(x):
        """Top of the bank behind the trail (low on the summit and along the ridge: the vista shows)."""
        hgt = 30 + 56 * (0.5 + 0.5 * nz.fbm(x / 170)) * (0.6 + 0.5 * smoothstep(500, 1100, x))
        hgt *= 1 - 0.82 * smoothstep(1690, 1800, x)
        return ptop(x) - hgt

    fd = lambda x: pbot(x) + face_depth(x)
    face_k = lambda x: max(meadow_k(x), massif_k(x))
    op_bot = lambda x: pbot(x) + face_depth(x) * (0.42 + 0.58 * face_k(x))

    # ---- the mountainside below the trail: alpine grass and rock, dissolving into luminous air
    N = 8
    mask = ['<mask id="facefade" maskUnits="userSpaceOnUse" x="-40" y="0" width="%d" height="%d">' % (W + 80, VH)]
    mask.append('<path d="%s" fill="#fff"/>' % band_path(lambda x: 0, op_bot, -40, W + 40, 20))
    for m_ in range(1, N + 1):
        kk = (N - m_ + 1) / N
        mask.append('<path d="%s" fill="#fff" fill-opacity="%.3f"/>' % (
            band_path(lambda x: op_bot(x) - 1, lambda x, kk=kk: op_bot(x) + (fd(x) - op_bot(x)) * kk, -40, W + 40, 20),
            1.0 / (N - m_ + 1)))
    mask.append('</mask>')
    s.defs.append(''.join(mask))
    s.open('mask="url(#facefade)"')
    # base: grass on the upper slope, deeper green, then the luminous haze it falls into
    s.path(band_path(lambda x: pbot(x) - 4, fd, -20, W + 20), P['gr_m'])
    s.path(band_path(lambda x: pbot(x) - 4, lambda x: pbot(x) + 34, -20, W + 20), P['gr_l'], 0.55)
    s.path(band_path(lambda x: pbot(x) + 60, fd, -20, W + 20), P['gr_d'], 0.4)
    s.path(band_path(lambda x: pbot(x) + face_depth(x) * 0.45, fd, -20, W + 20), mix(P['gr_m'], MT_HAZE, 0.55), 0.55)
    # the meadow at the foot: lighter, sun pools
    for x in place_along(rng, -40, 640, lambda x: rng.uniform(80, 150)):
        s.ellipse(x, rng.uniform(650, 700), rng.uniform(60, 120), rng.uniform(8, 14), glow_grad(s, '#fff0b8', 0.4))
    # rounded rock outcrops (v1's rock language) emerging from the climb's face, and loose stones
    PM = dict(P)
    for x in place_along(rng, 470, 1480, lambda x: rng.uniform(150, 260)):
        if massif_k(x) > 0.2:
            continue
        r7 = random.Random('fcol%d' % x)
        top = pbot(x) + r7.uniform(26, 80)
        pillar(s, x, 790, r7.uniform(70, 120), 790 - top, r7, PM, 1, lod=0.7, shoulder=r7.random() < 0.5)
        s.path(scallop(x + 4, top + 6, r7.uniform(18, 30), 5, r7, 10, 0.3), P['gr_l'], 0.9)
    for x in place_along(rng, 470, 1500, lambda x: rng.uniform(70, 140)):
        y = pbot(x) + face_depth(x) * rng.uniform(0.15, 0.45)
        stone(s, x, y, rng.uniform(34, 70), rng.uniform(20, 36), rng, P, 1, lod=0.6, moss=rng.random() < 0.6)
    # the ridge: the crest of the massif, rounded rock columns under the path (v1's rock language)
    # fusing into one another and dissolving into luminous air a little way down
    rr = random.Random('mt-ridge-cols')
    PR2 = dict(PM)
    PR2.update({'rock_dd': '#7a6eb6', 'rock_d': '#9c8ecc', 'rock_m': '#f2bea6', 'rock_l': '#ffe6ce'})
    rcols = []
    for x in place_along(rr, 2120, W + 80, lambda v: rr.uniform(56, 96)):
        rcols.append((x, pbot(x) + rr.uniform(-4, 18), rr.uniform(96, 150)))
    for x, top, w in sorted(rcols, key=lambda c: -c[0]):
        pillar(s, x, 790, w, 790 - top, random.Random('rcol%d' % x), PR2, 1, lod=0.9, shoulder=False)
    for x, top, w in rcols:
        r7 = random.Random('rtop%d' % x)
        if r7.random() < 0.55:
            s.path(scallop(x + 6, top + 9, w * 0.26, 5, r7, 12, 0.3), P['gr_m'], 0.9)
            flower_dots(s, [(x + r7.uniform(-w * 0.25, w * 0.25), top + r7.uniform(2, 8), r7.uniform(1.3, 2.2))
                            for _ in range(3)], '#fff6f0', '#ffd27a')
    # grass ledges and a clinging pine on the ridge's face
    led2 = [(x, rr.uniform(pbot(x) + 40, pbot(x) + 120), rr.uniform(16, 36))
            for x in place_along(rr, 2160, W, lambda v: rr.uniform(90, 170))]
    s.path(''.join('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(x), f(y - 7), f(x + w), f(y), f(x), f(y + 3),
                                                       f(x - w), f(y)) for x, y, w in led2), P['gr_l'], 0.85)
    for x, y, h, sd in ((2470, pbot(2470) + 96, 96, 'rp1'), (2890, pbot(2890) + 84, 110, 'rp2')):
        wind_pine(s, x, y, h, random.Random(sd), P, lod=0.6, lean=-0.6)
    # ---- the summit massif: tall rounded rock columns fused into a cliff under the summit
    cols = []
    PM2 = dict(PM)
    PM2.update({'rock_dd': '#7a6eb6', 'rock_d': '#9c8ecc', 'rock_m': '#f2bea6', 'rock_l': '#ffe6ce'})
    for x in place_along(rng, 1440, 2250, lambda x: rng.uniform(50, 86)):
        k = massif_k(x)
        if k < 0.2:
            continue
        cols.append((x, pbot(x) + rng.uniform(-2, 34) + (1 - k) * 70, rng.uniform(110, 170)))
    tops = []
    # right to left: each column's lit face covers its neighbour's shade (lit faces dominate)
    for x, top, w in sorted(cols, key=lambda c: -c[0]):
        r7 = random.Random('mcol%d' % x)
        pillar(s, x, 790, w, 790 - top, r7, PM2, 1, lod=0.95, shoulder=False)
        tops.append((x, top, w))
    # grass and flowers on the column tops, a few clinging pines and flowering shrubs
    for x, top, w in tops:
        r7 = random.Random('mtop%d' % x)
        s.path(scallop(x + 6, top + 8, w * 0.32, 6, r7, 12, 0.3), P['gr_m'], 0.95)
        s.path(scallop(x + 10, top + 5, w * 0.2, 3.5, r7, 10, 0.3), P['gr_l'], 0.9)
        flower_dots(s, [(x + r7.uniform(-w * 0.3, w * 0.3), top + r7.uniform(0, 6), r7.uniform(1.4, 2.4)) for _ in range(4)],
                    '#fff6f0', '#ffd27a')
    # ledges of grass across the lower face
    led = []
    for x in place_along(rng, 1480, 2240, lambda x: rng.uniform(50, 100)):
        if massif_k(x) < 0.5:
            continue
        led.append((x, rng.uniform(pbot(x) + 90, 740), rng.uniform(20, 46)))
    s.path(''.join('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(x), f(y - 8), f(x + w), f(y), f(x), f(y + 3),
                                                       f(x - w), f(y)) for x, y, w in led), P['gr_l'], 0.9)
    s.path(tufts_d([(x, y, rng.uniform(8, 14), 4) for x, y, w in led], rng), P['gr_m'])
    flower_dots(s, [(x + rng.uniform(-w, w), y - rng.uniform(2, 8), rng.uniform(1.4, 2.4)) for x, y, w in led],
                '#fff6f0', '#ffd27a')
    for x, y, h, sd in ((1520, 600, 120, 'mp1'), (1830, 560, 104, 'mp2'), (2110, 650, 130, 'mp3')):
        wind_pine(s, x, y, h, random.Random(sd), P, lod=0.7, lean=-0.55)
    for x, y in ((1700, 650), (1960, 690)):
        bush(s, x, y, 70, 34, random.Random('mb%d' % x), P, 1, flowers=P['bl_l'])
    # the cyan threads in the massif (sparse)
    for x, y0, seed in ((1612, 470, 'mth1'), (1922, 548, 'mth2')):
        r3 = random.Random(seed)
        pts = thread_pts(x, y0, x + r3.uniform(14, 26), y0 + r3.uniform(44, 70), r3, 6, 5)
        thread(s, pts, 0.8)
        threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
    # the lowest rocks sink into the luminous air
    s.rect(1400, 600, 900, 130, s.lin([(0, MT_HAZE, 0), (1, MT_HAZE, 0.45)], 0, 600, 0, 730, user=True))
    s.close()
    # luminous mist pooling where the face dissolves
    puff = glow_grad(s, '#fff0e4', 0.7)
    for x in place_along(rng, 480, 2580, lambda x: rng.uniform(60, 150)):
        if massif_k(x) > 0.6:
            continue
        y = pbot(x) + face_depth(x) * rng.uniform(0.75, 1.0)
        s.ellipse(x, y, rng.uniform(80, 170), rng.uniform(18, 34), puff)

    # ---- the bank behind the trail: alpine grass, lit along its crest
    s.path(band_path(btop, lambda x: ptop(x) + 6, -20, W + 20), P['gr_m'])
    s.path(band_path(lambda x: btop(x) + 12, lambda x: ptop(x) + 6, -20, W + 20), P['gr_d'], 0.3)
    s.path(band_path(btop, lambda x: btop(x) + 14, -20, W + 20), P['gr_l'], 0.7)
    s.path(band_path(btop, lambda x: btop(x) + 4 + 3 * nz.fbm(x / 40), -20, W + 20), '#ffe4a8', 0.7)   # sunlit rim

    # ---- rock ledges, seen from the front: a weathered rock under the front edge of each upper
    # tread (the trail steps up onto it); drawn before the trail so the tread covers its top
    LR = dict(P)
    LR.update({'rock_dd': '#6e62ac', 'rock_d': '#9284c6', 'rock_m': '#f2c2aa', 'rock_l': '#fff0dc'})
    for xr, xe, y_a, y_b, rising in ledges_list():
        r2 = random.Random('lg%d' % xr)
        y_up, y_dn = min(y_a, y_b), max(y_a, y_b)
        w = min((xe - xr) * r2.uniform(0.55, 0.9), 76) + 16
        cx = xr + w / 2 - 8 if rising else xr - w / 2 + 8
        stone(s, cx, y_dn + MT_HALF + lip(cx) + 6, w, (y_dn - y_up) + 11, r2, LR, 1, lod=0.6, moss=False, sq=2.8)

    # ---- the trail: warm earth and gravel, the exposed rock of each ledge (nothing laid)
    s.path(band_path(lambda x: ptop(x) - 2, lambda x: pbot(x) + 2, -20, W + 20, 4), '#b88c80', 0.6)
    s.path(band_path(ptop, pbot, -20, W + 20, 4), P['path_m'])
    s.path(band_path(ptop, lambda x: ptop(x) + 10, -20, W + 20, 4), '#b48a86', 0.35)       # bank shade at the back
    s.path(band_path(lambda x: pbot(x) - 12, pbot, -20, W + 20, 4), P['path_l'], 0.7)      # lit front
    s.path(band_path(lambda x: pbot(x) - 1, lambda x: pbot(x) + 4, -20, W + 20, 4), '#b08a86', 0.55)   # edge
    # at each ledge: bare rock where the trail steps up (or a few embedded stones), the riser's
    # cool shade going up (its warm lit face going down) and the step's soft shadow falling left
    patch, patch_l, riser_d, riser_l, shade, speck, moss_ = [], [], [], [], [], [], []
    small = []
    for xr, xe, y_a, y_b, rising in ledges_list():
        r2 = random.Random('lt%d' % xr)
        dy = abs(y_b - y_a)
        lvl = tread(xr + 4) if rising else tread(xr - 4)
        ya, yb = lvl - MT_HALF + 2, lvl + MT_HALF + lip(xr) - 1
        if r2.random() < 0.62:
            w = min((xe - xr) * r2.uniform(0.4, 0.7), 54)
            x0, x1 = (xr - 1, xr + w) if rising else (xr - w, xr + 1)
            n = 9
            pts = []
            for i in range(n):        # an irregular slab of bare rock, its far end ragged
                t = i / (n - 1)
                yy = ya + (yb - ya) * t
                far = x1 - r2.uniform(0, w * 0.35) if rising else x0 + r2.uniform(0, w * 0.35)
                pts.append((far, yy))
            near_ = [(xr + (r2.uniform(-1, 1.5) if rising else r2.uniform(-1.5, 1)), ya + (yb - ya) * t)
                     for t in (1, 0.5, 0)]
            patch.append(smooth_closed(pts + near_, 0.6))
            xm = (x0 + x1) / 2
            patch_l.append(blob(xm + (6 if rising else -2), (ya + yb) / 2 - 3, w * 0.3, (yb - ya) * 0.3, r2, 7, 0.15))
            for _ in range(3):
                speck.append((r2.uniform(x0 + 3, x1 - 3), r2.uniform(ya + 4, yb - 4), r2.uniform(0.8, 1.6)))
            moss_.append((x1 - 3 if rising else x0 + 3, r2.uniform(ya + 2, yb - 4), r2.uniform(4, 8)))
        else:
            for k in range(r2.randint(2, 3)):
                yy = ya + (yb - ya) * (0.25 + 0.5 * k / 2) + r2.uniform(-3, 3)
                small.append((xr + (r2.uniform(4, 14) if rising else -r2.uniform(4, 14)), yy + 5,
                              r2.uniform(14, 24), r2.uniform(7, 11)))
        if rising:
            riser_d.append(smooth_closed([(xr - 2, ya - 1), (xr + 2, ya - 2), (xr + 2.5, yb + 1), (xr - 2, yb + dy * 0.6),
                                          (xr - 3.5, (ya + yb) / 2 + dy * 0.3)], 0.6))
            shade.append(smooth_closed([(xr - 2, ya), (xr - 12 - dy * 0.4, ya + 5), (xr - 14 - dy * 0.5, yb + dy * 0.7),
                                        (xr - 2, yb + dy)], 0.7))
        else:
            riser_l.append(smooth_closed([(xr - 2, ya - 2), (xr + 2, ya - 1), (xr + 3.5, (ya + yb) / 2 + dy * 0.3),
                                          (xr + 2, yb + dy * 0.6), (xr - 2.5, yb + 1)], 0.6))
    s.path(''.join(shade), MT_SHADOW, 0.16)
    s.path(''.join(patch), '#e6c4b2', 0.95)
    s.path(''.join(patch_l), '#f8e0cc', 0.8)
    circles(s, speck, '#a58a9c', 0.5)
    for x, y, bw, bh in small:
        stone(s, x, y, bw, bh, random.Random('es%d%d' % (int(x), int(y))), LR, 1, lod=0.3, moss=False, sq=2.6)
    s.path(''.join(riser_d), '#8a7cc0', 0.8)
    s.path(''.join(riser_l), '#ffdcb8', 0.85)
    s.path(''.join(scallop(x, y, w, 2.6, rng, 8, 0.3) for x, y, w in moss_), P['moss'], 0.85)
    # gravel and pebbles, warm light on the earth
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 40)):
        peb.append((x, rng.uniform(ptop(x) + 6, pbot(x) - 4), rng.uniform(2.5, 6), rng.uniform(1.4, 2.6)))
    ellipses(s, [(a_, b_ + 1, c, d) for a_, b_, c, d in peb], P['path_d'], 0.8)
    ellipses(s, [(a_ - 1, b_, c * 0.7, d * 0.6) for a_, b_, c, d in peb], '#fff0d8', 0.8)
    for x in place_along(rng, 30, W, lambda x: rng.uniform(70, 160)):
        s.ellipse(x, tread(x) + rng.uniform(-4, 8), rng.uniform(20, 50), rng.uniform(2, 4), '#fff6dc', 0.3)
    # overlook shelves and the summit lookout: big flat weathered rocks jutting over the drop
    # (their tops are the front of the walkable band there)
    for a_, b_ in MT_OVERLOOKS + [MT_LOOKOUT]:
        r2 = random.Random('shelf%d' % a_)
        x = a_ - 22
        rocks = []
        while x < b_ + 10:
            w = r2.uniform(46, 74)
            rocks.append((x + w / 2, w))
            x += w * r2.uniform(0.6, 0.8)
        for cx, w in rocks:
            h = r2.uniform(24, 32)
            stone(s, cx, pbot(cx) + h - 17, w, h, r2, LR, 1, lod=0.8, moss=r2.random() < 0.4, sq=4.2)
        s.path(scallop(a_ - 24, pbot(a_ - 24) - 2, 16, 4, r2, 10, 0.3), P['gr_l'], 0.9)

    # ---- props on the bank: pines, weathered boulders, flowering shrubs
    keep_clear = [(MT_SEAT_X - 120, MT_SEAT_X + 70), (MT_GUIDE_X - 60, MT_GUIDE_X + 60)] + \
                 [(x - 50, x + 50) for x in MT_SHRUBS]
    pines = []
    for x in place_along(rng, 60, W - 120, lambda x: rng.uniform(120, 230)):
        if any(a < x < b for a, b in keep_clear) or 1560 < x < 1700 or x > 2050:
            continue   # (the ridge has its own, below)
        r = rng.random()
        yb = ptop(x) - rng.uniform(2, 8)
        if r < 0.32:
            stone(s, x, yb, rng.uniform(40, 70), rng.uniform(24, 40), rng, P, 1, lod=0.8)
        elif r < 0.62:
            pines.append(x)
        else:
            bush(s, x, yb + 2, rng.uniform(40, 70), rng.uniform(22, 34), rng, P, 1,
                 flowers=rng.choice(['#fff4fb', P['bl_l'], '#ffe9a8']))

    def threaded_crag(x, w, h, seed, n_threads=1):
        r3 = random.Random(seed)
        out = crag(s, x, ptop(x) - 2, w, h, r3, P, 1)
        for i in range(n_threads):
            cx, yb, bw, bh = out[min(i, len(out) - 1)]
            x0 = cx - bw * r3.uniform(0.3, 0.1)
            y0 = yb - bh * r3.uniform(0.85, 0.7)
            pts = thread_pts(x0, y0, x0 + bw * r3.uniform(0.15, 0.4), yb - bh * r3.uniform(0.2, 0.05), r3, 6, 5)
            thread(s, pts)
            threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
        return out

    # one veined crag at each overlook (sparse)
    threaded_crag(870, 84, 110, 'crag-o1', 1)
    threaded_crag(1400, 96, 130, 'crag-o2', 1)
    for x in pines:
        pads = wind_pine(s, x, ptop(x) - rng.uniform(4, 12), rng.uniform(140, 220) * (1 - 0.2 * alt(x)), rng, P, lod=0.75)
        for px, py, pw in sorted(pads, key=lambda p: -p[1])[:2]:
            sprigs_out.append([round(px - pw * 0.5, 1), round(py - 2, 1), round(min(1.3, pw / 70), 2)])
    # trailhead: a big windswept pine framing the first screen (clear of the chapter title)
    pads = wind_pine(s, 96, ptop(96) - 4, 350, random.Random('mt-trail-pine3'), P, lod=1.0, lean=-0.42)
    for px, py, pw in sorted(pads, key=lambda p: -p[1])[:3]:
        sprigs_out.append([round(px - pw * 0.5, 1), round(py - 2, 1), round(min(1.4, pw / 70), 2)])
    # the summit crags beside the last ledges (board: big rounded rocks with cyan threads, a pine)
    r3 = random.Random('sc1')
    pillar(s, 1590, ptop(1590) - 38, 104, 100, r3, PM, 1, lod=1.0, shoulder=False)
    r3 = random.Random('sc2')
    cap_at = []
    pillar(s, 1664, ptop(1664) - 38, 92, 150, r3, PM, 1, lod=1.0, shoulder=False,
           cap=lambda px, py: cap_at.append((px, py)))
    tp = thread_pts(1652, ptop(1664) - 160, 1676, ptop(1664) - 98, r3, 6, 4)
    thread(s, tp)
    threads_out.append([[round(px, 1), round(py, 1)] for px, py in tp])
    s.path(scallop(1592, ptop(1590) - 136, 30, 6, r3, 12, 0.3), P['gr_l'], 0.9)
    cx_, cy_ = cap_at[0] if cap_at else (1664, ptop(1664) - 186)
    pads = wind_pine(s, cx_ + 6, cy_ + 8, 190, random.Random('summit-pine3'), P, lod=1.0, lean=-0.8)
    for px, py, pw in sorted(pads, key=lambda p: -p[1])[:3]:
        sprigs_out.append([round(px - pw * 0.5, 1), round(py - 2, 1), round(min(1.4, pw / 70), 2)])
    # flowering shrubs (wild rhododendron): their petals carry the wind (the scene adds them)
    for x in MT_SHRUBS:
        r4 = random.Random('shrub%d' % x)
        yb = ptop(x) - 3
        w, h = r4.uniform(56, 72), r4.uniform(34, 42)
        bush(s, x, yb, w, h, r4, P, 1, flowers=P['bl_m'])
        d = []
        for _ in range(int(w / 3)):
            a = r4.uniform(math.pi * 1.05, math.pi * 1.95)
            rr = r4.uniform(0.3, 0.95)
            d.append((x + math.cos(a) * w * 0.45 * rr, yb - h * 0.5 + math.sin(a) * h * 0.5 * rr, r4.uniform(2, 3.4)))
        flower_dots(s, d, P['bl_l'], '#fff0e4')
        shrubs_out.append({'x': x, 'y': round(yb - h * 0.62, 1), 'r': round(w * 0.4, 1)})
    # the summit: low rocks, flowers, the flat sun-warmed rock to sit on
    for cx, cw, ch in ((1720, 50, 18), (1880, 40, 14), (1994, 58, 24)):
        stone(s, cx, ptop(cx) + 2, cw, ch, random.Random('sumrock%d' % cx), P, 1, lod=0.7)
    # the lip: the trail ends at a weathered rounded rock at the front edge of the massif's top
    lx = MT_SUM_X1
    stone(s, lx + 6, pbot(MT_EDGE_X) + 14, 46, 26, random.Random('lip-rock'), LR, 1, lod=0.8, moss=True, sq=2.6)
    stone(s, lx - 26, pbot(MT_EDGE_X) + 9, 24, 12, random.Random('lip-pebble'), LR, 1, lod=0.4, moss=False, sq=2.4)
    bx = MT_SEAT_X
    by = ptop(bx) - 1
    seat = MT_SEAT
    s.ellipse(bx - 18, by + 2, 66, 6, MT_SHADOW, 0.3)
    r5 = random.Random('seat-rock')
    body = [(bx - 52, by + 3), (bx - 54, by - seat * 0.4), (bx - 46, by - seat - 4), (bx - 10, by - seat - 6.5),
            (bx + 30, by - seat - 6), (bx + 50, by - seat - 3), (bx + 55, by - seat * 0.3), (bx + 50, by + 3)]
    s.path(smooth_closed(body, 0.6), '#9a8cca')
    # its front face catches some warm light on the right; its broad flat top is sun-warmed
    s.path(smooth_closed([(bx + 4, by + 2), (bx + 8, by - seat * 0.6), (bx + 50, by - seat * 0.7), (bx + 53, by - 2),
                          (bx + 46, by + 3)], 0.6), '#e8b2a2', 0.75)
    topf = [(bx - 46, by - seat - 1.5), (bx - 40, by - seat - 5.5), (bx - 8, by - seat - 7), (bx + 30, by - seat - 6.5),
            (bx + 48, by - seat - 3.5), (bx + 44, by - seat - 0.5), (bx, by - seat + 0.5)]
    s.path(smooth_closed(topf, 0.6), '#fbd2a8')
    s.path(smooth_closed([(bx - 4, by - seat - 1), (bx + 4, by - seat - 6.2), (bx + 32, by - seat - 6), (bx + 46, by - seat - 3.4),
                          (bx + 40, by - seat - 0.8)], 0.6), '#ffe6c4', 0.9)
    s.ellipse(bx + 12, by - seat - 3.6, 26, 2.2, '#fff6e2', 0.7)
    s.path(scallop(bx - 40, by - seat - 3, 14, 3.4, r5, 10, 0.3), P['moss'], 0.9)
    s.add('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="#5c5098" stroke-width="1" opacity="0.45"/>' % (
        f(bx - 16), f(by - seat - 4), f(bx - 12), f(by - seat * 0.4), f(bx - 14), f(by + 1)))
    flower_dots(s, [(bx - 58 + r5.uniform(-6, 6), by - r5.uniform(0, 6), r5.uniform(1.6, 2.4)) for _ in range(5)] +
                [(bx + 58 + r5.uniform(-6, 6), by - r5.uniform(0, 6), r5.uniform(1.6, 2.4)) for _ in range(4)],
                '#fff6f0', '#ffd27a')
    # the small blossom tree at the lip, leaning out over the cloud (later: over the ridge)
    r6 = random.Random('guide-tree3')
    gb = ptop(MT_GUIDE_X) - 2
    clusters = blossom_tree(s, MT_GUIDE_X, gb, 128, r6, P, 1, depth=2, lod=0.95, spread=0.85, lean=-0.32, crown=0.95)
    gx = sum(c[0] for c in clusters) / len(clusters)
    gy = sum(c[1] for c in clusters) / len(clusters)
    guide = {'x': round(gx, 1), 'y': round(gy, 1), 'r': round(max(c[2] for c in clusters) * 1.2, 1)}

    # ---- grass blades & flowers along the edges (static; the scene adds swaying tufts)
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 36)):
        bl.append((x, btop(x) + rng.uniform(4, 12), rng.uniform(8, 13), 3))
        bm.append((x + rng.uniform(-6, 6), pbot(x) + rng.uniform(2, 7), rng.uniform(6, 11), 3))
        if x < 640:
            bd.append((x, rng.uniform(668, 735), rng.uniform(16, 28), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.75)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.85)
    s.path(tufts_d(bd, rng), P['gr_d'], 0.9)
    fl_w, fl_p, fl_y = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 44)):
        y = rng.choice([rng.uniform(btop(x) + 6, ptop(x) - 4), pbot(x) + rng.uniform(4, 14)])
        r = rng.random()
        (fl_w if r < 0.45 else fl_p if r < 0.8 else fl_y).append((x, y, rng.uniform(1.4, 2.6)))
    flower_dots(s, fl_w, '#fffaf4', '#ffe9a8')
    flower_dots(s, fl_p, '#ff9cc8', '#ffe6f4')
    flower_dots(s, fl_y, '#ffd27a', '#fff6ec')
    # ---- engine tufts (positions only): back and front edges, skipping the flat rock
    for x in place_along(rng, 40, W - 40, lambda x: rng.uniform(44, 100)):
        if abs(x - MT_SEAT_X) < 64:
            continue
        side = rng.random() < 0.6
        y = ptop(x) - rng.uniform(1, 5) if side else pbot(x) + rng.uniform(1, 4)
        tufts_out.append([round(x), round(y, 1), round(rng.uniform(0.8, 1.25), 2), 0 if side else 1])
    # ---- the ridge (revealed when the cloud clears): low rocks and cushions of flowers near the lip
    # (they stay under the cloud's top), then windswept pines, a veined crag and a flowering shrub
    # further along, and the crest running on into luminous air past the end (the way on: the cliff)
    rp = random.Random('mt-ridge-props')
    for x in place_along(rp, 2090, MT_RIDGE_LOW, lambda v: rp.uniform(90, 160)):
        yb = ptop(x) - rp.uniform(1, 5)
        if rp.random() < 0.55:
            stone(s, x, yb, rp.uniform(30, 52), rp.uniform(14, 26), rp, P, 1, lod=0.7)
        else:
            bush(s, x, yb + 2, rp.uniform(34, 52), rp.uniform(14, 22), rp, P, 1,
                 flowers=rp.choice(['#fff4fb', P['bl_l'], '#ffe9a8']))
    for x, h in ((2870, 220), (3010, 270), (3170, 230)):
        pads = wind_pine(s, x, ptop(x) - 6, h, random.Random('ridge-pine%d' % x), P, lod=0.8, lean=-0.5)
        for px, py, pw in sorted(pads, key=lambda p: -p[1])[:2]:
            sprigs_out.append([round(px - pw * 0.5, 1), round(py - 2, 1), round(min(1.3, pw / 70), 2)])
    r3 = random.Random('ridge-crag')
    out = crag(s, 2790, ptop(2790) - 2, 70, 92, r3, P, 1)
    cx, yb, bw, bh = out[0]
    pts = thread_pts(cx - bw * 0.2, yb - bh * 0.8, cx + bw * 0.1, yb - bh * 0.2, r3, 6, 4)
    thread(s, pts, 0.8)
    threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
    for x in (2700, 2930, 3090):
        stone(s, x, ptop(x) - 2, rp.uniform(40, 60), rp.uniform(22, 30), rp, P, 1, lod=0.8)
    # the crest running on past the end, into the luminous air toward the sun
    s.circle(W + 60, ptop(W) - 20, 260, glow_grad(s, '#fff2e0', 0.5))
    s.rect(W - 260, 200, 260, 330, s.lin([(0, MT_HAZE, 0), (1, '#fff0e2', 0.4)], W - 260, 0, W, 0, user=True))
    return s, threads_out, tufts_out, sprigs_out, shrubs_out, guide


def summit_cloud():
    """The bank of cloud over the far side of the summit (mountain/cloud.svg, MT_CLOUD[2] x MT_CLOUD[3]):
    the scene lays it beyond the lip (world MT_CLOUD[0], MT_CLOUD[1]) until the summit is understood.
    Luminous billows on top a little above the trail's level, high enough to hide the ridge running on
    and its low rocks (the sun is to the right), lavender undersides, a dense soft body that fills down
    past the bottom of the frame. Its left side is soft and lumpy: nothing above the lip's level left
    of the lip, a few billows leaning over the massif's shoulder lower down."""
    X0, Y0, W, H = MT_CLOUD
    lip = MT_SUM_X1 - X0                      # the lip in local px
    s = Svg(W, H)
    rng = random.Random('mt-summit-cloud2')
    # a soft mask: clear left of the lip above its level; a feathered, lumpy left edge lower down
    mk = s.uid('m')
    fade = s.lin([(0, '#fff', 0), (1, '#fff', 1)], lip - 6, 0, lip + 46, 0, user=True)
    puff = s.rad([(0, '#fff', 1), (0.55, '#fff', 0.85), (1, '#fff', 0)])
    parts = ['<rect x="%s" y="0" width="%s" height="%s" fill="%s"/>' % (f(lip - 6), f(W - lip + 6), f(H), fade),
             '<rect x="%s" y="0" width="%s" height="%s" fill="#fff"/>' % (f(lip + 46), f(W - lip - 46), f(H))]
    for y in range(86, H + 60, 38):
        k = min(1.0, (y - 70) / 160)
        rx = rng.uniform(40, 64) * (0.6 + 0.6 * k)
        parts.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"/>' % (
            f(lip + 6 - rng.uniform(0, 34) * k), f(y), f(rx), f(rng.uniform(26, 40)), puff))
    s.defs.append('<mask id="%s" maskUnits="userSpaceOnUse" x="0" y="0" width="%d" height="%d">%s</mask>' % (mk, W, H, ''.join(parts)))
    s.open('mask="url(#%s)"' % mk)
    body = s.lin([(0, '#fbe6dc'), (0.22, '#f2d6dc'), (0.6, '#e2cce4'), (1, '#e8d8ea')], 0, 30, 0, H, user=True)
    pts = [(0, H + 4), (0, 70)]
    x = 0
    while x < W + 40:
        pts.append((x, 34 + 10 * math.sin(x / 70.0) + rng.uniform(-5, 5) + 30 * max(0.0, 1 - abs(x - lip) / 60)))
        x += 40
    pts += [(W + 20, H + 4)]
    s.path(smooth_open(pts) + 'Z', body)
    # billows down the left side and along the top (warmer toward the sun on the right)
    items = [(lip + rng.uniform(-24, 24), y, rng.uniform(80, 130), rng.uniform(18, 30)) for y in range(84, H + 40, 44)]
    billows(s, items, rng, '#fff0e4', '#f4dad8', MT_CLOUD_SH, 0.95, None)
    for row, (y0, y1, rmin, rmax) in enumerate(((40, 66, 16, 26), (96, 150, 20, 34), (180, 260, 24, 40))):
        items = []
        for xx in place_along(rng, lip - 10, W + 40, lambda v: rng.uniform(46, 90)):
            items.append((xx, rng.uniform(y0, y1) + (24 if row == 0 and xx < lip + 60 else 0),
                          rng.uniform(110, 210), rng.uniform(rmin, rmax)))
        billows(s, items, rng, MT_CLOUD_LIT, MT_CLOUD_MID, MT_CLOUD_SH, 0.92 - 0.1 * row, W * 0.8, '#fff6dc')
    s.ellipse(W * 0.7, 56, 300, 26, glow_grad(s, '#fff4dc', 0.55))
    s.close()
    return s


def mountain_fore():
    W = layer_w(MT_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('mt-fore3')
    P = toward(toward(MT_PAL, MT_SHADOW, 0.14), '#c89ad6', 0.08)
    # flowering shrubs and grass at the bottom edge (defocused framing): the trailhead, the climb,
    # and the bottom-left of the summit frame (board: white flowers in the foreground)
    s.open('filter="%s"' % s.blur(3.2, 'b3'))
    for X, w in ((520, 260), (1250, 220), (1560, 300)):
        lx = to_layer(X, 1.25)
        r5 = random.Random('fshrub%d' % X)
        for k in range(5):
            cx = lx + r5.uniform(-w / 2, w / 2)
            cy = 742 - r5.uniform(4, 40)
            rx = r5.uniform(50, 86)
            s.path(scallop(cx, cy, rx, rx * 0.62, r5, 14, 0.16), P['leaf_d'])
            s.path(scallop(cx + 10, cy - rx * 0.2, rx * 0.6, rx * 0.4, r5, 12, 0.18), P['leaf_m'], 0.85)
        dots = [(lx + r5.uniform(-w / 2, w / 2), 742 - r5.uniform(16, 70), r5.uniform(2.6, 5)) for _ in range(int(w / 10))]
        flower_dots(s, dots, '#fff8f2', '#ffd98a')
    s.close()
    # a windswept pine bough dipping in from the top on the climb (framing; clear of the chapter
    # title at the trailhead and of the summit constellation)
    s.open('filter="%s"' % s.blur(2.4, 'b4'))
    lx = to_layer(900, 1.25)
    pts, _ = bend_line(lx + 150, -60, 2.3, 330, rng, bend=0.25, n=7, wob=0.04)
    limb(s, pts, 20, 6, P['trunk'], P['trunk_l'], 1, 0.35)
    for i in (2, 4, 6):
        bx, by = pts[i]
        s.open('transform="translate(%s %s) scale(1.3 0.78) translate(%s %s)"' % (f(bx), f(by + 18), f(-bx), f(-by - 18)))
        pine_pad(s, bx - 10, by + 18, rng.uniform(80, 120), rng, P, 1, 0.8)
        s.close()
    s.close()
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for X in list(range(0, 700, 36)) + list(range(1180, 1700, 40)):
        lx = to_layer(X, 1.25)
        if rng.random() < 0.6:
            items.append((lx + rng.uniform(-30, 30), rng.uniform(716, 740), rng.uniform(28, 56), 6))
    s.path(tufts_d(items, rng), P['gr_d'])
    s.close()
    return s


def build_mountain():
    out = {}
    sky, cosmic = mountain_sky()
    out['sky'] = sky
    out['far'] = mountain_far()
    out['mid'] = mountain_mid()
    out['near'] = mountain_near()
    ground, threads, tufts, sprigs, shrubs, guide = mountain_ground()
    out['ground'] = ground
    out['fore'] = mountain_fore()
    stale = os.path.join(OUT, 'mountain', 'peak.svg')
    if os.path.exists(stale):
        os.remove(stale)
    G = f.__globals__          # f() reads gen-art's own DEC
    G['DEC'] = 1
    summit_cloud().save(os.path.join('mountain', 'cloud.svg'))
    G['DEC'] = 0
    path = []
    for x in range(0, MT_W + 1, 5):
        a, b = ptop(x), pbot(x)
        path.append([x, round((a + b) / 2, 1), round((b - a) / 2, 1)])
    bx = MT_SEAT_X
    sunx_far = MT_SUN[0] + frame_off(0.12)
    # the way the guiding petals would follow: from the blossom tree along the ridge
    descent = [[guide['x'], guide['y']]] + [[x, round(tread(x) - 30, 1)] for x in range(2030, MT_EXIT + 1, 30)]
    layout = {
        'world': 'mountain', 'width': MT_W, 'height': VH,
        'band': [int(ptop(0)), int(pbot(0))],
        'spawn': {'x': MT_SPAWN_X, 'y': round(tread(MT_SPAWN_X))}, 'exit': {'x': MT_EXIT},
        'tint': {'ambient': '#ffe6c8', 'shadow': MT_SHADOW},
        'points': {
            'path': path,
            'summit': {'x0': MT_SUM_X0, 'x1': MT_SUM_X1, 'y': round(tread(1830))},
            'edgeX': MT_EDGE_X,
            'npc': {'x': MT_NPC_X, 'y': round(ptop(MT_NPC_X) + 5, 1)},
            'gusts': list(MT_GUSTS),
            'cloud': {'x': MT_CLOUD[0], 'y': MT_CLOUD[1], 'w': MT_CLOUD[2], 'h': MT_CLOUD[3]},
            # the light leads along the ridge at these heights (a little above the traveller's head), on past the exit
            'lead': [[x, round(tread(x) - 72, 1)] for x in range(MT_EDGE_X, MT_W + 1, 10)],
            'seat': {'x': bx, 'y': round(ptop(bx) - 1, 1), 'seat': MT_SEAT},
            'lookout': {'x': (MT_LOOKOUT[0] + MT_LOOKOUT[1]) // 2,
                        'y': round(pbot((MT_LOOKOUT[0] + MT_LOOKOUT[1]) / 2) - 6, 1)},
            'overlooks': [{'x0': a, 'x1': b, 'y': round(pbot((a + b) / 2) - 8, 1)} for a, b in MT_OVERLOOKS],
            'shrubs': shrubs,
            'guide': guide,
            'descent': descent,
            'threads': threads,
            'tufts': tufts,
            'sprigs': sprigs,
            # far-layer anchors of the river glints (scroll factor 0.12)
            'glints': {'sf': 0.12, 'pts': [[round(sunx_far + 40), 450], [round(sunx_far + 120), 478],
                                           [round(sunx_far + 230), 576]]},
            'sun': {'x': MT_SUN[0], 'y': MT_SUN[1]},
            # the camera's centre while the summit is framed (the layers are composed for it)
            'frameX': MT_FRAME,
        },
        'cosmic': cosmic,
    }
    return out, layout
