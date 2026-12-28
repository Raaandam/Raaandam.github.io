"""Models the dinghy and its two crew, bakes their shading and writes ../crew.js.

Everything is a distance field in metres, meshed with marching cubes. Run it with:
  uv run --with numpy --with scikit-image --with scipy --with fast-simplification model/crew.py
"""
import base64, os, sys
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'): os.environ[k] = '1'
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

V = lambda *a: np.array(a, np.float32)
RUBBER, BLACK, SUIT, VEST, TAPE, SKIN, GLASS, HELMET, GLOVE, BOOT, METAL, ROPE, LENS, LAMP, FLOOR, WOOD = range(16)

# ---- distance fields
def dot(a, b): return (a * b).sum(-1)
def norm(a): return np.sqrt((a * a).sum(-1))
def cap(p, a, b, r, s=None):
    s = r if s is None else s
    ba = b - a
    t = np.clip(dot(p - a, ba) / max(dot(ba, ba), 1e-9), 0, 1)
    return norm(p - a - t[..., None] * ba) - (r + (s - r) * t)
def ell(p, c, r):
    q = p - c
    k, l = norm(q / r), norm(q / (r * r))
    return k * (k - 1) / np.maximum(l, 1e-6)
def box(p, c, h, r=.01, R=None):
    q = p - c
    if R is not None: q = q @ R
    q = np.abs(q) - (h - r)
    return norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def smin(k, *ds):
    d = ds[0]
    for e in ds[1:]:
        h = np.maximum(k - np.abs(d - e), 0) / k
        d = np.minimum(d, e) - h * h * k / 4
    return d
def cut(a, b, k=.01): return -smin(k, -a, b)
def path(p, pts, r, k=0):
    out = None
    for i in range(len(pts) - 1):
        rr = (r[i], r[i + 1]) if hasattr(r, '__len__') else (r, r)
        d = cap(p, V(*pts[i]), V(*pts[i + 1]), *rr)
        out = d if out is None else smin(k, out, d) if k else np.minimum(out, d)
    return out
def rot(yaw=0, pitch=0, roll=0):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    return (np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])).astype(np.float32)
rng = np.random.default_rng(4)
lattice = rng.random((32, 32, 32)).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f)
    g = lambda x, y, z: lattice[(i[..., 0] + x) % 32, (i[..., 1] + y) % 32, (i[..., 2] + z) % 32]
    m = lambda a, b, t: a + (b - a) * t
    return m(m(m(g(0,0,0), g(1,0,0), f[..., 0]), m(g(0,1,0), g(1,1,0), f[..., 0]), f[..., 1]),
             m(m(g(0,0,1), g(1,0,1), f[..., 0]), m(g(0,1,1), g(1,1,1), f[..., 0]), f[..., 1]), f[..., 2])
def creases(p, at, way, size=.09, depth=.008, freq=95):
    """Cloth bunches up across a bent joint."""
    along = dot(p - at, way / np.linalg.norm(way))
    return depth * np.sin(along * freq + 5 * noise(p * 16)) * np.exp(-(norm(p - at) / size) ** 2)

parts = []   # (name, material, who, lower corner, upper corner, cell, triangles, field)
def part(name, material, lo, hi, cell, count, field, who=0): parts.append((name, material, who, V(*lo), V(*hi), cell, count, field))

# ---- the boat. x runs along it, -z is the side that faces the visitor, y=0 is the water.
def side(s): return [(-1.62, .24, s*.60), (-1.3, .19, s*.66), (.95, .19, s*.66), (1.4, .25, s*.44), (1.66, .33, s*.12)]
radii = (.075, .205, .21, .205, .195)
def tubes(p):
    d = smin(.05, path(p, side(-1), radii, .05), path(p, side(1), radii, .05), cap(p, V(1.66, .33, -.12), V(1.66, .33, .12), .195))
    for x in (-.86, -.12, .62):   # welded seams between air chambers
        d = d - .006 * np.exp(-((p[..., 0] - x) / .018) ** 2) * (np.abs(p[..., 2]) > .4)
    return d
part('tubes', RUBBER, (-1.8, -.12, -1), (1.95, .62, 1), .021, 9000, tubes)
def outside(s, y, out): return [(x + (out*.6 if x > 1.2 else 0), yy + y, z + s*out*(1 if x < 1.2 else .8)) for x, yy, z in side(s)[1:]]
def trim(p):
    d = np.minimum(path(p, outside(-1, 0, .205), .03), path(p, outside(1, 0, .205), .03))
    d = np.minimum(d, cap(p, V(1.86, .33, -.12), V(1.86, .33, .12), .03))
    d = np.minimum(d, box(p, V(-1.23, .26, 0), V(.03, .2, .5), .012))            # transom board
    for s in (-1, 1):
        for x in (-1.1, -.55, 0, .5, .95):                                           # rope patches
            d = np.minimum(d, ell(p, V(x, .335, s*.80), V(.06, .035, .035)))
        d = np.minimum(d, cap(p, V(-1.66, .245, s*.6), V(-1.6, .24, s*.6), .062, .082))
        d = np.minimum(d, path(p, [(1.2, .47, s*.5), (1.28, .52, s*.47), (1.4, .51, s*.41), (1.46, .46, s*.37)], .014))
    return d
part('trim', BLACK, (-1.8, -.05, -1), (1.95, .62, 1), .016, 5000, trim)
def rope(p):
    d = None
    for s in (-1, 1):
        xs = (-1.1, -.55, 0, .5, .95)
        for a, b in zip(xs, xs[1:]):
            t = np.linspace(0, 1, 7)
            pts = [(a + (b-a)*u, .345 - .075*4*u*(1-u), s*(.832 + .02*4*u*(1-u))) for u in t]
            e = path(p, pts, .0125)
            d = e if d is None else np.minimum(d, e)
    return d
part('rope', ROPE, (-1.2, .2, -.95), (1.05, .42, .95), .0105, 2600, rope)
def floor(p):
    d = box(p, V(-.05, .075, 0), V(1.2, .02, .5), .01)
    return d - .008 * (np.sin(p[..., 2] * 48) > 0)
part('floor', FLOOR, (-1.35, .02, -.6), (1.25, .14, .6), .02, 900, floor)
def benches(p):
    d = np.minimum(box(p, V(-.74, .37, .1), V(.13, .02, .56), .008), box(p, V(.74, .37, .1), V(.13, .02, .56), .008))
    return d
part('benches', WOOD, (-1, .3, -.55), (1, .42, .75), .016, 600, benches)

# ---- the projector that holds the menu
def case(p):
    d = box(p, V(0, .23, -.06), V(.2, .14, .15), .03)
    d = np.minimum(d, box(p, V(0, .385, -.06), V(.11, .02, .11), .012))
    for x in (-.17, .17):
        for z in (-.18, .06): d = np.minimum(d, box(p, V(x, .23, z), V(.04, .148, .04), .015))
    return d
part('case', BLACK, (-.26, .06, -.26), (.26, .43, .14), .011, 1300, case)
part('ring', METAL, (-.13, .38, -.19), (.13, .45, .07), .008, 700, lambda p: np.maximum(np.abs(norm((p - V(0, .41, -.06))[..., [0, 2]]) - .085) - .014, np.abs(p[..., 1] - .41) - .018))
part('lens', LENS, (-.1, .37, -.16), (.1, .46, .04), .009, 300, lambda p: ell(p, V(0, .4, -.06), V(.075, .035, .075)))

# ---- people. x is their left, y is up, z is forward, the origin is the floor under their hips.
def bend(a, c, upper, fore, pole):
    """Finds an elbow between a shoulder and a wrist."""
    ac = c - a; L = min(np.linalg.norm(ac), (upper + fore) * .995); w = ac / np.linalg.norm(ac)
    x = (L*L + upper*upper - fore*fore) / (2*L); h = np.sqrt(max(upper*upper - x*x, 0))
    pole = pole - dot(pole, w) * w; pole = pole / np.linalg.norm(pole)
    return a + w*x + pole*h, a + w*L

def person(who, at, heading, hands, head_turn, helmet, spread=1.):
    f = V(np.cos(heading), 0, np.sin(heading)); R = np.stack([V(f[2], 0, -f[0]), V(0, 1, 0), f], 1)   # person to boat
    at = V(*at)
    local = lambda v: (V(*v) - at) @ R
    H = R @ rot(*head_turn); neck = V(0, 1.1, .015)
    hands = {s: local(v) for s, v in hands.items()}
    arms = {}
    for s in (-1, 1):
        sh = V(s*.2, 1.0, .01)
        arms[s] = (sh, *bend(sh, hands[s], .285, .265, V(s*.75, -.8, -.25)))
    leg = {s: (V(s*.095, .53, .02), V(s*.16*spread, .565, .43), V(s*.15*spread, .2, .47)) for s in (-1, 1)}
    P = lambda p: (p - at) @ R
    def head(p):          # head space, origin at the base of the neck
        return ((p - at) @ R - neck) @ rot(*head_turn)

    def suit(p):
        q = P(p)
        body = smin(.09, ell(q, V(0, .53, -.02), V(.18, .13, .16)), cap(q, V(0, .6, -.01), V(0, .84, .0), .14, .15), ell(q, V(0, .9, 0), V(.185, .2, .13)), cap(q, V(-.16, .995, .005), V(.16, .995, .005), .075))
        body = smin(.05, body, cap(q, V(0, 1.03, .0), neck + V(0, .05, 0), .088, .082))
        for s in (-1, 1):
            hip, knee, ankle = leg[s]; sh, el, wr = arms[s]
            limb = smin(.05, cap(q, hip, knee, .1, .077), cap(q, knee, ankle, .08, .066))
            limb = limb - creases(q, knee, ankle - hip, .1, .011, 80) - creases(q, hip + V(0, .04, .06), knee - hip, .11, .009, 85) - creases(q, ankle + V(0, .06, 0), ankle - knee, .08, .008, 120)
            body = smin(.05, body, limb)
            arm = smin(.045, cap(q, sh, el, .07, .057), cap(q, el, wr, .06, .045))
            arm = arm - creases(q, el, wr - sh, .085, .009, 100) - creases(q, sh, el - sh, .09, .008, 90) - creases(q, wr, wr - el, .05, .006, 170)
            body = smin(.035, body, arm)
        h = head(p)
        hood = ell(h, V(0, .135, -.012), V(.118, .15, .135))
        hood = cut(hood, ell(h, V(0, .125, .135), V(.082, .108, .1)), .02)
        body = smin(.05, body, hood)
        n = np.abs(noise(q * V(17, 9, 17)) - .5) * 2
        return body - .009 * (1 - n) ** 3 - .004 * noise(q * 31)
    lo = lambda *v: np.minimum.reduce([at + R @ V(x, 0, z) for x in (-.62, .62) for z in (-.32, .82)]) * V(1, 0, 1) + V(0, v[0], 0)
    hi = lambda *v: np.maximum.reduce([at + R @ V(x, 0, z) for x in (-.62, .62) for z in (-.32, .82)]) * V(1, 0, 1) + V(0, v[0], 0)
    part('suit', SUIT, lo(.1), hi(1.55), .0125, 9500, suit, who)

    def jacket(p):
        q = P(p)
        d = smin(.07, ell(q, V(0, .86, .0), V(.205, .23, .168)), cap(q, V(0, .7, .0), V(0, .9, .0), .158, .165))
        d = np.maximum(d, np.abs(q[..., 1] - .84) - .2)
        for s in (-1, 1): d = cut(d, cap(q, V(s*.27, 1.02, 0), V(s*.25, .82, .01), .105), .03)
        d = cut(d, cap(q, V(0, 1.1, .1), V(0, 1.0, .19), .07), .03)
        for y in (.76, .9): d = d + .012 * np.exp(-((q[..., 1] - y) / .014) ** 2)
        d = d + .012 * np.exp(-(q[..., 0] / .01) ** 2) * (q[..., 2] > 0)
        for s in (-1, 1):      # shoulder straps
            d = smin(.02, d, path(q, [(s*.115, .98, .13), (s*.125, 1.07, .06), (s*.125, 1.07, -.05), (s*.115, .98, -.12)], .03))
        return d
    part('jacket', VEST, lo(.55), hi(1.2), .0125, 3000, jacket, who)
    def tape(p):
        q = P(p)
        return np.maximum(np.minimum(np.abs(q[..., 1] - .955), np.abs(q[..., 1] - .705)) - .017, jacket(p) - .005)
    part('tape', TAPE, lo(.6), hi(1.05), .0105, 1100, tape, who)

    part('face', SKIN, lo(1.0), hi(1.55), .009, 700, lambda p: smin(.02, ell(head(p), V(0, .135, .03), V(.078, .105, .088)), cap(head(p), V(0, .15, .115), V(0, .118, .134), .013, .017)), who)
    part('mask', TAPE, lo(1.0), hi(1.55), .009, 500, lambda p: ell(head(p), V(0, .078, .09), V(.062, .05, .055)), who)
    part('goggles', GLASS, lo(1.0), hi(1.55), .008, 500, lambda p: box(head(p), V(0, .152, .116), V(.074, .034, .026), .02), who)
    def strap(p):
        h = head(p)
        frame = np.maximum(box(h, V(0, .152, .11), V(.083, .043, .023), .02), -box(h, V(0, .152, .13), V(.068, .03, .04), .014))
        return np.minimum(frame, np.maximum(np.abs(ell(h, V(0, .14, -.01), V(.124, .155, .142))) - .004, np.abs(h[..., 1] - .16) - .013))
    part('strap', BLACK, lo(1.0), hi(1.55), .008, 700, strap, who)
    def hat(p):
        h = head(p) @ rot(0, .1)
        d = ell(h, V(0, .222, -.012), V(.136, .12, .158))
        d = np.maximum(d, .225 - h[..., 1])
        brim = np.maximum(ell(h, V(0, .226, .018), V(.148, .016, .188)), -1)
        ridge = np.maximum(np.abs(h[..., 0]) - .016, ell(h, V(0, .222, -.012), V(.144, .131, .165)))
        return smin(.014, d, brim, np.maximum(ridge, .23 - h[..., 1]))
    part('hat', helmet, lo(1.1), hi(1.6), .0095, 1500, hat, who)
    lampAt = V(0, .278, .132)
    part('torch', BLACK, lo(1.1), hi(1.6), .008, 300, lambda p: np.maximum(cap(head(p), lampAt, lampAt + V(0, 0, .04), .03), -1), who)
    part('light', LAMP, lo(1.1), hi(1.6), .007, 160, lambda p: ell(head(p), lampAt + V(0, 0, .068), V(.023, .023, .01)), who)

    def gloves(p):
        q = P(p); d = None
        for s in (-1, 1):
            sh, el, wr = arms[s]; w = (wr - el) / np.linalg.norm(wr - el)
            across = np.cross(w, V(0, 1, 0)); across = across / np.linalg.norm(across); down = np.cross(across, w)
            down = down if down[1] < 0 else -down
            e = smin(.02, cap(q, wr - w*.05, wr + w*.02, .047, .04), ell(q, wr + w*.055, V(.045, .04, .045)))
            for k in range(4):       # fingers curl round what they hold
                b = wr + w*(.075) + across*(k - 1.5)*.021
                e = smin(.008, e, path(q, [b, b + w*.032 + down*.012, b + w*.026 + down*.045], .0115))
            e = smin(.01, e, path(q, [wr + w*.03 - across*s*.035, wr + w*.065 - across*s*.05 + down*.02, wr + w*.07 - across*s*.03 + down*.045], .013))
            d = e if d is None else np.minimum(d, e)
        return d
    part('gloves', GLOVE, lo(.35), hi(1.35), .009, 2200, gloves, who)
    def boots(p):
        q = P(p); d = None
        for s in (-1, 1):
            a = leg[s][2]; z = lambda y, f: V(a[0], y, a[2] + f)
            e = smin(.04, cap(q, z(.27, -.005), z(.12, 0), .072, .062), cap(q, z(.1, .02), z(.09, .17), .058, .05))
            e = np.minimum(e, box(q, z(.045, .065), V(.056, .016, .15), .012))
            d = e if d is None else np.minimum(d, e)
        return d
    part('boots', BOOT, lo(.02), hi(.36), .0115, 1500, boots, who)
    return P, R, at, arms

# The left one runs the projector from a tablet. The right one keeps the boat still with a paddle.
A = np.arctan2(-.86, .5); B = np.arctan2(-.8, -.6)
person(1, (-.74, .03, .14), A, {1: (-.47, .77, -.27), -1: (-.74, .75, -.37)}, (.2, .2, 0), HELMET)
tabletR = np.stack([V(np.sin(A), 0, -np.cos(A)), V(0, 1, 0), V(np.cos(A), 0, np.sin(A))], 1) @ rot(0, -1.0)
tab = V(-.595, .79, -.345)
part('tablet', BLACK, (-.85, .6, -.6), (-.35, 1, -.1), .009, 500, lambda p: box(p, tab, V(.135, .09, .011), .008, tabletR), 1)
part('screen', LENS, (-.85, .6, -.6), (-.35, 1, -.1), .008, 260, lambda p: box(p, tab - tabletR @ V(0, 0, .01), V(.118, .074, .004), .003, tabletR), 1)
top, tip = V(.46, 1.06, -.2), V(1.22, -.2, -1.3)
way = (tip - top) / np.linalg.norm(tip - top)
grip = lambda t: top + (tip - top) * t
person(2, (.74, .03, .14), B, {1: tuple(grip(.02)), -1: tuple(grip(.27))}, (-.25, .12, 0), HELMET)
def shaft(p): return np.minimum(cap(p, top - way*.03, grip(.8), .0165), cap(p, top + V(-.045, 0, .03), top + V(.045, 0, -.03), .018))
part('shaft', METAL, (.35, -.1, -1.2), (1.2, 1.15, -.1), .0105, 700, shaft, 2)
bladeR = np.stack([np.cross(way, V(0, 1, 0)) / np.linalg.norm(np.cross(way, V(0, 1, 0))), way, np.cross(np.cross(way, V(0, 1, 0)) / np.linalg.norm(np.cross(way, V(0, 1, 0))), way)], 1)
part('blade', BLACK, (.8, -.4, -1.55), (1.45, .25, -.85), .0105, 500, lambda p: box(p, grip(.9), V(.085, .2, .013), .012, bladeR), 2)

# ---- mesh every part
def sample(field, p, n=400000): return np.concatenate([field(p[i:i+n]) for i in range(0, len(p), n)])
def build(index):
    name, material, who, lo, hi, cell, count, field = parts[index]
    axes = [np.arange(a, b + cell, cell, dtype=np.float32) for a, b in zip(lo, hi)]
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    d = sample(field, grid.reshape(-1, 3)).reshape(grid.shape[:3])
    v, f, _, _ = marching_cubes(d, 0, spacing=(cell,)*3)
    v = v.astype(np.float32) + lo; f = f[:, ::-1]
    if len(f) > count: v, f = fast_simplification.simplify(v, f.astype(np.int32), target_count=count)
    v = v.astype(np.float32)
    def slope(v):
        g = np.stack([field(v + V(*e)) - field(v - V(*e)) for e in np.eye(3) * .003], -1)
        return g / np.maximum(norm(g), 1e-6)[..., None]
    for _ in range(2): v = v - np.clip(field(v), -.01, .01)[..., None] * slope(v)   # pull back on to the true surface
    return bake(v, slope(v), f, material, who)

# ---- bake how much open air, work light and projector light reaches each point
def scene(p, near=.35):
    d = np.full(len(p), near, np.float32)
    for name, m, who, lo, hi, *_, field in parts:
        if m in (LENS, LAMP, TAPE): continue
        i = np.where(((p > lo - .02) & (p < hi + .02)).all(-1))[0]
        if len(i): d[i] = np.minimum(d[i], field(p[i]))
    return d
def shadow(p, n, way, far, k):
    lit = np.ones(len(p), np.float32); s = np.full(len(p), .025, np.float32)
    for _ in range(22):
        h = scene(p + n*.012 + way * s[..., None]); lit = np.minimum(lit, np.clip(k * h / s + .02, 0, 1)); s = s + np.clip(h, .02, .12)
        if (s > far).all(): break
        lit = np.where(s > far, np.maximum(lit, 0), lit)
    return lit
key = V(.35, .86, -.42); key /= np.linalg.norm(key)
def bake(v, g, f, m, who):
    ao = np.zeros(len(v), np.float32); w = 0
    for h in (.02, .05, .1, .18, .3): ao += np.clip(scene(v + g*h) / h, 0, 1) / h**.5; w += 1 / h**.5
    a = np.clip(ao / w, 0, 1) ** 1.25
    to = V(0, .62, -.06) - v; far = np.maximum(norm(to), .05); to = to / far[..., None]
    return v, g, f, np.full(len(v), m + 16*who), a, shadow(v, g, key, 1.3, 7), shadow(v, g, to, np.minimum(far - .06, 1.3), 9)

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    order = sorted(range(len(parts)), key=lambda i: -parts[i][6])
    with ProcessPoolExecutor(6) as pool: made = dict(zip(order, pool.map(build, order)))
    out = [made[i] for i in range(len(parts))]
    v = np.concatenate([o[0] for o in out]); g = np.concatenate([o[1] for o in out])
    base = np.cumsum([0] + [len(o[0]) for o in out]); f = np.concatenate([o[2] + b for o, b in zip(out, base)])
    info = np.stack([np.concatenate([o[3] for o in out]), *[np.concatenate([o[k] for o in out]) * 255 for k in (4, 5, 6)]], -1)
    assert len(v) < 65536
    lo, hi = v.min(0), v.max(0)
    buf = np.round((v - lo) / (hi - lo) * 65535).astype('<u2').tobytes() + np.round(np.clip(g, -1, 1) * 127).astype('i1').tobytes() + np.round(info).astype('u1').tobytes() + f.astype('<u2').tobytes()
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, '..', 'crew.js'), 'w', newline='\n') as h:
        h.write('// Made by model/crew.py. Positions, normals, material and baked light, then triangles.\n')
        h.write(f"const CREW={{points:{len(v)},triangles:{len(f)},low:{[round(float(x),5) for x in lo]},high:{[round(float(x),5) for x in hi]},data:'{base64.b64encode(buf).decode()}'}};\n")
    print(len(v), 'points', len(f), 'triangles', len(buf) // 1024, 'KB')
    if len(sys.argv) > 1: np.savez(sys.argv[1], v=v, g=g, f=f, info=info)
