"""
Modular Blender generator for The Sundered Compass — Characters & Attachments.

Generates:
  - avatar_base.glb (22-bone shared rig + chunky low-poly Wayfarer + 6 NLA actions)
  - Modular avatar attachments (hair, hats, backpacks, cloak)
  - Key NPC accessories (baker apron, captain cape, diver helmet, warden pauldron)
Saves source scene to blender-source/characters.blend.
"""

import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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
    # Tails point straight +Z (matching Head/World up) with roll=0 so glTF rest pose is EXACT IDENTITY!
    b_head_sock = make_bone("socket_head", (0, 0, 1.68), (0, 0, 1.82), "Head", deform=False)
    b_head_sock.roll = 0.0
    b_face_sock = make_bone("socket_face", (0, 0, 1.63), (0, 0, 1.77), "Head", deform=False)
    b_face_sock.roll = 0.0
    make_bone("socket_back", (0, 0.16, 1.26), (0, 0.28, 1.26), "Chest", deform=False)

    for side, sx in (("L", 1.0), ("R", -1.0)):
        make_bone(f"Shoulder.{side}", (sx * 0.14, 0, 1.38), (sx * 0.26, 0, 1.36), "Chest")
        make_bone(f"UpperArm.{side}", (sx * 0.26, 0, 1.36), (sx * 0.30, 0, 1.08), f"Shoulder.{side}")
        make_bone(f"Forearm.{side}", (sx * 0.30, 0, 1.08), (sx * 0.31, -0.02, 0.84), f"UpperArm.{side}")
        make_bone(f"Hand.{side}", (sx * 0.31, -0.02, 0.84), (sx * 0.31, -0.03, 0.72), f"Forearm.{side}")

        make_bone(f"Thigh.{side}", (sx * 0.12, 0, 0.78), (sx * 0.13, 0, 0.44), "Pelvis")
        make_bone(f"Shin.{side}", (sx * 0.13, 0, 0.44), (sx * 0.13, 0.01, 0.14), f"Thigh.{side}")
        make_bone(f"Foot.{side}", (sx * 0.13, 0.01, 0.14), (sx * 0.13, -0.14, 0.05), f"Shin.{side}")

    # Hand weapon sockets: tail points straight +Z with roll=0 so world rest orientation is EXACT IDENTITY
    b_hr = make_bone("socket_hand_r", (-0.31, -0.05, 0.77), (-0.31, -0.05, 0.91), "Hand.R", deform=False)
    b_hr.roll = 0.0
    b_hl = make_bone("socket_hand_l", (0.31, -0.05, 0.77), (0.31, -0.05, 0.91), "Hand.L", deform=False)
    b_hl.roll = 0.0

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
    # Angular jaw block, nose ridge, subtle brow ridge, eyes & ears (clean canvas for hero faces & NPCs)
    part("Head", add_box, size=(0.20, 0.18, 0.11), center=(0, -0.03, 1.545), swatch="skin_warm", taper_top=1.15)
    part("Head", add_box, size=(0.048, 0.062, 0.060), center=(0, -0.162, 1.622), swatch="skin_tan", taper_top=0.7)
    part("Head", add_box, size=(0.18, 0.024, 0.020), center=(0, -0.148, 1.674), swatch="skin_tan")
    for sx in (-1.0, 1.0):
        part("Head", add_box, size=(0.036, 0.022, 0.028), center=(sx * 0.065, -0.154, 1.644), swatch="shadow_navy")
        part("Head", add_box, size=(0.042, 0.055, 0.070), center=(sx * 0.154, 0.0, 1.63), swatch="skin_tan")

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

    # =========================================================================
    # UNIQUE HERO FACES & HAIRSTYLES (mounted on socket_face @ head center 1.63m)
    # =========================================================================

    def face_kael(bm):
        """Kael (Path-Scout): Clean-cut windswept spiky hair, ZERO mustache/beard, sharp determined brows."""
        # Sleek clean-cut hair crown hugging back & top of head
        add_icosphere(bm, 1, 0.172, scale=(1.02, 1.04, 0.74), center=(0, 0.025, 0.095), swatch="hair_chestnut")
        # Back nape taper (short clean-cut fade)
        add_box(bm, (0.24, 0.10, 0.14), center=(0, 0.115, -0.005), swatch="hair_espresso", taper_top=1.18)
        # Sharp windswept angular fringe spikes sweeping up & slightly right
        add_box(bm, (0.075, 0.16, 0.085), center=(-0.05, -0.09, 0.185), rot=(0.35, 0.22, -0.18), swatch="hair_chestnut", taper_top=0.32)
        add_box(bm, (0.085, 0.18, 0.095), center=(0.02, -0.10, 0.205), rot=(0.28, -0.14, 0.12), swatch="hair_espresso", taper_top=0.28)
        add_box(bm, (0.07, 0.15, 0.08), center=(0.085, -0.075, 0.175), rot=(0.38, -0.32, 0.22), swatch="hair_chestnut", taper_top=0.35)
        add_box(bm, (0.09, 0.17, 0.075), center=(0.0, 0.03, 0.215), rot=(-0.22, 0.08, 0.0), swatch="hair_chestnut", taper_top=0.35)
        # Clean side fades above ears + sharp eyes & brows
        for sx in (-1.0, 1.0):
            add_box(bm, (0.035, 0.13, 0.095), center=(sx * 0.155, 0.015, 0.07), swatch="hair_espresso")
            add_box(bm, (0.072, 0.026, 0.022), center=(sx * 0.068, -0.162, 0.052), rot=(0, sx * -0.16, 0), swatch="hair_espresso")
            add_box(bm, (0.044, 0.022, 0.030), center=(sx * 0.066, -0.162, 0.016), swatch="shadow_navy")
            add_box(bm, (0.016, 0.016, 0.016), center=(sx * 0.074, -0.172, 0.022), swatch="snow_lit")
        # Clean-shaven confident mouth (strictly NO mustache or beard!)
        add_box(bm, (0.070, 0.018, 0.014), center=(0.008, -0.156, -0.056), rot=(0, 0.08, 0), swatch="skin_tan")

    def face_bram(bm):
        """Bram (Guild Tinker): Bold handlebar hunter mustache, rugged chin tuft, cheek scar & weathered brows."""
        # Tousled rugged dark hunter hair + sideburns
        add_icosphere(bm, 1, 0.178, scale=(1.04, 1.06, 0.78), center=(0, 0.025, 0.095), swatch="hair_espresso")
        add_box(bm, (0.28, 0.11, 0.15), center=(0, 0.115, 0.0), swatch="hair_chestnut", taper_top=1.12)
        for sx in (-1.0, 1.0):
            add_box(bm, (0.045, 0.11, 0.13), center=(sx * 0.158, -0.005, 0.02), swatch="hair_chestnut")
            # Thick bushy weathered hunter eyebrows & keen golden eyes
            add_box(bm, (0.085, 0.034, 0.030), center=(sx * 0.07, -0.166, 0.054), rot=(0, sx * -0.18, 0), swatch="hair_chestnut")
            add_box(bm, (0.044, 0.022, 0.028), center=(sx * 0.066, -0.162, 0.016), swatch="shadow_navy")
            add_box(bm, (0.016, 0.016, 0.016), center=(sx * 0.072, -0.172, 0.020), swatch="compass_gold")
        # Bold sculpted Handlebar Hunter Mustache sweeping outward with curled tips!
        add_box(bm, (0.145, 0.068, 0.052), center=(0, -0.175, -0.044), swatch="hair_chestnut", taper_top=0.88)
        for sx in (-1.0, 1.0):
            add_box(bm, (0.095, 0.055, 0.042), center=(sx * 0.105, -0.165, -0.052), rot=(0, sx * -0.28, sx * 0.28), swatch="hair_espresso", taper_top=0.55)
            add_box(bm, (0.052, 0.042, 0.032), center=(sx * 0.152, -0.148, -0.038), rot=(0, sx * 0.55, sx * 0.42), swatch="hair_chestnut", taper_top=0.4)
        # Rugged angular chin-tuft / goatee beneath lower lip
        add_box(bm, (0.095, 0.065, 0.065), center=(0, -0.148, -0.108), swatch="hair_espresso", taper_top=1.25)
        # Diagonal veteran hunter scar across right cheek
        add_box(bm, (0.014, 0.018, 0.078), center=(-0.092, -0.158, -0.008), rot=(0, 0.36, 0), swatch="clay_terracotta")

    def face_sera(bm):
        """Sera (Tide-Mariner): Upward-flowing faceted aqua & seafoam water hair with rising crests & droplets!"""
        # Translucent & bright aqua water base wrapping crown
        add_icosphere(bm, 1, 0.175, scale=(1.04, 1.05, 0.72), center=(0, 0.018, 0.095), swatch="water_aqua")
        # Flowing UPWARD wave-crest plumes surging skyward instead of hanging down!
        plumes = [
            ((0.0, 0.02, 0.24), (0.14, 0.14, 0.24), (-0.18, 0.0, 0.0), "lagoon_aqua", 0),
            ((-0.095, 0.01, 0.22), (0.11, 0.12, 0.22), (-0.12, -0.32, 0.15), "water_turquoise", 0),
            ((0.095, 0.01, 0.22), (0.11, 0.12, 0.22), (-0.12, 0.32, -0.15), "water_turquoise", 0),
            ((0.0, 0.11, 0.20), (0.13, 0.12, 0.22), (-0.42, 0.0, 0.0), "glass_cyan", 2),
            ((-0.06, -0.07, 0.21), (0.09, 0.10, 0.19), (0.22, -0.22, 0.1), "glass_cyan", 2),
            ((0.065, -0.065, 0.20), (0.085, 0.095, 0.18), (0.25, 0.22, -0.1), "lagoon_aqua", 0),
        ]
        for ctr, sz, rot, sw, midx in plumes:
            add_box(bm, sz, center=ctr, rot=rot, swatch=sw, taper_top=0.22, mat_idx=midx)
        # Bright seafoam crest tips + sculpted upward-floating water droplets around her hair!
        for tip_pos, sc in [
            ((0.0, 0.04, 0.37), 0.048),
            ((-0.13, 0.02, 0.34), 0.038),
            ((0.13, 0.02, 0.34), 0.038),
            ((0.0, 0.16, 0.32), 0.04),
            ((-0.07, -0.06, 0.35), 0.028),
            ((0.08, -0.04, 0.39), 0.026),
            ((0.02, 0.09, 0.44), 0.024),
        ]:
            add_icosphere(bm, 0, sc, scale=(0.8, 0.8, 1.35), center=tip_pos, swatch="solis_foam", mat_idx=1)
        # Crisp expressive sea-teal eyes with delicate aqua brows & warm smile
        for sx in (-1.0, 1.0):
            add_box(bm, (0.048, 0.024, 0.034), center=(sx * 0.066, -0.164, 0.016), swatch="lagoon_aqua")
            add_box(bm, (0.018, 0.022, 0.018), center=(sx * 0.073, -0.173, 0.022), swatch="solis_foam")
            add_box(bm, (0.064, 0.020, 0.015), center=(sx * 0.068, -0.165, 0.049), rot=(0, sx * 0.12, 0), swatch="pelagic_indigo")
        add_box(bm, (0.074, 0.020, 0.018), center=(0, -0.159, -0.056), swatch="coral_salmon")

    def face_lyra(bm):
        """Lyra (Wild-Naturalist): Soft feminine face, parted bangs & high flowing flower-adorned ponytail!"""
        # Warm chestnut hair cap + graceful side-swept bangs framing cheeks
        add_icosphere(bm, 1, 0.176, scale=(1.04, 1.05, 0.80), center=(0, 0.025, 0.085), swatch="hair_chestnut")
        for sx in (-1.0, 1.0):
            # Cheek-framing locks + swept front bangs
            add_box(bm, (0.062, 0.095, 0.16), center=(sx * 0.148, -0.055, 0.015), rot=(0.12, sx * -0.15, 0), swatch="hair_chestnut", taper_top=1.18)
            add_box(bm, (0.088, 0.052, 0.052), center=(sx * 0.068, -0.142, 0.112), rot=(0.25, sx * 0.25, 0), swatch="wood_crate_dark")
            # Expressive forest-dark eyes, soft brows & warm rosy blush
            add_box(bm, (0.046, 0.024, 0.034), center=(sx * 0.066, -0.164, 0.016), swatch="shadow_navy")
            add_box(bm, (0.018, 0.022, 0.018), center=(sx * 0.072, -0.173, 0.022), swatch="snow_lit")
            add_box(bm, (0.060, 0.020, 0.015), center=(sx * 0.068, -0.165, 0.048), rot=(0, sx * 0.14, 0), swatch="hair_chestnut")
            add_box(bm, (0.048, 0.018, 0.024), center=(sx * 0.104, -0.156, -0.022), swatch="lotus_blush")
        # Gentle friendly smile
        add_box(bm, (0.068, 0.020, 0.016), center=(0, -0.159, -0.056), swatch="coral_salmon")

        # High flowing low-poly ponytail sweeping gracefully to the right-back (visible even from front-3/4!)
        add_icosphere(bm, 1, 0.10, scale=(1.05, 1.15, 0.95), center=(0.04, 0.19, 0.115), swatch="hair_chestnut")
        add_box(bm, (0.15, 0.12, 0.26), center=(0.11, 0.24, -0.02), rot=(0.35, -0.34, 0.22), swatch="hair_chestnut", taper_top=1.22)
        add_box(bm, (0.12, 0.095, 0.21), center=(0.19, 0.26, -0.20), rot=(0.18, -0.25, 0.15), swatch="hair_espresso", taper_top=1.35)

        # Vibrant faceted wildflower crown & ponytail flower band!
        flowers = [
            ((0.04, 0.175, 0.185), "hibiscus_red", "copper_glow", 0.062),
            ((-0.075, 0.145, 0.155), "flower_violet", "lotus_blush", 0.052),
            ((0.115, 0.145, 0.155), "lotus_blush", "copper_glow", 0.052),
            ((-0.115, -0.02, 0.168), "flannel_coral", "copper_glow", 0.050),
            ((0.115, -0.03, 0.165), "flower_violet", "leaf_lime", 0.048),
            ((0.0, -0.08, 0.188), "lotus_blush", "copper_glow", 0.044),
        ]
        for fpos, petal_sw, core_sw, rad in flowers:
            add_icosphere(bm, 0, rad, scale=(1.15, 0.65, 1.15), center=fpos, swatch=petal_sw)
            add_icosphere(bm, 0, rad * 0.48, center=(fpos[0], fpos[1] - 0.015, fpos[2] + 0.01), swatch=core_sw)
        # Sage & lime leaves tucked around flowers
        for lpos, lrot in [
            ((-0.05, 0.18, 0.195), (0.2, -0.4, 0.3)),
            ((0.09, 0.18, 0.195), (0.2, 0.4, -0.3)),
            ((-0.14, 0.02, 0.175), (-0.1, -0.5, 0.4)),
            ((0.14, 0.02, 0.175), (-0.1, 0.5, -0.4)),
        ]:
            add_box(bm, (0.048, 0.10, 0.02), center=lpos, rot=lrot, swatch="leaf_lime", taper_top=0.35)

    # =========================================================================
    # UNIQUE HERO WEAPONS (mounted on upright identity socket_hand_r / socket_hand_l)
    # In Blender space: -Y = forward (Three.js +Z), +Z = up (Three.js +Y)
    # =========================================================================

    def weapon_kael_dagger(bm):
        """Kael's Climbing Piton-Dagger (mounted in BOTH hands for Twin Climbing Daggers!)."""
        # Wrapped leather handle gripped in fist at origin, pointing boldly forward (-Y) & slightly up
        add_cylinder(bm, 6, 0.026, 0.024, 0.18, center=(0, 0.0, 0.0), rot=(math.pi / 2, 0, 0), swatch="leather_dark")
        add_icosphere(bm, 0, 0.036, center=(0, 0.095, 0.0), swatch="brass_bright")
        # Angled brass crossguard
        add_box(bm, (0.11, 0.028, 0.038), center=(0, -0.085, 0.0), swatch="compass_gold")
        # Bold faceted alpine climbing blade extending clearly forward (-Y)
        add_box(bm, (0.026, 0.40, 0.068), center=(0, -0.29, 0.015), rot=(0.06, 0, 0), swatch="granite_lit", taper_top=0.32)
        add_box(bm, (0.018, 0.17, 0.056), center=(0, -0.48, 0.042), rot=(0.32, 0, 0), swatch="snow_lit", taper_top=0.16)
        # Climbing piton hook spur along bottom edge
        add_box(bm, (0.022, 0.075, 0.092), center=(0, -0.34, -0.048), rot=(-0.45, 0, 0), swatch="iron_dark", taper_top=0.25)

    def weapon_bram_wrench_hammer(bm):
        """Bram's Brass Wrench-Hammer (gripped right-side-up, heavy brass hammer & forked wrench forward!)."""
        # Sturdy leather-wrapped shaft extending forward (-Y) and angled slightly upward (+Z)
        add_cylinder(bm, 6, 0.028, 0.032, 0.62, center=(0, -0.20, 0.08), rot=(math.pi / 2 - 0.35, 0, 0), swatch="leather_brown")
        add_cylinder(bm, 6, 0.038, 0.038, 0.09, center=(0, 0.09, -0.02), rot=(math.pi / 2 - 0.35, 0, 0), swatch="iron_dark")
        # Central brass cog hub at front-top of shaft
        add_cylinder(bm, 8, 0.082, 0.082, 0.085, center=(0, -0.48, 0.18), rot=(0, math.pi / 2, 0), swatch="brass_bright")
        # Heavy octagonal brass hammer face pointing UP-FORWARD (+Z)
        add_cylinder(bm, 8, 0.088, 0.078, 0.20, center=(0, -0.48, 0.30), swatch="larch_gold")
        add_cylinder(bm, 8, 0.098, 0.098, 0.038, center=(0, -0.48, 0.40), swatch="copper_glow")
        # Forked crescent wrench jaws on underside (-Z)
        add_box(bm, (0.065, 0.13, 0.095), center=(0, -0.48, 0.09), swatch="bronze_lit")
        add_box(bm, (0.058, 0.044, 0.125), center=(0, -0.54, 0.01), rot=(0.24, 0, 0), swatch="brass_bright", taper_top=0.65)
        add_box(bm, (0.058, 0.044, 0.125), center=(0, -0.42, 0.01), rot=(-0.24, 0, 0), swatch="brass_bright", taper_top=0.65)

    def weapon_sera_tide_orb(bm):
        """Sera's Water Splash Focus Prism (floating aqua crystal + orbiting foam shards)."""
        add_icosphere(bm, 0, 0.10, scale=(0.88, 1.15, 0.88), center=(0, -0.18, 0.04), swatch="lagoon_aqua", mat_idx=2)
        add_icosphere(bm, 0, 0.055, center=(0, -0.18, 0.04), swatch="biolum_cyan", mat_idx=1)
        for pos in [(0.12, -0.20, 0.08), (-0.11, -0.16, -0.02), (0.02, -0.28, 0.11)]:
            add_icosphere(bm, 0, 0.028, scale=(0.7, 1.3, 0.7), center=pos, swatch="solis_foam", mat_idx=1)

    def weapon_lyra_shortbow(bm):
        """Lyra's Woodland Cedar Shortbow (held cleanly forward-outward in left hand with nocked arrow!)."""
        ox, oy = 0.055, -0.12
        # Central sage-wrapped grip
        add_cylinder(bm, 6, 0.026, 0.026, 0.19, center=(ox, oy, 0.0), swatch="leaf_sage")
        # Upper & lower curved cedar bow limbs
        add_box(bm, (0.038, 0.046, 0.36), center=(ox, oy + 0.04, 0.23), rot=(0.35, 0, 0), swatch="wood_cedar_lit", taper_top=0.65)
        add_box(bm, (0.032, 0.040, 0.28), center=(ox, oy + 0.15, 0.46), rot=(0.78, 0, 0), swatch="wood_cedar_warm", taper_top=0.5)
        add_box(bm, (0.038, 0.046, 0.36), center=(ox, oy + 0.04, -0.23), rot=(-0.35, 0, 0), swatch="wood_cedar_lit", taper_top=0.65)
        add_box(bm, (0.032, 0.040, 0.28), center=(ox, oy + 0.15, -0.46), rot=(-0.78, 0, 0), swatch="wood_cedar_warm", taper_top=0.5)
        # Golden horn limb tips
        for sz in (0.56, -0.56):
            add_icosphere(bm, 0, 0.032, center=(ox, oy + 0.24, sz), swatch="larch_gold")
        # Taut cream bowstring
        add_cylinder(bm, 4, 0.009, 0.009, 1.10, center=(ox, oy + 0.24, 0.0), swatch="cloth_cream")
        # Nocked woodland arrow pointing cleanly forward (-Y)
        add_cylinder(bm, 5, 0.014, 0.014, 0.56, center=(ox + 0.028, oy - 0.03, 0.02), rot=(math.pi / 2, 0, 0), swatch="wood_cedar_lit")
        add_box(bm, (0.032, 0.082, 0.026), center=(ox + 0.028, oy - 0.32, 0.02), swatch="snow_lit", taper_top=0.15)
        add_box(bm, (0.048, 0.082, 0.014), center=(ox + 0.028, oy + 0.20, 0.02), swatch="leaf_lime")

    make_and_export("face_kael.glb", "FaceKael", face_kael, 1.4, -1.6)
    make_and_export("face_bram.glb", "FaceBram", face_bram, 2.4, -1.6)
    make_and_export("face_sera.glb", "FaceSera", face_sera, 3.4, -1.6, use_emissive=True, use_glass=True)
    make_and_export("face_lyra.glb", "FaceLyra", face_lyra, 4.4, -1.6)

    make_and_export("weapon_kael_dagger.glb", "WeaponKaelDagger", weapon_kael_dagger, 1.4, -3.0)
    make_and_export("weapon_bram_wrench_hammer.glb", "WeaponBramWrenchHammer", weapon_bram_wrench_hammer, 2.4, -3.0)
    make_and_export("weapon_sera_tide_orb.glb", "WeaponSeraTideOrb", weapon_sera_tide_orb, 3.4, -3.0, use_emissive=True, use_glass=True)
    make_and_export("weapon_lyra_shortbow.glb", "WeaponLyraShortbow", weapon_lyra_shortbow, 4.4, -3.0)

    save_blend_file("characters")
    return exported


if __name__ == "__main__":
    generate_all_characters()
