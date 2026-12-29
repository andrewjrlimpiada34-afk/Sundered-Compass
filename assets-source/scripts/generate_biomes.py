"""
Modular Blender generator for The Sundered Compass — Biome & Waygate Structures.

Generates:
  watchfire_brazier.glb, mountain_hut.glb, bamboo_pier.glb, lighthouse.glb,
  skiff_boat.glb, underwater_dome.glb, diving_bell.glb, gate_seal.glb,
  waystone_beacon.glb, grand_sanctum_pedestal.glb
Saves source scene to blender-source/biomes.blend.
"""

import math
import bpy
import bmesh

from palette import (
    clear_scene,
    add_box,
    add_cylinder,
    add_icosphere,
    add_prism_roof,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _export_biome_struct(filename, obj_name, fn, grid_pos, use_emissive=False, use_glass=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=True, center_xy=False, use_emissive=use_emissive, use_glass=use_glass)
    path = export_objects_to_glb([obj], "structures", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def generate_all_biomes():
    clear_scene()
    exported = []

    # 1. Mountain Watchfire Brazier (Map 2)
    def watchfire_brazier(bm):
        # Stepped granite plinth
        add_cylinder(bm, 6, 1.05, 0.85, 0.45, center=(0, 0, 0.225), swatch="granite_slate")
        # 3 angled iron tripod legs
        for i in range(3):
            a = i * (math.tau / 3.0)
            add_ribbon_segment(bm, (math.cos(a) * 0.65, math.sin(a) * 0.65, 0.40), (math.cos(a) * 0.35, math.sin(a) * 0.35, 1.45), 0.09, 0.07, segments=4, swatch="iron_dark")
        # Flared oxidized iron fire bowl
        add_cylinder(bm, 8, 0.42, 0.88, 0.48, center=(0, 0, 1.55), swatch="iron_ore")
        add_cylinder(bm, 8, 0.78, 0.82, 0.10, center=(0, 0, 1.80), swatch="iron_dark")
        # Faceted glowing wood & ember flames
        add_icosphere(bm, 1, 0.50, scale=(1.1, 1.1, 0.65), center=(0, 0, 1.88), swatch="ember_orange", mat_idx=1, jitter=0.18, seed=12)
        add_cylinder(bm, 5, 0.34, 0.02, 0.82, center=(0, 0, 2.38), swatch="flame_yellow", mat_idx=1)
        add_cylinder(bm, 5, 0.20, 0.02, 0.56, center=(0.18, -0.10, 2.25), rot=(0.12, 0.15, 0), swatch="ember_orange", mat_idx=1)

    # 2. Alpine Mountain Hut (Map 2)
    def mountain_hut(bm):
        add_box(bm, (4.4, 5.2, 0.65), center=(0, 0, 0.325), swatch="granite_slate")
        add_box(bm, (4.0, 4.8, 2.0), center=(0, 0, 1.65), swatch="mine_timber")
        # Steep A-frame timber roof + thick snow cap
        add_prism_roof(bm, width=4.9, depth=5.6, height=2.9, center=(0, 0, 2.55), swatch="wood_crate_dark")
        add_prism_roof(bm, width=4.96, depth=5.5, height=2.95, center=(0, 0, 2.72), swatch="snow_lit")
        # Timber entry & warm glowing window
        add_box(bm, (1.05, 0.18, 1.75), center=(0, -2.44, 1.50), swatch="wood_cedar_warm")
        add_box(bm, (0.75, 0.16, 0.72), center=(1.25, -2.42, 1.75), swatch="copper_glow", mat_idx=1)
        # Chimney
        add_box(bm, (0.68, 0.68, 1.8), center=(-1.1, 1.2, 4.6), swatch="granite_lit")

    # 3. Bamboo Pier (Map 3 Solis Cay)
    def bamboo_pier(bm):
        # 6 pilings planted deep
        for sx in (-1.35, 1.35):
            for sy in (-2.4, 0.0, 2.4):
                add_cylinder(bm, 6, 0.14, 0.12, 2.6, center=(sx, sy, 1.1), swatch="bamboo_node")
                add_cylinder(bm, 6, 0.155, 0.155, 0.08, center=(sx, sy, 2.25), swatch="rope_hemp")
        # Longitudinal beams
        for sx in (-1.2, 0.0, 1.2):
            add_box(bm, (0.14, 5.6, 0.14), center=(sx, 0, 1.68), swatch="driftwood")
        # 12 individual bamboo deck slats
        for i in range(12):
            y = -2.65 + i * 0.48
            sw = "bamboo_gold" if i % 2 == 0 else "wood_cedar_lit"
            add_cylinder(bm, 6, 0.11, 0.11, 3.05, center=(0, y, 1.82), rot=(0, math.pi / 2, 0), swatch=sw)
        # Side rope rails
        for sx in (-1.35, 1.35):
            add_ribbon_segment(bm, (sx, -2.4, 2.25), (sx, 0.0, 2.15), 0.035, 0.035, segments=4, swatch="rope_hemp")
            add_ribbon_segment(bm, (sx, 0.0, 2.15), (sx, 2.4, 2.25), 0.035, 0.035, segments=4, swatch="rope_hemp")

    # 4. Solis Lighthouse (Map 3)
    def lighthouse(bm):
        # Rocky coastal foundation plinth
        add_cylinder(bm, 8, 3.4, 2.9, 1.4, center=(0, 0, 0.7), swatch="coral_sandstone")
        # Whitewashed octagonal tower with coral-red middle stripe
        add_cylinder(bm, 8, 2.35, 1.95, 3.8, center=(0, 0, 3.3), swatch="stucco_white")
        add_cylinder(bm, 8, 1.95, 1.65, 2.4, center=(0, 0, 6.4), swatch="hibiscus_red")
        add_cylinder(bm, 8, 1.65, 1.40, 2.4, center=(0, 0, 8.8), swatch="stucco_white")
        # Gallery platform & railing posts
        add_cylinder(bm, 8, 2.05, 2.10, 0.28, center=(0, 0, 10.1), swatch="iron_dark")
        for i in range(8):
            a = i * (math.tau / 8.0)
            add_box(bm, (0.09, 0.09, 0.85), center=(math.cos(a) * 1.90, math.sin(a) * 1.90, 10.65), swatch="iron_dark")
        # Glowing Fresnel prism lantern room
        add_cylinder(bm, 8, 1.25, 1.25, 1.85, center=(0, 0, 11.15), swatch="compass_gold", mat_idx=1)
        for i in range(4):
            a = i * (math.tau / 4.0)
            add_box(bm, (0.14, 0.14, 1.90), center=(math.cos(a) * 1.28, math.sin(a) * 1.28, 11.15), swatch="iron_dark")
        # Coral-red faceted dome cap & brass spire
        add_cylinder(bm, 8, 1.55, 0.15, 1.75, center=(0, 0, 12.95), swatch="hibiscus_red")
        add_cylinder(bm, 6, 0.12, 0.03, 0.85, center=(0, 0, 14.2), swatch="brass_bright")
        # Entry door & steps
        add_box(bm, (1.15, 0.35, 2.0), center=(0, -2.25, 2.35), swatch="driftwood")

    # 5. Wooden Sailing Skiff Boat (Maps 3 & 5)
    def skiff_boat(bm):
        # Tapered faceted wooden boat hull (bow at -Y, stern at +Y)
        add_box(bm, (1.65, 3.6, 0.62), center=(0, 0.1, 0.38), swatch="driftwood", taper_top=1.18)
        # Pointed bow prow
        add_cylinder(bm, 4, 0.92, 0.12, 1.45, center=(0, -2.15, 0.48), rot=(math.pi / 2, 0, math.pi / 4), swatch="wood_cedar_warm")
        # Gunwale trim rails
        for sx in (-0.90, 0.90):
            add_box(bm, (0.12, 3.8, 0.14), center=(sx, 0.0, 0.72), swatch="wood_crate_dark")
        # Transverse plank benches
        for sy in (-0.85, 0.35, 1.35):
            add_box(bm, (1.65, 0.36, 0.08), center=(0, sy, 0.56), swatch="wood_cedar_lit")
        # Cedar mast & triangular coral-red lateen sail
        add_cylinder(bm, 6, 0.085, 0.055, 3.6, center=(0, -0.35, 2.15), swatch="wood_cedar_warm")
        add_box(bm, (0.06, 2.15, 2.35), center=(0.06, 0.45, 2.45), rot=(0.18, 0, 0.08), swatch="hibiscus_red", taper_top=0.18)
        # Rudder at stern
        add_box(bm, (0.08, 0.55, 0.82), center=(0, 2.15, 0.38), swatch="wood_crate_dark")

    # 6. Underwater Glass Habitat Dome (Map 4)
    def underwater_dome(bm):
        # Heavy limestone & oxidized bronze ring base
        add_cylinder(bm, 10, 4.6, 4.3, 1.0, center=(0, 0, 0.5), swatch="ruin_teal")
        add_cylinder(bm, 10, 4.35, 4.15, 0.45, center=(0, 0, 1.22), swatch="bronze_diving")
        # Geodesic translucent cyan glass dome (mat_idx=2 glass)
        add_icosphere(bm, 1, 3.85, scale=(1.0, 1.0, 0.82), center=(0, 0, 1.35), swatch="glass_cyan", mat_idx=2)
        # Bronze structural rib arches framing the glass dome
        for i in range(6):
            a = i * (math.tau / 6.0)
            p0 = (math.cos(a) * 4.0, math.sin(a) * 4.0, 1.35)
            p1 = (math.cos(a) * 2.5, math.sin(a) * 2.5, 3.55)
            p2 = (0.0, 0.0, 4.55)
            add_ribbon_segment(bm, p0, p1, 0.14, 0.12, segments=4, swatch="bronze_lit")
            add_ribbon_segment(bm, p1, p2, 0.12, 0.10, segments=4, swatch="bronze_lit")
        # Glowing cyan crown beacon & airlock tunnel
        add_cylinder(bm, 8, 0.65, 0.45, 0.45, center=(0, 0, 4.65), swatch="biolum_cyan", mat_idx=1)
        add_cylinder(bm, 8, 1.15, 1.15, 2.2, center=(0, -4.4, 1.35), rot=(math.pi / 2, 0, 0), swatch="bronze_diving")
        add_cylinder(bm, 8, 0.90, 0.90, 0.25, center=(0, -5.52, 1.35), rot=(math.pi / 2, 0, 0), swatch="biolum_cyan", mat_idx=1)

    # 7. Abyssal Diving Bell (Maps 3 & 4)
    def diving_bell(bm):
        # Heavy bronze weighted skirt & faceted diving chamber
        add_cylinder(bm, 8, 1.75, 1.55, 0.55, center=(0, 0, 0.275), swatch="iron_dark")
        add_cylinder(bm, 8, 1.52, 1.28, 2.35, center=(0, 0, 1.72), swatch="bronze_diving")
        add_icosphere(bm, 1, 1.26, scale=(1.0, 1.0, 0.62), center=(0, 0, 2.95), swatch="bronze_lit")
        # Top brass hoist shackle ring
        add_cylinder(bm, 6, 0.34, 0.34, 0.18, center=(0, 0, 3.85), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
        # 4 porthole glass windows around hull
        for i in range(4):
            a = i * (math.tau / 4.0)
            px, py = math.cos(a) * 1.40, math.sin(a) * 1.40
            rot = (math.pi / 2, 0, a - math.pi / 2)
            add_cylinder(bm, 8, 0.44, 0.44, 0.18, center=(px, py, 1.85), rot=rot, swatch="brass_bright")
            add_cylinder(bm, 8, 0.33, 0.33, 0.22, center=(px, py, 1.85), rot=rot, swatch="glass_cyan", mat_idx=2)
        # Side O2 cylinder tanks
        for sx in (-1.58, 1.58):
            add_cylinder(bm, 7, 0.24, 0.24, 1.55, center=(sx, 0.35, 1.65), swatch="copper_glow")

    # 8. Waygate Seal Arch (All 5 Regions!)
    def gate_seal(bm):
        # Stepped ancient stone plinth
        add_box(bm, (6.4, 2.6, 0.65), center=(0, 0, 0.325), swatch="monolith_ivory")
        add_box(bm, (5.6, 2.1, 0.45), center=(0, 0, 0.85), swatch="marble_cool")
        # Twin monumental faceted arch pillars
        for sx in (-2.25, 2.25):
            add_box(bm, (1.15, 1.25, 4.8), center=(sx, 0, 3.45), swatch="monolith_ivory", taper_top=0.82)
            add_box(bm, (1.35, 1.45, 0.45), center=(sx, 0, 1.25), swatch="marble_cool")
        # Angled monolithic arch crown
        add_ribbon_segment(bm, (-2.25, 0, 5.65), (-1.10, 0, 6.85), 0.56, 0.50, segments=4, swatch="monolith_ivory")
        add_ribbon_segment(bm, (2.25, 0, 5.65), (1.10, 0, 6.85), 0.56, 0.50, segments=4, swatch="monolith_ivory")
        add_box(bm, (2.45, 1.15, 0.92), center=(0, 0, 7.05), swatch="marble_cool", taper_top=0.76)
        # 5 glowing Cardinal Seal sockets inset across arch crown
        for sx, sz in ((-1.9, 4.4), (-1.1, 6.2), (0.0, 7.1), (1.1, 6.2), (1.9, 4.4)):
            add_icosphere(bm, 0, 0.26, center=(sx, -0.55, sz), swatch="compass_gold", mat_idx=1)
        # Floating glowing Drift/Harmonic crystal core inside arch
        add_icosphere(bm, 0, 0.62, scale=(0.8, 0.5, 1.55), center=(0, 0, 4.05), swatch="harmonic_cyan", mat_idx=1)

    # 9. Waystone Beacon (Fast-travel & Compass Pulse milestone)
    def waystone_beacon(bm):
        add_cylinder(bm, 6, 0.95, 0.78, 0.42, center=(0, 0, 0.21), swatch="marble_cool")
        add_cylinder(bm, 4, 0.56, 0.34, 2.65, center=(0, 0, 1.72), rot=(0, 0, math.pi / 4), swatch="monolith_ivory")
        # Inset glowing compass ring band
        add_cylinder(bm, 4, 0.48, 0.46, 0.24, center=(0, 0, 1.85), rot=(0, 0, math.pi / 4), swatch="harmonic_cyan", mat_idx=1)
        # Floating golden octahedron capstone
        add_icosphere(bm, 0, 0.38, scale=(0.85, 0.85, 1.45), center=(0, 0, 3.65), swatch="compass_gold", mat_idx=1)

    # 10. Grand Sanctum Pedestal (Map 5 Convergence Spire finale)
    def grand_sanctum_pedestal(bm):
        # Three-tier octagonal Convergence dais
        add_cylinder(bm, 8, 3.8, 3.6, 0.45, center=(0, 0, 0.225), swatch="basalt_cliff")
        add_cylinder(bm, 8, 3.0, 2.8, 0.45, center=(0, 0, 0.675), swatch="marble_cool")
        add_cylinder(bm, 8, 2.2, 2.0, 0.45, center=(0, 0, 1.125), swatch="monolith_ivory")
        # Central carved Compass altar column
        add_cylinder(bm, 8, 0.95, 0.72, 1.55, center=(0, 0, 2.10), swatch="monolith_ivory")
        add_cylinder(bm, 8, 1.12, 1.18, 0.24, center=(0, 0, 2.95), swatch="brass_bright")
        # 5 Cardinal Seal Socket Pillars around the dais
        seal_swatches = ["sand_peach", "larch_gold", "lagoon_aqua", "biolum_cyan", "compass_gold"]
        for i in range(5):
            a = i * (math.tau / 5.0) - math.pi / 2
            px, py = math.cos(a) * 2.45, math.sin(a) * 2.45
            add_cylinder(bm, 6, 0.32, 0.24, 1.35, center=(px, py, 1.35), swatch="marble_cool")
            add_icosphere(bm, 0, 0.24, scale=(0.9, 0.9, 1.3), center=(px, py, 2.25), swatch=seal_swatches[i], mat_idx=1)
        # Floating Grand Compass Star above central pedestal
        add_cylinder(bm, 8, 0.95, 0.95, 0.10, center=(0, 0, 3.85), rot=(0.4, 0, 0), swatch="compass_gold", mat_idx=1)
        add_icosphere(bm, 0, 0.45, scale=(1.0, 1.0, 1.4), center=(0, 0, 3.85), swatch="harmonic_cyan", mat_idx=1)

    exported.append(_export_biome_struct("watchfire_brazier.glb", "WatchfireBrazier", watchfire_brazier, (0, 0), use_emissive=True))
    exported.append(_export_biome_struct("mountain_hut.glb", "MountainHut", mountain_hut, (6, 0), use_emissive=True))
    exported.append(_export_biome_struct("bamboo_pier.glb", "BambooPier", bamboo_pier, (14, 0)))
    exported.append(_export_biome_struct("lighthouse.glb", "Lighthouse", lighthouse, (22, 0), use_emissive=True))
    exported.append(_export_biome_struct("skiff_boat.glb", "SkiffBoat", skiff_boat, (30, 0)))
    exported.append(_export_biome_struct("underwater_dome.glb", "UnderwaterDome", underwater_dome, (0, 14), use_emissive=True, use_glass=True))
    exported.append(_export_biome_struct("diving_bell.glb", "DivingBell", diving_bell, (12, 14), use_glass=True))
    exported.append(_export_biome_struct("gate_seal.glb", "GateSeal", gate_seal, (20, 14), use_emissive=True))
    exported.append(_export_biome_struct("waystone_beacon.glb", "WaystoneBeacon", waystone_beacon, (28, 14), use_emissive=True))
    exported.append(_export_biome_struct("grand_sanctum_pedestal.glb", "GrandSanctumPedestal", grand_sanctum_pedestal, (36, 14), use_emissive=True))

    save_blend_file("biomes")
    return exported


if __name__ == "__main__":
    generate_all_biomes()
