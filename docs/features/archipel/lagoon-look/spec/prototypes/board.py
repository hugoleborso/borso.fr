"""board3d.py <theme> <out.png> [scale] [samples]: a whole Archipel board, for a mock-up."""
import sys,math,random,os
A='/home/user/borso.fr/apps/archipel/art/figures'; sys.path.insert(0,A); sys.dont_write_bytecode=True
import bpy,lib
from mathutils import Vector
theme,out=sys.argv[1:3]; K=float(sys.argv[3]) if len(sys.argv)>3 else 2; SM=int(sys.argv[4]) if len(sys.argv)>4 else 32
only=sys.argv[5] if len(sys.argv)>5 else ''
DEC=float(os.environ.get('DEC','1')); DEG=22; lib.TILT=math.radians(DEG); lib.C,lib.S=math.cos(lib.TILT),math.sin(lib.TILT)
from lib import *
import village,blockers
from village import O
PX=70; W,H,CY=390,446,196; OF={'large':.43,'mer':.47}.get(os.environ.get('MODE',''),.40)
import json
MODE=os.environ.get('MODE',''); BD=None; CX0=0; TK=1.
if MODE in('large','mer'):
    BD=json.load(open('bd-%s.json'%MODE)); PX,CX0,TK={'large':(55,-.5,1.1),'mer':(44,-.25,1.2)}[MODE]
if only=='logo': PX,W,H,CY=25,250,224,112
if only=='tiles': PX,W,H,CY=92,226,124,64
if only=='mist': PX,W,H,CY=44,72,64,34
if only.startswith('piece'): PX,W,H,CY=66,48,48,27
lib.PAINTS.update(red='#d3222e',blue='#2766dd',orange='#f07c1c')
TH={
 'lagon':dict(t=dict(wood='#4db36c',brick='#d8623b',wheat='#f2b62c',wool='#8fcb45',ore='#8790b8',desert='#ecd29a',hidden='#cfe3df',gold='#ffd34a'),sand='#f7dda0',rim=None,token='#f3eee0',rough=.38,coat=.35,tree='#1d7a45',dock='#a8703f',hot='#fffdf6',snow='#ffffff',rock='#6d76a3'),
 'carte':dict(t=dict(wood='#9cc4a0',brick='#d98e72',wheat='#e6c676',wool='#c3d596',ore='#aab1bd',desert='#ecdfc0'),sand='#efe0bd',rim='#c39a63',token='#f1f1ee',rough=.75,coat=0,tree='#4d8264',dock='#a98250',hot='#ffffff',snow='#ffffff',rock='#7f8a9b'),
 'affiche':dict(t=dict(wood='#2f9470',brick='#d5492f',wheat='#f2a82a',wool='#86c063',ore='#726f9c',desert='#f0c795'),sand='#ffe0bd',rim=None,token='#f5ebe0',rough=.85,coat=0,tree='#125a42',dock='#5b3a4a',hot='#cf3420',snow='#fff6ee',rock='#504c80')}[theme]
FAC=theme=='affiche'
lib.reset(100,1,SM)
sc=bpy.context.scene
for o in list(sc.objects):
    if o.type=='LIGHT' or o.name=='ground': bpy.data.objects.remove(o)
sc.render.threads=int(os.environ.get('THREADS','2'))
sc.render.resolution_x,sc.render.resolution_y=int(W*K),int(H*K)
cam=sc.camera; cam.data.ortho_scale=max(W,H)/PX; d=-(H/2-CY)/PX
cam.location=(CX0,-12*lib.S+d*lib.C,12*lib.C+d*lib.S); cam.data.clip_end=60
sun=bpy.data.lights.new('s','SUN'); sun.energy=2.5; sun.angle=math.radians(9); sun.color=(1,.96,.9)
so=bpy.data.objects.new('s',sun); sc.collection.objects.link(so); so.rotation_euler=(-Vector((-3,2.6,5.2))).to_track_quat('-Z','Y').to_euler()
def bg(n,v): sc.world.node_tree.nodes['Map Range'].inputs[n].default_value=v
bg(3,.95); bg(4,.35)
M={}
def mat(h,rough=None,coat=None):
    k=(h,rough,coat)
    if k not in M: M[k]=plain('m'+h,lin(h),TH['rough'] if rough is None else rough,coat=TH['coat'] if coat is None else coat)
    return M[k]
R=1/math.sqrt(3)
def hexa(r,x=0,y=0): return [(x+r*math.cos(math.radians(30+60*k)),y+r*math.sin(math.radians(30+60*k))) for k in range(6)]
def rnd(r,x=0,y=0,q=.1,n=6):
    p=[]
    for k in range(6):
        a=30+60*k; c=r-q/math.cos(math.radians(30)); cx,cy=x+c*math.cos(math.radians(a)),y+c*math.sin(math.radians(a))
        for j in range(n+1):
            b=math.radians(a-30+60*j/n); p.append((cx+q*math.cos(b),cy+q*math.sin(b)))
    return p
ROWS=[[('brick',8),('wood',10),('wool',8)],[('ore',4),('wood',9),('brick',11),('wood',3)],[('desert',0),('brick',9),('wool',2),('wool',12),('wood',3)],[('wheat',6),('wheat',5),('wheat',6),('ore',5)],[('ore',11),('wheat',10),('wool',4)]]
T=[(r,i,k,n,i-(len(row)-1)/2,-(r-2)*1.5*R) for r,row in enumerate(ROWS) for i,(k,n) in enumerate(row)]
if only=='tiles': T=[(0,0,'wheat',6,-.55,.0),(0,1,'wood',10,.55,.0)]
if BD: T=[(0,i,k,n,x,y) for i,(x,y,k,n) in enumerate(t for t in BD['tiles'] if t[2]!='sea')]
LOGO=['1','11','111','1111','11011','110011','1111111','11000011','110000011']
LK='wood wool ore wheat brick wool brick ore wood wheat wool wheat brick ore wood ore wheat brick wool brick wood wool ore wood wheat wheat wood wool brick ore wool wheat ore'.split()
if only=='logo':
    T=[];it=iter(LK)
    for r,row in enumerate(LOGO):
        for i,c in enumerate(row):
            if c=='1': T.append((r,i,next(it),0,i-(len(row)-1)/2,-(r-4)*1.5*R))
if only.startswith('piece') or only=='mist': T=[]
TOP=.13
def shade(h,f): return '#'+''.join('%02x'%max(0,min(255,round(int(h[i:i+2],16)*f))) for i in (1,3,5))
def tree(x,y,s,m,tr):
    s*=DEC
    z=TOP; seg=7 if FAC else 28
    place(lathe([(0,0),(.012,0),(.012,.04),(0,.04)],tr,seg=10,bevel=0),at=(x,y,z),scale=s)
    for a,b,c in ((.066,.03,.13),(.052,.085,.185),(.036,.14,.235)):
        o=lathe([(0,a and b),(a,b),(0,c)],m,seg=seg,bevel=0 if FAC else .006,angle=40)
        if FAC:
            for p in o.data.polygons:p.use_smooth=False
        place(o,at=(x,y,z),scale=s,yaw=random.random()*60)
def sheep(x,y,yaw,s=1):
    w=mat('#fffaf0',.8,0); k=mat('#2b2a33',.6,0); q=[]
    for a in range(9):
        t=a/9*6.283; q.append(blockers.ball(.034,w,(.038*math.cos(t),.024*math.sin(t),.058)))
    q+=[blockers.ball(.042,w,(0,0,.075),(1.25,.9,.8)),blockers.ball(.024,k,(.076,0,.072),(1.2,.8,.95)),blockers.ball(.009,k,(.066,.022,.082),(1,1.5,.6)),blockers.ball(.009,k,(.066,-.022,.082),(1,1.5,.6))]
    for a,b in((-.03,.02),(-.03,-.02),(.03,.02),(.03,-.02)): q.append(place(lathe([(0,0),(.008,0),(.008,.04),(0,.04)],k,seg=10,bevel=0),at=(a,b,0)))
    from common import group; group(q,(x,y,TOP),yaw,s*DEC)
def bricks(x,y,yaw,m,m2):
    from common import group; q=[]
    for z,row in enumerate(((-.056,0,.056),(-.028,.028),(0,))):
        for a in row:
            for b in(-.03,.03) if z==0 else (0,):
                q.append(place(box(.052,.052 if z==0 else .06,0,.036,m if (z+round(a*100))%2 else m2,bevel=.005),at=(a,b,z*.038)))
    group(q,(x,y,TOP),yaw,1.42*DEC)
def sheaf(x,y,s,m,b):
    s*=DEC
    seg=8 if FAC else 26
    o=lathe(curve_pts([(.040,0),(.030,.035),(.017,.062),(.034,.105),(.050,.145)])+[(0,.165)],m,seg=seg,bevel=0)
    if FAC:
        for p in o.data.polygons:p.use_smooth=False
    place(o,at=(x,y,TOP),scale=s); place(lathe([(.019,.052),(.025,.058),(.025,.068),(.019,.074)],b,seg=20,bevel=0,caps=False),at=(x,y,TOP),scale=s)
def peak(x,y,r,h,m,sn):
    r*=DEC; h*=DEC
    n=6; a0=random.random()*1; J=[random.uniform(.82,1.12) for _ in range(n)]; c=.62
    f=lambda k:(math.cos(a0+k*2*math.pi/n)*r*J[k],math.sin(a0+k*2*math.pi/n)*r*J[k])
    v=[(*f(k),0) for k in range(n)]+[(f(k)[0]*(1-c),f(k)[1]*(1-c),h*(c+(.07 if k%2 else -.06))) for k in range(n)]+[(0,0,h)]
    F=[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]; place(obj('pk',v,F+[tuple(range(n))[::-1]],m,bevel=0,smooth=False),at=(x,y,TOP))
    place(obj('sn',v,[(k+n,(k+1)%n+n,2*n) for k in range(n)],sn,bevel=0,smooth=False),at=(x,y,TOP))
def cactus(x,y,s):
    s*=DEC
    m=mat('#5f9a5a' if theme!='carte' else '#8fae86',.6,0)
    from common import group
    c=lambda r,h:lathe([(r,0)]+[(r*math.cos(a),h+r*math.sin(a)) for a in [math.pi/2*i/8 for i in range(8)]]+[(0,h+r)],m,seg=18,bevel=0)
    group([c(.020,.12),place(c(.013,.045),at=(.042,0,.062)),place(lathe([(0,0),(.012,0),(.012,.045),(0,.045)],m,seg=14,bevel=0),at=(0,0,.066),roll=90),place(c(.012,.035),at=(-.036,0,.082)),place(lathe([(0,0),(.011,0),(.011,.036),(0,.036)],m,seg=14,bevel=0),at=(0,0,.086),roll=-90)],(x,y,TOP),0,s)
random.seed(7)
sand=mat(TH['sand'],.85,0)
for ti,(r,i,k,n,x,y) in enumerate(T):
    if k=='hidden': continue
    prism_z(rnd(R*(1.21 if only!='logo' else 1.42),x,y,.2),-.02,.034+ti*.0004,sand,bevel=.015,seg=3)
    c=TH['t'][k]
    if TH['rim']:
        prism_z(hexa(R*.955,x,y),.03,.092,wood('ply',lin(TH['rim']),rough=.6,coat=0,grain=.16,edge=.2,scale=(8,8,60)),bevel=.006); prism_z(hexa(R*.945,x,y),.09,TOP,mat(c),bevel=.012,seg=3)
    else:
        prism_z(rnd(R*.955,x,y,.02 if FAC else .07),.03,TOP,mat(c),bevel=.012 if FAC else .03,seg=1 if FAC else 5,angle=50)
    if only=='logo' and os.environ.get('LOGO')!='full':
        g=os.environ.get('LOGO');
        if g!='big': continue
        rr=random.uniform
        if k=='wood':
            m=mat(TH['tree'],.7,0); tr=mat('#7a4d2c',.8,0)
            for a,b,s in((-.02,.22,1.75),(-.23,-.02,1.9),(.22,.02,2.0),(.0,-.2,1.75)): tree(x+a+rr(-.02,.02),y+b,s,m,tr)
        if k=='wool':
            sheep(x-.12,y+.14,rr(-25,25),2.1); sheep(x+.13,y-.17,180+rr(-25,25),2.1)
        if k=='brick':
            m,m2=mat('#a93f24',.7,0),mat('#f3946a',.7,0); from common import group
            bf=set(sc.objects); bricks(0,0,0,m,m2); e=bpy.data.objects.new('e',None); sc.collection.objects.link(e)
            for o in list(sc.objects):
                if o not in bf and o.parent is None and o is not e: o.parent=e
            e.scale=(2.1,)*3; e.location=(x,y-.02,TOP-2.1*TOP); e.rotation_euler=(0,0,math.radians(rr(-22,22)))
        if k=='wheat':
            m,b_=mat(shade(c,1.0),.75,0),mat(shade(c,.62),.8,0)
            fu=mat(shade(c,.88),.8,0)
            for j in range(-3,4):
                yy=j*.13; hw=min(.42,(R*.9-abs(yy))*math.sqrt(3))
                place(blockers.ball(.026,fu,(0,0,0)),at=(x,y+yy,TOP-.006),scale=(hw/.027,1.3,.75))
            for a,b in((.0,.16),(-.2,-.12),(.2,-.12)): sheaf(x+a,y+b,2.5,m,b_)
        if k=='ore':
            m,sn=mat(TH['rock'],.75,0),mat(TH['snow'],.6,0)
            for a,b,q_,h in((.10,.12,.29,.50),(-.2,.0,.22,.34),(.17,-.18,.19,.25)): peak(x+a,y+b,q_,h,m,sn)
        continue
    q=[(-.23,.235),(.23,.235),(-.23,-.235),(.23,-.235)]
    if k=='wood':
        m=mat(TH['tree'],.7,0); tr=mat('#7a4d2c',.8,0)
        for a,b in q:
            for dx,dy,s in((-.055,.045,.86),(.065,.02,.98),(-.01,-.055,.78)):
                tree(x+a+dx*DEC,y+b+dy*DEC,s*random.uniform(.92,1.08),m,tr)
        tree(x-.05,y+.36,.8,m,tr); tree(x+.06,y+.34,.9,m,tr)
    if k=='wool':
        for (a,b),yw in zip(((-.22,.25),(.17,.29),(.24,-.21),(-.2,-.25)),(20,195,150,-15)): sheep(x+a,y+b,yw,1.12)
        for a,b in((0,.36),(-.33,.08),(.05,-.36),(.33,.05)): blockers.ball(.026,mat(shade(c,.82),.8,0),(x+a,y+b,TOP),(1.5,1,.6))
    if k=='brick':
        m,m2=mat('#a93f24' if theme!='carte' else '#b56a50',.7,0),mat('#f3946a' if theme!='carte' else '#f0b79f',.7,0)
        for (a,b),yw in zip(((-.21,.25),(.22,.24),(.2,-.26),(-.23,-.23)),(12,-18,8,-14)): bricks(x+a,y+b,yw,m,m2)
    if k=='wheat':
        m,b_=mat(shade(c,1.0) if theme!='affiche' else '#ffc24d',.75,0),mat(shade(c,.62),.8,0); fu=mat(shade(c,.88),.8,0)
        for j in range(-4,5):
            yy=j*.1; hw=min(.42,(R*.9-abs(yy))*math.sqrt(3)) if abs(yy)>.22 else .42
            for s in(-1,1):
                a0=.25 if abs(yy)<.22 else .0
                if hw-a0>.05: place(blockers.ball(.026,fu,(0,0,0)),at=(x+s*(a0+(hw-a0)/2),y+yy,TOP-.006),scale=((hw-a0)/.054,1,.75))
        for a,b in((-.25,.25),(-.13,.31),(.14,.31),(.26,.24),(-.24,-.22),(-.12,-.3),(.13,-.3),(.25,-.22)): sheaf(x+a,y+b,.98,m,b_)
    if k=='ore':
        m,sn=mat(TH['rock'],.75,0),mat(TH['snow'],.6,0)
        for a,b,rr,h in((-.20,.25,.125,.21),(-.05,.33,.09,.15),(.2,.26,.135,.25),(.24,-.24,.105,.15),(-.23,-.22,.12,.18),(-.1,-.31,.07,.10)): peak(x+a,y+b,rr,h,m,sn)
    if k=='desert':
        du=mat(shade(c,.93),.9,0)
        for a,b,s in((-.2,.22,1.3),(.22,-.25,1.2),(.1,.3,.9)): blockers.ball(.09,du,(x+a,y+b,TOP),(1.5*s,.7*s,.35))
        cactus(x-.27,y+.12,1.15); cactus(x+.25,y+.17,.9); cactus(x+.2,y-.24,1)
    if k=='gold':
        m=mat('#e09a12',.28,.5)
        for a,b,s_ in((-.22,.26,1.1),(-.1,.33,.8),(.21,.27,1.2),(.24,-.23,1),(-.21,-.25,1.15),(-.08,-.33,.75),(.1,-.32,.8)): blockers.ball(.06*s_,m,(x+a,y+b,TOP),(1.2,.9,.8))
    if n:
        hot=n in(6,8); r_=.222*TK
        if FAC: prism_z([(-.19,-.19),(.19,-.19),(.19,.19),(-.19,.19)],0,.035,mat(TH['hot'] if hot else TH['token'],.8,0),bevel=.008).location=(x,y,TOP)
        else:
            place(lathe([(0,0),(r_,0),(r_,.042),(0,.042)],mat('#c63d22' if (hot and theme=='carte') else '#16324a' if theme=='carte' else TH['token'],.5,.1),bevel=.010,bseg=4),at=(x,y,TOP))
            if theme=='carte': place(lathe([(0,.03),(r_-.018,.03),(r_-.018,.046),(0,.046)],mat('#f1f1ee',.6,0),bevel=.003),at=(x,y,TOP))
if only=='mist':
    m=mat('#f4fbfb',.95,0); random.seed(11)
    for a,b,c,s_ in ((0,0,.16,1.45),(-.26,.06,.10,1.1),(.27,.04,.11,1.12),(-.12,.27,.09,1.05),(.16,.28,.08,.98),(-.15,-.24,.09,1.08),(.15,-.26,.08,1.0),(-.37,-.10,.05,.72),(.38,-.12,.05,.7),(.02,-.41,.05,.68),(-.33,.24,.05,.72),(.35,.24,.05,.66),(0,.43,.05,.66),(.1,.1,.26,.9),(-.12,.06,.24,.85)): blockers.ball(.17*s_,m,(a,b,c),(1.08,1,.72))
if only.startswith('piece'):
    village.PIECES[only[6:]](lin(lib.PAINTS['red']),'')
if not only:
    at=lambda r,i:next(t[4:6] for t in T if t[0]==r and t[1]==i)
    V=lambda r,i,k:(at(r,i)[0]+R*math.sin(math.radians(60*k)),at(r,i)[1]+R*math.cos(math.radians(60*k)))
    # ports: a round (or square) raft on the same model as the number tokens, two gangways to its corners
    E={}
    for t in T:
        x,y=t[4:6]
        for k in range(6):
            a,b=V(t[0],t[1],k),V(t[0],t[1],(k+1)%6); m=((a[0]+b[0])/2,(a[1]+b[1])/2); E.setdefault((round(m[0],2),round(m[1],2)),[]).append((a,b,m,(x,y)))
    E=sorted([v[0] for v in E.values() if len(v)==1],key=lambda e:math.atan2(-e[2][1],e[2][0]))
    kinds=['wood',None,'wool','ore',None,'wheat',None,None,'brick']; dock=wood('dock',lin(TH['dock']),rough=.7,coat=0,grain=.2,edge=.3,scale=(8,40,40)); P=[]
    for j,i in enumerate((0,3,6,10,13,16,20,23,26) if not BD else BD['ports']):
        if BD: a,b,c,kk=i; m=((a[0]+b[0])/2,(a[1]+b[1])/2)
        else: a,b,m,c=E[i]; kk=kinds[j]
        if BD and not any(t[2]!='sea' and abs(t[0]-c[0])+abs(t[1]-c[1])<.01 for t in BD['tiles']): c=(2*m[0]-c[0],2*m[1]-c[1])
        dx,dy=m[0]-c[0],m[1]-c[1]; l=math.hypot(dx,dy); q=(m[0]+dx/l*OF,m[1]+dy/l*OF); k=kk; P.append((q,k))
        for v in(a,b):
            ux,uy=v[0]-q[0],v[1]-q[1]; L=math.hypot(ux,uy); yaw=math.degrees(math.atan2(uy,ux))
            for s in range(4,round(L/.052)-0):
                f=s*.052/L
                if f<.97: place(box(.040,.088,.045,.066,dock,bevel=.004),at=(q[0]+ux*f,q[1]+uy*f,0),yaw=yaw)
        r_=.217*{'large':1.2,'mer':1.45}.get(MODE,1); base=mat(TH['t'][k] if k else TH['token'],TH['rough'],TH['coat'])
        if FAC:
            place(box(.48,.48,-.02,.05,dock,bevel=.008),at=(*q,0)); place(box(.43,.43,.05,.085,base,bevel=.006),at=(*q,0))
        else:
            place(lathe([(0,-.02),(r_,-.02),(r_,.05),(0,.05)],dock,bevel=.008),at=(*q,0)); place(lathe([(0,.05),(r_-.025,.05),(r_-.025,.085),(0,.085)],base,bevel=.010,bseg=4),at=(*q,0))
    if os.environ.get('DUMP'):
        import json; json.dump(P,open('ports%s.json'%('-'+MODE if BD else ''),'w')); sys.exit()
    SEAT=['red','blue','orange','white','pink','black']; lib.PAINTS.update(pink='#ef6fa8',black='#3a3a44')
    B=[(0,0,2,3,0),(1,2,5,0,0),(2,1,3,2,0),(2,4,0,1,1),(2,2,2,1,1),(4,0,2,3,2),(4,1,2,3,2),(0,0,5,0,3),(1,3,1,2,3)]
    CT={}
    if MODE=='large': B=[(0,i,0,b,s) for i,b,s in((10,1,0),(20,5,0),(25,1,0),(8,5,1),(22,1,1),(13,5,2),(23,1,2),(15,1,3),(28,5,3),(17,1,4),(18,5,4),(26,1,5),(4,1,5))]
    if MODE=='mer': B=[(0,i,0,b,s) for i,b,s in((8,5,0),(16,1,0),(6,1,1),(22,1,1),(19,5,2),(27,1,2),(20,5,3),(25,1,3))]
    if MODE=='cites': CT={0:'city',2:'city-walled',4:'city',5:'city',7:'city'}
    def lift(before,x,y,z,s=1):
        e=bpy.data.objects.new('e',None); sc.collection.objects.link(e)
        for o in sc.objects:
            if o not in before and o.parent is None and o is not e: o.parent=e
        e.location=(x,y,z); e.scale=(s,)*3
    for ix,(r,i,a,b,s) in enumerate(B):
        c=lin(lib.PAINTS[SEAT[s]]); p,q=V(r,i,a),V(r,i,b)
        ang=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))%180; ang=ang%180 if round(ang)<180 else 0; n={30:'right',90:'up',150:'left'}[round(ang)]
        bf=set(sc.objects); village.PIECES['road-'+n](c,''); lift(bf,(p[0]+q[0])/2,(p[1]+q[1])/2,TOP-.03)
        bf=set(sc.objects); village.PIECES[CT.get(ix,'colony')](c,''); lift(bf,*p,TOP-.01,1.06)
    if MODE=='cites':
        for ix,idle in((0,False),(2,True),(4,False),(5,True),(7,False)):
            r,i,a,b,s=B[ix]; bf=set(sc.objects); village.PIECES['knight-idle' if idle else 'knight'](lin(lib.PAINTS[SEAT[s]]),''); lift(bf,*V(r,i,b),TOP,.8)
    if MODE=='mer':
        N_=V(0,8,0); W1=V(0,6,0)
        for (x,y),s,yw in(((N_[0],N_[1]+R/2),0,90),((W1[0],W1[1]+R/2),1,90)):
            bf=set(sc.objects); village.ship(lin(lib.PAINTS[SEAT[s]]),''); lift(bf,x,y,.02,1.05)
        bf=set(sc.objects); blockers.pirate(lin('#ffffff'),''); lift(bf,3.0,0,.0,1.15)
    bf=set(sc.objects); blockers.robber(lin('#ffffff'),''); lift(bf,*(at(0,next(i for i,t in enumerate(T) if t[2]=='desert')) if BD else at(2,0)),TOP,1.25)
bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,0)); g=bpy.context.object; g.is_shadow_catcher=True
sc.render.filepath=out; bpy.ops.render.render(write_still=True)
