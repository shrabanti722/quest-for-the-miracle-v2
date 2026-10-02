# World 4 - Mountain of Echoes (golden hour, board 02 top half).
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_mountain() -> (layers, layout).
#
# One source of truth for the trail: MT_SEGS (slopes, landings and flights of broad
# stone steps) -> tread(x); the band is [tread - 22, tread + 22 + lip(x)] (overlook lips
# jut forward). It is sampled every 5 px and exported as layout.points.path =
# [[x, yCentre, halfDepth], ...]; the scene interpolates those samples linearly, so the
# traveller climbs every painted step.
#
# Composition (board 02): a low sun on the RIGHT (screen ~880, 262), so lit faces point
# right (sun=+1) and long shadows fall left; pale peach / rose sky; layered blue ridges;
# a big snow peak right of the sun; a sea of clouds below with a river glinting under
# the sun; ruined towers and an aqueduct across the gorge (mid layer); broad stone steps
# along a cliff, windswept pines, sparse cyan mineral threads and faint carved spirals in
# the rocks; a stone bench on the summit facing the empty vista. Wind blows from the
# right: pines lean left, ribbons stream left.

MT_W = 4400
MT_HAZE = '#e2c3c9'          # warm rose haze (atmospheric perspective)
MT_BLUE = '#9ea2cc'          # distant ridge blue
MT_LOW = '#ecd2cf'           # the cloud sea far below (also the scene's abyss colour)
MT_SHADOW = '#3a2a40'
MT_SUN = (880, 262)
MT_CYAN = '#7fe6ff'
MT_PAL = {
    'trunk': '#3a2a2c', 'trunk_l': '#d99a5e',
    'leaf_dd': '#1d302c', 'leaf_d': '#2c4638', 'leaf_m': '#4a6541', 'leaf_l': '#8c9650', 'leaf_h': '#f3cf86',
    'bl_dd': '#7a4a5a', 'bl_d': '#a8687a', 'bl_m': '#d898a4', 'bl_l': '#f6c6c4', 'bl_h': '#fff0e0',
    'rock_dd': '#3a3040', 'rock_d': '#6d5d64', 'rock_m': '#a88d7e', 'rock_l': '#f2c894', 'moss': '#8a9150',
    'gr_dd': '#2a3529', 'gr_d': '#4c5735', 'gr_m': '#7d8245', 'gr_l': '#bda95e', 'gr_h': '#f4d48a',
    'path_d': '#7a6052', 'path_m': '#c09c7e', 'path_l': '#f3d2a2',
    'snow': '#fff5ec', 'snow_sh': '#c4b4d6', 'shadow': '#2e2236',
}

# trail: (x0, x1, y0, y1, kind[, run])
MT_SEGS = [
    (0, 520, 616, 598, 'slope'),
    (520, 1280, 598, 478, 'steps', 63),
    (1280, 1580, 478, 472, 'slope'),       # overlook 1
    (1580, 2340, 472, 368, 'steps', 63),
    (2340, 2640, 368, 362, 'slope'),       # overlook 2
    (2640, 3140, 362, 298, 'steps', 62),
    (3140, 3620, 298, 298, 'crown'),       # the summit
    (3620, 4060, 298, 432, 'steps', 62),   # the descent
    (4060, MT_W, 432, 548, 'slope'),
]
MT_RAMP = 16
MT_HALF = 22
MT_OVERLOOKS = [(1340, 1540), (2400, 2600)]
MT_LOOKOUT = (3430, 3560)
MT_BENCH_X = 3300
MT_SUM_X0, MT_SUM_X1 = 3150, 3610
MT_GATE_X = 3612
MT_POLES = [430, 1470, 2050, 2530]
MT_SUMMIT_POLE = 3586
MT_EXIT = 4300


def tread(x):
    """Walking level (the tread under the feet) at world x."""
    for seg in MT_SEGS:
        x0, x1, y0, y1, kind = seg[:5]
        if x < x0 or x > x1:
            continue
        if kind == 'slope':
            return y0 + (y1 - y0) * smoothstep(x0, x1, x)
        if kind == 'crown':
            u = (x - x0) / (x1 - x0)
            return y0 - 5 * math.sin(math.pi * u)
        run = seg[5]
        n = max(1, round((x1 - x0) / run))
        R = (x1 - x0) / n
        u = (x - x0) / R
        k = min(n - 1, int(u))
        frac = (x - x0) - k * R
        lev = k + smoothstep(0, MT_RAMP, frac)
        return y0 + (y1 - y0) * lev / n
    return MT_SEGS[-1][3] if x > MT_W / 2 else MT_SEGS[0][2]


def lip(x):
    """How far the band juts forward (overlooks, the summit lookout)."""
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


def steps_list():
    """Every tread: (xa, xb, level y, rising?) - xa..xb is the flat part after its riser."""
    out = []
    for seg in MT_SEGS:
        x0, x1, y0, y1, kind = seg[:5]
        if kind != 'steps':
            continue
        n = max(1, round((x1 - x0) / seg[5]))
        R = (x1 - x0) / n
        for k in range(n):
            xa = x0 + k * R
            out.append((xa, xa + MT_RAMP, xa + R, y0 + (y1 - y0) * (k + 1) / n, y1 < y0))
    return out


def in_steps(x):
    for seg in MT_SEGS:
        if seg[4] == 'steps' and seg[0] <= x <= seg[1]:
            return True
    return False


def alt(x):
    return max(0.0, min(1.0, (616 - tread(x)) / (616 - 298)))


def face_depth(x):
    """How deep the opaque cliff face reaches below the front edge before it dissolves into air."""
    meadow = 1 - smoothstep(380, 760, x)
    end = smoothstep(4080, 4380, x)
    d = 120 + 30 * math.sin(x / 210.0)
    for a, b in MT_OVERLOOKS + [MT_LOOKOUT]:
        d -= 60 * smoothstep(a - 60, a + 40, x) * (1 - smoothstep(b - 40, b + 60, x))
    full = 760 - pbot(x)
    return full * max(meadow, end) + d * (1 - max(meadow, end))


# ---------------------------------------------------------------- elements
def outcrop(svg, x, base, w, h, rng, P, sun=1, snow=0.0, lod=1.0):
    """Low, wide, rounded rock outcrop with a warm lit face (sun side) and optional snow."""
    svg.ellipse(x - sun * w * 0.12, base + 1, w * 0.6, max(3, h * 0.12), P['shadow'], 0.25)
    pts = []
    n = 10
    ph = rng.uniform(0, 6)
    for i in range(n):
        a = math.pi + i * math.pi / (n - 1)
        k = 1 + 0.12 * math.sin(i * 1.7 + ph)
        yy = base - math.sin(a - math.pi) * h * k * (0.75 + 0.25 * math.sin(a - math.pi) ** 0.3)
        pts.append((x + math.cos(a) * w / 2 * (1 + 0.05 * math.cos(i + ph)), yy))
    pts += [(x + w * 0.5, base + 4), (x - w * 0.5, base + 4)]
    svg.path(smooth_closed(pts, 0.85), P['rock_d'])
    edge = x + sun * w / 2
    svg.path(smooth_closed([(edge - (edge - px) * 0.55, py + 2) for px, py in pts[:n]] +
                           [(edge - (edge - x) * 0.55, base + 2), (edge, base)], 0.85), P['rock_m'])
    svg.path(smooth_closed([(edge - (edge - px) * 0.22, py + h * 0.05) for px, py in pts[1:n - 2]] +
                           [(edge - sun * w * 0.06, base - h * 0.4)], 0.85), P['rock_l'], 0.7)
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
        top = pts[1:n - 1]
        cap = [(px, py - 1) for px, py in top] + [(px + rng.uniform(-2, 2), py + h * 0.16 * snow + 2)
                                                  for px, py in reversed(top)]
        svg.path(smooth_closed(cap, 0.8), P['snow'], min(1.0, 0.6 + 0.4 * snow))
    return pts


def rock_block(cx, yb, bw, bh, rng, n=18, sq=3.2):
    """Outline of a rounded, roughly cubic stone block (superellipse with noise), flat-ish base."""
    pts = []
    ph = rng.uniform(0, 6)
    for i in range(n):
        a = i / n * TAU
        c, sn = math.cos(a), math.sin(a)
        ex = abs(c) ** (2 / sq) * (1 if c >= 0 else -1)
        ey = abs(sn) ** (2 / sq) * (1 if sn >= 0 else -1)
        k = 1 + 0.06 * math.sin(a * 3 + ph) + rng.uniform(-0.03, 0.03)
        y = yb - bh / 2 + ey * bh / 2 * k
        pts.append((cx + ex * bw / 2 * k, min(y, yb + 2)))
    return pts


def crag(svg, x, base, w, h, rng, P, sun=1, lod=1.0, moss=True):
    """Big weathered boulders stacked into a cliff (board: the rocks beside the steps):
    rounded cubic blocks, lit on the sun side, cracks, moss on the tops. Returns the blocks."""
    blocks = []
    y = base
    ww = w
    for i in range(rng.randint(2, 3) if h < 200 else 2):
        bh = h * rng.uniform(0.38, 0.55)
        cx = x + rng.uniform(-0.16, 0.16) * w
        blocks.append((cx, y, ww, bh))
        # a second block beside the lower one breaks the stack's symmetry
        if i == 0 and rng.random() < 0.7:
            sd = rng.choice([-1, 1])
            blocks.append((cx + sd * ww * 0.55, y + 2, ww * 0.6, bh * rng.uniform(0.55, 0.8)))
        y -= bh * rng.uniform(0.82, 0.92)
        ww *= rng.uniform(0.72, 0.9)
    out = []
    for cx, yb, bw, bh in blocks:
        pts = rock_block(cx, yb, bw, bh, rng)
        svg.path(smooth_closed(pts, 0.8), P['rock_d'])
        # sun side: the upper-right of the block is lit; a thin warm rim follows the sunlit edge
        top_y = yb - bh
        lit = [(cx + (px - cx) * 0.86 + sun * bw * 0.06, top_y + (py - top_y) * 0.8 + bh * 0.03) for px, py in pts]
        svg.path(smooth_closed(lit, 0.8), P['rock_m'], 0.9)
        rim = [(px, py) for px, py in pts if (px - cx) * sun > -bw * 0.05 and py < yb - bh * 0.3]
        if len(rim) > 2:
            rim.sort(key=lambda p: math.atan2(p[1] - (yb - bh / 2), (p[0] - cx) * sun))
            inner = [(px - sun * 3.2, py + 3.2) for px, py in reversed(rim)]
            svg.path(smooth_closed(rim + inner, 0.5), P['rock_l'], 0.75)
        # cool shade on the far side and a contact shadow at the base
        svg.path(smooth_closed([(cx - sun * bw * 0.5, yb), (cx - sun * bw * 0.52, yb - bh * 0.55),
                                (cx - sun * bw * 0.36, yb - bh * 0.9), (cx - sun * bw * 0.22, yb - bh * 0.5),
                                (cx - sun * bw * 0.25, yb)], 0.7), '#4a3a52', 0.32)
        svg.path(smooth_closed([(cx - bw * 0.48, yb + 1), (cx + bw * 0.48, yb + 1), (cx + bw * 0.4, yb - 5),
                                (cx - bw * 0.42, yb - 4)], 0.7), P['rock_dd'], 0.4)
        if lod > 0.5:
            d = []
            for _ in range(rng.randint(1, 3)):
                ccx = cx + rng.uniform(-0.32, 0.28) * bw
                y0 = yb - bh * rng.uniform(0.55, 0.95)
                L = bh * rng.uniform(0.25, 0.55)
                bend = rng.uniform(-4, 4)
                d.append('M%s %sQ%s %s %s %s' % (f(ccx), f(y0), f(ccx + bend), f(y0 + L * 0.5), f(ccx + bend * 0.3),
                                                f(y0 + L)))
            svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>'
                    % (''.join(d), P['rock_dd']))
            # speckle texture
            sp = [(cx + rng.uniform(-0.4, 0.4) * bw, yb - rng.uniform(0.1, 0.9) * bh, rng.uniform(0.6, 1.4))
                  for _ in range(int(bw * bh / 500))]
            circles(svg, sp, '#5d4c58', 0.35)
        if moss and 'moss' in P:
            svg.path(scallop(cx + sun * bw * 0.05, yb - bh * 0.98, bw * 0.3, bh * 0.06, rng, 12, 0.35), P['moss'], 0.9)
            svg.path(scallop(cx + sun * bw * 0.12, yb - bh * 1.0, bw * 0.16, bh * 0.035, rng, 10, 0.35), '#c9c46e', 0.7)
        out.append((cx, yb, bw, bh))
    return out


def thread(svg, pts, rng=None, a=1.0):
    """A sparse cyan mineral thread in the rock: a dim glow under a fine bright line."""
    d = smooth_open(pts, 0.8)
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="3.2" stroke-linecap="round" opacity="%.2f"/>'
            % (d, MT_CYAN, 0.1 * a))
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-linecap="round" opacity="%.2f"/>'
            % (d, '#a8f0ff', 0.7 * a))


def thread_pts(x0, y0, x1, y1, rng, n=6, amp=4):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        pts.append((x0 + (x1 - x0) * t + rng.uniform(-amp, amp) * (0 < i < n - 1),
                    y0 + (y1 - y0) * t + rng.uniform(-amp, amp) * 0.6 * (0 < i < n - 1)))
    return pts


def spiral(svg, cx, cy, r, turns=2.6, a=0.55):
    """A faint carved spiral: a dark groove with a lit lower lip (light from the right)."""
    pts = []
    n = int(28 * turns)
    for i in range(n + 1):
        t = i / n
        ang = t * turns * TAU
        rr = r * (0.12 + 0.88 * t)
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr * 0.92))
    d = smooth_open(pts, 0.9)
    svg.add('<path d="%s" fill="none" stroke="#3a2c36" stroke-width="%s" stroke-linecap="round" opacity="%.2f"/>'
            % (d, f(max(1.2, r * 0.09)), a))
    svg.add('<path d="%s" transform="translate(0.9 1)" fill="none" stroke="#f6d3a4" stroke-width="%s" '
            'stroke-linecap="round" opacity="%.2f"/>' % (d, f(max(0.7, r * 0.05)), a * 0.55))


def wind_pine(svg, x, base, h, rng, P, lod=1.0, lean=-0.42, sun=1):
    """Windswept pine: trunk leaning downwind (left), needle tiers streaming left."""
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


def tiny_pines(svg, items, col):
    """Distant windswept pines as one path. items: (x, base, h)."""
    d = []
    for x, base, h in items:
        tx = x - h * 0.2
        d.append('M%s %sL%s %sL%s %sZ' % (f(x - h * 0.03), f(base), f(tx), f(base - h), f(x + h * 0.04), f(base)))
        for t, w in ((0.4, 0.42), (0.62, 0.36), (0.82, 0.28), (0.97, 0.16)):
            cx = x + (tx - x) * t - h * 0.05
            cy = base - h * t
            ww, hh = h * w, h * 0.08
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(cx - ww), f(cy), f(cx), f(cy - hh * 2.2), f(cx + ww * 0.6),
                                                         f(cy), f(cx), f(cy + hh), f(cx - ww), f(cy)))
    svg.path(''.join(d), col)


def fir_pines(svg, items, col, lit=None):
    """Distant upright conifers (board: dark firs on the ledges below). items: (x, base, h)."""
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
        svg.path(''.join(dl), lit, 0.35)


def flat_clouds(svg, items, rng, lit, shade, a=0.85, sun=1):
    """Soft cloud banks: overlapping radial puffs (no hard edges), shaded below, lit on top."""
    gs = puff_grad(svg, shade, a * 0.75)
    gl = puff_grad(svg, lit, a)
    for cx, cy, w, h in items:
        n = max(4, int(w / 45))
        for _ in range(n):
            u = rng.uniform(-1, 1)
            px = cx + u * w / 2
            prof = math.sqrt(max(0.0, 1 - u * u))
            r = h * (0.9 + 1.2 * prof) * rng.uniform(0.8, 1.2)
            svg.ellipse(px - sun * r * 0.2, cy + r * 0.25, r * 2.2, r * 0.9, gs)
            svg.ellipse(px + sun * r * 0.15, cy - r * 0.15 * prof, r * 1.8, r * 0.75, gl)


def mband(svg, x0, x1, y_top_fn, y_bot_fn, fill, op=1.0, step=40):
    xs = list(range(int(x0), int(x1) + step, step))
    up = [(x, y_top_fn(x)) for x in xs]
    dn = [(x, y_bot_fn(x)) for x in reversed(xs)]
    svg.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', fill, op)


def ridge(svg, lw, top_fn, bottom, body, rim, rim_a=0.55, shade=None, step=12, sun_x=None):
    """A backlit ridge: hazy body, a warm rim along the crest (brighter toward the sun),
    and soft cool shade on the slopes that face away from the sun."""
    svg.path(ridge_d(-20, lw + 20, top_fn, bottom, step), body)
    xs = list(range(-20, int(lw) + 40, step))
    if shade:
        # a soft cool band under the crest (depth toward the base)
        svg.path(ridge_d(-20, lw + 20, lambda x: top_fn(x) + 14, bottom, step), shade, 0.18)
    k = (lambda x: 0.45 + 0.55 * max(0.0, 1 - abs(x - sun_x) / 700)) if sun_x is not None else (lambda x: 1.0)
    up = [(x, top_fn(x) - 0.4) for x in xs]
    dn = [(x, top_fn(x) + 2.0 + 2.8 * k(x)) for x in reversed(xs)]
    svg.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', rim, rim_a)


# ==========================================================================
def mountain_sky():
    s = sky_layer(
        [(0, '#7d86c1'), (0.16, '#9a95cc'), (0.3, '#bea3d0'), (0.42, '#e2b1c3'), (0.52, '#f6c3b2'),
         (0.62, '#fed5b0'), (0.74, '#fbd8be'), (0.86, '#f0d0cc'), (1, '#e8cdd2')],
        sun=MT_SUN, sun_r=30, glow_cols=('#fff2cc', '#ffcf8c', '#f6a6a0'),
        clouds=[],
        haze='#f3d2c6', horizon=345,
        rays=[(-1.95, 40, 0.045), (-1.55, 30, 0.05), (-1.2, 40, 0.045), (-2.4, 50, 0.035), (-0.8, 50, 0.035),
              (-2.9, 60, 0.03), (-0.35, 60, 0.03), (0.5, 50, 0.04), (1.1, 40, 0.045), (1.6, 34, 0.05), (2.1, 40, 0.045),
              (2.6, 60, 0.04)],
        seed='mt-sky2', hglow=('#ffe2a6', 560, 64, 0.6))
    # soft cloud masses lit from below by the low sun (board: rose clouds, lavender undersides)
    rng = random.Random('mt-sky-clouds')
    body = puff_grad(s, '#c3a3cc', 0.55)
    body2 = puff_grad(s, '#d9aac4', 0.5)
    rim = puff_grad(s, '#ffd3bd', 0.65)
    rim2 = puff_grad(s, '#ffe6c8', 0.7)
    for cx, cy, w, h in ((180, 60, 520, 40), (560, 120, 420, 28), (90, 190, 300, 26), (760, 40, 300, 22),
                         (1200, 70, 200, 18), (420, 250, 260, 16), (1180, 300, 220, 14), (640, 318, 300, 12)):
        near = max(0.0, 1 - math.hypot(cx - MT_SUN[0], cy - MT_SUN[1]) / 700)
        for _ in range(max(4, int(w / 40))):
            u = rng.uniform(-1, 1)
            px = cx + u * w / 2
            prof = math.sqrt(max(0.0, 1 - u * u))
            r = h * (0.6 + 0.8 * prof) * rng.uniform(0.8, 1.2)
            s.ellipse(px, cy - r * 0.2, r * 2.4, r * 0.9, body if rng.random() < 0.6 else body2)
            s.ellipse(px + r * 0.5, cy + r * 0.35, r * 1.9, r * 0.45, rim2 if near > 0.4 else rim)
    # thin bright streaks lit from below near the sun
    for cx, cy, w in ((760, 214, 260), (1010, 228, 180), (600, 250, 200), (1080, 196, 140)):
        s.ellipse(cx, cy, w, 3.2, '#fff1d6', 0.55)
        s.ellipse(cx + rng.uniform(-20, 20), cy + 4, w * 0.7, 2.2, '#ffd7a8', 0.4)
    return s


def mountain_far():
    sf = 0.12
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-far2')
    nz = Noise('mt-far2-n')
    off = to_layer(3370, sf) - 640           # the far layer offset while the summit is framed
    sunx = MT_SUN[0] + off                    # the sun's x in this layer at the summit
    # 1. the most distant range: very soft, peach-hazed, a saddle under the sun
    r1 = lambda x: 300 - 42 * (0.5 + 0.5 * nz.fbm(x / 160)) ** 1.6 + 26 * math.exp(-((x - sunx) / 180) ** 2)
    ridge(s, lw, r1, VH, '#d8b7c8', '#ffe3c4', 0.6, sun_x=sunx)
    vband(s, lw, 250, 330, '#efcfc8', 0, 0.55)
    # 2. the snow massif right of the sun: a main peak and a long serrated range
    peaks = [(sunx + 250, 150, 230), (sunx + 120, 228, 120), (sunx + 400, 196, 150), (sunx + 520, 236, 120),
             (sunx + 640, 222, 140)]

    def mtn(x):
        y = 360.0
        for px_, py_, w_ in peaks:
            t = abs(x - px_) / w_
            if t < 1.6:
                y = min(y, py_ + (360 - py_) * min(1.0, t ** 0.9) + 1.5 * nz(x / 20 + px_))
        return y + 1.2 * nz.fbm(x / 30 + 80)
    x0m, x1m = sunx - 60, lw + 20
    xs = list(range(int(x0m), int(x1m) + 6, 6))
    top = [(x, mtn(x)) for x in xs]
    body = 'M%s 400L' % f(x0m) + 'L'.join('%s %s' % (f(x), f(y)) for x, y in top) + 'L%s 400Z' % f(x1m)
    s.path(body, '#aaa2cb')
    # faces: each rising run (facing left, toward the sun) gets a warm lit plane; falling runs stay cool
    ys = [y for _, y in top]
    ext = [0]
    for i in range(1, len(ys) - 1):
        if (ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0 and abs(ys[i] - ys[ext[-1]]) > 6:
            ext.append(i)
    ext.append(len(ys) - 1)
    lit, shade = [], []
    for i0, i1 in zip(ext, ext[1:]):
        seg = top[i0:i1 + 1]
        if len(seg) < 3:
            continue
        rising = seg[-1][1] < seg[0][1]
        dep = 40 + 0.5 * abs(seg[-1][1] - seg[0][1])
        if rising:
            px_, py_ = seg[-1]
            under = [(px_ - 8, py_ + dep), (seg[0][0] + 4, seg[0][1] + dep * 0.35)]
            lit.append(smooth_open(seg) + 'L' + smooth_open(under)[1:] + 'Z')
        else:
            px_, py_ = seg[0]
            under = [(seg[-1][0] - 4, seg[-1][1] + dep * 0.35), (px_ + 10, py_ + dep)]
            shade.append(smooth_open(seg) + 'L' + smooth_open(under)[1:] + 'Z')
    s.path(''.join(shade), '#958fc0', 0.5)
    s.path(''.join(lit), '#f2cdbf', 0.8)
    # snow: on the upper slopes, streaks down the couloirs
    capk = lambda y: max(0.0, (300 - y) / 150)
    up = [(x, y - 0.5) for x, y in top]
    dn = [(x, y + (6 + 30 * capk(y)) * (1 if capk(y) > 0 else 0)) for x, y in reversed(top)]
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', '#fff3ea', 0.72)
    streaks = []
    for x in place_along(rng, x0m + 20, x1m - 10, lambda x: rng.uniform(7, 16)):
        y = mtn(x)
        if y > 320:
            continue
        ln = rng.uniform(12, 40) * (1.2 - (y - 150) / 300)
        dx = rng.uniform(-6, 6)
        w = rng.uniform(0.8, 2.0)
        streaks.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y + 3), f(x + dx * 0.5 - w * 0.4), f(y + ln * 0.5),
                                                           f(x + dx), f(y + ln), f(x + dx * 0.5 + w * 0.4), f(y + ln * 0.5),
                                                           f(x + w), f(y + 3)))
    s.path(''.join(streaks), '#fff6ee', 0.45)
    # the sunlit crest glows
    s.path(smooth_open([(x, y - 0.5) for x, y in top]) + 'L' + smooth_open([(x, y + 2.0) for x, y in reversed(top)])[1:] + 'Z',
           '#fff0dc', 0.55)
    s.path(body, s.lin([(0, '#efcfc8', 0), (0.55, '#efcfc8', 0.25), (1, '#efcfc8', 0.85)], 0, 150, 0, 400, user=True))
    # a lower snowy range on the left (far behind the climb)
    r1b = lambda x: 268 + 50 * (0.5 + 0.5 * nz.fbm(x / 120 + 9)) ** 1.2 + 80 * smoothstep(sunx - 400, sunx - 120, x)
    s.open('opacity="0.9"')
    ridge(s, min(lw, sunx - 60), r1b, VH, '#c3b2cf', '#ffe4cc', 0.5)
    s.close()
    vband(s, lw, 290, 360, '#efcfc8', 0, 0.5)
    # 3. layered blue ridges toward the cloud sea
    for k, (base, amp, body_c, sc) in enumerate(((336, 34, '#b4a9cc', 140), (352, 30, '#a3a0c9', 110),
                                                 (370, 26, '#9496c2', 90))):
        fn = lambda x, base=base, amp=amp, k=k, sc=sc: base - amp * (0.5 + 0.5 * nz.fbm(x / sc + 31 * (k + 1))) ** 1.3 \
            + 18 * math.exp(-((x - sunx - 30 * k) / 150) ** 2)
        ridge(s, lw, fn, VH, body_c, '#ffd8b4', 0.45 - k * 0.08, shade='#6f6aa6', sun_x=sunx)
        vband(s, lw, base - 10, base + 40, '#efc9c4', 0, 0.35)
    # 4. the sea of clouds (peach tops, rose-lavender undersides)
    s.rect(0, 372, lw, VH - 372, s.lin([(0, '#f6d4c0'), (0.3, '#efc6bd'), (0.65, '#e2bfc4'), (1, MT_LOW)],
                                       0, 372, 0, VH, user=True))
    s.ellipse(sunx, 392, 420, 40, glow_grad(s, '#ffe7b8', 0.85))
    # the river valley far below: a gap in the clouds under the sun
    # dark lowland hills seen through the gap
    gap = lambda x: math.exp(-((x - (sunx - 60)) / 330) ** 2)
    for k, (yb, col) in enumerate(((430, '#9a8fb6'), (470, '#8a82aa'), (520, '#7b779e'), (590, '#6f6d94'))):
        fn = lambda x, yb=yb, k=k: yb - 22 * (0.5 + 0.5 * nz.fbm(x / (90 + 20 * k) + 70 + 9 * k))
        s.open('opacity="%.2f"' % (0.9 - 0.08 * k))
        ridge(s, lw, fn, VH, col, '#ffcf9e', 0.35, sun_x=sunx)
        s.close()
    # the river: from the horizon under the sun, winding down and left toward the bottom
    riv = [(sunx + 10, 384), (sunx - 30, 400), (sunx + 40, 418), (sunx - 40, 440), (sunx - 150, 462), (sunx - 90, 488),
           (sunx - 220, 520), (sunx - 380, 552), (sunx - 300, 590), (sunx - 470, 630), (sunx - 640, 690), (sunx - 700, 730)]
    for wmul, col, a in ((1.0, '#c5a3a8', 0.7), (0.62, '#ffd59a', 0.95), (0.25, '#fff6dc', 0.95)):
        pts = []
        for i, (x, y) in enumerate(riv):
            t = i / (len(riv) - 1)
            pts.append((x, y, (2 + 22 * t ** 1.4) * wmul))
        L = [(x - w, y) for x, y, w in pts]
        R = [(x + w, y) for x, y, w in pts][::-1]
        s.path(smooth_open(L) + 'L' + smooth_open(R)[1:] + 'Z', col, a)
    s.ellipse(sunx - 40, 440, 140, 22, glow_grad(s, '#ffe9b8', 0.7))
    s.ellipse(sunx - 280, 580, 160, 26, glow_grad(s, '#ffdca4', 0.45))
    # firs on the lowland ridges (dark, hazy)
    items = []
    for x in place_along(rng, 20, lw, lambda x: rng.uniform(10, 34)):
        if rng.random() < 0.5:
            continue
        yb = 470 + rng.uniform(0, 140)
        items.append((x, yb, rng.uniform(8, 16) * (0.7 + (yb - 470) / 300)))
    fir_pines(s, items, '#5d5a80')
    # the clouds: soft billows with peach tops (bright near the sun) and rose-lavender undersides
    def billows(y0, y1, gapk, rmin, rmax, density, seed):
        r6 = random.Random(seed)
        shade, mid_, lit_ = [], [], []
        for x in place_along(r6, -60, lw + 60, lambda x: r6.uniform(18, 40) / density):
            y = r6.uniform(y0, y1)
            if gap(x) * gapk * (1 - (y - y0) / max(1, (y1 - y0) * 1.6)) > 0.35:
                continue
            r = r6.uniform(rmin, rmax) * (0.7 + 0.5 * (y - 360) / 360)
            shade.append((x - 3, y + r * 0.3, r * 2.0, r * 0.55))
            mid_.append((x, y, r * 1.8, r * 0.5))
            sunk = max(0.0, 1 - abs(x - sunx) / 520)
            lit_.append((x + r * 0.15, y - r * 0.2, r * 1.3, r * 0.32, sunk))
        gsh, gmi = puff_grad(s, '#c6a6c2', 0.7), puff_grad(s, '#eccbcb', 0.85)
        gl1, gl2 = puff_grad(s, '#fde6dc', 0.9), puff_grad(s, '#fff0d2', 0.95)
        for x, y, rx, ry in shade:
            s.ellipse(x, y, rx * 1.15, ry * 1.2, gsh)
        for x, y, rx, ry in mid_:
            s.ellipse(x, y, rx * 1.1, ry * 1.15, gmi)
        for x, y, rx, ry, k in lit_:
            s.ellipse(x, y, rx * 1.1, ry * 1.2, gl2 if k >= 0.35 else gl1)
    billows(376, 408, 1.0, 10, 18, 0.6, 'cl-a')
    s.ellipse(sunx, 400, 380, 28, glow_grad(s, '#fff1cf', 0.75))
    billows(470, 560, 1.0, 20, 36, 0.8, 'cl-b')
    billows(600, 700, 0.6, 26, 46, 0.7, 'cl-c')
    vband(s, lw, 680, 720, MT_LOW, 0, 1)
    return s


def tower(svg, x, base, w, h, rng, P, broken=True):
    """A ruined stone tower: tapering shaft, a few dark windows, a broken crown."""
    top = base - h
    k = 0.86
    body = [(x - w / 2, base), (x - w / 2 * k, top + 6), (x - w * 0.3, top), (x - w * 0.12, top + (6 if broken else 0)),
            (x + w * 0.05, top - (4 if not broken else -2)), (x + w * 0.22, top + 3), (x + w / 2 * k, top - 2),
            (x + w / 2, base)]
    svg.path(poly(body), P['rock_d'])
    svg.path(poly([(x + w * 0.1, base), (x + w * 0.1, top + 4), (x + w / 2 * k, top - 2), (x + w / 2, base)]),
             P['rock_m'], 0.9)
    svg.path(poly([(x + w * 0.3, base), (x + w * 0.32, top + 2), (x + w / 2 * k, top - 2), (x + w / 2, base)]),
             P['rock_l'], 0.55)
    if not broken:
        for i in range(4):
            cx = x - w / 2 * k + (i + 0.5) * w * k / 4
            svg.rect(cx - w * 0.07, top - 6, w * 0.14, 6, P['rock_d'])
    d = []
    for i in range(rng.randint(2, 4)):
        wy = top + h * rng.uniform(0.15, 0.7)
        wx = x + rng.uniform(-0.2, 0.15) * w
        d.append(poly([(wx - w * 0.06, wy + h * 0.06), (wx - w * 0.06, wy), (wx, wy - w * 0.08),
                       (wx + w * 0.06, wy), (wx + w * 0.06, wy + h * 0.06)]))
    svg.path(''.join(d), P['rock_dd'], 0.8)


def aqueduct(svg, x0, x1, deck, foot, n, P, rng, broken_at=None):
    """A row of arches: deck at `deck`, piers down to `foot`. broken_at: arch index that fell."""
    span = (x1 - x0) / n
    th = 9
    d, dl = [], []
    for i in range(n):
        if broken_at is not None and i == broken_at:
            continue
        a = x0 + i * span
        b = a + span
        pw = span * 0.18
        r = (span - 2 * pw) / 2
        ay = deck + th + r * 0.2
        pts = [(a, deck), (b, deck), (b, foot), (b - pw, foot), (b - pw, ay + r)]
        for k in range(1, 12):
            ang = k / 12 * math.pi
            pts.append((b - pw - r + math.cos(ang) * r, ay + r - math.sin(ang) * r * 1.1))
        pts += [(a + pw, ay + r), (a + pw, foot), (a, foot)]
        d.append(poly(pts))
        dl.append(poly([(b - pw * 0.45, deck + th), (b, deck + th), (b, foot), (b - pw * 0.45, foot)]))
    svg.path(''.join(d), P['rock_d'])
    svg.path(''.join(dl), P['rock_l'], 0.55)
    svg.rect(x0, deck - 3, x1 - x0, 4, P['rock_l'], 0.5)


def mountain_mid():
    sf = 0.35
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-mid2')
    nz = Noise('mt-mid2-n')
    P = toward(toward(MT_PAL, '#a7a3cb', 0.5), MT_HAZE, 0.2)
    PR = dict(toward(MT_PAL, '#6c6f9c', 0.55))
    PR.update({'rock_d': '#5e5d84', 'rock_m': '#7b7898', 'rock_l': '#b8a0b4', 'rock_dd': '#3e3c60', 'leaf_d': '#3d4a5e'})
    W2 = lambda lx: to_world(lx, sf)
    sunx = MT_SUN[0] + to_layer(3370, sf) - 640

    # the mountain's own shoulders behind the low climb (gone by the overlooks)
    def mtop(lx):
        X = W2(lx)
        hi = tread(min(X, 2400)) - 150 - 70 * (0.5 + 0.5 * nz.fbm(lx / 120)) ** 1.3
        return hi + 420 * smoothstep(1700, 2700, X)
    ridge(s, lw, mtop, VH, P['rock_m'], '#ffd9ae', 0.6, shade=P['rock_dd'], step=10)
    # slopes: green-gold meadow bands and a few dark firs
    items = []
    for lx in place_along(rng, 10, lw, lambda x: rng.uniform(24, 70)):
        y = mtop(lx)
        if y > 560:
            continue
        items.append((lx, y + rng.uniform(16, 60), rng.uniform(14, 26)))
    fir_pines(s, items, P['leaf_d'], '#ffd7a0')
    vband(s, lw, 420, 640, MT_HAZE, 0, 0.25)
    # ruins across the gorge: crags rising from the clouds, towers, an aqueduct
    def crag_rise(x, top, w, col_d=None, col_m=None, col_l=None):
        r7 = random.Random('rise%d' % x)
        pillar(s, x, 730, w, 730 - top, r7, PR, 1, lod=0.8, shoulder=True)
    # group A (seen below overlook 2 and left of the summit view)
    crag_rise(1110, 470, 150, PR['rock_d'], PR['rock_m'], PR['rock_l'])
    crag_rise(1520, 452, 170, PR['rock_d'], PR['rock_m'], PR['rock_l'])
    aqueduct(s, 1180, 1440, 488, 640, 6, PR, rng, broken_at=4)
    tower(s, 1100, 478, 30, 74, rng, PR)
    tower(s, 1528, 462, 36, 96, rng, PR, broken=False)
    tower(s, 1560, 470, 22, 50, rng, PR)
    # group B (right of the summit view, as on the board)
    crag_rise(1990, 430, 200, PR['rock_d'], PR['rock_m'], PR['rock_l'])
    crag_rise(2290, 470, 160, PR['rock_d'], PR['rock_m'], PR['rock_l'])
    aqueduct(s, 2060, 2250, 470, 640, 4, PR, rng)
    tower(s, 1980, 440, 38, 110, rng, PR)
    tower(s, 2020, 446, 26, 70, rng, PR, broken=False)
    tower(s, 2300, 478, 30, 64, rng, PR)
    # pines on the crags
    fir_pines(s, [(1060, 492, 18), (1150, 486, 14), (1470, 476, 16), (1600, 470, 18), (1930, 456, 20),
                  (2060, 460, 14), (2250, 488, 16), (2340, 490, 18)], PR['leaf_d'], '#ffd7a0')
    vband(s, lw, 520, 660, '#e6c4c4', 0, 0.55)
    # cloud sea: bright tops, lavender undersides; veils across the bases of the ruins
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(80, 160)):
        items.append((lx, rng.uniform(560, 610), rng.uniform(260, 420), rng.uniform(18, 30)))
    flat_clouds(s, items, rng, '#fff1e6', '#d4b3c6', 0.9)
    items = []
    for lx in place_along(rng, -100, lw + 100, lambda x: rng.uniform(100, 220)):
        items.append((lx, rng.uniform(630, 690), rng.uniform(300, 460), rng.uniform(20, 32)))
    flat_clouds(s, items, rng, '#fbe4dc', '#cfb2c8', 0.9)
    s.ellipse(sunx, 560, 380, 50, glow_grad(s, '#ffe6b8', 0.5))
    vband(s, lw, 660, 720, MT_LOW, 0, 1)
    return s


def mountain_near():
    sf = 0.7
    lw = layer_w(MT_W, sf)
    s = Svg(lw, VH)
    rng = random.Random('mt-near2')
    nz = Noise('mt-near2-n')
    P = toward(MT_PAL, MT_HAZE, 0.22)
    PL = toward(toward(MT_PAL, '#b9a8c8', 0.3), MT_HAZE, 0.2)
    W2 = lambda lx: to_world(lx, sf)

    # the upper flank behind the low climb (its bottom is hidden by the ground layer)
    def ntop(lx):
        X = W2(lx)
        y = tread(X) - (150 + 90 * (0.5 + 0.5 * nz.fbm(lx / 170)) ** 1.3) * (1 - smoothstep(1200, 2000, X))
        return y + 70 * smoothstep(1500, 2100, X)

    def nbot(lx):
        return min(760, tread(W2(lx)) + 50)
    xmax = to_layer(2300, sf)
    g = s.lin([(0, '#a39a58'), (0.5, '#ae9c5e'), (1, '#b09478')], 0, 0, xmax, 0, user=True)
    mband(s, -20, xmax, ntop, nbot, g, 1, 20)
    mband(s, -20, xmax, lambda lx: ntop(lx) + 10, lambda lx: ntop(lx) + 60, s.lin([(0, '#e8c27a', 0.45), (1, '#e8c27a', 0)]), 1, 20)
    mband(s, -20, xmax, lambda lx: ntop(lx) + 40, nbot, s.lin([(0, '#4a4a3a', 0), (1, '#4a4a3a', 0.4)]), 1, 20)
    mband(s, -20, xmax, ntop, lambda lx: ntop(lx) + 7 + 4 * nz.fbm(lx / 30), '#ffd9a2', 0.55, 20)
    for lx in place_along(rng, 30, xmax - 60, lambda x: rng.uniform(140, 260)):
        outcrop(s, lx, ntop(lx) + rng.uniform(30, 60), rng.uniform(60, 120), rng.uniform(22, 40), rng, P, 1, lod=0.7)
    for lx in place_along(rng, 0, xmax - 60, lambda x: rng.uniform(120, 260)):
        wind_pine(s, lx, ntop(lx) + rng.uniform(24, 48), rng.uniform(64, 110), rng, P, lod=0.5)
    # pinnacles rising from the clouds below the trail (kept out of the view windows)
    windows = [(950, 1780), (2060, 2840), (2950, 4400)]
    for lx in place_along(rng, 60, lw, lambda x: rng.uniform(220, 380)):
        X = W2(lx)
        if X < 700 or any(a < X < b for a, b in windows):
            continue
        top = tread(X) + rng.uniform(150, 220)
        w = rng.uniform(60, 100)
        spire_rock(s, lx, 780, w, 780 - top, rng, PL,
                   pine=(lambda px, py: wind_pine(s, px, py, rng.uniform(34, 54), rng, PL, lod=0.4)))
    flat_clouds(s, [(lx, rng.uniform(665, 710), rng.uniform(240, 380), rng.uniform(16, 24))
                    for lx in place_along(rng, 0, lw, lambda x: rng.uniform(200, 340))], rng, '#fff0e6', '#d6b6c8', 0.8)
    vband(s, lw, 670, 721, MT_LOW, 0, 1)
    return s


def spire_rock(svg, x, base, w, h, rng, P, sun=1, pine=None):
    """Tapering rock pinnacle seen below the ledges, lit on the sun side."""
    top = base - h
    lean = rng.uniform(-0.06, 0.06) * h
    L, R = [], []
    n = 7
    for i in range(n):
        t = i / (n - 1)
        wt = w / 2 * (1 - 0.7 * t ** 1.2) * (1 + 0.08 * math.sin(t * 9 + x))
        cx = x + lean * t
        yy = base - t * h
        L.append((cx - wt, yy))
        R.append((cx + wt * (0.9 + 0.1 * math.cos(t * 7)), yy))
    tip = [(x + lean - w * 0.12, top - h * 0.01), (x + lean + w * 0.1, top + h * 0.02)]
    svg.path(smooth_closed(L + tip + R[::-1], 0.8), P['rock_d'])
    lit = [(px, py) for px, py in R] + [tip[1]] + [((px + R[i][0] * 1.4) / 2.4, py) for i, (px, py) in
                                                   reversed(list(enumerate(L)))]
    svg.path(smooth_closed(lit, 0.8), P['rock_m'])
    svg.path(smooth_closed([(px - w * 0.04, py) for px, py in R[2:]] + [tip[1], (x + lean * 0.8, top + h * 0.3)], 0.8),
             P['rock_l'], 0.45)
    if pine:
        pine(x + lean, top + 4)


def mountain_ground():
    W = MT_W
    s = Svg(W, VH)
    rng = random.Random('mt-ground2')
    nz = Noise('mt-ground2-n')
    P = MT_PAL
    threads_out = []
    tufts_out = []

    def band_path(top_fn, bot_fn, x0=-20, x1=W + 20, step=10):
        xx = list(range(int(x0), int(x1) + step, step))
        up = [(x, top_fn(x)) for x in xx]
        dn = [(x, bot_fn(x)) for x in reversed(xx)]
        return 'M' + 'L'.join('%s %s' % (f(x), f(y)) for x, y in up + dn) + 'Z'

    def btop(x):
        """Top of the bank behind the trail (low on the summit so the crest is skyline)."""
        hgt = 34 + 60 * (0.5 + 0.5 * nz.fbm(x / 190)) * (0.6 + 0.6 * smoothstep(700, 1600, x))
        hgt *= 1 - 0.75 * smoothstep(3150, 3260, x) * (1 - smoothstep(3900, 4150, x))
        return ptop(x) - hgt

    fd = lambda x: pbot(x) + face_depth(x)
    # ---- the cliff face below the trail: warm stone, lit from the right, dissolving into air
    N = 8
    mx0, mx1 = -40, W + 40
    mask = ['<mask id="facefade" maskUnits="userSpaceOnUse" x="-40" y="0" width="%d" height="%d">' % (W + 80, VH)]
    mask.append('<rect x="-40" y="0" width="%d" height="%d" fill="#fff"/>' % (mx0 + 40, VH))
    mask.append('<rect x="%d" y="0" width="%d" height="%d" fill="#fff"/>' % (mx1, W + 40 - mx1, VH))
    mask.append('<path d="%s" fill="#fff"/>' % band_path(lambda x: 0, lambda x: pbot(x) + face_depth(x) * 0.45,
                                                          mx0, mx1, 20))
    for m_ in range(1, N + 1):
        a_ = 1.0 / (N - m_ + 1)
        kk = 0.45 + 0.55 * (N - m_ + 1) / N
        mask.append('<path d="%s" fill="#fff" fill-opacity="%.3f"/>' % (
            band_path(lambda x, kk=kk: pbot(x) + face_depth(x) * 0.45 - 1,
                      lambda x, kk=kk: pbot(x) + face_depth(x) * kk, mx0, mx1, 20), a_))
    mask.append('</mask>')
    s.defs.append(''.join(mask))
    s.open('mask="url(#facefade)"')
    s.path(band_path(lambda x: pbot(x) - 4, fd), s.lin([(0, '#9b8076'), (0.35, '#7d6670'), (1, '#5f566e')],
                                                       0, 300, 0, 720, user=True))
    # the face is built of big weathered blocks (as on the board): rounded, lit on the right
    blk_d, blk_m, blk_l, blk_s = [], [], [], []
    for x in place_along(rng, 540, 4320, lambda x: rng.uniform(40, 80)):
        top = pbot(x) + 4
        dep = face_depth(x) * 0.8
        y = top
        row = 0
        while y < top + dep:
            bh = rng.uniform(26, 60)
            bw = rng.uniform(50, 110)
            cx = x + rng.uniform(-10, 10) + (row % 2) * 14
            pts = rock_block(cx, y + bh, bw, bh, rng, 14, 2.8)
            blk_d.append(smooth_closed(pts, 0.8))
            lit = [(px + bw * 0.08 + (px - cx) * -0.15, py + 2 + (py - (y + bh / 2)) * -0.15) for px, py in pts]
            (blk_m if rng.random() < 0.7 else blk_l).append(smooth_closed(lit, 0.8))
            blk_s.append(smooth_closed([(cx - bw * 0.46, y + bh), (cx - bw * 0.5, y + bh * 0.4), (cx - bw * 0.32, y + bh * 0.15),
                                        (cx - bw * 0.26, y + bh * 0.7)], 0.7))
            y += bh * rng.uniform(0.8, 1.0)
            row += 1
    s.path(''.join(blk_d), '#5f4e5c', 0.75)
    s.path(''.join(blk_m), '#94796f', 0.5)
    s.path(''.join(blk_l), '#c39577', 0.45)
    s.path(''.join(blk_s), '#3a2c44', 0.25)
    # moss and small plants clinging to ledges on the face
    ledges = []
    for x in place_along(rng, 600, 4250, lambda x: rng.uniform(70, 160)):
        y = pbot(x) + face_depth(x) * rng.uniform(0.15, 0.45)
        ledges.append((x, y, rng.uniform(14, 34)))
    s.path(''.join('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y), f(x), f(y - 6), f(x + w), f(y), f(x), f(y + 3),
                                                       f(x - w), f(y)) for x, y, w in ledges), '#7f8a48', 0.85)
    s.close()
    # warm mist pooling against the bottom of the face
    puff = glow_grad(s, '#fbe3da', 0.75)
    for x in place_along(rng, 560, 4300, lambda x: rng.uniform(60, 170)):
        y = pbot(x) + face_depth(x) * rng.uniform(0.7, 1.0)
        s.ellipse(x, y, rng.uniform(80, 170), rng.uniform(18, 34), puff)

    # ---- the meadow at the base (bottom-left), golden and green
    s.defs.append('<mask id="meadowfade" maskUnits="userSpaceOnUse" x="-40" y="0" width="1100" height="%d">'
                  '<rect x="-40" y="0" width="1100" height="%d" fill="url(#meadowfadeg)"/></mask>'
                  '<linearGradient id="meadowfadeg" gradientUnits="userSpaceOnUse" x1="560" y1="0" x2="900" y2="0">'
                  '<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' % (VH, VH))
    s.open('mask="url(#meadowfade)"')
    s.path(band_path(lambda x: pbot(x) - 2, lambda x: 724, -20, 1000), s.lin(
        [(0, '#958c4c'), (0.25, '#757540'), (0.7, '#4e5536'), (1, '#353a2c')], 0, 600, 0, 720, user=True))
    s.close()
    for x in place_along(rng, -40, 760, lambda x: rng.uniform(80, 160)):
        s.ellipse(x, rng.uniform(650, 690), rng.uniform(60, 120), rng.uniform(6, 12), glow_grad(s, '#ffd98e', 0.35))

    # ---- the bank behind the trail
    GR = [(0, '#8c8a4c'), (900, '#8a8650'), (1800, '#968a62'), (2700, '#a28f74'), (3300, '#a99079'),
          (4000, '#9a8a64'), (W, '#7f8048')]
    g_bank = s.lin([(x / W, c) for x, c in GR], 0, 0, W, 0, user=True)
    s.path(band_path(btop, lambda x: ptop(x) + 6), g_bank)
    s.path(band_path(lambda x: btop(x) + 10, lambda x: ptop(x) + 6), s.lin([(0, '#3a3a34', 0), (1, '#3a3a34', 0.3)]))
    s.path(band_path(btop, lambda x: btop(x) + 6 + 4 * nz.fbm(x / 40)), '#ffd9a0', 0.55)   # sunlit rim

    # ---- the trail: warm stone; flagstones on the level stretches, broad slab steps on the flights
    s.path(band_path(lambda x: ptop(x) - 2, lambda x: pbot(x) + 2, step=4), '#6f5856', 0.7)
    s.path(band_path(ptop, pbot, step=4), s.lin([(0, '#8f7166'), (0.3, '#9e7d6c'), (1, '#8d6e62')]))
    # the slab thickness under the front edge (gives the stepped silhouette its body)
    s.path(band_path(lambda x: pbot(x) - 1, lambda x: pbot(x) + 7, step=4), '#6c5354', 0.9)
    s.path(band_path(lambda x: pbot(x) + 5, lambda x: pbot(x) + 8, step=4), '#3f3140', 0.35)

    def slab(x0, x1, ya, yb, rng, shrink=1.6):
        """An irregular, slightly rounded stone between x0..x1 (back edge ya, front edge yb)."""
        j = lambda: rng.uniform(-1.2, 1.2)
        q = [(x0 + shrink + j(), ya + shrink), ((x0 + x1) / 2 + j(), ya + shrink * 0.6 + j() * 0.4),
             (x1 - shrink + j(), ya + shrink), (x1 - shrink * 0.6, (ya + yb) / 2 + j()),
             (x1 - shrink + j(), yb - shrink), ((x0 + x1) / 2 + j(), yb - shrink * 0.7),
             (x0 + shrink + j(), yb - shrink), (x0 + shrink * 0.5, (ya + yb) / 2 + j())]
        return smooth_closed(q, 0.55)
    STONE = ['#c99f7a', '#bf9574', '#d2a985', '#b98f72', '#cda27c', '#c4a088', '#d8b08a']
    by_col = {c: [] for c in STONE}
    lit_edges, shade_back, cracks, noses = [], [], [], []
    # level stretches: flagstones in two staggered rows
    x = 0.0
    while x < W:
        L = rng.uniform(30, 64)
        if not in_steps(x + L / 2) and not in_steps(x):
            for row in range(2):
                a0, a1 = row / 2, (row + 1) / 2
                off = (L * 0.45) if row else 0
                xa, xb = x + off - (L * 0.45 if row else 0), x + L
                xa = max(x - L * 0.4, xa)
                ya = ptop(x + L / 2) + (pbot(x + L / 2) - ptop(x + L / 2)) * a0
                yb = ptop(x + L / 2) + (pbot(x + L / 2) - ptop(x + L / 2)) * a1
                by_col[rng.choice(STONE)].append(slab(xa, xb, ya, yb, rng))
        x += L
    # flights: each tread is a few big slabs, its front nose lit, the riser a thin shaded face
    for xr, xa, xb, yl, rising in steps_list():
        edge = xr + MT_RAMP * 0.5            # where the step edge reads
        x0 = edge if rising else xr
        x1 = xb if rising else xb + MT_RAMP * 0.5
        ya = yl - MT_HALF
        yb = yl + MT_HALF + lip(xa)
        # one or two broad stones per tread (the joint runs across the trail at a slant)
        if rng.random() < 0.55:
            sx = x0 + (x1 - x0) * rng.uniform(0.38, 0.62)
            by_col[rng.choice(STONE)].append(slab(x0, sx + 3, ya, yb, rng, 1.2))
            by_col[rng.choice(STONE)].append(slab(sx - 3, x1, ya, yb, rng, 1.2))
        else:
            by_col[rng.choice(STONE)].append(slab(x0, x1, ya, yb, rng, 1.2))
        # sunlit right part of the stone
        lit_edges.append(smooth_closed([(x0 + (x1 - x0) * 0.55, ya + 3), (x1 - 3, ya + 3), (x1 - 2, yb - 3),
                                        (x0 + (x1 - x0) * 0.62, yb - 3)], 0.5))
        # the nose of the tread catches the low sun
        noses.append(smooth_closed([(x0 + 2, yb - 3.2), (x1 - 2, yb - 3.2), (x1 - 1, yb - 0.8), (x0 + 1, yb - 0.6)], 0.5))
        # the bank's shadow along the back of each tread
        shade_back.append(poly([(x0, ya), (x1, ya), (x1, ya + 6), (x0, ya + 7)]))
        # the riser: a thin vertical face (shaded when it faces left, lit when it faces right)
        y_lo = tread(xr - 1)
        rx = edge
        if rising:
            cracks.append(('d', poly([(rx - 3, y_lo - MT_HALF), (rx + 1.5, yl - MT_HALF), (rx + 1.5, yl + MT_HALF + lip(xa)),
                                      (rx - 3, y_lo + MT_HALF + lip(xr))])))
        else:
            cracks.append(('l', poly([(rx - 1.5, y_lo - MT_HALF), (rx + 3, yl - MT_HALF), (rx + 3, yl + MT_HALF + lip(xa)),
                                      (rx - 1.5, y_lo + MT_HALF + lip(xr))])))
    for c, items in by_col.items():
        s.path(''.join(items), c, 0.96)
    s.path(''.join(shade_back), '#5d4656', 0.22)
    s.path(''.join(d for k, d in cracks if k == 'd'), '#5c4552', 0.75)
    s.path(''.join(d for k, d in cracks if k == 'l'), '#ffd7a2', 0.75)
    s.path(''.join(lit_edges), '#ffd9a6', 0.32)
    s.path(''.join(noses), '#fff0cf', 0.6)
    # fine cracks and lichen dots on the stone
    d = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(26, 70)):
        y = tread(x) + rng.uniform(-14, 14)
        ln = rng.uniform(4, 12)
        d.append('M%s %sL%s %sL%s %s' % (f(x), f(y), f(x + ln * 0.5), f(y + rng.uniform(-2, 2)), f(x + ln), f(y + rng.uniform(-3, 3))))
    s.add('<path d="%s" fill="none" stroke="#7a5e58" stroke-width="0.8" opacity="0.45"/>' % ''.join(d))
    lich = [(x, tread(x) + rng.uniform(-16, 16), rng.uniform(0.8, 1.8)) for x in place_along(rng, 0, W, lambda x: rng.uniform(10, 30))]
    circles(s, lich, '#a9a866', 0.5)
    # warm light pooling on the stone, moss in the back corners
    for x in place_along(rng, 30, W, lambda x: rng.uniform(80, 180)):
        s.ellipse(x, tread(x) + rng.uniform(-4, 8), rng.uniform(20, 50), rng.uniform(2, 4), '#fff0d0', 0.2)
    moss = []
    for xr, xa, xb, yl, rising in steps_list():
        if rng.random() < 0.6:
            mx = (xr + MT_RAMP * 0.5 + 3) if rising else (xb - 8)
            moss.append((mx, yl - MT_HALF + rng.uniform(1, 5), rng.uniform(5, 11)))
    s.path(''.join('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - w), f(y + 2), f(x), f(y - 3), f(x + w), f(y + 2), f(x),
                                                       f(y + 4), f(x - w), f(y + 2)) for x, y, w in moss), P['moss'], 0.8)

    # ---- overlook lips: a few squared stones along the front edge (a low parapet)
    for a, b in MT_OVERLOOKS + [MT_LOOKOUT]:
        r2 = random.Random('lip%d' % a)
        x = a + 20
        while x < b - 10:
            w = r2.uniform(16, 26)
            yb = pbot(x + w / 2) + 3
            h = r2.uniform(7, 11)
            s.path(smooth_closed([(x, yb), (x + w, yb), (x + w - 1, yb - h), (x + 1, yb - h - 1)], 0.4), '#8d7266')
            s.path(smooth_closed([(x + w * 0.45, yb), (x + w, yb), (x + w - 1, yb - h), (x + w * 0.45, yb - h)], 0.4),
                   '#d4ad86', 0.9)
            s.rect(x + 1, yb - h - 1.5, w - 2, 2, '#ffe0b0', 0.7)
            x += w + r2.uniform(14, 40)

    # ---- props on the bank: crags, outcrops, pines, flowers
    avoid = [(MT_BENCH_X - 120, MT_SUMMIT_POLE + 40)] + [(p - 50, p + 50) for p in MT_POLES]
    pines = []
    for x in place_along(rng, 40, W - 120, lambda x: rng.uniform(140, 260)):
        if any(a < x < b for a, b in avoid) or 2840 < x < 3160:
            continue
        r = rng.random()
        yb = ptop(x) - rng.uniform(2, 10)
        if r < 0.35:
            boulder(s, x, yb, rng.uniform(36, 66), rng.uniform(22, 38), rng, P, 1, moss=True)
        elif r < 0.6:
            outcrop(s, x, yb, rng.uniform(70, 130), rng.uniform(26, 46), rng, P, 1)
        elif r < 0.82:
            pines.append(x)
        else:
            bush(s, x, yb, rng.uniform(40, 70), rng.uniform(22, 34), rng, P, 1, flowers='#fff4e2')

    def threaded_crag(x, w, h, seed, n_threads=1, spiral_at=None):
        r3 = random.Random(seed)
        out = crag(s, x, ptop(x) - 2, w, h, r3, P, 1)
        for i in range(n_threads):
            cx, yb, bw, bh = out[min(i, len(out) - 1)]
            x0 = cx - bw * r3.uniform(0.3, 0.1)
            y0 = yb - bh * r3.uniform(0.85, 0.7)
            pts = thread_pts(x0, y0, x0 + bw * r3.uniform(0.15, 0.4), yb - bh * r3.uniform(0.2, 0.05), r3, 6, 5)
            thread(s, pts)
            threads_out.append([[round(px, 1), round(py, 1)] for px, py in pts])
        if spiral_at is not None:
            cx, yb, bw, bh = out[spiral_at]
            spiral(s, cx - bw * 0.12, yb - bh * 0.5, min(bw, bh) * 0.22)
        return out

    # overlook 1 and 2: one veined crag each (sparse)
    threaded_crag(1400, 90, 120, 'crag-o1', 1)
    threaded_crag(2470, 100, 140, 'crag-o2', 1, spiral_at=0)
    for x in pines:
        wind_pine(s, x, ptop(x) - rng.uniform(4, 16), rng.uniform(140, 230) * (1 - 0.25 * alt(x)), rng, P, lod=0.75)
    # trailhead: a big windswept pine framing the first screen
    wind_pine(s, 120, ptop(120) - 4, 330, random.Random('mt-trail-pine2'), P, lod=1.0, lean=-0.5)
    # the summit cliffs (board: big blocky rocks with cyan threads and spirals, a windswept pine)
    for x, w, h, seed, nt, sp in ((2860, 140, 190, 'sc1', 0, None), (2985, 170, 250, 'sc2', 1, 1),
                                  (3100, 120, 150, 'sc3', 1, 0)):
        threaded_crag(x, w, h, seed, nt, sp)
    wind_pine(s, 3060, ptop(3100) - 136, 210, random.Random('summit-pine'), P, lod=1.0, lean=-0.8)
    # the summit plateau: low rocks, grass, the bench, the lookout lip, the ribbon pole
    for cx, cw, ch in ((3200, 70, 22), (3420, 60, 18), (3700, 110, 30)):
        outcrop(s, cx, ptop(cx) + 2, cw, ch, random.Random('sumrock%d' % cx), P, 1)
    sr = random.Random('bench-rock')
    out = crag(s, 3236, ptop(3236) - 2, 54, 52, sr, P, 1)
    spiral(s, 3230, ptop(3236) - 28, 9, 2.3, 0.5)
    tp = thread_pts(3218, ptop(3236) - 46, 3252, ptop(3236) - 10, sr, 5, 4)
    thread(s, tp)
    threads_out.append([[round(px, 1), round(py, 1)] for px, py in tp])
    # the bench: a weathered slab on two stone legs, set just behind the trail, facing the vista
    bx = MT_BENCH_X
    by = ptop(bx) - 1
    seat = 15
    s.ellipse(bx - 22, by + 1, 62, 5, P['shadow'], 0.4)
    for lx in (bx - 32, bx + 28):
        s.path(smooth_closed([(lx - 8, by + 1), (lx + 8, by + 1), (lx + 7, by - seat + 5), (lx - 7, by - seat + 5)], 0.3),
               '#5e4a4c')
        s.path(smooth_closed([(lx + 1, by + 1), (lx + 8, by + 1), (lx + 7, by - seat + 5), (lx + 1, by - seat + 5)], 0.3),
               '#b88e72')
    # slab: front face, then the sunlit top
    s.path(smooth_closed([(bx - 50, by - seat + 6), (bx + 48, by - seat + 6), (bx + 50, by - seat - 1),
                          (bx - 49, by - seat - 1.5)], 0.3), '#6e5658')
    s.path(smooth_closed([(bx - 49, by - seat - 1), (bx + 50, by - seat - 1), (bx + 46, by - seat - 5.5),
                          (bx - 45, by - seat - 6)], 0.3), '#d7ae86')
    s.path(smooth_closed([(bx + 4, by - seat - 1.5), (bx + 49, by - seat - 1.5), (bx + 45, by - seat - 5),
                          (bx + 6, by - seat - 5.5)], 0.3), '#f6d3a0', 0.85)
    s.rect(bx + 10, by - seat - 1.6, 38, 1.2, '#fff2d2', 0.8)
    s.add('<path d="M%s %sL%s %s" stroke="#4e3c42" stroke-width="0.9" opacity="0.5"/>' % (
        f(bx - 12), f(by - seat - 5), f(bx - 9), f(by - seat + 5)))
    # ---- ribbon poles (the scene ties ribbons to the tips)
    anchors = []

    def pole(x, h, base_rocks=True):
        yb = ptop(x) - 2
        if base_rocks:
            r4 = random.Random('pole%d' % x)
            for i in range(3):
                ww = 22 - i * 5
                yy = yb - i * 5
                s.path(blob(x + r4.uniform(-2, 2), yy - 2, ww / 2, 3.5, r4, 7, 0.1), '#6f5d5e')
                s.path(blob(x + 2, yy - 3.5, ww / 3, 2, r4, 6, 0.1), '#e2b98e', 0.8)
            yb -= 13
        s.add('<path d="M%s %sL%s %s" stroke="#4e3b33" stroke-width="2.4" stroke-linecap="round"/>' %
              (f(x), f(yb), f(x + 1), f(yb - h)))
        s.add('<path d="M%s %sL%s %s" stroke="#d9a670" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>' %
              (f(x + 0.8), f(yb - 2), f(x + 1.6), f(yb - h + 2)))
        return (x + 1, yb - h + 2)
    for x in MT_POLES:
        anchors.append(pole(x, 44))
    summit_anchor = pole(MT_SUMMIT_POLE, 58)
    # ---- grass blades & flowers along the edges (static; the scene adds swaying tufts)
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 40)):
        bl.append((x, btop(x) + rng.uniform(4, 12), rng.uniform(8, 13), 3))
        bm.append((x + rng.uniform(-6, 6), pbot(x) + rng.uniform(2, 6), rng.uniform(6, 11), 3))
        if x < 760:
            bd.append((x, rng.uniform(672, 735), rng.uniform(16, 30), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.75)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bd, rng), P['gr_dd'], 0.9)
    fl_w, fl_y = [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 50)):
        y = rng.choice([rng.uniform(btop(x) + 6, ptop(x) - 4), pbot(x) + rng.uniform(4, 12)])
        (fl_w if rng.random() < 0.65 else fl_y).append((x, y, rng.uniform(1.4, 2.4)))
    flower_dots(s, fl_w, '#fff6ec', '#ffd27a')
    flower_dots(s, fl_y, '#ffd27a', '#fff6ec')
    # ---- engine tufts (positions only): back edge and front edge, skipping the bench
    for x in place_along(rng, 40, W - 40, lambda x: rng.uniform(46, 110)):
        if abs(x - MT_BENCH_X) < 60:
            continue
        side = rng.random() < 0.6
        y = ptop(x) - rng.uniform(1, 5) if side else pbot(x) + rng.uniform(1, 4)
        tufts_out.append([round(x), round(y, 1), round(rng.uniform(0.8, 1.25), 2), 0 if side else 1])
    # ---- the descent: valley mist swallowing the trail
    mist = glow_grad(s, '#f2e6ee', 0.8)
    for x, y, rx, ry in ((4180, 520, 260, 140), (4320, 480, 300, 180), (4420, 560, 300, 200)):
        s.ellipse(x, y, rx, ry, mist)
    s.circle(4420, 520, 360, glow_grad(s, '#f8f2fa', 0.85))
    return s, anchors, summit_anchor, threads_out, tufts_out


def mountain_fore():
    W = layer_w(MT_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('mt-fore2')
    P = toward(toward(MT_PAL, MT_SHADOW, 0.45), '#3a2c3a', 0.2)
    # a windswept pine bough dipping in at the start (framing only)
    s.open('filter="%s"' % s.blur(2.6))
    pts, _ = bend_line(-40, -40, 2.0, 320, rng, bend=0.2, n=7, wob=0.04)
    limb(s, pts, 22, 6, P['trunk'], P['trunk_l'], 1, 0.3)
    for i in (2, 4, 6):
        bx, by = pts[i]
        s.open('transform="translate(%s %s) scale(1.3 0.8) translate(%s %s)"' % (f(bx), f(by + 20), f(-bx), f(-by - 20)))
        pine_pad(s, bx, by + 20, rng.uniform(90, 130), rng, P, 1, 0.8)
        s.close()
    s.close()
    # dark flowering shrubs at the bottom edge (board: the defocused foreground bottom-left)
    s.open('filter="%s" opacity="0.85"' % s.blur(4.0, 'b3'))
    for X, w in ((260, 300), (4250, 300)):
        lx = to_layer(X, 1.25)
        r5 = random.Random('shrub%d' % X)
        for k in range(5):
            cx = lx + r5.uniform(-w / 2, w / 2)
            cy = 740 - r5.uniform(10, 60)
            rx = r5.uniform(50, 90)
            s.path(scallop(cx, cy, rx, rx * 0.7, r5, 14, 0.16), P['leaf_dd'])
            s.path(scallop(cx + 10, cy - rx * 0.2, rx * 0.6, rx * 0.4, r5, 12, 0.18), P['leaf_d'], 0.8)
        dots = [(lx + r5.uniform(-w / 2, w / 2), 740 - r5.uniform(20, 90), r5.uniform(2.5, 5)) for _ in range(int(w / 12))]
        flower_dots(s, dots, '#f6ecdf', '#e8c070')
    s.close()
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for X in list(range(0, 800, 40)):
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
    ground, anchors, summit_anchor, threads, tufts = mountain_ground()
    out['ground'] = ground
    out['fore'] = mountain_fore()
    stale = os.path.join(OUT, 'mountain', 'peak.svg')
    if os.path.exists(stale):
        os.remove(stale)
    path = []
    for x in range(0, MT_W + 1, 5):
        a, b = ptop(x), pbot(x)
        path.append([x, round((a + b) / 2, 1), round((b - a) / 2, 1)])
    bx = MT_BENCH_X
    layout = {
        'world': 'mountain', 'width': MT_W, 'height': VH,
        'band': [int(ptop(0)), int(pbot(0))],
        'spawn': {'x': 150, 'y': round(tread(150))}, 'exit': {'x': MT_EXIT},
        'tint': {'ambient': '#ffe0bc', 'shadow': MT_SHADOW},
        'points': {
            'path': path,
            'summit': {'x0': MT_SUM_X0, 'x1': MT_SUM_X1, 'y': round(tread(3380))},
            'gateX': MT_GATE_X,
            'bench': {'x': bx, 'y': round(ptop(bx) - 1, 1), 'seat': 15},
            'lookout': {'x': (MT_LOOKOUT[0] + MT_LOOKOUT[1]) // 2,
                        'y': round(pbot((MT_LOOKOUT[0] + MT_LOOKOUT[1]) / 2) - 6, 1)},
            'overlooks': [{'x0': a, 'x1': b, 'y': round(pbot((a + b) / 2) - 8, 1)} for a, b in MT_OVERLOOKS],
            'poles': [{'x': round(ax, 1), 'y': round(ay, 1)} for ax, ay in anchors],
            'summitPole': {'x': round(summit_anchor[0], 1), 'y': round(summit_anchor[1], 1)},
            'threads': threads,
            'tufts': tufts,
            # far-layer anchors of the river glints (scroll factor 0.12)
            'glints': {'sf': 0.12, 'pts': [[MT_SUN[0] + round(to_layer(3370, 0.12) - 640) - 40, 440],
                                           [MT_SUN[0] + round(to_layer(3370, 0.12) - 640) - 280, 580]]},
            'sun': {'x': MT_SUN[0], 'y': MT_SUN[1]},
            'exitMist': {'x': 4240, 'y': 520},
        },
    }
    return out, layout
