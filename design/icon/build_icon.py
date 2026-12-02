"""Builds the StringHues icon set from one description: six instrument-hue strings crossing a ring (the tuning dial / soundhole).
Run: python3 design/icon/build_icon.py   (needs Google Chrome on macOS to render the PNGs)"""
import math, subprocess, os, tempfile
ROOT = os.path.dirname(os.path.abspath(__file__)); RES = os.path.join(ROOT, '..', '..', 'android', 'app', 'src', 'main', 'res')
HUES = ['#E4572E', '#F0A202', '#8FB339', '#2BB39B', '#3A86C8', '#C2549D']
XS = [30.25, 39.75, 49.25, 58.75, 68.25, 77.75]; WIDTHS = [6.4, 6.0, 5.6, 5.2, 4.8, 4.4]
BG, INK, CX, CY, R_RING, R_SAFE = '#1D1C1A', '#EEEBE3', 54, 54, 22, 33

def half(x): return math.sqrt(max(R_SAFE ** 2 - (x - CX) ** 2, 0))
def strings_svg(): return ''.join(f'<line x1="{x}" y1="{CY - half(x):.1f}" x2="{x}" y2="{CY + half(x):.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="round"/>' for x, w, c in zip(XS, WIDTHS, HUES))
def mark_svg(): return strings_svg() + f'<circle cx="{CX}" cy="{CY}" r="{R_RING}" fill="none" stroke="{INK}" stroke-width="4"/>'
def full_svg(): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" fill="{BG}"/>{mark_svg()}</svg>\n'
open(os.path.join(ROOT, 'stringhues-icon.svg'), 'w').write(full_svg())

# --- Android vectors
circle = lambda r, cx=CX, cy=CY: f'M{cx + r},{cy}A{r},{r} 0 1,1 {cx - r},{cy}A{r},{r} 0 1,1 {cx + r},{cy}Z'
def vpath(d, stroke, w, cap='round'): return f'    <path android:pathData="{d}" android:strokeColor="{stroke}" android:strokeWidth="{w}" android:strokeLineCap="{cap}" android:fillColor="#00000000"/>\n'
def vec(size, vb, body, comment): return f'<?xml version="1.0" encoding="utf-8"?>\n<!-- {comment} (master: design/icon/stringhues-icon.svg, built by design/icon/build_icon.py) -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{size}dp" android:height="{size}dp" android:viewportWidth="{vb}" android:viewportHeight="{vb}">\n{body}</vector>\n'
fg = ''.join(vpath(f'M{x},{CY - half(x):.1f}L{x},{CY + half(x):.1f}', c, w) for x, w, c in zip(XS, WIDTHS, HUES)) + vpath(circle(R_RING), INK, 4)
open(os.path.join(RES, 'drawable', 'ic_launcher_mark.xml'), 'w').write(vec(108, 108, fg, 'StringHues mark: six instrument-hue strings crossing a ring'))
def mono_strings(gap, w_scale=1.0, cx=CX, cy=CY, r_ring=R_RING, r_safe=R_SAFE, xs=XS, widths=WIDTHS):
    out = ''
    for x, w in zip(xs, widths):
        h = math.sqrt(max(r_safe ** 2 - (x - cx) ** 2, 0)); d = abs(x - cx)
        if d >= r_ring - 1: continue   # the outermost strings would run alongside the ring: leave them out of the one-colour versions
        inner = math.sqrt(r_ring ** 2 - d ** 2)
        if inner:   # leave a gap where the string meets the ring, so the ring reads as threaded
            out += vpath(f'M{x},{cy - h:.1f}L{x},{cy - inner - gap:.1f}', '#FF000000', w * w_scale) + vpath(f'M{x},{cy + inner + gap:.1f}L{x},{cy + h:.1f}', '#FF000000', w * w_scale)
        else: out += vpath(f'M{x},{cy - h:.1f}L{x},{cy + h:.1f}', '#FF000000', w * w_scale)
    return out
open(os.path.join(RES, 'drawable', 'ic_launcher_mono.xml'), 'w').write(vec(108, 108, mono_strings(3.5) + vpath(circle(R_RING), '#FF000000', 3), 'StringHues themed (monochrome) mark'))
k = 24 / 108; sx = [round(CX * k + (x - CX) * k * 1.0, 2) for x in XS]
stat = mono_strings(0.9, 1.0, 12, 12, 5.6, 8.4, sx, [1.4, 1.3, 1.2, 1.1, 1.0, 1.0]).replace('#FF000000', '#FFFFFFFF') + vpath(circle(5.6, 12, 12), '#FFFFFFFF', 1.4)
open(os.path.join(RES, 'drawable', 'ic_stat_bands.xml'), 'w').write(vec(24, 24, stat, 'Notification glyph: strings crossing a ring'))

# --- PNGs by headless Chrome: legacy launcher (rounded square and round), Play / F-Droid / site (full bleed)
def render(svg_body, size, out, transparent):
    sized = svg_body.replace('<svg ', '<svg width="%d" height="%d" ' % (size, size), 1)
    html = '<html><body style="margin:0;background:transparent">' + sized + '</body></html>'
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False) as f: f.write(html)
    subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--hide-scrollbars', '--default-background-color=00000000', f'--window-size={size},{size}', f'--screenshot={out}', 'file://' + f.name], capture_output=True, check=True)
    os.unlink(f.name)
def shaped(kind): 
    clip = f'<clipPath id="c"><rect width="108" height="108" rx="24"/></clipPath>' if kind == 'square' else '<clipPath id="c"><circle cx="54" cy="54" r="54"/></clipPath>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><defs>{clip}</defs><g clip-path="url(#c)"><rect width="108" height="108" fill="{BG}"/>{mark_svg()}</g></svg>'
for dens, px in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    for name, kind in (('ic_launcher', 'square'), ('ic_launcher_round', 'round')): render(shaped(kind), px, os.path.join(RES, f'mipmap-{dens}', f'{name}.png'), True)
for out in (os.path.join(ROOT, 'play-icon-512.png'), os.path.join(ROOT, '..', '..', 'fastlane', 'metadata', 'android', 'en-US', 'images', 'icon.png'), os.path.expanduser('~/emberluth-site/assets/icon.png')):
    if os.path.isdir(os.path.dirname(out)): render(full_svg(), 512, out, False)
render(full_svg(), 4096, os.path.join(ROOT, 'stringhues-icon-4096.png'), False)
render(full_svg(), 1024, os.path.join(ROOT, 'stringhues-icon-1024.png'), False)
print('icon set built')
