"""
Headless Blender 5.2 generator for The Sundered Compass v2.1.0 —
4 Stylized Hexagonal Hero Diorama Plinths matching Picture 1:
  - plinth_kael.glb (Meadow grass, sculpted alpine rocks & lush grass tufts)
  - plinth_bram.glb (Workshop stone flags, earth & interlocking smooth brass gears)
  - plinth_sera.glb (Warm beach sand, curved turquoise wave foam, starfish & kelp)
  - plinth_lyra.glb (Spring wildflower meadow with painted multi-petal blossoms)
Smooth crease-split normals sharing the 1024x1024 painterly PBR atlas; top surface at Z=0.0.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh

from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_icosphere,
    add_uv_sphere,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _hex_base(bm, top_swatch, side_swatch, rim_swatch=None):
    add_cylinder(bm, segments=6, radius1=0.94, radius2=0.88, depth=0.075, center=(0, 0, -0.0375), swatch=top_swatch)
    add_cylinder(bm, segments=6, radius1=0.80, radius2=0.94, depth=0.195, center=(0, 0, -0.172), swatch=side_swatch)
    if rim_swatch:
        add_cylinder(bm, segments=6, radius1=0.952, radius2=0.952, depth=0.025, center=(0, 0, -0.076), swatch=rim_swatch)


def build_plinth_kael(bm):
    _hex_base(bm, "meadow_mid", "stone_cool", "meadow_lit")
    add_cylinder(bm, 6, 0.58, 0.54, 0.022, center=(0.15, -0.08, 0.008), swatch="meadow_lit")
    add_cylinder(bm, 6, 0.44, 0.40, 0.020, center=(-0.24, 0.14, 0.006), swatch="leaf_chartreuse")
    # Smooth sculpted alpine boulders (subdivisions=2)
    add_icosphere(bm, 2, 0.19, scale=(1.15, 0.95, 0.72), center=(0.48, 0.32, 0.095), rot=(0.1, 0.2, 0.5), swatch="granite_slate", top_swatch="granite_lit", jitter=0.10, seed=11)
    add_icosphere(bm, 2, 0.14, scale=(1.0, 1.2, 0.65), center=(-0.54, 0.18, 0.065), rot=(0.2, -0.15, 0.9), swatch="granite_lit", jitter=0.09, seed=12)
    add_icosphere(bm, 2, 0.105, scale=(1.2, 0.85, 0.6), center=(-0.44, -0.34, 0.048), swatch="granite_slate", jitter=0.08, seed=13)
    add_icosphere(bm, 2, 0.09, scale=(1.1, 1.0, 0.55), center=(0.42, -0.38, 0.042), swatch="granite_lit", jitter=0.08, seed=14)
    for gx, gy, rot_z in [(-0.48, -0.14, 0.3), (0.36, 0.44, -0.5), (0.56, -0.10, 0.8), (-0.28, 0.48, 0.1)]:
        add_box(bm, (0.042, 0.024, 0.15), center=(gx, gy, 0.065), rot=(0.22, 0.12, rot_z), swatch="leaf_sage", taper_top=0.15)
        add_box(bm, (0.036, 0.022, 0.12), center=(gx + 0.04, gy - 0.02, 0.055), rot=(-0.18, -0.2, rot_z + 0.8), swatch="leaf_lime", taper_top=0.15)


def build_plinth_bram(bm):
    _hex_base(bm, "sand_tan", "wood_crate_dark", "leather_brown")
    add_box(bm, (0.64, 0.50, 0.032), center=(-0.10, 0.12, 0.011), rot=(0, 0, 0.25), swatch="granite_lit")
    add_box(bm, (0.48, 0.40, 0.028), center=(0.28, -0.22, 0.009), rot=(0, 0, -0.4), swatch="granite_slate")
    # Smooth 16-segment brass clockwork gears with 8 teeth
    for cx, cy, cz, rad, sw in [
        (-0.46, -0.24, 0.028, 0.165, "brass_bright"),
        (-0.28, -0.44, 0.024, 0.125, "larch_gold"),
        (-0.56, -0.02, 0.022, 0.105, "copper_glow"),
        (0.46, 0.24, 0.032, 0.145, "brass_bright"),
    ]:
        add_cylinder(bm, 16, rad, rad, 0.034, center=(cx, cy, cz), swatch=sw)
        add_cylinder(bm, 12, rad * 0.40, rad * 0.40, 0.040, center=(cx, cy, cz), swatch="iron_dark")
        for ti in range(8):
            ang = (ti / 8.0) * math.tau
            tx = cx + math.cos(ang) * (rad + 0.018)
            ty = cy + math.sin(ang) * (rad + 0.018)
            add_box(bm, (0.038, 0.038, 0.030), center=(tx, ty, cz), rot=(0, 0, ang), swatch=sw)
    for mx, my in [(0.42, -0.34), (0.55, 0.05), (-0.42, 0.42)]:
        add_uv_sphere(bm, 10, 6, 0.105, scale=(1.3, 1.1, 0.42), center=(mx, my, 0.025), swatch="leaf_sage")
    add_icosphere(bm, 2, 0.14, scale=(1.1, 0.9, 0.65), center=(0.50, 0.34, 0.065), swatch="granite_slate", jitter=0.09, seed=21)


def build_plinth_sera(bm):
    _hex_base(bm, "sand_biscuit", "wood_cedar_lit", "sand_tan")
    add_box(bm, (0.98, 0.58, 0.038), center=(0.24, -0.44, 0.014), rot=(0, 0, 0.48), swatch="lagoon_aqua")
    add_box(bm, (0.74, 0.44, 0.044), center=(0.36, -0.50, 0.018), rot=(0, 0, 0.48), swatch="water_turquoise")
    # Smooth scalloped foam beads
    for fx, fy, rz in [(-0.08, -0.42, 0.35), (0.14, -0.34, 0.52), (0.36, -0.22, 0.65), (0.52, -0.10, 0.42)]:
        add_uv_sphere(bm, 10, 8, 0.070, scale=(1.8, 0.78, 0.34), center=(fx, fy, 0.028), rot=(0, 0, rz), swatch="solis_foam")
    # Smooth sculpted 5-arm coral starfish
    sx, sy = -0.46, -0.30
    add_uv_sphere(bm, 10, 8, 0.050, scale=(1.1, 1.1, 0.42), center=(sx, sy, 0.024), swatch="flannel_coral")
    for arm in range(5):
        a = (arm / 5.0) * math.tau + 0.2
        ax = sx + math.cos(a) * 0.078
        ay = sy + math.sin(a) * 0.078
        add_box(bm, (0.044, 0.115, 0.024), center=(ax, ay, 0.020), rot=(0, 0, a - math.pi / 2), swatch="flannel_coral", taper_top=0.28)
    for kx, ky, kh, rz in [(0.54, 0.12, 0.28, 0.2), (0.60, 0.24, 0.22, -0.3), (0.48, 0.32, 0.25, 0.5)]:
        add_box(bm, (0.055, 0.025, kh), center=(kx, ky, kh * 0.48), rot=(0.18, -0.15, rz), swatch="kelp_olive", taper_top=0.25)
    add_icosphere(bm, 2, 0.070, scale=(1.2, 0.9, 0.5), center=(-0.52, 0.14, 0.03), swatch="granite_lit", jitter=0.07, seed=31)


def build_plinth_lyra(bm):
    _hex_base(bm, "meadow_lit", "wood_cedar_warm", "meadow_mid")
    add_cylinder(bm, 6, 0.64, 0.58, 0.020, center=(0.0, 0.0, 0.008), swatch="meadow_mid")
    flowers = [
        (-0.52, -0.22, "hibiscus_red", "copper_glow", 0.16),
        (-0.36, -0.44, "solis_foam", "larch_gold", 0.13),
        (-0.18, -0.52, "flower_violet", "solis_foam", 0.15),
        (0.24, -0.48, "solis_foam", "larch_gold", 0.14),
        (0.48, -0.28, "hibiscus_red", "larch_gold", 0.17),
        (0.56, -0.02, "flower_violet", "solis_foam", 0.15),
        (0.42, 0.34, "larch_gold", "hibiscus_red", 0.18),
        (-0.48, 0.26, "lotus_blush", "larch_gold", 0.16),
        (-0.26, 0.48, "solis_foam", "larch_gold", 0.14),
    ]
    for fx, fy, petal_sw, core_sw, h in flowers:
        add_cylinder(bm, 6, 0.014, 0.012, h, center=(fx, fy, h * 0.5), swatch="leaf_sage")
        add_box(bm, (0.045, 0.088, 0.018), center=(fx + 0.03, fy, h * 0.35), rot=(0.3, 0.2, 0.5), swatch="leaf_chartreuse", taper_top=0.35)
        add_uv_sphere(bm, 10, 6, 0.060, scale=(1.18, 1.18, 0.52), center=(fx, fy, h + 0.012), swatch=petal_sw)
        add_uv_sphere(bm, 8, 6, 0.028, center=(fx, fy, h + 0.032), swatch=core_sw)
    add_icosphere(bm, 2, 0.095, scale=(1.2, 0.9, 0.5), center=(-0.56, 0.02, 0.04), swatch="granite_lit", jitter=0.07, seed=41)
    add_icosphere(bm, 2, 0.085, scale=(1.1, 1.0, 0.48), center=(0.54, 0.20, 0.035), swatch="granite_slate", jitter=0.07, seed=42)


def generate_all_plinths():
    clear_scene()
    exported = []
    specs = [
        ("plinth_kael.glb", "PlinthKael", build_plinth_kael, -2.4),
        ("plinth_bram.glb", "PlinthBram", build_plinth_bram, -0.8),
        ("plinth_sera.glb", "PlinthSera", build_plinth_sera, 0.8),
        ("plinth_lyra.glb", "PlinthLyra", build_plinth_lyra, 2.4),
    ]
    for filename, obj_name, builder, gx in specs:
        bm = bmesh.new()
        builder(bm)
        obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=False, center_xy=False, smooth=True)
        exported.append(export_objects_to_glb([obj], "props", filename, has_armature=False))
        obj.location = (gx, 0.0, 0.0)

    save_blend_file("plinths")
    print("PLINTHS_GENERATED_OK:", len(exported))
    return exported


if __name__ == "__main__":
    generate_all_plinths()
