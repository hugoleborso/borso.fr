"""render.py <village|blockers|harbour|tiles> [piece,..]: draws each piece of a family into masters/, one image per colour and one cast shadow. A tile is one image alone."""
import os, sys, importlib
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import bpy, lib
family=importlib.import_module(sys.argv[1]); only=sys.argv[2].split(',') if len(sys.argv)>2 else list(family.PIECES)
out=f'{HERE}/masters'; os.makedirs(out,exist_ok=True)
# No player owns a blocker or a port, so one colour is enough.
colours=list(lib.PAINTS) if sys.argv[1]=='village' else ['white']
if sys.argv[1]=='tiles':
    for name in only: family.stage(name); family.PIECES[name](); lib.render(f'{out}/tile-{name}.png',shadow=name=='shade',shaded=name in family.SHADED)
    sys.exit()
for name in only:
    lib.reset(480,samples=48); family.PIECES[name](lib.lin('#d7191c'),'')
    lib.render(f'{out}/{name}-shadow.png',shadow=True)
    for c in colours:
        for m in bpy.data.materials:
            if m.name.startswith('paint'): lib.tint(m,lib.lin(lib.PAINTS[c]))
        lib.render(f'{out}/{name}-{c}.png')
