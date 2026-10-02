#!/usr/bin/env python3
"""
gen-art.py - procedural SVG art for "The Quest for the Miracle".

Pure Python 3 standard library, fully deterministic (every asset uses its own
seeded random.Random), so re-running produces byte-identical output.

    python3 tools/gen-art.py            # writes everything into public/assets/

Output matches docs/ASSET-CONTRACT.md:
    public/assets/<world>/{sky,far,mid,near,ground,fore}.svg + layout.json
    public/assets/lake/water.svg
    public/assets/traveller/{idle,walk-1..4,sit,glow}.svg
    public/assets/common/{petal,orb,firefly,star,mist,ripple,sunrays,chime,stone,npc}.svg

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


# ==========================================================================
# FOREST (prologue trailhead + Forest of Noise)
# ==========================================================================
FOREST_W = 3840
F_HAZE = '#ecd6ee'
F_PAL = {
    'trunk': '#4a3140', 'trunk_l': '#a3705a',
    'leaf_dd': '#1c4449', 'leaf_d': '#2a615f', 'leaf_m': '#468a74', 'leaf_l': '#80bd86', 'leaf_h': '#dcedaa',
    'bl_dd': '#7d4396', 'bl_d': '#a95db4', 'bl_m': '#d98bd0', 'bl_l': '#f4b4df', 'bl_h': '#ffe4f3',
    'rock_dd': '#545b80', 'rock_d': '#737b9f', 'rock_m': '#9ea5c6', 'rock_l': '#d6d6ea', 'moss': '#7fb07a',
    'gr_dd': '#1f4644', 'gr_d': '#2f6656', 'gr_m': '#4f8f66', 'gr_l': '#84bb78', 'gr_h': '#d2e6a0',
    'path_d': '#b79c86', 'path_m': '#d8c1a4', 'path_l': '#efdfc4',
}
F_SHADOW = '#3a2f5c'


def forest_density(X):
    """0..1 tree density along the forest (world coords)."""
    d = 0.35 + 0.65 * smoothstep(700, 1300, X)
    d *= 1 - 0.45 * smoothstep(3150, 3400, X)
    d *= 1 - 0.6 * smoothstep(3550, 3800, X)
    return d


def build_forest():
    W = FOREST_W
    out = {}
    # ---------------- sky
    sky = sky_layer(
        [(0, '#6d88d2'), (0.26, '#9a9ade'), (0.46, '#c8a8e2'), (0.64, '#edc2de'), (0.8, '#fad7d6'), (1, '#fde6dc')],
        sun=(1070, 105), sun_r=46, glow_cols=('#fff4d6', '#ffe0bf', '#ffc9d8'),
        clouds=[(520, 260, 760, 170, '#fff3f4', '#dcaedd', 0.8), (180, 110, 360, 70, '#f7e6f6', '#b6a2df', 0.55),
                (930, 330, 420, 90, '#fff1ee', '#e2b1d8', 0.6), (1180, 250, 260, 60, '#fff6ee', '#e8bcd8', 0.5)],
        haze=F_HAZE, horizon=470,
        rays=[(2.2, 60, 0.14), (2.45, 90, 0.1), (2.0, 40, 0.12), (1.8, 70, 0.07)], seed='forest-sky')
    out['sky'] = sky
    # ---------------- far: pale karst cliffs fading into haze
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('forest-far')
    nz = Noise('forest-far-n')
    back = toward(F_PAL, F_HAZE, 0.8)
    front = toward(F_PAL, F_HAZE, 0.66)
    far.path(ridge_d(0, lwf, lambda x: 420 - 60 * (0.5 + 0.5 * nz.fbm(x / 260)), VH), back['rock_m'])
    tiny = lambda P: (lambda x, y: pine_tree(far, x, y + 4, rng.uniform(34, 56), rng, P, 1, lod=0.2))
    for x in place_along(rng, 40, lwf, lambda x: rng.uniform(170, 320)):
        pillar(far, x, 470, rng.uniform(80, 160), rng.uniform(150, 330), rng, back, 1, lod=0.3)
    vband(far, lwf, 250, 470, F_HAZE, 0, 0.55)
    for x in place_along(rng, 110, lwf, lambda x: rng.uniform(260, 420)):
        if rng.random() < 0.8:
            big = rng.random() < 0.3
            pillar(far, x, 480, rng.uniform(170, 240) if big else rng.uniform(100, 170),
                   rng.uniform(380, 450) if big else rng.uniform(200, 320), rng, front, 1, lod=0.5,
                   cap=tiny(front) if rng.random() < 0.6 else None)
    far.path(ridge_d(0, lwf, lambda x: 452 - 22 * (0.5 + 0.5 * nz.fbm(x / 140 + 9)), VH),
             mix(front['gr_m'], F_HAZE, 0.3))
    vband(far, lwf, 330, 470, F_HAZE, 0, 0.75, extend=VH)
    out['far'] = far
    # ---------------- mid: hazy pines, blossom trees and pillars
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('forest-mid')
    nz = Noise('forest-mid-n')
    P1 = toward(F_PAL, F_HAZE, 0.5)
    P2 = toward(F_PAL, F_HAZE, 0.4)
    for x in place_along(rng, 0, lwm, lambda x: rng.uniform(380, 640)):
        pillar(mid, x, 470, rng.uniform(120, 200), rng.uniform(170, 290), rng, P1, 1, lod=0.7,
               cap=(lambda px, py: pine_tree(mid, px, py + 6, rng.uniform(50, 80), rng, P1, 1, lod=0.4))
               if rng.random() < 0.5 else None)
    base = lambda x: 470 - 14 * nz.fbm(x / 200)
    mid.path(ridge_d(0, lwm, base, VH), mix(P2['gr_m'], F_HAZE, 0.1))
    items = []
    for x in place_along(rng, 30, lwm, lambda x: rng.uniform(110, 220) / (0.3 + forest_density(to_world(x, 0.35)))):
        items.append(x)
    for x in items:
        by = base(x) + rng.uniform(2, 10)
        if rng.random() < 0.4:
            pine_tree(mid, x, by, rng.uniform(130, 220), rng, P2, 1, lod=0.55)
        else:
            blossom_tree(mid, x, by, rng.uniform(140, 210), rng, P2, 1, depth=2, lod=0.45)
    vband(mid, lwm, 400, 480, F_HAZE, 0, 0.55, extend=VH)
    out['mid'] = mid
    # ---------------- near: full-colour trees, rocks, shafts of light
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('forest-near')
    nz = Noise('forest-near-n')
    P = toward(F_PAL, F_HAZE, 0.14)
    nbase = lambda x: 494 - 10 * nz.fbm(x / 180)
    g = near.lin([(0, mix(P['gr_l'], F_HAZE, 0.2)), (0.25, P['gr_m']), (1, P['gr_d'])], 0, 480, 0, 720, user=True)
    near.path(ridge_d(0, lwn, nbase, VH), g)
    trees = []
    x = -60
    while x < lwn + 60:
        X = to_world(x, 0.7)
        dns = forest_density(X)
        gap = nz.fbm(x / 500 + 3) > 0.35   # occasional clearings = negative space
        if not gap and rng.random() < 0.3 + 0.7 * dns:
            trees.append((x + rng.uniform(-30, 30), rng.random()))
        x += rng.uniform(190, 300) / (0.35 + 0.8 * dns)
    shafts = []
    for tx, kind in trees:
        by = nbase(tx) + rng.uniform(6, 18)
        size = rng.random()
        hs = rng.uniform(600, 720) if size > 0.85 else (rng.uniform(230, 310) if size < 0.25 else rng.uniform(350, 520))
        if kind < 0.5:
            blossom_tree(near, tx, by, hs, rng, P, 1, depth=3, lod=1.0, spread=1.05)
        else:
            pine_tree(near, tx, by, hs * 0.92, rng, P, 1, lod=1.0)
        if rng.random() < 0.6:
            boulder(near, tx + rng.uniform(-90, 90), by + 6, rng.uniform(40, 90), rng.uniform(26, 50), rng, P, 1)
        if rng.random() < 0.7:
            bush(near, tx + rng.uniform(-120, 120), by + 8, rng.uniform(60, 110), rng.uniform(30, 50), rng, P, 1,
                 flowers=P['bl_l'] if rng.random() < 0.6 else None)
        shafts.append(tx)
    vband(near, lwn, 430, 520, F_HAZE, 0, 0.4)
    # soft shafts of sunlight between the trees (from the upper right)
    for i in range(0, len(shafts) - 1, 2):
        xm = (shafts[i] + shafts[i + 1]) / 2
        if rng.random() < 0.75:
            light_shaft(near, xm + 140, rng.uniform(40, 90), xm - 60, rng.uniform(120, 200), -20, 520,
                        '#fff3d0', rng.uniform(0.12, 0.2))
    out['near'] = near
    # ---------------- ground
    out['ground'] = forest_ground()
    # ---------------- fore
    out['fore'] = forest_fore()
    layout = {
        'world': 'forest', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 160, 'y': 590}, 'exit': {'x': 3720},
        'tint': {'ambient': '#f6e9ff', 'shadow': F_SHADOW},
        'points': {
            'npc': {'x': 600, 'y': 578},
            'chime': {'x': 3420, 'y': 548},
            'falseGlimmers': [{'x': 1180, 'y': 492}, {'x': 1960, 'y': 668}, {'x': 2640, 'y': 486}],
            'hiddenLights': [{'x': 1500, 'y': 586}, {'x': 1850, 'y': 578}, {'x': 2200, 'y': 592},
                             {'x': 2550, 'y': 582}, {'x': 2900, 'y': 590}, {'x': 3200, 'y': 580}],
            'exitMist': {'x': 3700, 'y': 560},
        },
    }
    return out, layout


def path_edges(nz, W, y_top, y_bot, amp=7):
    top = lambda x: y_top + amp * nz.fbm(x / 300)
    bot = lambda x: y_bot + amp * nz.fbm(x / 260 + 40)
    return top, bot


def ground_base(svg, W, top_fn, P, haze, x0=0, x1=None, step=30):
    x1 = W if x1 is None else x1
    g = svg.lin([(0, mix(P['gr_l'], haze, 0.35)), (0.1, mix(P['gr_l'], haze, 0.12)), (0.3, P['gr_m']),
                 (0.62, P['gr_d']), (1, P['gr_dd'])], 0, 500, 0, 720, user=True)
    svg.path(ridge_d(x0, x1, top_fn, VH, step), g)


def forest_ground():
    W = FOREST_W
    s = Svg(W, VH)
    rng = random.Random('forest-ground')
    nz = Noise('forest-ground-n')
    P = F_PAL
    top = lambda x: 506 - 8 * nz.fbm(x / 160)
    ground_base(s, W, top, P, F_HAZE)
    # broad sun patches and cool shade patches (dappled light)
    sunp = glow_grad(s, '#fff0b8', 0.5)
    shd = glow_grad(s, '#3b3a78', 0.35)
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 420)):
        s.ellipse(x, rng.uniform(600, 690), rng.uniform(160, 300), rng.uniform(26, 50), shd)
    for x in place_along(rng, 100, W, lambda x: rng.uniform(180, 320)):
        s.ellipse(x, rng.uniform(540, 640), rng.uniform(90, 200), rng.uniform(14, 30), sunp)
    # path
    ptop, pbot = path_edges(nz, W, 568, 612)

    def path_shape(pad):
        xs = list(range(-20, W + 40, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    s.path(path_shape(6), P['path_d'], 0.35)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.5, P['path_m']), (1, P['path_d'])]))
    # dappled light on the path
    for x in place_along(rng, 60, W, lambda x: rng.uniform(70, 160)):
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-12, 12), rng.uniform(26, 70), rng.uniform(3, 7),
                  '#fff6dc', rng.uniform(0.18, 0.32))
    # pebbles
    peb = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 110)):
        peb.append((x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(3, 7), rng.uniform(1.6, 3)))
    s.add('<g fill="%s">%s</g>' % (P['path_d'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a), f(b + 1), f(c), f(d)) for a, b, c, d in peb)))
    s.add('<g fill="%s">%s</g>' % (P['path_l'], ''.join('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (
        f(a - 1), f(b), f(c * 0.7), f(d * 0.6)) for a, b, c, d in peb)))
    # back edge: shrubs, boulders, flowers (behind the walk band)
    items = []
    for x in place_along(rng, 20, W, lambda x: rng.uniform(90, 200)):
        items.append((top(x) + rng.uniform(8, 30), x))
    items.sort()
    for y, x in items:
        r = rng.random()
        if r < 0.45:
            bush(s, x, y + 14, rng.uniform(50, 110), rng.uniform(26, 46), rng, P, 1,
                 flowers=rng.choice([P['bl_l'], '#fff4fb', P['bl_m']]) if rng.random() < 0.7 else None)
        elif r < 0.7:
            boulder(s, x, y + 14, rng.uniform(34, 80), rng.uniform(22, 44), rng, P, 1)
        else:
            s.path(tufts_d([(x, y + 14, rng.uniform(18, 30), 7)], rng), P['gr_d'])
    # trailhead: stone lantern + small blossom tree near the start
    blossom_tree(s, 90, 540, 300, random.Random('trail-tree'), P, 1, depth=3, lod=1.0, spread=1.1, lean=0.15)
    stone_lantern(s, 330, 536, 1.0, P)
    # the chime clearing: a flat stone base behind the chime point
    s.ellipse(3420, 552, 60, 10, P['path_m'], 0.6)
    # grass texture over everything
    blades_d, blades_m, blades_l = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(14, 34)):
        y = top(x) + rng.uniform(4, 26)
        blades_l.append((x, y, rng.uniform(9, 16), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(540, 660)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 6])
        blades_m.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 40)):
        blades_d.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(blades_l, rng), P['gr_h'], 0.7)
    s.path(tufts_d(blades_m, rng), P['gr_l'], 0.8)
    s.path(tufts_d(blades_d, rng), P['gr_d'])
    # low flowering clumps cut by the bottom edge (below the walk band)
    for x in place_along(rng, 150, W, lambda x: rng.uniform(420, 760)):
        bush(s, x, 742, rng.uniform(130, 210), rng.uniform(44, 64), rng, P, 1,
             flowers=rng.choice([P['bl_m'], '#fff4fb', P['bl_l']]))
    # flowers: pink, white, a few softly glowing gold ones (slightly magical)
    pinks, whites, glows = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 70)):
        y = rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 715)])
        (pinks if rng.random() < 0.55 else whites).append((x, y, rng.uniform(1.8, 3.4)))
    for x in place_along(rng, 200, W, lambda x: rng.uniform(260, 520)):
        y = rng.choice([rng.uniform(top(x) + 14, ptop(x) - 8), rng.uniform(pbot(x) + 14, 690)])
        glows.append((x, y))
    flower_dots(s, pinks, '#f39bd0', '#ffe6f4')
    flower_dots(s, whites, '#fbf4ff', '#ffe9a8')
    gg = glow_grad(s, '#ffe9a8', 0.8)
    for x, y in glows:
        s.circle(x, y, 16, gg)
        s.circle(x, y, 2.6, '#fff8d8')
    # exit: path dissolves into luminous mist
    s.circle(3800, 540, 360, glow_grad(s, '#fff4f2', 0.85))
    s.rect(3500, 440, W - 3500, 280, s.lin([(0, F_HAZE, 0), (1, F_HAZE, 0.7)], 3500, 0, W, 0, user=True))
    return s


def forest_fore():
    W = layer_w(FOREST_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('forest-fore')
    P = toward(toward(F_PAL, F_SHADOW, 0.1), '#c7a3dc', 0.12)
    bl = s.blur(2.4)
    # blossom branches dipping in from the top (framing only)
    for lx, side in ((200, -1), (1750, 1), (3000, -1), (4300, 1)):
        fore_branch(s, lx, side, rng, P, rng.uniform(380, 460), bl)
    # grass & blossom shrubs along the bottom edge (below the walk band)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(260, 520)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(716, 740), rng.uniform(30, 64), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in place_along(rng, 600, W, lambda x: rng.uniform(900, 1400)):
        bush(s, x, 745, rng.uniform(140, 220), rng.uniform(60, 90), rng, P, 1, flowers=P['bl_m'])
    s.close()
    return s


# ==========================================================================
# LAKE OF REFLECTIONS (golden hour)
# ==========================================================================
LAKE_W = 3200
L_HAZE = '#f4d2cf'
L_WATER_TOP = 450
L_PAL = {
    'trunk': '#4d3143', 'trunk_l': '#c98a62',
    'leaf_dd': '#243f52', 'leaf_d': '#325a62', 'leaf_m': '#55826f', 'leaf_l': '#a5b97a', 'leaf_h': '#f4e0a0',
    'bl_dd': '#8a4690', 'bl_d': '#b861ad', 'bl_m': '#e693c4', 'bl_l': '#fbbfd4', 'bl_h': '#fff0dc',
    'rock_dd': '#57557f', 'rock_d': '#7a74a2', 'rock_m': '#b49dbf', 'rock_l': '#f1d2c8', 'moss': '#a0b36e',
    'gr_dd': '#2d4d45', 'gr_d': '#46704f', 'gr_m': '#76975b', 'gr_l': '#b8b86e', 'gr_h': '#f0dc98',
    'path_d': '#b59478', 'path_m': '#dcbd98', 'path_l': '#f5dcb6',
}
L_SHADOW = '#3d3566'
L_SUN = (770, 372)


def build_lake():
    W = LAKE_W
    WT = L_WATER_TOP
    out = {}
    out['sky'] = sky_layer(
        [(0, '#7f86cf'), (0.22, '#a99bdb'), (0.42, '#dcabd2'), (0.56, '#f6bcc0'), (0.66, '#fdd3a8'),
         (0.8, '#ffe4bd'), (1, '#ffeccd')],
        sun=L_SUN, sun_r=52, glow_cols=('#fff0c0', '#ffd08a', '#ffab9c'),
        clouds=[(300, 150, 620, 34, '#ffe6d8', '#c9a0cf', 0.75, 0.45), (1010, 110, 560, 30, '#ffe9d6', '#cf9fc9', 0.7, 0.45),
                (560, 272, 440, 22, '#fff0d2', '#eaa3b4', 0.7, 0.4), (1130, 300, 360, 20, '#fff0d2', '#e3a3b6', 0.6, 0.4),
                (120, 330, 300, 18, '#ffe8d2', '#d8a0c0', 0.55, 0.4), (820, 205, 300, 16, '#fff4dc', '#eeb0b8', 0.5, 0.4)],
        haze=L_HAZE, horizon=WT,
        rays=[(1.9, 50, 0.1), (1.3, 50, 0.1), (2.4, 70, 0.07), (0.8, 70, 0.07), (-0.3, 60, 0.06), (3.4, 60, 0.06)],
        seed='lake-sky', hglow=('#ffe2a8', 760, 110, 0.9))
    # ---------------- far: pale cliffs on both sides, open gap around the sun
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('lake-far')
    nz = Noise('lake-far-n')
    back = toward(L_PAL, L_HAZE, 0.78)
    front = toward(L_PAL, L_HAZE, 0.62)
    far.open('')
    far.path(ridge_d(0, lwf, lambda x: WT - 18 - 50 * (0.5 + 0.5 * nz.fbm(x / 240)), WT + 1), back['rock_m'])
    sun_l = L_SUN[0] + 0.12 * (W - 1280) / 2  # sun position in far-layer coords (mid camera)
    for x in place_along(rng, 20, lwf, lambda x: rng.uniform(120, 200)):
        if abs(x - sun_l) < 260:
            continue
        pillar(far, x, WT + 10, rng.uniform(80, 150), rng.uniform(150, 280) * (0.6 + 0.4 * smoothstep(0, 500, abs(x - sun_l))),
               rng, back, 1 if x < sun_l else -1, lod=0.3)
    vband(far, lwf, 250, WT, L_HAZE, 0, 0.5)
    for x in place_along(rng, 60, lwf, lambda x: rng.uniform(200, 320)):
        if abs(x - sun_l) < 330:
            continue
        pillar(far, x, WT + 10, rng.uniform(120, 200), rng.uniform(200, 330) * (0.55 + 0.45 * smoothstep(0, 600, abs(x - sun_l))),
               rng, front, 1 if x < sun_l else -1, lod=0.5,
               cap=(lambda px, py: pine_tree(far, px, py + 4, rng.uniform(34, 50), rng, front, 1, lod=0.2))
               if rng.random() < 0.5 else None)
    vband(far, lwf, 330, WT + 1, L_HAZE, 0, 0.7)
    far.close()
    # everything must stop at the water line: cut with a clip
    far.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwf, WT + 1))
    far.body.insert(0, '<g clip-path="url(#wl)">')
    far.body.append('</g>')
    out['far'] = far
    # ---------------- mid: wooded far shore
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('lake-mid')
    nz = Noise('lake-mid-n')
    P1 = toward(L_PAL, L_HAZE, 0.5)
    P2 = toward(L_PAL, L_HAZE, 0.42)
    sun_m = L_SUN[0] + 0.35 * (W - 1280) / 2
    mid.body.append('<g clip-path="url(#wl)">')
    mid.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwm, WT + 1))
    for x in (90, 420, lwm - 330, lwm - 60):
        pillar(mid, x, WT + 10, rng.uniform(130, 190), rng.uniform(190, 280), rng, P1, 1 if x < sun_m else -1,
               lod=0.7, cap=(lambda px, py: pine_tree(mid, px, py + 6, rng.uniform(50, 80), rng, P1, 1, lod=0.4)))
    shore = lambda x: WT - 8 - 26 * (0.5 + 0.5 * nz.fbm(x / 160)) * (0.4 + 0.6 * smoothstep(0, 700, abs(x - sun_m)))
    mid.path(ridge_d(0, lwm, shore, WT + 1), mix(P2['gr_d'], L_HAZE, 0.25))
    for x in place_along(rng, 20, lwm, lambda x: rng.uniform(60, 140) * (1 + 1.4 * (1 - smoothstep(150, 600, abs(x - sun_m))))):
        by = shore(x) + 6
        sd = 1 if x < sun_m else -1
        k = smoothstep(100, 700, abs(x - sun_m))
        hh = rng.uniform(70, 170) * (0.45 + 0.55 * k)
        if rng.random() < 0.6:
            pine_tree(mid, x, by, hh, rng, P2, sd, lod=0.5)
        else:
            blossom_tree(mid, x, by, hh, rng, P2, sd, depth=2, lod=0.45)
    vband(mid, lwm, WT - 70, WT + 1, L_HAZE, 0, 0.6)
    # thin lit shoreline
    mid.rect(0, WT - 2, lwm, 3, '#fff1d6', 0.55)
    mid.body.append('</g>')
    out['mid'] = mid
    # ---------------- near: islets with pines standing in the lake (bases on the water line)
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('lake-near')
    P = toward(L_PAL, L_HAZE, 0.22)
    sun_n = L_SUN[0] + 0.7 * (W - 1280) / 2
    near.defs.append('<clipPath id="wl"><rect x="0" y="0" width="%d" height="%d"/></clipPath>' % (lwn, WT + 1))
    near.body.append('<g clip-path="url(#wl)">')
    for lx, kind, h in ((300, 'pine', 210), (1250, 'rock', 0), (1900, 'blossom', 190), (2420, 'pine', 240)):
        sd = 1 if lx < sun_n else -1
        boulder(near, lx, WT + 8, rng.uniform(150, 220), rng.uniform(46, 70), rng, P, sd)
        boulder(near, lx + rng.uniform(60, 110), WT + 8, rng.uniform(70, 110), rng.uniform(26, 40), rng, P, sd)
        if kind == 'pine':
            pine_tree(near, lx - 10, WT - 34, h, rng, P, sd, lod=0.8, lean=rng.choice([-0.5, 0.5]))
        elif kind == 'blossom':
            blossom_tree(near, lx, WT - 34, h, rng, P, sd, depth=2, lod=0.8)
        near.rect(lx - 130, WT - 3, 260, 4, '#ffe8c8', 0.5)
    vband(near, lwn, WT - 30, WT + 1, L_HAZE, 0, 0.35)
    near.body.append('</g>')
    out['near'] = near
    out['ground'] = lake_ground()
    out['water'] = lake_water()
    out['fore'] = lake_fore()
    layout = {
        'world': 'lake', 'width': W, 'height': VH, 'band': [548, 640],
        'spawn': {'x': 140, 'y': 596}, 'exit': {'x': 3080},
        'tint': {'ambient': '#ffe9cf', 'shadow': L_SHADOW},
        'points': {
            'shore': {'x0': 880, 'x1': 1230},
            'waterTop': WT,
            'stones': [{'x': 1380, 'y': 604}, {'x': 1600, 'y': 590}, {'x': 1820, 'y': 606},
                       {'x': 2040, 'y': 592}, {'x': 2260, 'y': 604}, {'x': 2460, 'y': 594}],
            'reflectionAxisY': WT,
        },
    }
    return out, layout


LAKE_LAND_L = 1250   # left shore: land ends ~here at the back edge
LAKE_LAND_R = 2600   # right bank starts ~here at the back edge


def lake_ground():
    W = LAKE_W
    s = Svg(W, VH)
    rng = random.Random('lake-ground')
    nz = Noise('lake-ground-n')
    P = L_PAL
    top = lambda x: 522 - 6 * nz.fbm(x / 150)

    def land(x0, x1, side):
        """side=+1: land on the left ending at x1 with a curved shoreline; -1: land on the right."""
        xs = list(range(int(x0), int(x1) + 1, 30))
        pts_top = [(x, top(x)) for x in xs]
        if side > 0:
            edge = [(x1 + 30, top(x1) + 16), (x1 + 70, 560), (x1 + 80, 620), (x1 + 120, 680), (x1 + 150, 740)]
            outline = [(x0, 740)] + pts_top + edge
        else:
            edge = [(x0 - 150, 740), (x0 - 120, 680), (x0 - 80, 620), (x0 - 70, 560), (x0 - 30, top(x0) + 16)]
            outline = edge + pts_top + [(x1, 740)]
        return outline

    g = s.lin([(0, P['gr_l']), (0.2, P['gr_m']), (0.7, P['gr_d']), (1, P['gr_dd'])], 0, 515, 0, 720, user=True)
    wet = P['path_l']
    for x0, x1, sd in ((-30, LAKE_LAND_L, 1), (LAKE_LAND_R, W + 30, -1)):
        o = land(x0, x1, sd)
        # wet sandy rim slightly larger than the land, then the land itself
        rim = [(px + sd * 8, py + 3) for px, py in o]
        s.path(smooth_open(rim) + 'Z', wet, 0.85)
        s.path(smooth_open(o) + 'Z', g)
    # golden light across the shore
    sunp = glow_grad(s, '#ffe6a8', 0.55)
    for x in place_along(rng, 60, W, lambda x: rng.uniform(200, 340)):
        if LAKE_LAND_L + 60 < x < LAKE_LAND_R - 60:
            continue
        s.ellipse(x, rng.uniform(540, 620), rng.uniform(120, 220), rng.uniform(16, 30), sunp)
    # path: fades out at the shore, resumes on the right bank
    ptop, pbot = path_edges(nz, W, 574, 614, 6)
    for x0, x1, fade_right in ((-20, LAKE_LAND_L + 40, True), (LAKE_LAND_R - 40, W + 20, False)):
        xs = list(range(int(x0), int(x1) + 1, 40))
        up = [(x, ptop(x)) for x in xs]
        dn = [(x, pbot(x)) for x in reversed(xs)]
        stops = [(0, P['path_m'], 0), (0.12, P['path_m'], 1), (0.8, P['path_m'], 1), (1, P['path_m'], 0)] if fade_right \
            else [(0, P['path_m'], 0), (0.2, P['path_m'], 1), (1, P['path_m'], 1)]
        if fade_right:
            stops = [(0, P['path_m'], 1), (0.75, P['path_m'], 1), (1, P['path_m'], 0)]
        gp = s.lin(stops, x0, 0, x1, 0, user=True)
        s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # golden dapples on the path
    for x in place_along(rng, 40, W, lambda x: rng.uniform(80, 170)):
        if LAKE_LAND_L - 20 < x < LAKE_LAND_R + 20:
            continue
        s.ellipse(x, (ptop(x) + pbot(x)) / 2 + rng.uniform(-8, 8), rng.uniform(26, 64), rng.uniform(3, 6), '#fff0c8', 0.25)
    # big blossom tree at the start (frames the lake), leaning pine at the shore, trees on the far bank
    blossom_tree(s, 330, 530, 430, random.Random('lake-bt'), P, 1, depth=3, lod=1.0, spread=1.15, lean=0.1)
    pine_tree(s, 1090, 532, 380, random.Random('lake-pine'), P, 1, lod=1.0, lean=0.55, branches=4)
    pine_tree(s, 2780, 530, 400, random.Random('lake-pine2'), P, -1, lod=1.0, lean=-0.4, branches=4)
    blossom_tree(s, 3060, 532, 380, random.Random('lake-bt2'), P, -1, depth=3, lod=1.0, spread=1.1)
    # rocks at the water edges
    for x, y, w, h in ((1210, 548, 90, 46), (1290, 600, 70, 34), (1150, 530, 60, 30), (2640, 548, 100, 50),
                       (2560, 610, 70, 34), (700, 528, 60, 32)):
        boulder(s, x, y, w, h, rng, P, 1 if x < 1600 else -1)
    # reeds along both water edges
    reeds = []
    for x in place_along(rng, LAKE_LAND_L - 60, LAKE_LAND_L + 150, lambda x: rng.uniform(14, 30)):
        reeds.append((x, rng.uniform(560, 700), rng.uniform(26, 50), 3))
    for x in place_along(rng, LAKE_LAND_R - 150, LAKE_LAND_R + 60, lambda x: rng.uniform(14, 30)):
        reeds.append((x, rng.uniform(560, 700), rng.uniform(26, 50), 3))
    s.path(tufts_d(reeds, rng), P['gr_d'])
    # grass texture & flowers
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 40)):
        if LAKE_LAND_L + 40 < x < LAKE_LAND_R - 40:
            continue
        bl.append((x, top(x) + rng.uniform(4, 22), rng.uniform(8, 15), 3))
        if rng.random() < 0.5:
            y = rng.choice([rng.uniform(ptop(x) - 20, ptop(x) - 3), rng.uniform(pbot(x) + 6, 650)])
            bm.append((x, y, rng.uniform(10, 18), 4))
        if rng.random() < 0.7:
            bd.append((x, rng.uniform(670, 730), rng.uniform(18, 32), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.8)
    s.path(tufts_d(bd, rng), P['gr_d'])
    for x in (260, 820, 2980):  # low flowering clumps cut by the bottom edge
        bush(s, x, 744, rng.uniform(150, 220), rng.uniform(46, 62), rng, P, 1 if x < 1600 else -1,
             flowers=rng.choice([P['bl_m'], '#fff4e8']))
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(24, 70)):
        if LAKE_LAND_L < x < LAKE_LAND_R:
            continue
        fl.append((x, rng.choice([rng.uniform(top(x) + 8, ptop(x) - 6), rng.uniform(pbot(x) + 8, 712)]),
                   rng.uniform(1.8, 3.2)))
    flower_dots(s, fl[::2], '#f6a4c8', '#fff0f4')
    flower_dots(s, fl[1::2], '#fff4e8', '#ffd98a')
    # lily pads with glowing lotus near the banks (sit on the water surface)
    for x, y, r in ((1420, 680, 26), (1470, 700, 18), (1395, 706, 14), (2400, 690, 24), (2350, 708, 16)):
        s.ellipse(x, y, r, r * 0.32, '#4f7d62')
        s.ellipse(x - r * 0.1, y - r * 0.05, r * 0.8, r * 0.22, '#79a472')
    for x, y in ((1430, 676), (2395, 686)):
        s.circle(x, y - 6, 26, glow_grad(s, '#ffe6f0', 0.8))
        s.path('M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - 8), f(y - 2), f(x - 4), f(y - 16), f(x), f(y - 18),
                                                   f(x + 4), f(y - 16), f(x + 8), f(y - 2)), '#fbd0e4')
        s.path('M%s %sQ%s %s %s %sZ' % (f(x - 4), f(y - 3), f(x), f(y - 14), f(x + 4), f(y - 3)), '#fff4f8')
    return s


def lake_water():
    W = LAKE_W
    WT = L_WATER_TOP
    s = Svg(W, VH)
    rng = random.Random('lake-water')
    g = s.lin([(0, '#ffe2c4', 0.28), (0.08, '#e6c2d6', 0.4), (0.3, '#a7a3d6', 0.55), (0.7, '#6f78b8', 0.72),
               (1, '#4f5a9c', 0.86)], 0, WT, 0, VH, user=True)
    s.rect(0, WT, W, VH - WT, g)
    # bright line where the far shore meets the water
    s.rect(0, WT, W, 2, '#fff2dc', 0.7)
    s.rect(0, WT + 2, W, 5, '#fff2dc', 0.22)
    # horizontal shimmer strokes: thin and dense near the horizon, longer and wider near the viewer
    d_l, d_d = [], []
    for _ in range(420):
        t = rng.random() ** 1.6
        y = WT + 6 + t * (VH - WT - 6)
        x = rng.uniform(0, W)
        ln = 10 + t * rng.uniform(40, 160)
        th = 0.6 + t * 2.4
        dd = 'M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (f(x - ln / 2), f(y), f(x), f(y - th), f(x + ln / 2), f(y),
                                                f(x), f(y + th * 0.6), f(x - ln / 2), f(y))
        (d_l if rng.random() < 0.6 else d_d).append(dd)
    s.path(''.join(d_l), '#fff4e4', 0.28)
    s.path(''.join(d_d), '#39427e', 0.18)
    return s


def lake_fore():
    W = layer_w(LAKE_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('lake-fore')
    P = toward(L_PAL, L_SHADOW, 0.2)
    bl = s.blur(2.4)
    # one blossom branch dipping in at the start, one at the far bank
    for lx, side in ((160, -1), (3520, 1)):
        fore_branch(s, lx, side, rng, P, 400, bl)
    s.open('filter="%s"' % s.blur(2.0, 'b2'))
    items = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(300, 600)):
        for k in range(rng.randint(3, 6)):
            items.append((x + rng.uniform(-70, 70), rng.uniform(716, 740), rng.uniform(34, 70), 5))
    s.path(tufts_d(items, rng), P['gr_dd'])
    s.close()
    return s


# ==========================================================================
# CLEARING (finale: open luminous meadow with one lone glowing tree)
# ==========================================================================
CLEAR_W = 2560
C_HAZE = '#f8ecee'
C_PAL = {
    'trunk': '#54384a', 'trunk_l': '#e0a878',
    'leaf_dd': '#2b5352', 'leaf_d': '#3f7465', 'leaf_m': '#679d78', 'leaf_l': '#a9cf8e', 'leaf_h': '#eef5c0',
    'bl_dd': '#c982bf', 'bl_d': '#e6a6d3', 'bl_m': '#f8c9e2', 'bl_l': '#ffe6f0', 'bl_h': '#fff3d2',
    'rock_dd': '#6d6e98', 'rock_d': '#8d8fb8', 'rock_m': '#b5b6d8', 'rock_l': '#e6e2f2', 'moss': '#9cc486',
    'gr_dd': '#3d6a55', 'gr_d': '#5b8f63', 'gr_m': '#88b873', 'gr_l': '#bddc8e', 'gr_h': '#eef3b8',
    'path_d': '#c7b19a', 'path_m': '#e3d3bc', 'path_l': '#f6ecd8',
}
C_SHADOW = '#4a4070'
C_TREE = (1700, 536)


def build_clearing():
    W = CLEAR_W
    out = {}
    out['sky'] = sky_layer(
        [(0, '#98aee6'), (0.3, '#c3c2ee'), (0.55, '#ecd8ee'), (0.75, '#fbe8ea'), (1, '#fff5ea')],
        sun=(230, 110), sun_r=44, glow_cols=('#fffbe8', '#fff0cf', '#fde2e6'),
        clouds=[(780, 180, 520, 70, '#ffffff', '#e3d2ee', 0.6), (1150, 320, 300, 40, '#fffaf4', '#ecd6ea', 0.45)],
        haze=C_HAZE, horizon=440, rays=[(0.75, 70, 0.12), (1.0, 50, 0.1), (0.5, 60, 0.08)], seed='clear-sky')
    # far: distant pale peaks and a long low ridge
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('clear-far')
    nz = Noise('clear-far')
    P = toward(C_PAL, C_HAZE, 0.8)
    peaks = [(260, 230, 330), (700, 300, 260), (1180, 200, 380)]

    def mount(x):
        y = 430 - 40 * (0.5 + 0.5 * nz.fbm(x / 300))
        for px, ph, pw in peaks:
            t = (x - px) / pw
            if abs(t) < 1:
                y = min(y, 430 - ph * (0.5 + 0.5 * math.cos(math.pi * t)) ** 1.3 * (0.92 + 0.08 * nz(x / 40)))
        return y
    far.path(ridge_d(0, lwf, mount, VH, 20), P['rock_m'])
    # sunlit faces (sun is to the upper left)
    for px, ph, pw in peaks:
        pts = [(px - pw * 0.9, 430)]
        for i in range(0, 11):
            xx = px - pw + i * pw / 10
            pts.append((xx, mount(xx) + 2))
        pts.append((px + pw * 0.02, mount(px) + ph * 0.35))
        pts.append((px + pw * 0.22, 430))
        far.path(smooth_open(pts) + 'Z', P['rock_l'], 0.25)
    vband(far, lwf, 250, 440, C_HAZE, 0, 0.6)
    far.path(ridge_d(0, lwf, lambda x: 452 - 34 * (0.5 + 0.5 * nz.fbm(x / 200 + 7)), VH, 30),
             mix(P['gr_m'], C_HAZE, 0.25))
    vband(far, lwf, 380, 470, C_HAZE, 0, 0.6, extend=VH)
    out['far'] = far
    # mid: soft rolling hills in two overlapping rows, a few tiny tree groups
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('clear-mid')
    nz = Noise('clear-mid-n')
    P = toward(C_PAL, C_HAZE, 0.5)
    h1 = lambda x: 468 - 46 * (0.5 + 0.5 * nz.fbm(x / 380))
    h2 = lambda x: 492 - 50 * (0.5 + 0.5 * nz.fbm(x / 420 + 20))
    mid.path(ridge_d(0, lwm, h1, VH, 30), mid.lin([(0, mix(P['gr_l'], C_HAZE, 0.2)), (1, P['gr_m'])], 0, 410, 0, 520, user=True))
    for x, n in ((180, 3), (1300, 2)):
        for k in range(n):
            xx = x + k * rng.uniform(26, 40)
            if rng.random() < 0.5:
                pine_tree(mid, xx, h1(xx) + 4, rng.uniform(50, 80), rng, P, -1, lod=0.4)
            else:
                blossom_tree(mid, xx, h1(xx) + 4, rng.uniform(50, 76), rng, P, -1, depth=2, lod=0.3)
    vband(mid, lwm, 400, 480, C_HAZE, 0, 0.3)
    mid.path(ridge_d(0, lwm, h2, VH, 30), mid.lin([(0, P['gr_l']), (1, P['gr_d'])], 0, 440, 0, 560, user=True))
    for x in (700, 1600):
        blossom_tree(mid, x, h2(x) + 4, rng.uniform(60, 80), rng, P, -1, depth=2, lod=0.3)
    vband(mid, lwm, 470, 520, C_HAZE, 0, 0.35, extend=VH)
    out['mid'] = mid
    # near: gentle swells with drifts of pink flowers, a couple of blossom shrubs
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('clear-near')
    nz = Noise('clear-near-n')
    P = toward(C_PAL, C_HAZE, 0.2)
    hill = lambda x: 516 - 44 * (0.5 + 0.5 * nz.fbm(x / 420))
    near.path(ridge_d(0, lwn, hill, VH, 30), near.lin([(0, P['gr_l']), (0.4, P['gr_m']), (1, P['gr_d'])],
                                                         0, 480, 0, 720, user=True))
    for cxd in (420, 1350, 2000):
        dots = []
        for _ in range(60):
            xx = cxd + rng.gauss(0, 90)
            dots.append((xx, hill(xx) + 4 + abs(rng.gauss(0, 10)), rng.uniform(1.2, 2.4)))
        circles(near, dots, P['bl_m'])
    for x in (160, 1900):
        bush(near, x, hill(x) + 10, rng.uniform(80, 120), rng.uniform(36, 50), rng, P, -1, flowers=P['bl_l'])
    vband(near, lwn, 470, 530, C_HAZE, 0, 0.3)
    out['near'] = near
    out['ground'] = clearing_ground()
    out['fore'] = clearing_fore()
    layout = {
        'world': 'clearing', 'width': W, 'height': VH, 'band': [548, 636],
        'spawn': {'x': 160, 'y': 596}, 'exit': {'x': 2460},
        'tint': {'ambient': '#fff6e8', 'shadow': C_SHADOW},
        'points': {'tree': {'x': C_TREE[0], 'y': C_TREE[1]}, 'center': {'x': 1560, 'y': 598}},
    }
    return out, layout


def clearing_ground():
    W = CLEAR_W
    s = Svg(W, VH)
    rng = random.Random('clear-ground')
    nz = Noise('clear-ground-n')
    P = C_PAL
    top = lambda x: 528 - 6 * nz.fbm(x / 200)
    tx, ty = C_TREE
    ground_base(s, W, top, P, C_HAZE)
    for x, y, rx in ((300, 660, 420), (1000, 690, 380), (2350, 650, 360)):
        s.ellipse(x, y, rx, 46, glow_grad(s, '#3d5a6a', 0.22))
    for x, y, rx in ((620, 580, 300), (2100, 600, 260)):
        s.ellipse(x, y, rx, 30, glow_grad(s, '#fff4c4', 0.45))
    s.ellipse(tx - 40, 590, 620, 90, glow_grad(s, '#fff1c4', 0.75))
    # faint path that fades before the tree
    ptop, pbot = path_edges(nz, W, 580, 612, 5)
    xs = list(range(-20, int(tx - 150), 40))
    up = [(x, ptop(x)) for x in xs]
    dn = [(x, pbot(x)) for x in reversed(xs)]
    gp = s.lin([(0, P['path_m'], 0.9), (0.6, P['path_m'], 0.7), (1, P['path_m'], 0)], -20, 0, tx - 150, 0, user=True)
    s.path(smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z', gp)
    # the lone tree: huge, luminous
    grand_tree(s, tx, ty, random.Random('lone-tree'), P, glow='#fff3d8')
    # glowing motes hanging in the canopy
    gg = glow_grad(s, '#fff2c0', 1.0)
    for _ in range(26):
        x = tx + rng.uniform(-420, 420)
        y = rng.uniform(80, 330)
        if abs(x - tx) / 440 + abs(y - 210) / 150 > 1.1:
            continue
        s.circle(x, y, rng.uniform(8, 16), gg)
        s.circle(x, y, 1.8, '#fffdf0')
    # sparse grass & flowers
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(20, 50)):
        bl.append((x, top(x) + rng.uniform(4, 18), rng.uniform(7, 13), 3))
        if rng.random() < 0.45:
            bm.append((x, rng.uniform(560, 660), rng.uniform(9, 16), 3))
        if rng.random() < 0.6:
            bd.append((x, rng.uniform(675, 730), rng.uniform(16, 28), 4))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.7)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.7)
    s.path(tufts_d(bd, rng), P['gr_d'], 0.9)
    fl = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(18, 50)):
        fl.append((x, rng.uniform(top(x) + 10, 712), rng.uniform(1.6, 3.0)))
    flower_dots(s, fl[::3], '#f6b0d6', '#fff2f8')
    flower_dots(s, fl[1::3], '#fffaf0', '#ffd98a')
    flower_dots(s, fl[2::3], '#ffe7a0', '#fff8e0')
    # fallen petals beneath the tree
    pet = []
    for _ in range(90):
        a = rng.uniform(0, TAU)
        r = rng.random() ** 0.6
        pet.append((tx + math.cos(a) * r * 420, 560 + math.sin(a) * r * 40 + 20, rng.uniform(1.6, 2.6)))
    flower_dots(s, pet, '#ffd2e8')
    return s


def clearing_fore():
    W = layer_w(CLEAR_W, 1.25)
    s = Svg(W, VH)
    rng = random.Random('clear-fore')
    P = toward(C_PAL, C_SHADOW, 0.25)
    s.open('filter="%s"' % s.blur(2.0))
    items = []
    for x in (60, 1100, 2700):
        for k in range(5):
            items.append((x + rng.uniform(-80, 80), rng.uniform(718, 740), rng.uniform(30, 60), 5))
    s.path(tufts_d(items, rng), P['gr_d'])
    s.close()
    return s


# ==========================================================================
# CHARACTER
# ==========================================================================
C = {
    'cloak': '#4d5fa0', 'cloak_d': '#35407a', 'cloak_l': '#8aa2d8', 'inner': '#231f3d',
    'skin': '#f1c9a5', 'blush': '#e9a08c', 'eye': '#3a2a2e',
    'leg_n': '#4a3f5e', 'leg_f': '#2e2940', 'boot': '#5e3f2f', 'boot_f': '#43302a',
    'scarf': '#e3aa4f', 'scarf_d': '#b9803a', 'bag': '#96603c', 'bag_l': '#b98152', 'strap': '#6e4630',
    'motif': '#fff4c8',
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
    # scarf tail (behind body)
    tail = S([(29, 39), (23, 41.5 + scarf * 0.4), (16.5, 44 + scarf), (15, 46.8 + scarf), (22, 44.6 + scarf * 0.5),
              (29, 42.6)])
    s.path(smooth_closed(tail, 0.8), C['scarf_d'])
    # cloak
    cloak = S([(37, 38), (41.5, 42), (44, 51), (45.6, 63), (47.2 + hem * 0.3, 76), (44, 79.2), (34, 80),
               (24, 79.6), (18.5 - hem, 77.2), (20.2 - hem * 0.4, 64), (22, 50), (25, 41.5), (30, 37.5)])
    s.path(smooth_closed(cloak, 0.85), C['cloak'])
    shade = S([(25, 41.5), (22, 50), (20.2 - hem * 0.4, 64), (18.5 - hem, 77.2), (24, 79.6), (29, 79.8),
               (28, 64), (28.5, 48), (29, 40)])
    s.path(smooth_closed(shade, 0.85), C['cloak_d'], 0.85)
    rim = S([(41.5, 42.4), (44, 51), (45.6, 63), (47.2 + hem * 0.3, 76), (45.4, 77.4), (43.6, 63), (42.2, 51.5),
             (40, 43.5)])
    s.path(smooth_closed(rim, 0.85), C['cloak_l'], 0.75)
    # fold lines
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-linecap="round" opacity="0.55"/>' % (
        smooth_open(S([(33, 56), (32.4, 67), (31.6 - hem * 0.3, 79)])), C['cloak_d']))
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>' % (
        smooth_open(S([(39.5, 60), (40.5, 70), (41 + hem * 0.2, 79)])), C['cloak_d']))
    # satchel at the back hip + strap
    bag = S([(18, 60.4), (26.6, 59.8), (27.6, 64.2), (26.6, 69.6), (18.6, 69.8), (17, 64.8)])
    s.path(smooth_closed(bag, 0.7), C['bag'])
    flap = S([(17.8, 60.2), (26.8, 59.7), (27.1, 63.6), (22.6, 65), (17.5, 63.6)])
    s.path(smooth_closed(flap, 0.7), C['bag_l'])
    bx, by = 22.6, 64.3 + dy
    s.circle(bx, by, 0.9, C['scarf'])
    s.add('<path d="M%s %sL%s %s" stroke="%s" stroke-width="1.7" stroke-linecap="round"/>' % (
        f(40.6), f(42.6 + dy), f(25.4), f(61.5 + dy), C['strap']))
    # hood
    hood = S([(20, 27.5), (26, 20.4), (34, 17.2), (41.5, 19), (45.6, 25), (46.2, 32), (43.4, 38.6), (36, 41),
              (29, 39.6), (25, 33.5)])
    s.path(smooth_closed(hood, 0.85), C['cloak'])
    hshade = S([(20, 27.5), (26, 20.4), (31, 18.6), (30.2, 29), (29, 39.6), (25, 33.5)])
    s.path(smooth_closed(hshade, 0.85), C['cloak_d'], 0.85)
    # face in the hood opening
    s.ellipse(42.2, 29.8 + dy, 4.1, 5.4, C['inner'])
    s.ellipse(43.1, 30.4 + dy, 3.0, 4.4, C['skin'])
    s.circle(44.4, 29.4 + dy, 0.62, C['eye'])
    s.circle(43.9, 31.9 + dy, 0.95, C['blush'], 0.6)
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.3" stroke-linecap="round" opacity="0.9"/>' % (
        smooth_open(S([(36.5, 18), (41.5, 19.2), (45.6, 25), (46.2, 31.5)])), C['cloak_l']))
    # scarf wrap
    wrap = S([(29.5, 37.4), (37.5, 38.2), (42.4, 40.2), (39, 42.6), (31, 41.8), (27.8, 39.6)])
    s.path(smooth_closed(wrap, 0.8), C['scarf'])
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="0.7" opacity="0.6"/>' % (
        smooth_open(S([(30, 40.2), (36, 40.8), (40.5, 41.6)])), C['scarf_d']))
    # near arm (sleeve + hand)
    sl = [(34.5, 43.5 + dy), (35.5 + arm * 0.5, 52 + dy), (36.6 + arm, 60 + dy)]
    s.path(smooth_closed(taper(sl, 6.2, 4.4), 0.8), mix(C['cloak'], C['cloak_l'], 0.25))
    s.path(smooth_closed(taper([(p[0] + 1.2, p[1]) for p in sl], 2.0, 1.4), 0.8), C['cloak_l'], 0.6)
    s.circle(36.9 + arm, 61.6 + dy, 1.9, C['skin'])
    # glowing motif on the chest
    mx, my = 41.2, 49.2 + dy
    s.circle(mx, my, 5.2, glow_grad(s, '#ffe7a0', 0.75))
    s.path('M%s %sL%s %sL%s %sL%s %sZ' % (f(mx), f(my - 2.3), f(mx + 1.5), f(my), f(mx), f(my + 2.3),
                                           f(mx - 1.5), f(my)), C['motif'])
    DEC = 0
    return s


def traveller_sit():
    """Seated cross-legged, upright, eyes closed, hands in the lap (meditation), facing right."""
    global DEC
    DEC = 2
    s = Svg(64, 96)
    # satchel set down beside
    s.path(smooth_closed([(8, 86.6), (15.6, 86), (16.8, 89.2), (16, 92.6), (8.4, 92.8), (7.2, 89.6)], 0.7), C['bag'])
    s.path(smooth_closed([(7.8, 86.6), (15.8, 85.9), (16.1, 88.6), (11.8, 89.9), (7.6, 88.6)], 0.7), C['bag_l'])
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
                          (27.4, 72), (28.4, 61)], 0.85), C['cloak_d'], 0.85)
    s.path(smooth_closed([(41.8, 62.8), (43.4, 72), (45.4, 82.4), (43.8, 83.2), (41.8, 72), (40.2, 63.6)], 0.85),
           C['cloak_l'], 0.75)
    # scarf tail hanging still behind
    s.path(smooth_closed([(27.4, 60.6), (23.6, 63), (21.4, 70.4), (23.2, 71), (25.6, 65), (29, 63)], 0.8),
           C['scarf_d'])
    # hood & face, upright (same head as the standing frames, moved down)
    dx, dy = -4.6, 21.4
    T = lambda pts: [(x + dx, y + dy) for x, y in pts]
    s.path(smooth_closed(T([(20, 27.5), (26, 20.4), (34, 17.2), (41.5, 19), (45.6, 25), (46.2, 32), (43.4, 38.6),
                            (36, 41), (29, 39.6), (25, 33.5)]), 0.85), C['cloak'])
    s.path(smooth_closed(T([(20, 27.5), (26, 20.4), (31, 18.6), (30.2, 29), (29, 39.6), (25, 33.5)]), 0.85),
           C['cloak_d'], 0.85)
    s.ellipse(42.2 + dx, 30.2 + dy, 4.1, 5.3, C['inner'])
    s.ellipse(43.1 + dx, 30.8 + dy, 3.0, 4.3, C['skin'])
    s.add('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="%s" stroke-width="0.6" stroke-linecap="round"/>' % (
        f(43.4 + dx), f(30 + dy), f(44.2 + dx), f(30.8 + dy), f(45 + dx), f(30.1 + dy), C['eye']))
    s.circle(43.9 + dx, 32.3 + dy, 0.95, C['blush'], 0.6)
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.3" stroke-linecap="round" opacity="0.9"/>' % (
        smooth_open(T([(36.5, 18), (41.5, 19.2), (45.6, 25), (46.2, 31.5)])), C['cloak_l']))
    s.path(smooth_closed(T([(29.5, 37.4), (37.5, 38.2), (42.4, 40.2), (39, 42.6), (31, 41.8), (27.8, 39.6)]), 0.8),
           C['scarf'])
    # arm resting, hands cupped in the lap
    sl = [(33, 63), (36.6, 72), (40.4, 80.4)]
    s.path(smooth_closed(taper(sl, 6.0, 4.6), 0.8), mix(C['cloak'], C['cloak_l'], 0.25))
    s.ellipse(41.6, 81.2, 2.8, 1.8, C['skin'])
    # motif
    mx, my = 39.4, 67.8
    s.circle(mx, my, 5.6, glow_grad(s, '#ffe7a0', 0.8))
    s.path('M%s %sL%s %sL%s %sL%s %sZ' % (f(mx), f(my - 2.3), f(mx + 1.5), f(my), f(mx), f(my + 2.3),
                                           f(mx - 1.5), f(my)), C['motif'])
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
    robe, robe_d, robe_l = '#7d6a5c', '#57483f', '#b69a80'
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
    order = ['world', 'width', 'height', 'band', 'spawn', 'exit', 'tint', 'layers', 'points']
    lay = {k: layout[k] for k in order}
    with open(os.path.join(OUT, name, 'layout.json'), 'w') as fh:
        json.dump(lay, fh, indent=2)
        fh.write('\n')
    return report


# Later worlds live in tools/art/<name>.py. Each file is executed in this module's
# namespace (so it can use every helper above directly) and must define
# build_<name>() -> (layers, layout), exactly like build_lake().
EXTRA_WORLDS = ['mountain', 'valley', 'sky']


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
    worlds = [('forest', build_forest), ('lake', build_lake)]
    worlds += [(n, None) for n in EXTRA_WORLDS]
    worlds += [('clearing', build_clearing)]
    for name, builder in worlds:
        if want and name not in want:
            continue
        builder = builder or extra_builder(name)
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
