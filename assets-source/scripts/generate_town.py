"""
Modular Blender generator for The Sundered Compass — Briarhaven Town Structures.

Generates:
  briarhaven_cottage.glb, briarhaven_guildhall.glb, briarhaven_clocktower.glb,
  market_stall.glb, bridge_wood.glb, fence_wood.glb, crate_wood.glb, dock_lantern.glb
Saves source scene to blender-source/town.blend.
"""

import math
import bpy
import bmesh

from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_prism_roof,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _export_structure(filename, obj_name, fn, grid_pos, use_emissive=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=True, center_xy=False, use_emissive=use_emissive)
    path = export_objects_to_glb([obj], "structures", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def generate_all_town():
    clear_scene()
    exported = []

    # 1. Briarhaven Cottage
    def briarhaven_cottage(bm):
        # Stone plinth foundation
        add_box(bm, (4.8, 5.4, 0.55), center=(0, 0, 0.275), swatch="stone_warm")
        # Cream stucco walls
        add_box(bm, (4.4, 5.0, 2.55), center=(0, 0, 1.82), swatch="cloth_cream")
        # Corner cedar timber beams + horizontal beam
        for sx in (-2.22, 2.22):
            for sy in (-2.52, 2.52):
                add_box(bm, (0.24, 0.24, 2.65), center=(sx, sy, 1.85), swatch="wood_crate_dark")
        add_box(bm, (4.6, 5.2, 0.18), center=(0, 0, 3.05), swatch="wood_cedar_warm")
        # Steep overhanging terracotta roof
        add_prism_roof(bm, width=5.3, depth=5.8, height=2.3, center=(0, 0, 3.02), swatch="roof_terracotta")
        # Stone chimney
        add_box(bm, (0.72, 0.72, 1.85), center=(1.35, 1.15, 4.75), swatch="stone_cool")
        add_box(bm, (0.86, 0.86, 0.16), center=(1.35, 1.15, 5.70), swatch="stone_warm")
        # Front cedar door & small stone step
        add_box(bm, (1.10, 0.16, 1.85), center=(0, -2.54, 1.48), swatch="wood_cedar_warm")
        add_box(bm, (1.30, 0.24, 0.18), center=(0, -2.58, 2.45), swatch="wood_crate_dark")
        add_box(bm, (1.35, 0.75, 0.30), center=(0, -2.95, 0.15), swatch="stone_cool")
        # Warm glowing low-poly windows
        for wx in (-1.35, 1.35):
            add_box(bm, (0.72, 0.12, 0.78), center=(wx, -2.52, 1.95), swatch="wood_crate_dark")
            add_box(bm, (0.54, 0.14, 0.60), center=(wx, -2.54, 1.95), swatch="copper_glow", mat_idx=1)
        for wy in (-0.9, 0.9):
            add_box(bm, (0.12, 0.72, 0.78), center=(2.22, wy, 1.95), swatch="wood_crate_dark")
            add_box(bm, (0.14, 0.54, 0.60), center=(2.24, wy, 1.95), swatch="copper_glow", mat_idx=1)

    # 2. Briarhaven Guildhall
    def briarhaven_guildhall(bm):
        # Wide stone foundation + front porch steps
        add_box(bm, (8.4, 7.0, 0.70), center=(0, 0, 0.35), swatch="stone_warm")
        add_box(bm, (3.4, 1.8, 0.45), center=(0, -4.2, 0.225), swatch="stone_cool")
        # Main two-story hall
        add_box(bm, (7.8, 6.4, 4.4), center=(0, 0, 2.90), swatch="cloth_cream")
        # Timber half-frame pillars
        for sx in (-3.92, -1.5, 1.5, 3.92):
            for sy in (-3.22, 3.22):
                add_box(bm, (0.28, 0.28, 4.5), center=(sx, sy, 2.92), swatch="wood_crate_dark")
        add_box(bm, (8.1, 6.7, 0.24), center=(0, 0, 2.90), swatch="wood_cedar_warm")
        add_box(bm, (8.1, 6.7, 0.24), center=(0, 0, 5.05), swatch="wood_cedar_warm")
        # Grand slate pitched roof
        add_prism_roof(bm, width=8.8, depth=7.4, height=3.2, center=(0, 0, 5.08), swatch="roof_slate")
        # Front gabled porch roof & cedar columns
        add_prism_roof(bm, width=3.6, depth=2.1, height=1.35, center=(0, -4.15, 3.05), swatch="roof_terracotta")
        for sx in (-1.45, 1.45):
            add_box(bm, (0.26, 0.26, 2.65), center=(sx, -4.85, 1.75), swatch="wood_cedar_warm")
        # Double Guild doors + Golden Compass Emblem above porch
        add_box(bm, (1.85, 0.18, 2.30), center=(0, -3.24, 1.85), swatch="wood_crate_dark")
        add_cylinder(bm, 8, 0.58, 0.58, 0.14, center=(0, -5.22, 3.65), rot=(math.pi / 2, 0, 0), swatch="compass_gold", mat_idx=1)
        # Tall hall windows
        for sx in (-2.75, 2.75):
            for z in (1.95, 4.05):
                add_box(bm, (0.95, 0.14, 1.05), center=(sx, -3.22, z), swatch="wood_crate_dark")
                add_box(bm, (0.72, 0.16, 0.82), center=(sx, -3.24, z), swatch="copper_glow", mat_idx=1)

    # 3. Briarhaven Clocktower
    def briarhaven_clocktower(bm):
        # Stepped stone base
        add_box(bm, (4.2, 4.2, 1.2), center=(0, 0, 0.6), swatch="stone_cool", taper_top=0.92)
        add_box(bm, (3.4, 3.4, 6.4), center=(0, 0, 4.4), swatch="stone_warm", taper_top=0.88)
        # Cedar corner timbers
        for sx in (-1.55, 1.55):
            for sy in (-1.55, 1.55):
                add_box(bm, (0.28, 0.28, 6.6), center=(sx, sy, 4.4), swatch="wood_crate_dark")
        # Upper belfry timber cornice + clock room
        add_box(bm, (3.6, 3.6, 0.35), center=(0, 0, 7.75), swatch="wood_cedar_warm")
        add_box(bm, (3.1, 3.1, 2.4), center=(0, 0, 9.10), swatch="cloth_cream")
        # 4 Clock faces (N/S/E/W)
        face_specs = [
            ((0, -1.58, 9.15), (math.pi / 2, 0, 0)),
            ((0, 1.58, 9.15), (math.pi / 2, 0, 0)),
            ((1.58, 0, 9.15), (0, math.pi / 2, 0)),
            ((-1.58, 0, 9.15), (0, math.pi / 2, 0)),
        ]
        for pos, rot in face_specs:
            add_cylinder(bm, 8, 0.86, 0.86, 0.12, center=pos, rot=rot, swatch="brass_bright")
            add_cylinder(bm, 8, 0.72, 0.72, 0.15, center=pos, rot=rot, swatch="pure_white")
        # Clock hands on front face
        add_box(bm, (0.08, 0.06, 0.50), center=(0, -1.68, 9.36), swatch="shadow_navy")
        add_box(bm, (0.42, 0.06, 0.08), center=(0.18, -1.68, 9.15), swatch="shadow_navy")
        # Steep faceted slate pyramid spire + golden finial
        add_cylinder(bm, 4, 2.65, 0.08, 3.8, center=(0, 0, 12.2), rot=(0, 0, math.pi / 4), swatch="roof_slate")
        add_cylinder(bm, 6, 0.14, 0.04, 1.0, center=(0, 0, 14.5), swatch="compass_gold", mat_idx=1)
        # Base arched entry
        add_box(bm, (1.2, 0.25, 2.1), center=(0, -1.72, 1.65), swatch="wood_cedar_warm")

    # 4. Market Stall
    def market_stall(bm):
        # 4 cedar posts
        for sx in (-1.45, 1.45):
            add_box(bm, (0.14, 0.14, 2.35), center=(sx, -0.75, 1.175), swatch="wood_crate_dark")
            add_box(bm, (0.14, 0.14, 2.05), center=(sx, 0.75, 1.025), swatch="wood_crate_dark")
        # Counter & display ledge
        add_box(bm, (3.1, 1.0, 0.92), center=(0, -0.25, 0.46), swatch="wood_cedar_warm")
        add_box(bm, (3.25, 1.18, 0.12), center=(0, -0.25, 0.96), swatch="wood_cedar_lit")
        # Striped coral & cream low-poly slanted awning
        for i in range(5):
            sw = "flannel_coral" if i % 2 == 0 else "cloth_cream"
            x = -1.32 + i * 0.66
            add_box(bm, (0.66, 1.95, 0.09), center=(x, 0.0, 2.28), rot=(0.20, 0, 0), swatch=sw)
            add_box(bm, (0.66, 0.08, 0.26), center=(x, -0.96, 1.98), swatch=sw)
        # Small display crate on counter
        add_box(bm, (0.65, 0.55, 0.32), center=(-0.75, -0.25, 1.16), swatch="wood_crate_dark")
        add_box(bm, (0.52, 0.44, 0.20), center=(-0.75, -0.25, 1.32), swatch="leaf_chartreuse")

    # 5. Arched Wooden Plank Bridge (matching reference image bridge!)
    def bridge_wood(bm):
        span = 7.4
        width = 2.6
        arch_h = 0.85
        planks = 13
        # Curved twin under-stringers
        pts_l, pts_r = [], []
        for i in range(9):
            t = (i / 8.0) - 0.5
            y = t * span
            z = arch_h * (1.0 - (2.0 * t) ** 2) + 0.15
            pts_l.append((-width * 0.44, y, z))
            pts_r.append((width * 0.44, y, z))
        for i in range(len(pts_l) - 1):
            add_ribbon_segment(bm, pts_l[i], pts_l[i + 1], 0.13, 0.13, segments=4, swatch="wood_crate_dark")
            add_ribbon_segment(bm, pts_r[i], pts_r[i + 1], 0.13, 0.13, segments=4, swatch="wood_crate_dark")
        # Individual arched cedar top planks
        for i in range(planks):
            t = (i / (planks - 1)) - 0.5
            y = t * (span - 0.3)
            z = arch_h * (1.0 - (2.0 * t) ** 2) + 0.26
            slope = -arch_h * 8.0 * t / span
            sw = "wood_cedar_lit" if i % 2 == 0 else "wood_cedar_warm"
            add_box(bm, (width, 0.46, 0.11), center=(0, y, z), rot=(slope, 0, 0), swatch=sw)
        # Upright railing posts & sloped handrails on both sides
        rail_l, rail_r = [], []
        for i in range(5):
            t = (i / 4.0) - 0.5
            y = t * (span - 0.4)
            z = arch_h * (1.0 - (2.0 * t) ** 2) + 0.26
            for sx in (-1.0, 1.0):
                add_box(bm, (0.14, 0.14, 1.05), center=(sx * (width * 0.46), y, z + 0.48), swatch="wood_cedar_warm")
            rail_l.append((-width * 0.46, y, z + 0.92))
            rail_r.append((width * 0.46, y, z + 0.92))
        for i in range(len(rail_l) - 1):
            add_ribbon_segment(bm, rail_l[i], rail_l[i + 1], 0.065, 0.065, segments=4, swatch="wood_cedar_lit")
            add_ribbon_segment(bm, rail_r[i], rail_r[i + 1], 0.065, 0.065, segments=4, swatch="wood_cedar_lit")

    # 6. Rustic Cedar Wooden Fence (matching reference foreground left fence)
    def fence_wood(bm):
        add_box(bm, (0.16, 0.16, 1.18), center=(-1.15, 0, 0.59), rot=(0, -0.04, 0), swatch="wood_crate_dark")
        add_box(bm, (0.16, 0.16, 1.12), center=(1.15, 0, 0.56), rot=(0, 0.03, 0), swatch="wood_crate_dark")
        for z, tilt, sw in ((0.32, 0.02, "wood_cedar_warm"), (0.64, -0.015, "wood_cedar_lit"), (0.94, 0.01, "wood_cedar_warm")):
            add_box(bm, (2.65, 0.08, 0.14), center=(0, -0.08, z), rot=(0, tilt, 0), swatch=sw)

    # 7. Wooden Cargo Crate (matching reference crates by the road)
    def crate_wood(bm):
        add_box(bm, (0.92, 0.92, 0.92), center=(0, 0, 0.46), swatch="wood_cedar_warm")
        # Outer frame rails
        for sx in (-0.45, 0.45):
            for sy in (-0.45, 0.45):
                add_box(bm, (0.12, 0.12, 1.0), center=(sx, sy, 0.50), swatch="wood_crate_dark")
        for sz in (0.06, 0.94):
            add_box(bm, (1.02, 1.02, 0.11), center=(0, 0, sz), swatch="wood_crate_dark")
        # Diagonal cross-braces on front & back
        for sy in (-0.47, 0.47):
            add_box(bm, (0.11, 0.05, 1.02), center=(0, sy, 0.50), rot=(0, 0.78, 0), swatch="wood_cedar_lit")

    # 8. Dock / Brook Lantern Post
    def dock_lantern(bm):
        add_box(bm, (0.28, 0.28, 0.35), center=(0, 0, 0.175), swatch="stone_cool")
        add_box(bm, (0.16, 0.16, 2.70), center=(0, 0, 1.50), swatch="wood_crate_dark")
        # Overhang cedar cross-arm & brace
        add_box(bm, (0.12, 0.95, 0.12), center=(0, -0.38, 2.75), swatch="wood_cedar_warm")
        add_ribbon_segment(bm, (0, -0.05, 2.20), (0, -0.58, 2.72), 0.05, 0.05, segments=4, swatch="wood_cedar_warm")
        # Hanging brass lantern housing + warm glowing core
        add_cylinder(bm, 6, 0.18, 0.06, 0.16, center=(0, -0.76, 2.48), swatch="iron_dark")
        add_cylinder(bm, 6, 0.13, 0.15, 0.28, center=(0, -0.76, 2.26), swatch="copper_glow", mat_idx=1)
        add_cylinder(bm, 6, 0.12, 0.16, 0.08, center=(0, -0.76, 2.09), swatch="iron_dark")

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
