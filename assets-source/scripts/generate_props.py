"""
Modular Blender generator for The Sundered Compass — Quest Items & Collectibles.

Generates all 9 requested quest/collectible items within 40-250 tris:
  item_compass_shard.glb, item_millstone_gear.glb, item_bread_loaf.glb,
  item_timber_planks.glb, item_pulley_gear.glb, item_spyglass.glb,
  item_pearl_shell.glb, item_pressure_patch.glb, item_journal_page.glb
Saves source scene to blender-source/props.blend.
"""

import math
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


def _export_item(filename, obj_name, fn, grid_pos, use_emissive=False, use_glass=False):
    bm = bmesh.new()
    fn(bm)
    obj = finalize_bmesh_to_object(obj_name, bm, ground_origin=True, center_xy=True, use_emissive=use_emissive, use_glass=use_glass)
    path = export_objects_to_glb([obj], "items", filename, has_armature=False)
    obj.location = (grid_pos[0], grid_pos[1], 0.0)
    return path


def generate_all_props():
    clear_scene()
    exported = []

    # 1. Compass Shard Relic (glowing faceted golden crystal + brass rim)
    def item_compass_shard(bm):
        add_icosphere(bm, 0, 0.24, scale=(0.85, 0.45, 1.55), center=(0, 0, 0.40), swatch="compass_gold", mat_idx=1)
        add_cylinder(bm, 6, 0.28, 0.28, 0.07, center=(0, 0, 0.40), rot=(math.pi / 2, 0, 0), swatch="brass_dark")
        add_icosphere(bm, 0, 0.11, center=(0, -0.10, 0.40), swatch="harmonic_cyan", mat_idx=1)

    # 2. Millstone Gear (notched stone & iron wheel)
    def item_millstone_gear(bm):
        add_cylinder(bm, 8, 0.42, 0.42, 0.14, center=(0, 0, 0.07), swatch="stone_warm")
        add_cylinder(bm, 6, 0.15, 0.15, 0.18, center=(0, 0, 0.09), swatch="iron_dark")
        for i in range(8):
            a = i * (math.tau / 8.0)
            add_box(bm, (0.14, 0.12, 0.13), center=(math.cos(a) * 0.44, math.sin(a) * 0.44, 0.07), rot=(0, 0, a), swatch="stone_cool")

    # 3. Bread Loaf (warm golden scored rustic loaf)
    def item_bread_loaf(bm):
        add_icosphere(bm, 1, 0.26, scale=(0.75, 1.45, 0.62), center=(0, 0, 0.16), swatch="bread_crust", bottom_swatch="wood_crate_dark")
        for sy in (-0.16, 0.0, 0.16):
            add_box(bm, (0.28, 0.04, 0.03), center=(0, sy, 0.30), rot=(0, 0, 0.32), swatch="bread_crumb")

    # 4. Timber Planks Bundle
    def item_timber_planks(bm):
        offsets = [(-0.18, 0.05, "wood_cedar_lit"), (0.0, 0.05, "wood_cedar_warm"), (0.18, 0.05, "wood_cedar_lit"), (-0.09, 0.15, "wood_cedar_warm"), (0.09, 0.15, "wood_cedar_lit")]
        for x, z, sw in offsets:
            add_box(bm, (0.16, 1.15, 0.08), center=(x, 0, z), swatch=sw)
        for sy in (-0.34, 0.34):
            add_box(bm, (0.58, 0.06, 0.22), center=(0, sy, 0.10), swatch="rope_hemp")

    # 5. Cable Pulley Gear
    def item_pulley_gear(bm):
        add_cylinder(bm, 8, 0.28, 0.28, 0.10, center=(0, 0, 0.32), rot=(0, math.pi / 2, 0), swatch="iron_dark")
        add_cylinder(bm, 8, 0.22, 0.22, 0.13, center=(0, 0, 0.32), rot=(0, math.pi / 2, 0), swatch="brass_bright")
        # Mounting U-bracket & hook
        add_box(bm, (0.22, 0.12, 0.38), center=(0, 0, 0.44), swatch="iron_ore")
        add_cylinder(bm, 6, 0.08, 0.08, 0.08, center=(0, 0, 0.68), rot=(math.pi / 2, 0, 0), swatch="iron_dark")

    # 6. Nautical Spyglass
    def item_spyglass(bm):
        add_cylinder(bm, 8, 0.075, 0.065, 0.26, center=(0, -0.22, 0.09), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
        add_cylinder(bm, 8, 0.064, 0.056, 0.24, center=(0, 0.02, 0.09), rot=(math.pi / 2, 0, 0), swatch="leather_brown")
        add_cylinder(bm, 8, 0.050, 0.044, 0.20, center=(0, 0.23, 0.09), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
        add_cylinder(bm, 8, 0.068, 0.068, 0.025, center=(0, -0.35, 0.09), rot=(math.pi / 2, 0, 0), swatch="glass_cyan", mat_idx=2)

    # 7. Pearl Shell
    def item_pearl_shell(bm):
        add_cylinder(bm, 7, 0.28, 0.22, 0.08, center=(0, 0, 0.04), swatch="coral_salmon")
        add_cylinder(bm, 7, 0.26, 0.20, 0.07, center=(0, 0.14, 0.22), rot=(-1.05, 0, 0), swatch="lotus_blush")
        add_icosphere(bm, 1, 0.11, center=(0, -0.02, 0.15), swatch="pearl_cream", mat_idx=1)

    # 8. Pressure Patch (riveted bronze repair plate + brass bolt)
    def item_pressure_patch(bm):
        add_box(bm, (0.48, 0.48, 0.055), center=(0, 0, 0.03), swatch="bronze_diving")
        add_box(bm, (0.40, 0.40, 0.065), center=(0, 0, 0.035), swatch="bronze_lit")
        for sx in (-0.17, 0.17):
            for sy in (-0.17, 0.17):
                add_cylinder(bm, 6, 0.032, 0.032, 0.05, center=(sx, sy, 0.07), swatch="brass_bright")
        add_cylinder(bm, 6, 0.08, 0.08, 0.09, center=(0, 0, 0.09), swatch="iron_ore")

    # 9. Journal Page (slightly curled parchment + compass rose stamp)
    def item_journal_page(bm):
        add_box(bm, (0.34, 0.24, 0.018), center=(0, -0.10, 0.025), rot=(0.10, 0, 0), swatch="parchment")
        add_box(bm, (0.34, 0.24, 0.018), center=(0, 0.12, 0.025), rot=(-0.10, 0, 0), swatch="parchment")
        add_cylinder(bm, 6, 0.08, 0.08, 0.015, center=(0, 0.0, 0.044), swatch="compass_gold", mat_idx=1)
        add_box(bm, (0.20, 0.025, 0.012), center=(0, -0.14, 0.040), swatch="wood_crate_dark")

    specs = [
        ("item_compass_shard.glb", "ItemCompassShard", item_compass_shard, (0, 0), True, False),
        ("item_millstone_gear.glb", "ItemMillstoneGear", item_millstone_gear, (1.5, 0), False, False),
        ("item_bread_loaf.glb", "ItemBreadLoaf", item_bread_loaf, (3.0, 0), False, False),
        ("item_timber_planks.glb", "ItemTimberPlanks", item_timber_planks, (4.5, 0), False, False),
        ("item_pulley_gear.glb", "ItemPulleyGear", item_pulley_gear, (6.0, 0), False, False),
        ("item_spyglass.glb", "ItemSpyglass", item_spyglass, (7.5, 0), False, True),
        ("item_pearl_shell.glb", "ItemPearlShell", item_pearl_shell, (9.0, 0), True, False),
        ("item_pressure_patch.glb", "ItemPressurePatch", item_pressure_patch, (10.5, 0), False, False),
        ("item_journal_page.glb", "ItemJournalPage", item_journal_page, (12.0, 0), True, False),
    ]
    for fn_name, obj_name, fn, pos, em, gl in specs:
        exported.append(_export_item(fn_name, obj_name, fn, pos, use_emissive=em, use_glass=gl))

    save_blend_file("props")
    return exported


if __name__ == "__main__":
    generate_all_props()
