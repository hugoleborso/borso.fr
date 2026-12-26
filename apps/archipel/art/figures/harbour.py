"""The harbour: a broad merchant cog moored at each port, broadside on, whose one great sail is the sign the site draws the resource and the rate on."""
from common import *
from village import O
from blockers import ball
CLOTH='#f3e6c6'
# leaning back as far as the camera stands up, the sail always turns the same face to it
RAKE=68-math.degrees(TILT)
WIDTH,HEIGHT=.44,.47
# how far up the ground the ship stands from its foot, so that the sail stays in the box of MARK.port in board-proportions.utils.ts
BERTH=.0405
def canvas(w,h,mat,th=.014,belly=.022,taper=.05,n=10):
    """A sail across the ship, facing the reader, its foot on the origin."""
    v=[];f=[]
    for s in (0,1):
        for i in range(n+1):
            for j in range(n+1):
                u=i/n*2-1; t=j/n; v.append((u*w/2*(1-taper*t),-belly*(1-u*u)*math.sin(math.pi*t)+s*th,h*t-.012*(1-u*u)*(1-t)))
    q=(n+1)**2
    for i in range(n):
        for j in range(n):
            p=i*(n+1)+j; f.append((p,p+n+1,p+n+2,p+1)); f.append((q+p,q+p+1,q+p+n+2,q+p+n+1))
    rim=[j for j in range(n+1)]+[i*(n+1)+n for i in range(1,n+1)]+[n*(n+1)+j for j in range(n-1,-1,-1)]+[i*(n+1) for i in range(n-1,0,-1)]
    for x,y in zip(rim,rim[1:]+rim[:1]): f.append((x,q+x,q+y,y))
    return obj('canvas',v,f,mat,bevel=.004,angle=50)
def canvas_cloth():
    """Sailcloth that glows a little, as sun through canvas does: a face turned to the reader is turned from the light."""
    m=wood('cloth',lin('#fff3d6'),rough=.8,coat=0,grain=.02,edge=.1,scale=(40,6,40),bump=.04,edge_r=.006)
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(*lin('#ffe9c0'),1); b.inputs['Emission Strength'].default_value=.38; return m
def wale(L,W,z0,z1,sheer,mat,n=28):
    """The painted strake around a hull, following its sheer."""
    v=[];f=[]
    for side in (-1,1):
        for i in range(n+1):
            t=i/n*2-1; w=side*(W/2*(1-abs(t)**2.6)**.8+.006); lift=sheer*t*t+.02*max(0,t)**2
            v+=[(t*L/2,w,z0+lift),(t*L/2,w,z1+lift)]
    for k in (0,2*(n+1)):
        for i in range(n): a=k+2*i; f.append((a,a+2,a+3,a+1))
    o=obj('wale',v,f,mat,bevel=0); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.012; md.offset=0; return o
def spar(length,r,mat,at): return place(lathe([(0,-length/2),(r*.7,-length/2),(r,0),(r*.7,length/2),(0,length/2)],mat,bevel=0),at=at,roll=90)
def barrel(r,h,mat,at): return place(lathe(curve_pts([(r*.82,0),(r,h/2),(r*.82,h)])+[(0,h)],mat,bevel=.004),at=at)
def port_ship(rgb,c):
    w=wood('hull',lin('#8a5530'),rough=.5,coat=.12,grain=.24,edge=.5,scale=(5,46,46),bump=.25,edge_r=.010)
    rail,band=O('#c08a50'),O('#e0b56a'); cloth=canvas_cloth()
    ship=[hull(.46,.235,.10,w,bevel=.012,sheer=.06),wale(.465,.241,.078,.10,.06,band),
       place(box(.080,.14,.10,.165,w,bevel=.01),at=(.178,0,0)),place(box(.096,.158,.160,.180,rail,bevel=.007),at=(.178,0,0)),
       barrel(.028,.060,rail,(-.165,-.045,.10)),barrel(.028,.060,rail,(-.130,.02,.10)),place(box(.055,.055,.10,.150,rail,bevel=.006),at=(-.188,.035,0),yaw=12)]
    g=bpy.data.objects.new('rig',None); bpy.context.scene.collection.objects.link(g)
    for q in [canvas(WIDTH,HEIGHT,cloth),spar(WIDTH+.05,.015,rail,(0,.006,HEIGHT)),spar(WIDTH+.02,.010,rail,(0,.012,-.004)),
              place(lathe([(0,-.05),(.015,-.05),(.011,HEIGHT+.035),(0,HEIGHT+.025)],rail,bevel=0),at=(0,.030,0)),ball(.016,band,(0,.030,HEIGHT+.03))]: q.parent=g
    g.location=(-.005,-.01,.150); g.rotation_euler=(math.radians(-RAKE),0,0); group(ship+[g],(0,BERTH,0),0)
PIECES={'port-ship':port_ship}
