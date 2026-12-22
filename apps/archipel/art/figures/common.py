from lib import *
GOLD=lambda: plain('gold',lin('#e2a52c'),.28,1)
def battlements(sides, r, h, th, mat, merlon=.055, gate=True, yaw=0, round_=False, bevel=.008):
    """A low rampart around a city: a ring wall with merlons, open toward the reader."""
    n=sides; out=[]
    for i in range(n):
        a0=2*math.pi*(i+.5)/n+math.radians(yaw)-math.pi/2; 
        a=a0; L=2*r*math.tan(math.pi/n)
        cx,cy=r*math.cos(a),r*math.sin(a); deg=math.degrees(a)+90
        o=place(box(L+th*.5,th,0,h,mat,bevel=bevel),at=(cx,cy,0),yaw=deg); out.append(o)
        k=max(2,round(L/(merlon*1.7)))
        for j in range(k):
            t=(j+.5)/k-.5; x=t*L
            out.append(place(box(merlon,th,h-.004,h+.035,mat,bevel=bevel*.8),at=(cx+x*math.cos(math.radians(deg)),cy+x*math.sin(math.radians(deg)),0),yaw=deg))
    return out
def hull(L,W,H,mat,bevel=.012,sheer=.05,n=14):
    """A boat hull lofted along x."""
    v=[];f=[];m=7
    for i in range(n+1):
        t=i/n*2-1; w=W/2*(1-abs(t)**2.6)**.8+.004; top=H+sheer*t*t+(.02*max(0,t)**2); bot=.0+H*.55*abs(t)**4
        for j in range(m):
            u=j/(m-1)*2-1; v.append((t*L/2,w*u,bot+(top-bot)*(abs(u)**2.4)))
    for i in range(n):
        for j in range(m-1): f.append((i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j))
    k=len(v)
    for i in range(n):
        f.append((i*m,(i+1)*m,(i+1)*m+m-1,i*m+m-1))
    f.append(tuple(range(m))); f.append(tuple(reversed(range(n*m,n*m+m))))
    return obj('hull',v,f,mat,bevel=bevel,angle=40)
def sail(w,h,mat,th=.022,belly=.05,z=.12,bevel=.006):
    """A bellied square sail, narrower at the top."""
    v=[];f=[];a=8;b=8
    for s in (0,1):
        for i in range(a+1):
            for j in range(b+1):
                u=i/a*2-1; t=j/b; hw=w/2*(1-.22*t); bl=belly*(1-u*u)*math.sin(math.pi*min(1,t*.9+.05))
                v.append((bl+s*th,u*hw,z+h*t))
    q=(a+1)*(b+1)
    for i in range(a):
        for j in range(b):
            p=i*(b+1)+j; f.append((p,p+1,p+b+2,p+b+1)); f.append((q+p,q+p+b+1,q+p+b+2,q+p+1))
    rim=[j for j in range(b+1)]+[i*(b+1)+b for i in range(1,a+1)]+[a*(b+1)+j for j in range(b-1,-1,-1)]+[i*(b+1) for i in range(a-1,0,-1)]
    for x,y in zip(rim,rim[1:]+rim[:1]): f.append((x,q+x,q+y,y))
    return obj('sail',v,f,mat,bevel=bevel,angle=50)
def group(parts,at,yaw,s=1):
    e=bpy.data.objects.new('e',None); bpy.context.scene.collection.objects.link(e)
    for q in parts: q.parent=e
    e.location=at; e.rotation_euler=(0,0,math.radians(yaw)); e.scale=(s,)*3
