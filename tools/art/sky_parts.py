# Shared art parts for the last two worlds (The Silent Sky + The Clearing).
#
# Executed by tools/art/sky.py and tools/art/clearing.py inside their gen-art.py
# namespace copy:  exec(open(os.path.join(ROOT, 'tools', 'art', 'sky_parts.py')).read(), globals())
# so every gen-art.py helper (Svg, mix, smooth_closed, glow_grad, ...) is available here.
#
# Board 03: castle on a far hill with warm windows, ruined aqueduct arches,
# dark cypresses, white daisies, lavender and small orange flowers, a lone great
# tree, and the journey constellation.

# The journey constellation (Silent Sky, sky-layer coords). The scenes keep their own
# copy in src/scenes/sky/constellation.ts; this one is only used for art previews.
JOURNEY_STARS = [
    (150, 252), (178, 190), (142, 138), (194, 118), (236, 160),  # a branching forest form
    (284, 214), (346, 248), (410, 254), (468, 232),  # the lake's curve
    (538, 214), (606, 282),  # a peak
    (660, 318), (722, 334), (768, 300), (746, 256), (690, 262),  # the valley's loop
    (842, 334), (908, 358), (962, 380),  # on toward the warm star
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


def arcade(svg, x0, x1, top, base, n, col, col_l=None, deck=None, ruined=None, rng=None, pier=0.3, hole=None, open_k=0.66):
    """A row of round arches (aqueduct / bridge). evenodd so the arches are see-through.
    `ruined`: list of arch indices whose span (and the deck above) has fallen."""
    span = (x1 - x0) / n
    pw = span * pier
    rr = (span - pw) / 2
    ah = max(rr * 1.4, (base - top) * open_k)   # opening height (springline + half disc)
    ruined = set(ruined or [])
    # one solid with see-through openings (evenodd)
    d = [poly([(x0 - pw / 2, top), (x1 + pw / 2, top), (x1 + pw / 2, base), (x0 - pw / 2, base)])]
    for i in range(n):
        a = x0 + i * span + pw / 2
        b = a + span - pw
        if i in ruined:
            # the span has fallen: a ragged gap from the deck down
            jag = [(a, base + 1), (a, top + (base - top) * 0.3)]
            if rng:
                jag += [(a + rng.uniform(3, 8), top - 1), (b - rng.uniform(3, 8), top - 1)]
            jag += [(b, top + (base - top) * 0.22), (b, base + 1)]
            d.append(poly(jag))
            continue
        spring = base - ah + rr
        d.append('M%s %sL%s %sA%s %s 0 0 1 %s %sL%s %sZ' % (
            f(a), f(base + 1), f(a), f(spring), f(rr), f(rr), f(b), f(spring), f(b), f(base + 1)))
    svg.path(''.join(d), col, 1.0, ' fill-rule="evenodd"')
    if col_l:
        # lit capping line and the sun-side faces of the piers
        sp_stroke(svg, 'M%s %sL%s %s' % (f(x0 - pw / 2), f(top + 0.5), f(x1 + pw / 2), f(top + 0.5)), col_l, 1.2, 0.55)
        d = []
        for i in range(n + 1):
            px = x0 + i * span + pw / 2
            d.append('M%s %sL%s %s' % (f(px - 0.6), f(top + 2), f(px - 0.6), f(base)))
        sp_stroke(svg, ''.join(d), col_l, 1.0, 0.35, 'butt')


def castle(svg, x, base, s, rng, body, body_l, win, glow=None, sun=1):
    """A far hill-top castle: a cluster of towers with conical roofs and warm windows.
    (x, base) = centre of the castle's foot; s = scale (1 ~ 150 px wide)."""
    if glow:
        svg.ellipse(x, base - 60 * s, 160 * s, 110 * s, glow_grad(svg, glow, 0.35))
    parts = []
    lit = []
    wins = []
    # (dx, width, height, roof) - roof: 0 flat crenels, 1 cone, 2 dome
    towers = [(-62, 16, 60, 1), (-44, 26, 44, 0), (-20, 18, 92, 1), (0, 34, 70, 2), (18, 14, 118, 1),
              (34, 24, 58, 0), (54, 16, 80, 1), (70, 22, 40, 0)]
    for dx, w, h, roof in towers:
        tx = x + dx * s
        w *= s
        h *= s
        top = base - h
        parts.append(poly([(tx - w / 2, base), (tx - w / 2, top), (tx + w / 2, top), (tx + w / 2, base)]))
        if roof == 1:
            parts.append(poly([(tx - w * 0.62, top + 1), (tx, top - w * 1.5), (tx + w * 0.62, top + 1)]))
        elif roof == 2:
            parts.append('M%s %s Q%s %s %s %s Z' % (f(tx - w / 2), f(top + 1), f(tx), f(top - w * 0.9), f(tx + w / 2), f(top + 1)))
            parts.append(poly([(tx - 0.8 * s, top - w * 0.4), (tx, top - w * 1.1), (tx + 0.8 * s, top - w * 0.4)]))
        else:
            for k in range(3):
                cx = tx - w / 2 + (k + 0.5) * w / 3
                parts.append(poly([(cx - w / 9, top + 1), (cx - w / 9, top - 4 * s), (cx + w / 9, top - 4 * s), (cx + w / 9, top + 1)]))
        e = tx + sun * w / 2
        lit.append(poly([(e - sun * w * 0.3, base), (e - sun * w * 0.3, top), (e, top), (e, base)]))
        for k in range(rng.randint(1, 3)):
            wy = top + h * rng.uniform(0.18, 0.75)
            wx = tx + rng.uniform(-0.25, 0.25) * w
            wins.append((wx, wy, max(1.0, 1.6 * s), max(1.6, 3.0 * s)))
    # curtain wall
    parts.append(poly([(x - 80 * s, base), (x - 80 * s, base - 24 * s), (x + 84 * s, base - 22 * s), (x + 84 * s, base)]))
    svg.path(''.join(parts), body)
    svg.path(''.join(lit), body_l, 0.5)
    gw = glow_grad(svg, win, 0.9)
    for wx, wy, ww, wh in wins:
        svg.circle(wx, wy, wh * 2.6, gw)
    svg.add('<g fill="%s">%s</g>' % (mix(win, '#ffffff', 0.4), ''.join(
        '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f"/>' % (wx - ww / 2, wy - wh / 2, ww, wh, ww / 2)
        for wx, wy, ww, wh in wins)))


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
