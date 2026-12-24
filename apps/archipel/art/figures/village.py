"""Carved village: bare dark-oak walls under steep painted roofs, turned peg knights, roads of a painted slat on an oak rail."""
from common import *
def P(rgb,**k): return wood('paint',rgb,rough=.45,coat=.12,edge=.5,scale=(46,5,46),edge_r=.01,**k)
OAK='#8a5a34'
def O(h=OAK): return wood('oak',lin(h),rough=.55,coat=.05,grain=.28,edge=.35,scale=(46,46,5),bump=.25,edge_r=.008)
def dark(): return plain('dark',lin('#2a1a10'),.7)
def roof(w,d,z,rise,th,mat,eave=.03):
    """A gable roof as two thick boards with an overhang."""
    a=w/2+eave; k=rise/(w/2); lo=z-eave*k
    return prism_y([(-a,lo),(0,z+rise),(a,lo),(a,lo+th),(0,z+rise+th*1.25),(-a,lo+th)],d+2*eave,mat,bevel=.009,seg=3)
def house(w,d,wall,rise,p,o,th=.035,door=True):
    parts=[prism_y([(-w/2,0),(w/2,0),(w/2,wall),(0,wall+rise),(-w/2,wall)],d,o,bevel=.008),roof(w,d,wall,rise,th,p)]
    if door: parts.append(place(prism_y([(-.03,0),(.03,0),(.03,.06),(0,.085),(-.03,.06)],.012,dark(),bevel=.003),at=(0,-d/2-.002,0)))
    return parts
YAW=-24
def colony(rgb,c):
    p,o=P(rgb),O()
    group(house(.27,.27,.12,.17,p,o)+[place(box(.055,.055,.12,.325,o,bevel=.007),at=(.075,.065,0))],(0,0,0),YAW,.96)
def town(rgb,at=(0,0,0),s=1):
    p,o=P(rgb),O()
    x,y,z=at
    group(house(.25,.33,.13,.17,p,o),(x-.115*s,y-.045*s,z),YAW,s)
    # low enough to leave the middle of the tile behind it to the robber
    keep=[box(.21,.21,0,.28,o,bevel=.01),pyramid(.30,.30,.27,.515,p,bevel=.010,seg=3)]
    for k in (0,90):   # a window on both walls that show
        w=place(prism_y([(-.026,.14),(.026,.14),(.026,.21),(0,.238),(-.026,.21)],.012,dark(),bevel=.003),at=(-.107 if k else 0,0 if k else -.107,0),yaw=-k); keep.append(w)
    group(keep,(x+.125*s,y+.045*s,z),24,s)
def city(rgb,c): town(rgb,s=.9)
def walled(rgb,c):
    town(rgb,(0,.01,.03),.78); battlements(6,.252,.08,.04,O('#c2b192'),merlon=.05,bevel=.008)
def road(n):
    def f(rgb,c):
        prism_z(road_poly(n,.125),0,.05,O(),bevel=.010,seg=3); prism_z(road_poly(n,.095,inset=.027),.045,.082,P(rgb),bevel=.014,seg=4)
    return f
def knight(rgb,c,idle=False):
    """A turned peg soldier: painted cloak and helm, oak shield on the arm, oak spear."""
    p,o=P(rgb),O(); face=O('#e0b783'); d=dark(); z=0 if idle else .03
    if not idle: lathe([(0,0),(.175,0),(.175,.032),(0,.032)],GOLD(),bevel=.01)
    s=[lathe(curve_pts([(.12,0),(.122,.03),(.105,.12),(.07,.20),(.05,.225)])+[(0,.225)],p,bevel=0),
       lathe([(0,.20)]+[(.075*math.sin(a),.275-.075*math.cos(a)) for a in [math.pi*i/16 for i in range(3,12)]]+[(0,.30)],face,bevel=0),
       lathe([(.05,.292),(.108,.284),(.108,.294)]+[(.082*math.cos(a),.298+.092*math.sin(a)) for a in [math.pi/2*i/10 for i in range(0,11)]],p,bevel=.003),
       place(lathe([(0,0),(.088,0),(.080,.02),(.03,.026),(.028,.034),(0,.040)],O('#b98048'),bevel=.004),at=(.045,-.105,.105),pitch=62,yaw=22),
       place(lathe([(0,0),(.014,0),(.013,.40),(.03,.41),(0,.50)],o,bevel=0),at=(-.13,-.085,0))]
    group(s,(0,0,z),0,1.1)
def ship(rgb,c):
    hull(.42,.17,.09,O(),bevel=.01); lathe([(0,.05),(.011,.05),(.009,.44),(0,.44)],O(),bevel=0); place(sail(.32,.29,P(rgb),z=.13),at=(.0,-.01,0),yaw=232)
PIECES={'colony':colony,'city':city,'city-walled':walled,'road-left':road('left'),'road-right':road('right'),'road-up':road('up'),'knight':knight,'knight-idle':lambda r,c:knight(r,c,True),'ship':ship}
