"""
Headless Blender 5.2 generator for The Sundered Compass v2.0.0 —
4 Biome-Themed Hexagonal Hero Diorama Plinths matching the Cinematic
"Choose Your Wayfarer" UI target (Picture 1):
  - plinth_kael.glb (Meadow grass, sandstone earth bevel & angular alpine boulders)
  - plinth_bram.glb (Workshop stone, soil & scattered interlocking brass gears)
  - plinth_sera.glb (Sunlit beach sand, turquoise wave foam, starfish & kelp fronds)
  - plinth_lyra.glb (Spring wildflower meadow with red, white, blue & golden blossoms)
All flat-shaded low-poly sharing palette_atlas.png, origin centered at top-surface Y=0
(Blender Z=0) so Wayfarer boots plant directly on top of the hex plinth at Z=0!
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
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _hex_base(bm, top_swatch, side_swatch, rim_swatch=None):
    """Build a crisp flat-shaded beveled hexagonal diorama slab with top surface at Z=0.0."""
    # Upper chamfered hex cap (Z from -0.07 to 0.0)
    add_cylinder(bm, segments=6, radius1=0.92, radius2=0.87, depth=0.07, center=(0, 0, -0.035), swatch=top_swatch)
    # Lower beveled earth/stone skirt (Z from -0.26 to -0.07)
    add_cylinder(bm, segments=6, radius1=0.80, radius2=0.92, depth=0.19, center=(0, 0, -0.165), swatch=side_swatch)
    if rim_swatch:
        add_cylinder(bm, segments=6, radius1=0.935, radius2=0.935, depth=0.025, center=(0, 0, -0.075), swatch=rim_swatch)


def build_plinth_kael(bm):
    """Kael (Path-Scout): Sunlit meadow grass hex + sandstone rocks + faceted grass tufts."""
    _hex_base(bm, "meadow_mid", "wood_cedar_warm", "sand_tan")
    # Faceted grass patch overlays
    add_cylinder(bm, 6, 0.56, 0.52, 0.022, center=(0.15, -0.08, 0.008), swatch="meadow_lit")
    add_cylinder(bm, 6, 0.42, 0.38, 0.020, center=(-0.24, 0.14, 0.006), swatch="leaf_chartreuse")
    # Angular alpine trail boulders along back & right edges
    add_icosphere(bm, 1, 0.18, scale=(1.15, 0.95, 0.72), center=(0.48, 0.32, 0.09), rot=(0.1, 0.2, 0.5), swatch="granite_slate", jitter=0.12, seed=11)
    add_icosphere(bm, 1, 0.13, scale=(1.0, 1.2, 0.65), center=(-0.54, 0.18, 0.06), rot=(0.2, -0.15, 0.9), swatch="granite_lit", jitter=0.10, seed=12)
    add_icosphere(bm, 0, 0.10, scale=(1.2, 0.85, 0.6), center=(-0.44, -0.34, 0.045), swatch="granite_slate")
    add_icosphere(bm, 0, 0.085, scale=(1.1, 1.0, 0.55), center=(0.42, -0.38, 0.04), swatch="granite_lit")
    # Sharp low-poly grass blades
    for gx, gy, rot_z in [(-0.48, -0.14, 0.3), (0.36, 0.44, -0.5), (0.56, -0.10, 0.8), (-0.28, 0.48, 0.1)]:
        add_box(bm, (0.04, 0.025, 0.14), center=(gx, gy, 0.06), rot=(0.22, 0.12, rot_z), swatch="leaf_sage", taper_top=0.15)
        add_box(bm, (0.035, 0.022, 0.11), center=(gx + 0.04, gy - 0.02, 0.05), rot=(-0.18, -0.2, rot_z + 0.8), swatch="leaf_lime", taper_top=0.15)


def build_plinth_bram(bm):
    """Bram (Guild Tinker): Earthy stone workshop hex + scattered brass clockwork gears & moss."""
    _hex_base(bm, "sand_tan", "wood_crate_dark", "leather_brown")
    # Flagstone work slabs
    add_box(bm, (0.62, 0.48, 0.03), center=(-0.10, 0.12, 0.01), rot=(0, 0, 0.25), swatch="granite_lit")
    add_box(bm, (0.46, 0.38, 0.026), center=(0.28, -0.22, 0.008), rot=(0, 0, -0.4), swatch="granite_slate")
    # Scattered brass clockwork gears (left-front & right-back, matching Picture 1!)
    for cx, cy, cz, rad, sw in [
        (-0.46, -0.24, 0.028, 0.16, "brass_bright"),
        (-0.28, -0.44, 0.024, 0.12, "larch_gold"),
        (-0.56, -0.02, 0.022, 0.10, "copper_glow"),
        (0.46, 0.24, 0.032, 0.14, "brass_bright"),
    ]:
        add_cylinder(bm, 8, rad, rad, 0.032, center=(cx, cy, cz), swatch=sw)
        add_cylinder(bm, 8, rad * 0.42, rad * 0.42, 0.038, center=(cx, cy, cz), swatch="iron_dark")
        for ti in range(6):
            ang = (ti / 6.0) * math.tau
            tx = cx + math.cos(ang) * (rad + 0.018)
            ty = cy + math.sin(ang) * (rad + 0.018)
            add_box(bm, (0.04, 0.04, 0.028), center=(tx, ty, cz), rot=(0, 0, ang), swatch=sw)
    # Moss & scrub tufts along outer edge
    for mx, my in [(0.42, -0.34), (0.55, 0.05), (-0.42, 0.42)]:
        add_icosphere(bm, 0, 0.10, scale=(1.3, 1.1, 0.42), center=(mx, my, 0.025), swatch="leaf_sage")
    add_icosphere(bm, 1, 0.13, scale=(1.1, 0.9, 0.65), center=(0.50, 0.34, 0.06), swatch="granite_slate", jitter=0.1, seed=21)


def build_plinth_sera(bm):
    """Sera (Tide-Mariner): Sunlit sandy beach hex + faceted turquoise shoreline wave + starfish + kelp."""
    _hex_base(bm, "sand_biscuit", "wood_cedar_lit", "sand_tan")
    # Faceted turquoise lagoon wave lapping over the front-right edge
    add_box(bm, (0.95, 0.56, 0.038), center=(0.24, -0.44, 0.014), rot=(0, 0, 0.48), swatch="lagoon_aqua")
    add_box(bm, (0.72, 0.42, 0.042), center=(0.36, -0.50, 0.018), rot=(0, 0, 0.48), swatch="water_turquoise")
    # Crisp white seafoam shoreline ribbon
    for fx, fy, rz in [(-0.08, -0.42, 0.35), (0.14, -0.34, 0.52), (0.36, -0.22, 0.65), (0.52, -0.10, 0.42)]:
        add_icosphere(bm, 0, 0.065, scale=(1.8, 0.75, 0.32), center=(fx, fy, 0.028), rot=(0, 0, rz), swatch="solis_foam")
    # Coral 5-arm low-poly starfish resting on the sand left-front!
    sx, sy = -0.46, -0.30
    add_icosphere(bm, 0, 0.045, scale=(1.1, 1.1, 0.4), center=(sx, sy, 0.024), swatch="flannel_coral")
    for arm in range(5):
        a = (arm / 5.0) * math.tau + 0.2
        ax = sx + math.cos(a) * 0.075
        ay = sy + math.sin(a) * 0.075
        add_box(bm, (0.042, 0.11, 0.022), center=(ax, ay, 0.020), rot=(0, 0, a - math.pi / 2), swatch="flannel_coral", taper_top=0.3)
    # Upright kelp fronds & shells along right-back
    for kx, ky, kh, rz in [(0.54, 0.12, 0.28, 0.2), (0.60, 0.24, 0.22, -0.3), (0.48, 0.32, 0.25, 0.5)]:
        add_box(bm, (0.055, 0.025, kh), center=(kx, ky, kh * 0.48), rot=(0.18, -0.15, rz), swatch="kelp_olive", taper_top=0.25)
    add_icosphere(bm, 0, 0.065, scale=(1.2, 0.9, 0.5), center=(-0.52, 0.14, 0.03), swatch="granite_lit")


def build_plinth_lyra(bm):
    """Lyra (Wild-Naturalist): Spring grass meadow hex bursting with colorful faceted wildflowers!"""
    _hex_base(bm, "meadow_lit", "wood_cedar_warm", "meadow_mid")
    add_cylinder(bm, 6, 0.62, 0.56, 0.020, center=(0.0, 0.0, 0.008), swatch="meadow_mid")
    # Colorful faceted wildflower clusters around the rim (red, white, blue-violet, gold)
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
        # Stem & leaves
        add_cylinder(bm, 4, 0.014, 0.012, h, center=(fx, fy, h * 0.5), swatch="leaf_sage")
        add_box(bm, (0.045, 0.085, 0.018), center=(fx + 0.03, fy, h * 0.35), rot=(0.3, 0.2, 0.5), swatch="leaf_chartreuse", taper_top=0.35)
        # Blossom head
        add_icosphere(bm, 0, 0.056, scale=(1.15, 1.15, 0.55), center=(fx, fy, h + 0.01), swatch=petal_sw)
        add_icosphere(bm, 0, 0.026, center=(fx, fy, h + 0.03), swatch=core_sw)
    # Small moss stones
    add_icosphere(bm, 0, 0.09, scale=(1.2, 0.9, 0.5), center=(-0.56, 0.02, 0.04), swatch="granite_lit")
    add_icosphere(bm, 0, 0.08, scale=(1.1, 1.0, 0.48), center=(0.54, 0.20, 0.035), swatch="granite_slate")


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
        # Preserve top-surface Z=0 origin so heroes stand flush on top!
        obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=False, center_xy=False)
        exported.append(export_objects_to_glb([obj], "props", filename, has_armature=False))
        obj.location = (gx, 0.0, 0.0)

    save_blend_file("plinths")
    print("PLINTHS_GENERATED_OK:", len(exported))
    return exported


if __name__ == "__main__":
    generate_all_plinths()
