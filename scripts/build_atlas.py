"""Illustrated atlas texture for the globe.

Flat painted land in five tones (green, sage, ochre, clay, snow), stepped hill shade,
sea in four depth bands with contour lines, inked coastlines and dotted borders.
Inputs are the same open sources as build_raster.py (Natural Earth II, terrarium tiles,
Natural Earth admin 0). Writes public/tex/earth-8192.webp and earth-4096.webp.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import shapefile

Image.MAX_IMAGE_PIXELS = None
R = os.path.join(os.path.dirname(__file__), '..', 'data-raw'); O = os.path.join(R, '..', 'public', 'tex')
W = int(os.environ.get("ATLAS_W", 8192)); H = W // 2; w2, h2 = 2048, 1024


def oklch(L, C, Hh):
    h = math.radians(Hh); a = C * math.cos(h); b = C * math.sin(h)
    l = (L + .3963377774 * a + .2158037573 * b) ** 3; m = (L - .1055613458 * a - .0638541728 * b) ** 3; s = (L - .0894841775 * a - 1.291485548 * b) ** 3
    c = np.array([4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]).clip(0, 1)
    return (np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055) * 255).astype(np.float32)


# heights (metres, sea negative) on an equirectangular grid
N = 4096
merc = np.zeros((N, N), np.float32)
for x in range(16):
    for y in range(16):
        a = np.asarray(Image.open(f'{R}/terr/{x}_{y}.png').convert('RGB')).astype(np.float32)
        merc[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def eq(w, h):
    lat = np.radians(90 - (np.arange(h) + .5) * 180 / h); lat = np.clip(lat, -1.4844, 1.4844)
    my = (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2 * N - .5
    y0 = np.clip(np.floor(my).astype(int), 0, N - 2); fy = (my - y0)[:, None]
    rows = merc[y0] * (1 - fy) + merc[y0 + 1] * fy
    return np.asarray(Image.fromarray(rows.astype(np.float32), mode='F').resize((w, h), Image.BILINEAR))


latd = (90 - (np.arange(h2) + .5) * 180 / h2)[:, None]
src = Image.open(f'{R}/ne2/NE2_50M_SR_W/NE2_50M_SR_W.tif').convert('RGB')
im = np.asarray(src.resize((w2, h2), Image.LANCZOS)).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
sea = np.clip((b - r - 30) / 14, 0, 1) * np.clip((b - g - 4) / 6, 0, 1)
land = nd.gaussian_filter(1 - sea, 1.2)
e = eq(w2, h2)
e = np.where(np.abs(latd) > 84, np.where(latd > 0, -2600, 2400), e)
land = np.where(latd < -80, 1, land)  # Antarctica interior

# land classes from smoothed colour (relief shading removed by the blur)
sm = np.stack([nd.gaussian_filter(im[..., i], 3) for i in range(3)], -1)
grey = sm.mean(-1); green = sm[..., 1] - (sm[..., 0] + sm[..., 2]) / 2; warm = sm[..., 0] - sm[..., 2]
es = nd.gaussian_filter(np.maximum(e, 0), 2)
score = np.stack([
    green * 1.6 - grey * .05 + 10,                         # 0 forest green
    13 - np.abs(green - 3) * .9 + (np.abs(latd) > 48) * 6,   # 1 sage grassland and tundra
    warm * .45 + (grey - 150) * .25 - green * .6 - (np.abs(latd) > 46) * 25,  # 2 ochre dry
    (es - 1700) / 60,                                       # 3 clay highland
    (grey - 205) * .9 + (es - 4300) / 40 + (np.abs(latd) > 62) * (grey - 175) * .8,  # 4 snow
], 0)
score[4] = np.where(latd < -60, 99, score[4])
soft = np.stack([nd.gaussian_filter(s, 2.2) for s in score], 0)

tones = np.stack([oklch(.74, .095, 145), oklch(.82, .085, 128), oklch(.86, .085, 88), oklch(.74, .07, 50), oklch(.97, .012, 240)])
seas = [oklch(.86, .07, 205), oklch(.76, .095, 220), oklch(.67, .105, 230), oklch(.60, .105, 238)]
ink = oklch(.30, .06, 258)


def up(a, order=1):
    return nd.zoom(a, (H / a.shape[0], W / a.shape[1]), order=order, grid_mode=True, mode='grid-wrap')


cls = np.argmax(np.stack([up(s) for s in soft], 0), 0).astype(np.uint8)
L = up(land) > .5
del soft
out = tones[cls]                                            # H, W, 3

# stepped hill shade from a smoothed height field, light from the north west
hs = nd.gaussian_filter(np.maximum(e, 0), 1.8)
gy, gx = np.gradient(hs)
shade = (-gx * .7 + gy * .7) / 90                            # positive faces the light
shade = up(nd.gaussian_filter(shade, 1.4))
step = np.where(shade > .45, 1.06, np.where(shade < -.45, .89, 1.0)).astype(np.float32)
step = np.where(shade < -1.4, .82, step)
out *= step[..., None]

# sea depth bands and contour lines
dep = up(nd.gaussian_filter(np.minimum(e, 0), 1.5))
band = np.digitize(-dep, [180, 1800, 4000]).astype(np.uint8)
sc = np.stack(seas)[band]
edge = (band != np.roll(band, 1, 0)) | (band != np.roll(band, 1, 1))
edge = nd.binary_dilation(edge, iterations=1)
sc[edge] = sc[edge] * .78 + 255 * .22
# a ripple line that follows each coast offshore, as on a printed map
dist = nd.distance_transform_edt(~L)
rip = (np.abs(dist - 14) < 1.3) & (band == 0)
sc[rip] = sc[rip] * .55 + 255 * .45
out = np.where(L[..., None], out, sc)
del sc, dist

# inked coastline
coast = L & ~nd.binary_erosion(L, iterations=2)
out[coast] = out[coast] * .15 + ink * .85

# dotted country borders
img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
dr = ImageDraw.Draw(img, 'RGBA')
sf = shapefile.Reader(f'{R}/admin0-ind/ne_10m_admin_0_countries_ind')  # India's official view
col = tuple(int(v) for v in ink) + (150,)
for sh in sf.shapes():
    pts = sh.points; parts = list(sh.parts) + [len(pts)]
    for i in range(len(parts) - 1):
        ring = pts[parts[i]:parts[i + 1]]
        for j in range(0, len(ring) - 1, 1):
            if j % 4 > 1: continue
            (x0, y0), (x1, y1) = ring[j], ring[j + 1]
            if abs(x1 - x0) > 180: continue
            dr.line([((x0 + 180) / 360 * W, (90 - y0) / 180 * H), ((x1 + 180) / 360 * W, (90 - y1) / 180 * H)], fill=col, width=2)
# keep the coast ink on top of the border dots
arr = np.asarray(img).copy(); arr[coast] = (out[coast]).astype(np.uint8); arr[~L] = np.clip(out[~L], 0, 255).astype(np.uint8)
img = Image.fromarray(arr)
if W == 8192:
    img.save(f'{O}/earth-8192.webp', quality=86, method=4)
img.resize((4096, 2048), Image.LANCZOS).save(f'{O}/earth-4096.webp', quality=86, method=4)
img.resize((1600, 800), Image.LANCZOS).save(f'{R}/atlas-preview.png')
img.crop((int(W*.69), int(H*.22), int(W*.69)+1400*W//8192, int(H*.22)+900*W//8192)).save(f'{R}/atlas-crop.png')
print('ok')
