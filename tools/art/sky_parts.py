# Shared art parts for the last two worlds (The Silent Sky + The Clearing).
#
# Executed by tools/art/sky.py and tools/art/clearing.py inside their gen-art.py
# namespace copy:  exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())
# so every gen-art.py helper (Svg, mix, smooth_closed, glow_grad, ...) is available here.
#
# Board 03, without anything built (docs/CHANGES-v2.1.md rule 4): white daisies,
# lavender and small orange flowers, cypresses, a lone great tree, and the journey
# constellation. The rock pillars, boulders and pines come from gen-art.py (the forest's).

# The journey constellation (Silent Sky, sky-layer coords). The scenes keep their own
# copy in src/scenes/sky/constellation.ts; this one is only used for art previews.
JOURNEY_STARS = [
    (150, 252), (178, 190), (142, 138), (194, 118), (236, 160),  # a branching forest form
    (284, 214), (346, 248), (410, 254), (468, 232),  # the lake's curve
    (514, 248), (560, 280), (622, 296), (666, 262), (644, 218), (588, 222),  # the valley's loop
    (726, 196), (790, 272),  # a peak (the mountain; journey order since 4 October 2026)
    (874, 336), (962, 380),  # on toward the warm star
]


def sp_stroke(svg, d, col, w, op=1.0, cap='round'):
    svg.add('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="%.3g" stroke-linecap="%s" '
            'stroke-linejoin="round"/>' % (d, col, ('%.2f' % w).rstrip('0').rstrip('.'), op, cap))


def sparkle(svg, x, y, r, col, op=1.0):
    """A four-point star (thin cross with a bright core)."""
    w = r * 0.16
    d = 'M%s %sQ%s %s %s %sQ%s %s %s %sQ%s %s %s %sQ%s %s %s %sZ' % (
        f(x), f(y - r), f(x + w), f(y - w), f(x + r), f(y), f(x + w), f(y + w), f(x), f(y + r),
        f(x - w), f(y + w), f(x - r), f(y), f(x - w), f(y - w), f(x), f(y - r))
    svg.path(d, col, op)


def star_dots(svg, items, col, op):
    """Tiny star dots with one-decimal coordinates (DEC is 0 for big layers)."""
    if not items:
        return
    svg.add('<g fill="%s" fill-opacity="%.2f">%s</g>' % (col, op, ''.join(
        '<circle cx="%.1f" cy="%.1f" r="%.2g"/>' % (x, y, r) for x, y, r in items)))


def cypress(svg, x, base, h, col, col_l=None, sun=1, rng=None, w=None):
    """A tall narrow cypress: a soft flame shape, lit edge on the sun side."""
    w = w or h * 0.2
    j = (lambda a: rng.uniform(-a, a)) if rng else (lambda a: 0)
    pts = [(x - w * 0.42, base), (x - w * 0.5 + j(1.5), base - h * 0.25), (x - w * 0.42 + j(1.5), base - h * 0.55),
           (x - w * 0.22, base - h * 0.82), (x + j(1), base - h), (x + w * 0.24, base - h * 0.8),
           (x + w * 0.44 + j(1.5), base - h * 0.52), (x + w * 0.5 + j(1.5), base - h * 0.24), (x + w * 0.42, base)]
    svg.path(smooth_closed(pts, 0.85), col)
    if col_l:
        e = 1 if sun > 0 else -1
        lit = [(x + e * w * 0.08, base - h * 0.9), (x + e * w * 0.3, base - h * 0.62),
               (x + e * w * 0.46, base - h * 0.3), (x + e * w * 0.4, base - h * 0.08),
               (x + e * w * 0.2, base - h * 0.2), (x + e * w * 0.2, base - h * 0.6)]
        svg.path(smooth_closed(lit, 0.8), col_l, 0.55)


def daisies(svg, items, petal='#f6f2e6', centre='#f2c14e', op=1.0):
    """items: (x, y, r): small white daisies seen from the side-ish (squashed)."""
    if not items:
        return
    o = '' if op >= 0.999 else ' fill-opacity="%.3g"' % op
    svg.add('<g fill="%s"%s>%s</g>' % (petal, o, ''.join(
        '<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (f(x), f(y), ('%.1f' % r), ('%.1f' % (r * 0.62))) for x, y, r in items)))
    svg.add('<g fill="%s"%s>%s</g>' % (centre, o, ''.join(
        '<circle cx="%s" cy="%s" r="%s"/>' % (f(x), f(y - r * 0.08), ('%.1f' % max(0.6, r * 0.34))) for x, y, r in items)))


def stems(svg, items, col, op=0.8):
    """items: (x, y, h): thin flower stems from (x, y + h) up to (x, y)."""
    if not items:
        return
    d = ''.join('M%s %sL%s %s' % (f(x), f(y + h), f(x + 0.6), f(y)) for x, y, h in items)
    sp_stroke(svg, d, col, 0.9, op, 'butt')


def lavender(svg, items, col, col_l, stem):
    """items: (x, base, h): spikes of lavender (stacked small ellipses on a stem)."""
    d_st = []
    buds, hi = [], []
    for x, base, h in items:
        lean = h * 0.08 * (1 if (x * 7) % 2 > 1 else -1)
        d_st.append('M%s %sQ%s %s %s %s' % (f(x), f(base), f(x + lean * 0.2), f(base - h * 0.5), f(x + lean), f(base - h)))
        n = max(4, int(h / 4.5))
        for k in range(n):
            t = k / n
            if t < 0.35:
                continue
            bx = x + lean * t
            by = base - h * t
            r = max(1.0, h * 0.045 * (1.2 - t * 0.5))
            buds.append((bx, by, r, r * 1.5))
            if k % 2 == 0:
                hi.append((bx + r * 0.3, by - r * 0.3, r * 0.6, r * 0.8))
    sp_stroke(svg, ''.join(d_st), stem, 0.9, 0.85, 'butt')
    ellipses(svg, buds, col)
    ellipses(svg, hi, col_l, 0.8)


def small_flowers(svg, items, col, centre=None):
    """items: (x, y, r): tiny round flowers (orange, pink...)."""
    flower_dots(svg, items, col, centre)
