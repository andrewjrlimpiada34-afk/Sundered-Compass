"""
Modular Blender 5.2 generator for The Sundered Compass v2.1.0 —
Stylized Storybook Briarhaven Town Structures (matching Picture 2 visual target).

Generates smooth crease-split stylized 3D structures sharing the 1024x1024 painterly PBR atlas:
  briarhaven_cottage.glb, briarhaven_guildhall.glb, briarhaven_clocktower.glb,
  market_stall.glb, bridge_wood.glb, fence_wood.glb, crate_wood.glb, dock_lantern.glb
Saves source scene to blender-source/town.blend.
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
    add_uv_sphere,
    add_prism_roof,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _export_structure(filename, obj_name, fn, grid_pos, use_emissive=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(
        obj_name,
        bm,
        ground_origin=True,
        center_xy=False,
        use_emissive=use_emissive,
        smooth=True,
    )
    path = export_objects_to_glb([obj], "structures", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def _add_flower_box(bm, cx, cy, cz, rot_z=0.0):
    """Wooden cottage window flower box overflowing with painted blossoms."""
    c, s = math.cos(rot_z), math.sin(rot_z)

    def _pt(lx, ly, lz):
        return (cx + lx * c - ly * s, cy + lx * s + ly * c, cz + lz)

    add_box(bm, (0.76, 0.24, 0.20), center=_pt(0, 0, 0), rot=(0, 0, rot_z), swatch="wood_cedar_warm", taper_top=1.12)
    add_box(bm, (0.68, 0.18, 0.12), center=_pt(0, 0, 0.11), rot=(0, 0, rot_z), swatch="leaf_sage")
    blossoms = [
        (-0.24, 0.02, 0.19, "hibiscus_red"),
        (-0.08, -0.02, 0.21, "lotus_blush"),
        (0.09, 0.03, 0.20, "larch_gold"),
        (0.24, -0.01, 0.19, "flower_violet"),
    ]
    for lx, ly, lz, sw in blossoms:
        add_uv_sphere(bm, 8, 6, 0.072, scale=(1.1, 1.1, 0.72), center=_pt(lx, ly, lz), swatch=sw)


def _add_barrel(bm, cx, cy, cz=0.0, scale=1.0):
    """Rounded wooden barrel with dark iron hoops (Picture 2 cottage & market props)."""
    h = 0.78 * scale
    r_mid = 0.30 * scale
    r_end = 0.24 * scale
    add_cylinder(bm, 12, r_end, r_mid, h * 0.5, center=(cx, cy, cz + h * 0.25), swatch="wood_cedar_warm")
    add_cylinder(bm, 12, r_mid, r_end, h * 0.5, center=(cx, cy, cz + h * 0.75), swatch="wood_cedar_warm")
    # Dark iron bands
    for fz, rr in ((0.22, r_mid * 0.96), (0.78, r_mid * 0.96)):
        add_cylinder(bm, 12, rr, rr, 0.055 * scale, center=(cx, cy, cz + h * fz), swatch="iron_dark")


def _add_mullioned_window(bm, cx, cy, cz, w=0.78, h=0.86, facing="front", flower_box=True):
    """Warm amber glowing cottage window with cedar timber frame, mullions & optional flower box."""
    if facing == "front":
        add_box(bm, (w + 0.16, 0.14, h + 0.14), center=(cx, cy, cz), swatch="wood_crate_dark")
        add_box(bm, (w - 0.04, 0.16, h - 0.04), center=(cx, cy - 0.02, cz), swatch="copper_glow", mat_idx=1)
        # Cross mullions
        add_box(bm, (0.06, 0.19, h), center=(cx, cy - 0.02, cz), swatch="wood_crate_dark")
        add_box(bm, (w, 0.19, 0.06), center=(cx, cy - 0.02, cz), swatch="wood_crate_dark")
        if flower_box:
            _add_flower_box(bm, cx, cy - 0.16, cz - h * 0.5 - 0.10, 0.0)
    elif facing == "right":
        add_box(bm, (0.14, w + 0.16, h + 0.14), center=(cx, cy, cz), swatch="wood_crate_dark")
        add_box(bm, (0.16, w - 0.04, h - 0.04), center=(cx + 0.02, cy, cz), swatch="copper_glow", mat_idx=1)
        add_box(bm, (0.19, 0.06, h), center=(cx + 0.02, cy, cz), swatch="wood_crate_dark")
        add_box(bm, (0.19, w, 0.06), center=(cx + 0.02, cy, cz), swatch="wood_crate_dark")
        if flower_box:
            _add_flower_box(bm, cx + 0.16, cy, cz - h * 0.5 - 0.10, math.pi * 0.5)
    elif facing == "left":
        add_box(bm, (0.14, w + 0.16, h + 0.14), center=(cx, cy, cz), swatch="wood_crate_dark")
        add_box(bm, (0.16, w - 0.04, h - 0.04), center=(cx - 0.02, cy, cz), swatch="copper_glow", mat_idx=1)
        add_box(bm, (0.19, 0.06, h), center=(cx - 0.02, cy, cz), swatch="wood_crate_dark")
        add_box(bm, (0.19, w, 0.06), center=(cx - 0.02, cy, cz), swatch="wood_crate_dark")
        if flower_box:
            _add_flower_box(bm, cx - 0.16, cy, cz - h * 0.5 - 0.10, -math.pi * 0.5)


def generate_all_town():
    clear_scene()
    exported = []

    # 1. Storybook Half-Timbered Briarhaven Cottage (Picture 2!)
    def briarhaven_cottage(bm):
        # Dressed stone foundation with stacked corner quoins
        add_box(bm, (4.9, 5.5, 0.62), center=(0, 0, 0.31), swatch="stone_warm", taper_top=0.97)
        for sx in (-2.42, 2.42):
            for sy in (-2.72, 2.72):
                add_box(bm, (0.42, 0.42, 0.66), center=(sx, sy, 0.33), swatch="stone_cool")
        # Warm cream plaster walls
        add_box(bm, (4.48, 5.08, 2.58), center=(0, 0, 1.90), swatch="cloth_cream")
        # Half-timber framing: corner posts, mid posts, eaves beam, waist beam & Tudor diagonal braces
        for sx in (-2.26, 2.26):
            for sy in (-2.56, 0.0, 2.56):
                add_box(bm, (0.24, 0.24, 2.66), center=(sx, sy, 1.92), swatch="wood_crate_dark")
        for sx in (-0.75, 0.75):
            add_box(bm, (0.18, 0.18, 2.62), center=(sx, -2.56, 1.92), swatch="wood_crate_dark")
        add_box(bm, (4.72, 5.32, 0.20), center=(0, 0, 3.14), swatch="wood_cedar_warm")
        add_box(bm, (4.62, 5.22, 0.14), center=(0, 0, 1.04), swatch="wood_crate_dark")
        # Diagonal half-timber Tudor braces on front & sides
        add_ribbon_segment(bm, (-2.24, -2.56, 2.42), (-1.52, -2.56, 3.10), 0.075, 0.075, segments=6, swatch="wood_crate_dark")
        add_ribbon_segment(bm, (2.24, -2.56, 2.42), (1.52, -2.56, 3.10), 0.075, 0.075, segments=6, swatch="wood_crate_dark")
        for sy_sign in (-1.0, 1.0):
            add_ribbon_segment(bm, (2.26, sy_sign * 2.50, 2.38), (2.26, sy_sign * 1.72, 3.10), 0.075, 0.075, segments=6, swatch="wood_crate_dark")
            add_ribbon_segment(bm, (-2.26, sy_sign * 2.50, 2.38), (-2.26, sy_sign * 1.72, 3.10), 0.075, 0.075, segments=6, swatch="wood_crate_dark")

        # Steep overhanging terracotta shingled roof + heavy timber gable bargeboards + ridge beam
        add_prism_roof(bm, width=5.6, depth=6.1, height=2.55, center=(0, 0, 3.10), swatch="roof_terracotta")
        add_box(bm, (0.28, 6.24, 0.26), center=(0, 0, 5.66), swatch="wood_crate_dark")
        # Front gable triangular stucco infill + curved arched attic window (Picture 2!)
        add_prism_roof(bm, width=4.44, depth=5.12, height=2.12, center=(0, 0, 3.12), swatch="cloth_cream")
        add_ribbon_segment(bm, (-2.80, -3.02, 3.06), (0.0, -3.02, 5.66), 0.14, 0.14, segments=6, swatch="wood_cedar_warm")
        add_ribbon_segment(bm, (2.80, -3.02, 3.06), (0.0, -3.02, 5.66), 0.14, 0.14, segments=6, swatch="wood_cedar_warm")
        # Arched warm attic gable window
        add_box(bm, (0.76, 0.16, 0.88), center=(0, -2.56, 3.92), swatch="wood_crate_dark")
        add_cylinder(bm, 12, 0.38, 0.38, 0.16, center=(0, -2.56, 4.35), rot=(math.pi * 0.5, 0, 0), swatch="wood_crate_dark")
        add_box(bm, (0.58, 0.19, 0.72), center=(0, -2.58, 3.92), swatch="copper_glow", mat_idx=1)
        add_cylinder(bm, 12, 0.29, 0.29, 0.19, center=(0, -2.58, 4.32), rot=(math.pi * 0.5, 0, 0), swatch="copper_glow", mat_idx=1)
        add_box(bm, (0.06, 0.22, 1.02), center=(0, -2.59, 4.08), swatch="wood_crate_dark")
        add_box(bm, (0.64, 0.22, 0.06), center=(0, -2.59, 4.10), swatch="wood_crate_dark")

        # Tall stone chimney + flue rim
        add_box(bm, (0.76, 0.76, 2.05), center=(1.40, 1.15, 4.95), swatch="stone_cool", taper_top=0.92)
        add_box(bm, (0.94, 0.94, 0.18), center=(1.40, 1.15, 6.02), swatch="stone_warm")

        # Plank cedar front door with iron handle, arched timber lintel & stone doorstep
        add_box(bm, (1.16, 0.20, 1.94), center=(0, -2.56, 1.58), swatch="wood_cedar_warm")
        add_box(bm, (1.36, 0.26, 0.22), center=(0, -2.60, 2.60), swatch="wood_crate_dark")
        add_uv_sphere(bm, 8, 6, 0.055, center=(0.38, -2.70, 1.50), swatch="brass_bright")
        add_box(bm, (1.52, 0.84, 0.34), center=(0, -3.02, 0.17), swatch="stone_cool", taper_top=0.94)

        # Warm glowing mullioned windows with wooden flower boxes!
        _add_mullioned_window(bm, -1.48, -2.54, 1.96, 0.78, 0.82, facing="front", flower_box=True)
        _add_mullioned_window(bm, 1.48, -2.54, 1.96, 0.78, 0.82, facing="front", flower_box=True)
        _add_mullioned_window(bm, 2.24, -1.10, 1.96, 0.76, 0.82, facing="right", flower_box=True)
        _add_mullioned_window(bm, 2.24, 1.10, 1.96, 0.76, 0.82, facing="right", flower_box=False)
        _add_mullioned_window(bm, -2.24, -1.10, 1.96, 0.76, 0.82, facing="left", flower_box=True)

        # Cozy side barrels flanking the front porch (matching Picture 2!)
        _add_barrel(bm, 2.05, -2.92, 0.0, scale=0.92)
        _add_barrel(bm, -2.02, -2.88, 0.0, scale=0.82)

    # 2. Briarhaven Guildhall
    def briarhaven_guildhall(bm):
        add_box(bm, (8.5, 7.1, 0.72), center=(0, 0, 0.36), swatch="stone_warm", taper_top=0.97)
        add_box(bm, (3.6, 1.9, 0.46), center=(0, -4.25, 0.23), swatch="stone_cool", taper_top=0.95)
        add_box(bm, (7.86, 6.46, 4.46), center=(0, 0, 2.94), swatch="cloth_cream")
        for sx in (-3.94, -1.5, 1.5, 3.94):
            for sy in (-3.24, 3.24):
                add_box(bm, (0.28, 0.28, 4.56), center=(sx, sy, 2.96), swatch="wood_crate_dark")
        add_box(bm, (8.16, 6.76, 0.24), center=(0, 0, 2.92), swatch="wood_cedar_warm")
        add_box(bm, (8.16, 6.76, 0.24), center=(0, 0, 5.10), swatch="wood_cedar_warm")
        # Diagonal half-timber trusses
        for sx in (-3.88, 3.88):
            sign = -1.0 if sx > 0 else 1.0
            add_ribbon_segment(bm, (sx, -3.24, 4.35), (sx + sign * 0.85, -3.24, 5.08), 0.09, 0.09, segments=6, swatch="wood_crate_dark")
        # Grand slate pitched roof + ridge beam
        add_prism_roof(bm, width=9.0, depth=7.6, height=3.35, center=(0, 0, 5.10), swatch="roof_slate")
        add_box(bm, (0.30, 7.75, 0.28), center=(0, 0, 8.46), swatch="wood_crate_dark")
        # Front gabled porch roof & heavy carved cedar pillars
        add_prism_roof(bm, width=3.8, depth=2.2, height=1.42, center=(0, -4.18, 3.10), swatch="roof_terracotta")
        for sx in (-1.48, 1.48):
            add_cylinder(bm, 10, 0.16, 0.14, 2.72, center=(sx, -4.88, 1.78), swatch="wood_cedar_warm")
        # Double Guild oak doors + Radiant Golden Compass Medallion above porch
        add_box(bm, (1.92, 0.20, 2.36), center=(0, -3.26, 1.90), swatch="wood_crate_dark")
        add_cylinder(bm, 16, 0.62, 0.62, 0.14, center=(0, -5.28, 3.74), rot=(math.pi / 2, 0, 0), swatch="compass_gold", mat_idx=1)
        add_cylinder(bm, 16, 0.44, 0.44, 0.17, center=(0, -5.28, 3.74), rot=(math.pi / 2, 0, 0), swatch="shadow_navy")
        add_box(bm, (0.12, 0.20, 0.72), center=(0, -5.29, 3.74), swatch="compass_gold", mat_idx=1)
        add_box(bm, (0.72, 0.20, 0.12), center=(0, -5.29, 3.74), swatch="compass_gold", mat_idx=1)
        # Warm glowing mullioned hall windows with flower boxes
        for sx in (-2.72, 2.72):
            _add_mullioned_window(bm, sx, -3.24, 1.96, 0.94, 1.02, facing="front", flower_box=True)
            _add_mullioned_window(bm, sx, -3.24, 4.08, 0.94, 1.02, facing="front", flower_box=False)
        _add_barrel(bm, -2.55, -3.65, 0.0, scale=1.0)
        _add_barrel(bm, 2.55, -3.65, 0.0, scale=0.95)

    # 3. Briarhaven Clocktower
    def briarhaven_clocktower(bm):
        add_box(bm, (4.3, 4.3, 1.25), center=(0, 0, 0.625), swatch="stone_cool", taper_top=0.92)
        add_box(bm, (3.45, 3.45, 6.4), center=(0, 0, 4.42), swatch="stone_warm", taper_top=0.88)
        for sx in (-1.56, 1.56):
            for sy in (-1.56, 1.56):
                add_box(bm, (0.28, 0.28, 6.65), center=(sx, sy, 4.45), swatch="wood_crate_dark")
        # Upper belfry cornice + cream half-timbered clock room
        add_box(bm, (3.76, 3.76, 0.36), center=(0, 0, 7.76), swatch="wood_cedar_warm")
        add_box(bm, (3.16, 3.16, 2.46), center=(0, 0, 9.14), swatch="cloth_cream")
        for sx in (-1.56, 1.56):
            for sy in (-1.56, 1.56):
                add_box(bm, (0.22, 0.22, 2.50), center=(sx, sy, 9.14), swatch="wood_crate_dark")
        # 4 Smooth Circular Brass-Rimmed Clock Faces (16 segments!)
        face_specs = [
            ((0, -1.61, 9.16), (math.pi / 2, 0, 0)),
            ((0, 1.61, 9.16), (math.pi / 2, 0, 0)),
            ((1.61, 0, 9.16), (0, math.pi / 2, 0)),
            ((-1.61, 0, 9.16), (0, math.pi / 2, 0)),
        ]
        for pos, rot in face_specs:
            add_cylinder(bm, 16, 0.90, 0.90, 0.14, center=pos, rot=rot, swatch="brass_bright")
            add_cylinder(bm, 16, 0.74, 0.74, 0.17, center=pos, rot=rot, swatch="pure_white")
        # Clock hands on front face
        add_box(bm, (0.08, 0.06, 0.52), center=(0, -1.72, 9.38), swatch="shadow_navy")
        add_box(bm, (0.44, 0.06, 0.08), center=(0.18, -1.72, 9.16), swatch="shadow_navy")
        # Steep overhanging storybook slate spire + golden compass finial
        add_cylinder(bm, 8, 2.75, 0.08, 3.95, center=(0, 0, 12.28), rot=(0, 0, math.pi / 8), swatch="roof_slate")
        add_cylinder(bm, 10, 0.14, 0.04, 1.05, center=(0, 0, 14.65), swatch="compass_gold", mat_idx=1)
        add_uv_sphere(bm, 10, 8, 0.22, center=(0, 0, 14.32), swatch="compass_gold", mat_idx=1)
        # Base arched cedar door
        add_box(bm, (1.24, 0.26, 2.12), center=(0, -1.74, 1.68), swatch="wood_cedar_warm")

    # 4. Storybook Market Stall with Fruits, Bread & Striped Scalloped Awning (Picture 2!)
    def market_stall(bm):
        # 4 sturdy timber posts + diagonal corner knee braces
        for sx in (-1.46, 1.46):
            add_box(bm, (0.15, 0.15, 2.40), center=(sx, -0.76, 1.20), swatch="wood_crate_dark")
            add_box(bm, (0.15, 0.15, 2.08), center=(sx, 0.76, 1.04), swatch="wood_crate_dark")
            sign = -1.0 if sx > 0 else 1.0
            add_ribbon_segment(bm, (sx, -0.76, 1.85), (sx + sign * 0.42, -0.76, 2.30), 0.055, 0.055, segments=6, swatch="wood_cedar_warm")
        # Cedar counter + tilted upper display tray
        add_box(bm, (3.12, 1.04, 0.92), center=(0, -0.24, 0.46), swatch="wood_cedar_warm")
        add_box(bm, (3.26, 1.20, 0.12), center=(0, -0.24, 0.96), swatch="wood_cedar_lit")
        add_box(bm, (2.96, 0.84, 0.10), center=(0, -0.20, 1.06), rot=(0.18, 0, 0), swatch="wood_crate_dark")
        # Striped coral & warm cream slanted canopy + cute rounded scalloped front valance
        for i in range(6):
            sw = "flannel_coral" if i % 2 == 0 else "cloth_cream"
            x = -1.375 + i * 0.55
            add_box(bm, (0.55, 2.02, 0.09), center=(x, 0.0, 2.32), rot=(0.21, 0, 0), swatch=sw)
            add_box(bm, (0.55, 0.08, 0.24), center=(x, -0.98, 2.00), swatch=sw)
            add_cylinder(bm, 10, 0.27, 0.27, 0.08, center=(x, -0.98, 1.88), rot=(math.pi * 0.5, 0, 0), swatch=sw)

        # Stocked produce crates on the tilted counter (oranges, red apples, golden bread loaves!)
        # Left bin: crisp red apples
        add_box(bm, (0.78, 0.62, 0.24), center=(-0.92, -0.22, 1.16), rot=(0.18, 0, 0), swatch="wood_crate_dark")
        for dx, dy, dz in [(-0.20, -0.10, 0.14), (0.0, -0.12, 0.15), (0.20, -0.08, 0.14), (-0.12, 0.10, 0.16), (0.12, 0.12, 0.15), (0.0, 0.02, 0.22)]:
            add_uv_sphere(bm, 8, 6, 0.095, center=(-0.92 + dx, -0.22 + dy, 1.18 + dz), swatch="hibiscus_red")
        # Center bin: warm golden oranges / citrus
        add_box(bm, (0.78, 0.62, 0.24), center=(0.0, -0.22, 1.16), rot=(0.18, 0, 0), swatch="wood_crate_dark")
        for dx, dy, dz in [(-0.18, -0.10, 0.14), (0.02, -0.12, 0.15), (0.20, -0.08, 0.14), (-0.10, 0.10, 0.16), (0.12, 0.10, 0.16), (0.0, 0.0, 0.23)]:
            add_uv_sphere(bm, 8, 6, 0.10, center=(dx, -0.22 + dy, 1.18 + dz), swatch="copper_glow")
        # Right bin: rustic golden bakery bread loaves
        add_box(bm, (0.78, 0.62, 0.24), center=(0.92, -0.22, 1.16), rot=(0.18, 0, 0), swatch="wood_crate_dark")
        for dx, dy in [(-0.18, -0.08), (0.16, -0.06), (0.0, 0.12)]:
            add_uv_sphere(bm, 10, 8, 0.15, scale=(1.25, 0.85, 0.68), center=(0.92 + dx, -0.22 + dy, 1.32), swatch="sand_biscuit")

        # Foreground floor crate overflowing with striped green watermelons (Picture 2!)
        add_box(bm, (0.92, 0.56, 0.36), center=(0.25, -1.04, 0.18), swatch="wood_cedar_warm")
        for wx, wy, wz in [(-0.22, -0.04, 0.42), (0.02, 0.02, 0.44), (0.24, -0.03, 0.42)]:
            add_uv_sphere(bm, 10, 8, 0.16, scale=(1.15, 0.92, 0.88), center=(0.25 + wx, -1.04 + wy, wz), swatch="leaf_pine_shadow")
            add_uv_sphere(bm, 10, 8, 0.155, scale=(1.05, 0.96, 0.84), center=(0.25 + wx, -1.04 + wy, wz + 0.01), swatch="leaf_chartreuse")
        # Side wooden barrel
        _add_barrel(bm, -1.78, -0.58, 0.0, scale=0.88)

    # 5. Arched Stone-and-Timber Footbridge (Picture 2 right side! Exact same walkway profile)
    def bridge_wood(bm):
        span = 7.4
        width = 2.6
        arch_h = 0.85
        planks = 15

        # Curved stacked stone masonry arch under-structure & abutments (Picture 2!)
        arch_segs = 10
        for i in range(arch_segs):
            t0 = (i / arch_segs) - 0.5
            t1 = ((i + 1) / arch_segs) - 0.5
            tm = 0.5 * (t0 + t1)
            ym = tm * (span + 0.2)
            zm = arch_h * (1.0 - (2.0 * tm) ** 2) + 0.06
            slope = -arch_h * 8.0 * tm / span
            sw = "stone_cool" if i % 2 == 0 else "stone_warm"
            # Left & right stone arch voussoir blocks
            for sx in (-1.0, 1.0):
                add_box(bm, (0.38, 0.78, 0.42), center=(sx * (width * 0.44), ym, zm - 0.04), rot=(slope, 0, 0), swatch=sw)
            # Inner stone arch vault spanning beneath the planks
            add_box(bm, (width * 0.86, 0.78, 0.22), center=(0, ym, zm + 0.02), rot=(slope, 0, 0), swatch="stone_cool")

        # Heavy stone riverbank abutments at both ends
        for sy in (-span * 0.48, span * 0.48):
            add_box(bm, (width + 0.42, 0.92, 0.74), center=(0, sy, -0.10), swatch="stone_warm", taper_top=0.92)
            for sx in (-width * 0.48, width * 0.48):
                add_box(bm, (0.42, 0.42, 0.56), center=(sx, sy, 0.26), swatch="stone_cool")

        # Warm arched cedar deck planks along the exact same walkable curve
        for i in range(planks):
            t = (i / (planks - 1)) - 0.5
            y = t * (span - 0.2)
            z = arch_h * (1.0 - (2.0 * t) ** 2) + 0.26
            slope = -arch_h * 8.0 * t / span
            sw = "wood_cedar_lit" if i % 2 == 0 else "wood_cedar_warm"
            add_box(bm, (width * 0.96, 0.44, 0.11), center=(0, y, z), rot=(slope, 0, 0), swatch=sw)

        # Curved timber handrails + 7 upright balusters on each side
        rail_l_top, rail_r_top = [], []
        rail_l_mid, rail_r_mid = [], []
        for i in range(7):
            t = (i / 6.0) - 0.5
            y = t * (span - 0.35)
            z = arch_h * (1.0 - (2.0 * t) ** 2) + 0.26
            post_w = 0.16 if i in (0, 6) else 0.12
            for sx in (-1.0, 1.0):
                add_box(bm, (post_w, post_w, 1.08), center=(sx * (width * 0.46), y, z + 0.50), swatch="wood_cedar_warm")
                if i in (0, 6):
                    add_box(bm, (0.21, 0.21, 0.08), center=(sx * (width * 0.46), y, z + 1.06), swatch="wood_cedar_lit")
            rail_l_top.append((-width * 0.46, y, z + 0.94))
            rail_r_top.append((width * 0.46, y, z + 0.94))
            rail_l_mid.append((-width * 0.46, y, z + 0.56))
            rail_r_mid.append((width * 0.46, y, z + 0.56))
        for i in range(len(rail_l_top) - 1):
            add_ribbon_segment(bm, rail_l_top[i], rail_l_top[i + 1], 0.072, 0.072, segments=6, swatch="wood_cedar_lit")
            add_ribbon_segment(bm, rail_r_top[i], rail_r_top[i + 1], 0.072, 0.072, segments=6, swatch="wood_cedar_lit")
            add_ribbon_segment(bm, rail_l_mid[i], rail_l_mid[i + 1], 0.048, 0.048, segments=6, swatch="wood_cedar_warm")
            add_ribbon_segment(bm, rail_r_mid[i], rail_r_mid[i + 1], 0.048, 0.048, segments=6, swatch="wood_cedar_warm")

    # 6. Rustic Storybook Cedar Wooden Fence (Picture 2 foreground)
    def fence_wood(bm):
        for sx, h, tilt in ((-1.16, 1.20, -0.03), (0.0, 1.16, 0.01), (1.16, 1.18, 0.025)):
            add_box(bm, (0.16, 0.16, h), center=(sx, 0, h * 0.5), rot=(0, tilt, 0), swatch="wood_crate_dark")
            add_box(bm, (0.19, 0.19, 0.06), center=(sx, 0, h + 0.02), rot=(0, tilt, 0), swatch="wood_cedar_warm")
        for z, tilt, sw in ((0.36, 0.015, "wood_cedar_warm"), (0.72, -0.012, "wood_cedar_lit"), (1.02, 0.01, "wood_cedar_warm")):
            add_box(bm, (2.68, 0.08, 0.13), center=(0, -0.08, z), rot=(0, tilt, 0), swatch=sw)

    # 7. Stylized Wooden Crate
    def crate_wood(bm):
        add_box(bm, (0.92, 0.92, 0.92), center=(0, 0, 0.46), swatch="wood_cedar_warm")
        for sx in (-0.45, 0.45):
            for sy in (-0.45, 0.45):
                add_box(bm, (0.12, 0.12, 1.0), center=(sx, sy, 0.50), swatch="wood_crate_dark")
        for sz in (0.06, 0.94):
            add_box(bm, (1.02, 1.02, 0.11), center=(0, 0, sz), swatch="wood_crate_dark")
        for sy in (-0.47, 0.47):
            add_box(bm, (0.11, 0.05, 1.02), center=(0, sy, 0.50), rot=(0, 0.78, 0), swatch="wood_cedar_lit")

    # 8. Ornate Village Street / Dock Lantern Post (Picture 2 street lamp!)
    def dock_lantern(bm):
        add_cylinder(bm, 10, 0.24, 0.18, 0.42, center=(0, 0, 0.21), swatch="stone_cool")
        add_cylinder(bm, 10, 0.09, 0.065, 2.75, center=(0, 0, 1.62), swatch="iron_dark")
        # Curved wrought-iron bracket arm
        add_box(bm, (0.10, 0.92, 0.10), center=(0, -0.38, 2.86), swatch="iron_dark")
        add_ribbon_segment(bm, (0, -0.05, 2.30), (0, -0.60, 2.82), 0.045, 0.045, segments=6, swatch="iron_dark")
        # Ornate octagonal hanging brass & amber glass lantern
        add_cylinder(bm, 8, 0.22, 0.06, 0.18, center=(0, -0.78, 2.58), swatch="iron_dark")
        add_cylinder(bm, 8, 0.15, 0.17, 0.30, center=(0, -0.78, 2.34), swatch="copper_glow", mat_idx=1)
        add_cylinder(bm, 8, 0.13, 0.18, 0.08, center=(0, -0.78, 2.15), swatch="iron_dark")

    exported.append(_export_structure("briarhaven_cottage.glb", "BriarhavenCottage", briarhaven_cottage, (0, 0), use_emissive=True))
    exported.append(_export_structure("briarhaven_guildhall.glb", "BriarhavenGuildhall", briarhaven_guildhall, (10, 0), use_emissive=True))
    exported.append(_export_structure("briarhaven_clocktower.glb", "BriarhavenClocktower", briarhaven_clocktower, (20, 0), use_emissive=True))
    exported.append(_export_structure("market_stall.glb", "MarketStall", market_stall, (0, 10)))
    exported.append(_export_structure("bridge_wood.glb", "BridgeWood", bridge_wood, (8, 10)))
    exported.append(_export_structure("fence_wood.glb", "FenceWood", fence_wood, (16, 10)))
    exported.append(_export_structure("crate_wood.glb", "CrateWood", crate_wood, (20, 10)))
    exported.append(_export_structure("dock_lantern.glb", "DockLantern", dock_lantern, (23, 10), use_emissive=True))

    save_blend_file("town")
    return exported


if __name__ == "__main__":
    generate_all_town()
