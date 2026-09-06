import importlib.util as _u
_s = _u.spec_from_file_location('genlogo', __file__.replace('gen-logo-avatar.py', 'gen-logo.py'))
_m = _u.module_from_spec(_s); _s.loader.exec_module(_m)
text_paths, HEART = _m.text_paths, _m.HEART

INK, IVORY, BRONZE, PAPER = '#1E1E1E', '#F4F1EC', '#8F6B40', '#FFFFFF'
CG, TS = 'fonts/cormorant-500.ttf', 'fonts/tenorsans.ttf'
S = 1080

def heart(cx, cy_top, h, color, sw=1.1):
    s = h / 16.0
    return (f'<g transform="translate({cx-12*s:.2f} {cy_top-4.5*s:.2f}) scale({s:.4f})">'
            f'<path fill="none" stroke="{color}" stroke-width="{sw}" stroke-linejoin="round" d="{HEART}"/></g>')

def block(paths, x, y, fill):
    return f'<g transform="translate({x:.2f} {y:.2f})" fill="{fill}">' + ''.join(f'<path d="{d}"/>' for d in paths) + '</g>'

def wrap(body, bg):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">'
            f'<rect width="{S}" height="{S}" fill="{bg}"/>{body}</svg>')

out = {}

# A · corazón + MK  (claro)
mk, w, cap = text_paths(CG, 'MK', 400, 0.16)
hs = cap * 0.72
gap = cap * 0.34
total = hs + gap + cap
top = (S - total) / 2
out['a-corazon-mk-claro'] = wrap(
    heart(S/2, top, hs, INK, 1.0) + block(mk, (S-w)/2, top + hs + gap + cap, INK), PAPER)

# B · el mismo, invertido sobre carbón
out['b-corazon-mk-oscuro'] = wrap(
    heart(S/2, top, hs, IVORY, 1.0) + block(mk, (S-w)/2, top + hs + gap + cap, IVORY), INK)

# C · solo el corazón, grande
hs2 = S * 0.42
out['c-corazon-solo'] = wrap(heart(S/2, (S-hs2)/2, hs2, INK, 0.9), IVORY)

# D · MK con el corazón en bronce
out['d-mk-corazon-bronce'] = wrap(
    heart(S/2, top, hs, BRONZE, 1.2) + block(mk, (S-w)/2, top + hs + gap + cap, INK), PAPER)

# E · nombre en dos líneas, sin la línea de fotografía (más grande que el logo completo)
l1, w1, c1 = text_paths(CG, 'MARIA', 150, 0.22)
l2, w2, c2 = text_paths(CG, 'KOKULINA', 150, 0.22)
hs3, g1, g2 = c1 * 0.95, c1 * 0.62, c1 * 0.46
tot = hs3 + g1 + c1 + g2 + c2
t = (S - tot) / 2
y1 = t + hs3 + g1 + c1
out['e-nombre-dos-lineas'] = wrap(
    heart(S/2, t, hs3, INK, 1.1) + block(l1, (S-w1)/2, y1, INK) + block(l2, (S-w2)/2, y1 + g2 + c2, INK), PAPER)

for name, svg in out.items():
    open(f'av-{name}.svg', 'w').write(svg)
print(' '.join(out))
