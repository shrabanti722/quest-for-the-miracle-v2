#!/usr/bin/env python3
"""Generate the PWA icons (pure stdlib): a soft lavender dusk with an inner glow
rising from a small traveller silhouette. Writes public/icons/*.png + icon.svg."""
import math, os, struct, zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')

def png(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

def lerp(a, b, t):
    return a + (b - a) * t

def render(size, maskable=False, rounded=True):
    px = bytearray(size * size * 4)
    top = (125, 147, 220); mid = (201, 179, 236); bot = (251, 227, 238)
    r_corner = 0 if maskable or not rounded else size * 0.22
    cx, cy = size / 2, size * 0.56
    for y in range(size):
        t = y / (size - 1)
        base = [lerp(top[i], mid[i], t / 0.6) if t < 0.6 else lerp(mid[i], bot[i], (t - 0.6) / 0.4) for i in range(3)]
        for x in range(size):
            col = list(base)
            # glow
            d = math.hypot(x - cx, y - cy) / size
            g = max(0.0, 1 - d / 0.33) ** 2
            col = [lerp(c, 255, g * 0.95) for c in col]
            col[2] = lerp(col[2], 225, g * 0.4)
            # hill
            hill = size * (0.8 + 0.03 * math.sin(x / size * 6.0))
            if y > hill:
                k = min(1.0, (y - hill) / (size * 0.2))
                col = [lerp(c, h, 0.85) for c, h in zip(col, (lerp(120, 70, k), lerp(170, 120, k), lerp(150, 110, k)))]
            # traveller silhouette: cloak triangle + hat, centred on the glow
            s = size / 512
            fx, fy = (x - cx) / s, (y - (cy + 70 * s)) / s
            cloak = -95 < fy < 0 and abs(fx) < (fy + 110) * 0.28
            head = math.hypot(fx - 3, fy + 108) < 13
            hat = -132 < fy < -112 and abs(fx) < (fy + 136) * 2.4
            if cloak or head or hat:
                col = [lerp(c, s_, 0.9) for c, s_ in zip(col, (74, 60, 112))]
            alpha = 255
            if r_corner:
                qx = min(x, size - 1 - x); qy = min(y, size - 1 - y)
                if qx < r_corner and qy < r_corner:
                    dd = math.hypot(r_corner - qx, r_corner - qy)
                    if dd > r_corner: alpha = int(max(0, min(1, r_corner + 1 - dd)) * 255)
            i = (y * size + x) * 4
            px[i:i + 4] = bytes([int(max(0, min(255, c))) for c in col] + [alpha])
    return px

for name, size, mask, rnd in [('icon-192.png', 192, False, True), ('icon-512.png', 512, False, True), ('icon-maskable-512.png', 512, True, False), ('apple-touch-icon.png', 180, False, False)]:
    png(os.path.join(OUT, name), size, size, render(size, mask, rnd))

open(os.path.join(OUT, 'icon.svg'), 'w').write('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d93dc"/><stop offset=".6" stop-color="#c9b3ec"/><stop offset="1" stop-color="#fbe3ee"/></linearGradient>
<radialGradient id="g" cx=".5" cy=".56" r=".34"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="#fff0dc" stop-opacity=".6"/><stop offset="1" stop-color="#fff0dc" stop-opacity="0"/></radialGradient></defs>
<rect width="64" height="64" rx="14" fill="url(#s)"/><rect width="64" height="64" rx="14" fill="url(#g)"/>
<path d="M0 52 Q16 49 32 52 T64 51 V64 H0Z" fill="#5f8f7c"/>
<path d="M32 30 L39 44 H25Z" fill="#4a3c70"/><circle cx="32.4" cy="28.5" r="1.7" fill="#4a3c70"/><path d="M27 27.2 Q32 23.5 37 27.2Z" fill="#4a3c70"/>
</svg>''')
print('icons written')
