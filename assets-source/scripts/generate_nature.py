"""
Modular Blender 5.2 generator for The Sundered Compass v2.1.0 —
Stylized Storybook Nature & Flora (matching Picture 2 visual target).

Upgrades spiky low-poly facets into lush multi-cluster billowy smooth dappled trees,
soft billowy storybook clouds, sculpted mossy boulders, lush flower beds, and rich flora,
all sharing the 1024x1024 painterly PBR atlas with smooth crease-split normals.
Saves source scene to blender-source/nature.blend.
"""

import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Vector

from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_icosphere,
    add_uv_sphere,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _export_nature(filename, obj_name, fn, grid_pos, ground=True, use_emissive=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(
        obj_name,
        bm,
        ground_origin=ground,
        center_xy=False,
        use_emissive=use_emissive,
        smooth=True,
    )
    path = export_objects_to_glb([obj], "nature", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def _add_leaf_puff(bm, radius, center, scale=(1.0, 1.0, 0.85), top_sw="leaf_chartreuse", mid_sw="leaf_sage", bot_sw="leaf_pine_shadow", seed=1):
    """Soft billowy storybook foliage cluster using smooth subdivisions=2 icosphere."""
    add_icosphere(
        bm,
        subdivisions=2,
        radius=radius,
        scale=scale,
        center=center,
        swatch=mid_sw,
        top_swatch=top_sw,
        bottom_swatch=bot_sw,
        jitter=0.075,
        seed=seed,
    )


def generate_all_nature():
    clear_scene()
    exported = []

    # --- Storybook Birch Trees (lush multi-puff crown + smooth white bark & dark bands) ---
    def tree_birch(bm, seed=11, tall=5.6):
        pts = [(0, 0, 0), (0.09, -0.05, tall * 0.34), (-0.06, 0.04, tall * 0.70), (0.04, 0.0, tall * 0.90)]
        radii = [0.26, 0.19, 0.14, 0.09]
        for i in range(len(pts) - 1):
            add_ribbon_segment(bm, pts[i], pts[i + 1], radii[i], radii[i + 1], segments=10, swatch="birch_cream")
        # Root flares
        for i in range(3):
            a = i * (math.tau / 3.0) + 0.4
            add_ribbon_segment(bm, (0, 0, 0.38), (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.03), 0.11, 0.05, segments=8, swatch="birch_cream")
        # Crisp dark birch bark rings
        for h in (0.72, 1.55, 2.38, 3.25):
            r = max(0.11, 0.21 - h * 0.018)
            add_cylinder(bm, 10, r, r, 0.09, center=(0.02, -0.01, h), swatch="birch_shadow")
        # Smooth forked branches
        add_ribbon_segment(bm, pts[1], (0.88, -0.26, tall * 0.62), 0.11, 0.06, segments=8, swatch="birch_cream")
        add_ribbon_segment(bm, pts[2], (-0.82, 0.30, tall * 0.84), 0.10, 0.05, segments=8, swatch="birch_cream")
        # 5 overlapping lush billowy leaf puffs (matching Picture 2 storybook trees!)
        _add_leaf_puff(bm, 1.24, (0.04, 0.0, tall * 0.98), (1.08, 1.02, 0.88), "leaf_lime", "leaf_chartreuse", "leaf_sage", seed)
        _add_leaf_puff(bm, 0.96, (0.94, -0.26, tall * 0.72), (1.05, 0.98, 0.84), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed + 1)
        _add_leaf_puff(bm, 0.90, (-0.84, 0.30, tall * 0.88), (1.02, 0.96, 0.84), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed + 2)
        _add_leaf_puff(bm, 0.82, (-0.28, -0.76, tall * 0.80), (1.0, 1.0, 0.82), "leaf_lime", "leaf_sage", "leaf_pine_shadow", seed + 3)
        _add_leaf_puff(bm, 0.78, (0.35, 0.68, tall * 0.84), (1.0, 1.0, 0.82), "leaf_chartreuse", "leaf_olive_mid", "leaf_pine_shadow", seed + 4)

    # --- Storybook Village Oak Trees (Picture 2 lush broad canopy!) ---
    def tree_oak(bm, seed=21, wide=1.0):
        add_cylinder(bm, 10, 0.42 * wide, 0.26 * wide, 1.9, center=(0, 0, 0.95), swatch="wood_crate_dark")
        for i in range(4):
            a = i * (math.tau / 4.0) + 0.3
            add_ribbon_segment(bm, (0, 0, 0.42), (math.cos(a) * 0.58 * wide, math.sin(a) * 0.58 * wide, 0.04), 0.14 * wide, 0.06 * wide, segments=8, swatch="wood_crate_dark")
        add_ribbon_segment(bm, (0, 0, 1.65), (0.92 * wide, 0.26, 2.75), 0.18 * wide, 0.09 * wide, segments=8, swatch="wood_crate_dark")
        add_ribbon_segment(bm, (0, 0, 1.70), (-0.82 * wide, -0.32, 2.85), 0.17 * wide, 0.09 * wide, segments=8, swatch="wood_crate_dark")
        add_ribbon_segment(bm, (0, 0, 1.80), (0.08 * wide, -0.78 * wide, 2.95), 0.14 * wide, 0.08 * wide, segments=8, swatch="wood_crate_dark")
        # Lush 6-puff layered storybook oak canopy
        _add_leaf_puff(bm, 1.48 * wide, (0.0, 0.0, 3.78), (1.12, 1.06, 0.88), "leaf_lime", "leaf_chartreuse", "leaf_sage", seed)
        _add_leaf_puff(bm, 1.12 * wide, (1.02 * wide, 0.28, 3.12), (1.06, 1.0, 0.84), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed + 1)
        _add_leaf_puff(bm, 1.05 * wide, (-0.94 * wide, -0.34, 3.18), (1.05, 1.02, 0.85), "leaf_chartreuse", "leaf_olive_mid", "leaf_pine_shadow", seed + 2)
        _add_leaf_puff(bm, 0.96 * wide, (0.12 * wide, -0.92 * wide, 3.22), (1.02, 0.96, 0.82), "leaf_lime", "leaf_sage", "leaf_pine_shadow", seed + 3)
        _add_leaf_puff(bm, 0.92 * wide, (-0.18 * wide, 0.88 * wide, 3.28), (1.02, 0.98, 0.84), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed + 4)
        _add_leaf_puff(bm, 0.86 * wide, (0.20 * wide, 0.12 * wide, 4.42), (1.0, 1.0, 0.78), "leaf_lime", "leaf_chartreuse", "leaf_sage", seed + 5)

    # --- Alpine Pine & Golden Larch Trees (smooth layered boughs) ---
    def tree_pine(bm, foliage_mid="pine_frost", foliage_dark="pine_deep", tall=6.2, segs=12):
        add_cylinder(bm, 10, 0.28, 0.14, tall * 0.42, center=(0, 0, tall * 0.21), swatch="mine_timber")
        for i in range(4):
            a = i * (math.tau / 4.0) + 0.3
            add_ribbon_segment(bm, (0, 0, 0.48), (math.cos(a) * 0.50, math.sin(a) * 0.50, 0.04), 0.11, 0.05, segments=8, swatch="wood_crate_dark")
        tiers = [
            (tall * 0.30, 1.72, 1.78, foliage_dark),
            (tall * 0.47, 1.44, 1.66, foliage_mid),
            (tall * 0.63, 1.14, 1.52, foliage_dark),
            (tall * 0.78, 0.82, 1.36, foliage_mid),
            (tall * 0.92, 0.48, 1.15, foliage_mid),
        ]
        for idx, (z, r, h, sw) in enumerate(tiers):
            add_cylinder(bm, segs, r, 0.05, h, center=(0, 0, z), rot=(0, 0, idx * 0.36), swatch=sw)

    # --- Tropical Palm Trees (smooth curved trunk + lush fronds) ---
    def tree_palm(bm, lean_x=0.85, tall=5.4):
        pts = [
            (0.0, 0.0, 0.0),
            (lean_x * 0.20, 0.05, tall * 0.24),
            (lean_x * 0.52, 0.10, tall * 0.50),
            (lean_x * 0.84, 0.08, tall * 0.76),
            (lean_x, 0.0, tall),
        ]
        for i in range(len(pts) - 1):
            r0 = 0.25 - i * 0.032
            r1 = 0.21 - i * 0.032
            sw = "wood_cedar_warm" if i % 2 == 0 else "driftwood"
            add_ribbon_segment(bm, pts[i], pts[i + 1], r0, r1, segments=10, swatch=sw)
        top = Vector(pts[-1])
        for a in (0.3, 2.3, 4.4):
            add_uv_sphere(bm, 10, 8, 0.15, center=(top.x + math.cos(a) * 0.19, top.y + math.sin(a) * 0.19, top.z - 0.14), swatch="leather_brown")
        for i in range(7):
            ang = i * (math.tau / 7.0) + 0.2
            dx, dy = math.cos(ang), math.sin(ang)
            p_mid = (top.x + dx * 1.18, top.y + dy * 1.18, top.z + 0.44)
            p_tip = (top.x + dx * 2.22, top.y + dy * 2.22, top.z - 0.38)
            sw = "palm_lime" if i % 2 == 0 else "seagrape_green"
            add_box(bm, (0.44, 1.28, 0.06), center=((top.x + p_mid[0]) * 0.5, (top.y + p_mid[1]) * 0.5, (top.z + p_mid[2]) * 0.5), rot=(0.35, 0, ang - math.pi / 2), swatch=sw, taper_top=0.85)
            add_box(bm, (0.32, 1.28, 0.05), center=((p_mid[0] + p_tip[0]) * 0.5, (p_mid[1] + p_tip[1]) * 0.5, (p_mid[2] + p_tip[2]) * 0.5), rot=(-0.62, 0, ang - math.pi / 2), swatch="seagrape_green", taper_top=0.32)

    # --- Underwater Giant Kelp ---
    def tree_kelp(bm, tall=6.8, seed=7):
        rng = random.Random(seed)
        add_icosphere(bm, 2, 0.55, scale=(1.2, 1.1, 0.55), center=(0, 0, 0.22), swatch="basalt_trench", jitter=0.10, seed=seed)
        for s_idx in range(2):
            ox = (s_idx - 0.5) * 0.35
            pts = [(ox, 0, 0.2)]
            for k in range(1, 6):
                pts.append((ox + math.sin(k * 1.1 + s_idx) * 0.38, math.cos(k * 0.9 + s_idx) * 0.25, k * (tall / 5.0)))
            for k in range(len(pts) - 1):
                add_ribbon_segment(bm, pts[k], pts[k + 1], 0.11 - k * 0.012, 0.09 - k * 0.012, segments=8, swatch="kelp_olive")
                ang = rng.uniform(0, math.tau)
                mx, my, mz = pts[k + 1]
                add_box(bm, (0.16, 0.72, 0.04), center=(mx + math.cos(ang) * 0.34, my + math.sin(ang) * 0.34, mz - 0.15), rot=(0.25, 0, ang), swatch="kelp_olive", taper_top=0.4)
            add_uv_sphere(bm, 10, 8, 0.19, center=pts[-1], swatch="biolum_cyan" if s_idx == 0 else "lantern_amber", mat_idx=1)

    # --- Smooth Sculpted Rocks & Boulders ---
    def rock_boulder(bm, scale=(1.2, 1.0, 0.85), sw="stone_warm", sw_bot="shadow_indigo", seed=31):
        add_icosphere(bm, 2, 1.0, scale=scale, center=(0, 0, 0.5), swatch=sw, top_swatch="leaf_sage", bottom_swatch=sw_bot, jitter=0.14, seed=seed)
        add_icosphere(bm, 2, 0.52, scale=(1.1, 0.9, 0.7), center=(0.65, -0.35, 0.25), swatch="stone_cool", bottom_swatch=sw_bot, jitter=0.12, seed=seed + 1)

    def rock_cliff_slab(bm):
        add_box(bm, (2.8, 1.9, 1.4), center=(0, 0, 0.7), swatch="sand_peach", taper_top=0.82)
        add_box(bm, (1.9, 1.4, 0.85), center=(-0.65, 0.25, 1.65), rot=(0, 0, 0.22), swatch="sand_tan", taper_top=0.78)
        add_box(bm, (1.4, 1.1, 0.55), center=(0.85, -0.30, 0.32), rot=(0, 0, -0.3), swatch="clay_terracotta", taper_top=0.88)
        add_icosphere(bm, 2, 0.58, scale=(1.2, 0.85, 0.65), center=(0.55, 0.55, 1.25), swatch="sand_peach", bottom_swatch="clay_terracotta", jitter=0.12, seed=42)

    # --- Distant Mountain Peaks (smoother ridged storybook mountains matching Picture 2 skyline!) ---
    def mountain_peak(bm, multi=True):
        add_cylinder(bm, 10, 12.2, 0.45, 22.0, center=(0, 0, 11.0), rot=(0, 0, 0.2), swatch="mtn_cool_slope")
        add_cylinder(bm, 10, 5.4, 0.22, 9.6, center=(0.4, -0.3, 18.2), rot=(0, 0, 0.4), swatch="mtn_peak_sage")
        add_cylinder(bm, 10, 9.2, 0.32, 15.5, center=(8.5, 2.2, 7.75), rot=(0, 0, 0.7), swatch="mtn_far_blue")
        add_cylinder(bm, 8, 4.1, 0.20, 6.8, center=(8.4, 1.8, 12.8), rot=(0, 0, 0.1), swatch="mtn_peak_sage")
        if multi:
            add_cylinder(bm, 10, 8.4, 0.32, 13.5, center=(-8.2, 1.8, 6.75), rot=(0, 0, 1.1), swatch="mtn_cool_slope")
            add_cylinder(bm, 8, 3.7, 0.20, 5.8, center=(-8.0, 1.4, 11.4), swatch="mtn_peak_sage")

    # --- Soft Billowy Storybook Clouds (subdivisions=2!) ---
    def cloud_puff(bm, wide=True, seed=50):
        puffs = [
            ((0.0, 0.0, 0.40), (1.9, 1.25, 0.90)),
            ((1.48, 0.15, 0.20), (1.35, 1.05, 0.72)),
            ((-1.42, -0.10, 0.22), (1.40, 1.08, 0.74)),
        ]
        if wide:
            puffs.append(((-2.50, 0.12, 0.06), (0.98, 0.82, 0.56)))
            puffs.append(((2.50, -0.12, 0.10), (0.96, 0.82, 0.58)))
        for idx, (c, sc) in enumerate(puffs):
            add_icosphere(
                bm,
                subdivisions=2,
                radius=1.0,
                scale=sc,
                center=c,
                swatch="cloud_apricot",
                top_swatch="cloud_cream",
                bottom_swatch="cloud_warm_under",
                jitter=0.04,
                seed=seed + idx,
            )

    # --- Cattails & Reeds ---
    def plant_cattails(bm):
        stems = [(-0.22, -0.10, 1.45, 0.08), (0.0, 0.06, 1.72, -0.05), (0.24, -0.05, 1.32, 0.10)]
        for x, y, h, tilt in stems:
            add_cylinder(bm, 8, 0.025, 0.018, h, center=(x, y, h * 0.5), rot=(tilt, tilt * 0.7, 0), swatch="leaf_pine_shadow")
            add_cylinder(bm, 10, 0.055, 0.052, 0.28, center=(x + tilt * 0.4, y - tilt * 0.4, h - 0.18), rot=(tilt, tilt * 0.7, 0), swatch="cattail_brown")
            add_cylinder(bm, 6, 0.016, 0.004, 0.14, center=(x + tilt * 0.48, y - tilt * 0.48, h + 0.02), swatch="leaf_pine_shadow")
        for ang, h in ((0.4, 1.05), (1.6, 0.92), (2.9, 1.15), (4.2, 0.88), (5.4, 1.08)):
            add_box(bm, (0.06, 0.018, h), center=(math.cos(ang) * 0.18, math.sin(ang) * 0.18, h * 0.48), rot=(0.24 * math.sin(ang), -0.24 * math.cos(ang), ang), swatch="leaf_olive_mid", taper_top=0.15)

    # --- Smooth Lily Pads + Pink Lotus (Picture 2 creek!) ---
    def plant_lilypad(bm):
        pads = [(0.0, 0.0, 0.46, 0.3), (0.58, 0.26, 0.34, 2.2), (-0.42, 0.36, 0.30, 4.1)]
        for x, y, r, rot_z in pads:
            add_cylinder(bm, 14, r, r * 0.98, 0.036, center=(x, y, 0.018), rot=(0, 0, rot_z), swatch="lilypad_emerald")
        for i in range(7):
            a = i * (math.tau / 7.0)
            add_box(bm, (0.09, 0.15, 0.04), center=(math.cos(a) * 0.09, math.sin(a) * 0.09, 0.085), rot=(-0.55, 0, a - math.pi / 2), swatch="lotus_blush", taper_top=0.35)
        add_uv_sphere(bm, 8, 6, 0.058, center=(0, 0, 0.095), swatch="leaf_lime")

    # --- Lush Soft Bushes ---
    def bush(bm, seed=71, wide=1.0):
        _add_leaf_puff(bm, 0.68 * wide, (0, 0, 0.46), (1.16, 1.08, 0.84), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed)
        _add_leaf_puff(bm, 0.50 * wide, (0.54 * wide, 0.18, 0.34), (1.02, 1.0, 0.82), "leaf_lime", "leaf_olive_mid", "leaf_pine_shadow", seed + 1)
        _add_leaf_puff(bm, 0.46 * wide, (-0.46 * wide, -0.20, 0.32), (1.0, 1.0, 0.82), "leaf_chartreuse", "leaf_sage", "leaf_pine_shadow", seed + 2)

    # --- Grass Tufts ---
    def grass_tuft(bm, count=7, seed=81):
        rng = random.Random(seed)
        for i in range(count):
            a = i * (math.tau / count) + rng.uniform(-0.2, 0.2)
            h = rng.uniform(0.32, 0.56)
            sw = "meadow_lit" if i % 2 == 0 else "meadow_mid"
            add_box(bm, (0.08, 0.025, h), center=(math.cos(a) * 0.10, math.sin(a) * 0.10, h * 0.48), rot=(0.28 * math.sin(a), -0.28 * math.cos(a), a), swatch=sw, taper_top=0.12)

    # --- Frost-Mint Herbs ---
    def herb_frost_mint(bm):
        for i in range(6):
            a = i * (math.tau / 6.0)
            add_box(bm, (0.12, 0.36, 0.035), center=(math.cos(a) * 0.18, math.sin(a) * 0.18, 0.14), rot=(0.42, 0, a - math.pi / 2), swatch="frost_mint_leaf", taper_top=0.25)
        for i in range(3):
            a = i * (math.tau / 3.0) + 0.5
            add_cylinder(bm, 8, 0.04, 0.01, 0.28, center=(math.cos(a) * 0.07, math.sin(a) * 0.07, 0.22), rot=(0.18, 0, a), swatch="frost_mint_lit", mat_idx=1)

    # --- Meadow Wildflowers ---
    def flower_meadow(bm, bloom_swatch="flower_violet", center_swatch="leaf_lime"):
        coords = [(0, 0, 0.38), (0.20, 0.14, 0.30), (-0.18, 0.12, 0.33), (0.06, -0.20, 0.27)]
        for x, y, h in coords:
            add_cylinder(bm, 6, 0.018, 0.014, h, center=(x, y, h * 0.5), swatch="meadow_mid")
            add_uv_sphere(bm, 10, 6, 0.095, scale=(1.1, 1.1, 0.60), center=(x, y, h + 0.03), swatch=bloom_swatch)
            add_uv_sphere(bm, 8, 6, 0.042, center=(x, y, h + 0.065), swatch=center_swatch)

    # --- Coral Clusters ---
    def coral_cluster(bm, primary="coral_salmon", glow="biolum_cyan", seed=91):
        add_icosphere(bm, 2, 0.58, scale=(1.3, 1.15, 0.5), center=(0, 0, 0.24), swatch="silt_limestone", jitter=0.10, seed=seed)
        branches = [
            ((0, 0, 0.35), (0.05, 0.05, 1.15), 0.14, 0.08),
            ((0.02, 0.02, 0.72), (0.55, 0.22, 1.28), 0.09, 0.05),
            ((0.0, 0.0, 0.68), (-0.48, -0.24, 1.18), 0.09, 0.05),
            ((-0.25, 0.28, 0.35), (-0.52, 0.52, 0.92), 0.11, 0.06),
            ((0.28, -0.26, 0.35), (0.56, -0.44, 0.88), 0.10, 0.05),
        ]
        for p0, p1, r0, r1 in branches:
            add_ribbon_segment(bm, p0, p1, r0, r1, segments=8, swatch=primary)
            add_uv_sphere(bm, 8, 6, r1 * 1.45, center=p1, swatch=glow, mat_idx=1)

    # Generate & export all 29 nature assets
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
    exported.append(_export_nature("grass_tuft_a.glb", "GrassTuftA", lambda bm: grass_tuft(bm, 7, 81), (32, 8)))
    exported.append(_export_nature("grass_tuft_b.glb", "GrassTuftB", lambda bm: grass_tuft(bm, 9, 86), (35, 8)))
    exported.append(_export_nature("herb_frost_mint.glb", "HerbFrostMint", herb_frost_mint, (38, 8), use_emissive=True))
    exported.append(_export_nature("flower_meadow_a.glb", "FlowerMeadowA", lambda bm: flower_meadow(bm, "flower_violet", "leaf_lime"), (41, 8)))
    exported.append(_export_nature("flower_meadow_b.glb", "FlowerMeadowB", lambda bm: flower_meadow(bm, "leaf_lime", "sand_peach"), (44, 8)))
    exported.append(_export_nature("coral_cluster_a.glb", "CoralClusterA", lambda bm: coral_cluster(bm, "coral_salmon", "biolum_cyan", 91), (48, 8), use_emissive=True))
    exported.append(_export_nature("coral_cluster_b.glb", "CoralClusterB", lambda bm: coral_cluster(bm, "anemone_violet", "lantern_amber", 97), (52, 8), use_emissive=True))

    save_blend_file("nature")
    return exported


if __name__ == "__main__":
    generate_all_nature()
