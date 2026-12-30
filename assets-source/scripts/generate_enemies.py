"""
Modular Blender 5.2 generator for The Sundered Compass v2.1.0 —
5 Biome-Themed Stylized 3D Enemies (smooth crease-split normals + 1024x1024 painterly PBR atlas).

Exports into public/assets/models/enemies/:
  1. enemy_drift_stalker.glb  (Map 1 Briarhaven & Map 5)
  2. enemy_frost_golem.glb    (Map 2 Ironpeak & Map 5)
  3. enemy_corsair.glb        (Map 3 Solis Cay & Map 5)
  4. enemy_abyss_lurker.glb   (Map 4 Abyssal Shelf & Map 5 Trench)
  5. enemy_drift_warden.glb   (Map 5 Grand Sanctum Mini-Boss)
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_icosphere,
    add_uv_sphere,
    add_capsule,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _make_enemy(name, fn, use_emissive=True, use_glass=False):
    bm = bmesh.new()
    fn(bm)
    return finalize_bmesh_to_object(
        name,
        bm,
        ground_origin=True,
        center_xy=True,
        use_emissive=use_emissive,
        use_glass=use_glass,
        smooth=True,
    )


def enemy_drift_stalker(bm):
    """Map 1 & 5: Sculpted Drift Bramble-Stalker (predatory dark-indigo & thorn hound)."""
    add_uv_sphere(bm, 12, 8, 0.34, scale=(0.82, 1.48, 0.72), center=(0, 0, 0.68), swatch="shadow_indigo")
    add_uv_sphere(bm, 12, 8, 0.32, scale=(0.90, 0.85, 0.86), center=(0, -0.34, 0.76), swatch="flower_violet_dark")
    # Predatory sculpted skull + snout + glowing coral eyes
    add_uv_sphere(bm, 12, 8, 0.21, scale=(0.88, 1.15, 0.82), center=(0, -0.70, 0.88), rot=(0.12, 0, 0), swatch="shadow_navy")
    add_box(bm, (0.20, 0.26, 0.14), center=(0, -0.96, 0.82), swatch="shadow_indigo", taper_top=0.6)
    for sx in (-0.11, 0.11):
        add_uv_sphere(bm, 8, 6, 0.042, center=(sx, -0.87, 0.93), swatch="flannel_coral", mat_idx=1)
        add_box(bm, (0.07, 0.16, 0.20), center=(sx * 1.15, -0.58, 1.09), rot=(-0.45, sx * 0.6, 0), swatch="leaf_pine_shadow", taper_top=0.22)
    for i, sy in enumerate((-0.24, 0.02, 0.26)):
        add_box(bm, (0.09, 0.14, 0.26 - i * 0.03), center=(0, sy, 1.04 - i * 0.04), rot=(-0.38, 0, 0), swatch="leaf_sage", taper_top=0.18)
    add_capsule(bm, (0, 0.42, 0.72), (0, 0.82, 0.88), 0.055, segments=8, swatch="shadow_navy")
    for sx in (-0.21, 0.21):
        for sy in (-0.34, 0.34):
            add_capsule(bm, (sx, sy, 0.56), (sx, sy, 0.09), 0.072, segments=8, swatch="shadow_navy")
            add_uv_sphere(bm, 8, 6, 0.09, scale=(0.9, 1.25, 0.55), center=(sx, sy - 0.04, 0.048), swatch="iron_dark")


def enemy_frost_golem(bm):
    """Map 2 & 5: Broad-shouldered Sculpted Alpine Frost-Wisp Golem."""
    add_icosphere(bm, 2, 0.34, scale=(1.0, 0.8, 0.7), center=(0, 0, 0.76), swatch="granite_slate", jitter=0.08, seed=1)
    add_icosphere(bm, 2, 0.56, scale=(1.06, 0.66, 0.80), center=(0, 0, 1.26), swatch="granite_lit", top_swatch="snow_lit", jitter=0.08, seed=2)
    add_uv_sphere(bm, 12, 8, 0.19, center=(0, -0.32, 1.26), swatch="biolum_cyan", mat_idx=1)
    add_icosphere(bm, 2, 0.24, scale=(0.95, 0.92, 0.90), center=(0, -0.04, 1.74), swatch="alpine_cobalt", jitter=0.07, seed=3)
    add_box(bm, (0.28, 0.06, 0.08), center=(0, -0.24, 1.75), swatch="frost_mint_lit", mat_idx=1)
    for sx in (-1.0, 1.0):
        add_box(bm, (0.18, 0.18, 0.48), center=(sx * 0.48, 0.06, 1.68), rot=(-0.22, sx * -0.45, 0), swatch="frost_mint_lit", taper_top=0.16, mat_idx=1)
        add_capsule(bm, (sx * 0.64, -0.04, 1.38), (sx * 0.72, -0.14, 0.74), 0.145, segments=10, swatch="granite_slate")
        add_icosphere(bm, 2, 0.22, center=(sx * 0.74, -0.16, 0.62), swatch="snow_shadow", jitter=0.08, seed=4)
        add_capsule(bm, (sx * 0.25, 0, 0.64), (sx * 0.25, 0, 0.12), 0.135, segments=10, swatch="alpine_cobalt")


def enemy_corsair(bm):
    """Map 3 & 5: Stylized Drift Corsair Marauder with bandana & curved cutlass."""
    for sx in (-0.14, 0.14):
        add_capsule(bm, (sx, 0, 0.68), (sx, 0, 0.12), 0.082, segments=10, swatch="cove_shadow")
        add_uv_sphere(bm, 10, 6, 0.11, scale=(0.75, 1.25, 0.55), center=(sx, -0.04, 0.055), swatch="leather_dark")
    add_cylinder(bm, 12, 0.21, 0.25, 0.56, center=(0, 0, 0.98), swatch="pelagic_indigo")
    add_cylinder(bm, 12, 0.23, 0.23, 0.12, center=(0, 0, 0.74), swatch="hibiscus_red")
    add_box(bm, (0.12, 0.33, 0.42), center=(0.04, 0, 1.02), rot=(0, 0.5, 0), swatch="leather_brown")
    add_uv_sphere(bm, 14, 10, 0.18, scale=(0.94, 1.0, 1.06), center=(0, 0, 1.48), swatch="skin_tan")
    add_uv_sphere(bm, 14, 8, 0.195, scale=(1.04, 1.08, 0.65), center=(0, 0.02, 1.58), swatch="cliff_plum")
    add_box(bm, (0.11, 0.24, 0.07), center=(0.15, 0.19, 1.52), rot=(0.45, 0.2, -0.3), swatch="hibiscus_red", taper_top=0.35)
    add_uv_sphere(bm, 8, 6, 0.035, center=(-0.07, -0.17, 1.49), swatch="copper_glow", mat_idx=1)
    add_uv_sphere(bm, 8, 6, 0.040, center=(0.07, -0.17, 1.49), swatch="shadow_navy")
    for sx in (-1.0, 1.0):
        add_capsule(bm, (sx * 0.31, -0.02, 1.24), (sx * 0.32, -0.14, 0.80), 0.068, segments=10, swatch="skin_tan")
    add_uv_sphere(bm, 12, 8, 0.145, center=(0.31, 0, 1.25), swatch="bronze_lit")
    add_cylinder(bm, 8, 0.035, 0.035, 0.18, center=(-0.32, -0.24, 0.84), rot=(math.pi * 0.5, 0, 0), swatch="brass_bright")
    add_box(bm, (0.026, 0.58, 0.09), center=(-0.32, -0.56, 0.90), rot=(0.18, 0, 0), swatch="granite_lit", taper_top=0.32)


def enemy_abyss_lurker(bm):
    """Map 4 & 5 Trench: Smooth Bioluminescent Abyssal Trench Lurker."""
    add_uv_sphere(bm, 14, 10, 0.42, scale=(0.76, 1.65, 0.56), center=(0, 0, 0.55), swatch="trench_indigo")
    add_uv_sphere(bm, 12, 8, 0.28, scale=(0.82, 1.15, 0.62), center=(0, -0.78, 0.52), swatch="basalt_trench")
    for sx in (-0.18, 0.18):
        add_uv_sphere(bm, 10, 8, 0.078, center=(sx, -0.88, 0.60), swatch="lantern_amber", mat_idx=1)
        add_box(bm, (0.68, 0.40, 0.08), center=(sx * 2.8, 0.04, 0.52), rot=(0, sx * -0.15, sx * 0.45), swatch="abyss_pelagic", taper_top=0.38)
        add_box(bm, (0.30, 0.12, 0.04), center=(sx * 2.4, -0.05, 0.57), rot=(0, sx * -0.15, sx * 0.45), swatch="biolum_cyan", mat_idx=1)
    add_box(bm, (0.14, 0.62, 0.24), center=(0, 0.85, 0.56), swatch="basalt_trench", taper_top=0.45)
    add_box(bm, (0.08, 0.28, 0.62), center=(0, 1.18, 0.62), rot=(-0.2, 0, 0), swatch="anemone_violet", taper_top=0.28)
    add_box(bm, (0.12, 0.54, 0.20), center=(0, -0.05, 0.85), rot=(-0.25, 0, 0), swatch="biolum_cyan", mat_idx=1, taper_top=0.2)


def enemy_drift_warden(bm):
    """Map 5 Mini-Boss: Towering 2.4m Stylized Armored Drift Warden."""
    for sx in (-0.22, 0.22):
        add_capsule(bm, (sx, 0, 0.88), (sx, 0, 0.12), 0.13, segments=10, swatch="shadow_navy")
        add_box(bm, (0.26, 0.36, 0.14), center=(sx, -0.05, 0.07), swatch="iron_dark")
    add_cylinder(bm, 12, 0.36, 0.46, 0.94, center=(0, 0, 1.38), swatch="cloth_indigo")
    add_uv_sphere(bm, 12, 8, 0.19, scale=(0.82, 0.55, 1.30), center=(0, -0.34, 1.44), swatch="flannel_coral", mat_idx=1)
    add_uv_sphere(bm, 12, 10, 0.22, scale=(0.95, 0.98, 1.08), center=(0, -0.02, 2.04), swatch="shadow_navy")
    add_box(bm, (0.30, 0.06, 0.08), center=(0, -0.22, 2.06), swatch="copper_glow", mat_idx=1)
    for sx in (-1.0, 1.0):
        add_box(bm, (0.09, 0.12, 0.38), center=(sx * 0.22, 0.0, 2.30), rot=(-0.2, sx * -0.45, 0), swatch="compass_gold", taper_top=0.18)
        add_uv_sphere(bm, 12, 8, 0.28, scale=(1.2, 1.0, 0.85), center=(sx * 0.56, 0, 1.76), swatch="iron_dark")
        add_capsule(bm, (sx * 0.60, -0.04, 1.62), (sx * 0.64, -0.12, 0.96), 0.11, segments=10, swatch="granite_slate")
    add_cylinder(bm, 16, 0.64, 0.64, 0.06, center=(0, 0.34, 1.94), rot=(math.pi / 2, 0, 0), swatch="compass_gold", mat_idx=1)
    add_cylinder(bm, 10, 0.042, 0.042, 2.25, center=(-0.66, -0.28, 1.25), rot=(0.22, 0, 0), swatch="iron_dark")
    add_box(bm, (0.06, 0.38, 0.54), center=(-0.66, -0.52, 2.14), rot=(0.22, 0, 0), swatch="flannel_coral", mat_idx=1, taper_top=0.32)


def generate_all_enemies():
    clear_scene()
    exported = []
    specs = [
        ("enemy_drift_stalker.glb", "EnemyDriftStalker", enemy_drift_stalker, 0.0),
        ("enemy_frost_golem.glb", "EnemyFrostGolem", enemy_frost_golem, 2.6),
        ("enemy_corsair.glb", "EnemyCorsair", enemy_corsair, 5.2),
        ("enemy_abyss_lurker.glb", "EnemyAbyssLurker", enemy_abyss_lurker, 7.8),
        ("enemy_drift_warden.glb", "EnemyDriftWarden", enemy_drift_warden, 10.6),
    ]
    for filename, obj_name, fn, gx in specs:
        obj = _make_enemy(obj_name, fn, use_emissive=True, use_glass=False)
        exported.append(export_objects_to_glb([obj], "enemies", filename, has_armature=False))
        obj.location = (gx, 0.0, 0.0)

    save_blend_file("enemies")
    print(f"EXPORTED_{len(exported)}_ENEMIES_OK")
    return exported


if __name__ == "__main__":
    generate_all_enemies()
