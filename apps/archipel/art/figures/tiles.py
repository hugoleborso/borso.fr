"""The ground of the board: a slab and its scenery per terrain, the sand under the land and the shade a slab casts on it, the number token, the signs and the pier of a port, the mist of a hidden tile, and the island of the large logo."""
import random
from common import *
from blockers import ball
# How large trees, sheep, bricks, sheaves and mountains are. Tokens and pieces keep their size.
SCENERY=.85
# The face of a slab, where pieces and tokens stand. Its picture is placed by the centre of that face.
TOP=.13; SLAB=.03; SAND=.034; SEABED=-.02
R=1/math.sqrt(3)
TOKEN='#f3eee0'
PAINT=dict(wood='#4db36c',brick='#d8623b',wheat='#f2b62c',wool='#8fcb45',ore='#8790b8',desert='#ecd29a',gold='#ffd34a')
CANVAS=1.4
M={}
def mat(h,rough=.7,coat=0,metal=0):
    k=(h,rough,coat,metal)
    if k not in M: M[k]=plain('m'+h,lin(h),rough,metal,coat)
    return M[k]
def toned(h,f): return '#'+''.join('%02x'%max(0,min(255,round(int(h[i:i+2],16)*f))) for i in (1,3,5))
def rounded(r,q,n=6):
    """A hexagon standing on a corner, its corners rounded by q."""
    p=[]
    for k in range(6):
        a=30+60*k; c=r-q/math.cos(math.radians(30)); cx,cy=c*math.cos(math.radians(a)),c*math.sin(math.radians(a))
        for j in range(n+1):
            b=math.radians(a-30+60*j/n); p.append((cx+q*math.cos(b),cy+q*math.sin(b)))
    return p
def stage(name,samples=64):
    """An empty scene under a sun, like the whole board has, seen around the face of the slab."""
    M.clear(); reset(480,CANVASES.get(name,CANVAS),samples); sc=bpy.context.scene
    for o in list(sc.objects):
        if o.type=='LIGHT' or 'ground' in o: bpy.data.objects.remove(o)
    sc.camera.location.z+=TOP
    s=bpy.data.lights.new('s','SUN'); s.energy=2.5; s.angle=math.radians(9); s.color=(1,.96,.9)
    o=bpy.data.objects.new('s',s); sc.collection.objects.link(o); o.rotation_euler=(-Vector((-3,2.6,5.2))).to_track_quat('-Z','Y').to_euler()
    sky=sc.world.node_tree.nodes['Map Range']; sky.inputs[3].default_value=.95; sky.inputs[4].default_value=.35
def tree(x,y,s,m,tr):
    s*=SCENERY; place(lathe([(0,0),(.012,0),(.012,.04),(0,.04)],tr,seg=10,bevel=0),at=(x,y,TOP),scale=s)
    for a,b,c in ((.066,.03,.13),(.052,.085,.185),(.036,.14,.235)): place(lathe([(0,b),(a,b),(0,c)],m,seg=28,angle=40),at=(x,y,TOP),scale=s)
def sheep(x,y,yaw,s=1):
    w=mat('#fffaf0',.8); k=mat('#2b2a33',.6); q=[ball(.034,w,(.038*math.cos(a*math.tau/9),.024*math.sin(a*math.tau/9),.058)) for a in range(9)]
    q+=[ball(.042,w,(0,0,.075),(1.25,.9,.8)),ball(.024,k,(.076,0,.072),(1.2,.8,.95)),ball(.009,k,(.066,.022,.082),(1,1.5,.6)),ball(.009,k,(.066,-.022,.082),(1,1.5,.6))]
    q+=[place(lathe([(0,0),(.008,0),(.008,.04),(0,.04)],k,seg=10,bevel=0),at=(a,b,0)) for a in (-.03,.03) for b in (-.02,.02)]
    group(q,(x,y,TOP),yaw,s*SCENERY)
def bricks(x,y,yaw,m,m2,s=1):
    q=[]
    for z,row in enumerate(((-.056,0,.056),(-.028,.028),(0,))):
        for a in row:
            for b in (-.03,.03) if z==0 else (0,): q.append(place(box(.052,.052 if z==0 else .06,0,.036,m if (z+round(a*100))%2 else m2,bevel=.005),at=(a,b,z*.038)))
    group(q,(x,y,TOP),yaw,1.42*s*SCENERY)
def sheaf(x,y,s,m,b):
    s*=SCENERY; place(lathe(curve_pts([(.040,0),(.030,.035),(.017,.062),(.034,.105),(.050,.145)])+[(0,.165)],m,seg=26,bevel=0),at=(x,y,TOP),scale=s)
    place(lathe([(.019,.052),(.025,.058),(.025,.068),(.019,.074)],b,seg=20,bevel=0,caps=False),at=(x,y,TOP),scale=s)
def peak(x,y,r,h,m,sn):
    r*=SCENERY; h*=SCENERY; n=6; a0=random.random(); J=[random.uniform(.82,1.12) for _ in range(n)]; c=.62
    f=[(math.cos(a0+k*math.tau/n)*r*J[k],math.sin(a0+k*math.tau/n)*r*J[k]) for k in range(n)]
    v=[(a,b,0) for a,b in f]+[(a*(1-c),b*(1-c),h*(c+(.07 if k%2 else -.06))) for k,(a,b) in enumerate(f)]+[(0,0,h)]
    place(obj('rock',v,[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]+[tuple(range(n))[::-1]],m,bevel=0,smooth=False),at=(x,y,TOP))
    place(obj('snow',v,[(k+n,(k+1)%n+n,2*n) for k in range(n)],sn,bevel=0,smooth=False),at=(x,y,TOP))
def cactus(x,y,s):
    m=mat('#5f9a5a',.6)
    trunk=lambda r,h:lathe([(r,0)]+[(r*math.cos(a),h+r*math.sin(a)) for a in [math.pi/2*i/8 for i in range(8)]]+[(0,h+r)],m,seg=18,bevel=0)
    arm=lambda r,h:lathe([(0,0),(r,0),(r,h),(0,h)],m,seg=14,bevel=0)
    group([trunk(.020,.12),place(trunk(.013,.045),at=(.042,0,.062)),place(arm(.012,.045),at=(0,0,.066),roll=90),place(trunk(.012,.035),at=(-.036,0,.082)),place(arm(.011,.036),at=(0,0,.086),roll=-90)],(x,y,TOP),0,s*SCENERY)
# Everything stands clear of the middle, where the number token lies.
def wood_():
    m,tr=mat('#1d7a45'),mat('#7a4d2c',.8)
    for a,b in ((-.23,.235),(.23,.235),(-.23,-.235),(.23,-.235)):
        for dx,dy,s in ((-.055,.045,.86),(.065,.02,.98),(-.01,-.055,.78)): tree(a+dx*SCENERY,b+dy*SCENERY,s*random.uniform(.92,1.08),m,tr)
    tree(-.05,.36,.8,m,tr); tree(.06,.34,.9,m,tr)
def wool():
    for x,y,yaw in ((-.22,.25,20),(.17,.29,195),(.24,-.21,150),(-.2,-.25,-15)): sheep(x,y,yaw,1.12)
    for x,y in ((0,.36),(-.33,.08),(.05,-.36),(.33,.05)): ball(.026,mat(toned(PAINT['wool'],.82),.8),(x,y,TOP),(1.5,1,.6))
def brick():
    m,m2=mat('#a93f24'),mat('#f3946a')
    for x,y,yaw in ((-.21,.25,12),(.22,.24,-18),(.2,-.26,8),(-.23,-.23,-14)): bricks(x,y,yaw,m,m2)
def wheat():
    c=PAINT['wheat']; m,b,furrow=mat(c,.75),mat(toned(c,.62),.8),mat(toned(c,.88),.8)
    for j in range(-4,5):
        y=j*.1; far=abs(y)>.22; out=min(.42,(R*.9-abs(y))*math.sqrt(3)) if far else .42; start=0 if far else .25
        for s in (-1,1):
            if out-start>.05: place(ball(.026,furrow,(0,0,0)),at=(s*(start+out)/2,y,TOP-.006),scale=((out-start)/.054,1,.75))
    for x,y in ((-.25,.25),(-.13,.31),(.14,.31),(.26,.24),(-.24,-.22),(-.12,-.3),(.13,-.3),(.25,-.22)): sheaf(x,y,.98,m,b)
def ore():
    m,sn=mat('#6d76a3',.75),mat('#ffffff',.6)
    for p in ((-.20,.25,.125,.21),(-.05,.33,.09,.15),(.2,.26,.135,.25),(.24,-.24,.105,.15),(-.23,-.22,.12,.18),(-.1,-.31,.07,.10)): peak(*p,m,sn)
def desert():
    for x,y,s in ((-.2,.22,1.3),(.22,-.25,1.2),(.1,.3,.9)): ball(.09,mat(toned(PAINT['desert'],.93),.9),(x,y,TOP),(1.5*s,.7*s,.35))
    cactus(-.27,.12,1.15); cactus(.25,.17,.9); cactus(.2,-.24,1)
def gold():
    for x,y,s in ((-.22,.26,1.1),(-.1,.33,.8),(.21,.27,1.2),(.24,-.23,1),(-.21,-.25,1.15),(-.08,-.33,.75),(.1,-.32,.8)): ball(.06*s*SCENERY,mat('#e09a12',.28,0,.5),(x,y,TOP),(1.2,.9,.8))
TERRAINS=dict(wood=wood_,brick=brick,wheat=wheat,wool=wool,ore=ore,desert=desert,gold=gold)
def slab(paint,x=0,y=0): return place(prism_z(rounded(R*.955,.07),SLAB,TOP,mat(paint,.38,.35),bevel=.03,seg=5,angle=50),at=(x,y,0))
def terrain(name):
    random.seed(7); slab(PAINT[name]); TERRAINS[name]()
def beach(): prism_z(rounded(R*1.21,.2),SEABED,SAND,mat('#f7dda0',.85),bevel=.012,seg=3)
def sand():
    # laid over every beach, it hides the edges the neighbours would show on each other
    p=rounded(R*1.21-.012/math.cos(math.radians(30)),.188); obj('sand',[(x,y,SAND) for x,y in p],[tuple(range(len(p)))],mat('#f7dda0',.85),bevel=0)
def shade():
    slab('#ffffff'); bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,SAND)); g=bpy.context.object; g['ground']=1; g.data.materials.append(mat('#f7dda0',.85))
def seabed(z=0): bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,z)); bpy.context.object['ground']=1
def disc(r,z0,z1,m,bevel): return lathe([(0,z0),(r,z0),(r,z1),(0,z1)],m,bevel=bevel,bseg=4)
def token(): seabed(TOP); place(disc(.222,0,.042,mat(TOKEN,.5,.1),.010),at=(0,0,TOP))
def dock(scale): return wood('dock',lin('#a8703f'),rough=.7,coat=0,grain=.2,edge=.3,scale=scale)
def sign(paint): seabed(); disc(.217,-.02,.05,dock((8,40,40)),.008); disc(.192,.05,.085,mat(paint,.38,.35),.010)
def pier():
    """A run of planks along x, seen from straight above under a high sun: the site turns it on the ground towards its corner."""
    sc=bpy.context.scene; sc.camera.rotation_euler=(0,0,0); sc.camera.location=(0,0,6); sc.objects['s'].rotation_euler=(0,0,0); seabed(); m=dock((8,40,40))
    for k in range(PLANKS): place(box(.040,.088,.045,.066,m,bevel=.004),at=((k-(PLANKS-1)/2)*PITCH,0,0))
def mist():
    seabed(); m=mat('#f4fbfb',.95)
    for x,y,z,s in ((0,0,.16,1.45),(-.26,.06,.10,1.1),(.27,.04,.11,1.12),(-.12,.27,.09,1.05),(.16,.28,.08,.98),(-.15,-.24,.09,1.08),(.15,-.26,.08,1.0),(-.37,-.10,.05,.72),(.38,-.12,.05,.7),(.02,-.41,.05,.68),(-.33,.24,.05,.72),(.35,.24,.05,.66),(0,.43,.05,.66),(.1,.1,.26,.9),(-.12,.06,.24,.85)): ball(.17*s,m,(x,y,z),(1.08,1,.72))
# The large logo: the A of the app's icon, row by row, and the terrain of each of its tiles from the top left.
LOGO_ROWS=('1','11','111','1111','11011','110011','1111111','11000011','110000011')
LOGO_TERRAINS='wood wool ore wheat brick wool brick ore wood wheat wool wheat brick ore wood ore wheat brick wool brick wood wool ore wood wheat wheat wood wool brick ore wool wheat ore'.split()
LOGO_PIXELS=160
def logo_wood(x,y,rr):
    for a,b,s in ((-.02,.22,1.75),(-.23,-.02,1.9),(.22,.02,2),(0,-.2,1.75)): tree(x+a+rr(-.02,.02),y+b,s,mat('#1d7a45'),mat('#7a4d2c',.8))
def logo_wool(x,y,rr):
    sheep(x-.12,y+.14,rr(-25,25),2.1); sheep(x+.13,y-.17,180+rr(-25,25),2.1)
def logo_brick(x,y,rr): bricks(x,y-.02,rr(-22,22),mat('#a93f24'),mat('#f3946a'),2.1)
def logo_wheat(x,y,rr):
    c=PAINT['wheat']
    for j in range(-3,4): b=j*.13; place(ball(.026,mat(toned(c,.88),.8),(0,0,0)),at=(x,y+b,TOP-.006),scale=(min(.42,(R*.9-abs(b))*math.sqrt(3))/.027,1.3,.75))
    for a,b in ((0,.16),(-.2,-.12),(.2,-.12)): sheaf(x+a,y+b,2.5,mat(c,.75),mat(toned(c,.62),.8))
def logo_ore(x,y,rr):
    for a,b,r,h in ((.10,.12,.29,.50),(-.2,0,.22,.34),(.17,-.18,.19,.25)): peak(x+a,y+b,r,h,mat('#6d76a3',.75),mat('#ffffff',.6))
LOGO_SCENERY=dict(wood=logo_wood,wool=logo_wool,brick=logo_brick,wheat=logo_wheat,ore=logo_ore)
def logo():
    """Fewer and bigger things on each tile, so that they read at the size of the home screen, on a wider beach."""
    r=bpy.context.scene.render; r.resolution_x=r.resolution_y=int(CANVASES['logo']*LOGO_PIXELS); random.seed(7); seabed(); terrains=iter(LOGO_TERRAINS)
    for row,cells in enumerate(LOGO_ROWS):
        for i,cell in enumerate(cells):
            if cell=='0': continue
            t=next(terrains); x,y=i-(len(cells)-1)/2,(4-row)*1.5*R
            # each beach a hair above the last one, or two faces at one height would flicker
            place(prism_z(rounded(R*1.42,.2),SEABED,SAND+(4*row+i)*.0002,mat('#f7dda0',.85),bevel=.015,seg=3),at=(x,y,0)); slab(PAINT[t],x,y); LOGO_SCENERY[t](x,y,random.uniform)
PLANKS=30; PITCH=.052; CANVASES=dict(pier=1.62,mist=1.9,logo=10.4)
SIGNS={'sign-generic':TOKEN,**{f'sign-{t}':PAINT[t] for t in ('wood','brick','wheat','wool','ore')}}
# These cast their own shade, because nothing is laid between them and the ground.
SHADED={'token':token,**{n:(lambda c=c:sign(c)) for n,c in SIGNS.items()},'pier':pier,'mist':mist,'logo':logo}
PIECES={**{t:(lambda t=t:terrain(t)) for t in TERRAINS},'beach':beach,'sand':sand,'shade':shade,**SHADED}
