# Genera el logotipo de la marca (corazón + MARIIA KOKULINA + línea de fotografía)
# como SVG vectorial con el texto convertido a trazados, para que no dependa de que
# las tipografías estén instaladas. De ahí salen los PNG/JPG de `public/brand/`.
#
# Requisitos (fuera del repo, solo para regenerarlo):
#   python3 -m venv .venv && .venv/bin/pip install fonttools
#   # Cormorant Garamond (variable) y Tenor Sans desde google/fonts:
#   curl -sL -o fonts/cormorant-var.ttf \
#     "https://raw.githubusercontent.com/google/fonts/main/ofl/cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf"
#   curl -sL -o fonts/tenorsans.ttf \
#     "https://raw.githubusercontent.com/google/fonts/main/ofl/tenorsans/TenorSans-Regular.ttf"
#   # instancia el peso 500 (el que usa el header del sitio):
#   .venv/bin/python -c "from fontTools.varLib.instancer import instantiateVariableFont as i; \
#     from fontTools.ttLib import TTFont; \
#     i(TTFont('fonts/cormorant-var.ttf'), {'wght':500}).save('fonts/cormorant-500.ttf')"
#   .venv/bin/python scripts/gen-logo.py
#
# Los rásteres se sacan del SVG con sharp (ver el commit que añadió public/brand/).

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.misc.transform import Identity
import unicodedata

def text_paths(ttf, text, size, tracking_em):
    """Devuelve (lista de <path d>, ancho total, alto de mayúscula) del texto en unidades de dibujo."""
    f = TTFont(ttf)
    upm = f['head'].unitsPerEm
    scale = size / upm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    hmtx = f['hmtx']
    tracking = tracking_em * size
    paths, x = [], 0.0
    for ch in text:
        gname = cmap.get(ord(ch))
        if gname is None:  # descompone acentos si falta el glifo compuesto
            d = unicodedata.normalize('NFD', ch)
            gname = cmap.get(ord(d[0])) if d else None
        if gname is None:
            x += size * 0.4 + tracking
            continue
        pen = SVGPathPen(gs)
        gs[gname].draw(TransformPen(pen, Identity.translate(x, 0).scale(scale, -scale)))
        d = pen.getCommands()
        if d:
            paths.append(d)
        x += hmtx[gname][0] * scale + tracking
    cap = f['OS/2'].sCapHeight if hasattr(f['OS/2'], 'sCapHeight') else upm * 0.7
    return paths, x - tracking, cap * scale

HEART = ("M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2 0 3.5 1.1 5.1 3 "
         "1.6-1.9 3.1-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8C19.5 15.9 12 20.5 12 20.5z")
INK, GRAY = '#1E1E1E', '#9B9B9B'
CG, TS = 'fonts/cormorant-500.ttf', 'fonts/tenorsans.ttf'

def heart(cx, cy, h):
    s = h / 16.0            # el corazón ocupa y≈4.5–20.5 del viewBox de 24
    return (f'<g transform="translate({cx - 12 * s:.2f} {cy - 4.5 * s:.2f}) scale({s:.4f})">'
            f'<path fill="none" stroke="{INK}" stroke-width="1.1" stroke-linejoin="round" d="{HEART}"/></g>')

def block(paths, x, y, fill):
    return f'<g transform="translate({x:.2f} {y:.2f})" fill="{fill}">' + ''.join(
        f'<path d="{d}"/>' for d in paths) + '</g>'

def svg(w, h, body, bg=None):
    back = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">{back}{body}</svg>')

# ── horizontal: corazón · MARIIA KOKULINA · línea de fotografía ──
W_SIZE = 120
wp, ww, wcap = text_paths(CG, 'MARIIA KOKULINA', W_SIZE, 0.30)
tp, tw, tcap = text_paths(TS, 'PHOTOGRAPHY · MÁLAGA · MARBELLA', 26, 0.30)
pad = 120
cw = ww + pad * 2
hh = wcap * 0.92
gap1, gap2 = wcap * 0.62, wcap * 0.55
ch = pad + hh + gap1 + wcap + gap2 + tcap + pad
y_heart = pad + hh
y_word = y_heart + gap1 + wcap
y_tag = y_word + gap2 + tcap
body = heart(cw / 2, pad, hh) + block(wp, pad, y_word, INK) + block(tp, (cw - tw) / 2, y_tag, GRAY)
open('logo-wide.svg', 'w').write(svg(round(cw), round(ch), body))
open('logo-wide-white.svg', 'w').write(svg(round(cw), round(ch), body, '#FFFFFF'))

# ── cuadrado (Google Business): dos líneas de nombre, dos de la línea de fotografía ──
S = 1080
l1, w1, cap1 = text_paths(CG, 'MARIIA', 128, 0.30)
l2, w2, cap2 = text_paths(CG, 'KOKULINA', 128, 0.30)
t1, tw1, tcap1 = text_paths(TS, 'PHOTOGRAPHY', 27, 0.30)
t2, tw2, tcap2 = text_paths(TS, 'MÁLAGA · MARBELLA', 27, 0.30)
hs = cap1 * 1.05
gapA, gapB, gapC = cap1 * 0.70, cap1 * 0.42, cap1 * 0.60
total = hs + gapA + cap1 + gapB + cap2 + gapC + tcap1 + tcap1 * 1.7
top = (S - total) / 2
yh = top + hs
y1 = yh + gapA + cap1
y2 = y1 + gapB + cap2
y3 = y2 + gapC + tcap1
y4 = y3 + tcap1 * 1.7
body = (heart(S / 2, top, hs)
        + block(l1, (S - w1) / 2, y1, INK) + block(l2, (S - w2) / 2, y2, INK)
        + block(t1, (S - tw1) / 2, y3, GRAY) + block(t2, (S - tw2) / 2, y4, GRAY))
open('logo-square.svg', 'w').write(svg(S, S, body))
open('logo-square-white.svg', 'w').write(svg(S, S, body, '#FFFFFF'))
print('svg ok · wide', round(cw), 'x', round(ch))
