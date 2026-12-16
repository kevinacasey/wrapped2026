"""Create the clearly labeled illustration fixtures used before real photos are added."""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1]/'assets/demo'
OUT.mkdir(parents=True, exist_ok=True)
palettes = {
    'winter': ('#b9d8ec', '#edf5f7', '#c9dbe5', '#637f91', '#fff6d9'),
    'spring': ('#cee6de', '#d6dfae', '#6c996b', '#587b69', '#f6c6bf'),
    'summer': ('#c0e3e8', '#edcf98', '#83b8b1', '#527e7d', '#ffe0a0'),
    'autumn': ('#e8d4b5', '#c58c4f', '#b27341', '#706448', '#ffdb9f'),
}
for season, (sky, ground, hill, dark, sun) in palettes.items():
    for variant in range(2):
        trees = ''.join(f'<path d="m{x} {y} -40 95h26v55h28v-55h26Z" fill="{dark}" opacity=".8"/>' for x,y in [(80,450),(210,400),(1020,430),(1120,370)])
        extras = ''
        if season == 'winter':
            extras = '<path d="m560 492 105-82 105 82v150H560Z" fill="#a46a50"/><path d="m541 497 124-103 124 103Z" fill="#f9fcfc"/><rect x="644" y="547" width="47" height="95" fill="#674c42"/><path d="M0 690Q340 610 650 690t550-20V900H0Z" fill="#f2f7f8"/>'
        elif season == 'spring':
            extras = ''.join(f'<path d="M{x} {y+45}v-65" stroke="#527d58" stroke-width="5"/><circle cx="{x}" cy="{y-20}" r="17" fill="{color}"/><circle cx="{x}" cy="{y-20}" r="6" fill="#f9e5a6"/>' for x,y,color in [(120,785,'#eabcb0'),(300,750,'#f4e5bc'),(870,790,'#d59fae'),(1030,730,'#f2c5c1')])
        elif season == 'summer':
            extras = '<path d="M0 620q300-40 600 12t600-12v280H0Z" fill="#91c2c2"/><path d="M0 700q400-30 800 0t400-10M0 770q380-30 700 0t500-5" stroke="#c9e1d5" stroke-width="7" fill="none"/><path d="m420 650 125 0-60 38Z" fill="#f9f0df"/><path d="M480 644V520l54 108h-54Z" fill="#f5e6cf"/>'
        else:
            extras = '<path d="M480 900q-100-150 70-270t100-155" stroke="#eac79a" stroke-width="80" fill="none"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>' for x,y,r,color in [(190,440,98,'#b96a3b'),(1050,460,112,'#c98b43'),(80,390,70,'#b08640'),(1140,390,65,'#bf7442')])
        if variant: extras += '<path d="m740 592 85-55 85 55v95H740Z" fill="#f5e4c7"/><path d="m726 595 99-69 99 69Z" fill="#846751"/><rect x="809" y="628" width="31" height="59" fill="#637b76"/>'
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="{sky}"/><stop offset="1" stop-color="#f8f3e8"/></linearGradient><filter id="grain"><feTurbulence baseFrequency=".65" numOctaves="3" seed="{variant+2}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><rect width="1200" height="900" fill="url(#sky)"/><circle cx="{850 if variant else 330}" cy="220" r="93" fill="{sun}"/><path d="M0 510 270 280l250 180 235-140 445 190v390H0Z" fill="{hill}"/><path d="M0 580Q260 440 540 560t660-35V900H0Z" fill="{ground}"/>{trees}{extras}<rect width="1200" height="900" filter="url(#grain)" opacity=".045"/><rect x="30" y="28" width="180" height="40" rx="4" fill="#ffffffd9"/><text x="120" y="55" font-family="Arial,sans-serif" font-size="19" fill="#41504a" text-anchor="middle" letter-spacing="2">TEST IMAGE</text></svg>'''
        (OUT/f'{season}-{variant}.svg').write_text(svg, encoding='utf-8')
for variant in range(2):
    pose = '<path d="M260 680q-130-220 70-280l30-110 95 92q65-22 130 0l90-92 40 130q126 51 114 211Z" fill="#e8d6be"/><path d="M385 486q30-25 60 0m100 0q30-25 60 0" stroke="#554b43" stroke-width="9" fill="none" stroke-linecap="round"/><path d="m480 528 17 18 17-18Z" fill="#b7847e"/><path d="M497 546v22m-19 0q19 16 38 0" stroke="#554b43" stroke-width="4" fill="none"/>' if not variant else '<ellipse cx="565" cy="625" rx="245" ry="115" fill="#e8d6be"/><path d="m350 580 18-87 65 54 69-33 32 92q-54 130-184-26Z" fill="#e8d6be"/><path d="m382 600 33 6m33-5 30-7" stroke="#554b43" stroke-width="7" stroke-linecap="round"/><path d="M775 641q135 60 120-45" stroke="#c9b297" stroke-width="47" fill="none" stroke-linecap="round"/>'
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#f3e9e6"/><rect x="235" y="110" width="730" height="480" rx="5" fill="#ceddd9"/><path d="M600 110v480M235 350h730" stroke="#fff8ef" stroke-width="20"/><circle cx="825" cy="235" r="65" fill="#faf1d6"/><path d="M235 510q180-160 365-50t365 0v130H235Z" fill="#92ada2"/><path d="M0 700q600-130 1200 0v200H0Z" fill="#d8c1bd"/>{pose}<rect x="30" y="28" width="180" height="40" rx="4" fill="#ffffffd9"/><text x="120" y="55" font-family="Arial,sans-serif" font-size="19" fill="#41504a" text-anchor="middle" letter-spacing="2">TEST IMAGE</text></svg>'
    (OUT/f'willow-{variant}.svg').write_text(svg, encoding='utf-8')
print('Created 10 labeled test illustrations.')

