"""Draws Ichor's banner and logo as SVG. Run: python scripts/make_brand.py"""
import math, random, pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "img"
random.seed(7)

DEFS = """<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#050f18"/><stop offset=".42" stop-color="#0d2c40"/>
 <stop offset=".7" stop-color="#2a6070"/><stop offset=".88" stop-color="#c98f4a"/><stop offset="1" stop-color="#f3c878"/></linearGradient>
<radialGradient id="glow" cx="800" cy="390" r="560" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#fff0c2" stop-opacity=".95"/><stop offset=".22" stop-color="#f2b955" stop-opacity=".55"/>
 <stop offset=".6" stop-color="#d08a3a" stop-opacity=".12"/><stop offset="1" stop-color="#d08a3a" stop-opacity="0"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#fff0c4"/><stop offset=".5" stop-color="#ddb056"/><stop offset="1" stop-color="#7f5418"/></linearGradient>
<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d8c8c"/><stop offset="1" stop-color="#a7835a"/></linearGradient>
<linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4a58"/><stop offset="1" stop-color="#2c4a4c"/></linearGradient>
<linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2230"/><stop offset="1" stop-color="#06111a"/></linearGradient>
<radialGradient id="vig" cx="800" cy="300" r="900" gradientUnits="userSpaceOnUse">
 <stop offset=".55" stop-color="#030a10" stop-opacity="0"/><stop offset="1" stop-color="#030a10" stop-opacity=".85"/></radialGradient>
<linearGradient id="hall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#f0a948"/></linearGradient>
</defs>"""

def rays():
    out = []
    for i in range(16):
        a = i * 360 / 16 + 6
        w = 26 if i % 2 else 48
        out.append(f'<polygon points="0,0 {-w},-900 {w},-900" transform="rotate({a:.1f})" fill="#ffe2a0" opacity="{.05 if i%2 else .09}"/>')
    return '<g transform="translate(800 390)">' + "".join(out) + "</g>"

def column(x, y, h, w=18):
    flutes = "".join(f'<rect x="{x+3+k*4}" y="{y+6}" width="1.2" height="{h-12}" fill="#04101a" opacity=".55"/>' for k in range(4))
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#0b1c28"/>'
            f'<rect x="{x+w-3}" y="{y}" width="3" height="{h}" fill="#f2c56a" opacity=".55"/>' + flutes +
            f'<rect x="{x-4}" y="{y-6}" width="{w+8}" height="7" fill="#0b1c28"/><rect x="{x-4}" y="{y+h}" width="{w+8}" height="6" fill="#0b1c28"/>')

def temple():
    cols = "".join(column(676 + i * 34, 300, 92) for i in range(8))
    return f"""<g>
<rect x="672" y="296" width="256" height="100" fill="url(#hall)" opacity=".9"/>
{cols}
<rect x="660" y="282" width="280" height="16" fill="#0b1c28"/><rect x="660" y="282" width="280" height="2" fill="#f6d488" opacity=".8"/>
<polygon points="648,282 800,232 952,282" fill="#0b1c28"/>
<polyline points="648,282 800,232 952,282" fill="none" stroke="#f6d488" stroke-width="2" opacity=".85"/>
<polygon points="690,276 800,244 910,276" fill="none" stroke="#f6d488" stroke-width="1" opacity=".35"/>
<rect x="652" y="398" width="296" height="12" fill="#0b1c28"/><rect x="640" y="410" width="320" height="12" fill="#0a1822"/>
<rect x="652" y="398" width="296" height="1.5" fill="#f6d488" opacity=".6"/><rect x="640" y="410" width="320" height="1.5" fill="#f6d488" opacity=".45"/>
</g>"""

def pillar(x, y, rot, h, broken=True):
    top = f'<polygon points="{x},{y} {x+12},{y-10} {x+24},{y-3} {x+40},{y-12} {x+40},{y}" fill="#0c1f2b"/>' if broken else ""
    flutes = "".join(f'<rect x="{x+6+k*7}" y="{y+4}" width="1.6" height="{h-10}" fill="#04101a" opacity=".5"/>' for k in range(5))
    return (f'<g transform="rotate({rot} {x+20} {y+h/2})">{top}<rect x="{x}" y="{y}" width="40" height="{h}" fill="#0c1f2b"/>{flutes}'
            f'<rect x="{x+36}" y="{y}" width="4" height="{h}" fill="#f2c56a" opacity=".6"/>'
            f'<path d="M{x-10} {y+h} q30 30 60 0 l-8 26 q-22 14 -44 0z" fill="#0a1a24"/>'
            f'<path d="M{x+40} {y+h} q10 4 10 0 l-8 26" fill="none" stroke="#f2c56a" stroke-width="2" opacity=".5"/></g>')

def bolt():
    pts = [(1240, -10), (1190, 70), (1215, 78), (1140, 160), (1168, 166), (1060, 252), (1090, 196), (1062, 190), (1120, 120), (1094, 114)]
    p = " ".join(f"{x},{y}" for x, y in [(1240,-10),(1188,74),(1214,80),(1136,164),(1166,170),(1036,262)])
    return (f'<polyline points="{p}" fill="none" stroke="#f3c66b" stroke-width="16" opacity=".18" stroke-linejoin="round"/>'
            f'<polyline points="{p}" fill="none" stroke="#fff6d8" stroke-width="4" stroke-linejoin="round"/>'
            '<polyline points="1188,74 1150,96 1128,92" fill="none" stroke="#fff6d8" stroke-width="2" opacity=".7"/>')

def sparks():
    out = []
    for _ in range(46):
        x = random.uniform(80, 1520); y = random.uniform(60, 470); r = random.uniform(.8, 2.6)
        out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}" fill="#ffe2a0" opacity="{random.uniform(.25,.8):.2f}"/>')
    return "".join(out)

def art(left_pillar=True, right_pillar=False):
    return f"""<rect width="1600" height="560" fill="url(#sky)"/>
<circle cx="800" cy="390" r="560" fill="url(#glow)"/>
{rays()}
<circle cx="800" cy="372" r="62" fill="#fff4d2"/>
<ellipse cx="380" cy="190" rx="220" ry="18" fill="#ffe8b5" opacity=".10"/><ellipse cx="1220" cy="230" rx="260" ry="16" fill="#ffe8b5" opacity=".10"/>
<ellipse cx="560" cy="300" rx="160" ry="10" fill="#ffe8b5" opacity=".14"/><ellipse cx="1080" cy="320" rx="180" ry="10" fill="#ffe8b5" opacity=".14"/>
<path d="M0 410 L110 350 L190 380 L320 300 L430 360 L520 330 L610 372 L700 350 L800 380 L900 345 L1010 372 L1120 318 L1230 362 L1350 296 L1460 352 L1600 318 L1600 560 L0 560Z" fill="url(#far)" opacity=".55"/>
<path d="M0 450 L140 392 L260 430 L380 384 L500 440 L560 420 L1040 420 L1110 438 L1220 380 L1340 428 L1470 384 L1600 420 L1600 560 L0 560Z" fill="url(#mid)"/>
<path d="M560 560 L590 470 L600 422 L1000 422 L1010 470 L1040 560Z" fill="url(#near)"/>
<path d="M600 422 L1000 422" stroke="#f6d488" stroke-width="2" opacity=".5"/>
{temple()}
{bolt()}
{pillar(250, 200, -14, 150) if left_pillar else ''}
{pillar(1330, 230, 11, 120) if right_pillar else ''}
<path d="M0 560 L0 380 Q70 372 120 400 L210 430 Q300 450 360 500 L430 560Z" fill="url(#near)"/>
<path d="M0 380 Q70 372 120 400 L210 430 Q300 450 360 500" fill="none" stroke="#f2c56a" stroke-width="2" opacity=".35"/>
<path d="M1600 560 L1600 400 Q1530 392 1480 418 L1390 452 Q1300 470 1250 515 L1200 560Z" fill="url(#near)"/>
<path d="M1600 400 Q1530 392 1480 418 L1390 452 Q1300 470 1250 515" fill="none" stroke="#f2c56a" stroke-width="2" opacity=".35"/>
{sparks()}
<rect width="1600" height="560" fill="url(#vig)"/>
<rect y="548" width="1600" height="12" fill="#07131c"/><rect y="549" width="1600" height="3" fill="url(#gold)"/>
<polygon points="780,560 800,538 820,560" fill="url(#gold)"/>"""

def svg(body, w=1600, h=560, extra=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" overflow="hidden" style="overflow:hidden" role="img" aria-label="A golden temple on a cliff at sunset, struck by lightning">{DEFS}<clipPath id="frame"><rect width="{w}" height="{h}"/></clipPath><g clip-path="url(#frame)">{extra}{body}</g></svg>\n'

LOGO = """<g><polygon points="32,2 58,17 58,47 32,62 6,47 6,17" fill="#0b1c28" stroke="url(#gold)" stroke-width="3"/>
<path d="M32 13 C32 13 18 30 18 39 a14 14 0 0 0 28 0 C46 30 32 13 32 13Z" fill="url(#gold)"/>
<polyline points="35,26 28,38 34,38 29,50" fill="none" stroke="#0b1c28" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></g>"""

(OUT / "banner.svg").write_text(svg(art()))
(OUT / "logo.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">{DEFS}{LOGO}</svg>\n')
word = """<g transform="translate(56 214) scale(2.1)">""" + LOGO + "</g>" + \
 '<text x="206" y="318" font-family="Cinzel, Trajan Pro, Georgia, serif" font-size="120" font-weight="800" fill="url(#gold)" stroke="#3a2608" stroke-width="2">Ichor</text>' + \
 '<text x="212" y="366" font-family="Cinzel, Trajan Pro, Georgia, serif" font-size="25" fill="#f3e6c4">Build and damage lab for SMITE 2</text>'
(OUT.parent.parent / "docs" / "readme-banner.svg").write_text(svg(art(False, True) + '<rect width="760" height="560" fill="#030a10" opacity=".35"/>' + word))
print("wrote banner.svg, logo.svg, docs/readme-banner.svg")
