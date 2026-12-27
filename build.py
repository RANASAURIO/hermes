#!/usr/bin/env python3
"""Une los archivos de src/ en un solo index.html: la demostración web (pwa/) y la app del APK (apk/)."""
import base64, hashlib, json, os, re, shutil
from PIL import Image, ImageDraw
import emblem

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
read = lambda f: open(os.path.join(SRC, f), encoding='utf-8').read()
write = lambda p, s: open(p, 'w', encoding='utf-8', newline='\n').write(s)
# La versión visible sale del proyecto Android (build_apk.py --version la cambia)
VERSION = re.search(r'versionName:\s*([^\s]+)', open(os.path.join(ROOT, 'android', 'apktool.yml'), encoding='utf-8').read()).group(1)

JS_ORDER = ['data.js', 'core.js', 'finance.js', 'ui.js', 'forms.js', 'views.js', 'reports.js', 'charts.js', 'settings.js', 'xlsx.js', 'main.js']
# La web es una demostración con datos de ejemplo (demo.js); el APK guarda cifrado con PIN (vault.js)
EXTRA = {'web': ['demo.js'], 'apk': ['vault.js']}
css = read('style.css')
js_body = lambda target: '\n'.join(read(f) for f in JS_ORDER[:-1] + EXTRA[target] + JS_ORDER[-1:])

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700'
         '&family=Barlow+Condensed:wght@500;600;700&family=Cinzel:wght@600;700&display=swap" rel="stylesheet">')

def csp(script: str) -> str:
    """Política de seguridad: solo corre el script de la app (por su huella) y solo se conecta a Google Fonts."""
    h = base64.b64encode(hashlib.sha256(script.encode('utf-8')).digest()).decode()
    return ("default-src 'none'; "
            f"script-src 'sha256-{h}'; "
            "style-src 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src https://fonts.gstatic.com; "
            "img-src 'self' data: blob:; "
            "connect-src 'self'; "
            "base-uri 'none'; form-action 'none'; object-src 'none'")

def page(pwa: bool, apk: bool = False) -> str:
    # la demostración no se instala: sin manifiesto ni service worker
    extra = ('<link rel="icon" type="image/png" href="icon-192.png">'
             '<link rel="apple-touch-icon" href="icon-192.png">'
             '<meta name="robots" content="noindex">') if pwa else ''
    script = (f"\nconst HERMES_PWA = {'true' if pwa else 'false'};\nconst HERMES_APK = {'true' if apk else 'false'};\n"
              f"const HERMES_VERSION = {json.dumps(VERSION)};\n{js_body('web' if pwa else 'apk')}\n")
    return f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{csp(script)}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#E9EEEC">
<meta name="description" content="Tus finanzas personales: gastos, gastos hormiga, suscripciones, deudas, ahorros, recordatorios de pagos y métricas del mes.">
<title>Hermes: tus finanzas personales</title>
{extra}{FONTS}
<style>
{css}
</style>
</head>
<body>
<div id="splash" aria-hidden="true">
<svg class="sp-emb" viewBox="0 0 200 200">{emblem.svg_emblem()}</svg>
<div class="sp-name">Hermes</div>
<svg class="sp-key" viewBox="-1 -1 222 13"><path pathLength="1" d="{emblem.meander()}"/></svg>
<div class="sp-sub">Finanzas personales</div>
</div>
<div id="app"></div>
<script>{script}</script>
</body>
</html>
'''

def icon(size: int, maskable: bool) -> Image.Image:
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (14, 26, 22, 255)
    if maskable:
        d.rectangle([0, 0, S, S], fill=bg); k = 0.70
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=230, fill=bg); k = 0.98
    side = S * k
    emblem.draw_emblem(im, ((S - side) / 2, (S - side) / 2 - S * 0.01, side), (201, 161, 58), (234, 219, 194))
    return im.resize((size, size), Image.LANCZOS)

def adaptive_fg(size: int) -> Image.Image:
    # lienzo de 108dp; el emblema cabe en el círculo seguro central de 66dp
    S = 1080
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    side = S * 0.66
    emblem.draw_emblem(im, ((S - side) / 2, (S - side) / 2 - S * 0.008, side), (201, 161, 58), (234, 219, 194))
    return im.resize((size, size), Image.LANCZOS)

def main():
    pwa = os.path.join(ROOT, 'pwa')
    shutil.rmtree(pwa, ignore_errors=True); os.makedirs(pwa)
    write(os.path.join(pwa, 'index.html'), page(True))
    os.makedirs(os.path.join(ROOT, 'apk'), exist_ok=True)
    write(os.path.join(ROOT, 'apk', 'index.html'), page(False, True))
    for d, px in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        os.makedirs(os.path.join(ROOT, 'apk', 'mipmap-' + d), exist_ok=True)
        icon(px, False).save(os.path.join(ROOT, 'apk', 'mipmap-' + d, 'ic_launcher.png'))
        fg = adaptive_fg(px * 9 // 4)
        fg.save(os.path.join(ROOT, 'apk', 'mipmap-' + d, 'ic_launcher_fg.png'))
    icon(192, False).save(os.path.join(pwa, 'icon-192.png'))
    print('ok', VERSION, os.path.getsize(os.path.join(pwa, 'index.html')), 'bytes')

if __name__ == '__main__':
    main()
