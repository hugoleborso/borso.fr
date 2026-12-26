"""pack.py [quality]: turns masters/ into the two atlases of the pieces, and prints where each piece sits, for figure-atlas.core.ts.
pack.py tiles [quality]: does the same with the tiles, for tile-atlas.core.ts."""
import os, sys
from PIL import Image, ImageFilter, ImageChops
HERE=os.path.dirname(os.path.abspath(__file__)); ASSETS=f'{HERE}/../../site/src/assets'
INK=(30,17,8)
def pack_tiles(quality):
    """One cell a picture, five in a row, at the size they were rendered."""
    names=['wood','brick','wheat','wool','ore','desert','gold','beach','sand','shade']; pad=4; across=5
    ims={n:Image.open(f'{HERE}/masters/tile-{n}.png').convert('RGBA') for n in names}
    # a shade so thin that nobody sees it would still draw the border of its picture on its neighbours, and none falls beyond the sand
    thin=ims['shade'].getchannel('A').point(lambda a:round(max(0,a-10)*255/245)); ims['shade'].putalpha(ImageChops.multiply(thin,ims['beach'].getchannel('A')))
    boxes={n:(lambda b:(b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad))(i.getbbox()) for n,i in ims.items()}
    rows=[names[i:i+across] for i in range(0,len(names),across)]; tall=[max(boxes[n][3]-boxes[n][1] for n in r) for r in rows]
    wide=max(sum(boxes[n][2]-boxes[n][0] for n in r) for r in rows); sheet=Image.new('RGBA',(wide,sum(tall))); y=0
    for r,t in zip(rows,tall):
        x=0
        for n in r:
            l,u,e,d=boxes[n]; half=ims[n].width/2; sheet.paste(ims[n].crop(boxes[n]),(x,y))
            print(f'{n}: sheet x {x} y {y} | from centre x {l-half:g} y {u-half:g} | w {e-l} h {d-u}'); x+=e-l
        y+=t
    path=f'{ASSETS}/board-tiles.webp'; sheet.save(path,quality=quality,method=6,alpha_quality=90); print('tiles',sheet.size,os.path.getsize(path),'bytes')
if sys.argv[1:2]==['tiles']:
    pack_tiles(int(sys.argv[2]) if len(sys.argv)>2 else 82); sys.exit()
UNIT=480; COL=['red','blue','orange','white','pink','black']
PIECES=['road-up','road-left','road-right','colony','city','city-walled','knight','knight-idle','ship']
def master(n):
    im=Image.open(f'{HERE}/masters/{n}.png').convert('RGBA')
    if not n.endswith('-shadow'): return im
    # the cast shadow thins out with distance; a tight all-round occlusion lifts the piece off any terrain
    u=im.width/1.3; k=.42 if n.startswith('road') else .33; cast=im.getchannel('A').point(lambda a:int(a*(k+k*a/255)))
    body=Image.open(f"{HERE}/masters/{n.replace('-shadow','-white')}.png").getchannel('A')
    halo=body.filter(ImageFilter.GaussianBlur(u*.022)).point(lambda a:min(255,int(a*1.5*.62)))
    # gone before the number tokens and well before the image ends
    fade=Image.radial_gradient('L').resize(im.size).point(lambda v:max(0,min(255,int(255*(.60-v/255*.65*2**.5)/.26)))); cast=ImageChops.multiply(cast,fade)
    a=ImageChops.invert(ImageChops.multiply(ImageChops.invert(cast),ImageChops.invert(halo)))
    im=Image.new('RGBA',im.size,INK); im.putalpha(a); return im
bpx,spx=480,160; q=int(sys.argv[1]) if len(sys.argv)>1 else 82; PAD=4; SEEN=40
def boxes(names):
    b=None
    for n in names:
        bb=master(n).getbbox(); b=bb if b is None else (min(b[0],bb[0]),min(b[1],bb[1]),max(b[2],bb[2]),max(b[3],bb[3]))
    return b
def trims(name,box):
    """How much of each corner of a body's box stays empty, cut at 45 degrees: top left, top right, bottom left, bottom right."""
    names=[f'{name}-{c}' for c in COL] if name in PIECES else [name+'-white']; w,h=box[2]-box[0],box[3]-box[1]; least=[w]*4
    for n in names:
        a=cell(n,box,bpx).getchannel('A').load()
        for y in range(h):
            across=[x for x in range(w) if a[x,y]>SEEN]
            if across:
                l,r=across[0],w-across[-1]-1; least=[min(k,v) for k,v in zip(least,(l+y,r+y,l+h-1-y,r+h-1-y))]
    return least
def cell(name,box,px):
    # resample the whole master so that every colour of a piece lands on the same pixel grid
    im=master(name); k=px/UNIT; full=im.resize((round(624*k),)*2,Image.LANCZOS)
    return full.crop(box)
def scaled(b,px,pad=PAD):
    k=px/UNIT; import math
    return (math.floor(b[0]*k)-pad,math.floor(b[1]*k)-pad,math.ceil(b[2]*k)+pad,math.ceil(b[3]*k)+pad)
UNOWNED=['robber','pirate','port-ship']
rows=[]; y=0; W=0
for p in PIECES:
    b=scaled(boxes([f'{p}-{c}' for c in COL]),bpx); rows.append((p,b,y)); y+=b[3]-b[1]; W=max(W,6*(b[2]-b[0]))
x=0;tall=0;extra=[]
for p in UNOWNED:
    b=scaled(boxes([p+'-white']),bpx); extra.append((p,b,x)); x+=b[2]-b[0]; tall=max(tall,b[3]-b[1])
at=Image.new('RGBA',(W,y+tall))
for p,b,l in extra:
    at.paste(cell(p+'-white',b,bpx),(l,y)); rows.append((p,b,y)); print(p,'body x',l)
for p,b,top in rows[:9]:
    for i,c in enumerate(COL): at.paste(cell(f'{p}-{c}',b,bpx),(i*(b[2]-b[0]),top))
at.save(f'{ASSETS}/figure-bodies.webp',quality=q,method=6,alpha_quality=90)
srows=[];x=0;H=0
for p in PIECES+UNOWNED:
    b=scaled(boxes([p+'-shadow']),spx); srows.append((p,b,x)); x+=b[2]-b[0]; H=max(H,b[3]-b[1])
sh=Image.new('RGBA',(x,H))
for p,b,l in srows: sh.paste(cell(p+'-shadow',b,spx),(l,0))
sh.save(f'{ASSETS}/figure-shadows.webp',quality=q,method=6,alpha_quality=90)
print('bodies',at.size,'shadows',sh.size)
half=lambda px:round(624*px/UNIT)/2
for (p,b,t),(_,s,l) in zip(rows,srows):
    print(f"{p}: body left {b[0]-half(bpx):g} top {b[1]-half(bpx):g} w {b[2]-b[0]} h {b[3]-b[1]} at y {t} | shadow left {s[0]-half(spx):g} top {s[1]-half(spx):g} w {s[2]-s[0]} h {s[3]-s[1]} at x {l} | trims {trims(p,b)}")
