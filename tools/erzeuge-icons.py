# Erzeugt alle App-Icons: weiße Hörnermaske (assets/bilder/maske2.webp) auf tiefrotem Verlauf.
# Aufruf (Pillow nötig):  python3 tools/erzeuge-icons.py
import base64, io, os
from PIL import Image, ImageDraw

W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FARBEN = ((0, (196, 22, 32)), (.45, (140, 14, 21)), (1, (59, 5, 8)))

def verlauf(s):
    im = Image.new('RGB', (s, s)); p = im.load()
    for y in range(s):
        for x in range(s):
            t = (x * .35 + y * .65) / s
            (t0, a), (t1, b) = (FARBEN[0], FARBEN[1]) if t < .45 else (FARBEN[1], FARBEN[2])
            q = (t - t0) / (t1 - t0); p[x, y] = tuple(round(a[i] * (1 - q) + b[i] * q) for i in range(3))
    return im.convert('RGBA')

def icon(s, anteil, rund):
    k = 2; b = verlauf(s * k); m = Image.open(os.path.join(W, 'assets/bilder/maske2.webp')).convert('RGBA')
    f = s * k * anteil / max(m.size); m = m.resize((round(m.width * f), round(m.height * f)), Image.LANCZOS)
    b.alpha_composite(m, ((b.width - m.width) // 2, round((b.height - m.height) * .47)))
    if rund:
        maske = Image.new('L', b.size, 0); ImageDraw.Draw(maske).rounded_rectangle((0, 0, b.width - 1, b.height - 1), radius=b.width * .22, fill=255); b.putalpha(maske)
    return b.resize((s, s), Image.LANCZOS)

def speichere(im, name): im.save(os.path.join(W, 'icons', name), optimize=True); print(name, os.path.getsize(os.path.join(W, 'icons', name)) // 1024, 'KB')

for s in (192, 512):
    speichere(icon(s, .78, True), f'icon-{s}.png')
    speichere(icon(s, .6, False).convert('RGB'), f'icon-maskable-{s}.png')
speichere(icon(180, .76, False).convert('RGB'), 'apple-touch-icon.png')
puffer = io.BytesIO(); icon(256, .78, True).save(puffer, 'WEBP', quality=85)
open(os.path.join(W, 'icons/icon.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Dojo</title><image width="256" height="256" href="data:image/webp;base64,{base64.b64encode(puffer.getvalue()).decode()}"/></svg>\n')
