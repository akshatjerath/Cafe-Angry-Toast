# Walkthrough guests

Nine avatars from Microsoft Rocketbox (MIT, notice in `assets/models/people/LICENSE.md`), skin and hair recoloured.

To rebuild, put these beside the scripts (they are not kept in the repository):

- `rocketbox/<Name>/`: `<Name>.fbx` and its `*_body_color.tga`, `*_head_color.tga`, `*_opacity_color.tga`
- `anims/`: `m_` and `f_` versions of `walk_neutral_01`, `idle_neutral_01`, `sit_table_idle_neutral_01`

Then, with Blender 4.0:

    blender -b --factory-startup -Y --python batch.py   # textures, into converted/
    blender -b --factory-startup -Y --python fit2.py    # moves, into appfit/

Copy `appfit/*.glb` to `assets/models/people/`.
