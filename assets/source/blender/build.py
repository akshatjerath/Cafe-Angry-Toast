"""blender -b --factory-startup --python assets/source/blender/build.py [-- name ...]
Writes blend/<name>.<quality>.blend (editable) and out/<manifest path> (GLB)."""
import os, sys, traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, scenery, people

ASSETS = {
    'room': ('environment', scenery.room), 'bench': ('furniture', scenery.bench), 'table-set': ('furniture', scenery.table_set),
    'counter': ('equipment', scenery.counter), 'till': ('equipment', scenery.till), 'sinkgap': ('equipment', scenery.sinkgap),
    'frontprep': ('equipment', scenery.frontprep), 'roast': ('equipment', scenery.roast), 'kitchen': ('equipment', scenery.kitchen),
    'guest': ('characters', lambda: people.character(False)), 'staff': ('characters', lambda: people.character(True)),
}
wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(ASSETS)
log = []
for name in wanted:
    folder, make = ASSETS[name]
    for quality in ('low', 'high'):
        try:
            common.reset(quality == 'high')
            make()
            common.save(f'{folder}/{name}.{quality}.glb', animations=folder == 'characters')
            log.append(f'ok {name}.{quality}')
        except Exception:
            log.append(f'FAIL {name}.{quality}\n{traceback.format_exc()}')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build.log'), 'w') as f:
    f.write('\n'.join(log) + '\n')
