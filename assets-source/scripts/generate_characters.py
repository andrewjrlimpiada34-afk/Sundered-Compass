"""
Modular Blender generator for The Sundered Compass — Characters & Attachments.

Generates:
  - avatar_base.glb (22-bone shared rig + chunky low-poly Wayfarer + 6 NLA actions)
  - Modular avatar attachments (hair, hats, backpacks, cloak)
  - Key NPC accessories (baker apron, captain cape, diver helmet, warden pauldron)
Saves source scene to blender-source/characters.blend.
"""

import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

from palette import (
    clear_scene,
    get_palette_materials,
    add_box,
    add_cylinder,
    add_icosphere,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _add_weighted_part(bm, weight_map, bone_name, verts):
    """Record 1.0 rigid stylized skinning weight for a group of vertices to a bone."""
    for v in verts:
        weight_map[v] = bone_name


def _create_wayfarer_rig_and_mesh():
    """Build the shared chunky low-poly rigged humanoid matching the reference traveler."""
    # 1. Create Armature (1.75m tall, facing -Y in Blender -> +Z in glTF)
    arm_data = bpy.data.armatures.new("WayfarerRig")
    arm_obj = bpy.data.objects.new("WayfarerRig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def make_bone(name, head, tail, parent=None, deform=True):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = deform
        if parent:
            b.parent = eb[parent]
        return b

    make_bone("Root", (0, 0, 0.0), (0, 0, 0.25))
    make_bone("Pelvis", (0, 0, 0.78), (0, 0, 0.96), "Root")
    make_bone("Spine", (0, 0, 0.96), (0, 0, 1.18), "Pelvis")
    make_bone("Chest", (0, 0, 1.18), (0, 0, 1.44), "Spine")
    make_bone("Neck", (0, 0, 1.44), (0, 0, 1.52), "Chest")
    make_bone("Head", (0, 0, 1.52), (0, 0, 1.76), "Neck")

    # Attachment sockets (non-deforming child bones exported for Three.js mounting)
    make_bone("socket_head", (0, 0, 1.68), (0, 0, 1.82), "Head", deform=False)
    make_bone("socket_back", (0, 0.16, 1.26), (0, 0.28, 1.26), "Chest", deform=False)

    for side, sx in (("L", 1.0), ("R", -1.0)):
        make_bone(f"Shoulder.{side}", (sx * 0.14, 0, 1.38), (sx * 0.26, 0, 1.36), "Chest")
        make_bone(f"UpperArm.{side}", (sx * 0.26, 0, 1.36), (sx * 0.30, 0, 1.08), f"Shoulder.{side}")
        make_bone(f"Forearm.{side}", (sx * 0.30, 0, 1.08), (sx * 0.31, -0.02, 0.84), f"UpperArm.{side}")
        make_bone(f"Hand.{side}", (sx * 0.31, -0.02, 0.84), (sx * 0.31, -0.03, 0.72), f"Forearm.{side}")

        make_bone(f"Thigh.{side}", (sx * 0.12, 0, 0.78), (sx * 0.13, 0, 0.44), "Pelvis")
        make_bone(f"Shin.{side}", (sx * 0.13, 0, 0.44), (sx * 0.13, 0.01, 0.14), f"Thigh.{side}")
        make_bone(f"Foot.{side}", (sx * 0.13, 0.01, 0.14), (sx * 0.13, -0.14, 0.05), f"Shin.{side}")

    make_bone("socket_hand_r", (-0.31, -0.05, 0.77), (-0.31, -0.18, 0.77), "Hand.R", deform=False)

    bpy.ops.object.mode_set(mode="OBJECT")

    # 2. Build stylized chunky faceted humanoid BMesh (~860 tris)
    bm = bmesh.new()
    v_bone = {}

    def part(bone, fn, *args, **kwargs):
        verts, _faces = fn(bm, *args, **kwargs)
        _add_weighted_part(bm, v_bone, bone, verts)

    # Pelvis & sturdy belt
    part("Pelvis", add_box, size=(0.40, 0.26, 0.20), center=(0, 0, 0.84), swatch="cloth_indigo", taper_top=1.06)
    part("Pelvis", add_box, size=(0.43, 0.28, 0.065), center=(0, 0, 0.94), swatch="leather_brown")
    part("Pelvis", add_box, size=(0.09, 0.05, 0.075), center=(0, -0.145, 0.94), swatch="brass_bright")

    # Lower torso (flannel coral + indigo horizontal stripes like reference character)
    part("Spine", add_box, size=(0.43, 0.27, 0.22), center=(0, 0, 1.07), swatch="flannel_coral", taper_top=1.08)
    part("Spine", add_box, size=(0.44, 0.28, 0.055), center=(0, 0, 1.07), swatch="cloth_indigo")

    # Broad chunky chest + crossed baldric leather straps
    part("Chest", add_box, size=(0.48, 0.30, 0.26), center=(0, 0, 1.30), swatch="flannel_coral", taper_top=0.92)
    part("Chest", add_box, size=(0.49, 0.31, 0.06), center=(0, 0, 1.25), swatch="cloth_indigo")
    part("Chest", add_box, size=(0.46, 0.29, 0.055), center=(0, 0, 1.38), swatch="cloth_indigo")
    # Crossed leather straps across chest
    part("Chest", add_box, size=(0.06, 0.33, 0.34), center=(0, 0, 1.26), rot=(0, 0.62, 0), swatch="leather_dark")
    part("Chest", add_box, size=(0.06, 0.33, 0.34), center=(0, 0, 1.26), rot=(0, -0.62, 0), swatch="leather_dark")

    # Neck & faceted chunky head
    part("Neck", add_cylinder, segments=6, radius1=0.08, radius2=0.075, depth=0.11, center=(0, 0, 1.47), swatch="skin_warm")
    part("Head", add_icosphere, subdivisions=1, radius=0.165, scale=(0.94, 0.96, 1.08), center=(0, -0.01, 1.63), swatch="skin_warm")
    # Angular jaw block, nose ridge, brow ridge, eyes & ears
    part("Head", add_box, size=(0.20, 0.18, 0.11), center=(0, -0.03, 1.545), swatch="skin_warm", taper_top=1.15)
    part("Head", add_box, size=(0.05, 0.07, 0.065), center=(0, -0.165, 1.62), swatch="skin_tan", taper_top=0.7)
    part("Head", add_box, size=(0.22, 0.06, 0.035), center=(0, -0.145, 1.675), swatch="hair_chestnut")
    for sx in (-1.0, 1.0):
        part("Head", add_box, size=(0.04, 0.03, 0.032), center=(sx * 0.065, -0.155, 1.645), swatch="shadow_navy")
        part("Head", add_box, size=(0.045, 0.06, 0.075), center=(sx * 0.155, 0.0, 1.63), swatch="skin_tan")

    # Limbs (Left & Right)
    for side, sx in (("L", 1.0), ("R", -1.0)):
        # Shoulders & Arms
        part(f"Shoulder.{side}", add_icosphere, subdivisions=1, radius=0.095, center=(sx * 0.25, 0, 1.36), swatch="flannel_coral")
        part(f"UpperArm.{side}", add_cylinder, segments=6, radius1=0.068, radius2=0.082, depth=0.28, center=(sx * 0.285, 0, 1.22), rot=(0, sx * 0.10, 0), swatch="flannel_coral")
        part(f"Forearm.{side}", add_cylinder, segments=6, radius1=0.056, radius2=0.066, depth=0.24, center=(sx * 0.305, -0.01, 0.96), swatch="cloth_indigo")
        part(f"Forearm.{side}", add_cylinder, segments=6, radius1=0.064, radius2=0.064, depth=0.045, center=(sx * 0.31, -0.015, 0.86), swatch="wood_cedar_lit")
        part(f"Hand.{side}", add_box, size=(0.085, 0.10, 0.11), center=(sx * 0.31, -0.025, 0.78), swatch="skin_warm", taper_top=0.88)

        # Legs & sturdy boots
        part(f"Thigh.{side}", add_cylinder, segments=6, radius1=0.082, radius2=0.096, depth=0.36, center=(sx * 0.125, 0, 0.61), swatch="cloth_indigo")
        part(f"Shin.{side}", add_cylinder, segments=6, radius1=0.066, radius2=0.080, depth=0.31, center=(sx * 0.13, 0.005, 0.29), swatch="leather_brown")
        part(f"Shin.{side}", add_cylinder, segments=6, radius1=0.086, radius2=0.086, depth=0.055, center=(sx * 0.13, 0.005, 0.42), swatch="leather_dark")
        part(f"Foot.{side}", add_box, size=(0.125, 0.24, 0.10), center=(sx * 0.13, -0.05, 0.075), swatch="leather_brown", taper_top=0.85)
        part(f"Foot.{side}", add_box, size=(0.135, 0.255, 0.032), center=(sx * 0.13, -0.05, 0.016), swatch="leather_dark")

    # Convert to mesh preserving vertex-index -> bone mapping
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    idx_to_bone = {v.index: v_bone[v] for v in bm.verts if v in v_bone}

    for f in bm.faces:
        f.smooth = False

    mesh = bpy.data.meshes.new("AvatarBaseMesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    mesh.update()

    mat_matte, _, _ = get_palette_materials()
    mesh.materials.append(mat_matte)

    mesh_obj = bpy.data.objects.new("AvatarBase", mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)

    # Create vertex groups and assign exact weights
    bone_groups = {}
    for b_idx, b_name in idx_to_bone.items():
        if b_name not in bone_groups:
            bone_groups[b_name] = mesh_obj.vertex_groups.new(name=b_name)
        bone_groups[b_name].add([b_idx], 1.0, "REPLACE")

    # Parent mesh to Armature
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj

    # 3. Author 6 clean looping NLA animations (Blender 5.2 slotted Action API)
    _author_avatar_animations(arm_obj)

    return arm_obj, mesh_obj


def _author_avatar_animations(arm_obj):
    """Build 6 clean looping animations pushed onto separate NLA tracks for GLB export."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    arm_obj.animation_data_create()

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)

    def key_bone(bone_name, frame, rot=(0, 0, 0), loc=None):
        pb = arm_obj.pose.bones[bone_name]
        pb.rotation_euler = Euler(rot, "XYZ")
        pb.keyframe_insert("rotation_euler", frame=frame)
        if loc is not None:
            pb.location = Vector(loc)
            pb.keyframe_insert("location", frame=frame)

    def build_action(name, frame_end, pose_fn):
        reset_pose()
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data.action = act
        pose_fn()
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name=name, start=1, action=act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end
        arm_obj.animation_data.action = None

    # 1) idle (48 frames)
    def anim_idle():
        for f, s in ((1, 0.0), (13, 1.0), (25, 0.0), (37, -1.0), (48, 0.0)):
            key_bone("Pelvis", f, rot=(0, 0, 0), loc=(0, 0, 0.015 * s))
            key_bone("Chest", f, rot=(0.03 * s, 0, 0.02 * s))
            key_bone("Head", f, rot=(-0.02 * s, 0, 0.06 * s))
            key_bone("UpperArm.L", f, rot=(0.05 * s, 0, -0.06))
            key_bone("UpperArm.R", f, rot=(-0.05 * s, 0, 0.06))

    # 2) walk (32 frames)
    def anim_walk():
        keys = [
            (1, 0.50, -0.50, 0.02),
            (9, 0.00, 0.00, 0.05),
            (17, -0.50, 0.50, 0.02),
            (25, 0.00, 0.00, 0.05),
            (32, 0.50, -0.50, 0.02),
        ]
        for f, leg_l, leg_r, bob in keys:
            key_bone("Pelvis", f, rot=(0.04, 0, leg_l * 0.12), loc=(0, 0, bob))
            key_bone("Chest", f, rot=(0.06, 0, -leg_l * 0.14))
            key_bone("Thigh.L", f, rot=(leg_l, 0, 0))
            key_bone("Shin.L", f, rot=(max(0.0, -leg_l * 0.8), 0, 0))
            key_bone("Thigh.R", f, rot=(leg_r, 0, 0))
            key_bone("Shin.R", f, rot=(max(0.0, -leg_r * 0.8), 0, 0))
            key_bone("UpperArm.L", f, rot=(-leg_l * 0.75, 0, -0.05))
            key_bone("Forearm.L", f, rot=(-0.25, 0, 0))
            key_bone("UpperArm.R", f, rot=(-leg_r * 0.75, 0, 0.05))
            key_bone("Forearm.R", f, rot=(-0.25, 0, 0))

    # 3) run (20 frames)
    def anim_run():
        keys = [
            (1, 0.85, -0.80, 0.02),
            (6, 0.05, -0.10, 0.09),
            (11, -0.80, 0.85, 0.02),
            (16, -0.10, 0.05, 0.09),
            (20, 0.85, -0.80, 0.02),
        ]
        for f, leg_l, leg_r, bob in keys:
            key_bone("Pelvis", f, rot=(0.18, 0, leg_l * 0.14), loc=(0, 0, bob))
            key_bone("Chest", f, rot=(0.14, 0, -leg_l * 0.18))
            key_bone("Head", f, rot=(-0.18, 0, 0))
            key_bone("Thigh.L", f, rot=(leg_l, 0, 0))
            key_bone("Shin.L", f, rot=(0.35 + max(0.0, -leg_l * 0.9), 0, 0))
            key_bone("Thigh.R", f, rot=(leg_r, 0, 0))
            key_bone("Shin.R", f, rot=(0.35 + max(0.0, -leg_r * 0.9), 0, 0))
            key_bone("UpperArm.L", f, rot=(-leg_l * 0.95, 0, -0.08))
            key_bone("Forearm.L", f, rot=(-0.75, 0, 0))
            key_bone("UpperArm.R", f, rot=(-leg_r * 0.95, 0, 0.08))
            key_bone("Forearm.R", f, rot=(-0.75, 0, 0))

    # 4) climb (32 frames)
    def anim_climb():
        keys = [
            (1, -2.1, -0.9, 0.75, 0.15, 0.0),
            (17, -0.9, -2.1, 0.15, 0.75, 0.06),
            (32, -2.1, -0.9, 0.75, 0.15, 0.0),
        ]
        for f, arm_l, arm_r, leg_l, leg_r, z_off in keys:
            key_bone("Pelvis", f, rot=(-0.08, 0, 0), loc=(0, 0, z_off))
            key_bone("Chest", f, rot=(0.08, 0, (arm_l - arm_r) * 0.08))
            key_bone("Head", f, rot=(-0.35, 0, 0))
            key_bone("UpperArm.L", f, rot=(arm_l, 0, -0.25))
            key_bone("Forearm.L", f, rot=(-0.45, 0, 0))
            key_bone("UpperArm.R", f, rot=(arm_r, 0, 0.25))
            key_bone("Forearm.R", f, rot=(-0.45, 0, 0))
            key_bone("Thigh.L", f, rot=(leg_l, 0, -0.18))
            key_bone("Shin.L", f, rot=(0.70, 0, 0))
            key_bone("Thigh.R", f, rot=(leg_r, 0, 0.18))
            key_bone("Shin.R", f, rot=(0.70, 0, 0))

    # 5) swim (36 frames)
    def anim_swim():
        keys = [
            (1, -2.4, -0.6, 0.35, -0.35),
            (10, -1.5, -1.5, -0.25, 0.25),
            (19, -0.6, -2.4, 0.35, -0.35),
            (28, -1.5, -1.5, -0.25, 0.25),
            (36, -2.4, -0.6, 0.35, -0.35),
        ]
        for f, arm_l, arm_r, kick_l, kick_r in keys:
            key_bone("Pelvis", f, rot=(1.35, 0, 0), loc=(0, 0, -0.15))
            key_bone("Chest", f, rot=(-0.15, 0, (arm_l - arm_r) * 0.10))
            key_bone("Head", f, rot=(-0.75, 0, 0))
            key_bone("UpperArm.L", f, rot=(arm_l, 0, -0.35))
            key_bone("Forearm.L", f, rot=(-0.25, 0, 0))
            key_bone("UpperArm.R", f, rot=(arm_r, 0, 0.35))
            key_bone("Forearm.R", f, rot=(-0.25, 0, 0))
            key_bone("Thigh.L", f, rot=(kick_l, 0, 0))
            key_bone("Shin.L", f, rot=(0.30 + max(0.0, -kick_l * 0.4), 0, 0))
            key_bone("Thigh.R", f, rot=(kick_r, 0, 0))
            key_bone("Shin.R", f, rot=(0.30 + max(0.0, -kick_r * 0.4), 0, 0))

    # 6) interact (30 frames)
    def anim_interact():
        keys = [
            (1, 0.0, -0.8, -0.4),
            (10, 0.22, -1.45, -0.85),
            (18, 0.28, -0.55, -0.25),
            (30, 0.0, -0.8, -0.4),
        ]
        for f, lean, r_arm, r_fore in keys:
            key_bone("Pelvis", f, rot=(lean * 0.4, 0, 0))
            key_bone("Chest", f, rot=(lean, 0, -0.18))
            key_bone("Head", f, rot=(lean * 0.3, 0, 0.12))
            key_bone("UpperArm.R", f, rot=(r_arm, 0, 0.12))
            key_bone("Forearm.R", f, rot=(r_fore, 0, 0))
            key_bone("UpperArm.L", f, rot=(-0.45, 0, -0.15))
            key_bone("Forearm.L", f, rot=(-0.35, 0, 0))

    build_action("idle", 48, anim_idle)
    build_action("walk", 32, anim_walk)
    build_action("run", 20, anim_run)
    build_action("climb", 32, anim_climb)
    build_action("swim", 36, anim_swim)
    build_action("interact", 30, anim_interact)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


def _build_attachment(name, builder_fn, use_emissive=False, use_glass=False):
    bm = bmesh.new()
    builder_fn(bm)
    # Attachments keep exact socket origin (0,0,0), so ground_origin=False
    return finalize_bmesh_to_object(name, bm, ground_origin=False, center_xy=False, use_emissive=use_emissive, use_glass=use_glass)


def generate_all_characters():
    clear_scene()
    exported = []

    # 1. Rigged base avatar
    arm_obj, mesh_obj = _create_wayfarer_rig_and_mesh()
    exported.append(export_objects_to_glb([arm_obj, mesh_obj], "characters", "avatar_base.glb", has_armature=True))

    # Spread modular attachments neatly along X in the .blend scene while exporting at origin
    def make_and_export(filename, obj_name, fn, grid_x, grid_y=0.0, use_emissive=False, use_glass=False):
        obj = _build_attachment(obj_name, fn, use_emissive=use_emissive, use_glass=use_glass)
        exported.append(export_objects_to_glb([obj], "characters", filename, has_armature=False))
        obj.location = (grid_x, grid_y, 1.5)
        return obj

    # --- Hair & Beards ---
    def hair_traveler_bun(bm):
        # Reference character's dark hair cap + topknot bun + chunky faceted beard
        add_icosphere(bm, 1, 0.165, scale=(1.02, 1.02, 0.58), center=(0, 0.01, 0.04), swatch="hair_chestnut")
        add_icosphere(bm, 1, 0.085, scale=(0.95, 1.05, 0.90), center=(0, 0.07, 0.15), swatch="hair_espresso")
        add_cylinder(bm, 6, 0.06, 0.06, 0.03, center=(0, 0.06, 0.10), swatch="flannel_coral")
        # Full angular lumberjack beard hanging below socket_head
        add_box(bm, (0.21, 0.14, 0.14), center=(0, -0.10, -0.16), swatch="hair_chestnut", taper_top=1.22)
        add_box(bm, (0.14, 0.08, 0.05), center=(0, -0.15, -0.10), swatch="hair_espresso")

    def hair_bob_braid(bm):
        add_icosphere(bm, 1, 0.175, scale=(1.04, 1.05, 0.82), center=(0, 0.02, 0.02), swatch="hair_chestnut")
        add_box(bm, (0.12, 0.08, 0.22), center=(0, 0.15, -0.11), rot=(0.25, 0, 0), swatch="hair_chestnut", taper_top=1.25)
        add_box(bm, (0.08, 0.06, 0.04), center=(0, 0.18, -0.21), swatch="compass_gold")

    # --- 4 Avatar Hats ---
    def hat_scout_brim(bm):
        add_cylinder(bm, 8, 0.34, 0.28, 0.035, center=(0, 0, 0.02), swatch="leather_brown")
        add_cylinder(bm, 7, 0.17, 0.13, 0.16, center=(0, 0, 0.11), swatch="wood_crate_dark")
        add_cylinder(bm, 7, 0.175, 0.17, 0.04, center=(0, 0, 0.055), swatch="flannel_coral")
        # Feather tucked in band
        add_box(bm, (0.03, 0.08, 0.22), center=(0.15, 0.02, 0.16), rot=(-0.25, 0.35, 0.15), swatch="leaf_lime", taper_top=0.35)

    def hat_tinker_goggles(bm):
        add_icosphere(bm, 1, 0.175, scale=(1.02, 1.04, 0.62), center=(0, 0.01, 0.04), swatch="leather_brown")
        add_box(bm, (0.28, 0.04, 0.05), center=(0, -0.12, 0.05), swatch="leather_dark")
        for sx in (-0.075, 0.075):
            add_cylinder(bm, 8, 0.055, 0.055, 0.06, center=(sx, -0.155, 0.055), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
            add_cylinder(bm, 8, 0.042, 0.042, 0.065, center=(sx, -0.158, 0.055), rot=(math.pi / 2, 0, 0), swatch="biolum_cyan", mat_idx=1)

    def hat_mariner_cap(bm):
        add_cylinder(bm, 8, 0.165, 0.21, 0.11, center=(0, 0.01, 0.07), swatch="cloth_indigo")
        add_cylinder(bm, 8, 0.215, 0.19, 0.04, center=(0, 0.01, 0.13), swatch="stucco_white")
        add_box(bm, (0.20, 0.16, 0.03), center=(0, -0.15, 0.015), rot=(0.18, 0, 0), swatch="leather_dark", taper_top=0.8)
        add_box(bm, (0.06, 0.04, 0.06), center=(0, -0.18, 0.08), swatch="compass_gold")

    def hat_naturalist_hood(bm):
        add_icosphere(bm, 1, 0.205, scale=(1.05, 1.12, 0.96), center=(0, 0.03, -0.01), swatch="leaf_sage")
        add_cylinder(bm, 7, 0.22, 0.18, 0.11, center=(0, 0.02, -0.15), swatch="leaf_pine_shadow")
        # Stylized leaf crest
        add_box(bm, (0.09, 0.18, 0.03), center=(0.06, 0.04, 0.18), rot=(-0.2, 0.25, 0.4), swatch="leaf_chartreuse", taper_top=0.4)
        add_box(bm, (0.08, 0.15, 0.03), center=(-0.05, 0.08, 0.17), rot=(-0.3, -0.2, -0.3), swatch="leaf_lime", taper_top=0.4)

    # --- 4 Avatar Backpacks + Wayfarer Cloak ---
    def backpack_scout_trail(bm):
        add_box(bm, (0.34, 0.18, 0.42), center=(0, 0.10, 0.0), swatch="wood_cedar_warm", taper_top=0.9)
        add_box(bm, (0.36, 0.19, 0.09), center=(0, 0.10, 0.18), swatch="leather_brown")
        # Rolled cream bedroll on top
        add_cylinder(bm, 7, 0.075, 0.075, 0.42, center=(0, 0.10, 0.26), rot=(0, math.pi / 2, 0), swatch="cloth_cream")
        for sx in (-0.11, 0.11):
            add_box(bm, (0.04, 0.20, 0.44), center=(sx, 0.09, 0.0), swatch="leather_dark")
        add_cylinder(bm, 6, 0.045, 0.04, 0.14, center=(0.20, 0.10, -0.06), swatch="brass_bright")

    def backpack_tinker_satchel(bm):
        add_box(bm, (0.36, 0.17, 0.36), center=(0, 0.09, -0.02), swatch="leather_brown")
        add_box(bm, (0.32, 0.08, 0.16), center=(0, 0.19, -0.08), swatch="wood_crate_dark")
        # Exposed brass cog & copper wrench sticking out
        add_cylinder(bm, 8, 0.10, 0.10, 0.035, center=(-0.08, 0.20, 0.10), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
        add_box(bm, (0.04, 0.03, 0.28), center=(0.11, 0.14, 0.18), rot=(0, -0.25, 0), swatch="iron_dark")
        add_box(bm, (0.10, 0.04, 0.07), center=(0.14, 0.14, 0.31), rot=(0, -0.25, 0), swatch="iron_ore")

    def backpack_mariner_drybag(bm):
        add_cylinder(bm, 7, 0.14, 0.13, 0.44, center=(0, 0.12, 0.02), swatch="kelp_olive")
        add_box(bm, (0.30, 0.08, 0.06), center=(0, 0.12, 0.24), swatch="cloth_indigo")
        # Coiled rope + glowing glass net float
        add_cylinder(bm, 8, 0.11, 0.11, 0.05, center=(0, 0.24, 0.06), rot=(math.pi / 2, 0, 0), swatch="rope_hemp")
        add_icosphere(bm, 1, 0.065, center=(0.14, 0.16, -0.10), swatch="lagoon_aqua")

    def backpack_naturalist_basket(bm):
        add_cylinder(bm, 7, 0.14, 0.19, 0.38, center=(0, 0.12, -0.02), swatch="wood_cedar_lit")
        add_cylinder(bm, 7, 0.20, 0.20, 0.04, center=(0, 0.12, 0.17), swatch="wood_cedar_warm")
        # Overflowing herbs & wildflowers
        add_icosphere(bm, 1, 0.10, center=(-0.05, 0.12, 0.22), swatch="leaf_chartreuse")
        add_icosphere(bm, 1, 0.09, center=(0.07, 0.14, 0.23), swatch="leaf_sage")
        add_icosphere(bm, 0, 0.055, center=(0.0, 0.18, 0.27), swatch="flower_violet")
        add_box(bm, (0.14, 0.04, 0.18), center=(0.0, 0.25, -0.04), rot=(0.1, 0, 0), swatch="parchment")

    def cloak_wayfarer(bm):
        # Broad faceted shoulder mantle + hanging angular back cape
        add_cylinder(bm, 8, 0.34, 0.26, 0.14, center=(0, -0.04, 0.12), swatch="leaf_pine_shadow")
        add_box(bm, (0.48, 0.06, 0.78), center=(0, 0.07, -0.30), rot=(0.14, 0, 0), swatch="leaf_sage", taper_top=0.72)
        add_box(bm, (0.10, 0.06, 0.06), center=(0, -0.22, 0.12), swatch="compass_gold")

    # --- Key NPC Accessories ---
    def npc_acc_baker_apron(bm):
        # Front bib + skirt mounted relative to Chest/Spine
        add_box(bm, (0.36, 0.05, 0.34), center=(0, -0.17, -0.02), swatch="cloth_cream")
        add_box(bm, (0.44, 0.05, 0.38), center=(0, -0.17, -0.34), rot=(-0.08, 0, 0), swatch="cloth_cream", taper_top=0.88)
        add_box(bm, (0.22, 0.06, 0.14), center=(0, -0.19, -0.28), swatch="sand_tan")
        # Rolling pin tucked in pocket
        add_cylinder(bm, 6, 0.028, 0.028, 0.28, center=(0.08, -0.21, -0.24), rot=(0, 0.4, 0), swatch="wood_cedar_lit")

    def npc_acc_captain_cape(bm):
        add_cylinder(bm, 8, 0.36, 0.28, 0.16, center=(0, -0.03, 0.14), swatch="pelagic_indigo")
        add_box(bm, (0.54, 0.06, 0.88), center=(0, 0.09, -0.32), rot=(0.16, 0, 0), swatch="cloth_indigo", taper_top=0.74)
        add_box(bm, (0.56, 0.08, 0.07), center=(0, 0.14, -0.74), rot=(0.16, 0, 0), swatch="compass_gold")
        for sx in (-0.24, 0.24):
            add_box(bm, (0.14, 0.14, 0.05), center=(sx, -0.03, 0.21), swatch="brass_bright")

    def npc_acc_diver_helmet(bm):
        # Heavy vintage low-poly bronze diving helmet mounted on socket_head
        add_icosphere(bm, 1, 0.23, scale=(1.0, 1.0, 1.05), center=(0, 0, 0.02), swatch="bronze_diving")
        add_cylinder(bm, 8, 0.25, 0.21, 0.10, center=(0, 0, -0.16), swatch="bronze_lit")
        # Front cyan viewport & cross-bars
        add_cylinder(bm, 8, 0.105, 0.105, 0.08, center=(0, -0.20, 0.02), rot=(math.pi / 2, 0, 0), swatch="brass_dark")
        add_cylinder(bm, 8, 0.085, 0.085, 0.086, center=(0, -0.205, 0.02), rot=(math.pi / 2, 0, 0), swatch="glass_cyan", mat_idx=2)
        add_box(bm, (0.17, 0.03, 0.02), center=(0, -0.245, 0.02), swatch="brass_bright")
        add_box(bm, (0.02, 0.03, 0.17), center=(0, -0.245, 0.02), swatch="brass_bright")
        # Side ports
        for sx in (-0.21, 0.21):
            add_cylinder(bm, 6, 0.06, 0.06, 0.06, center=(sx, 0, 0.02), rot=(0, math.pi / 2, 0), swatch="bronze_lit")

    def npc_acc_warden_pauldron(bm):
        # Guard shoulder armor & tabard inspired by the distant bridge warden in the reference image
        add_icosphere(bm, 1, 0.15, scale=(1.1, 1.0, 0.8), center=(0.27, 0, 0.14), swatch="granite_slate")
        add_icosphere(bm, 1, 0.15, scale=(1.1, 1.0, 0.8), center=(-0.27, 0, 0.14), swatch="granite_slate")
        add_box(bm, (0.34, 0.34, 0.28), center=(0, 0, 0.02), swatch="stucco_white")
        add_box(bm, (0.14, 0.36, 0.30), center=(0, 0, 0.02), swatch="cloth_indigo")

    # --- Unlockable Regional Hats & Backpacks (synced with src/data/avatars.json) ---
    def hat_alpine_beanie(bm):
        add_icosphere(bm, 1, 0.18, scale=(1.02, 1.04, 0.85), center=(0, 0.01, 0.05), swatch="flannel_coral")
        add_cylinder(bm, 8, 0.19, 0.19, 0.065, center=(0, 0.01, 0.01), swatch="snow_lit")
        add_icosphere(bm, 1, 0.06, center=(0, 0.02, 0.21), swatch="snow_lit")

    def hat_abyssal_brass_crown(bm):
        add_cylinder(bm, 8, 0.185, 0.175, 0.09, center=(0, 0.0, 0.04), swatch="bronze_lit")
        add_box(bm, (0.24, 0.08, 0.075), center=(0, -0.17, 0.045), swatch="glass_cyan", mat_idx=2)
        add_icosphere(bm, 0, 0.05, center=(0, -0.19, 0.11), swatch="biolum_cyan", mat_idx=1)

    def hat_convergence_circlet(bm):
        add_cylinder(bm, 8, 0.19, 0.19, 0.045, center=(0, 0.0, 0.05), swatch="compass_gold")
        add_icosphere(bm, 0, 0.065, scale=(0.8, 0.5, 1.4), center=(0, -0.19, 0.12), swatch="harmonic_cyan", mat_idx=1)
        for sx in (-0.17, 0.17):
            add_box(bm, (0.04, 0.10, 0.14), center=(sx, -0.02, 0.12), rot=(-0.25, sx * 1.4, 0), swatch="compass_gold", taper_top=0.35)

    def backpack_alpine_pick(bm):
        add_box(bm, (0.34, 0.18, 0.42), center=(0, 0.10, 0.0), swatch="granite_slate", taper_top=0.9)
        add_cylinder(bm, 8, 0.10, 0.10, 0.05, center=(-0.05, 0.21, 0.06), rot=(math.pi / 2, 0, 0), swatch="rope_hemp")
        # Crossed alpine ice-pick strapped on back
        add_box(bm, (0.035, 0.035, 0.54), center=(0.06, 0.20, 0.06), rot=(0, -0.45, 0), swatch="mine_timber")
        add_box(bm, (0.24, 0.04, 0.045), center=(0.17, 0.20, 0.29), rot=(0, -0.45, 0), swatch="iron_dark", taper_top=0.4)

    def backpack_o2_twin_tank(bm):
        for sx in (-0.10, 0.10):
            add_cylinder(bm, 7, 0.085, 0.085, 0.44, center=(sx, 0.12, 0.0), swatch="copper_glow")
            add_icosphere(bm, 0, 0.085, center=(sx, 0.12, 0.22), swatch="brass_bright")
        add_box(bm, (0.32, 0.08, 0.08), center=(0, 0.10, 0.10), swatch="iron_dark")
        add_box(bm, (0.32, 0.08, 0.08), center=(0, 0.10, -0.10), swatch="iron_dark")
        add_icosphere(bm, 0, 0.05, center=(0, 0.18, 0.26), swatch="biolum_cyan", mat_idx=1)

    def backpack_compass_frame(bm):
        add_box(bm, (0.36, 0.14, 0.40), center=(0, 0.09, -0.02), swatch="monolith_ivory")
        add_cylinder(bm, 8, 0.20, 0.20, 0.06, center=(0, 0.18, 0.06), rot=(math.pi / 2, 0, 0), swatch="compass_gold")
        add_icosphere(bm, 0, 0.10, center=(0, 0.21, 0.06), swatch="harmonic_cyan", mat_idx=1)

    make_and_export("hair_traveler_bun.glb", "HairTravelerBun", hair_traveler_bun, 1.4)
    make_and_export("hair_bob_braid.glb", "HairBobBraid", hair_bob_braid, 2.2)
    make_and_export("hat_scout_brim.glb", "HatScoutBrim", hat_scout_brim, 3.0)
    make_and_export("hat_tinker_goggles.glb", "HatTinkerGoggles", hat_tinker_goggles, 3.8, use_emissive=True)
    make_and_export("hat_mariner_cap.glb", "HatMarinerCap", hat_mariner_cap, 4.6)
    make_and_export("hat_naturalist_hood.glb", "HatNaturalistHood", hat_naturalist_hood, 5.4)
    make_and_export("hat_alpine_beanie.glb", "HatAlpineBeanie", hat_alpine_beanie, 6.2)
    make_and_export("hat_abyssal_brass_crown.glb", "HatAbyssalBrassCrown", hat_abyssal_brass_crown, 7.0, use_emissive=True, use_glass=True)
    make_and_export("hat_convergence_circlet.glb", "HatConvergenceCirclet", hat_convergence_circlet, 7.8, use_emissive=True)

    make_and_export("backpack_scout_trail.glb", "BackpackScoutTrail", backpack_scout_trail, 1.4, 1.4)
    make_and_export("backpack_tinker_satchel.glb", "BackpackTinkerSatchel", backpack_tinker_satchel, 2.2, 1.4)
    make_and_export("backpack_mariner_drybag.glb", "BackpackMarinerDrybag", backpack_mariner_drybag, 3.0, 1.4)
    make_and_export("backpack_naturalist_basket.glb", "BackpackNaturalistBasket", backpack_naturalist_basket, 3.8, 1.4)
    make_and_export("backpack_alpine_pick.glb", "BackpackAlpinePick", backpack_alpine_pick, 4.6, 1.4)
    make_and_export("backpack_o2_twin_tank.glb", "BackpackO2TwinTank", backpack_o2_twin_tank, 5.4, 1.4, use_emissive=True)
    make_and_export("backpack_compass_frame.glb", "BackpackCompassFrame", backpack_compass_frame, 6.2, 1.4, use_emissive=True)
    make_and_export("cloak_wayfarer.glb", "CloakWayfarer", cloak_wayfarer, 7.0, 1.4)

    make_and_export("npc_acc_baker_apron.glb", "NpcAccBakerApron", npc_acc_baker_apron, 1.4, 2.8)
    make_and_export("npc_acc_captain_cape.glb", "NpcAccCaptainCape", npc_acc_captain_cape, 2.4, 2.8)
    make_and_export("npc_acc_diver_helmet.glb", "NpcAccDiverHelmet", npc_acc_diver_helmet, 3.4, 2.8, use_glass=True)
    make_and_export("npc_acc_warden_pauldron.glb", "NpcAccWardenPauldron", npc_acc_warden_pauldron, 4.4, 2.8)

    save_blend_file("characters")
    return exported


if __name__ == "__main__":
    generate_all_characters()
