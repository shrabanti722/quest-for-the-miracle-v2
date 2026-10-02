# World 0 - The Village (prologue, dusk). GDD §1 "The missing star", §3 "Village prologue".
#
# Executed inside gen-art.py's namespace (every helper there is a global here).
# Defines build_village() -> (layers, layout).
#
# Mood (no board; derived from the GDD and the start screen): dusk, slate blue above,
# amber afterglow low in the east (the way the road goes), warm windows, a stone well
# beside the start, the older traveller by a bench, a road east past cottages and a
# blossom tree, a brook along the front that runs on into the forest.
#
# Light comes from the east (right): rim light on right-hand edges, cool shade on the
# left faces, lilac haze toward the distance, rich darks in the foreground framing.
#
# Dynamic parts (drawn by VillageScene, positions exported in layout.points):
#   windows    every window pane in mid / near / ground (scene lights them and can dim them)
#   clouds     the cloud bank overhead (village/cloud-l.svg, cloud-r.svg), parts on Examine
#   stars      a few faint stars around the empty place in the sky (sky-layer coords)
#   wellWater  the water in the well (the reflected warm light)
#   stream     the brook along the front (the light reappears there and leads east)
#
# Points (ground coords unless noted): well = base of the well, wellWater = centre of
# the water surface, npc = the older traveller, stream = {x0, x1, y} water line,
# streamLight = where the tiny light first shows, gap = the empty place in the sky
# (sky-layer coords), windows = [{l, x, y, w, h}] (layer coords of layer l).

VILLAGE_W = 2600
V_HAZE = '#9f93b4'
V_SHADOW = '#1a2040'
V_AMBER = '#f2b27a'
V_RIM = '#f6c08a'
V_PAL = {
    'trunk': '#2a2234', 'trunk_l': '#7a5a58',
    'leaf_dd': '#141c2c', 'leaf_d': '#1f2b3c', 'leaf_m': '#30425a', 'leaf_l': '#56687a', 'leaf_h': '#c9977a',
    'bl_dd': '#4a3050', 'bl_d': '#6e4766', 'bl_m': '#a8738e', 'bl_l': '#dca3ae', 'bl_h': '#f6d2bc',
    'rock_dd': '#22263e', 'rock_d': '#343a58', 'rock_m': '#545a7c', 'rock_l': '#a497a8', 'moss': '#4a6458',
    'gr_dd': '#121a28', 'gr_d': '#1c2a36', 'gr_m': '#2f4440', 'gr_l': '#56685a', 'gr_h': '#b49c78',
    'path_d': '#5a4a50', 'path_m': '#86706c', 'path_l': '#b8937c',
    'shadow': '#0e1228',
}
V_WELL = (470, 552)
V_WATER = (470, 516)
V_NPC = (790, 566)
V_STREAM = (1640, 2600, 640)
V_STREAM_LIGHT = (1980, 660)
V_GAP = (560, 150)          # the empty place in the sky (sky-layer coords, above the well at the start)
WINDOWS = []                # filled while drawing: (layer, x, y, w, h)


# --------------------------------------------------------------------------
# village pieces
# --------------------------------------------------------------------------
def v_cottage(s, layer, x, base, w, h, rng, pal, lit=0.7, rim=V_RIM, rim_a=0.55, smoke=None, detail=1.0):
    """Cottage, front view: stone footing, plaster walls with timber, curled-eave tile roof,
    chimney, door and windows. Light from the right (rim on the right edges).
    pal: dict(wall, wall_d, timber, roof, roof_d, roof_l, stone). Window panes are recorded in WINDOWS."""
    roof_h = h * rng.uniform(0.5, 0.66)
    over = w * 0.12
    top = base - h
    # walls
    s.rect(x - w / 2, top, w, h, pal['wall'])
    s.rect(x - w / 2, top, w * 0.18, h, pal['wall_d'], 0.55)                          # shade on the left
    s.rect(x + w / 2 - max(2, w * 0.035), top, max(2, w * 0.035), h, rim, rim_a)       # rim on the right
    if detail > 0.5:
        # timber frame: posts and a beam
        for px in (x - w / 2 + 3, x + w / 2 - 3):
            s.rect(px - 2.5, top, 5, h, pal['timber'])
        s.rect(x - w / 2, top + h * 0.34, w, 4, pal['timber'], 0.9)
        # stone footing
        s.rect(x - w / 2 - 2, base - h * 0.16, w + 4, h * 0.16, pal['stone'])
        for i in range(int(w / 16)):
            bx = x - w / 2 + 4 + i * 16 + rng.uniform(-3, 3)
            s.ellipse(bx, base - h * 0.08, 6.5, h * 0.05, pal['wall_d'], 0.5)
    # roof: slightly concave slopes with upturned eaves
    L, R = x - w / 2 - over, x + w / 2 + over
    ry = top - roof_h
    s.path('M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
        f(L), f(top + 4), f(x - w * 0.3), f(top - roof_h * 0.28), f(x - w * 0.06), f(ry),
        f(x + w * 0.06), f(ry), f(x + w * 0.3), f(top - roof_h * 0.28), f(R), f(top + 4),
        f(x), f(top - 2), f(L), f(top + 4)), pal['roof'])
    # lit right slope and tile rows
    s.path('M%s %sL%s %sQ%s %s %s %sQ%s %s %s %sZ' % (
        f(x + w * 0.06), f(ry), f(x + w * 0.1), f(ry), f(x + w * 0.34), f(top - roof_h * 0.26), f(R), f(top + 4),
        f(x + w * 0.3), f(top - roof_h * 0.12), f(x + w * 0.06), f(ry)), pal['roof_l'], 0.55)
    if detail > 0.4:
        d = []
        for k in range(1, 4):
            t = k / 4.0
            yy = ry + roof_h * t
            hw = w * 0.06 + (w / 2 + over - w * 0.06) * t
            d.append('M%s %sQ%s %s %s %s' % (f(x - hw), f(yy + 3), f(x), f(yy - 2), f(x + hw), f(yy + 3)))
        s.add('<path d="%s" fill="none" stroke="%s" stroke-width="1.2" opacity="0.5"/>' % (''.join(d), pal['roof_d']))
    s.path('M%s %sQ%s %s %s %s' % (f(x + w * 0.06), f(ry), f(x + w * 0.32), f(top - roof_h * 0.27), f(R), f(top + 4)),
           'none', 1, ' stroke="%s" stroke-width="1.6" stroke-opacity="%.2f"' % (rim, rim_a))
    s.rect(x - w * 0.08, ry - 3, w * 0.16, 5, pal['roof_d'])
    # eave shadow on the wall
    s.rect(x - w / 2, top, w, max(3, h * 0.06), V_SHADOW, 0.45)
    # chimney (+ a faint wisp of smoke)
    if rng.random() < 0.65:
        cx = x + rng.choice([-1, 1]) * w * rng.uniform(0.18, 0.3)
        cy = top - roof_h * 0.55 * (1 - abs(cx - x) / (w / 2 + over))
        s.rect(cx - 6, cy - roof_h * 0.45, 12, roof_h * 0.5, pal['roof_d'])
        s.rect(cx + 2, cy - roof_h * 0.45, 4, roof_h * 0.5, rim, rim_a * 0.6)
        if smoke:
            pts = [(cx, cy - roof_h * 0.45)]
            for k in range(1, 6):
                pts.append((cx + k * 14 + rng.uniform(-6, 6), cy - roof_h * 0.45 - k * 22))
            s.path(smooth_closed(taper(pts, 3, 14), 0.9), smoke, 0.07)
    # door
    n_win = max(1, int(w / 52))
    door_i = rng.randrange(n_win + 1) if detail > 0.5 else -1
    slots = n_win + (1 if door_i >= 0 else 0)
    for i in range(slots):
        sx = x - w / 2 + (i + 0.5) * w / slots
        if i == door_i:
            dw, dh = min(22, w / slots * 0.5), h * 0.5
            s.rect(sx - dw / 2, base - dh, dw, dh, pal['timber'])
            s.rect(sx - dw / 2 + 2, base - dh + 2, dw - 4, dh - 2, '#2a1e22')
            if rng.random() < 0.5:   # a warm crack of light at the door
                s.rect(sx + dw / 2 - 4, base - dh + 3, 2, dh - 4, '#ffc878', 0.85)
            continue
        ww = min(18, w / slots * 0.42)
        wh = min(22, h * 0.32)
        wy = top + h * rng.uniform(0.42, 0.5)
        s.rect(sx - ww / 2 - 2.5, wy - 2.5, ww + 5, wh + 5, pal['timber'])
        s.rect(sx - ww / 2, wy, ww, wh, '#3a2a30')
        if rng.random() < lit:
            WINDOWS.append((layer, sx, wy, ww, wh))
        s.rect(sx - ww / 2 - 3.5, wy + wh + 1.5, ww + 7, 3, pal['timber'])   # sill


def v_peak(s, x, base, w, h, rng, dark, lit, snow, snow_lit):
    """The distant mountain (the destination): shade on the left face, amber on the right face."""
    pts = [(x - w / 2, base)]
    n = 7
    for i in range(1, n):
        t = i / n
        pts.append((x - w / 2 + t * w / 2 + rng.uniform(-8, 8), base - h * (t ** 1.25) + rng.uniform(-6, 6)))
    pts.append((x, base - h))
    for i in range(1, n):
        t = 1 - i / n
        pts.append((x + w / 2 - t * w / 2 + rng.uniform(-8, 8), base - h * (t ** 1.4) + rng.uniform(-6, 6)))
    pts.append((x + w / 2, base))
    s.path(poly(pts), dark)
    # lit right face: from the summit down a ridge line to the base
    ridge = [(x, base - h)]
    for i in range(1, 6):
        t = i / 6
        ridge.append((x - w * 0.08 * t + rng.uniform(-6, 6), base - h + h * t))
    face = ridge + [(x + w / 2, base)] + [p for p in reversed(pts[n + 1:])]
    s.path(poly(face), lit, 0.85)
    # ridges and gullies: a few dark strokes down both faces
    d = []
    for k in range(7):
        t0 = rng.uniform(0.15, 0.5)
        sx0 = x + rng.uniform(-0.3, 0.32) * w * t0 * 1.6
        sy0 = base - h + h * t0
        L = h * rng.uniform(0.18, 0.4)
        dx = (sx0 - x) * 0.5
        d.append('M%s %sQ%s %s %s %s' % (f(sx0), f(sy0), f(sx0 + dx * 0.4 + rng.uniform(-8, 8)), f(sy0 + L * 0.5),
                                          f(sx0 + dx), f(sy0 + L)))
    s.add('<path d="%s" fill="none" stroke="%s" stroke-width="2.2" opacity="0.35"/>' % (''.join(d), dark))
    # snow cap
    sy = base - h * 0.7
    cap = [(x, base - h)]
    right = [p for p in pts[n:] if p[1] < sy]
    left = [p for p in pts[:n + 1] if p[1] < sy]
    xl = x - (x - left[0][0]) * 1.05 if left else x - w * 0.12
    xr = x + (right[-1][0] - x) * 1.05 if right else x + w * 0.12
    jag = []
    k = 9
    for i in range(k + 1):
        t = i / k
        jag.append((xr + (xl - xr) * t, sy + (rng.uniform(4, 22) if i % 2 else rng.uniform(-6, 4))))
    s.path(poly(left[1:] + [(x, base - h)] + right[:-1] + jag), snow, 0.95)
    s.path(poly([(x, base - h)] + right[:-1] + [(xr, sy + 6), (x - 2, sy + 14)]), snow_lit, 0.9)


def dusk_cloud(s, cx, cy, w, h, rng, shade, lit, rim, a=0.9, n=None):
    """Dusk cloud lit from below-right: slate body, warm underside, a bright rim low on the right."""
    n = n or max(7, int(w / 34))
    puffs = []
    for _ in range(n):
        u = rng.uniform(-1, 1)
        prof = math.sqrt(max(0.0, 1 - u * u))
        r = h * (0.32 + 0.5 * prof) * rng.uniform(0.75, 1.15)
        puffs.append((cx + u * w / 2, cy - prof * h * rng.uniform(0.05, 0.4), r))
    gs = puff_grad(s, shade, a)
    gl = puff_grad(s, lit, a * 0.75)
    gr = puff_grad(s, rim, a * 0.6)
    for px, py, r in puffs:
        s.ellipse(px, py, r * 1.25, r, gs)
    for px, py, r in puffs:
        s.ellipse(px + r * 0.18, py + r * 0.32, r * 1.0, r * 0.6, gl)
    for px, py, r in sorted(puffs, key=lambda p: -p[0])[:max(2, n // 3)]:
        s.ellipse(px + r * 0.3, py + r * 0.42, r * 0.7, r * 0.34, gr)


def lantern_post(s, x, base, h=86, glow='#ffc46a'):
    """Wooden post with a hanging paper lantern (warm)."""
    s.ellipse(x, base + 2, 12, 3, V_SHADOW, 0.5)
    s.rect(x - 2.5, base - h, 5, h, '#2a2230')
    s.rect(x + 0.5, base - h, 1.6, h, V_RIM, 0.35)
    s.rect(x - 2.5, base - h, 18, 3.5, '#2a2230')
    ly = base - h + 22
    s.circle(x + 13, ly, 44, glow_grad(s, glow, 0.42))
    s.add('<path d="M%s %sV%s" stroke="#2a2230" stroke-width="1"/>' % (f(x + 13), f(base - h + 3), f(ly - 9)))
    s.ellipse(x + 13, ly, 7.5, 9.5, '#ffd896')
    s.ellipse(x + 15, ly, 3.5, 8, '#fff1cf', 0.8)
    s.rect(x + 8, ly - 10.5, 10, 2.4, '#3a2a2a')
    s.rect(x + 8, ly + 8.6, 10, 2.4, '#3a2a2a')


def v_stone_lantern(s, x, base, sc=1.0):
    P = {'rock_m': '#4e5374', 'rock_l': '#8f879c', 'rock_d': '#2c3150'}
    stone_lantern(s, x, base, sc, P, light='#ffcf86')


def village_well(s, x, base):
    """Round stone well: mossy stone ring, wooden posts and a little roof, crossbar, rope and bucket.
    The water surface is a deep blue ellipse that reflects a little dusk sky (the light is dynamic)."""
    stone_d, stone_m, stone_l = '#30334e', '#4e506e', '#8d8296'
    wood_d, wood_m, wood_l = '#2e2226', '#5a4038', '#9a6e52'
    s.ellipse(x - 6, base + 5, 78, 11, V_PAL['shadow'], 0.5)
    # back posts
    for px in (x - 42, x + 42):
        s.rect(px - 3.5, base - 112, 7, 112, wood_d)
        s.rect(px + 0.5, base - 112, 2.4, 112, wood_l, 0.45)
    # roof with tiles, rim lit on the right
    s.path(poly([(x - 66, base - 104), (x, base - 142), (x + 66, base - 104), (x + 58, base - 99), (x, base - 131),
                 (x - 58, base - 99)]), '#232845')
    s.path(poly([(x, base - 142), (x + 66, base - 104), (x + 58, base - 99), (x, base - 131)]), '#3c4062')
    s.add('<path d="M%s %sL%s %s" stroke="%s" stroke-width="1.8" opacity="0.7"/>' % (
        f(x + 1), f(base - 142), f(x + 66), f(base - 104), V_RIM))
    s.rect(x - 4, base - 146, 8, 6, '#232845')
    # crossbar, rope, bucket
    s.rect(x - 44, base - 92, 88, 5, wood_m)
    s.rect(x - 44, base - 92, 88, 1.6, wood_l, 0.6)
    s.circle(x - 44, base - 89.5, 4, wood_d)
    s.add('<path d="M%s %sV%s" stroke="#b49a78" stroke-width="1.3"/>' % (f(x + 8), f(base - 88), f(base - 66)))
    s.path(poly([(x + 1, base - 66), (x + 15, base - 66), (x + 13, base - 52), (x + 3, base - 52)]), wood_m)
    s.rect(x + 1, base - 63, 14, 1.6, '#2a2026')
    s.rect(x + 12, base - 66, 2, 14, wood_l, 0.5)
    # stone ring body
    s.path('M%s %sL%s %sQ%s %s %s %sL%s %sZ' % (f(x - 52), f(base - 38), f(x - 52), f(base - 2), f(x), f(base + 11),
                                                f(x + 52), f(base - 2), f(x + 52), f(base - 38)),
           s.lin([(0, stone_d), (0.55, stone_m), (0.88, stone_l), (1, '#c79a86')], 0, 0, 1, 0))
    rng = random.Random('village-well-stones')
    d = []
    for row in range(3):
        y = base - 32 + row * 11
        for i in range(7):
            bx = x - 50 + i * 15.5 + (7 if row % 2 else 0)
            if bx > x + 44:
                continue
            d.append('M%s %sh%s' % (f(bx), f(y + 3 + rng.uniform(-1, 1)), f(12)))
            d.append('M%s %sv%s' % (f(bx + 13.5), f(y - 7), f(10)))
    s.add('<path d="%s" stroke="%s" stroke-width="1.1" opacity="0.5" fill="none"/>' % (''.join(d), '#1e2038'))
    # moss on the rim (left / top) and a few ferns at the foot
    s.path(scallop(x - 30, base - 37, 22, 5, rng, 12, 0.3), '#3f5a50', 0.9)
    s.path(scallop(x - 46, base - 18, 7, 12, rng, 10, 0.3), '#3a5248', 0.85)
    # rim
    s.ellipse(x, base - 38, 54, 14, stone_m)
    s.ellipse(x + 6, base - 40, 46, 10, stone_l, 0.75)
    s.ellipse(x, base - 37, 44, 9.5, '#0a0e24')
    # the water: deep blue with a faint lilac sky reflection toward the back
    s.ellipse(x + 2, V_WATER[1] - (base - 36) + base - 36, 39, 7.4,
              s.rad([(0, '#2c3970', 1), (0.55, '#18214a', 1), (1, '#0b0f26', 1)]))
    s.ellipse(x - 6, V_WATER[1] - 2.5, 22, 2.2, '#7a72a0', 0.35)
    # front posts (in front of the ring's back half)
    for px in (x - 42, x + 42):
        s.rect(px - 3.5, base - 46, 7, 10, wood_d)
    # a small bucket on the ground and a clay pot
    s.path(poly([(x + 62, base + 2), (x + 80, base + 2), (x + 78, base - 14), (x + 64, base - 14)]), wood_m)
    s.rect(x + 64, base - 11, 14, 1.6, '#2a2026')
    s.ellipse(x + 71, base - 14, 7, 2, '#1a1a30')
    s.path(blob(x - 66, base - 7, 9, 9, rng, 8, 0.08), '#6a4a44')
    s.ellipse(x - 66, base - 15, 5.5, 1.8, '#2a2026')


def v_wall(s, x0, x1, y, rng):
    """Low dry-stone wall (front edge, below the walk band): two rows of rounded stones, moss on top."""
    s.rect(x0, y - 12, x1 - x0, 30, '#1c1e30')
    tones = ('#2a2a42', '#34344e', '#3e3c58')
    for row, (yy, rh) in enumerate(((y + 6, 8), (y - 5, 7))):
        groups = {t: [] for t in tones}
        hl = []
        x = x0 + (8 if row else 0)
        while x < x1:
            w_ = rng.uniform(16, 34)
            h_ = rh * rng.uniform(0.75, 1.15)
            groups[rng.choice(tones)].append((x + w_ / 2, yy + rng.uniform(-1.5, 1.5), w_ / 2 + 0.5, h_))
            hl.append((x + w_ * 0.58, yy - h_ * 0.5, w_ * 0.26, h_ * 0.22))
            x += w_ + rng.uniform(0.5, 2.5)
        for t in tones:
            ellipses(s, groups[t], t)
        ellipses(s, hl, '#8a7e96', 0.35)
    s.path(scallop((x0 + x1) / 2, y - 14, (x1 - x0) / 2, 4, rng, max(12, int((x1 - x0) / 12)), 0.5), '#344a44', 0.8)
    fl = [(rng.uniform(x0, x1), y + rng.uniform(18, 40), rng.uniform(1.5, 2.6)) for _ in range(int((x1 - x0) / 14))]
    flower_dots(s, fl, '#cdb8d8', '#f4d6a6')


def v_bench(s, x, base):
    wood, wood_l = '#3a2a2c', '#7a5a4a'
    s.ellipse(x, base + 2, 40, 4, V_SHADOW, 0.5)
    s.rect(x - 34, base - 22, 68, 5, wood)
    s.rect(x - 34, base - 22, 68, 1.6, wood_l, 0.6)
    for lx in (x - 28, x + 28):
        s.rect(lx - 2.5, base - 18, 5, 18, wood)


def v_fence(s, x0, x1, base, col='#2c2630', rim=V_RIM):
    d = []
    x = x0
    while x < x1:
        d.append('M%s %sh4v-26h-4Z' % (f(x), f(base)))
        x += 16
    s.path(''.join(d), col)
    s.rect(x0, base - 20, x1 - x0, 3, col)
    s.rect(x0, base - 11, x1 - x0, 3, col)
    s.rect(x0, base - 20, x1 - x0, 1, rim, 0.25)


# --------------------------------------------------------------------------
# layers
# --------------------------------------------------------------------------
def v_sky():
    s = Svg(VW, VH)
    rng = random.Random('village-sky')
    s.rect(0, 0, VW, VH, s.lin([(0, '#1c2350'), (0.22, '#2c3566'), (0.42, '#4b4d7e'), (0.58, '#7a6c92'),
                                (0.7, '#b98894'), (0.8, '#e2a084'), (0.9, '#f2bd86'), (1, '#f7d39e')]))
    # afterglow low in the east
    s.ellipse(1040, 600, 820, 330, s.rad([(0, '#ffdca6', 0.75), (0.3, '#f6b27e', 0.42), (0.65, '#c98a96', 0.14),
                                          (1, '#c98a96', 0)]))
    # the deeper blue of the empty place (overhead, where the clouds will part)
    gx, gy = V_GAP
    s.ellipse(gx, gy, 300, 170, s.rad([(0, '#141a42', 0.55), (0.6, '#1a2148', 0.25), (1, '#1a2148', 0)]))
    # high thin wisps in the east, lit underneath
    for cx, cy, w_, h_ in ((1040, 120, 380, 26), (1160, 190, 300, 20), (930, 250, 260, 18)):
        dusk_cloud(s, cx, cy, w_, h_, rng, '#4a4a7a', '#d99a96', '#ffc896', 0.5)
    # low cloud bank on the horizon, lit amber from below
    for cx, cy, w_, h_ in ((220, 418, 520, 40), (700, 438, 460, 34), (1130, 420, 360, 30)):
        dusk_cloud(s, cx, cy, w_, h_, rng, '#6a5a86', '#f0a888', '#ffd0a0', 0.75)
    vband(s, VW, 360, 520, V_HAZE, 0, 0.55, extend=VH)
    return s


def v_cloud(seed, w, h, flip=False):
    """One half of the cloud bank overhead (a separate sprite so it can part)."""
    s = Svg(w, h)
    rng = random.Random(seed)
    # keep every puff well inside the sprite (r ≤ ~0.3 h, drawn at 1.25 r)
    cx = w * 0.5
    dusk_cloud(s, cx, h * 0.58, w * 0.56, h * 0.28, rng, '#4a497a', '#bc8698', '#f6b88e', 0.96, n=26)
    dusk_cloud(s, cx + (w * 0.08 if not flip else -w * 0.08), h * 0.42, w * 0.34, h * 0.2, rng,
               '#56548a', '#c99aa6', '#ffc89a', 0.85)
    dusk_cloud(s, cx - (w * 0.12 if not flip else -w * 0.12), h * 0.74, w * 0.36, h * 0.13, rng,
               '#46467a', '#b88496', '#f0b08e', 0.8)
    return s


def v_far():
    W = VILLAGE_W
    lwf = layer_w(W, 0.12)
    far = Svg(lwf, VH)
    rng = random.Random('village-far')
    nz = Noise('village-far-n')
    # the far range, and THE mountain to the east, catching the last amber light on its right face
    far.path(ridge_d(0, lwf, lambda x: 400 - 60 * (0.5 + 0.5 * nz.fbm(x / 260)), VH), mix('#4a4f7c', V_HAZE, 0.55))
    v_peak(far, 1160, 470, 620, 330, rng, mix('#3e4472', V_HAZE, 0.4), mix('#8a7090', '#f2b27a', 0.3),
           '#aeaac6', '#f6d2b0')
    v_peak(far, 900, 470, 360, 170, rng, mix('#3e4472', V_HAZE, 0.5), mix('#8c7590', V_AMBER, 0.2),
           '#a8a6c4', '#f0c8b0')
    vband(far, lwf, 250, 470, V_HAZE, 0, 0.35)
    far.path(ridge_d(0, lwf, lambda x: 458 - 30 * (0.5 + 0.5 * nz.fbm(x / 150 + 7)), VH), mix('#363c64', V_HAZE, 0.4))
    vband(far, lwf, 380, 500, V_HAZE, 0, 0.45, extend=VH)
    return far


def v_mid():
    W = VILLAGE_W
    lwm = layer_w(W, 0.35)
    mid = Svg(lwm, VH)
    rng = random.Random('village-mid')
    nz = Noise('village-mid-n')
    # a gentle hill: the upper village and a small temple on the rise
    hill = lambda x: 486 - 46 * math.exp(-((x - 420) / 300) ** 2) - 10 * nz.fbm(x / 220)
    mid.path(ridge_d(0, lwm, hill, VH), '#2a3150')
    pal = {'wall': '#3a3a5e', 'wall_d': '#2a2a4c', 'timber': '#24243e', 'roof': '#22264a', 'roof_d': '#191c38',
           'roof_l': '#5a5a82', 'stone': '#32345a'}
    # temple roof on the hill
    tx = 420
    tb = hill(tx) + 4
    mid.rect(tx - 34, tb - 46, 68, 46, pal['wall'])
    for k, (ww, yy) in enumerate(((120, tb - 46), (84, tb - 76), (54, tb - 100))):
        mid.path('M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (
            f(tx - ww / 2), f(yy + 2), f(tx - ww * 0.2), f(yy - 6), f(tx - ww * 0.1), f(yy - 22),
            f(tx + ww * 0.1), f(yy - 22), f(tx + ww * 0.2), f(yy - 6), f(tx + ww / 2), f(yy + 2)), pal['roof'])
        mid.add('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="1.2" fill="none" opacity="0.5"/>' % (
            f(tx + ww * 0.1), f(yy - 22), f(tx + ww * 0.2), f(yy - 6), f(tx + ww / 2), f(yy + 2), V_RIM))
        if k < 2:
            mid.rect(tx - ww * 0.28, yy - 24 - (24 if k == 0 else 20) + 22, ww * 0.56, 24 if k == 0 else 20, pal['wall'])
    WINDOWS.append(('mid', tx, tb - 34, 10, 14))
    mid.rect(tx - 1, tb - 128, 2, 10, pal['roof'])
    # houses climbing the hill
    xs = place_along(rng, 10, lwm, lambda x: rng.uniform(64, 120))
    for x in xs:
        if abs(x - tx) < 90:
            continue
        b = hill(x) + rng.uniform(4, 14)
        w = rng.uniform(56, 100)
        v_cottage(mid, 'mid', x, b, w, rng.uniform(34, 52), rng, pal, lit=0.6, rim_a=0.35, detail=0.3,
                  smoke='#c8b8d0' if rng.random() < 0.3 else None)
    # round dark trees and cypresses between houses
    tp = toward(V_PAL, '#2c3456', 0.4)
    for x in place_along(rng, 40, lwm, lambda x: rng.uniform(150, 300)):
        b = hill(x) + 8
        if rng.random() < 0.5:
            h = rng.uniform(70, 110)
            mid.path(smooth_closed([(x - 9, b), (x - 12, b - h * 0.5), (x - 4, b - h), (x + 4, b - h),
                                    (x + 12, b - h * 0.5), (x + 9, b)], 0.9), tp['leaf_d'])
            mid.path(smooth_closed([(x + 2, b - h * 0.2), (x + 6, b - h * 0.6), (x + 3, b - h * 0.9),
                                    (x + 10, b - h * 0.5)], 0.9), V_RIM, 0.18)
        else:
            mid.path(scallop(x, b - 30, 34, 30, rng, 14, 0.12), tp['leaf_d'])
            mid.path(scallop(x + 8, b - 38, 20, 18, rng, 12, 0.15), tp['leaf_m'], 0.8)
    vband(mid, lwm, 380, 500, V_HAZE, 0, 0.3, extend=VH)
    return mid


def v_near():
    W = VILLAGE_W
    lwn = layer_w(W, 0.7)
    near = Svg(lwn, VH)
    rng = random.Random('village-near')
    nz = Noise('village-near-n')
    nbase = lambda x: 512 - 8 * nz.fbm(x / 180)
    near.path(ridge_d(0, lwn, nbase, VH), '#1c2436')
    pal = {'wall': '#3e3954', 'wall_d': '#28263f', 'timber': '#1f1a28', 'roof': '#1c2040', 'roof_d': '#13152e',
           'roof_l': '#5a587e', 'stone': '#34324e'}
    P = toward(V_PAL, '#2a3050', 0.12)
    forest_from = to_layer(2250, 0.7)
    x = 60
    while x < lwn + 80:
        if x > forest_from:
            # the forest edge: tall dark pines
            edge_tree(near, x, nbase(x) + 10, rng.uniform(320, 440), rng, trunk='#22202e', trunk_l='#4a4050',
                      leaf=('#1a2234', '#24304a', '#34425a'), rim_a=0.14, moss='#3a4a50')
            x += rng.uniform(80, 130)
            continue
        r = rng.random()
        if r < 0.6:
            w = rng.uniform(120, 180)
            v_cottage(near, 'near', x, nbase(x) + 8, w, rng.uniform(74, 104), rng, pal, lit=0.75, rim_a=0.5)
            if rng.random() < 0.5:
                v_fence(near, x + w / 2 + 8, x + w / 2 + rng.uniform(60, 110), nbase(x) + 10, '#1e1c2c')
            x += w + rng.uniform(70, 140)
        elif r < 0.8:
            blossom_tree(near, x, nbase(x) + 10, rng.uniform(180, 240), rng, P, 1, depth=2, lod=0.6)
            x += rng.uniform(140, 220)
        else:
            near.path(scallop(x, nbase(x) - 26, 46, 38, rng, 14, 0.12), P['leaf_d'])
            near.path(scallop(x + 12, nbase(x) - 38, 26, 22, rng, 12, 0.15), P['leaf_m'])
            x += rng.uniform(90, 150)
    vband(near, lwn, 440, 520, V_HAZE, 0, 0.16)
    return near


def village_ground():
    W = VILLAGE_W
    s = Svg(W, VH)
    rng = random.Random('village-ground')
    nz = Noise('village-ground-n')
    P = V_PAL
    top = lambda x: 522 - 6 * nz.fbm(x / 160)
    ground_base(s, W, top, P, V_HAZE)
    ptop, pbot = path_edges(nz, W, 568, 612, 6)
    # the deeper shade of the forest edge
    s.rect(2150, 470, W - 2150, 250, s.lin([(0, '#0e1424', 0), (1, '#0e1424', 0.5)], 2150, 0, 2500, 0, user=True))

    pal = {'wall': '#463e58', 'wall_d': '#2a2640', 'timber': '#1e1926', 'roof': '#1b1f3e', 'roof_d': '#12142c',
           'roof_l': '#5c5a80', 'stone': '#38344e'}
    # cottages at the back edge (big, close)
    for cx, w, h in ((110, 230, 128), (1190, 240, 122), (1760, 210, 116)):
        v_cottage(s, 'ground', cx, top(cx) + 10, w, h, random.Random('vg-cottage-%d' % cx), pal, lit=0.85,
                  rim_a=0.6)
    v_fence(s, 250, 360, top(300) + 14, '#221e2c')
    v_fence(s, 1330, 1480, top(1400) + 14, '#221e2c')

    def path_shape(pad):
        xs = list(range(-20, W + 40, 40))
        up = [(x, ptop(x) - pad) for x in xs]
        dn = [(x, pbot(x) + pad) for x in reversed(xs)]
        return smooth_open(up) + 'L' + smooth_open(dn)[1:] + 'Z'

    s.path(path_shape(6), P['path_d'], 0.45)
    s.path(path_shape(0), s.lin([(0, P['path_l']), (0.45, P['path_m']), (1, P['path_d'])]))
    # amber light grazing the road from the east, cooler toward the west
    s.rect(0, 560, W, 60, s.lin([(0, '#3a3c6a', 0.25), (0.6, '#3a3c6a', 0), (1, '#ffc890', 0.12)], 0, 0, W, 0, user=True))
    # worn wheel ruts and pebbles
    d = []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(60, 140)):
        y = (ptop(x) + pbot(x)) / 2 + rng.uniform(-10, 10)
        d.append('M%s %sq%s %s %s 0' % (f(x), f(y), f(rng.uniform(20, 40)), f(-1.5), f(rng.uniform(50, 90))))
    s.add('<path d="%s" stroke="%s" stroke-width="1.4" fill="none" opacity="0.35"/>' % (''.join(d), P['path_d']))
    peb = [(x, rng.uniform(ptop(x) + 4, pbot(x) - 4), rng.uniform(2.5, 5.5), rng.uniform(1.4, 2.4))
           for x in place_along(rng, 0, W, lambda x: rng.uniform(40, 100))]
    ellipses(s, peb, P['path_d'])
    ellipses(s, [(a - 1, b - 0.6, c * 0.6, d_ * 0.5) for a, b, c, d_ in peb], P['path_l'], 0.8)
    # warm window light spilling on the road below the near cottages
    for x in (110, 1190, 1760):
        s.ellipse(x + 20, 590, 150, 14, glow_grad(s, '#ffc77a', 0.22))
    # back edge: shrubs, flowers, boulders
    items = []
    for x in place_along(rng, 40, W, lambda x: rng.uniform(90, 200)):
        if abs(x - V_WELL[0]) < 110 or abs(x - V_NPC[0]) < 70 or any(abs(x - c) < 130 for c in (110, 1190, 1760)):
            continue
        items.append((top(x) + rng.uniform(10, 24), x))
    items.sort()
    for y, x in items:
        r = rng.random()
        if r < 0.55:
            bush(s, x, y + 14, rng.uniform(50, 100), rng.uniform(24, 40), rng, P, 1,
                 flowers=rng.choice([P['bl_l'], '#e8d8e8']) if rng.random() < 0.5 else None)
        elif r < 0.75:
            boulder(s, x, y + 12, rng.uniform(30, 60), rng.uniform(20, 34), rng, P, 1)
        else:
            s.path(tufts_d([(x, y + 12, rng.uniform(16, 26), 7)], rng), P['gr_d'])
    # the big blossom tree by the road (where the petals come from)
    blossom_tree(s, 1460, top(1460) + 18, 420, random.Random('village-big-blossom'), P, 1, depth=3, lod=1.0,
                 spread=1.1, lean=-0.1, glow=('#f6c0a8', 0.12))
    # the older traveller's bench, lanterns along the road
    v_bench(s, V_NPC[0] + 46, top(V_NPC[0]) + 26)
    for lx in (680, 1000, 1620, 2050):
        lantern_post(s, lx, top(lx) + 22)
        s.ellipse(lx + 12, 584, 110, 20, glow_grad(s, '#ffc46a', 0.22))
    # a low dry-stone wall along the front of the road, wildflowers at its foot
    for x0, x1 in ((-20, 380), (560, 1000), (1100, 1560)):
        v_wall(s, x0, x1, 652, rng)
    # the well beside the start
    village_well(s, *V_WELL)
    # the forest edge: big dark trunks, ferns, a stone lantern marking the trail
    for tx, hs in ((2290, 560), (2450, 640), (2580, 600)):
        edge_tree(s, tx, top(tx) + 16, hs, random.Random('vg-edge-%d' % tx))
    v_stone_lantern(s, 2380, top(2380) + 24, 1.0)
    for x in place_along(rng, 2200, W, lambda x: rng.uniform(40, 90)):
        fern(s, x, top(x) + rng.uniform(16, 26), rng.uniform(26, 44), rng, '#1e3030', '#3e5a4a')
    # the brook along the front, flowing east into the forest
    v_stream(s, rng, nz)
    # grass texture
    bl, bm, bd = [], [], []
    for x in place_along(rng, 0, W, lambda x: rng.uniform(16, 36)):
        bl.append((x, top(x) + rng.uniform(6, 24), rng.uniform(9, 15), 3))
    for x in place_along(rng, 0, W, lambda x: rng.uniform(26, 60)):
        y = rng.uniform(540, 650)
        if ptop(x) - 6 < y < pbot(x) + 6:
            y = rng.choice([ptop(x) - 2, pbot(x) + 6])
        if x > V_STREAM[0] - 30 and y > V_STREAM[2] - 8:
            continue
        bm.append((x, y, rng.uniform(10, 18), 4))
    for x in place_along(rng, 0, V_STREAM[0] - 40, lambda x: rng.uniform(18, 40)):
        bd.append((x, rng.uniform(660, 730), rng.uniform(18, 34), 5))
    s.path(tufts_d(bl, rng), P['gr_h'], 0.35)
    s.path(tufts_d(bm, rng), P['gr_l'], 0.7)
    s.path(tufts_d(bd, rng), P['gr_d'])
    # a few pale flowers in the grass
    fl = [(x, rng.choice([rng.uniform(top(x) + 10, ptop(x) - 6), rng.uniform(pbot(x) + 8, 640)]), rng.uniform(1.6, 2.8))
          for x in place_along(rng, 0, W, lambda x: rng.uniform(30, 90))]
    flower_dots(s, fl, '#d8c8e0', '#f6d8a8')
    return s


def edge_tree(s, x, base, h, rng, trunk='#1c1826', trunk_l='#4a3a3e', leaf=('#0f1724', '#18263a', '#2a3c4a'),
              rim=V_RIM, rim_a=0.22, moss='#3c5448'):
    """Tall forest-edge tree: a straight, slightly leaning trunk with root flare and a high, layered
    canopy of dark leaf masses, rim-lit from the right."""
    lean = rng.uniform(-0.06, 0.06)
    pts, _ = bend_line(x, base, lean, h * 0.82, rng, bend=0.15, n=7, wob=0.02)
    w = h * 0.055
    for side in (-1, 1):
        limb(s, [(x + side * w * 0.4, base - w * 1.2), (x + side * w * 1.1, base - w * 0.2), (x + side * w * 2.2, base + 3)],
             w * 0.8, 3, trunk)
    limb(s, pts, w, w * 0.4, trunk, trunk_l, 1, 0.35)
    # moss on the shaded side of the trunk
    mp = [(px - w * 0.3, py) for px, py in pts[:3]]
    s.path(smooth_closed(taper(mp, w * 0.5, w * 0.2), 0.9), moss, 0.55)
    # a couple of limbs
    limbs = []
    for t, a in ((0.55, -1.0), (0.68, 0.95), (0.8, -0.7)):
        i = int(t * (len(pts) - 1))
        bp, _ = bend_line(pts[i][0], pts[i][1], a + rng.uniform(-0.15, 0.15), h * rng.uniform(0.18, 0.26), rng, n=5)
        limb(s, bp, w * 0.45, w * 0.15, trunk)
        limbs.append(bp[-1])
    tx, ty = pts[-1]
    masses = [(tx, ty + h * 0.02, h * 0.2)] + [(lx, ly + h * 0.03, h * rng.uniform(0.12, 0.16)) for lx, ly in limbs]
    for cx, cy, R in masses:
        s.path(scallop(cx, cy, R * 1.3, R * 0.75, rng, 16, 0.16), leaf[0])
    for cx, cy, R in masses:
        s.path(scallop(cx + R * 0.12, cy - R * 0.1, R * 1.0, R * 0.55, rng, 14, 0.18), leaf[1])
        s.path(scallop(cx + R * 0.4, cy - R * 0.25, R * 0.55, R * 0.28, rng, 12, 0.2), leaf[2], 0.45)
        dots = [(cx + R * rng.uniform(0.6, 1.2), cy + R * rng.uniform(-0.45, 0.35), R * rng.uniform(0.04, 0.09))
                for _ in range(10)]
        circles(s, dots, rim, rim_a)


def fern(s, x, base, h, rng, dark, light):
    """A fern clump: arching fronds of small leaflets."""
    d_dark, d_light = [], []
    for k in range(rng.randint(4, 6)):
        a = rng.uniform(-1.2, 1.2)
        pts, _ = bend_line(x, base, a, h * rng.uniform(0.7, 1.1), rng, bend=0.2, n=6, wob=0.02, droop=1.6)
        tgt = d_light if a > 0.2 else d_dark
        for i in range(1, len(pts)):
            px, py = pts[i]
            r = h * 0.09 * (1 - i / len(pts) * 0.6)
            tgt.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s"/>' % (f(px), f(py), f(r * 1.4), f(r * 0.7)))
    s.add('<g fill="%s">%s</g>' % (dark, ''.join(d_dark)))
    s.add('<g fill="%s">%s</g>' % (light, ''.join(d_light)))


def v_stream(s, rng, nz):
    x0, x1, wy = V_STREAM
    W = VILLAGE_W
    edge = lambda x: wy + 6 * nz.fbm(x / 120 + 30) - 10 * (1 - smoothstep(x0, x0 + 160, x)) * 0
    # bank
    pts = [(x0 - 40, 730), (x0 - 20, 700), (x0 + 20, edge(x0 + 20) + 4)]
    pts += [(x, edge(x)) for x in range(int(x0 + 60), W + 60, 40)]
    pts += [(W + 60, 730)]
    s.path(smooth_open(pts) + 'Z', '#2a2c40')
    pts2 = [(x0 - 10, 730), (x0 + 6, 708), (x0 + 40, edge(x0 + 40) + 10)]
    pts2 += [(x, edge(x) + 7) for x in range(int(x0 + 80), W + 60, 40)]
    pts2 += [(W + 60, 730)]
    s.path(smooth_open(pts2) + 'Z', s.lin([(0, '#4a4c7c'), (0.35, '#373a68'), (1, '#20234a')], 0, wy, 0, 720, user=True))
    # reflected afterglow, ripple lines (brighter toward the east)
    d = []
    for x in place_along(rng, x0 + 60, W, lambda x: rng.uniform(30, 70)):
        y = rng.uniform(edge(x) + 14, 712)
        d.append('M%s %sh%s' % (f(x), f(y), f(rng.uniform(16, 50))))
    s.add('<path d="%s" stroke="#d6a6a0" stroke-width="1.2" opacity="0.35" fill="none"/>' % ''.join(d))
    s.rect(x0, wy, W - x0, 70, s.lin([(0, '#f2b27a', 0), (1, '#f2b27a', 0.16)], x0, 0, W, 0, user=True))
    # stones along the near bank and reeds
    for x in place_along(rng, x0 + 30, W, lambda x: rng.uniform(70, 150)):
        boulder(s, x, edge(x) + 10, rng.uniform(22, 44), rng.uniform(10, 18), rng, V_PAL, 1, moss=rng.random() < 0.5)
    reeds = [(x, edge(x) + 6, rng.uniform(18, 34), 5) for x in place_along(rng, x0 + 50, W, lambda x: rng.uniform(60, 140))]
    s.path(tufts_d(reeds, rng), '#1f2c34')
    # a few dark stones in the water
    for x in place_along(rng, x0 + 140, W, lambda x: rng.uniform(220, 380)):
        y = rng.uniform(694, 712)
        s.ellipse(x, y, rng.uniform(10, 18), 4, '#1a1c34')
        s.ellipse(x + 2, y - 1.5, rng.uniform(6, 10), 1.6, '#8a7a9a', 0.5)


def village_fore():
    W = VILLAGE_W
    lw = layer_w(W, 1.25)
    s = Svg(lw, VH)
    rng = random.Random('village-fore')
    P = toward(V_PAL, '#0a0e1c', 0.45)
    bl = s.blur(2.2)
    # a dark blossom branch framing the start (top-left corner, clear of the sky above the well)
    s.open('filter="%s"' % bl)
    pts, _ = bend_line(-40, 30, 1.85, 330, rng, bend=0.2, n=8, wob=0.04)
    limb(s, pts, 20, 4, '#120e1a')
    dark = {'bl_dd': '#160f1e', 'bl_d': '#21162a', 'bl_m': '#33213a', 'bl_l': '#4a2e48', 'bl_h': '#6a4058'}
    cl = []
    for i in (2, 3, 5, 6, 7):
        bx, by = pts[i]
        sp, _ = bend_line(bx, by, 2.4 + rng.uniform(-0.3, 0.3), rng.uniform(40, 80), rng, n=4)
        limb(s, sp, 6, 2, '#120e1a')
        cl.append((sp[-1][0], sp[-1][1] + 6, rng.uniform(16, 26)))
    circles(s, [(cx_, cy_, r_ * 0.55) for cx_, cy_, r_ in cl], dark['bl_d'])
    circles(s, [(cx_ + rng.uniform(-8, 8), cy_ + rng.uniform(-6, 6), r_ * 0.32) for cx_, cy_, r_ in cl for _ in range(3)],
            dark['bl_l'], 0.9)
    s.close()
    # dark grass and shrubs along the bottom edge (below the walk band), thicker at the corners
    s.open('filter="%s"' % s.blur(1.8, 'b2'))
    items = []
    for x in place_along(rng, 0, lw, lambda x: rng.uniform(240, 480)):
        for k in range(rng.randint(3, 7)):
            items.append((x + rng.uniform(-80, 80), rng.uniform(718, 742), rng.uniform(30, 66), 6))
    s.path(tufts_d(items, rng), P['gr_dd'])
    for x in (60, 980, 1900, 2700):
        bush(s, x, 748, rng.uniform(150, 230), rng.uniform(60, 90), rng, P, 1)
    s.close()
    return s


# --------------------------------------------------------------------------
# build
# --------------------------------------------------------------------------
def build_village():
    del WINDOWS[:]
    W = VILLAGE_W
    out = {}
    out['sky'] = v_sky()
    out['far'] = v_far()
    out['mid'] = v_mid()
    out['near'] = v_near()
    out['ground'] = village_ground()
    out['fore'] = village_fore()
    # the cloud bank overhead: two halves, drawn by the scene so they can part
    v_cloud('village-cloud-l', 600, 280).save(os.path.join('village', 'cloud-l.svg'))
    v_cloud('village-cloud-r', 600, 280, flip=True).save(os.path.join('village', 'cloud-r.svg'))
    gx, gy = V_GAP
    layout = {
        'world': 'village', 'width': W, 'height': VH, 'band': [540, 630],
        'spawn': {'x': 300, 'y': 594}, 'exit': {'x': 2500},
        'tint': {'ambient': '#f3d2bc', 'shadow': V_SHADOW},
        'points': {
            'well': {'x': V_WELL[0], 'y': V_WELL[1]},
            'wellWater': {'x': V_WATER[0], 'y': V_WATER[1]},
            'npc': {'x': V_NPC[0], 'y': V_NPC[1]},
            'stream': {'x0': V_STREAM[0], 'x1': V_STREAM[1], 'y': V_STREAM[2]},
            'streamLight': {'x': V_STREAM_LIGHT[0], 'y': V_STREAM_LIGHT[1]},
            'gap': {'x': gx, 'y': gy},
            'clouds': [{'key': 'cloud-l', 'x': gx - 140, 'y': gy - 10, 'w': 600, 'h': 280},
                       {'key': 'cloud-r', 'x': gx + 150, 'y': gy - 24, 'w': 600, 'h': 280}],
            'stars': [{'x': gx - 270, 'y': gy - 70, 's': 0.7}, {'x': gx + 240, 'y': gy - 96, 's': 0.55},
                      {'x': gx + 330, 'y': gy + 30, 's': 0.6}, {'x': gx - 170, 'y': gy + 70, 's': 0.45},
                      {'x': gx + 120, 'y': gy - 150, 's': 0.4}],
            'windows': [{'l': l, 'x': round(x, 1), 'y': round(y, 1), 'w': round(w, 1), 'h': round(h, 1)}
                        for l, x, y, w, h in WINDOWS],
        },
    }
    return out, layout
