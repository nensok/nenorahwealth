# Generates every logo asset from one definition. Run: python3 design/mark.py
import os, subprocess
OUT=os.path.join(os.path.dirname(__file__),'..','assets','images'); D=os.path.dirname(os.path.abspath(__file__))
GREEN,GOLD,PALE,WHITE='#0F4D3A','#E5A823','#EAF3EC','#FFFFFF'
# N on a 100x100 box: two stems + a diagonal, cut by the two naira bars.
def mark(stem,gold,uid,x=0,y=0,s=1.0):
    n='M10 4H33L67 59V4H90V96H67L33 41V96H10Z'
    clips=''.join(f'<clipPath id="{uid}{i}"><rect x="0" y="{a}" width="100" height="{h}"/></clipPath>' for i,(a,h) in enumerate([(0,37),(63,37)]))
    n2=''.join(f'<path d="{n}" fill="{stem}" clip-path="url(#{uid}{i})"/>' for i in (0,1))
    # the naira bar, divided along the N's own diagonal: one salary, two shares
    bar=f'<path d="M0 43H38.4L47 57H0Z" fill="{gold}"/><path d="M44.4 43H100V57H53Z" fill="{gold}"/>'
    return f'<g transform="translate({x} {y}) scale({s})"><defs>{clips}</defs>{n2}{bar}</g>'
def svg(w,h,body,bg=None,r=0):
    b=f'<rect width="{w}" height="{h}" rx="{r}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{b}{body}</svg>'
def center(size,frac): k=size*frac/100; o=(size-100*k)/2; return dict(x=o,y=o,s=k)
def put(name,s,px):
    p=f'{D}/{name}.svg'; open(p,'w').write(s); subprocess.run(['rsvg-convert','-w',str(px),p,'-o',f'{OUT}/{name}.png'],check=True)
put('icon',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.54)),GREEN),1024)
put('apple-touch-icon',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.54)),GREEN),180)
put('favicon',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.64)),GREEN,200),48)
put('android-icon-foreground',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.40))),1024)
put('android-icon-background',svg(1024,1024,'',GREEN),1024)
put('android-icon-monochrome',svg(1024,1024,mark(WHITE,WHITE,'a',**center(1024,.40))),1024)
put('splash-icon',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.6))),1024)
put('mark-on-light',svg(1024,1024,mark(GREEN,'#D9981E','a',**center(1024,.96))),512)
put('mark-on-dark',svg(1024,1024,mark(PALE,GOLD,'a',**center(1024,.96))),512)
