#!/usr/bin/env python3
"""
gen-art.py - procedural SVG art for "The Quest for the Miracle".

Pure Python 3 standard library, fully deterministic (every asset uses its own
seeded random.Random), so re-running produces byte-identical output.

    python3 tools/gen-art.py            # writes everything into public/assets/
    python3 tools/gen-art.py lake common  # only the named worlds / groups

Every world's builder lives in tools/art/<world>.py (forest, lake,
mountain, valley, sky, clearing); this file keeps the shared helpers, the
traveller and the common sprites.

Output matches docs/ASSET-CONTRACT.md:
    public/assets/<world>/{sky,far,mid,near,ground,fore}.svg + layout.json
    public/assets/lake/water.svg
    public/assets/traveller/{idle,walk-1..4,sit,glow}.svg
    public/assets/common/{petal,orb,firefly,star,mist,ripple,sunrays,chime,stone,npc,npc-sit}.svg

Style notes (see GDD section 6): painterly, rounded forms, warm sun vs cool
lavender shade, atmospheric perspective (each farther layer is mixed toward a
per-world haze colour), lots of negative space, no blur on sky/far/mid.
"""
import json
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets')
VW, VH = 1280, 720
TAU = math.tau

# --------------------------------------------------------------------------
# numbers & colours
# --------------------------------------------------------------------------
DEC = 0  # decimals used when writing coordinates (0 for big layers)


def f(v):
    if DEC == 0:
        return str(int(round(v)))
    s = ('%.' + str(DEC) + 'f') % v
    s = s.rstrip('0').rstrip('.')
    return '0' if s in ('', '-0') else s


def rgb(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def hexc(r, g, b):
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v)))) for v in (r, g, b))


def mix(a, b, t):
    A, B = rgb(a), rgb(b)
    return hexc(*(A[i] + (B[i] - A[i]) * t for i in range(3)))


def toward(pal, target, t):
    """Return a copy of a palette dict with every colour mixed toward target."""
    return {k: (mix(v, target, t) if isinstance(v, str) and v.startswith('#') else v)
            for k, v in pal.items()}


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# --------------------------------------------------------------------------
# SVG builder
# --------------------------------------------------------------------------
class Svg:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.defs, self.body = [], []
        self.n = 0
        self.cache = {}

    def uid(self, p):
        self.n += 1
        return '%s%d' % (p, self.n)

    @staticmethod
    def _stops(stops):
        out = []
        for s in stops:
            o, c = s[0], s[1]
            a = s[2] if len(s) > 2 else 1
            sa = '' if a >= 0.999 else ' stop-opacity="%.3g"' % a
            out.append('<stop offset="%.3g" stop-color="%s"%s/>' % (o, c, sa))
        return ''.join(out)

    def lin(self, stops, x1=0, y1=0, x2=0, y2=1, user=False, key=None):
        if key and key in self.cache:
            return self.cache[key]
        i = self.uid('l')
        u = ' gradientUnits="userSpaceOnUse"' if user else ''
        fmt = f if user else (lambda v: '%.3g' % v)
        self.defs.append('<linearGradient id="%s" x1="%s" y1="%s" x2="%s" y2="%s"%s>%s</linearGradient>'
                         % (i, fmt(x1), fmt(y1), fmt(x2), fmt(y2), u, self._stops(stops)))
        r = 'url(#%s)' % i
        if key:
            self.cache[key] = r
        return r

    def rad(self, stops, cx=0.5, cy=0.5, r=0.5, user=False, fx=None, fy=None, key=None):
        if key and key in self.cache:
            return self.cache[key]
        i = self.uid('r')
        u = ' gradientUnits="userSpaceOnUse"' if user else ''
        fmt = f if user else (lambda v: '%.3g' % v)
        fo = ''
        if fx is not None:
            fo = ' fx="%s" fy="%s"' % (fmt(fx), fmt(fy))
        self.defs.append('<radialGradient id="%s" cx="%s" cy="%s" r="%s"%s%s>%s</radialGradient>'
                         % (i, fmt(cx), fmt(cy), fmt(r), fo, u, self._stops(stops)))
        res = 'url(#%s)' % i
        if key:
            self.cache[key] = res
        return res

    def blur(self, sd, key=None):
        key = key or ('blur%.2f' % sd)
        if key in self.cache:
            return self.cache[key]
        i = self.uid('b')
        self.defs.append('<filter id="%s" x="-30%%" y="-30%%" width="160%%" height="160%%">'
                         '<feGaussianBlur stdDeviation="%.3g"/></filter>' % (i, sd))
        r = 'url(#%s)' % i
        self.cache[key] = r
        return r

    def add(self, s):
        self.body.append(s)

    def path(self, d, fill, op=1.0, extra=''):
        o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
        self.body.append('<path d="%s" fill="%s"%s%s/>' % (d, fill, o, extra))

    def circle(self, x, y, r, fill, op=1.0):
        o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
        self.body.append('<circle cx="%s" cy="%s" r="%s" fill="%s"%s/>' % (f(x), f(y), f(r), fill, o))

    def ellipse(self, x, y, rx, ry, fill, op=1.0, extra=''):
        o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
        self.body.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"%s%s/>'
                         % (f(x), f(y), f(rx), f(ry), fill, o, extra))

    def rect(self, x, y, w, h, fill, op=1.0):
        o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
        self.body.append('<rect x="%s" y="%s" width="%s" height="%s" fill="%s"%s/>'
                         % (f(x), f(y), f(w), f(h), fill, o))

    def open(self, attrs=''):
        self.body.append('<g%s>' % ((' ' + attrs) if attrs else ''))

    def close(self):
        self.body.append('</g>')

    def text(self):
        body = ''.join(self.body)
        if getattr(self, 'wrap', None):
            body = '<g transform="%s">%s</g>' % (self.wrap, body)
        return ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'
                '<defs>%s</defs>%s</svg>\n' % (self.w, self.h, self.w, self.h, ''.join(self.defs), body))

    def save(self, rel):
        p = os.path.join(OUT, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        data = self.text()
        with open(p, 'w') as fh:
            fh.write(data)
        return p, len(data)


# --------------------------------------------------------------------------
# geometry
# --------------------------------------------------------------------------
def smooth_closed(pts, t=1.0):
    n = len(pts)
    d = ['M%s %s' % (f(pts[0][0]), f(pts[0][1]))]
    for i in range(n):
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) * t / 6, p1[1] + (p2[1] - p0[1]) * t / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) * t / 6, p2[1] - (p3[1] - p1[1]) * t / 6)
        d.append('C%s %s %s %s %s %s' % (f(c1[0]), f(c1[1]), f(c2[0]), f(c2[1]), f(p2[0]), f(p2[1])))
    d.append('Z')
    return ''.join(d)


def smooth_open(pts, t=1.0, move=True):
    n = len(pts)
    d = ['M%s %s' % (f(pts[0][0]), f(pts[0][1]))] if move else []
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) * t / 6, p1[1] + (p2[1] - p0[1]) * t / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) * t / 6, p2[1] - (p3[1] - p1[1]) * t / 6)
        d.append('C%s %s %s %s %s %s' % (f(c1[0]), f(c1[1]), f(c2[0]), f(c2[1]), f(p2[0]), f(p2[1])))
    return ''.join(d)


def poly(pts):
    return 'M' + 'L'.join('%s %s' % (f(x), f(y)) for x, y in pts) + 'Z'


def blob_pts(cx, cy, rx, ry, rng, n=8, j=0.14):
    a0 = rng.random() * TAU
    return [(cx + math.cos(a0 + i * TAU / n) * rx * (1 + rng.uniform(-j, j)),
             cy + math.sin(a0 + i * TAU / n) * ry * (1 + rng.uniform(-j, j))) for i in range(n)]


def blob(cx, cy, rx, ry, rng, n=8, j=0.14):
    return smooth_closed(blob_pts(cx, cy, rx, ry, rng, n, j))


def scallop(cx, cy, rx, ry, rng, n=12, depth=0.13):
    """Cloud-like bumpy blob (alternating radii) - reads as a clump of blossoms/leaves."""
    a0 = rng.random() * TAU
    pts = []
    for i in range(n):
        k = 1.0 if i % 2 == 0 else 1.0 - depth
        k *= 1 + rng.uniform(-0.06, 0.06)
        a = a0 + i * TAU / n
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    return smooth_closed(pts)


def taper(pts, w0, w1):
    n = len(pts)
    L, R = [], []
    for i, (x, y) in enumerate(pts):
        t = i / (n - 1)
        w = (w0 + (w1 - w0) * t) / 2
        x0, y0 = pts[max(i - 1, 0)]
        x2, y2 = pts[min(i + 1, n - 1)]
        dx, dy = x2 - x0, y2 - y0
        l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l
        L.append((x + nx * w, y + ny * w))
        R.append((x - nx * w, y - ny * w))
    return L + R[::-1]


def bend_line(x, y, ang, length, rng, bend=0.4, n=7, wob=0.05, droop=0.0):
    """Centre line starting at (x,y) heading `ang` radians from vertical (+ = right)."""
    pts = [(x, y)]
    a = ang
    step = length / (n - 1)
    curv = rng.uniform(-bend, bend)
    for i in range(n - 1):
        a += curv * 2 / (n - 1) + rng.uniform(-wob, wob)
        # droop pulls a branch toward horizontal-down near its end
        a += droop * (1 if a > 0 else -1) * (i / (n - 1)) * 0.25
        x += math.sin(a) * step
        y -= math.cos(a) * step
        pts.append((x, y))
    return pts, a


class Noise:
    def __init__(self, seed, n=1024):
        r = random.Random(seed)
        self.v = [r.random() * 2 - 1 for _ in range(n)]
        self.n = n

    def __call__(self, x):
        i = math.floor(x)
        t = x - i
        t = t * t * (3 - 2 * t)
        a, b = self.v[i % self.n], self.v[(i + 1) % self.n]
        return a + (b - a) * t

    def fbm(self, x, octaves=4):
        s, a, fr, norm = 0.0, 1.0, 1.0, 0.0
        for o in range(octaves):
            s += a * self(x * fr + o * 17.31)
            norm += a
            a *= 0.5
            fr *= 2.03
        return s / norm


def ridge_d(x0, x1, yfn, bottom, step=24):
    pts = []
    x = x0
    while x < x1:
        pts.append((x, yfn(x)))
        x += step
    pts.append((x1, yfn(x1)))
    return 'M%s %s L%s %s' % (f(x0), f(bottom), f(pts[0][0]), f(pts[0][1])) + \
        smooth_open(pts, move=False) + 'L%s %s Z' % (f(x1), f(bottom))


# --------------------------------------------------------------------------
# reusable gradient helpers
# --------------------------------------------------------------------------
def puff_grad(svg, col, a=0.9, key=None):
    return svg.rad([(0, col, a), (0.5, col, a * 0.8), (0.78, col, a * 0.35), (1, col, 0)],
                   key=key or ('puff' + col + str(a)))


def glow_grad(svg, col, a=1.0, key=None):
    return svg.rad([(0, col, a), (0.25, col, a * 0.6), (0.6, col, a * 0.18), (1, col, 0)],
                   key=key or ('glow' + col + str(a)))


def vband(svg, W, y0, y1, col, a0, a1, extend=None):
    """Horizontal band with a vertical alpha gradient (mist / haze)."""
    g = svg.lin([(0, col, a0), (1, col, a1)], 0, y0, 0, y1, user=True)
    svg.rect(0, y0, W, y1 - y0, g)
    if extend is not None:
        svg.rect(0, y1, W, extend - y1, col, a1)


# --------------------------------------------------------------------------
# nature elements
# --------------------------------------------------------------------------
def limb(svg, pts, w0, w1, col, col_l=None, sun=1, lop=0.5):
    svg.path(smooth_closed(taper(pts, w0, w1), 0.9), col)
    if col_l:
        off = [(x + sun * w0 * 0.2, y - w0 * 0.08) for x, y in pts]
        svg.path(smooth_closed(taper(off, w0 * 0.32, w1 * 0.25), 0.9), col_l, lop)


def roots(svg, x, base, w, col):
    pts = [(x - w * 2.0, base + 3), (x - w * 1.1, base - w * 0.35), (x - w * 0.55, base - w * 2.4),
           (x + w * 0.55, base - w * 2.4), (x + w * 1.1, base - w * 0.35), (x + w * 2.0, base + 3)]
    svg.path(smooth_open(pts) + 'Z', col)


def circles(svg, items, fill, op=1.0):
    if not items:
        return
    o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
    svg.add('<g fill="%s"%s>%s</g>' % (fill, o, ''.join(
        '<circle cx="%s" cy="%s" r="%s"/>' % (f(x), f(y), f(max(0.8, r))) for x, y, r in items)))


def canopy(svg, clusters, rng, P, sun=1, lod=1.0, glow=None):
    """Blossom canopy: overlapping round clumps in 5 value tones, lit from the sun side.
    clusters: list of (cx, cy, R). Each pass is drawn for all clusters before the next,
    so neighbouring clusters merge into one continuous painterly mass."""
    k = 0.5 + 0.5 * lod
    if glow:
        for cx, cy, R in clusters:
            svg.circle(cx, cy - R * 0.1, R * 2.1, glow_grad(svg, glow[0], glow[1]))

    def ring(cx, cy, R, n, rx, ry, ox, oy, r0, r1, bias=0.0):
        out = []
        for _ in range(max(1, int(n * k))):
            a = rng.uniform(0, TAU)
            d = math.sqrt(rng.random())
            x = cx + ox * R + math.cos(a) * d * rx * R
            y = cy + oy * R + math.sin(a) * d * ry * R
            out.append((x, y, R * rng.uniform(r0, r1)))
        return out
    dd, d, m, l, h, fr = [], [], [], [], [], []
    for cx, cy, R in clusters:
        dd += ring(cx, cy, R, 6, 0.8, 0.42, -sun * 0.12, 0.22, 0.32, 0.46)
        d += ring(cx, cy, R, 8, 0.78, 0.42, -sun * 0.04, 0.05, 0.26, 0.4)
        m += ring(cx, cy, R, 8, 0.62, 0.36, sun * 0.14, -0.14, 0.2, 0.32)
        if lod > 0.3:
            l += ring(cx, cy, R, 6, 0.4, 0.22, sun * 0.3, -0.34, 0.12, 0.22)
        if lod > 0.6:
            for _ in range(int(7 * lod)):
                a = rng.uniform(-math.pi * 0.95, -math.pi * 0.05)
                if sun < 0:
                    a = -math.pi - a
                a = (a + (0.35 if sun > 0 else -0.35))
                rr = rng.uniform(0.55, 0.92)
                h.append((cx + sun * R * 0.12 + math.cos(a) * rr * R * 0.8,
                          cy - R * 0.12 + math.sin(a) * rr * R * 0.5, R * rng.uniform(0.035, 0.07)))
            for _ in range(int(9 * lod)):  # ragged fringe of small clumps around the silhouette
                a = rng.uniform(0, TAU)
                fr.append((cx + math.cos(a) * R * rng.uniform(0.85, 1.05),
                           cy + 0.1 * R + math.sin(a) * R * rng.uniform(0.45, 0.6), R * rng.uniform(0.05, 0.1)))
    circles(svg, dd, P['bl_dd'])
    circles(svg, [c for c in fr if c[1] > 0], P['bl_d'])
    circles(svg, d, P['bl_d'])
    circles(svg, m, P['bl_m'])
    circles(svg, l, P['bl_l'])
    circles(svg, h, P['bl_h'])


def blossom_tree(svg, x, base, h, rng, P, sun=1, depth=3, lod=1.0, spread=1.0, lean=None,
                 glow=None, crown=1.0):
    """Gnarled dark trunk + clustered pink canopy (sun side lighter)."""
    limbs, ends = [], []
    w_base = h * 0.07

    def grow(x0, y0, a, L, w, d):
        pts, ae = bend_line(x0, y0, a, L, rng, bend=0.5, n=6 if lod > 0.5 else 4, wob=0.08)
        w1 = w * 0.64
        limbs.append((pts, w, w1))
        ex, ey = pts[-1]
        if d == 0:
            ends.append((ex, ey, 1.0))
            return
        if d == 1:
            ends.append((ex, ey, 0.8))
        k = 2 if rng.random() < 0.6 else 3
        sp = rng.uniform(0.65, 0.95) * spread * (1.2 if d == depth else 0.8)
        for i in range(k):
            na = ae + (i - (k - 1) / 2) * sp + rng.uniform(-0.18, 0.18)
            na = max(-1.45, min(1.45, na))
            grow(ex, ey, na, L * rng.uniform(0.5, 0.66), w1, d - 1)

    if lean is None:
        lean = rng.uniform(-0.25, 0.25)
    grow(x, base, lean, h * rng.uniform(0.36, 0.42), w_base, depth)
    roots(svg, x, base, w_base, P['trunk'])
    for pts, w0, w1 in limbs:
        limb(svg, pts, w0, w1, P['trunk'], P['trunk_l'] if lod > 0.3 else None, sun, 0.5)
    clusters = []
    for ex, ey, s_ in ends:
        R = h * rng.uniform(0.12, 0.16) * crown * s_
        clusters.append((ex + rng.uniform(-0.15, 0.15) * R, ey - R * 0.2, R))
    canopy(svg, clusters, rng, P, sun, lod, glow)
    return clusters


def grand_tree(svg, x, base, rng, P, glow=None):
    """The lone tree of the Clearing: hand-structured so it is always wide, calm and gnarled."""
    cy0 = base - 318
    if glow:
        svg.circle(x, cy0, 600, glow_grad(svg, glow, 0.95))
    trunk, _ = bend_line(x, base, -0.08, 200, rng, bend=0.35, n=8, wob=0.03)
    # flared roots
    for side, ln in ((-1, 95), (1, 85)):
        pts = [(x + side * 20, base - 20), (x + side * 48, base - 4), (x + side * ln, base + 3)]
        limb(svg, pts, 30, 4, P['trunk'])
    roots(svg, x, base, 40, P['trunk'])
    limbs = []
    ends = []
    spec = ((0.55, -1.32, 250, 30), (0.62, 1.28, 260, 30), (0.78, -0.95, 230, 28), (0.8, 0.9, 240, 28),
            (0.95, -0.45, 210, 26), (1.0, 0.25, 200, 26), (0.97, 0.62, 180, 22))
    for t, ang, ln, w0 in spec:
        idx = min(len(trunk) - 1, int(t * (len(trunk) - 1)))
        bx, by = trunk[idx]
        pts, ae = bend_line(bx, by, ang, ln, rng, bend=0.55, n=7, wob=0.07)
        limbs.append((pts, w0, 11))
        ex, ey = pts[-1]
        mi = pts[len(pts) // 2]
        for (sx, sy), da in (((ex, ey), -0.5), ((ex, ey), 0.45), (mi, -0.9 if ang < 0 else 0.9)):
            sp, _ = bend_line(sx, sy, max(-1.5, min(1.5, ae + da)), ln * rng.uniform(0.35, 0.5), rng, bend=0.5,
                              n=5, wob=0.07)
            limbs.append((sp, 11, 4))
            ends.append(sp[-1])
        ends.append((ex, ey))
    limb(svg, trunk, 84, 50, P['trunk'], P['trunk_l'], -1, 0.5)
    for pts, w0, w1 in limbs:
        limb(svg, pts, w0, w1, P['trunk'], P['trunk_l'], -1, 0.5)
    # canopy: a broad dome of clusters + the branch ends
    cl = []
    for i in range(48):
        u = rng.uniform(-1, 1)
        top = math.sqrt(max(0.0, 1 - u * u))
        cx = x + u * 450
        cy = cy0 - top * 140 * rng.uniform(0.4, 1.0) + rng.uniform(0, 70)
        cl.append((cx, cy, rng.uniform(56, 82) * (0.7 + 0.3 * top)))
    for ex, ey in ends:
        cl.append((ex, ey - 14, rng.uniform(46, 64)))
    cl.sort(key=lambda c: c[1])
    canopy(svg, cl, rng, P, -1, 0.85)
    # inner light: a warm bloom over the lower-middle of the crown
    svg.ellipse(x - 30, cy0 + 10, 380, 150, glow_grad(svg, '#fff6dc', 0.55))
    return cl


def pad_pts(cx, cy, W, H, rng, bumps=5):
    pts = []
    m = bumps * 2
    for i in range(m + 1):
        t = i / m
        ang = math.pi * (1 - t)
        k = (1.0 if i % 2 == 0 else 0.88) * rng.uniform(0.9, 1.08)
        pts.append((cx + math.cos(ang) * W / 2 * (1 if i % 2 == 0 else 0.98),
                    cy - math.sin(ang) ** 0.8 * H * k))
    for i in range(1, 4):
        t = i / 4
        pts.append((cx + W / 2 - t * W, cy + H * 0.16 * math.sin(math.pi * t) * rng.uniform(0.7, 1.2)))
    return pts


def ellipses(svg, items, fill, op=1.0):
    if not items:
        return
    o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
    svg.add('<g fill="%s"%s>%s</g>' % (fill, o, ''.join(
        '<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (f(x), f(y), f(max(0.8, rx)), f(max(0.8, ry)))
        for x, y, rx, ry in items)))


def pine_pad(svg, cx, cy, W, rng, P, sun, lod):
    """A tier of needles: a flattened cloud of overlapping ellipses, dark underside, lit top."""
    H = W * rng.uniform(0.36, 0.44)
    k = 0.6 + 0.4 * lod

    def row(n, ox, oy, sw, sh, r0, r1, flat):
        out = []
        for i in range(max(2, int(n * k))):
            u = (i + 0.5) / max(2, int(n * k)) * 2 - 1
            u += rng.uniform(-0.12, 0.12)
            prof = math.sqrt(max(0.05, 1 - u * u))
            rx = W * rng.uniform(r0, r1) * (0.6 + 0.4 * prof)
            out.append((cx + ox * W + u * sw * W / 2, cy + oy * H - prof * sh * H * rng.uniform(0.6, 1.0),
                        rx, rx * flat))
        return out
    ellipses(svg, row(7, 0, 0.1, 0.84, 0.35, 0.14, 0.2, 0.5), P['leaf_d'])
    ellipses(svg, row(6, sun * 0.04, -0.12, 0.74, 0.45, 0.12, 0.17, 0.52), P['leaf_m'])
    if lod > 0.3:
        ellipses(svg, row(4, sun * 0.16, -0.38, 0.42, 0.3, 0.08, 0.12, 0.5), P['leaf_l'])
    if lod > 0.7:
        d = []
        for _ in range(int(3 + W / 22)):
            x = cx + sun * W * rng.uniform(-0.05, 0.36)
            y = cy - H * rng.uniform(0.45, 0.8)
            d.append((x, y, max(1.3, W * rng.uniform(0.012, 0.022))))
        circles(svg, d, P['leaf_h'], 0.9)


def pine_tree(svg, x, base, h, rng, P, sun=1, lod=1.0, lean=None, branches=None):
    """Bonsai-like pine: S-curved trunk, short limbs, big flat layered tiers of needles."""
    if lean is None:
        lean = rng.uniform(-0.3, 0.3)
    trunk, _ = bend_line(x, base, lean * 0.6, h * 0.8, rng, bend=1.0, n=9, wob=0.06)
    w = h * 0.06
    roots(svg, x, base, w * 0.9, P['trunk'])
    pads = []
    nb = branches if branches is not None else rng.randint(3, 5)
    side = 1 if rng.random() < 0.5 else -1
    limbs = []
    for i in range(nb):
        t = 0.4 + 0.5 * i / max(1, nb) + rng.uniform(-0.03, 0.03)
        idx = min(len(trunk) - 2, int(t * (len(trunk) - 1)))
        bx, by = trunk[idx]
        L = h * rng.uniform(0.12, 0.24) * (1.2 - t * 0.5)
        bpts, _ = bend_line(bx, by, side * rng.uniform(1.15, 1.45), L, rng, bend=0.3, n=5, wob=0.06)
        limbs.append((bpts, w * 0.6 * (1 - t * 0.4), w * 0.25))
        ex, ey = bpts[-1]
        pads.append((ex + side * h * 0.04, ey + 2, h * rng.uniform(0.28, 0.38) * (1.12 - t * 0.3)))
        side = -side
    tx, ty = trunk[-1]
    pads.append((tx, ty + 6, h * rng.uniform(0.3, 0.4)))
    limb(svg, trunk, w, w * 0.35, P['trunk'], P['trunk_l'] if lod > 0.3 else None, sun, 0.6)
    for bpts, w0, w1 in limbs:
        limb(svg, bpts, w0, w1, P['trunk'], None, sun)
    pads.sort(key=lambda p: -p[1])
    for px, py, pw in pads:
        pine_pad(svg, px, py, pw, rng, P, sun, lod)
    return pads


def pillar(svg, x, base, w, h, rng, P, sun, lod=1.0, cap=None, shoulder=True):
    """Tall rounded karst cliff: organic stepped massing, lit face, soft creases."""
    if shoulder and rng.random() < 0.6:  # a lower attached block gives chunkier massing
        sd = rng.choice([-1, 1])
        pillar(svg, x + sd * w * rng.uniform(0.35, 0.5), base, w * rng.uniform(0.55, 0.8),
               h * rng.uniform(0.4, 0.65), rng, P, sun, lod, None, False)
    top = base - h
    slant = rng.uniform(-0.09, 0.09) * h
    ph = rng.uniform(0, 6)
    lw_ = []
    n = 6
    for i in range(n):
        t = i / (n - 1)
        bul = 0.07 * math.sin(t * 5.5 + ph) + 0.04 * math.sin(t * 11 + ph * 2)
        lw_.append((x - w / 2 - w * bul + w * 0.07 * t + rng.uniform(-0.02, 0.02) * w,
                    base - t * (h * 0.84 - slant)))
    topp = [(x - w * 0.37, top + h * 0.05 - slant * 0.8), (x - w * 0.14, top - slant * 0.4),
            (x + w * 0.12, top + slant * 0.2 + rng.uniform(0, h * 0.03)), (x + w * 0.36, top + h * 0.06 + slant * 0.8)]
    rw_ = []
    for i in range(n):
        t = 1 - i / (n - 1)
        bul = 0.07 * math.cos(t * 5 + ph * 1.3) + 0.04 * math.sin(t * 9 + ph)
        rw_.append((x + w / 2 + w * bul - w * 0.06 * t + rng.uniform(-0.02, 0.02) * w,
                    base - t * (h * 0.84 + slant)))
    pts = lw_ + topp + rw_ + [(x + w / 2, base + 40), (x - w / 2, base + 40)]
    svg.path(smooth_closed(pts, 0.9), P['rock_d'])
    # lit plane (sun side)
    edge = x + sun * w / 2
    lit = [(edge - (edge - px) * 0.55, py) for px, py in pts]
    svg.path(smooth_closed(lit, 0.9), P['rock_m'])
    # top light cap
    capp = [(px, py + h * 0.02) for px, py in topp]
    capp = [(x - w * 0.3, top + h * 0.12)] + capp + [(x + w * 0.3, top + h * 0.13), (x, top + h * 0.1)]
    svg.path(smooth_closed(capp), P['rock_l'], 0.8)
    if lod > 0.4:
        d = []
        for _ in range(rng.randint(2, 4)):
            cx = x + rng.uniform(-0.3, 0.3) * w
            y0 = top + h * rng.uniform(0.15, 0.4)
            y1 = y0 + h * rng.uniform(0.25, 0.5)
            ww = max(2, w * 0.025)
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
                f(cx - ww), f(y0), f(cx - ww * 2 + rng.uniform(-6, 6)), f((y0 + y1) / 2), f(cx), f(y1),
                f(cx + ww * 1.5), f((y0 + y1) / 2), f(cx + ww), f(y0)))
        svg.path(''.join(d), P['rock_dd'], 0.5)
        # a few horizontal ledges
        d = []
        for _ in range(rng.randint(1, 3)):
            ly = top + h * rng.uniform(0.25, 0.7)
            lx = x + rng.uniform(-0.25, 0.25) * w
            lw2 = w * rng.uniform(0.2, 0.45)
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(lx - lw2 / 2), f(ly), f(lx), f(ly - 5),
                                                         f(lx + lw2 / 2), f(ly), f(lx), f(ly + 4),
                                                         f(lx - lw2 / 2), f(ly)))
        svg.path(''.join(d), P['rock_l'], 0.45)
    if cap:
        cap(x + rng.uniform(-0.2, 0.2) * w, top + h * 0.05)


def boulder(svg, x, base, w, h, rng, P, sun=1, moss=True):
    svg.ellipse(x - sun * w * 0.08, base, w * 0.62, max(3, h * 0.14), P.get('shadow', '#2c2a50'), 0.28)
    pts = blob_pts(x, base - h * 0.5, w / 2, h / 2, rng, 9, 0.1)
    pts = [(px, min(py, base + 2)) for px, py in pts]
    svg.path(smooth_closed(pts), P['rock_d'])
    lit = [(px + sun * w * 0.08, py - h * 0.1) for px, py in blob_pts(x + sun * w * 0.08, base - h * 0.58,
                                                                     w * 0.36, h * 0.36, rng, 8, 0.1)]
    svg.path(smooth_closed(lit), P['rock_m'])
    svg.path(blob(x + sun * w * 0.14, base - h * 0.8, w * 0.2, h * 0.13, rng, 7, 0.1), P['rock_l'], 0.85)
    if moss and 'moss' in P:
        svg.path(scallop(x - sun * w * 0.05, base - h * 0.93, w * 0.26, h * 0.1, rng, 10, 0.25), P['moss'], 0.9)


def tufts_d(items, rng):
    """items: (x, y, h, n). Returns one path string of grass blades."""
    d = []
    for x, y, h, n in items:
        for _ in range(n):
            bx = x + rng.uniform(-h * 0.35, h * 0.35)
            lean = rng.uniform(-0.55, 0.55) * h
            L = h * rng.uniform(0.55, 1.05)
            w = max(1.1, h * 0.07)
            tx, ty = bx + lean, y - L
            cx, cy = bx + lean * 0.15, y - L * 0.6
            d.append('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(bx - w), f(y), f(cx - w * 0.4), f(cy), f(tx), f(ty),
                                                         f(cx + w * 0.4), f(cy), f(bx + w), f(y)))
    return ''.join(d)


def bush(svg, x, base, w, h, rng, P, sun=1, flowers=None):
    svg.ellipse(x - sun * w * 0.08, base - 2, w * 0.58, max(3, h * 0.14), P.get('shadow', '#2c2a50'), 0.25)
    svg.path(scallop(x, base - h * 0.42, w / 2, h * 0.5, rng, 14, 0.14), P['leaf_d'])
    svg.path(scallop(x + sun * w * 0.08, base - h * 0.58, w * 0.38, h * 0.36, rng, 12, 0.16), P['leaf_m'])
    svg.path(scallop(x + sun * w * 0.2, base - h * 0.75, w * 0.18, h * 0.16, rng, 10, 0.2), P['leaf_l'])
    if flowers:
        d = []
        for _ in range(int(w / 7)):
            a = rng.uniform(math.pi * 1.05, math.pi * 1.95)
            r = rng.uniform(0.3, 0.95)
            d.append('<circle cx="%s" cy="%s" r="%s"/>' % (f(x + math.cos(a) * w * 0.45 * r),
                                                          f(base - h * 0.45 + math.sin(a) * h * 0.5 * r),
                                                          f(rng.uniform(1.6, 3.2))))
        svg.add('<g fill="%s">%s</g>' % (flowers, ''.join(d)))


def flower_dots(svg, items, col, centre=None):
    """items: (x, y, r)."""
    svg.add('<g fill="%s">%s</g>' % (col, ''.join('<circle cx="%s" cy="%s" r="%s"/>' % (f(x), f(y), f(r))
                                                   for x, y, r in items)))
    if centre:
        svg.add('<g fill="%s">%s</g>' % (centre, ''.join('<circle cx="%s" cy="%s" r="%s"/>' % (
            f(x), f(y), f(max(0.8, r * 0.4))) for x, y, r in items)))


def cloud(svg, cx, cy, w, h, rng, lit, shade, a=0.85, n=None, sun=1, flat=1.0):
    n = n or max(6, int(w / 38))
    gs = puff_grad(svg, shade, a * 0.8)
    gl = puff_grad(svg, lit, a)
    puffs = []
    for _ in range(n):
        u = rng.uniform(-1, 1)
        px = cx + u * w / 2
        prof = math.sqrt(max(0.0, 1 - u * u))
        py = cy - prof * h * rng.uniform(0.1, 0.45) + rng.uniform(-0.1, 0.1) * h
        r = h * (0.35 + 0.55 * prof) * rng.uniform(0.75, 1.2)
        puffs.append((px, py, r))
    if flat < 0.99:
        for px, py, r in puffs:
            svg.ellipse(px - sun * r * 0.3, py + r * 0.18 * flat, r * 1.9, r * 1.05 * flat, gs)
        for px, py, r in puffs:
            svg.ellipse(px + sun * r * 0.2, py - r * 0.1 * flat, r * 1.6, r * 0.82 * flat, gl)
        return
    for px, py, r in puffs:
        svg.circle(px - sun * r * 0.1, py + r * 0.22, r * 1.05, gs)
    for px, py, r in puffs:
        svg.circle(px + sun * r * 0.08, py - r * 0.1, r * 0.82, gl)


def light_shaft(svg, x_top, w_top, x_bot, w_bot, y0, y1, col, a):
    g = svg.lin([(0, col, a / 3), (0.5, col, a * 0.18), (1, col, 0)], 0, y0, 0, y1, user=True)
    for k in (1.0, 0.66, 0.33):  # nested strips fake a soft edge without blur
        svg.path(poly([(x_top - w_top * k / 2, y0), (x_top + w_top * k / 2, y0), (x_bot + w_bot * k / 2, y1),
                       (x_bot - w_bot * k / 2, y1)]), g)


def stone_lantern(svg, x, base, s, P, light='#ffe3a3'):
    """Small toro lantern with a warm glowing window (trailhead marker)."""
    st, st_l, st_d = P['rock_m'], P['rock_l'], P['rock_d']
    svg.circle(x, base - 46 * s, 46 * s, glow_grad(svg, light, 0.55))
    svg.path(poly([(x - 14 * s, base), (x + 14 * s, base), (x + 11 * s, base - 6 * s), (x - 11 * s, base - 6 * s)]), st_d)
    svg.rect(x - 5 * s, base - 30 * s, 10 * s, 25 * s, st)
    svg.rect(x - 5 * s, base - 30 * s, 4 * s, 25 * s, st_d, 0.5)
    svg.path(poly([(x - 13 * s, base - 30 * s), (x + 13 * s, base - 30 * s), (x + 11 * s, base - 35 * s),
                   (x - 11 * s, base - 35 * s)]), st_d)
    svg.rect(x - 10 * s, base - 52 * s, 20 * s, 17 * s, st)
    svg.rect(x - 6 * s, base - 49 * s, 12 * s, 11 * s, light)
    svg.circle(x, base - 43.5 * s, 12 * s, glow_grad(svg, '#fff6d8', 0.9))
    svg.path('M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (
        f(x - 22 * s), f(base - 52 * s), f(x), f(base - 58 * s), f(x + 22 * s), f(base - 52 * s),
        f(x + 12 * s), f(base - 62 * s), f(x), f(base - 70 * s), f(x - 12 * s), f(base - 62 * s)), st_d)
    svg.path('M%s %sQ%s %s %s %sL%s %sZ' % (f(x + 2 * s), f(base - 69 * s), f(x + 10 * s), f(base - 63 * s),
                                             f(x + 20 * s), f(base - 53 * s), f(x + 12 * s), f(base - 60 * s)),
             st_l, 0.7)
    svg.circle(x, base - 71 * s, 3.5 * s, st)


def fore_branch(svg, lx, side, rng, P, length=420, blur=None):
    """Blossom branch dipping in from the top edge (foreground framing, slightly defocused)."""
    if blur:
        svg.open('filter="%s"' % blur)
    x0 = lx - side * 220
    pts, _ = bend_line(x0, -50, side * 2.05, length, rng, bend=0.25, n=8, wob=0.04)
    limb(svg, pts, 24, 7, P['trunk'], P['trunk_l'], side, 0.45)
    cl = []
    for i in (2, 4, 6):
        bx, by = pts[i]
        sp, _ = bend_line(bx, by, side * rng.uniform(1.9, 2.5), rng.uniform(70, 120), rng, n=5)
        limb(svg, sp, 9, 3, P['trunk'])
        cl.append((sp[-1][0], sp[-1][1] + 14, rng.uniform(38, 52)))
    for i in (3, 5, 7):
        bx, by = pts[i]
        cl.append((bx + rng.uniform(-20, 20), by + rng.uniform(16, 34), rng.uniform(44, 62)))
    canopy(svg, cl, rng, P, side, 0.9)
    if blur:
        svg.close()


# --------------------------------------------------------------------------
# world helpers
# --------------------------------------------------------------------------
LAYERS = [('sky', 0.0, 0), ('far', 0.12, 10), ('mid', 0.35, 20), ('near', 0.7, 30),
          ('ground', 1.0, 40), ('fore', 1.25, 100)]


def layer_w(world_w, sf):
    return math.ceil(1280 + (world_w - 1280) * sf)


def to_layer(X, sf):
    """World x (ground coords) -> layer x such that both line up when X is at screen centre."""
    return 640 + (X - 640) * sf


def to_world(L, sf):
    return 640 + (L - 640) / sf


def place_along(rng, x0, x1, gap_fn):
    xs = []
    x = x0
    while x < x1:
        xs.append(x)
        x += gap_fn(x)
    return xs


def sky_layer(stops, sun, sun_r, glow_cols, clouds, haze, horizon, rays=None, seed='sky', hglow=None):
    s = Svg(VW, VH)
    rng = random.Random(seed)
    s.rect(0, 0, VW, VH, s.lin(stops))
    sx, sy = sun
    s.circle(sx, sy, 620, s.rad([(0, glow_cols[0], 0.75), (0.2, glow_cols[1], 0.45), (0.5, glow_cols[2], 0.16),
                                 (1, glow_cols[2], 0)]))
    if rays:
        for ang, wd, a in rays:
            L = 900
            x2, y2 = sx + math.cos(ang) * L, sy + math.sin(ang) * L
            nx, ny = -math.sin(ang), math.cos(ang)
            g = s.lin([(0, '#fff6e0', a), (1, '#fff6e0', 0)], sx, sy, x2, y2, user=True)
            s.path(poly([(sx + nx * 6, sy + ny * 6), (x2 + nx * wd, y2 + ny * wd), (x2 - nx * wd, y2 - ny * wd),
                         (sx - nx * 6, sy - ny * 6)]), g)
    for c in clouds:
        cloud(s, *c[:4], rng, c[4], c[5], c[6] if len(c) > 6 else 0.85, sun=1 if sx > c[0] else -1,
              flat=c[7] if len(c) > 7 else 1.0)
    vband(s, VW, horizon - 170, horizon + 10, haze, 0, 0.8, extend=VH)
    if hglow:
        s.ellipse(sx, horizon - 10, hglow[1], hglow[2], glow_grad(s, hglow[0], hglow[3]))
    s.circle(sx, sy, sun_r * 2.2, s.rad([(0, '#fffaf0', 1), (0.35, '#fff4d8', 0.9), (0.5, '#ffe9bf', 0.35),
                                         (1, '#ffe9bf', 0)]))
    return s


# --------------------------------------------------------------------------
# the shared cosmic-day sky (v2.1, docs/CHANGES-v2.1.md §A and §C)
# --------------------------------------------------------------------------
# Shared upper sky: deep navy at the top through indigo to violet where the world's
# luminous horizon band begins. Every world uses the same top; only the band changes.
COSMIC_TOP = [(0.0, '#0d1748'), (0.42, '#141c5e'), (0.74, '#2c2a7c'), (1.0, '#4a3592')]

# Per-world horizon band (from the violet down to the horizon line), the glow colour
# (sun / horizon bloom, underside of the low clouds), an optional second tint (a soft
# glow on the side away from the sun) and the default band height in px.
COSMIC_ACCENTS = {
    'forest':   {'band': ['#6c4b9e', '#b27aa6', '#e9a98e', '#ffd49e', '#fff0cc'], 'glow': '#ffd9a2',
                 'tint': '#8fe2cf', 'cloud': '#a87aa6', 'height': 230},
    'lake':     {'band': ['#6a4aa0', '#a676b8', '#da9cc6', '#f5c3d6', '#ffe6ec'], 'glow': '#ffcadb',
                 'tint': '#b6b0f2', 'cloud': '#9c78ae', 'height': 220},
    'mountain': {'band': ['#6e4a9a', '#bd7a9c', '#f0a98a', '#ffcf96', '#fff0cf'], 'glow': '#ffd59c',
                 'tint': '#f6b4c4', 'cloud': '#b07c98', 'height': 240},
    'valley':   {'band': ['#4f4aa8', '#7779c6', '#a3ace6', '#c9d3f6', '#eef0ff'], 'glow': '#e2e6ff',
                 'tint': '#a8d8f0', 'cloud': '#8c8cc4', 'height': 210},
    'sky':      {'band': ['#3c3088', '#4c3a92', '#5e489c', '#7a5ea8', '#9c80b8'], 'glow': '#d2b2dc',
                 'tint': '#6e7cc8', 'cloud': '#5a4a92', 'height': 140},
    'clearing': {'band': ['#6a3f9a', '#a66aa8', '#df9aa2', '#ffc79c', '#fff0d8'], 'glow': '#ffd3a8',
                 'tint': '#c8a4f0', 'cloud': '#a6729e', 'height': 230},
}


def _cosmic_cloud(s, cx, cy, w, h, rng, body, under, a=0.8, sun_x=None):
    """A low cloud bank lit warm from below: a cool body of flattened puffs, then a warm
    underside / rim on the lower edge (brighter toward the sun)."""
    n = max(5, int(w / 46))
    gb = puff_grad(s, body, a * 0.85)
    gu = puff_grad(s, under, a)
    puffs = []
    for _ in range(n):
        u = rng.uniform(-1, 1)
        prof = math.sqrt(max(0.0, 1 - u * u))
        r = h * (0.38 + 0.62 * prof) * rng.uniform(0.75, 1.15)
        puffs.append((cx + u * w / 2, cy - prof * h * rng.uniform(0.15, 0.5), r))
    for px, py, r in puffs:
        s.ellipse(px, py, r * 1.7, r * 0.72, gb)
    for px, py, r in puffs:
        k = 1.0 if sun_x is None else 0.8 + 0.4 * (1 - min(1.0, abs(sun_x - px) / 900))
        s.ellipse(px, py + r * 0.36, r * 1.35 * k, r * 0.3, gu)


def _cosmic_wisp(s, cx, cy, w, rng, col, under, a=0.22):
    """A thin, high, translucent cloud streak (the stars show through it)."""
    g = puff_grad(s, col, a)
    gu = puff_grad(s, under, a * 0.7)
    n = max(3, int(w / 70))
    for i in range(n):
        u = (i + 0.5) / n * 2 - 1
        px = cx + u * w / 2 + rng.uniform(-14, 14)
        py = cy + u * w * 0.04 + rng.uniform(-4, 4)
        rx = w / n * rng.uniform(0.9, 1.5)
        ry = rng.uniform(5, 12) * (1 - 0.4 * abs(u))
        s.ellipse(px, py, rx, ry, g)
        s.ellipse(px + rng.uniform(-10, 10), py + ry * 0.6, rx * 0.7, ry * 0.45, gu)


def cosmic_sky(W=VW, accent='forest', horizon=470, band=None, sun=None, milky=True, clouds=True,
               stars=1.0, seed='cosmic', twinklers=36):
    """The shared cosmic-day sky layer (opaque; scrollFactor 0; W x 720 design px).

    accent   key of COSMIC_ACCENTS or a dict like its values (band colours top -> horizon,
             glow, tint, cloud, height)
    horizon  y of the land line (the band is brightest here; the land covers below it)
    band     height of the luminous horizon band in px (default: the accent's 'height')
    sun      None, or (x, y, r): a low sun / bright glow (draw it at or just above the
             horizon so the land half hides it); its glow spreads along the horizon
    milky    True (default diagonal), False/None, or a dict
             {x0, y0, x1, y1, width=150, strength=1.0}: the band runs from (x0, y0) to (x1, y1)
    clouds   True (defaults), False, or a dict {'high': [(cx, cy, w), ...],
             'low': [(cx, cy, w, h), ...]}; high = thin translucent wisps, low = banks
             near the horizon lit warm from below
    stars    density multiplier of the sparse stars outside the Milky Way
    seed     random seed (deterministic output)
    twinklers  how many of the brightest stars are reported for the runtime twinkle

    Returns (svg, info). Put `info` into layout['cosmic'] (write_world copies it): the
    runtime CosmicSky (src/core/CosmicSky.ts) twinkles info['stars'] and keeps shooting
    stars above info['horizon'] - band.
    """
    global DEC
    old_dec = DEC
    DEC = 1   # sub-pixel star radii
    A = dict(COSMIC_ACCENTS[accent]) if isinstance(accent, str) else dict(accent)
    bh = band if band is not None else A.get('height', 220)
    rng = random.Random(seed)
    nz = Noise(seed + '-n')
    s = Svg(W, VH)
    y_band = max(60, horizon - bh)

    # 1. the gradient: shared navy -> indigo -> violet top, then the world's luminous band
    stops = [(o * y_band / VH, c) for o, c in COSMIC_TOP]
    cols = A['band']
    for i, c in enumerate(cols):
        t = (i + 1) / len(cols)
        stops.append(((y_band + bh * t ** 0.85) / VH, c))
    stops.append((1.0, cols[-1]))
    s.rect(0, 0, W, VH, s.lin(stops))
    # depth in the zenith: a slightly deeper top edge, so the band reads by contrast
    s.rect(0, 0, W, y_band * 0.5, s.lin([(0, '#0a1240', 0.55), (1, '#0a1240', 0)]))

    # 2. the second tint: a soft glow low on the side away from the sun
    sun_x = sun[0] if sun else W * 0.75
    tx = W * 0.22 if sun_x > W / 2 else W * 0.78
    if A.get('tint'):
        s.ellipse(tx, horizon - bh * 0.42, W * 0.42, bh * 0.42, glow_grad(s, A['tint'], 0.38))

    # 3. the Milky Way
    info_milky = None
    if milky:
        m = {'x0': -80, 'y0': horizon - bh * 0.55, 'x1': W + 60, 'y1': -40, 'width': 200, 'strength': 1.0}
        if isinstance(milky, dict):
            m.update(milky)
        info_milky = [m['x0'], m['y0'], m['x1'], m['y1']]
        _milky_way(s, m, rng, nz, horizon, bh)

    # 4. sparse stars (upper sky; they fade out into the band)
    fade = lambda y: 1 - smoothstep(y_band - 40, y_band + bh * 0.45, y)
    small, mid_, bright = [], [], []
    n = int(260 * stars * W / VW)
    for _ in range(n):
        x = rng.uniform(0, W)
        y = (rng.random() ** 1.35) * (y_band + bh * 0.4)   # denser toward the zenith
        k = fade(y)
        if k < 0.05 or rng.random() > k:
            continue
        r = rng.random()
        if r < 0.72:
            small.append((x, y, rng.uniform(0.45, 0.8)))
        elif r < 0.95:
            mid_.append((x, y, rng.uniform(0.85, 1.25)))
        else:
            bright.append((x, y, rng.uniform(1.3, 1.9)))
    circles(s, small, '#e9ecff', 0.55)
    circles(s, mid_, '#f4f2ff', 0.8)
    sg = glow_grad(s, '#dfe6ff', 0.55)
    for x, y, r in bright:
        s.circle(x, y, r * 5, sg)
    circles(s, bright, '#ffffff')

    # 5. the low sun / horizon bloom (warm; spreads along the horizon)
    glow = A.get('glow', cols[-1])
    if sun:
        sx, sy, sr = sun
        s.ellipse(sx, horizon - 10, W * 0.55, bh * 0.75, glow_grad(s, glow, 0.7))
        s.circle(sx, sy, sr * 7, glow_grad(s, '#fff4dc', 0.55))
        s.circle(sx, sy, sr * 1.25, s.rad([(0, '#fffdf6', 1), (0.55, '#fff6de', 1), (0.8, glow, 0.6), (1, glow, 0)]))
    else:
        s.ellipse(sun_x, horizon, W * 0.6, bh * 0.6, glow_grad(s, glow, 0.45))

    # 6. clouds: thin translucent wisps high up, warm-lit banks near the horizon
    if clouds:
        high = [(W * 0.18, y_band * 0.55, 380), (W * 0.62, y_band * 0.3, 300), (W * 0.86, y_band * 0.7, 340)]
        low = [(W * 0.12, horizon - 40, 420, 60), (W * 0.5, horizon - 70, 340, 48), (W * 0.86, horizon - 34, 460, 64)]
        if isinstance(clouds, dict):
            high = clouds.get('high', high)
            low = clouds.get('low', low)
        for cx, cy, w in high:
            _cosmic_wisp(s, cx, cy, w, rng, '#dcc6f6', glow, 0.15)
        for c in low:
            _cosmic_cloud(s, c[0], c[1], c[2], c[3], rng, A.get('cloud', '#a87aa6'), glow, 0.82, sun_x)

    # 7. luminous air on the horizon line
    vband(s, W, horizon - 70, horizon + 8, cols[-1], 0, 0.55, extend=VH)

    # the brightest stars twinkle at runtime
    tw = sorted(bright + mid_, key=lambda p: -p[2])[:twinklers]
    info = {'horizon': horizon, 'band': bh, 'stars': [[round(x, 1), round(y, 1), round(r, 2)] for x, y, r in tw]}
    if info_milky:
        info['milky'] = [round(v) for v in info_milky]
    DEC = old_dec
    return s, info


def _milky_way(s, m, rng, nz, horizon, bh):
    """Soft diagonal band: lavender / cyan dust, faint dark dust lanes, dense fine stars.
    Drawn in a rotated frame (u along the band, v across it); no filters."""
    x0, y0, x1, y1 = m['x0'], m['y0'], m['x1'], m['y1']
    wid, st = m.get('width', 150), m.get('strength', 1.0)
    L = math.hypot(x1 - x0, y1 - y0)
    ang = math.atan2(y1 - y0, x1 - x0)
    ca, sa = math.cos(ang), math.sin(ang)
    absy = lambda u, v: y0 + u * sa + v * ca
    y_band = horizon - bh
    fade = lambda y: 1 - smoothstep(y_band - 30, y_band + bh * 0.5, y)
    # brightness along the band: a broad swell with noisy clumps, soft ends
    bright = lambda u: (0.35 + 0.65 * math.sin(math.pi * max(0.0, min(1.0, u / L))) ** 0.7) * (0.75 + 0.35 * nz.fbm(u / 160))
    centre = lambda u: wid * 0.16 * nz.fbm(u / 300 + 5)   # the band meanders a little
    s.open('transform="translate(%s %s) rotate(%s)"' % (f(x0), f(y0), f(math.degrees(ang))))
    # dust: a faint wide halo, a broad lavender veil, cyan on one edge, a pinkish-ivory core
    # (colour, width factor, alpha, step, offset across the band)
    layers = (('#7470e0', 1.7, 0.12, 110, 0.0), ('#a596f4', 1.0, 0.2, 64, -0.05), ('#86d6ff', 0.62, 0.16, 58, 0.22),
              ('#ecdcff', 0.42, 0.17, 46, -0.04), ('#fff3ee', 0.2, 0.13, 40, 0.0))
    for col, wk, a, step, off in layers:
        g = glow_grad(s, col, a)
        u = rng.uniform(0, step)
        while u < L:
            k = bright(u) * fade(absy(u, 0)) * st
            if wk < 0.5:
                k *= smoothstep(0.45, 0.85, bright(u))   # the core shows only where the band is bright
            if k > 0.04:
                vv = centre(u) + off * wid + rng.uniform(-0.14, 0.14) * wid * wk
                rx = rng.uniform(1.2, 2.0) * step
                ry = wid * wk * rng.uniform(0.36, 0.6)
                s.ellipse(u, vv, rx, ry, g, min(1.0, k))
            u += step * rng.uniform(0.6, 1.0)
    # dark dust lanes: short broken chains that wander off the centre line
    lanes = []
    u = rng.uniform(40, 120)
    while u < L * 0.94:
        if bright(u) > 0.5:
            run = rng.randint(2, 6)
            off = rng.uniform(-0.1, 0.18) * wid
            for _ in range(run):
                lanes.append((u, centre(u) + off, rng.uniform(30, 60), rng.uniform(6, 13)))
                u += rng.uniform(22, 44)
                off += rng.uniform(-9, 9)
        u += rng.uniform(70, 170)
    lg = glow_grad(s, '#1a1e58', 0.42)
    for u_, v_, rx, ry in lanes:
        s.ellipse(u_, v_, rx, ry, lg, min(1.0, 0.8 * fade(absy(u_, v_))))
    # dense fine stars (gaussian across the band, clumped into star clouds), a few brighter ones
    fine = {0: [], 1: [], 2: [], 3: []}
    knots = [(rng.uniform(0, L), rng.gauss(0, wid * 0.15), rng.uniform(30, 70)) for _ in range(int(L / 110))]
    n = int(L * 2.4 * st)
    for i in range(n):
        if i % 3 == 0:
            ku, kv, kr = knots[rng.randrange(len(knots))]
            u, v = ku + rng.gauss(0, kr), kv + rng.gauss(0, kr * 0.45)
        else:
            u = rng.uniform(0, L)
            v = centre(u) + rng.gauss(0, wid * 0.3)
        k = bright(u) * fade(absy(u, v)) * math.exp(-(v - centre(u)) ** 2 / (2 * (wid * 0.45) ** 2))
        if rng.random() > k:
            continue
        if any(abs(u - lu) < lrx * 0.7 and abs(v - lv) < lry for lu, lv, lrx, lry in lanes[::1]) and rng.random() < 0.75:
            continue
        r = rng.random()
        if r < 0.6:
            fine[0].append((u, v, rng.uniform(0.35, 0.6)))
        elif r < 0.88:
            fine[1].append((u, v, rng.uniform(0.6, 0.9)))
        elif r < 0.98:
            fine[2].append((u, v, rng.uniform(0.9, 1.25)))
        else:
            fine[3].append((u, v, rng.uniform(1.25, 1.7)))
    circles(s, fine[0], '#dfe2ff', 0.55)
    circles(s, fine[1], '#eef0ff', 0.7)
    circles(s, fine[2], '#f8f4ff', 0.85)
    kn = glow_grad(s, '#e8e4ff', 0.5)
    for u_, v_, r_ in fine[3]:
        s.circle(u_, v_, r_ * 4.5, kn)
    circles(s, fine[3], '#ffffff', 0.95)
    s.close()


# --------------------------------------------------------------------------
# shared ground helpers (forest, lake, clearing, sky use these)
# --------------------------------------------------------------------------
def path_edges(nz, W, y_top, y_bot, amp=7):
    top = lambda x: y_top + amp * nz.fbm(x / 300)
    bot = lambda x: y_bot + amp * nz.fbm(x / 260 + 40)
    return top, bot


def ground_base(svg, W, top_fn, P, haze, x0=0, x1=None, step=30):
    x1 = W if x1 is None else x1
    g = svg.lin([(0, mix(P['gr_l'], haze, 0.35)), (0.1, mix(P['gr_l'], haze, 0.12)), (0.3, P['gr_m']),
                 (0.62, P['gr_d']), (1, P['gr_dd'])], 0, 500, 0, 720, user=True)
    svg.path(ridge_d(x0, x1, top_fn, VH, step), g)



# ==========================================================================
# CHARACTER
# ==========================================================================
C = {
    # v2 traveller (concept boards): terracotta cloak, cream scarf, dark brown hair, brown satchel, dark boots
    'cloak': '#b85a3c', 'cloak_d': '#7e3a2a', 'cloak_l': '#d9794e', 'cloak_sl': '#c66a46',
    'skin': '#f3d0b0', 'skin_d': '#dcae8c', 'blush': '#e59a86', 'eye': '#2e1f1c',
    'hair': '#3a2520', 'hair_l': '#5e3c2e', 'hair_d': '#271814',
    'leg_n': '#3c2e2e', 'leg_f': '#2a2022', 'boot': '#2b2124', 'boot_f': '#1d1719',
    'scarf': '#f1e3c4', 'scarf_d': '#d3bf98', 'scarf_l': '#fff7e6',
    'bag': '#8a5634', 'bag_l': '#a86c40', 'strap': '#5a3624', 'buckle': '#d8b46a',
}


def leg_path(hip, foot, col, w=4.4, L1=11.2, L2=11.6):
    dx, dy = foot[0] - hip[0], foot[1] - hip[1]
    d = min(math.hypot(dx, dy), L1 + L2 - 0.05)
    a = math.atan2(dy, dx)
    cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)
    A = math.acos(max(-1, min(1, cosA)))
    ka = a - A
    knee = (hip[0] + math.cos(ka) * L1, hip[1] + math.sin(ka) * L1)
    return ('<path d="M%s %sL%s %sL%s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" '
            'stroke-linejoin="round"/>' % (f(hip[0]), f(hip[1]), f(knee[0]), f(knee[1]), f(foot[0]), f(foot[1] - 1.6),
                                          col, f(w)))


def boot(foot, col, lift=0.0):
    x, y = foot
    return '<path d="%s" fill="%s"/>' % (smooth_closed([(x - 2.4, y - 3.2 - lift * 0.3), (x + 1.2, y - 3.6),
                                                        (x + 4.6, y - 1.4 + lift * 0.4), (x + 4.4, y),
                                                        (x - 2.6, y)]), col)


def t_head(s, ox=0.0, oy=0.0, closed=False):
    """Head: small light face, dark brown tousled hair (no hood). Facing right; centre ~(37.6, 29)."""
    T = lambda pts: [(x + ox, y + oy) for x, y in pts]
    # hair mass behind (back of the head)
    s.path(smooth_closed(T([(30.4, 31.5), (29.6, 25.6), (32.2, 20.8), (37.4, 18.4), (42.6, 19.6), (45.4, 23.4),
                            (44.4, 26), (40, 24.6), (35.6, 27.4), (34.8, 33.4), (32.4, 35.6)]), 0.85), C['hair'])
    # face
    s.path(smooth_closed(T([(35.4, 26.2), (40.8, 24.4), (44.6, 26.6), (45.4, 30.4), (43.8, 34.4), (39.6, 35.8),
                            (36, 34.2), (34.8, 30)]), 0.85), C['skin'])
    s.path(smooth_closed(T([(35.4, 26.6), (37.6, 26), (36.8, 30.6), (37.4, 34.6), (36, 34.2), (34.8, 30)]), 0.85),
           C['skin_d'], 0.7)
    # fringe and a lit strand
    s.path(smooth_closed(T([(34.2, 27.6), (35.6, 22.6), (39.8, 20.6), (44.2, 22.2), (45.8, 26.2), (43.6, 25.4),
                            (42.4, 27.6), (40.8, 25.6), (38.6, 28), (37.4, 25.8), (35.8, 30.4)]), 0.8), C['hair'])
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-linecap="round" opacity="0.85"/>' % (
        smooth_open(T([(33.4, 22.6), (37, 19.6), (41.6, 20.2)])), C['hair_l']))
    s.path(smooth_closed(T([(30.4, 31.5), (31.4, 34.2), (32.6, 36.6), (33.8, 33.4), (32.6, 30)]), 0.8), C['hair_d'])
    # ear, eye, cheek
    s.ellipse(36.6 + ox, 30.6 + oy, 1.1, 1.5, C['skin_d'])
    if closed:
        s.add('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="%s" stroke-width="0.6" stroke-linecap="round"/>' % (
            f(41.4 + ox), f(29.8 + oy), f(42.2 + ox), f(30.6 + oy), f(43 + ox), f(29.9 + oy), C['eye']))
    else:
        s.circle(42.4 + ox, 29.6 + oy, 0.7, C['eye'])
    s.circle(42.4 + ox, 32.4 + oy, 1.0, C['blush'], 0.55)


def traveller(dy=0.0, near_foot=(35, 92), far_foot=(28.5, 92), hem=0.0, arm=0.0, scarf=0.0,
              near_lift=0.0, far_lift=0.0):
    global DEC
    DEC = 2
    s = Svg(64, 96)
    hip = (31, 71 + dy)
    S = lambda pts: [(x, y + dy) for x, y in pts]
    # legs (far first)
    s.add(leg_path((hip[0] - 1, hip[1]), far_foot, C['leg_f']))
    s.add(boot(far_foot, C['boot_f'], far_lift))
    s.add(leg_path((hip[0] + 1, hip[1]), near_foot, C['leg_n']))
    s.add(boot(near_foot, C['boot'], near_lift))
    # scarf tail trailing behind (long, catches the wind)
    tail = S([(29.6, 38.4), (22.6, 39.8 + scarf * 0.3), (15.4, 42 + scarf), (9.6, 43.2 + scarf * 1.3),
              (10.4, 45.8 + scarf * 1.2), (16.6, 45.4 + scarf * 0.8), (23.4, 43.8 + scarf * 0.4), (29.4, 42.4)])
    s.path(smooth_closed(tail, 0.8), C['scarf_d'])
    s.path(smooth_closed(S([(29.4, 39.2), (22.6, 40.6 + scarf * 0.3), (15.6, 42.8 + scarf), (11, 43.9 + scarf * 1.3),
                            (16.4, 43.9 + scarf * 0.8), (23, 42.2 + scarf * 0.3), (29.2, 41)]), 0.8), C['scarf'], 0.8)
    for i in range(3):
        fx = 9.8 + i * 0.5
        fy = 43.6 + scarf * 1.3 + i * 0.9
        s.add('<path d="M%s %sl-2 %s" stroke="%s" stroke-width="0.5" stroke-linecap="round"/>' % (
            f(fx), f(fy + dy), f(0.6), C['scarf_d']))
    # cloak (to the knee, so boots and legs read clearly)
    cloak = S([(36.6, 38.4), (41.2, 41.6), (43.6, 50), (44.8, 61), (46.6 + hem * 0.3, 74.4), (43.6, 77.2), (34, 78),
               (24.6, 77.4), (19.4 - hem, 75.2), (20.8, 63), (22.6, 50.6), (25.2, 42.2), (30, 38.4)])
    s.path(smooth_closed(cloak, 0.85), C['cloak'])
    shade = S([(25.2, 42.2), (22.6, 50.6), (20.8, 63), (19.4 - hem, 75.2), (24.6, 77.4), (29.4, 77.8),
               (28.4, 63), (28.8, 48), (29.4, 40)])
    s.path(smooth_closed(shade, 0.85), C['cloak_d'], 0.8)
    rim = S([(41.4, 42.2), (43.6, 50), (44.8, 61), (46.6 + hem * 0.3, 74.4), (45, 75.6), (43, 61), (41.8, 51),
             (39.8, 43.4)])
    s.path(smooth_closed(rim, 0.85), C['cloak_l'], 0.85)
    # hem shadow + fold lines
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.1" stroke-linecap="round" opacity="0.6"/>' % (
        smooth_open(S([(20.4 - hem, 75.6), (30, 77.6), (44.4 + hem * 0.2, 76.6)])), C['cloak_d']))
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-linecap="round" opacity="0.5"/>' % (
        smooth_open(S([(33, 55), (32.4, 66), (31.6 - hem * 0.3, 77)])), C['cloak_d']))
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>' % (
        smooth_open(S([(39.5, 58), (40.5, 68), (41 + hem * 0.2, 77)])), C['cloak_d']))
    # satchel at the back hip + strap across the chest
    bag = S([(16.6, 58.6), (26.4, 58), (27.6, 63), (26.6, 69), (17.4, 69.4), (15.8, 64)])
    s.path(smooth_closed(bag, 0.7), C['bag'])
    flap = S([(16.4, 58.4), (26.6, 57.9), (27, 62.4), (21.8, 64), (16, 62.2)])
    s.path(smooth_closed(flap, 0.7), C['bag_l'])
    s.circle(21.8, 63.2 + dy, 0.9, C['buckle'])
    s.add('<path d="M%s %sL%s %s" stroke="%s" stroke-width="1.8" stroke-linecap="round"/>' % (
        f(40.4), f(41.6 + dy), f(24.6), f(59 + dy), C['strap']))
    # head
    t_head(s, 0, dy)
    # scarf wrap (in front of the neck)
    wrap = S([(29.2, 36.6), (37.8, 36.8), (42.6, 39), (40, 42.6), (31, 42.4), (27.4, 39.8)])
    s.path(smooth_closed(wrap, 0.8), C['scarf'])
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.7" opacity="0.7"/>' % (
        smooth_open(S([(29.6, 39.6), (36, 40.4), (40.8, 41)])), C['scarf_d']))
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.6" opacity="0.8"/>' % (
        smooth_open(S([(31, 37.6), (37.4, 37.8), (41.4, 39.4)])), C['scarf_l']))
    # near arm (sleeve + hand)
    sl = [(34.5, 43.5 + dy), (35.5 + arm * 0.5, 52 + dy), (36.6 + arm, 60 + dy)]
    s.path(smooth_closed(taper(sl, 6.2, 4.4), 0.8), C['cloak_sl'])
    s.path(smooth_closed(taper([(p[0] + 1.2, p[1]) for p in sl], 2.0, 1.4), 0.8), C['cloak_l'], 0.7)
    s.circle(36.9 + arm, 61.2 + dy, 1.7, C['skin_d'])
    DEC = 0
    return s


def traveller_sit():
    """Seated cross-legged, upright, eyes closed, hands in the lap (meditation), facing right."""
    global DEC
    DEC = 2
    s = Svg(64, 96)
    # satchel set down beside
    s.path(smooth_closed([(7, 86.4), (15.6, 85.8), (16.8, 89.2), (16, 92.6), (7.4, 92.8), (6.2, 89.6)], 0.7), C['bag'])
    s.path(smooth_closed([(6.8, 86.4), (15.8, 85.7), (16.1, 88.6), (11.4, 89.9), (6.6, 88.6)], 0.7), C['bag_l'])
    s.circle(11.4, 89.2, 0.8, C['buckle'])
    # crossed legs: far leg behind, near shin across the front, a boot tip
    s.path(smooth_closed([(16, 92.6), (17.5, 86.8), (26, 83.4), (38, 83), (48, 85), (53, 88.6), (52, 92.6),
                          (40, 93.2), (26, 93.2)], 0.85), C['leg_f'])
    s.path(smooth_closed([(29, 88.6), (40, 85.6), (49.5, 86.6), (51.8, 89.6), (44, 91.8), (33, 91.6)], 0.85),
           C['leg_n'])
    s.add(boot((47.4, 92.8), C['boot']))
    # cloak, upright torso, hem spread on the ground behind
    body = [(25.6, 59.4), (31, 57), (37.4, 58), (41.8, 62.4), (43.4, 72), (45.4, 82.4), (41.4, 86.4), (30, 87.8),
            (18, 89.2), (12.6, 88), (16.4, 78), (20.6, 67.6)]
    s.path(smooth_closed(body, 0.85), C['cloak'])
    s.path(smooth_closed([(25.6, 59.4), (20.6, 67.6), (16.4, 78), (12.6, 88), (18, 89.2), (27.6, 87.8),
                          (27.4, 72), (28.4, 61)], 0.85), C['cloak_d'], 0.8)
    s.path(smooth_closed([(41.8, 62.8), (43.4, 72), (45.4, 82.4), (43.8, 83.2), (41.8, 72), (40.2, 63.6)], 0.85),
           C['cloak_l'], 0.85)
    # scarf tail resting behind
    s.path(smooth_closed([(27.4, 60.2), (21.6, 62.4), (16.4, 67.4), (15.4, 72.6), (17.6, 72.4), (21, 67.2),
                          (25.6, 64.6), (29, 63)], 0.8), C['scarf_d'])
    # head (same as standing, lowered), eyes closed
    dx, dy = -4.6, 21.4
    t_head(s, dx, dy, closed=True)
    s.path(smooth_closed([(29.5 + dx, 37.4 + dy), (37.5 + dx, 37.8 + dy), (42.4 + dx, 40 + dy), (39 + dx, 42.6 + dy),
                          (31 + dx, 42.6 + dy), (27.8 + dx, 40 + dy)], 0.8), C['scarf'])
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.7" opacity="0.7"/>' % (
        smooth_open([(30 + dx, 40.2 + dy), (36 + dx, 40.8 + dy), (40.5 + dx, 41.4 + dy)]), C['scarf_d']))
    # arm resting, hands cupped in the lap
    sl = [(33, 63), (36.6, 72), (40.4, 80.4)]
    s.path(smooth_closed(taper(sl, 6.0, 4.6), 0.8), C['cloak_sl'])
    s.ellipse(41.4, 81, 2.4, 1.6, C['skin_d'])
    DEC = 0
    return s


def traveller_glow():
    global DEC
    DEC = 2
    s = Svg(64, 96)
    s.ellipse(35, 60, 25, 32, s.rad([(0, '#fffbe8', 1), (0.18, '#fff0b8', 0.85), (0.45, '#ffd98a', 0.4),
                                     (0.75, '#ffb878', 0.12), (1, '#ffb878', 0)]))
    s.ellipse(39.6, 60, 6, 9, s.rad([(0, '#ffffff', 1), (0.5, '#fffbe8', 0.8), (1, '#fff6d8', 0)]))
    DEC = 0
    return s


FIG_SCALE = 1.15   # figure drawn at 75 units tall, scaled about the feet (32,92) to fill the 96-unit frame


def build_traveller():
    frames = {
        'idle': traveller(),
        'walk-1': traveller(dy=0.8, near_foot=(41.5, 92), far_foot=(21, 91), hem=2.2, arm=-3.2, scarf=1.6,
                            far_lift=2),
        'walk-2': traveller(dy=-1.0, near_foot=(31.6, 92), far_foot=(29, 86.4), hem=0.6, arm=0, scarf=-0.8,
                            far_lift=3),
        'walk-3': traveller(dy=0.8, near_foot=(21, 91), far_foot=(41.5, 92), hem=2.2, arm=3.2, scarf=1.6,
                            near_lift=2),
        'walk-4': traveller(dy=-1.0, near_foot=(29, 86.4), far_foot=(31.6, 92), hem=0.6, arm=0, scarf=-0.8,
                            near_lift=3),
        'sit': traveller_sit(),
        'glow': traveller_glow(),
    }
    for fr in frames.values():
        fr.wrap = 'translate(32 92) scale(%g) translate(-32 -92)' % FIG_SCALE
    return frames


# ==========================================================================
# COMMON
# ==========================================================================
def build_common():
    global DEC
    DEC = 2
    out = {}
    s = Svg(16, 12)
    s.path('M1 6C3.6 0.6 10 0.2 14.8 3.4L12.8 6L14.8 8.6C10 11.8 3.6 11.4 1 6Z',
           s.lin([(0, '#fff0f7'), (0.6, '#f7b7d6'), (1, '#ea8fc0')], 0, 0, 1, 0.3))
    s.add('<path d="M2.4 6Q7 5.2 11.5 6" fill="none" stroke="#e58ab8" stroke-width="0.5" opacity="0.6"/>')
    out['petal'] = s
    s = Svg(64, 64)
    s.circle(32, 32, 32, s.rad([(0, '#ffffff', 1), (0.18, '#ffffff', 0.9), (0.4, '#ffffff', 0.42),
                                (0.7, '#ffffff', 0.12), (1, '#ffffff', 0)]))
    out['orb'] = s
    s = Svg(16, 16)
    s.circle(8, 8, 8, s.rad([(0, '#fffde8', 1), (0.25, '#f6f7a8', 0.9), (0.55, '#d9ef7c', 0.3), (1, '#c8e870', 0)]))
    out['firefly'] = s
    s = Svg(16, 16)
    s.circle(8, 8, 8, s.rad([(0, '#ffffff', 0.7), (0.4, '#ffffff', 0.18), (1, '#ffffff', 0)]))
    s.path('M8 0.6Q8.9 7.1 15.4 8Q8.9 8.9 8 15.4Q7.1 8.9 0.6 8Q7.1 7.1 8 0.6Z', '#ffffff')
    s.circle(8, 8, 1.4, '#ffffff')
    out['star'] = s
    DEC = 0
    s = Svg(512, 160)
    rng = random.Random('mist')
    g = s.rad([(0, '#ffffff', 0.5), (0.45, '#ffffff', 0.3), (0.8, '#ffffff', 0.08), (1, '#ffffff', 0)])
    for _ in range(14):
        x = rng.uniform(110, 402)
        y = rng.uniform(62, 98)
        rx = rng.uniform(70, 110) * (1 - abs(x - 256) / 400)
        s.ellipse(x, y, rx, rx * rng.uniform(0.38, 0.5), g)
    out['mist'] = s
    DEC = 2
    s = Svg(96, 28)
    s.add('<ellipse cx="48" cy="14" rx="44" ry="11" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.8"/>')
    s.add('<ellipse cx="48" cy="14.6" rx="34" ry="8" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.4"/>')
    s.add('<ellipse cx="48" cy="12.6" rx="44" ry="10.4" fill="none" stroke="#ffffff" stroke-width="0.6" opacity="0.35"/>')
    out['ripple'] = s
    DEC = 0
    s = Svg(1280, 720)
    sx, sy = 1180, -120
    rng = random.Random('rays')
    for ang, wd, a in ((1.95, 70, 0.22), (2.1, 40, 0.18), (2.25, 110, 0.14), (2.42, 60, 0.18), (2.6, 90, 0.1),
                       (1.8, 50, 0.12)):
        L = 1250
        x2, y2 = sx + math.cos(ang) * L, sy + math.sin(ang) * L
        nx, ny = -math.sin(ang), math.cos(ang)
        g = s.lin([(0, '#fff4d8', a), (0.55, '#fff4d8', a * 0.5), (1, '#fff4d8', 0)], sx, sy, x2, y2, user=True)
        s.path(poly([(sx + nx * 10, sy + ny * 10), (x2 + nx * wd, y2 + ny * wd), (x2 - nx * wd, y2 - ny * wd),
                     (sx - nx * 10, sy - ny * 10)]), g)
    out['sunrays'] = s
    DEC = 2
    out['chime'] = chime_svg()
    out['stone'] = stone_svg()
    out['npc'] = npc_svg()
    out['npc'].wrap = 'translate(32 92) scale(%g) translate(-32 -92)' % FIG_SCALE
    out['npc-sit'] = npc_sit_svg()
    out['npc-sit'].wrap = 'translate(32 92) scale(%g) translate(-32 -92)' % FIG_SCALE
    DEC = 0
    return out


def chime_svg():
    """Wind chime hanging from the arched tip of a slender bamboo pole on a small stone.
    Anchor = bottom centre (24, 96); the engine sways it by rotating about that point."""
    s = Svg(48, 96)
    pole, pole_d, pole_l = '#8c9a5c', '#5d6a3e', '#c9d49a'
    s.circle(32, 40, 20, glow_grad(s, '#fff1c0', 0.5))
    # stone base
    s.path(smooth_closed([(12, 96), (13.6, 90.4), (20, 87.6), (29, 87.8), (35, 90.6), (36.4, 96)], 0.8), '#7d80a4')
    s.path(smooth_closed([(15, 90.6), (20.6, 88.4), (28, 88.6), (31, 90.2), (24, 91.4)], 0.8), '#b9b9d6')
    # pole: slight lean, arching over to the right at the top
    pts = [(23.4, 90), (23.2, 60), (23.8, 32), (25.6, 16), (29.6, 9.4), (34.6, 8.2)]
    s.path(smooth_closed(taper(pts, 3.4, 1.8), 0.9), pole)
    s.path(smooth_closed(taper([(x - 0.8, y) for x, y in pts[:4]], 1.0, 0.6), 0.9), pole_d, 0.7)
    s.path(smooth_closed(taper([(x + 0.7, y) for x, y in pts], 0.8, 0.5), 0.9), pole_l, 0.7)
    for y in (74, 52, 30):  # bamboo nodes
        s.rect(21.4, y, 4, 1.1, pole_d)
    s.path('M24.6 22Q20 19.6 17.4 21.4Q20.6 22.8 24.4 23.6Z', '#7fa062')  # a leaf
    # chime: string, bronze cap, four tubes, clapper, paper wind-catcher
    s.add('<path d="M33.6 9V20" stroke="#f3e2c0" stroke-width="0.5"/>')
    s.path('M28.8 23.4Q29.4 19.8 33.6 19.6Q37.8 19.8 38.4 23.4Z', '#d6a856')
    s.rect(28.4, 23, 10.4, 1.1, '#a8823e')
    for x, ln in ((29.4, 15), (32, 19.5), (34.6, 17), (37.2, 12.5)):
        s.add('<path d="M%s 24.1V25.6" stroke="#d9c49a" stroke-width="0.4"/>' % f(x))
        s.rect(x - 0.85, 25.6, 1.7, ln, '#e8c872')
        s.rect(x - 0.85, 25.6, 0.55, ln, '#fff3c8', 0.9)
    s.add('<path d="M33.6 24.1V50" stroke="#f3e2c0" stroke-width="0.45"/>')
    s.circle(33.6, 38.6, 1.5, '#c99a48')
    s.path('M32 50L35.2 50Q36 57.6 34.6 65L31.8 64.2Q32.6 57.6 32 50Z', '#f7f1e4')
    s.path('M34.4 50L35.2 50Q36 57.6 34.6 65L33.8 64.8Q34.6 57.6 34.4 50Z', '#e2d6c4', 0.8)
    s.circle(33.6, 33, 11, glow_grad(s, '#fffbe6', 0.45))
    return s


def stone_svg():
    s = Svg(96, 40)
    body = [(6, 21), (14, 13), (34, 9.6), (62, 9.4), (84, 12.4), (92, 19.4), (90.4, 27.4), (80, 32), (48, 34),
            (16, 32.4), (5, 27.4)]
    s.path(smooth_closed(body, 0.9), s.lin([(0, '#9ea0c6'), (0.55, '#6f729c'), (1, '#4c4f7c')]))
    top = [(10, 18.6), (20, 12.8), (48, 10.4), (76, 11.8), (88, 17.4), (78, 21.4), (48, 23), (18, 22)]
    s.path(smooth_closed(top, 0.9), s.lin([(0, '#c6c3dc'), (0.6, '#d8cfe0'), (1, '#f1dccc')], 0, 0, 1, 0))
    s.path(blob(64, 14.6, 14, 3.2, random.Random('stone-hl')), '#fbeee2', 0.75)
    s.path(scallop(28, 13.8, 11, 2.8, random.Random('stone-moss'), 10, 0.3), '#8fb887', 0.9)
    s.add('<path d="M10 30Q48 37 88 29" fill="none" stroke="#e8e6ff" stroke-width="1" opacity="0.45"/>')
    return s


def npc_svg():
    s = Svg(64, 96)
    robe, robe_d, robe_l = '#6f7a66', '#4a5246', '#a3ad92'   # v2: muted grey-green cloak
    skin, beard = '#e9c4a4', '#f3eee6'
    # staff
    s.add('<path d="M50.8 18Q49.6 56 51.4 92" fill="none" stroke="#6e5238" stroke-width="2.4" '
          'stroke-linecap="round"/>')
    s.circle(50.8, 18.6, 2.6, '#8a6a48')
    s.path('M49.4 24L53.6 24.6L53 31L49.8 30.4Z', '#c58b54')
    # feet
    s.add(boot((29, 92), '#3e3230'))
    s.add(boot((37, 92), '#4c3d38'))
    # robe (hunched)
    body = [(24, 42), (30, 37.6), (38.6, 38), (43.6, 43), (45.8, 55), (46.6, 70), (46.2, 84), (40, 88.4), (28, 88.6),
            (20, 87.4), (17.4, 72), (17.2, 56), (19, 47)]
    s.path(smooth_closed(body, 0.85), robe)
    s.path(smooth_closed([(24, 42), (19, 47), (17.2, 56), (17.4, 72), (20, 87.4), (27, 88.4), (27, 66), (28, 48),
                          (30, 39)], 0.85), robe_d, 0.85)
    s.path(smooth_closed([(43.6, 43.4), (45.8, 55), (46.6, 70), (46.2, 83), (44.6, 83), (44.4, 70), (43.6, 55),
                          (41.6, 44.4)], 0.85), robe_l, 0.7)
    # gourd on the hip
    s.path(blob(20, 66, 3.2, 4.4, random.Random('gourd'), 7, 0.05), '#c98f4c')
    s.circle(20, 60.6, 2.0, '#c98f4c')
    # face & beard
    s.ellipse(40.4, 36.6, 4.6, 4.8, skin)
    s.path(smooth_closed([(36.4, 38.6), (41.2, 38.2), (45.2, 39.6), (44.6, 47), (41.6, 55.4), (39.6, 50),
                          (36.8, 43.6)], 0.85), beard)
    s.circle(42.6, 35.6, 0.6, '#3a2a2e')
    s.add('<path d="M41.4 34.2Q42.8 33.6 44 34.2" fill="none" stroke="%s" stroke-width="0.8" '
          'stroke-linecap="round"/>' % beard)
    # sleeve reaching to the staff
    s.path(smooth_closed(taper([(38, 44), (44, 50), (49, 52.6)], 6.4, 4.8), 0.8), mix(robe, robe_l, 0.3))
    s.circle(50.2, 52.4, 2.3, skin)
    # conical straw hat
    s.path('M10.6 35.4Q24 30 32.6 18.8Q41 30.4 57 34.6Q52.6 38 32.8 35.4Q20 37.6 10.6 35.4Z', '#dcc38c')
    s.path('M32.6 18.8Q41 30.4 57 34.6Q52.6 38 36 35.6Q38 27 32.6 18.8Z', '#f1dca6', 0.8)
    s.path('M10.6 35.4Q20 37.6 32.8 35.4Q52.6 38 57 34.6Q56 37.4 50 38.4Q32.6 39.6 14 38.2Q10.8 37.4 10.6 35.4Z',
           '#a88e5e')
    s.circle(32.6, 19.4, 1.4, '#a88e5e')
    return s


def npc_sit_svg():
    """v2.2: the older traveller seated cross-legged on the ground, gazing up (the Silent Sky's
    cliff); his staff laid down behind him, the straw hat tipped back. Faces right."""
    s = Svg(64, 96)
    robe, robe_d, robe_l = '#6f7a66', '#4a5246', '#a3ad92'
    skin, beard = '#e9c4a4', '#f3eee6'
    # the staff laid on the ground behind him
    s.add('<path d="M6.4 91.2Q30 89.6 54.6 88.6" fill="none" stroke="#6e5238" stroke-width="2.2" '
          'stroke-linecap="round"/>')
    s.circle(54.6, 88.6, 2.1, '#8a6a48')
    # crossed legs: the robe spread on the ground, the near shin across, a boot tip
    s.path(smooth_closed([(13.6, 92.6), (15.6, 86.8), (24, 83.4), (36, 82.8), (46.4, 84.6), (52, 88.2),
                          (51, 92.6), (38, 93.2), (24, 93.2)], 0.85), robe_d)
    s.path(smooth_closed([(28, 88.6), (38, 85.6), (47.4, 86.4), (50, 89.6), (42, 91.6), (31, 91.4)], 0.85), robe)
    s.add(boot((47.2, 92.8), '#3e3230'))
    # the seated body, leaning back a little to look up
    body = [(25.4, 57.6), (31.4, 55), (37.8, 56.2), (41.6, 61), (43, 70), (44.6, 80), (41, 85.4), (30, 86.8),
            (18.6, 88), (15, 86.4), (18, 76), (20.8, 64.6)]
    s.path(smooth_closed(body, 0.85), robe)
    s.path(smooth_closed([(25.4, 57.6), (20.8, 64.6), (18, 76), (15, 86.4), (18.6, 88), (26.4, 86.8), (26.2, 72),
                          (27.8, 60)], 0.85), robe_d, 0.85)
    s.path(smooth_closed([(41.6, 61.4), (43, 70), (44.6, 80), (43, 80.6), (41.4, 70), (39.8, 62.2)], 0.85),
           robe_l, 0.7)
    # gourd on the hip
    s.path(blob(17.6, 80.4, 3.0, 4.2, random.Random('gourd-sit'), 7, 0.05), '#c98f4c')
    s.circle(17.8, 75.4, 1.9, '#c98f4c')
    # the conical straw hat, tipped back behind the head (the standing figure's hat, moved and rotated)
    s.open('transform="rotate(-30 39 44) translate(-2.6 8.2)"')
    s.path('M10.6 35.4Q24 30 32.6 18.8Q41 30.4 57 34.6Q52.6 38 32.8 35.4Q20 37.6 10.6 35.4Z', '#dcc38c')
    s.path('M32.6 18.8Q41 30.4 57 34.6Q52.6 38 36 35.6Q38 27 32.6 18.8Z', '#f1dca6', 0.8)
    s.path('M10.6 35.4Q20 37.6 32.8 35.4Q52.6 38 57 34.6Q56 37.4 50 38.4Q32.6 39.6 14 38.2Q10.8 37.4 10.6 35.4Z',
           '#a88e5e')
    s.circle(32.6, 19.4, 1.4, '#a88e5e')
    s.close()
    # the face, tilted up, and the beard swung forward
    s.ellipse(39.6, 49.8, 4.6, 4.8, skin)
    s.path(smooth_closed([(36, 52.2), (40.8, 53.2), (45.6, 51.8), (46.6, 56.2), (44, 61.4), (40.6, 58.6),
                          (36.8, 55.4)], 0.85), beard)
    s.circle(42.8, 48, 0.6, '#3a2a2e')
    s.add('<path d="M41.6 46.4Q43 45.4 44.4 45.8" fill="none" stroke="%s" stroke-width="0.8" '
          'stroke-linecap="round"/>' % beard)
    # sleeve to the knee, the hand resting on it
    s.path(smooth_closed(taper([(36.4, 60), (41, 68.6), (44.6, 76.4)], 6.2, 4.6), 0.8), mix(robe, robe_l, 0.3))
    s.circle(45.2, 77.8, 2.2, skin)
    return s


# ==========================================================================
# main
# ==========================================================================
def write_world(name, layers, layout):
    report = []
    W = layout['width']
    layout['layers'] = []
    for key, sf, depth in LAYERS:
        svg = layers[key]
        w = layer_w(W, sf)
        assert svg.w == w, (name, key, svg.w, w)
        layout['layers'].append({'key': key, 'file': key + '.svg', 'scrollFactor': sf, 'depth': depth,
                                 'width': w, 'height': VH})
        report.append((name + '/' + key + '.svg',) + svg.save(os.path.join(name, key + '.svg')))
    if 'water' in layers:
        report.append((name + '/water.svg',) + layers['water'].save(os.path.join(name, 'water.svg')))
    order = ['world', 'width', 'height', 'band', 'spawn', 'exit', 'tint', 'layers', 'points', 'cosmic']
    lay = {k: layout[k] for k in order if k in layout}
    with open(os.path.join(OUT, name, 'layout.json'), 'w') as fh:
        json.dump(lay, fh, indent=2)
        fh.write('\n')
    return report


# Every world lives in tools/art/<name>.py. Each file is executed in a copy of this
# module's namespace (so it can use every helper above directly) and must define
# build_<name>() -> (layers, layout). Journey order (v2.1, no village):
WORLDS = ['forest', 'lake', 'mountain', 'valley', 'sky', 'clearing']


def extra_builder(name):
    path = os.path.join(ROOT, 'tools', 'art', name + '.py')
    if not os.path.exists(path):
        return None
    ns = dict(globals())
    with open(path) as fh:
        exec(compile(fh.read(), path, 'exec'), ns)
    return ns['build_' + name]


def main():
    """python3 tools/gen-art.py [world ...]  (no args: everything)"""
    import sys
    global DEC
    want = set(sys.argv[1:])
    report = []
    DEC = 0
    for name in WORLDS:
        if want and name not in want:
            continue
        builder = extra_builder(name)
        if builder is None:
            continue
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        layers, layout = builder()
        report += write_world(name, layers, layout)
    if not want or 'traveller' in want:
        for k, svg in build_traveller().items():
            report.append(('traveller/' + k + '.svg',) + svg.save(os.path.join('traveller', k + '.svg')))
    if not want or 'common' in want:
        for k, svg in build_common().items():
            report.append(('common/' + k + '.svg',) + svg.save(os.path.join('common', k + '.svg')))
    for name, _, size in report:
        print('%-26s %8.1f KB' % (name, size / 1024))


if __name__ == '__main__':
    main()
