# Cuts a scanned solid model (a rock, a succulent: no leaf cards) down to game size.
#   blender -b -P tools/build_prop.py -- <model.gltf> <out prefix> <triangles hi> [triangles lo]
# Writes <out>_hi.glb (and <out>_lo.glb): geometry only, one piece per material of the scan, named after the last word of the
# material's name (quiver_tree_01_trunk -> trunk); the game makes the materials from the pictures next to them.
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
src, out, levels = a[0], a[1], [('hi', int(a[2]))] + ([('lo', int(a[3]))] if len(a) > 3 else [])
for lod, tris in levels:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.calc_loop_triangles(); n = len(o.data.loop_triangles)
    if n > tris:
        mod = o.modifiers.new('dec', 'DECIMATE'); mod.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='dec')
    for s in o.material_slots: s.material.name = s.material.name.rsplit('_', 1)[-1] if len(o.material_slots) > 1 else 'body'
    for m in bpy.data.materials: m.use_nodes = False
    o.data.calc_loop_triangles(); total = len(o.data.loop_triangles); names = [sl.material.name for sl in o.material_slots]
    # one object per material, named after it (the export carries no materials: the object's name says what the piece is)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for ob in [x for x in bpy.data.objects if x.type == 'MESH']:
        ob.name = ob.data.name = ob.material_slots[ob.data.polygons[0].material_index].material.name; ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{out}_{lod}.glb', use_selection=True, export_format='GLB', export_materials='PLACEHOLDER', export_apply=True, export_yup=True, export_normals=True, export_texcoords=True)
    print('BUILT', lod, 'triangles', total, names)
