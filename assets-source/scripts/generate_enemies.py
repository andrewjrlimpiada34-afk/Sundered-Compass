"""
Modular Blender 5.2 generator for The Sundered Compass — 5 Biome-Themed Low-Poly Enemies.

Exports flat-shaded low-poly enemy .glb models (280-600 tris, shared 16x16 palette atlas)
into public/assets/models/enemies/:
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
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _make_enemy(name, fn, use_emissive=True, use_glass=False):
    bm = bmesh.new()
    fn(bm)
    return finalize_bmesh_to_object(
        name, bm, ground_origin=True, center_xy=True, use_emissive=use_emissive, use_glass=use_glass
    )


def enemy_drift_stalker(bm):
    """Map 1 & 5: Jagged Drift Bramble-Stalker (predatory dark-indigo & thorn hound)."""
    # Lean angular torso & ribcage
    add_box(bm, (0.48, 0.92, 0.44), center=(0, 0, 0.68), swatch="shadow_indigo", taper_top=0.86)
    add_box(bm, (0.52, 0.42, 0.48), center=(0, -0.32, 0.76), swatch="flower_violet_dark", taper_top=0.92)
    # Angular predatory wolf-like Drift skull + glowing coral eyes
    add_box(bm, (0.34, 0.44, 0.30), center=(0, -0.68, 0.88), rot=(0.14, 0, 0), swatch="shadow_navy", taper_top=0.72)
    add_box(bm, (0.20, 0.24, 0.14), center=(0, -0.94, 0.82), swatch="shadow_indigo", taper_top=0.6)
    for sx in (-0.11, 0.11):
        add_box(bm, (0.06, 0.05, 0.05), center=(sx, -0.86, 0.93), swatch="flannel_coral", mat_idx=1)
        # Swept back thorn ears
        add_box(bm, (0.07, 0.16, 0.18), center=(sx * 1.15, -0.58, 1.08), rot=(-0.45, sx * 0.6, 0), swatch="leaf_pine_shadow", taper_top=0.25)
    # Jagged bramble dorsal spines along back
    for i, sy in enumerate((-0.24, 0.02, 0.26)):
        add_box(bm, (0.09, 0.14, 0.24 - i * 0.03), center=(0, sy, 1.02 - i * 0.04), rot=(-0.38, 0, 0), swatch="leaf_sage", taper_top=0.2)
    # Tail spike
    add_box(bm, (0.10, 0.44, 0.10), center=(0, 0.62, 0.78), rot=(0.35, 0, 0), swatch="shadow_navy", taper_top=0.3)
    # Four sturdy angular legs
    for sx in (-0.21, 0.21):
        for sy in (-0.34, 0.34):
            add_box(bm, (0.14, 0.16, 0.56), center=(sx, sy, 0.28), swatch="shadow_navy", taper_top=1.18)
            add_box(bm, (0.15, 0.20, 0.09), center=(sx, sy - 0.03, 0.045), swatch="iron_dark")


def enemy_frost_golem(bm):
    """Map 2 & 5: Broad-shouldered Alpine Frost-Wisp Golem (granite monoliths + cyan ice shards)."""
    # Heavy granite pelvis & broad crystalline chest
    add_box(bm, (0.58, 0.42, 0.36), center=(0, 0, 0.76), swatch="granite_slate")
    add_box(bm, (0.98, 0.58, 0.68), center=(0, 0, 1.24), swatch="granite_lit", taper_top=1.18)
    # Glowing cyan runic core in chest
    add_icosphere(bm, 0, 0.17, center=(0, -0.29, 1.26), swatch="biolum_cyan", mat_idx=1)
    # Faceted angular head block + glowing visor
    add_box(bm, (0.38, 0.36, 0.34), center=(0, -0.04, 1.72), swatch="alpine_cobalt", taper_top=0.85)
    add_box(bm, (0.28, 0.06, 0.08), center=(0, -0.22, 1.74), swatch="frost_mint_lit", mat_idx=1)
    # Frost crystal spikes erupting from shoulders
    for sx in (-1.0, 1.0):
        add_box(bm, (0.18, 0.18, 0.44), center=(sx * 0.48, 0.06, 1.66), rot=(-0.22, sx * -0.45, 0), swatch="frost_mint_lit", taper_top=0.18, mat_idx=1)
        # Massive stone fists & arms
        add_box(bm, (0.28, 0.28, 0.62), center=(sx * 0.68, -0.06, 1.08), rot=(0.12, sx * 0.12, 0), swatch="granite_slate", taper_top=0.82)
        add_box(bm, (0.34, 0.34, 0.34), center=(sx * 0.72, -0.14, 0.64), swatch="snow_shadow")
        # Thick pillar legs
        add_box(bm, (0.26, 0.30, 0.62), center=(sx * 0.24, 0, 0.31), swatch="alpine_cobalt", taper_top=0.92)


def enemy_corsair(bm):
    """Map 3 & 5: Drift Corsair Marauder (agile island raider with bandana & curved cutlass)."""
    # Boots & dark pelagic trousers
    for sx in (-0.14, 0.14):
        add_cylinder(bm, 6, 0.08, 0.095, 0.66, center=(sx, 0, 0.33), swatch="cove_shadow")
        add_box(bm, (0.14, 0.24, 0.11), center=(sx, -0.04, 0.055), swatch="leather_dark")
    # Coral sash + rugged sleeveless vest torso
    add_box(bm, (0.48, 0.29, 0.56), center=(0, 0, 0.98), swatch="pelagic_indigo", taper_top=1.06)
    add_box(bm, (0.50, 0.31, 0.12), center=(0, 0, 0.74), swatch="hibiscus_red")
    add_box(bm, (0.12, 0.33, 0.42), center=(0.04, 0, 1.02), rot=(0, 0.5, 0), swatch="leather_brown")
    # Head + plum pirate bandana + glowing golden eye-patch glint
    add_icosphere(bm, 1, 0.17, center=(0, 0, 1.46), swatch="skin_tan")
    add_icosphere(bm, 1, 0.185, scale=(1.05, 1.08, 0.62), center=(0, 0.02, 1.56), swatch="cliff_plum")
    add_box(bm, (0.11, 0.22, 0.07), center=(0.14, 0.18, 1.50), rot=(0.45, 0.2, -0.3), swatch="hibiscus_red", taper_top=0.4)
    add_box(bm, (0.06, 0.04, 0.04), center=(-0.07, -0.16, 1.47), swatch="copper_glow", mat_idx=1)
    add_box(bm, (0.07, 0.04, 0.05), center=(0.07, -0.16, 1.47), swatch="shadow_navy")
    # Arms + brass pauldron + curved cutlass blade in right hand
    for sx in (-1.0, 1.0):
        add_cylinder(bm, 6, 0.065, 0.078, 0.54, center=(sx * 0.32, -0.05, 1.02), rot=(0.25, 0, 0), swatch="skin_tan")
    add_icosphere(bm, 1, 0.14, center=(0.31, 0, 1.24), swatch="bronze_lit")
    # Curved low-poly cutlass held forward
    add_box(bm, (0.04, 0.14, 0.04), center=(-0.32, -0.24, 0.84), swatch="brass_bright")
    add_box(bm, (0.024, 0.54, 0.085), center=(-0.32, -0.54, 0.90), rot=(0.18, 0, 0), swatch="granite_lit", taper_top=0.35)


def enemy_abyss_lurker(bm):
    """Map 4 & 5 Trench: Bioluminescent Abyssal Trench Lurker (3D swimming pelagic hunter)."""
    # Sleek armored manta-shark pelagic fuselage (centered above y=0 so swimming looks balanced)
    add_box(bm, (0.58, 1.25, 0.42), center=(0, 0, 0.55), swatch="trench_indigo", taper_top=0.72)
    add_box(bm, (0.42, 0.55, 0.32), center=(0, -0.78, 0.52), swatch="basalt_trench", taper_top=0.52)
    # Glowing bioluminescent cyan predator eyes + dorsal lure crest
    for sx in (-0.18, 0.18):
        add_icosphere(bm, 0, 0.075, center=(sx, -0.88, 0.60), swatch="lantern_amber", mat_idx=1)
        # Swept angular armored side fins
        add_box(bm, (0.64, 0.38, 0.08), center=(sx * 2.8, 0.04, 0.52), rot=(0, sx * -0.15, sx * 0.45), swatch="abyss_pelagic", taper_top=0.4)
        add_box(bm, (0.28, 0.12, 0.04), center=(sx * 2.4, -0.05, 0.57), rot=(0, sx * -0.15, sx * 0.45), swatch="biolum_cyan", mat_idx=1)
    # Tail fin & glowing core strip
    add_box(bm, (0.14, 0.62, 0.24), center=(0, 0.85, 0.56), swatch="basalt_trench", taper_top=0.45)
    add_box(bm, (0.08, 0.28, 0.58), center=(0, 1.18, 0.62), rot=(-0.2, 0, 0), swatch="anemone_violet", taper_top=0.3)
    add_box(bm, (0.12, 0.52, 0.18), center=(0, -0.05, 0.84), rot=(-0.25, 0, 0), swatch="biolum_cyan", mat_idx=1, taper_top=0.2)


def enemy_drift_warden(bm):
    """Map 5 Mini-Boss: Towering 2.4m Armored Drift Warden guarding the Grand Sanctum."""
    # Armored greaves & armored skirt
    for sx in (-0.22, 0.22):
        add_box(bm, (0.24, 0.28, 0.88), center=(sx, 0, 0.44), swatch="shadow_navy", taper_top=0.92)
        add_box(bm, (0.26, 0.34, 0.14), center=(sx, -0.05, 0.07), swatch="iron_dark")
    # Towering cuirass & glowing Drift Rift core
    add_box(bm, (0.88, 0.52, 0.92), center=(0, 0, 1.36), swatch="cloth_indigo", taper_top=1.18)
    add_icosphere(bm, 0, 0.18, scale=(0.8, 0.5, 1.3), center=(0, -0.28, 1.42), swatch="flannel_coral", mat_idx=1)
    # Horned helm + glowing golden visor
    add_box(bm, (0.38, 0.38, 0.42), center=(0, -0.02, 2.02), swatch="shadow_navy", taper_top=0.82)
    add_box(bm, (0.30, 0.06, 0.08), center=(0, -0.21, 2.04), swatch="copper_glow", mat_idx=1)
    for sx in (-1.0, 1.0):
        add_box(bm, (0.09, 0.12, 0.36), center=(sx * 0.22, 0.0, 2.28), rot=(-0.2, sx * -0.45, 0), swatch="compass_gold", taper_top=0.2)
        # Massive horned pauldrons + gauntlets
        add_icosphere(bm, 1, 0.26, scale=(1.2, 1.0, 0.85), center=(sx * 0.56, 0, 1.76), swatch="iron_dark")
        add_box(bm, (0.22, 0.22, 0.72), center=(sx * 0.62, -0.08, 1.24), rot=(0.15, 0, 0), swatch="granite_slate")
    # Floating fractured Drift Halo behind shoulders
    add_cylinder(bm, 8, 0.62, 0.62, 0.06, center=(0, 0.32, 1.92), rot=(math.pi / 2, 0, 0), swatch="compass_gold", mat_idx=1)
    # Great Rift Halberd in right hand
    add_cylinder(bm, 6, 0.04, 0.04, 2.2, center=(-0.66, -0.28, 1.25), rot=(0.22, 0, 0), swatch="iron_dark")
    add_box(bm, (0.06, 0.36, 0.52), center=(-0.66, -0.52, 2.12), rot=(0.22, 0, 0), swatch="flannel_coral", mat_idx=1, taper_top=0.35)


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
