"""The blockers of the carved village: a hooded robber with a sack, and a black two-masted pirate. Dark walnut that belongs to no player."""
from common import *
from village import O, dark
def W(h='#33221a',edge=.55): return wood('walnut',lin(h),rough=.5,coat=.12,grain=.22,edge=edge,scale=(46,46,5),bump=.2,edge_r=.009)
BONE='#e9d9b6'
def ball(r,mat,at,scale=(1,1,1)):
    o=lathe([(0,-r)]+[(r*math.sin(a),-r*math.cos(a)) for a in [math.pi*i/20 for i in range(1,20)]]+[(0,r)],mat,seg=40,bevel=0); return place(o,at=at,scale=scale)
# small enough to stand in the middle of a tile whose corners all hold a city
SIZE=.7
def robber(rgb,c):
    w,hood=W('#3a271d'),W('#4a3225'); face=O('#dcb080'); d=dark(); sack=O('#a5814f')
    # a wide low cloak, hunched, unlike the narrow upright knight
    body=[lathe(curve_pts([(.150,0),(.152,.025),(.135,.10),(.098,.17),(.066,.215)])+[(0,.215)],w,bevel=0),
       ball(.088,sack,(.140,-.005,.150),(1,.9,1.05)),place(lathe([(0,0),(.022,0),(.020,.03),(.042,.065),(0,.055)],sack,bevel=0),at=(.110,-.03,.230),roll=-25),
       place(lathe([(.020,0),(.030,.008),(.020,.018)],w,bevel=0,caps=False),at=(.110,-.03,.233),roll=-25)]
    group(body,(0,0,0),0,SIZE)
    # the head looks up at the reader: a cowl drawn to a point, a pale face in its opening, a dark band with two slits
    head=[lathe(curve_pts([(.080,-.05),(.110,-.01),(.114,.04),(.092,.10),(.048,.15),(.012,.19)])+[(0,.195)],hood,bevel=0),
       place(lathe([(.070,0),(.088,.010),(.088,.024),(.070,.032)],w,bevel=.004,caps=False),at=(0,-.090,.030),pitch=90,scale=(.98,1.02,1)),
       ball(.082,face,(0,-.058,.030),(.98,.86,1)),
       ball(.0845,d,(0,-.060,.044),(1.0,.87,.36)),
       ball(.0145,O(BONE),(-.031,-.127,.046),(1.3,.6,1)),ball(.0145,O(BONE),(.031,-.127,.046),(1.3,.6,1))]
    group(head,(0,-.0046*SIZE,.215*SIZE),0,SIZE); head[0].parent.rotation_euler=(math.radians(-30),0,0)
def skull(mat,d,at,yaw,s=1):
    p=[ball(.052,mat,(0,0,.02),(1,.55,.95)),place(box(.054,.034,-.052,-.012,mat,bevel=.008),at=(0,0,0)),
       ball(.0165,d,(-.021,-.026,.016)),ball(.0165,d,(.021,-.026,.016)),ball(.007,d,(0,-.028,-.010))]
    # leaning back as the robber's head does, so the camera sees a face and not a crown
    group(p,at,yaw,s); p[0].parent.rotation_euler=(math.radians(-28),0,math.radians(yaw))
def pirate(rgb,c):
    w=W('#2f1f17'); rail=W('#6b4630'); cloth=wood('cloth',lin('#2a2228'),rough=.6,coat=.03,grain=.16,edge=.4,scale=(40,6,40),edge_r=.01)
    s=[hull(.56,.21,.12,w,bevel=.012,sheer=.075),
       place(box(.13,.15,.13,.215,w,bevel=.012),at=(.185,0,0)),place(box(.15,.17,.205,.228,rail,bevel=.008),at=(.185,0,0)),
       place(lathe([(0,0),(.012,0),(.007,.17),(0,.17)],rail,bevel=0),at=(-.25,0,.16),roll=-62),
       lathe([(0,.05),(.013,.05),(.010,.56),(0,.56)],rail,bevel=0),
       place(prism_y([(0,.50),(.11,.525),(0,.555)],.012,cloth,bevel=.003),at=(0,0,0))]
    group(s,(0,0,0),0,1)
    place(sail(.36,.33,cloth,z=.155,belly=.06),at=(-.005,-.015,0),yaw=250)
    skull(O(BONE),dark(),(-.034,-.112,.400),-20,1.25)
PIECES={'robber':robber,'pirate':pirate}
