"""Piece modelling kit. Units: 1 = one tile width. Ground x right, y up the screen, z up."""
import bpy, math, os
from mathutils import Vector
TILT = math.radians(22)
C, S = math.cos(TILT), math.sin(TILT)
# Paint of each player colour, from tokens.css, nudged only where the light needs headroom.
PAINTS = {'red':'#aa121c','blue':'#2060d0','white':'#fdfbf6','orange':'#ec7414','pink':'#ec7ab4','black':'#4a4c63'}

def lin(h):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]

def reset(px_per_unit=480, canvas=1.3, samples=48, gloss=.25, key=385, sky=.8, window=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=samples; cy.use_denoising=True
    cy.max_bounces=5; cy.use_adaptive_sampling=True
    sc.render.film_transparent=True; cy.film_transparent_glass=False
    sc.render.resolution_x=sc.render.resolution_y=int(px_per_unit*canvas); sc.render.resolution_percentage=100
    sc.view_settings.view_transform='Standard'
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    sc.render.use_persistent_data=True
    sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('THREADS','2'))
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=canvas
    o=bpy.data.objects.new('c',cam); sc.collection.objects.link(o)
    o.rotation_euler=(TILT,0,0); o.location=(0,-6*S,6*C); sc.camera=o
    # sky: warm from the upper left, cooler and dimmer to the lower right
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree
    bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); m=nt.nodes.new('ShaderNodeVectorMath'); m.operation='DOT_PRODUCT'
    m.inputs[1].default_value=(-.45,.2,.87); nt.links.new(tc.outputs['Generated'],m.inputs[0])
    r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=0.0; r.color_ramp.elements[0].color=(.17,.17,.21,1)
    r.color_ramp.elements[1].position=1; r.color_ramp.elements[1].color=(.62,.61,.58,1)
    nt.links.new(m.outputs['Value'],r.inputs[0]); nt.links.new(r.outputs[0],bg.inputs[0]); lp=nt.nodes.new('ShaderNodeLightPath'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=sky; mr.inputs[4].default_value=sky*gloss
    nt.links.new(lp.outputs['Is Glossy Ray'],mr.inputs[0]); nt.links.new(mr.outputs[0],bg.inputs[1])
    k=bpy.data.lights.new('k','AREA'); k.shape='DISK'; k.size=1.5; k.energy=key; k.color=(1,.955,.89)
    ko=bpy.data.objects.new('k',k); sc.collection.objects.link(ko); ko.location=Vector((-3.1,1.6,3.8))
    ko.rotation_euler=(-ko.location).to_track_quat('-Z','Y').to_euler()
    if window:  # a tall bright pane that only polished surfaces see
        wl=bpy.data.lights.new('win','AREA'); wl.shape='RECTANGLE'; wl.size=1.5; wl.size_y=2.6; wl.energy=window
        wo=bpy.data.objects.new('win',wl); sc.collection.objects.link(wo); wo.location=Vector((-1.6,-1.2,3.2)); wo.rotation_euler=(-wo.location).to_track_quat('-Z','Y').to_euler(); wo.visible_diffuse=False
    bpy.ops.mesh.primitive_plane_add(size=20); g=bpy.context.object; g.name='ground'; g['ground']=1
    g.data.materials.append(plain('groundm',(.33,.27,.17),.9))
    return sc

def plain(name,rgb,rough,metal=0,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    return m

def wood(name, rgb, rough=.42, coat=.15, grain=.10, bump=.12, edge=.35, scale=(6,60,60), edge_r=.014, coat_rough=.15):
    """Painted or bare wood: stretched-noise grain, worn lighter bevels, satin coat."""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; L=nt.links.new; N=nt.nodes.new
    b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=coat_rough
    tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; L(tc.outputs['Object'],mp.inputs[0])
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.0; n.inputs['Detail'].default_value=4; n.inputs['Distortion'].default_value=.6; L(mp.outputs[0],n.inputs[0])
    rp=N('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position=.35; rp.color_ramp.elements[1].position=.68
    rp.name='grain'; m['grain']=grain
    L(n.outputs[0],rp.inputs[0])
    bv=N('ShaderNodeBevel'); bv.samples=6; bv.inputs[0].default_value=edge_r
    ge=N('ShaderNodeNewGeometry'); dt=N('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'
    L(bv.outputs[0],dt.inputs[0]); L(ge.outputs['Normal'],dt.inputs[1])
    mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=.995; mr.inputs[2].default_value=.86; mr.inputs[3].default_value=0; mr.inputs[4].default_value=edge
    L(dt.outputs['Value'],mr.inputs[0])
    mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(mr.outputs[0],mx.inputs[0]); L(rp.outputs[0],mx.inputs[6])
    mx.name='edge'; tint(m,rgb)
    L(mx.outputs[2],b.inputs['Base Color'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    return m

def tint(m,rgb):
    nt=m.node_tree; r=nt.nodes['grain'].color_ramp; g=m['grain']
    r.elements[0].color=(*[c*(1-g*2.2) for c in rgb],1); r.elements[1].color=(*rgb,1)
    nt.nodes['edge'].inputs[7].default_value=(*[min(1,c*1.25+.10) for c in rgb],1)

def obj(name, verts, faces, mat, bevel=.02, seg=4, smooth=True, angle=30):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.validate(); me.update()
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    for m in (mat if isinstance(mat,(list,tuple)) else [mat]): me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    if bevel:
        md=o.modifiers.new('b','BEVEL'); md.width=bevel; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=math.radians(angle); md.harden_normals=True; md.use_clamp_overlap=True
    return o

def place(o, at=(0,0,0), yaw=0, pitch=0, roll=0, scale=1):
    o.location=at; o.rotation_euler=(math.radians(pitch),math.radians(roll),math.radians(yaw)); o.scale=(scale,)*3 if not isinstance(scale,tuple) else scale; return o

def prism_y(profile, depth, mat, **k):
    """Extrude an x,z profile along y, centred."""
    n=len(profile); v=[(x,-depth/2,z) for x,z in profile]+[(x,depth/2,z) for x,z in profile]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return obj('prism',v,f,mat,**k)

def prism_z(poly, z0, z1, mat, top=1.0, **k):
    n=len(poly); v=[(x,y,z0) for x,y in poly]+[(x*top,y*top,z1) for x,y in poly]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return obj('pz',v,f,mat,**k)

def box(w,d,z0,z1,mat,**k): return prism_z([(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)],z0,z1,mat,**k)

def pyramid(w,d,z0,z1,mat,**k):
    v=[(-w/2,-d/2,z0),(w/2,-d/2,z0),(w/2,d/2,z0),(-w/2,d/2,z0),(0,0,z1)]
    return obj('pyr',v,[(3,2,1,0),(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mat,**k)

def lathe(profile, mat, seg=72, bevel=.006, bseg=3, angle=24, caps=True):
    """Spin an r,z profile. A radius of 0 closes on the axis."""
    v=[];f=[];rings=[]
    for r,z in profile:
        if r<=1e-6: rings.append([len(v)]); v.append((0,0,z))
        else:
            rings.append(list(range(len(v),len(v)+seg))); v+= [(r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z) for i in range(seg)]
    for a,b in zip(rings,rings[1:]):
        for i in range(seg):
            j=(i+1)%seg
            if len(a)==1 and len(b)==1: continue
            if len(a)==1: f.append((a[0],b[i],b[j]))
            elif len(b)==1: f.append((a[i],a[j],b[0]))
            else: f.append((a[i],a[j],b[j],b[i]))
    if caps and len(rings[0])>1: f.append(tuple(reversed(rings[0])))
    if caps and len(rings[-1])>1: f.append(tuple(rings[-1]))
    return obj('lathe',v,f,mat,bevel=bevel,seg=bseg,angle=angle)

def curve_pts(pts, steps=8):
    """Catmull-Rom through r,z points, for turned profiles."""
    out=[]
    P=[pts[0]]+list(pts)+[pts[-1]]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1:i+3]
        for s in range(steps):
            t=s/steps
            out.append(tuple(max(0,.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t**3)) for k in (0,1)))
    out.append(pts[-1]); return out

ANG={'left':-30,'right':30,'up':90}
def road_poly(name, width, inset=.012, L=1/math.sqrt(3), point=True):
    """Footprint of a road from corner to corner, its ends cut to a 120 degree point so that three meet like a mitre. On the ground, y up: the camera foreshortens it as it does the board."""
    h=L/2-inset; w=width/2; c=w/math.sqrt(3) if point else 0
    p=[(-h,0),(-h+c,-w),(h-c,-w),(h,0),(h-c,w),(-h+c,w)] if point else [(-h,-w),(h,-w),(h,w),(-h,w)]
    a=math.radians(ANG[name]); return [((x*math.cos(a)-y*math.sin(a)),(x*math.sin(a)+y*math.cos(a))) for x,y in p]

def render(path, shadow=False, shaded=False):
    """The pieces alone, their shadow alone, or the pieces on their shadow."""
    sc=bpy.context.scene
    for o in sc.objects:
        if o.type in('MESH','CURVE'):
            isg='ground' in o
            if isg: o.is_shadow_catcher=o.visible_camera=shadow or shaded
            else: o.visible_camera=not shadow
    # a soft shadow needs no detail: a third of the size, brought back up afterwards
    sc.render.resolution_percentage=34 if shadow else 100
    sc.render.filepath=path; bpy.ops.render.render(write_still=True)
    if shadow:
        from PIL import Image
        im=Image.open(path); im.resize((sc.render.resolution_x,)*2,Image.BICUBIC).save(path)
