"""
Modular Blender generator for The Sundered Compass — Nature & Flora.

Generates faceted trees (birch, oak, pine, larch, palm, kelp), rocks, jagged
distant peaks, flat-shaded puffy clouds, cattails, lily pads, bushes, grass,
frost-mint herbs, meadow wildflowers, and coral clusters.
Saves source scene to blender-source/nature.blend.
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector

from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_icosphere,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _export_nature(filename, obj_name, fn, grid_pos, ground=True, use_emissive=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=ground, center_xy=False, use_emissive=use_emissive)
    path = export_objects_to_glb([obj], "nature", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def generate_all_nature():
    clear_scene()
    exported = []

    # --- Birch Trees (inspired directly by reference foreground left tree) ---
    def tree_birch(bm, seed=11, tall=5.6):
        # Pale birch trunk with slight angular bend + forked branches + dark bark notches
        pts = [(0, 0, 0), (0.08, -0.05, tall * 0.35), (-0.06, 0.04, tall * 0.72), (0.04, 0.0, tall * 0.92)]
        radii = [0.24, 0.18, 0.14, 0.09]
        for i in range(len(pts) - 1):
            add_ribbon_segment(bm, pts[i], pts[i + 1], radii[i], radii[i + 1], segments=5, swatch="birch_cream")
        # Dark slate-blue horizontal birch bark bands
        for h in (0.7, 1.5, 2.3, 3.2):
            add_cylinder(bm, 5, 0.19 - h * 0.018, 0.19 - h * 0.018, 0.11, center=(0.02, -0.01, h), swatch="birch_shadow")
        # Forked angular branches
        add_ribbon_segment(bm, pts[1], (0.85, -0.25, tall * 0.62), 0.11, 0.06, segments=5, swatch="birch_cream")
        add_ribbon_segment(bm, pts[2], (-0.78, 0.30, tall * 0.85), 0.10, 0.05, segments=5, swatch="birch_cream")
        # Faceted angular canopy crowns (lit chartreuse/lime top, mid sage, deep teal shadow)
        add_icosphere(bm, 1, 1.25, scale=(1.05, 0.95, 0.82), center=(0.05, 0.0, tall), swatch="leaf_sage", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.14, seed=seed)
        add_icosphere(bm, 1, 0.92, scale=(1.0, 1.0, 0.78), center=(0.92, -0.25, tall * 0.70), swatch="leaf_chartreuse", top_swatch="leaf_lime", bottom_swatch="leaf_pine_shadow", jitter=0.14, seed=seed + 1)
        add_icosphere(bm, 1, 0.85, scale=(1.0, 0.9, 0.82), center=(-0.82, 0.30, tall * 0.90), swatch="leaf_sage", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.12, seed=seed + 2)

    # --- Oak Trees ---
    def tree_oak(bm, seed=21, wide=1.0):
        add_cylinder(bm, 6, 0.36 * wide, 0.24 * wide, 1.8, center=(0, 0, 0.9), swatch="wood_crate_dark")
        add_ribbon_segment(bm, (0, 0, 1.6), (0.85 * wide, 0.25, 2.7), 0.17, 0.09, segments=5, swatch="wood_crate_dark")
        add_ribbon_segment(bm, (0, 0, 1.65), (-0.75 * wide, -0.30, 2.8), 0.16, 0.09, segments=5, swatch="wood_crate_dark")
        add_icosphere(bm, 1, 1.45 * wide, scale=(1.1, 1.05, 0.85), center=(0, 0, 3.6), swatch="leaf_sage", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.16, seed=seed)
        add_icosphere(bm, 1, 1.05 * wide, scale=(1.05, 0.95, 0.82), center=(0.95 * wide, 0.28, 3.05), swatch="leaf_chartreuse", top_swatch="leaf_lime", bottom_swatch="leaf_pine_shadow", jitter=0.15, seed=seed + 3)
        add_icosphere(bm, 1, 0.98 * wide, scale=(1.0, 1.0, 0.85), center=(-0.85 * wide, -0.32, 3.15), swatch="leaf_olive_mid", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.14, seed=seed + 5)

    # --- Pine & Golden Larch Trees ---
    def tree_pine(bm, foliage_mid="pine_frost", foliage_dark="pine_deep", tall=6.2, segs=7):
        add_cylinder(bm, 6, 0.26, 0.14, tall * 0.40, center=(0, 0, tall * 0.20), swatch="mine_timber")
        # Exposed angular alpine root buttresses
        for i in range(3):
            a = i * (math.tau / 3.0) + 0.3
            add_ribbon_segment(bm, (0, 0, 0.45), (math.cos(a) * 0.48, math.sin(a) * 0.48, 0.04), 0.11, 0.05, segments=4, swatch="wood_crate_dark")
        tiers = [
            (tall * 0.30, 1.68, 1.75, foliage_dark),
            (tall * 0.47, 1.42, 1.65, foliage_mid),
            (tall * 0.63, 1.12, 1.50, foliage_dark),
            (tall * 0.78, 0.80, 1.35, foliage_mid),
            (tall * 0.92, 0.48, 1.15, foliage_mid),
        ]
        for idx, (z, r, h, sw) in enumerate(tiers):
            add_cylinder(bm, segs, r, 0.04, h, center=(0, 0, z), rot=(0, 0, idx * 0.42), swatch=sw)

    # --- Tropical Palm Trees ---
    def tree_palm(bm, lean_x=0.85, tall=5.4):
        pts = [
            (0.0, 0.0, 0.0),
            (lean_x * 0.20, 0.05, tall * 0.24),
            (lean_x * 0.52, 0.10, tall * 0.50),
            (lean_x * 0.84, 0.08, tall * 0.76),
            (lean_x, 0.0, tall),
        ]
        for i in range(len(pts) - 1):
            r0 = 0.24 - i * 0.032
            r1 = 0.20 - i * 0.032
            sw = "wood_cedar_warm" if i % 2 == 0 else "driftwood"
            add_ribbon_segment(bm, pts[i], pts[i + 1], r0, r1, segments=6, swatch=sw)
        top = Vector(pts[-1])
        # Coconuts
        for a in (0.3, 2.3, 4.4):
            add_icosphere(bm, 0, 0.14, center=(top.x + math.cos(a) * 0.18, top.y + math.sin(a) * 0.18, top.z - 0.14), swatch="leather_brown")
        # 6 angular arched palm fronds
        for i in range(6):
            ang = i * (math.tau / 6.0) + 0.2
            dx, dy = math.cos(ang), math.sin(ang)
            p_mid = (top.x + dx * 1.15, top.y + dy * 1.15, top.z + 0.42)
            p_tip = (top.x + dx * 2.15, top.y + dy * 2.15, top.z - 0.35)
            sw = "palm_lime" if i % 2 == 0 else "seagrape_green"
            add_box(bm, (0.42, 1.25, 0.06), center=((top.x + p_mid[0]) * 0.5, (top.y + p_mid[1]) * 0.5, (top.z + p_mid[2]) * 0.5), rot=(0.35, 0, ang - math.pi / 2), swatch=sw, taper_top=0.85)
            add_box(bm, (0.32, 1.25, 0.05), center=((p_mid[0] + p_tip[0]) * 0.5, (p_mid[1] + p_tip[1]) * 0.5, (p_mid[2] + p_tip[2]) * 0.5), rot=(-0.62, 0, ang - math.pi / 2), swatch="seagrape_green", taper_top=0.35)

    # --- Underwater Giant Kelp ---
    def tree_kelp(bm, tall=6.8, seed=7):
        rng = random.Random(seed)
        add_icosphere(bm, 1, 0.55, scale=(1.2, 1.1, 0.55), center=(0, 0, 0.22), swatch="basalt_trench", jitter=0.15, seed=seed)
        for s_idx in range(2):
            ox = (s_idx - 0.5) * 0.35
            pts = [(ox, 0, 0.2)]
            for k in range(1, 6):
                pts.append((ox + math.sin(k * 1.1 + s_idx) * 0.38, math.cos(k * 0.9 + s_idx) * 0.25, k * (tall / 5.0)))
            for k in range(len(pts) - 1):
                add_ribbon_segment(bm, pts[k], pts[k + 1], 0.11 - k * 0.012, 0.09 - k * 0.012, segments=5, swatch="kelp_olive")
                # Side kelp leaf blades
                ang = rng.uniform(0, math.tau)
                mx, my, mz = pts[k + 1]
                add_box(bm, (0.16, 0.72, 0.04), center=(mx + math.cos(ang) * 0.34, my + math.sin(ang) * 0.34, mz - 0.15), rot=(0.25, 0, ang), swatch="kelp_olive", taper_top=0.4)
            # Glowing bioluminescent spore bulb at crown
            add_icosphere(bm, 0, 0.18, center=pts[-1], swatch="biolum_cyan" if s_idx == 0 else "lantern_amber", mat_idx=1)

    # --- Rocks & Boulders ---
    def rock_boulder(bm, scale=(1.2, 1.0, 0.85), sw="stone_warm", sw_bot="shadow_indigo", seed=31):
        add_icosphere(bm, 1, 1.0, scale=scale, center=(0, 0, 0.5), swatch=sw, bottom_swatch=sw_bot, jitter=0.24, seed=seed)
        add_icosphere(bm, 1, 0.52, scale=(1.1, 0.9, 0.7), center=(0.65, -0.35, 0.25), swatch="stone_cool", bottom_swatch=sw_bot, jitter=0.22, seed=seed + 1)

    def rock_cliff_slab(bm):
        add_box(bm, (2.8, 1.9, 1.4), center=(0, 0, 0.7), swatch="sand_peach", taper_top=0.82)
        add_box(bm, (1.9, 1.4, 0.85), center=(-0.65, 0.25, 1.65), rot=(0, 0, 0.22), swatch="sand_tan", taper_top=0.78)
        add_box(bm, (1.4, 1.1, 0.55), center=(0.85, -0.30, 0.32), rot=(0, 0, -0.3), swatch="clay_terracotta", taper_top=0.88)
        add_icosphere(bm, 1, 0.55, scale=(1.2, 0.85, 0.65), center=(0.55, 0.55, 1.25), swatch="sand_peach", bottom_swatch="clay_terracotta", jitter=0.18, seed=42)

    # --- Distant Jagged Mountain Peaks (matching reference skyline) ---
    def mountain_peak(bm, multi=True):
        # Main jagged spire peak
        add_cylinder(bm, 6, 12.0, 0.4, 22.0, center=(0, 0, 11.0), rot=(0, 0, 0.2), swatch="mtn_cool_slope")
        add_cylinder(bm, 5, 5.2, 0.2, 9.5, center=(0.4, -0.3, 18.2), rot=(0, 0, 0.4), swatch="mtn_peak_sage")
        # Secondary flanking ridge peaks
        add_cylinder(bm, 6, 9.0, 0.3, 15.5, center=(8.5, 2.2, 7.75), rot=(0, 0, 0.7), swatch="mtn_far_blue")
        add_cylinder(bm, 5, 4.0, 0.2, 6.8, center=(8.4, 1.8, 12.8), rot=(0, 0, 0.1), swatch="mtn_peak_sage")
        if multi:
            add_cylinder(bm, 6, 8.2, 0.3, 13.5, center=(-8.2, 1.8, 6.75), rot=(0, 0, 1.1), swatch="mtn_cool_slope")
            add_cylinder(bm, 5, 3.6, 0.2, 5.8, center=(-8.0, 1.4, 11.4), swatch="mtn_peak_sage")

    # --- Flat-Shaded Puffy Clouds (warm cream top, peach/apricot underside) ---
    def cloud_puff(bm, wide=True, seed=50):
        puffs = [
            ((0.0, 0.0, 0.35), (1.8, 1.2, 0.82)),
            ((1.45, 0.15, 0.18), (1.3, 1.0, 0.68)),
            ((-1.40, -0.10, 0.20), (1.35, 1.05, 0.70)),
        ]
        if wide:
            puffs.append(((-2.45, 0.12, 0.05), (0.95, 0.80, 0.52)))
            puffs.append(((2.45, -0.12, 0.08), (0.92, 0.80, 0.55)))
        for idx, (c, sc) in enumerate(puffs):
            add_icosphere(
                bm,
                subdivisions=1,
                radius=1.0,
                scale=sc,
                center=c,
                swatch="cloud_apricot",
                top_swatch="cloud_cream",
                bottom_swatch="cloud_warm_under",
                jitter=0.08,
                seed=seed + idx,
            )

    # --- Cattails & Reeds (reference bottom-left foreground) ---
    def plant_cattails(bm):
        stems = [(-0.22, -0.10, 1.45, 0.08), (0.0, 0.06, 1.72, -0.05), (0.24, -0.05, 1.32, 0.10)]
        for x, y, h, tilt in stems:
            add_cylinder(bm, 5, 0.025, 0.018, h, center=(x, y, h * 0.5), rot=(tilt, tilt * 0.7, 0), swatch="leaf_pine_shadow")
            add_cylinder(bm, 6, 0.055, 0.052, 0.28, center=(x + tilt * 0.4, y - tilt * 0.4, h - 0.18), rot=(tilt, tilt * 0.7, 0), swatch="cattail_brown")
            add_cylinder(bm, 4, 0.016, 0.004, 0.14, center=(x + tilt * 0.48, y - tilt * 0.48, h + 0.02), swatch="leaf_pine_shadow")
        # Sharp angled reed blades
        for ang, h in ((0.4, 1.05), (1.6, 0.92), (2.9, 1.15), (4.2, 0.88), (5.4, 1.08)):
            add_box(bm, (0.06, 0.018, h), center=(math.cos(ang) * 0.18, math.sin(ang) * 0.18, h * 0.48), rot=(0.24 * math.sin(ang), -0.24 * math.cos(ang), ang), swatch="leaf_olive_mid", taper_top=0.15)

    # --- Lily Pads + Faceted Lotus (reference bottom-center water) ---
    def plant_lilypad(bm):
        pads = [(0.0, 0.0, 0.44, 0.3), (0.58, 0.26, 0.32, 2.2), (-0.42, 0.36, 0.28, 4.1)]
        for x, y, r, rot_z in pads:
            add_cylinder(bm, 7, r, r * 0.98, 0.035, center=(x, y, 0.018), rot=(0, 0, rot_z), swatch="lilypad_emerald")
        # Tiny faceted pink-blush lotus blossom on main pad
        for i in range(6):
            a = i * (math.tau / 6.0)
            add_box(bm, (0.09, 0.14, 0.04), center=(math.cos(a) * 0.09, math.sin(a) * 0.09, 0.08), rot=(-0.55, 0, a - math.pi / 2), swatch="lotus_blush", taper_top=0.35)
        add_icosphere(bm, 0, 0.055, center=(0, 0, 0.09), swatch="leaf_lime")

    # --- Bushes ---
    def bush(bm, seed=71, wide=1.0):
        add_icosphere(bm, 1, 0.65 * wide, scale=(1.15, 1.05, 0.82), center=(0, 0, 0.46), swatch="leaf_sage", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.16, seed=seed)
        add_icosphere(bm, 1, 0.48 * wide, scale=(1.0, 1.0, 0.8), center=(0.52 * wide, 0.18, 0.34), swatch="leaf_olive_mid", top_swatch="leaf_chartreuse", bottom_swatch="leaf_pine_shadow", jitter=0.15, seed=seed + 1)
        add_icosphere(bm, 1, 0.44 * wide, scale=(1.0, 1.0, 0.8), center=(-0.45 * wide, -0.20, 0.32), swatch="leaf_sage", top_swatch="leaf_lime", bottom_swatch="leaf_pine_shadow", jitter=0.15, seed=seed + 2)

    # --- Grass Tufts ---
    def grass_tuft(bm, count=6, seed=81):
        rng = random.Random(seed)
        for i in range(count):
            a = i * (math.tau / count) + rng.uniform(-0.2, 0.2)
            h = rng.uniform(0.32, 0.56)
            sw = "meadow_lit" if i % 2 == 0 else "meadow_mid"
            add_box(bm, (0.08, 0.025, h), center=(math.cos(a) * 0.10, math.sin(a) * 0.10, h * 0.48), rot=(0.28 * math.sin(a), -0.28 * math.cos(a), a), swatch=sw, taper_top=0.12)

    # --- Frost-Mint Herbs (Map 2 alpine quest herb) ---
    def herb_frost_mint(bm):
        for i in range(6):
            a = i * (math.tau / 6.0)
            add_box(bm, (0.12, 0.36, 0.035), center=(math.cos(a) * 0.18, math.sin(a) * 0.18, 0.14), rot=(0.42, 0, a - math.pi / 2), swatch="frost_mint_leaf", taper_top=0.25)
        for i in range(3):
            a = i * (math.tau / 3.0) + 0.5
            add_cylinder(bm, 5, 0.04, 0.01, 0.28, center=(math.cos(a) * 0.07, math.sin(a) * 0.07, 0.22), rot=(0.18, 0, a), swatch="frost_mint_lit", mat_idx=1)

    # --- Meadow Wildflowers (violet & marigold yellow from reference meadow) ---
    def flower_meadow(bm, bloom_swatch="flower_violet", center_swatch="leaf_lime"):
        coords = [(0, 0, 0.38), (0.20, 0.14, 0.30), (-0.18, 0.12, 0.33), (0.06, -0.20, 0.27)]
        for x, y, h in coords:
            add_cylinder(bm, 4, 0.018, 0.014, h, center=(x, y, h * 0.5), swatch="meadow_mid")
            add_icosphere(bm, 0, 0.095, scale=(1.1, 1.1, 0.65), center=(x, y, h + 0.03), swatch=bloom_swatch)
            add_icosphere(bm, 0, 0.042, center=(x, y, h + 0.065), swatch=center_swatch)

    # --- Coral Clusters (Maps 3 & 4) ---
    def coral_cluster(bm, primary="coral_salmon", glow="biolum_cyan", seed=91):
        add_icosphere(bm, 1, 0.58, scale=(1.3, 1.15, 0.5), center=(0, 0, 0.24), swatch="silt_limestone", jitter=0.14, seed=seed)
        branches = [
            ((0, 0, 0.35), (0.05, 0.05, 1.15), 0.14, 0.08),
            ((0.02, 0.02, 0.72), (0.55, 0.22, 1.28), 0.09, 0.05),
            ((0.0, 0.0, 0.68), (-0.48, -0.24, 1.18), 0.09, 0.05),
            ((-0.25, 0.28, 0.35), (-0.52, 0.52, 0.92), 0.11, 0.06),
            ((0.28, -0.26, 0.35), (0.56, -0.44, 0.88), 0.10, 0.05),
        ]
        for p0, p1, r0, r1 in branches:
            add_ribbon_segment(bm, p0, p1, r0, r1, segments=5, swatch=primary)
            add_icosphere(bm, 0, r1 * 1.45, center=p1, swatch=glow, mat_idx=1)

    # Generate & export all 26 nature assets
    exported.append(_export_nature("tree_birch_a.glb", "TreeBirchA", lambda bm: tree_birch(bm, 11, 5.6), (0, 0)))
    exported.append(_export_nature("tree_birch_b.glb", "TreeBirchB", lambda bm: tree_birch(bm, 15, 4.7), (5, 0)))
    exported.append(_export_nature("tree_oak_a.glb", "TreeOakA", lambda bm: tree_oak(bm, 21, 1.05), (10, 0)))
    exported.append(_export_nature("tree_oak_b.glb", "TreeOakB", lambda bm: tree_oak(bm, 27, 0.85), (15, 0)))
    exported.append(_export_nature("tree_pine_a.glb", "TreePineA", lambda bm: tree_pine(bm, "pine_frost", "pine_deep", 6.2), (20, 0)))
    exported.append(_export_nature("tree_pine_b.glb", "TreePineB", lambda bm: tree_pine(bm, "leaf_sage", "leaf_pine_shadow", 5.0), (25, 0)))
    exported.append(_export_nature("tree_larch_a.glb", "TreeLarchA", lambda bm: tree_pine(bm, "larch_gold", "clay_ochre", 5.6), (30, 0)))
    exported.append(_export_nature("tree_palm_a.glb", "TreePalmA", lambda bm: tree_palm(bm, 0.9, 5.4), (35, 0)))
    exported.append(_export_nature("tree_palm_b.glb", "TreePalmB", lambda bm: tree_palm(bm, -0.65, 4.6), (40, 0)))
    exported.append(_export_nature("tree_kelp_a.glb", "TreeKelpA", lambda bm: tree_kelp(bm, 6.8, 7), (45, 0), use_emissive=True))
    exported.append(_export_nature("tree_kelp_b.glb", "TreeKelpB", lambda bm: tree_kelp(bm, 5.2, 13), (50, 0), use_emissive=True))

    exported.append(_export_nature("rock_boulder_a.glb", "RockBoulderA", lambda bm: rock_boulder(bm, (1.2, 1.0, 0.85), "stone_warm", "shadow_indigo", 31), (0, 8)))
    exported.append(_export_nature("rock_boulder_b.glb", "RockBoulderB", lambda bm: rock_boulder(bm, (0.95, 1.25, 0.72), "granite_slate", "alpine_cobalt", 39), (5, 8)))
    exported.append(_export_nature("rock_cliff_slab.glb", "RockCliffSlab", rock_cliff_slab, (10, 8)))
    exported.append(_export_nature("mountain_peak_a.glb", "MountainPeakA", lambda bm: mountain_peak(bm, True), (25, 22)))
    exported.append(_export_nature("mountain_peak_b.glb", "MountainPeakB", lambda bm: mountain_peak(bm, False), (52, 22)))
    exported.append(_export_nature("cloud_puff_a.glb", "CloudPuffA", lambda bm: cloud_puff(bm, True, 50), (0, 16), ground=False))
    exported.append(_export_nature("cloud_puff_b.glb", "CloudPuffB", lambda bm: cloud_puff(bm, False, 58), (8, 16), ground=False))

    exported.append(_export_nature("plant_cattails.glb", "PlantCattails", plant_cattails, (16, 8)))
    exported.append(_export_nature("plant_lilypad.glb", "PlantLilypad", plant_lilypad, (20, 8)))
    exported.append(_export_nature("bush_a.glb", "BushA", lambda bm: bush(bm, 71, 1.05), (24, 8)))
    exported.append(_export_nature("bush_b.glb", "BushB", lambda bm: bush(bm, 77, 0.80), (28, 8)))
    exported.append(_export_nature("grass_tuft_a.glb", "GrassTuftA", lambda bm: grass_tuft(bm, 6, 81), (32, 8)))
    exported.append(_export_nature("grass_tuft_b.glb", "GrassTuftB", lambda bm: grass_tuft(bm, 8, 86), (35, 8)))
    exported.append(_export_nature("herb_frost_mint.glb", "HerbFrostMint", herb_frost_mint, (38, 8), use_emissive=True))
    exported.append(_export_nature("flower_meadow_a.glb", "FlowerMeadowA", lambda bm: flower_meadow(bm, "flower_violet", "leaf_lime"), (41, 8)))
    exported.append(_export_nature("flower_meadow_b.glb", "FlowerMeadowB", lambda bm: flower_meadow(bm, "leaf_lime", "sand_peach"), (44, 8)))
    exported.append(_export_nature("coral_cluster_a.glb", "CoralClusterA", lambda bm: coral_cluster(bm, "coral_salmon", "biolum_cyan", 91), (48, 8), use_emissive=True))
    exported.append(_export_nature("coral_cluster_b.glb", "CoralClusterB", lambda bm: coral_cluster(bm, "anemone_violet", "lantern_amber", 97), (52, 8), use_emissive=True))

    save_blend_file("nature")
    return exported


if __name__ == "__main__":
    generate_all_nature()
