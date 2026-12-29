"""
Modular Blender generator for The Sundered Compass — Wildlife (16 Creatures).

Generates all 16 requested low-poly flat-shaded creatures within 200-700 tris:
  sheepdog, fox, chicken, gull, pack_mule, mountain_ram, eagle, snow_hare,
  macaque, reef_crab, sea_turtle, whale_calf, jellyfish, giant_clam,
  anglerfish, manta_ray
Saves source scene to blender-source/wildlife.blend.
"""

import math
import bpy
import bmesh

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


def _export_creature(filename, obj_name, fn, grid_pos, ground=True, use_emissive=False, use_glass=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=ground, center_xy=True, use_emissive=use_emissive, use_glass=use_glass)
    path = export_objects_to_glb([obj], "wildlife", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def _add_four_legs(bm, xs, ys, height, r_top, r_bot, swatch):
    for sx in xs:
        for sy in ys:
            add_cylinder(bm, 5, r_bot, r_top, height, center=(sx, sy, height * 0.5), swatch=swatch)


def generate_all_wildlife():
    clear_scene()
    exported = []

    # 1. Sheepdog
    def sheepdog(bm):
        add_box(bm, (0.44, 0.86, 0.42), center=(0, 0.02, 0.54), swatch="fur_cream")
        add_box(bm, (0.46, 0.46, 0.44), center=(0, -0.20, 0.57), swatch="fur_charcoal")
        add_icosphere(bm, 1, 0.22, scale=(0.95, 1.05, 0.95), center=(0, -0.52, 0.78), swatch="fur_cream")
        add_box(bm, (0.16, 0.22, 0.14), center=(0, -0.72, 0.74), swatch="fur_cream", taper_top=0.75)
        add_box(bm, (0.07, 0.06, 0.05), center=(0, -0.83, 0.76), swatch="shadow_navy")
        # Red shepherd scarf collar + faceted eyes
        add_cylinder(bm, 6, 0.20, 0.18, 0.08, center=(0, -0.44, 0.66), rot=(0.45, 0, 0), swatch="flannel_coral")
        for sx in (-0.09, 0.09):
            add_box(bm, (0.04, 0.04, 0.04), center=(sx, -0.68, 0.83), swatch="shadow_navy")
        for sx in (-0.18, 0.18):
            add_box(bm, (0.08, 0.14, 0.22), center=(sx, -0.48, 0.78), rot=(0, sx * 1.4, 0), swatch="fur_charcoal")
        add_ribbon_segment(bm, (0, 0.44, 0.64), (0, 0.68, 0.92), 0.07, 0.04, segments=5, swatch="fur_cream")
        _add_four_legs(bm, (-0.15, 0.15), (-0.30, 0.30), 0.42, 0.07, 0.055, "fur_cream")

    # 2. Fox
    def fox(bm):
        add_box(bm, (0.30, 0.74, 0.28), center=(0, 0.04, 0.42), swatch="fox_orange", taper_top=0.9)
        add_box(bm, (0.26, 0.28, 0.26), center=(0, -0.24, 0.42), swatch="fur_cream")
        add_icosphere(bm, 1, 0.17, scale=(1.0, 1.05, 0.9), center=(0, -0.44, 0.58), swatch="fox_orange")
        add_cylinder(bm, 4, 0.11, 0.025, 0.24, center=(0, -0.62, 0.54), rot=(-math.pi / 2, 0, math.pi / 4), swatch="fox_orange")
        for sx in (-0.10, 0.10):
            add_cylinder(bm, 4, 0.07, 0.01, 0.18, center=(sx, -0.40, 0.76), rot=(0, sx * 0.4, 0), swatch="fox_orange")
        # Bushy white-tipped tail
        add_ribbon_segment(bm, (0, 0.40, 0.46), (0, 0.74, 0.54), 0.08, 0.13, segments=5, swatch="fox_orange")
        add_ribbon_segment(bm, (0, 0.74, 0.54), (0, 0.98, 0.52), 0.12, 0.03, segments=5, swatch="fur_cream")
        _add_four_legs(bm, (-0.11, 0.11), (-0.26, 0.26), 0.34, 0.05, 0.035, "fur_charcoal")

    # 3. Chicken
    def chicken(bm):
        add_icosphere(bm, 1, 0.22, scale=(0.85, 1.15, 0.92), center=(0, 0.02, 0.34), swatch="pure_white")
        add_icosphere(bm, 1, 0.12, center=(0, -0.22, 0.52), swatch="pure_white")
        # Folded side wings, wattle, eyes, comb, beak & layered tail feathers
        for sx in (-1.0, 1.0):
            add_box(bm, (0.06, 0.28, 0.18), center=(sx * 0.20, 0.04, 0.35), rot=(0.1, sx * 0.18, 0), swatch="fur_cream", taper_top=0.7)
            add_box(bm, (0.03, 0.03, 0.03), center=(sx * 0.08, -0.29, 0.55), swatch="shadow_navy")
        add_box(bm, (0.04, 0.14, 0.09), center=(0, -0.22, 0.65), swatch="crab_scarlet")
        add_box(bm, (0.05, 0.06, 0.07), center=(0, -0.31, 0.44), swatch="crab_scarlet")
        add_cylinder(bm, 4, 0.05, 0.01, 0.12, center=(0, -0.35, 0.51), rot=(-math.pi / 2, 0, 0), swatch="beak_gold")
        for sx in (-0.06, 0.0, 0.06):
            add_box(bm, (0.07, 0.16, 0.24), center=(sx, 0.26, 0.46), rot=(0.45, sx * 2.0, 0), swatch="sand_tan", taper_top=0.4)
        for sx in (-0.07, 0.07):
            add_cylinder(bm, 5, 0.018, 0.018, 0.18, center=(sx, 0, 0.09), swatch="beak_gold")
            add_box(bm, (0.07, 0.11, 0.02), center=(sx, -0.03, 0.01), swatch="beak_gold")

    # 4. Coastal Gull
    def gull(bm):
        add_icosphere(bm, 1, 0.16, scale=(0.85, 1.45, 0.80), center=(0, 0.0, 0.34), swatch="pure_white")
        add_icosphere(bm, 1, 0.10, center=(0, -0.24, 0.44), swatch="pure_white")
        add_cylinder(bm, 5, 0.04, 0.01, 0.14, center=(0, -0.36, 0.43), rot=(-math.pi / 2, 0, 0), swatch="beak_gold")
        # Spread angled low-poly wings with feathered tips + eyes
        for sx in (-1.0, 1.0):
            add_box(bm, (0.03, 0.03, 0.03), center=(sx * 0.07, -0.29, 0.46), swatch="shadow_navy")
            add_box(bm, (0.48, 0.22, 0.045), center=(sx * 0.32, 0.0, 0.42), rot=(0, -sx * 0.24, 0), swatch="pure_white")
            add_box(bm, (0.34, 0.16, 0.038), center=(sx * 0.68, 0.04, 0.40), rot=(0, sx * 0.18, -sx * 0.14), swatch="granite_slate", taper_top=0.5)
            add_box(bm, (0.18, 0.08, 0.028), center=(sx * 0.88, 0.08, 0.36), rot=(0, sx * 0.24, -sx * 0.25), swatch="fur_charcoal", taper_top=0.3)
        for sx in (-0.07, 0.0, 0.07):
            add_box(bm, (0.08, 0.22, 0.035), center=(sx, 0.27, 0.34), rot=(0.08, 0, sx * 1.5), swatch="granite_slate")
        for sx in (-0.06, 0.06):
            add_cylinder(bm, 5, 0.016, 0.016, 0.22, center=(sx, 0.0, 0.11), swatch="beak_gold")
            add_box(bm, (0.06, 0.10, 0.02), center=(sx, -0.02, 0.01), swatch="beak_gold")

    # 5. Pack Mule
    def pack_mule(bm):
        add_box(bm, (0.62, 1.38, 0.62), center=(0, 0.0, 1.05), swatch="fur_taupe")
        add_ribbon_segment(bm, (0, -0.58, 1.18), (0, -0.92, 1.56), 0.22, 0.15, segments=6, swatch="fur_taupe")
        add_box(bm, (0.28, 0.48, 0.28), center=(0, -1.08, 1.52), rot=(0.35, 0, 0), swatch="fur_taupe", taper_top=0.8)
        add_box(bm, (0.24, 0.16, 0.20), center=(0, -1.28, 1.44), swatch="fur_cream")
        # Long mule ears
        for sx in (-0.12, 0.12):
            add_box(bm, (0.07, 0.09, 0.36), center=(sx, -0.92, 1.82), rot=(-0.2, sx * 0.35, 0), swatch="fur_taupe", taper_top=0.4)
        # Twin wooden/leather saddlebags
        for sx in (-0.42, 0.42):
            add_box(bm, (0.24, 0.68, 0.48), center=(sx, 0.04, 1.10), swatch="wood_cedar_warm")
        add_box(bm, (0.72, 0.72, 0.12), center=(0, 0.04, 1.40), swatch="flannel_coral")
        add_ribbon_segment(bm, (0, 0.68, 1.20), (0, 0.88, 0.78), 0.06, 0.04, segments=4, swatch="fur_charcoal")
        _add_four_legs(bm, (-0.22, 0.22), (-0.50, 0.50), 0.80, 0.09, 0.065, "fur_taupe")

    # 6. Mountain Ram
    def mountain_ram(bm):
        add_icosphere(bm, 1, 0.44, scale=(0.82, 1.35, 0.92), center=(0, 0.0, 0.86), swatch="snow_lit")
        add_ribbon_segment(bm, (0, -0.45, 0.96), (0, -0.74, 1.24), 0.19, 0.15, segments=6, swatch="fur_taupe")
        add_box(bm, (0.26, 0.38, 0.26), center=(0, -0.86, 1.22), rot=(0.25, 0, 0), swatch="fur_taupe", taper_top=0.75)
        # Curled faceted ram horns
        for sx in (-1.0, 1.0):
            p0 = (sx * 0.12, -0.78, 1.36)
            p1 = (sx * 0.32, -0.68, 1.48)
            p2 = (sx * 0.38, -0.82, 1.24)
            p3 = (sx * 0.28, -0.96, 1.22)
            add_ribbon_segment(bm, p0, p1, 0.085, 0.07, segments=5, swatch="clay_ochre")
            add_ribbon_segment(bm, p1, p2, 0.07, 0.055, segments=5, swatch="clay_ochre")
            add_ribbon_segment(bm, p2, p3, 0.055, 0.03, segments=5, swatch="wood_cedar_lit")
        _add_four_legs(bm, (-0.18, 0.18), (-0.38, 0.38), 0.62, 0.075, 0.05, "fur_charcoal")

    # 7. Alpine Eagle
    def eagle(bm):
        add_icosphere(bm, 1, 0.24, scale=(0.85, 1.45, 0.88), center=(0, 0, 0.55), swatch="leather_brown")
        add_icosphere(bm, 1, 0.14, center=(0, -0.34, 0.68), swatch="snow_lit")
        add_cylinder(bm, 5, 0.06, 0.015, 0.18, center=(0, -0.48, 0.66), rot=(-1.75, 0, 0), swatch="beak_gold")
        # Broad soaring eagle wings with layered pinion tips + eyes + talons
        for sx in (-1.0, 1.0):
            add_box(bm, (0.035, 0.035, 0.035), center=(sx * 0.09, -0.41, 0.71), swatch="shadow_navy")
            add_box(bm, (0.72, 0.36, 0.06), center=(sx * 0.46, 0.0, 0.64), rot=(0, -sx * 0.18, 0), swatch="leather_brown")
            add_box(bm, (0.58, 0.28, 0.05), center=(sx * 1.04, 0.08, 0.68), rot=(0, -sx * 0.06, -sx * 0.16), swatch="leather_dark", taper_top=0.45)
            add_box(bm, (0.28, 0.10, 0.035), center=(sx * 1.38, 0.14, 0.68), rot=(0, 0, -sx * 0.24), swatch="leather_dark", taper_top=0.3)
        for sx in (-0.11, 0.0, 0.11):
            add_box(bm, (0.14, 0.38, 0.045), center=(sx, 0.42, 0.52), rot=(0.06, 0, sx * 1.4), swatch="snow_lit", taper_top=1.2)
        for sx in (-0.09, 0.09):
            add_cylinder(bm, 5, 0.025, 0.025, 0.36, center=(sx, 0, 0.18), swatch="beak_gold")
            add_box(bm, (0.09, 0.14, 0.03), center=(sx, -0.04, 0.015), swatch="beak_gold")

    # 8. Snow Hare
    def snow_hare(bm):
        add_icosphere(bm, 1, 0.20, scale=(0.85, 1.25, 0.92), center=(0, 0.05, 0.24), swatch="snow_lit")
        add_icosphere(bm, 1, 0.13, center=(0, -0.20, 0.38), swatch="snow_lit")
        add_box(bm, (0.05, 0.04, 0.04), center=(0, -0.33, 0.37), swatch="coral_salmon")
        for sx in (-0.06, 0.06):
            add_box(bm, (0.032, 0.032, 0.032), center=(sx * 1.3, -0.28, 0.42), swatch="shadow_navy")
            add_box(bm, (0.055, 0.07, 0.28), center=(sx, -0.17, 0.58), rot=(-0.2, sx * 0.3, 0), swatch="snow_lit", taper_top=0.55)
            add_box(bm, (0.04, 0.05, 0.07), center=(sx * 1.15, -0.14, 0.72), swatch="fur_charcoal")
        add_icosphere(bm, 1, 0.085, center=(0, 0.30, 0.20), swatch="pure_white")
        for sx in (-0.11, 0.11):
            add_icosphere(bm, 1, 0.10, scale=(0.8, 1.1, 0.95), center=(sx * 1.15, 0.10, 0.16), swatch="snow_lit")
            add_box(bm, (0.08, 0.22, 0.07), center=(sx, 0.08, 0.05), swatch="snow_shadow")
            add_box(bm, (0.06, 0.12, 0.08), center=(sx * 0.8, -0.16, 0.06), swatch="snow_shadow")

    # 9. Island Macaque
    def macaque(bm):
        add_box(bm, (0.28, 0.26, 0.42), center=(0, 0.0, 0.42), rot=(0.2, 0, 0), swatch="fur_taupe")
        add_icosphere(bm, 1, 0.16, center=(0, -0.06, 0.72), swatch="fur_taupe")
        add_icosphere(bm, 0, 0.11, scale=(1.0, 0.85, 0.85), center=(0, -0.16, 0.70), swatch="skin_tan")
        for sx in (-0.15, 0.15):
            add_icosphere(bm, 0, 0.06, center=(sx, -0.04, 0.73), swatch="skin_tan")
            add_cylinder(bm, 5, 0.045, 0.055, 0.36, center=(sx * 1.1, -0.08, 0.36), rot=(0.35, 0, 0), swatch="fur_taupe")
            add_cylinder(bm, 5, 0.05, 0.06, 0.26, center=(sx * 0.75, 0.04, 0.14), swatch="fur_taupe")
        # Curled tail
        add_ribbon_segment(bm, (0, 0.12, 0.28), (0, 0.42, 0.44), 0.038, 0.032, segments=5, swatch="fur_taupe")
        add_ribbon_segment(bm, (0, 0.42, 0.44), (0, 0.36, 0.68), 0.032, 0.025, segments=5, swatch="fur_taupe")

    # 10. Reef Crab
    def reef_crab(bm):
        add_icosphere(bm, 1, 0.28, scale=(1.35, 1.0, 0.52), center=(0, 0, 0.24), swatch="crab_scarlet")
        for sx in (-0.10, 0.10):
            add_cylinder(bm, 4, 0.022, 0.022, 0.12, center=(sx, -0.22, 0.36), swatch="crab_scarlet")
            add_icosphere(bm, 0, 0.035, center=(sx, -0.22, 0.44), swatch="shadow_navy")
        # Raised twin pincer arms
        for sx, sc in ((-1.0, 1.15), (1.0, 0.92)):
            add_ribbon_segment(bm, (sx * 0.26, -0.14, 0.24), (sx * 0.44, -0.34, 0.38), 0.05, 0.06, segments=4, swatch="crab_scarlet")
            add_icosphere(bm, 0, 0.12 * sc, scale=(0.8, 1.35, 0.8), center=(sx * 0.46, -0.46, 0.44), swatch="hibiscus_red")
        # 6 angled crab legs
        for sx in (-1.0, 1.0):
            for idx, sy in enumerate((-0.06, 0.08, 0.22)):
                p0 = (sx * 0.30, sy, 0.22)
                p1 = (sx * 0.52, sy + 0.05, 0.26)
                p2 = (sx * 0.64, sy + 0.08, 0.02)
                add_ribbon_segment(bm, p0, p1, 0.032, 0.028, segments=4, swatch="coral_sandstone")
                add_ribbon_segment(bm, p1, p2, 0.028, 0.016, segments=4, swatch="coral_sandstone")

    # 11. Sea Turtle
    def sea_turtle(bm):
        # Domed low-poly green carapace with hexagonal scute ridge & cream plastron
        add_icosphere(bm, 1, 0.55, scale=(0.95, 1.25, 0.52), center=(0, 0, 0.28), swatch="turtle_shell", top_swatch="seagrape_green", bottom_swatch="sand_biscuit")
        add_cylinder(bm, 8, 0.54, 0.48, 0.11, center=(0, 0, 0.14), swatch="sand_biscuit")
        for sy in (-0.28, 0.0, 0.28):
            add_cylinder(bm, 6, 0.22, 0.16, 0.08, center=(0, sy, 0.52), swatch="palm_lime")
        # Turtle head + eyes + small tail
        add_icosphere(bm, 1, 0.16, scale=(0.85, 1.2, 0.85), center=(0, -0.74, 0.26), swatch="palm_lime")
        add_cylinder(bm, 4, 0.07, 0.02, 0.22, center=(0, 0.74, 0.18), rot=(math.pi / 2, 0, 0), swatch="seagrape_green")
        # Wide swept segmented front paddles + rear flippers
        for sx in (-1.0, 1.0):
            add_box(bm, (0.04, 0.04, 0.04), center=(sx * 0.10, -0.86, 0.30), swatch="shadow_navy")
            add_box(bm, (0.45, 0.26, 0.06), center=(sx * 0.56, -0.24, 0.20), rot=(0, 0, -sx * 0.30), swatch="seagrape_green")
            add_box(bm, (0.42, 0.19, 0.05), center=(sx * 0.90, -0.34, 0.19), rot=(0, 0, -sx * 0.52), swatch="palm_lime", taper_top=0.5)
            add_box(bm, (0.34, 0.20, 0.05), center=(sx * 0.38, 0.60, 0.16), rot=(0, 0, sx * 0.45), swatch="seagrape_green", taper_top=0.55)

    # 12. Whale Calf
    def whale_calf(bm):
        # Streamlined faceted blue-indigo body & pale grooved belly
        add_icosphere(bm, 1, 0.78, scale=(0.95, 2.05, 0.88), center=(0, -0.2, 0.72), swatch="whale_blue", bottom_swatch="whale_belly")
        add_icosphere(bm, 1, 0.56, scale=(0.92, 1.45, 0.42), center=(0, -0.38, 0.34), swatch="whale_belly")
        add_ribbon_segment(bm, (0, 1.15, 0.72), (0, 1.85, 0.76), 0.46, 0.28, segments=7, swatch="whale_blue")
        add_ribbon_segment(bm, (0, 1.85, 0.76), (0, 2.45, 0.78), 0.28, 0.14, segments=6, swatch="pelagic_indigo")
        # Broad fluke tail, eyes, blowhole crest & pectoral fins
        for sx in (-1.0, 1.0):
            add_box(bm, (0.09, 0.09, 0.09), center=(sx * 0.68, -1.05, 0.76), swatch="shadow_navy")
            add_box(bm, (0.95, 0.46, 0.09), center=(sx * 0.45, 2.58, 0.78), rot=(0, 0, -sx * 0.32), swatch="pelagic_indigo", taper_top=0.5)
            add_box(bm, (0.58, 0.36, 0.08), center=(sx * 0.76, -0.32, 0.48), rot=(0, sx * 0.22, -sx * 0.30), swatch="whale_blue")
            add_box(bm, (0.48, 0.24, 0.06), center=(sx * 1.18, -0.46, 0.42), rot=(0, sx * 0.28, -sx * 0.48), swatch="whale_belly", taper_top=0.45)
        add_box(bm, (0.09, 0.36, 0.28), center=(0, 0.62, 1.38), rot=(-0.3, 0, 0), swatch="pelagic_indigo", taper_top=0.3)

    # 13. Glowing Abyssal Jellyfish
    def jellyfish(bm):
        # Translucent glowing dome bell + bright cyan inner core
        add_icosphere(bm, 1, 0.56, scale=(1.0, 1.0, 0.72), center=(0, 0, 1.35), swatch="anemone_violet", top_swatch="biolum_cyan", mat_idx=2)
        add_icosphere(bm, 1, 0.30, scale=(1.0, 1.0, 0.65), center=(0, 0, 1.32), swatch="biolum_cyan", mat_idx=1)
        # 6 hanging wavy bioluminescent tentacles
        for i in range(6):
            a = i * (math.tau / 6.0)
            r = 0.26
            p0 = (math.cos(a) * r, math.sin(a) * r, 1.08)
            p1 = (math.cos(a) * (r + 0.08), math.sin(a) * (r + 0.08), 0.55)
            p2 = (math.cos(a) * (r - 0.05), math.sin(a) * (r - 0.05), 0.05)
            sw = "biolum_cyan" if i % 2 == 0 else "anemone_violet"
            add_ribbon_segment(bm, p0, p1, 0.04, 0.03, segments=4, swatch=sw, mat_idx=1)
            add_ribbon_segment(bm, p1, p2, 0.03, 0.014, segments=4, swatch=sw, mat_idx=1)

    # 14. Giant Seabed Clam (corrugated hinged shells + luminous pearl!)
    def giant_clam(bm):
        # Lower & upper fluted shell halves with radial ridge ribs
        add_icosphere(bm, 1, 0.78, scale=(1.25, 1.0, 0.42), center=(0, 0, 0.28), swatch="clam_lavender", bottom_swatch="silt_limestone")
        add_icosphere(bm, 1, 0.76, scale=(1.22, 0.96, 0.36), center=(0, 0.38, 0.86), rot=(-0.92, 0, 0), swatch="clam_lavender", top_swatch="silt_limestone")
        for i in range(5):
            a = -0.9 + i * 0.45
            add_box(bm, (0.14, 0.92, 0.14), center=(math.sin(a) * 0.56, -math.cos(a) * 0.36, 0.24), rot=(0, 0, -a), swatch="silt_limestone", taper_top=0.65)
            add_box(bm, (0.13, 0.86, 0.12), center=(math.sin(a) * 0.54, 0.44 - math.cos(a) * 0.22, 0.96), rot=(-0.92, 0, -a), swatch="silt_limestone", taper_top=0.65)
        # Inner mantle cushion & glowing luminous pearl
        add_cylinder(bm, 8, 0.58, 0.52, 0.14, center=(0, -0.02, 0.44), swatch="anemone_violet")
        add_icosphere(bm, 1, 0.22, center=(0, -0.05, 0.62), swatch="pearl_cream", mat_idx=1)

    # 15. Deep-Trench Anglerfish
    def anglerfish(bm):
        add_icosphere(bm, 1, 0.48, scale=(0.95, 1.25, 1.05), center=(0, -0.05, 0.54), swatch="manta_navy")
        # Big jutting lower jaw + pale jagged teeth + glowing eyes
        add_box(bm, (0.62, 0.44, 0.20), center=(0, -0.52, 0.36), rot=(-0.25, 0, 0), swatch="abyss_trench")
        for sx in (-0.22, -0.07, 0.07, 0.22):
            add_cylinder(bm, 4, 0.035, 0.005, 0.14, center=(sx, -0.68, 0.46), swatch="pure_white")
        for sx in (-0.30, 0.30):
            add_icosphere(bm, 0, 0.065, center=(sx, -0.44, 0.68), swatch="lantern_amber", mat_idx=1)
        # Spiky dorsal spines
        for sy, h in ((-0.05, 0.24), (0.18, 0.28), (0.40, 0.22)):
            add_cylinder(bm, 4, 0.05, 0.01, h, center=(0, sy, 1.02), rot=(0.35, 0, 0), swatch="basalt_trench")
        # Glowing amber lantern stalk (illicium) arching over brow
        add_ribbon_segment(bm, (0, -0.32, 0.88), (0, -0.64, 1.14), 0.03, 0.02, segments=4, swatch="basalt_trench")
        add_ribbon_segment(bm, (0, -0.64, 1.14), (0, -0.84, 0.88), 0.02, 0.015, segments=4, swatch="basalt_trench")
        add_icosphere(bm, 1, 0.11, center=(0, -0.86, 0.82), swatch="lantern_amber", mat_idx=1)
        # Side fins & spiky tail fin
        for sx in (-1.0, 1.0):
            add_box(bm, (0.32, 0.22, 0.04), center=(sx * 0.52, 0.0, 0.46), rot=(0, 0, -sx * 0.4), swatch="basalt_trench")
        add_box(bm, (0.06, 0.44, 0.52), center=(0, 0.70, 0.54), swatch="basalt_trench", taper_top=1.35)

    # 16. Abyssal Manta Ray
    def manta_ray(bm):
        # Diamond-winged gliding body with sculpted dorsal ridge & gill vents
        add_icosphere(bm, 1, 0.55, scale=(1.2, 1.35, 0.28), center=(0, 0, 0.32), swatch="manta_navy", bottom_swatch="whale_belly")
        add_box(bm, (0.20, 0.72, 0.14), center=(0, 0.12, 0.45), swatch="pelagic_indigo", taper_top=0.4)
        for sx in (-1.0, 1.0):
            add_box(bm, (0.85, 0.84, 0.09), center=(sx * 0.72, 0.06, 0.34), rot=(0, -sx * 0.08, -sx * 0.30), swatch="manta_navy")
            add_box(bm, (0.68, 0.54, 0.06), center=(sx * 1.34, 0.22, 0.40), rot=(0, -sx * 0.16, -sx * 0.48), swatch="pelagic_indigo", taper_top=0.45)
            # Glowing bioluminescent migration stripes along wingtips (Quest q04_05!)
            add_box(bm, (0.68, 0.14, 0.095), center=(sx * 1.12, 0.12, 0.38), rot=(0, -sx * 0.12, -sx * 0.38), swatch="biolum_cyan", mat_idx=1)
            add_box(bm, (0.38, 0.09, 0.08), center=(sx * 1.48, 0.28, 0.43), rot=(0, -sx * 0.16, -sx * 0.48), swatch="biolum_cyan", mat_idx=1)
            # Cephalic horn lobes & eyes
            add_box(bm, (0.12, 0.42, 0.08), center=(sx * 0.28, -0.82, 0.30), swatch="pelagic_indigo")
            add_icosphere(bm, 0, 0.055, center=(sx * 0.34, -0.62, 0.36), swatch="biolum_cyan", mat_idx=1)
        # Segmented whip tail
        add_ribbon_segment(bm, (0, 0.65, 0.30), (0, 1.45, 0.27), 0.07, 0.04, segments=5, swatch="abyss_trench")
        add_ribbon_segment(bm, (0, 1.45, 0.27), (0, 2.25, 0.24), 0.04, 0.015, segments=4, swatch="abyss_trench")

    specs = [
        ("wildlife_sheepdog.glb", "WildlifeSheepdog", sheepdog, (0, 0), True, False, False),
        ("wildlife_fox.glb", "WildlifeFox", fox, (3, 0), True, False, False),
        ("wildlife_chicken.glb", "WildlifeChicken", chicken, (6, 0), True, False, False),
        ("wildlife_gull.glb", "WildlifeGull", gull, (9, 0), True, False, False),
        ("wildlife_pack_mule.glb", "WildlifePackMule", pack_mule, (13, 0), True, False, False),
        ("wildlife_mountain_ram.glb", "WildlifeMountainRam", mountain_ram, (17, 0), True, False, False),
        ("wildlife_eagle.glb", "WildlifeEagle", eagle, (21, 0), True, False, False),
        ("wildlife_snow_hare.glb", "WildlifeSnowHare", snow_hare, (25, 0), True, False, False),
        ("wildlife_macaque.glb", "WildlifeMacaque", macaque, (0, 5), True, False, False),
        ("wildlife_reef_crab.glb", "WildlifeReefCrab", reef_crab, (3, 5), True, False, False),
        ("wildlife_sea_turtle.glb", "WildlifeSeaTurtle", sea_turtle, (6, 5), True, False, False),
        ("wildlife_whale_calf.glb", "WildlifeWhaleCalf", whale_calf, (11, 5), True, False, False),
        ("wildlife_jellyfish.glb", "WildlifeJellyfish", jellyfish, (16, 5), True, True, True),
        ("wildlife_giant_clam.glb", "WildlifeGiantClam", giant_clam, (20, 5), True, True, False),
        ("wildlife_anglerfish.glb", "WildlifeAnglerfish", anglerfish, (24, 5), True, True, False),
        ("wildlife_manta_ray.glb", "WildlifeMantaRay", manta_ray, (29, 5), True, True, False),
    ]
    for fn_name, obj_name, fn, pos, grd, em, gl in specs:
        exported.append(_export_creature(fn_name, obj_name, fn, pos, ground=grd, use_emissive=em, use_glass=gl))

    save_blend_file("wildlife")
    return exported


if __name__ == "__main__":
    generate_all_wildlife()
