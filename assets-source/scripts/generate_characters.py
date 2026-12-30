"""
Stylized Hand-Painted Smooth 3D Character Generator for The Sundered Compass v2.1.0!

Re-sculpts:
  - avatar_base.glb (22-bone shared rig, athletic sculpted smooth proportions, layered
    tunic/belt/boots/bracers, 6 smooth NLA animations including a rich 96-frame breathing
    & horizon-glance idle, and exact [0,0,0,1] world-identity attachment sockets!)
  - Unique Picture-1 Sculpted Hero Faces & Hair (Kael, Bram, Sera swirling upward water
    wave hair, Lyra wildflower-braided ponytail)
  - Unique Picture-1 Signature Weapons (Kael Twin Curved Climbing Picks, Bram oversized
    Brass Wrench-Hammer, Sera Gilded Tide Spear/Harpoon, Lyra Recurve Cedar Shortbow)
  - Smooth stylized Hats, Backpacks, Cloaks & NPC Accessories
Saves source scene to assets-source/blend/characters.blend.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Vector, Euler

from palette import (
    clear_scene,
    get_palette_materials,
    add_box,
    add_cylinder,
    add_icosphere,
    add_uv_sphere,
    add_capsule,
    add_ribbon_segment,
    finalize_bmesh_to_object,
    export_objects_to_glb,
    save_blend_file,
)


def _add_weighted_part(bm, weight_map, bone_name, verts):
    for v in verts:
        weight_map[v] = bone_name


def _create_wayfarer_rig_and_mesh():
    """Build smooth sculpted stylized adventurer humanoid (~3,100 tris) matching Picture 1."""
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
    make_bone("Pelvis", (0, 0, 0.80), (0, 0, 0.98), "Root")
    make_bone("Spine", (0, 0, 0.98), (0, 0, 1.19), "Pelvis")
    make_bone("Chest", (0, 0, 1.19), (0, 0, 1.44), "Spine")
    make_bone("Neck", (0, 0, 1.44), (0, 0, 1.52), "Chest")
    make_bone("Head", (0, 0, 1.52), (0, 0, 1.76), "Neck")

    # Upright world-identity [0,0,0,1] sockets!
    b_head_sock = make_bone("socket_head", (0, 0, 1.68), (0, 0, 1.82), "Head", deform=False)
    b_head_sock.roll = 0.0
    b_face_sock = make_bone("socket_face", (0, 0, 1.63), (0, 0, 1.77), "Head", deform=False)
    b_face_sock.roll = 0.0
    make_bone("socket_back", (0, 0.16, 1.26), (0, 0.28, 1.26), "Chest", deform=False)

    for side, sx in (("L", 1.0), ("R", -1.0)):
        make_bone(f"Shoulder.{side}", (sx * 0.14, 0, 1.38), (sx * 0.25, 0, 1.36), "Chest")
        make_bone(f"UpperArm.{side}", (sx * 0.25, 0, 1.36), (sx * 0.29, 0, 1.08), f"Shoulder.{side}")
        make_bone(f"Forearm.{side}", (sx * 0.29, 0, 1.08), (sx * 0.30, -0.02, 0.84), f"UpperArm.{side}")
        make_bone(f"Hand.{side}", (sx * 0.30, -0.02, 0.84), (sx * 0.30, -0.03, 0.72), f"Forearm.{side}")

        make_bone(f"Thigh.{side}", (sx * 0.115, 0, 0.80), (sx * 0.125, 0, 0.45), "Pelvis")
        make_bone(f"Shin.{side}", (sx * 0.125, 0, 0.45), (sx * 0.125, 0.01, 0.13), f"Thigh.{side}")
        make_bone(f"Foot.{side}", (sx * 0.125, 0.01, 0.13), (sx * 0.125, -0.14, 0.05), f"Shin.{side}")

    b_hr = make_bone("socket_hand_r", (-0.30, -0.05, 0.77), (-0.30, -0.05, 0.91), "Hand.R", deform=False)
    b_hr.roll = 0.0
    b_hl = make_bone("socket_hand_l", (0.30, -0.05, 0.77), (0.30, -0.05, 0.91), "Hand.L", deform=False)
    b_hl.roll = 0.0

    bpy.ops.object.mode_set(mode="OBJECT")

    # 2. Smooth Sculpted Stylized Humanoid BMesh (~3,100 tris)
    bm = bmesh.new()
    v_bone = {}

    def part(bone, fn, *args, **kwargs):
        verts, _faces = fn(bm, *args, **kwargs)
        _add_weighted_part(bm, v_bone, bone, verts)

    # Contoured hips, flared tunic hem, sturdy leather belt, pouches & brass buckle
    part("Pelvis", add_cylinder, segments=12, radius1=0.205, radius2=0.18, depth=0.22, center=(0, 0, 0.84), swatch="cloth_indigo")
    part("Pelvis", add_cylinder, segments=12, radius1=0.215, radius2=0.195, depth=0.12, center=(0, 0, 0.88), swatch="flannel_coral")
    part("Pelvis", add_cylinder, segments=14, radius1=0.202, radius2=0.202, depth=0.068, center=(0, 0, 0.95), swatch="leather_brown")
    part("Pelvis", add_box, size=(0.088, 0.045, 0.072), center=(0, -0.195, 0.95), swatch="brass_bright")
    # Side hip leather pouches
    part("Pelvis", add_box, size=(0.075, 0.095, 0.115), center=(-0.195, -0.04, 0.89), rot=(0, 0.15, 0), swatch="leather_dark")
    part("Pelvis", add_box, size=(0.075, 0.095, 0.115), center=(0.195, -0.04, 0.89), rot=(0, -0.15, 0), swatch="leather_brown")

    # Tapered athletic waist & sculpted vest torso
    part("Spine", add_cylinder, segments=12, radius1=0.185, radius2=0.212, depth=0.23, center=(0, 0, 1.075), swatch="flannel_coral")
    part("Spine", add_cylinder, segments=12, radius1=0.192, radius2=0.205, depth=0.055, center=(0, 0, 1.06), swatch="cloth_indigo")

    # Sculpted broad chest, open V-collar shirt, layered harness & brass clasp
    part("Chest", add_uv_sphere, u_segments=14, v_rings=10, radius=0.235, scale=(1.02, 0.72, 0.72), center=(0, 0, 1.30), swatch="flannel_coral")
    part("Chest", add_cylinder, segments=12, radius1=0.212, radius2=0.232, depth=0.22, center=(0, 0, 1.28), swatch="flannel_coral")
    # Sculpted open adventurer collar
    part("Chest", add_cylinder, segments=12, radius1=0.135, radius2=0.152, depth=0.07, center=(0, -0.015, 1.425), swatch="cloth_indigo")
    part("Chest", add_uv_sphere, u_segments=10, v_rings=6, radius=0.085, scale=(1.0, 0.55, 1.0), center=(0, -0.13, 1.39), swatch="skin_warm")
    # Crossed leather adventurer straps & brass pin
    part("Chest", add_box, size=(0.052, 0.31, 0.35), center=(0, -0.005, 1.27), rot=(0, 0.56, 0), swatch="leather_dark")
    part("Chest", add_box, size=(0.052, 0.31, 0.35), center=(0, -0.005, 1.27), rot=(0, -0.56, 0), swatch="leather_dark")
    part("Chest", add_cylinder, segments=10, radius1=0.036, radius2=0.036, depth=0.025, center=(0, -0.165, 1.27), rot=(math.pi / 2, 0, 0), swatch="brass_bright")

    # Smooth sculpted neck & expressive rounded stylized head (ZERO blocky cube!)
    part("Neck", add_cylinder, segments=10, radius1=0.072, radius2=0.068, depth=0.12, center=(0, 0, 1.475), swatch="skin_warm")
    part("Head", add_uv_sphere, u_segments=16, v_rings=12, radius=0.152, scale=(0.91, 0.94, 1.08), center=(0, -0.008, 1.64), swatch="skin_warm")
    # Tapered soft jawline & chin contour
    part("Head", add_uv_sphere, u_segments=12, v_rings=8, radius=0.115, scale=(0.86, 0.88, 0.72), center=(0, -0.028, 1.555), swatch="skin_warm")
    # Sculpted nose & ears
    part("Head", add_uv_sphere, u_segments=8, v_rings=6, radius=0.026, scale=(0.85, 1.25, 1.25), center=(0, -0.150, 1.622), swatch="skin_tan")
    for sx in (-1.0, 1.0):
        part("Head", add_uv_sphere, u_segments=8, v_rings=6, radius=0.032, scale=(0.65, 0.88, 1.22), center=(sx * 0.138, 0.005, 1.632), swatch="skin_tan")
        # Clean subtle base eyes (used by NPCs; heroes overlay rich sculpted face_*.glb)
        part("Head", add_uv_sphere, u_segments=8, v_rings=6, radius=0.020, scale=(1.05, 0.55, 1.05), center=(sx * 0.056, -0.138, 1.644), swatch="shadow_navy")

    # Smooth Sculpted Tapered Limbs, Rolled Sleeves, Bracers & Cuffed Boots
    for side, sx in (("L", 1.0), ("R", -1.0)):
        # Rounded shoulder & rolled-sleeve upper arm
        part(f"Shoulder.{side}", add_uv_sphere, u_segments=12, v_rings=8, radius=0.088, scale=(1.05, 0.92, 0.95), center=(sx * 0.235, 0, 1.36), swatch="flannel_coral")
        part(f"UpperArm.{side}", add_capsule, (sx * 0.25, 0, 1.35), (sx * 0.285, -0.005, 1.12), 0.072, 0.062, segments=10, swatch="flannel_coral")
        part(f"UpperArm.{side}", add_cylinder, segments=10, radius1=0.069, radius2=0.069, depth=0.042, center=(sx * 0.285, -0.005, 1.11), swatch="wood_cedar_lit")
        # Bare/wrapped forearm + leather adventurer bracer + smooth sculpted hand/glove
        part(f"Forearm.{side}", add_capsule, (sx * 0.288, -0.005, 1.08), (sx * 0.30, -0.018, 0.85), 0.058, 0.048, segments=10, swatch="skin_warm")
        part(f"Forearm.{side}", add_cylinder, segments=10, radius1=0.056, radius2=0.062, depth=0.11, center=(sx * 0.298, -0.016, 0.90), swatch="leather_dark")
        part(f"Hand.{side}", add_uv_sphere, u_segments=10, v_rings=8, radius=0.052, scale=(0.82, 0.96, 1.18), center=(sx * 0.30, -0.025, 0.785), swatch="leather_brown")
        part(f"Hand.{side}", add_uv_sphere, u_segments=8, v_rings=6, radius=0.024, scale=(0.85, 1.1, 1.1), center=(sx * 0.268, -0.048, 0.795), swatch="skin_warm")

        # Tapered athletic legs + knee guard + cuffed lace-up adventurer boots
        part(f"Thigh.{side}", add_capsule, (sx * 0.118, 0, 0.79), (sx * 0.125, 0, 0.46), 0.088, 0.072, segments=10, swatch="cloth_indigo")
        part(f"Shin.{side}", add_capsule, (sx * 0.125, 0, 0.44), (sx * 0.125, 0.005, 0.13), 0.072, 0.058, segments=10, swatch="leather_brown")
        part(f"Shin.{side}", add_cylinder, segments=10, radius1=0.078, radius2=0.086, depth=0.068, center=(sx * 0.125, 0.002, 0.42), swatch="wood_cedar_warm")
        part(f"Foot.{side}", add_uv_sphere, u_segments=10, v_rings=8, radius=0.066, scale=(0.94, 1.85, 0.78), center=(sx * 0.125, -0.055, 0.068), swatch="leather_brown")
        part(f"Foot.{side}", add_cylinder, segments=10, radius1=0.068, radius2=0.068, depth=0.032, center=(sx * 0.125, -0.055, 0.016), swatch="leather_dark")

    # Convert to smooth-shaded crease-split mesh while preserving vertex-index -> bone weights
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    idx_to_bone = {v.index: v_bone[v] for v in bm.verts if v in v_bone}

    for f in bm.faces:
        f.smooth = True

    mesh = bpy.data.meshes.new("AvatarBaseMesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    mat_matte, _, _ = get_palette_materials()
    mesh.materials.append(mat_matte)

    mesh_obj = bpy.data.objects.new("AvatarBase", mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)

    bone_groups = {}
    for b_idx, b_name in idx_to_bone.items():
        if b_name not in bone_groups:
            bone_groups[b_name] = mesh_obj.vertex_groups.new(name=b_name)
        bone_groups[b_name].add([b_idx], 1.0, "REPLACE")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj

    _author_avatar_animations(arm_obj)
    return arm_obj, mesh_obj


def _author_avatar_animations(arm_obj):
    """Build 6 smooth looping animations including a rich 96-frame breathing/glance RPG idle!"""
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

    # 1) Rich 96-frame expressive RPG idle (breathing, weight shift, shoulder rise, horizon glances!)
    def anim_idle():
        # Keyframes at 1, 25, 49, 73, 96 for silky breathing + curious look-around
        frames = [
            # (frame, breath, sway, head_yaw, head_tilt)
            (1,   0.0,  0.0,   0.00,  0.00),
            (13,  0.8,  0.5,   0.09,  0.03),
            (25,  1.0,  1.0,   0.17,  0.05),
            (37,  0.2,  0.4,   0.06,  0.01),
            (49, -0.7,  0.0,  -0.04, -0.02),
            (61,  0.5, -0.6,  -0.16, -0.05),
            (73,  1.0, -1.0,  -0.18, -0.04),
            (85,  0.3, -0.4,  -0.06, -0.01),
            (96,  0.0,  0.0,   0.00,  0.00),
        ]
        for f, br, sw, hy, ht in frames:
            key_bone("Pelvis", f, rot=(0.02 * br, 0.045 * sw, 0.04 * sw), loc=(0.018 * sw, 0.0, 0.022 * br))
            key_bone("Spine", f, rot=(-0.03 * br, -0.025 * sw, -0.03 * sw))
            key_bone("Chest", f, rot=(-0.055 * br, -0.03 * sw, -0.04 * sw))
            key_bone("Head", f, rot=(-0.04 * br, ht, hy))
            key_bone("Shoulder.L", f, rot=(0.0, 0.0, 0.05 * br))
            key_bone("Shoulder.R", f, rot=(0.0, 0.0, -0.05 * br))
            key_bone("UpperArm.L", f, rot=(-0.10 + 0.08 * br, 0.0, -0.10 - 0.04 * br))
            key_bone("Forearm.L", f, rot=(-0.22 - 0.06 * br, 0.0, 0.0))
            key_bone("UpperArm.R", f, rot=(-0.12 - 0.08 * br, 0.0, 0.10 + 0.04 * br))
            key_bone("Forearm.R", f, rot=(-0.26 - 0.06 * br, 0.0, 0.0))
            key_bone("Thigh.L", f, rot=(-0.05 * sw, 0.0, -0.03 * sw))
            key_bone("Shin.L", f, rot=(max(0.0, 0.08 * sw), 0.0, 0.0))
            key_bone("Thigh.R", f, rot=(0.05 * sw, 0.0, -0.03 * sw))
            key_bone("Shin.R", f, rot=(max(0.0, -0.08 * sw), 0.0, 0.0))

    # 2) walk (32 frames)
    def anim_walk():
        keys = [
            (1, 0.50, -0.50, 0.02),
            (9, 0.00, 0.00, 0.055),
            (17, -0.50, 0.50, 0.02),
            (25, 0.00, 0.00, 0.055),
            (32, 0.50, -0.50, 0.02),
        ]
        for f, leg_l, leg_r, bob in keys:
            key_bone("Pelvis", f, rot=(0.04, 0, leg_l * 0.12), loc=(0, 0, bob))
            key_bone("Chest", f, rot=(0.06, 0, -leg_l * 0.14))
            key_bone("Thigh.L", f, rot=(leg_l, 0, 0))
            key_bone("Shin.L", f, rot=(max(0.0, -leg_l * 0.8), 0, 0))
            key_bone("Thigh.R", f, rot=(leg_r, 0, 0))
            key_bone("Shin.R", f, rot=(max(0.0, -leg_r * 0.8), 0, 0))
            key_bone("UpperArm.L", f, rot=(-leg_l * 0.75, 0, -0.07))
            key_bone("Forearm.L", f, rot=(-0.28, 0, 0))
            key_bone("UpperArm.R", f, rot=(-leg_r * 0.75, 0, 0.07))
            key_bone("Forearm.R", f, rot=(-0.28, 0, 0))

    # 3) run (20 frames)
    def anim_run():
        keys = [
            (1, 0.85, -0.80, 0.02),
            (6, 0.05, -0.10, 0.095),
            (11, -0.80, 0.85, 0.02),
            (16, -0.10, 0.05, 0.095),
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

    # 6) interact / attack flourish (30 frames)
    def anim_interact():
        keys = [
            (1, 0.0, -0.8, -0.4),
            (10, 0.22, -1.55, -0.85),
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

    build_action("idle", 96, anim_idle)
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
    return finalize_bmesh_to_object(
        name,
        bm,
        ground_origin=False,
        center_xy=False,
        use_emissive=use_emissive,
        use_glass=use_glass,
    )


def generate_all_characters():
    clear_scene()
    exported = []

    arm_obj, mesh_obj = _create_wayfarer_rig_and_mesh()
    exported.append(export_objects_to_glb([arm_obj, mesh_obj], "characters", "avatar_base.glb", has_armature=True))

    def make_and_export(filename, obj_name, fn, grid_x, grid_y=0.0, use_emissive=False, use_glass=False):
        obj = _build_attachment(obj_name, fn, use_emissive=use_emissive, use_glass=use_glass)
        exported.append(export_objects_to_glb([obj], "characters", filename, has_armature=False))
        obj.location = (grid_x, grid_y, 1.5)
        return obj

    # --- NPC Hair & Smooth Stylized Hats (matching Picture 1!) ---
    def hair_traveler_bun(bm):
        add_uv_sphere(bm, 14, 10, 0.158, scale=(1.02, 1.02, 0.65), center=(0, 0.015, 0.05), swatch="hair_chestnut")
        add_uv_sphere(bm, 12, 8, 0.075, scale=(0.95, 1.05, 0.90), center=(0, 0.08, 0.145), swatch="hair_espresso")
        add_cylinder(bm, 10, 0.055, 0.055, 0.025, center=(0, 0.07, 0.10), swatch="flannel_coral")
        add_uv_sphere(bm, 12, 8, 0.125, scale=(0.95, 0.68, 0.85), center=(0, -0.09, -0.13), swatch="hair_chestnut")

    def hair_bob_braid(bm):
        add_uv_sphere(bm, 14, 10, 0.165, scale=(1.02, 1.04, 0.84), center=(0, 0.02, 0.03), swatch="hair_chestnut")
        add_capsule(bm, (0, 0.14, 0.0), (0, 0.19, -0.22), 0.055, 0.032, segments=10, swatch="hair_chestnut")
        add_uv_sphere(bm, 8, 6, 0.032, center=(0, 0.19, -0.22), swatch="compass_gold")

    def hat_scout_brim(bm):
        # Picture-1 Kael's classic wide-brim adventurer fedora (generous crown cleanly encloses hair!)
        add_cylinder(bm, 18, 0.34, 0.30, 0.030, center=(0, 0, 0.045), swatch="wood_cedar_warm")
        add_cylinder(bm, 16, 0.196, 0.165, 0.175, center=(0, 0, 0.135), swatch="sand_tan")
        add_cylinder(bm, 16, 0.202, 0.198, 0.042, center=(0, 0, 0.075), swatch="leather_brown")
        add_uv_sphere(bm, 12, 8, 0.164, scale=(1.0, 1.04, 0.35), center=(0, 0, 0.22), swatch="sand_tan")

    def hat_tinker_goggles(bm):
        # Picture-1 Bram's rugged wide-brim hunter hat + gleaming brass clockwork goggles!
        add_cylinder(bm, 18, 0.30, 0.25, 0.03, center=(0, 0, 0.025), swatch="leather_brown")
        add_cylinder(bm, 16, 0.168, 0.142, 0.15, center=(0, 0, 0.10), swatch="leather_dark")
        add_cylinder(bm, 16, 0.174, 0.174, 0.04, center=(0, 0, 0.065), swatch="wood_crate_dark")
        for sx in (-0.068, 0.068):
            add_cylinder(bm, 14, 0.052, 0.052, 0.055, center=(sx, -0.155, 0.088), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
            add_cylinder(bm, 14, 0.038, 0.038, 0.060, center=(sx, -0.158, 0.088), rot=(math.pi / 2, 0, 0), swatch="biolum_cyan", mat_idx=1)

    def hat_mariner_cap(bm):
        add_cylinder(bm, 16, 0.158, 0.195, 0.10, center=(0, 0.01, 0.07), swatch="cloth_indigo")
        add_uv_sphere(bm, 14, 8, 0.195, scale=(1.0, 1.0, 0.25), center=(0, 0.01, 0.125), swatch="stucco_white")
        add_cylinder(bm, 14, 0.16, 0.14, 0.024, center=(0, -0.12, 0.02), rot=(0.18, 0, 0), swatch="leather_dark")
        add_uv_sphere(bm, 10, 6, 0.034, center=(0, -0.175, 0.08), swatch="compass_gold")

    def hat_naturalist_hood(bm):
        add_uv_sphere(bm, 14, 10, 0.195, scale=(1.04, 1.12, 0.96), center=(0, 0.03, -0.005), swatch="leaf_sage")
        add_cylinder(bm, 12, 0.21, 0.175, 0.11, center=(0, 0.02, -0.145), swatch="leaf_pine_shadow")
        add_capsule(bm, (0.02, 0.04, 0.16), (0.14, 0.08, 0.24), 0.035, 0.008, segments=8, swatch="leaf_chartreuse")

    # --- Smooth Stylized Backpacks & Cloak ---
    def backpack_scout_trail(bm):
        # Picture-1 Kael's canvas trail pack + bedroll + coiled rope!
        add_box(bm, (0.31, 0.16, 0.39), center=(0, 0.09, 0.0), swatch="wood_cedar_warm", taper_top=0.92)
        add_box(bm, (0.33, 0.18, 0.09), center=(0, 0.09, 0.17), swatch="leather_brown")
        add_cylinder(bm, 14, 0.068, 0.068, 0.39, center=(0, 0.09, 0.25), rot=(0, math.pi / 2, 0), swatch="cloth_cream")
        for sx in (-0.10, 0.10):
            add_box(bm, (0.036, 0.19, 0.41), center=(sx, 0.085, 0.0), swatch="leather_dark")
        # Coiled hemp climbing rope clipped on right hip/pack
        add_cylinder(bm, 14, 0.085, 0.085, 0.045, center=(-0.19, 0.06, -0.14), rot=(0, math.pi / 2, 0), swatch="rope_hemp")
        add_cylinder(bm, 12, 0.045, 0.045, 0.052, center=(-0.19, 0.06, -0.14), rot=(0, math.pi / 2, 0), swatch="wood_crate_dark")

    def backpack_tinker_satchel(bm):
        add_box(bm, (0.34, 0.16, 0.35), center=(0, 0.09, -0.02), swatch="leather_brown")
        add_box(bm, (0.29, 0.08, 0.15), center=(0, 0.18, -0.07), swatch="wood_crate_dark")
        add_cylinder(bm, 14, 0.095, 0.095, 0.035, center=(-0.08, 0.19, 0.10), rot=(math.pi / 2, 0, 0), swatch="brass_bright")
        add_cylinder(bm, 10, 0.042, 0.042, 0.045, center=(-0.08, 0.19, 0.10), rot=(math.pi / 2, 0, 0), swatch="iron_dark")

    def backpack_mariner_drybag(bm):
        add_cylinder(bm, 14, 0.13, 0.125, 0.42, center=(0, 0.11, 0.02), swatch="kelp_olive")
        add_cylinder(bm, 14, 0.135, 0.135, 0.05, center=(0, 0.11, 0.22), swatch="cloth_indigo")
        add_cylinder(bm, 14, 0.10, 0.10, 0.045, center=(0, 0.23, 0.06), rot=(math.pi / 2, 0, 0), swatch="rope_hemp")
        add_uv_sphere(bm, 12, 8, 0.062, center=(0.13, 0.15, -0.09), swatch="lagoon_aqua")

    def backpack_naturalist_basket(bm):
        # Picture-1 Lyra's woven herb & wildflower basket!
        add_cylinder(bm, 14, 0.125, 0.175, 0.36, center=(0, 0.11, -0.02), swatch="wood_cedar_lit")
        add_cylinder(bm, 14, 0.185, 0.185, 0.04, center=(0, 0.11, 0.16), swatch="wood_cedar_warm")
        add_uv_sphere(bm, 10, 8, 0.095, center=(-0.05, 0.11, 0.21), swatch="leaf_chartreuse")
        add_uv_sphere(bm, 10, 8, 0.088, center=(0.06, 0.13, 0.22), swatch="leaf_sage")
        add_uv_sphere(bm, 8, 6, 0.048, center=(0.0, 0.16, 0.27), swatch="flower_violet")
        add_uv_sphere(bm, 8, 6, 0.042, center=(-0.08, 0.15, 0.25), swatch="hibiscus_red")

    def cloak_wayfarer(bm):
        add_cylinder(bm, 14, 0.32, 0.24, 0.14, center=(0, -0.03, 0.12), swatch="leaf_pine_shadow")
        add_box(bm, (0.46, 0.05, 0.76), center=(0, 0.08, -0.30), rot=(0.14, 0, 0), swatch="leaf_sage", taper_top=0.72)
        add_uv_sphere(bm, 10, 6, 0.042, center=(0, -0.20, 0.12), swatch="compass_gold")

    # --- NPC Accessories & Unlockable Regional Cosmetics ---
    def npc_acc_baker_apron(bm):
        add_box(bm, (0.34, 0.04, 0.34), center=(0, -0.17, -0.02), swatch="cloth_cream")
        add_box(bm, (0.41, 0.04, 0.38), center=(0, -0.17, -0.34), rot=(-0.08, 0, 0), swatch="cloth_cream", taper_top=0.88)
        add_box(bm, (0.20, 0.05, 0.14), center=(0, -0.19, -0.28), swatch="sand_tan")
        add_cylinder(bm, 10, 0.026, 0.026, 0.27, center=(0.08, -0.21, -0.24), rot=(0, 0.4, 0), swatch="wood_cedar_lit")

    def npc_acc_captain_cape(bm):
        add_cylinder(bm, 14, 0.34, 0.26, 0.15, center=(0, -0.03, 0.14), swatch="pelagic_indigo")
        add_box(bm, (0.50, 0.05, 0.86), center=(0, 0.09, -0.32), rot=(0.16, 0, 0), swatch="cloth_indigo", taper_top=0.74)
        add_box(bm, (0.52, 0.06, 0.07), center=(0, 0.14, -0.74), rot=(0.16, 0, 0), swatch="compass_gold")

    def npc_acc_diver_helmet(bm):
        add_uv_sphere(bm, 14, 10, 0.22, scale=(1.0, 1.0, 1.04), center=(0, 0, 0.02), swatch="bronze_diving")
        add_cylinder(bm, 14, 0.24, 0.20, 0.10, center=(0, 0, -0.16), swatch="bronze_lit")
        add_cylinder(bm, 14, 0.10, 0.10, 0.08, center=(0, -0.19, 0.02), rot=(math.pi / 2, 0, 0), swatch="brass_dark")
        add_cylinder(bm, 14, 0.082, 0.082, 0.086, center=(0, -0.195, 0.02), rot=(math.pi / 2, 0, 0), swatch="glass_cyan", mat_idx=2)

    def npc_acc_warden_pauldron(bm):
        add_uv_sphere(bm, 12, 8, 0.14, scale=(1.1, 1.0, 0.8), center=(0.26, 0, 0.14), swatch="granite_slate")
        add_uv_sphere(bm, 12, 8, 0.14, scale=(1.1, 1.0, 0.8), center=(-0.26, 0, 0.14), swatch="granite_slate")
        add_box(bm, (0.32, 0.32, 0.28), center=(0, 0, 0.02), swatch="stucco_white")

    def hat_alpine_beanie(bm):
        add_uv_sphere(bm, 14, 10, 0.17, scale=(1.02, 1.04, 0.85), center=(0, 0.01, 0.05), swatch="flannel_coral")
        add_cylinder(bm, 14, 0.18, 0.18, 0.06, center=(0, 0.01, 0.01), swatch="snow_lit")
        add_uv_sphere(bm, 10, 8, 0.056, center=(0, 0.02, 0.20), swatch="snow_lit")

    def hat_abyssal_brass_crown(bm):
        add_cylinder(bm, 14, 0.175, 0.168, 0.085, center=(0, 0.0, 0.04), swatch="bronze_lit")
        add_box(bm, (0.22, 0.075, 0.072), center=(0, -0.165, 0.045), swatch="glass_cyan", mat_idx=2)
        add_uv_sphere(bm, 10, 8, 0.045, center=(0, -0.185, 0.11), swatch="biolum_cyan", mat_idx=1)

    def hat_convergence_circlet(bm):
        add_cylinder(bm, 16, 0.18, 0.18, 0.04, center=(0, 0.0, 0.05), swatch="compass_gold")
        add_icosphere(bm, 1, 0.058, scale=(0.8, 0.5, 1.4), center=(0, -0.18, 0.12), swatch="harmonic_cyan", mat_idx=1)

    def backpack_alpine_pick(bm):
        add_box(bm, (0.32, 0.17, 0.40), center=(0, 0.09, 0.0), swatch="granite_slate", taper_top=0.9)
        add_cylinder(bm, 14, 0.095, 0.095, 0.045, center=(-0.05, 0.20, 0.06), rot=(math.pi / 2, 0, 0), swatch="rope_hemp")
        add_capsule(bm, (-0.06, 0.19, -0.18), (0.16, 0.19, 0.30), 0.018, 0.018, segments=8, swatch="mine_timber")

    def backpack_o2_twin_tank(bm):
        for sx in (-0.095, 0.095):
            add_capsule(bm, (sx, 0.11, -0.16), (sx, 0.11, 0.20), 0.078, 0.078, segments=12, swatch="copper_glow")
        add_uv_sphere(bm, 10, 8, 0.048, center=(0, 0.17, 0.25), swatch="biolum_cyan", mat_idx=1)

    def backpack_compass_frame(bm):
        add_box(bm, (0.34, 0.13, 0.38), center=(0, 0.09, -0.02), swatch="monolith_ivory")
        add_cylinder(bm, 16, 0.19, 0.19, 0.055, center=(0, 0.17, 0.06), rot=(math.pi / 2, 0, 0), swatch="compass_gold")
        add_uv_sphere(bm, 12, 8, 0.09, center=(0, 0.20, 0.06), swatch="harmonic_cyan", mat_idx=1)

    # =========================================================================
    # PICTURE-1 SCULPTED SMOOTH HERO FACES & HAIR (mounted on identity socket_face)
    # =========================================================================

    def face_kael(bm):
        """Kael (Path-Scout): Smooth tousled chestnut adventurer hair, clean-shaven confident face."""
        add_uv_sphere(bm, 16, 10, 0.158, scale=(1.02, 1.04, 0.78), center=(0, 0.022, 0.088), swatch="hair_chestnut")
        # Sculpted tapered nape & swept adventurer bangs (NO mustache!)
        add_uv_sphere(bm, 12, 8, 0.13, scale=(0.95, 0.72, 0.78), center=(0, 0.095, 0.005), swatch="hair_espresso")
        for pos, sc, rot, sw in [
            ((-0.055, -0.088, 0.155), (0.055, 0.105, 0.058), (0.35, 0.22, -0.18), "hair_chestnut"),
            ((0.015, -0.095, 0.172), (0.062, 0.118, 0.062), (0.28, -0.14, 0.12), "hair_espresso"),
            ((0.078, -0.072, 0.148), (0.052, 0.098, 0.052), (0.38, -0.30, 0.22), "hair_chestnut"),
            ((0.0, 0.025, 0.185), (0.085, 0.115, 0.055), (-0.22, 0.08, 0.0), "hair_chestnut"),
        ]:
            add_uv_sphere(bm, 10, 8, 1.0, scale=sc, center=pos, rot=rot, swatch=sw)
        for sx in (-1.0, 1.0):
            add_capsule(bm, (sx * 0.135, 0.01, 0.09), (sx * 0.138, -0.01, 0.02), 0.028, 0.018, segments=8, swatch="hair_espresso")
            # Expressive sculpted brows & crisp bright eyes
            add_capsule(bm, (sx * 0.028, -0.145, 0.048), (sx * 0.086, -0.138, 0.055), 0.012, 0.009, segments=8, swatch="hair_espresso")
            add_uv_sphere(bm, 10, 8, 0.022, scale=(1.1, 0.52, 1.05), center=(sx * 0.056, -0.144, 0.016), swatch="pure_white")
            add_uv_sphere(bm, 10, 8, 0.015, scale=(1.0, 0.55, 1.0), center=(sx * 0.056, -0.151, 0.016), swatch="shadow_navy")
            add_uv_sphere(bm, 8, 6, 0.006, center=(sx * 0.062, -0.157, 0.021), swatch="pure_white")
        # Clean-shaven subtle confident mouth
        add_capsule(bm, (-0.032, -0.142, -0.052), (0.035, -0.141, -0.049), 0.008, 0.008, segments=8, swatch="skin_tan")

    def face_bram(bm):
        """Bram (Guild Tinker): Lush sculpted handlebar hunter mustache, chin beard & weathered scar."""
        add_uv_sphere(bm, 16, 10, 0.164, scale=(1.03, 1.05, 0.80), center=(0, 0.022, 0.088), swatch="hair_espresso")
        add_uv_sphere(bm, 12, 8, 0.138, scale=(0.98, 0.72, 0.80), center=(0, 0.098, 0.005), swatch="hair_chestnut")
        for sx in (-1.0, 1.0):
            add_capsule(bm, (sx * 0.138, -0.005, 0.08), (sx * 0.132, -0.025, -0.035), 0.032, 0.024, segments=8, swatch="hair_chestnut")
            # Thick bushy weathered hunter brows & keen amber eyes
            add_capsule(bm, (sx * 0.024, -0.148, 0.048), (sx * 0.090, -0.138, 0.058), 0.017, 0.013, segments=8, swatch="hair_chestnut")
            add_uv_sphere(bm, 10, 8, 0.021, scale=(1.05, 0.52, 0.92), center=(sx * 0.056, -0.144, 0.016), swatch="pure_white")
            add_uv_sphere(bm, 10, 8, 0.014, scale=(1.0, 0.55, 1.0), center=(sx * 0.056, -0.151, 0.016), swatch="shadow_navy")
            add_uv_sphere(bm, 8, 6, 0.006, center=(sx * 0.061, -0.157, 0.020), swatch="compass_gold")
        # Iconic sculpted sweeping Handlebar Hunter Mustache!
        add_uv_sphere(bm, 12, 8, 0.055, scale=(1.25, 0.72, 0.62), center=(0, -0.158, -0.038), swatch="hair_chestnut")
        for sx in (-1.0, 1.0):
            add_capsule(bm, (sx * 0.035, -0.160, -0.038), (sx * 0.125, -0.135, -0.056), 0.036, 0.022, segments=10, swatch="hair_espresso")
            add_capsule(bm, (sx * 0.125, -0.135, -0.056), (sx * 0.158, -0.115, -0.035), 0.022, 0.010, segments=8, swatch="hair_chestnut")
        # Rugged sculpted chin beard
        add_uv_sphere(bm, 12, 8, 0.072, scale=(0.95, 0.72, 0.85), center=(0, -0.128, -0.105), swatch="hair_espresso")
        # Veteran hunter diagonal cheek scar
        add_capsule(bm, (-0.078, -0.145, 0.015), (-0.102, -0.134, -0.035), 0.006, 0.005, segments=6, swatch="clay_terracotta")

    def face_sera(bm):
        """Sera (Tide-Mariner): Sweeping translucent swirling upward aqua water-wave hair (Picture 1!)."""
        # Smooth luminous aqua wave crown hugging forehead & temples
        add_uv_sphere(bm, 16, 10, 0.162, scale=(1.03, 1.04, 0.75), center=(0, 0.015, 0.088), swatch="water_aqua")
        # Swirling sculpted upward wave plumes curling organically skyward & right (Picture 1!)
        wave_curves = [
            [(0.0, 0.01, 0.14), (0.04, 0.03, 0.25), (0.12, 0.06, 0.34), (0.06, 0.08, 0.41)],
            [(-0.08, 0.0, 0.13), (-0.13, 0.02, 0.24), (-0.07, 0.05, 0.35), (0.02, 0.07, 0.39)],
            [(0.08, 0.0, 0.13), (0.15, 0.04, 0.22), (0.21, 0.08, 0.30), (0.16, 0.10, 0.37)],
            [(0.0, 0.09, 0.12), (0.05, 0.16, 0.22), (0.14, 0.19, 0.31), (0.10, 0.18, 0.38)],
            [(-0.05, -0.06, 0.13), (-0.08, -0.04, 0.22), (-0.03, 0.0, 0.30)],
        ]
        for idx, pts in enumerate(wave_curves):
            sw = "lagoon_aqua" if idx % 2 == 0 else "water_turquoise"
            midx = 2 if idx in (2, 4) else 0
            for k in range(len(pts) - 1):
                r0 = 0.068 - k * 0.016
                r1 = 0.050 - k * 0.014
                add_capsule(bm, pts[k], pts[k + 1], max(0.014, r0), max(0.008, r1), segments=10, swatch=sw, mat_idx=midx)
        # Luminous seafoam wave crests & rising floating droplets!
        for pos, rad in [
            ((0.06, 0.08, 0.42), 0.036),
            ((0.17, 0.10, 0.38), 0.032),
            ((-0.02, 0.06, 0.40), 0.028),
            ((0.11, 0.02, 0.46), 0.020),
            ((-0.09, 0.01, 0.38), 0.022),
            ((0.23, 0.08, 0.34), 0.020),
        ]:
            add_uv_sphere(bm, 10, 8, rad, scale=(0.85, 0.85, 1.32), center=pos, swatch="solis_foam", mat_idx=1)

        # Expressive sea-teal eyes, bold brows, subtle wave cheek markings & smile (Picture 1!)
        for sx in (-1.0, 1.0):
            add_uv_sphere(bm, 10, 8, 0.023, scale=(1.12, 0.52, 1.02), center=(sx * 0.056, -0.144, 0.016), swatch="pure_white")
            add_uv_sphere(bm, 10, 8, 0.016, scale=(1.0, 0.55, 1.0), center=(sx * 0.056, -0.151, 0.016), swatch="lagoon_aqua")
            add_uv_sphere(bm, 8, 6, 0.007, center=(sx * 0.062, -0.157, 0.021), swatch="pure_white")
            add_capsule(bm, (sx * 0.026, -0.146, 0.048), (sx * 0.088, -0.136, 0.056), 0.012, 0.008, segments=8, swatch="pelagic_indigo")
            # Signature turquoise cheek wave markings from Picture 1
            add_capsule(bm, (sx * 0.072, -0.140, -0.018), (sx * 0.105, -0.125, -0.025), 0.007, 0.005, segments=6, swatch="water_turquoise")
        add_capsule(bm, (-0.032, -0.143, -0.052), (0.032, -0.143, -0.052), 0.009, 0.009, segments=8, swatch="coral_salmon")

    def face_lyra(bm):
        """Lyra (Wild-Naturalist): Soft feminine face, swept bangs & lush wildflower braided ponytail!"""
        add_uv_sphere(bm, 16, 10, 0.160, scale=(1.03, 1.04, 0.82), center=(0, 0.022, 0.082), swatch="hair_chestnut")
        # Soft parted bangs & cheek-framing curls
        for sx in (-1.0, 1.0):
            add_capsule(bm, (sx * 0.04, -0.11, 0.14), (sx * 0.132, -0.07, 0.04), 0.042, 0.026, segments=10, swatch="hair_chestnut")
            add_capsule(bm, (sx * 0.132, -0.07, 0.04), (sx * 0.135, -0.04, -0.08), 0.028, 0.016, segments=8, swatch="hair_espresso")
            # Expressive warm eyes, delicate brows & rosy blush
            add_uv_sphere(bm, 10, 8, 0.023, scale=(1.12, 0.52, 1.08), center=(sx * 0.056, -0.144, 0.016), swatch="pure_white")
            add_uv_sphere(bm, 10, 8, 0.016, scale=(1.0, 0.55, 1.0), center=(sx * 0.056, -0.151, 0.016), swatch="leaf_pine_shadow")
            add_uv_sphere(bm, 8, 6, 0.007, center=(sx * 0.062, -0.157, 0.021), swatch="pure_white")
            add_capsule(bm, (sx * 0.028, -0.146, 0.049), (sx * 0.084, -0.138, 0.053), 0.010, 0.007, segments=8, swatch="hair_chestnut")
            add_uv_sphere(bm, 8, 6, 0.026, scale=(1.2, 0.45, 0.72), center=(sx * 0.092, -0.134, -0.020), swatch="lotus_blush")
        add_capsule(bm, (-0.030, -0.143, -0.052), (0.030, -0.143, -0.052), 0.009, 0.009, segments=8, swatch="coral_salmon")

        # Picture-1 High Flowing Wildflower-Woven Braided Ponytail sweeping over shoulder!
        pony_pts = [
            (0.05, 0.14, 0.12),
            (0.14, 0.18, 0.04),
            (0.20, 0.17, -0.10),
            (0.22, 0.12, -0.26),
            (0.19, 0.08, -0.38),
        ]
        for k in range(len(pony_pts) - 1):
            r0 = 0.078 - k * 0.012
            r1 = 0.068 - k * 0.013
            sw = "hair_chestnut" if k % 2 == 0 else "hair_espresso"
            add_capsule(bm, pony_pts[k], pony_pts[k + 1], r0, r1, segments=10, swatch=sw)

        # Vibrant sculpted daisies, red blossoms, bluebells & sage leaves woven into crown & ponytail!
        flowers = [
            ((0.0, -0.06, 0.168), "pure_white", "larch_gold", 0.044),
            ((-0.095, -0.02, 0.156), "hibiscus_red", "copper_glow", 0.046),
            ((0.098, -0.01, 0.156), "pure_white", "larch_gold", 0.044),
            ((0.14, 0.15, 0.11), "hibiscus_red", "copper_glow", 0.048),
            ((0.21, 0.15, -0.03), "pure_white", "larch_gold", 0.042),
            ((0.23, 0.12, -0.16), "flower_violet", "solis_foam", 0.040),
            ((-0.08, 0.12, 0.14), "flower_violet", "solis_foam", 0.042),
        ]
        for fpos, petal_sw, core_sw, rad in flowers:
            add_uv_sphere(bm, 10, 6, rad, scale=(1.15, 0.58, 1.15), center=fpos, swatch=petal_sw)
            add_uv_sphere(bm, 8, 6, rad * 0.48, center=(fpos[0], fpos[1] - 0.014, fpos[2] + 0.01), swatch=core_sw)
        for lp in [(-0.05, 0.14, 0.17), (0.08, 0.16, 0.16), (0.19, 0.17, 0.04), (-0.12, 0.03, 0.15)]:
            add_uv_sphere(bm, 8, 6, 0.038, scale=(1.35, 0.55, 0.45), center=lp, swatch="leaf_chartreuse")

    # =========================================================================
    # PICTURE-1 SIGNATURE WEAPONS (upright world-identity hand sockets!)
    # =========================================================================

    def weapon_kael_dagger(bm):
        """Kael's Twin Curved Climbing Pick-Daggers (matching Picture 1!)."""
        add_capsule(bm, (0, 0.08, 0.0), (0, -0.09, 0.0), 0.022, 0.024, segments=10, swatch="leather_dark")
        add_uv_sphere(bm, 10, 8, 0.030, center=(0, 0.095, 0.0), swatch="brass_bright")
        add_box(bm, (0.095, 0.028, 0.038), center=(0, -0.09, 0.0), swatch="iron_dark")
        # Curved crescent alpine climbing pick blade sweeping forward & slightly downward
        add_capsule(bm, (0, -0.10, 0.01), (0, -0.32, 0.03), 0.030, 0.022, segments=8, swatch="granite_lit")
        add_capsule(bm, (0, -0.32, 0.03), (0, -0.49, -0.07), 0.022, 0.005, segments=8, swatch="snow_lit")
        # Rear climbing hammer adze
        add_capsule(bm, (0, -0.12, 0.01), (0, -0.12, -0.11), 0.020, 0.008, segments=8, swatch="iron_dark")

    def weapon_bram_wrench_hammer(bm):
        """Bram's Oversized Gilded Brass Wrench-Hammer (matching Picture 1!)."""
        # Long sturdy leather-wrapped handle extending forward-upward
        add_capsule(bm, (0, 0.14, -0.05), (0, -0.50, 0.20), 0.028, 0.034, segments=10, swatch="leather_brown")
        add_cylinder(bm, 12, 0.040, 0.040, 0.08, center=(0, 0.14, -0.05), rot=(math.pi / 2 - 0.36, 0, 0), swatch="brass_bright")
        # Heavy brass cog collar hub
        add_cylinder(bm, 14, 0.086, 0.086, 0.09, center=(0, -0.50, 0.20), rot=(0, math.pi / 2, 0), swatch="brass_bright")
        # Octagonal heavy hammer face (+Z)
        add_cylinder(bm, 12, 0.088, 0.080, 0.21, center=(0, -0.50, 0.33), swatch="larch_gold")
        add_cylinder(bm, 12, 0.098, 0.098, 0.04, center=(0, -0.50, 0.43), swatch="copper_glow")
        # Sculpted open-jaw crescent brass wrench head (-Z)
        add_box(bm, (0.068, 0.15, 0.11), center=(0, -0.50, 0.09), swatch="bronze_lit")
        add_capsule(bm, (0, -0.56, 0.06), (0, -0.58, -0.07), 0.034, 0.022, segments=8, swatch="brass_bright")
        add_capsule(bm, (0, -0.44, 0.06), (0, -0.42, -0.07), 0.034, 0.022, segments=8, swatch="brass_bright")

    def weapon_sera_tide_orb(bm):
        """Sera's Picture-1 Gilded Tide Spear / Harpoon with Glowing Aqua Crystal Focus!"""
        # Tall slender maritime oak-and-brass spear shaft held upright in right hand
        add_capsule(bm, (0, -0.06, -0.70), (0, -0.06, 0.78), 0.022, 0.020, segments=10, swatch="wood_cedar_warm")
        # Brass shaft bands
        for sz in (-0.30, 0.18, 0.62):
            add_cylinder(bm, 12, 0.028, 0.028, 0.055, center=(0, -0.06, sz), swatch="brass_bright")
        # Sculpted barbed golden harpoon spearhead at top!
        add_capsule(bm, (0, -0.06, 0.76), (0, -0.06, 1.16), 0.046, 0.004, segments=8, swatch="larch_gold")
        add_capsule(bm, (0, -0.06, 0.90), (-0.085, -0.06, 0.74), 0.022, 0.005, segments=6, swatch="brass_bright")
        add_capsule(bm, (0, -0.06, 0.84), (0.072, -0.06, 0.72), 0.018, 0.005, segments=6, swatch="brass_bright")
        # Glowing aqua Tide Crystal nested in the spear collar (casts Water Splash!)
        add_uv_sphere(bm, 12, 8, 0.048, scale=(0.85, 0.85, 1.35), center=(0, -0.06, 0.75), swatch="biolum_cyan", mat_idx=1)

    def weapon_lyra_shortbow(bm):
        """Lyra's Picture-1 Sculpted Recurve Woodland Cedar Shortbow + Feathered Arrow!"""
        ox, oy = 0.055, -0.10
        add_capsule(bm, (ox, oy, -0.10), (ox, oy, 0.10), 0.024, 0.024, segments=10, swatch="leaf_sage")
        # Smooth curved recurve cedar bow limbs
        upper = [(ox, oy, 0.09), (ox, oy + 0.04, 0.28), (ox, oy + 0.14, 0.45), (ox, oy + 0.24, 0.56)]
        lower = [(ox, oy, -0.09), (ox, oy + 0.04, -0.28), (ox, oy + 0.14, -0.45), (ox, oy + 0.24, -0.56)]
        for limb in (upper, lower):
            for k in range(len(limb) - 1):
                add_capsule(bm, limb[k], limb[k + 1], 0.024 - k * 0.004, 0.020 - k * 0.004, segments=8, swatch="wood_cedar_lit")
        for sz in (0.56, -0.56):
            add_uv_sphere(bm, 8, 6, 0.024, center=(ox, oy + 0.24, sz), swatch="larch_gold")
        add_cylinder(bm, 6, 0.007, 0.007, 1.12, center=(ox, oy + 0.24, 0.0), swatch="cloth_cream")
        # Nocked woodland arrow
        add_capsule(bm, (ox + 0.025, oy + 0.22, 0.02), (ox + 0.025, oy - 0.34, 0.02), 0.011, 0.011, segments=8, swatch="wood_cedar_lit")
        add_capsule(bm, (ox + 0.025, oy - 0.30, 0.02), (ox + 0.025, oy - 0.40, 0.02), 0.024, 0.003, segments=6, swatch="snow_lit")
        add_box(bm, (0.048, 0.085, 0.012), center=(ox + 0.025, oy + 0.18, 0.02), swatch="leaf_lime")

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

    make_and_export("face_kael.glb", "FaceKael", face_kael, 1.4, -1.6)
    make_and_export("face_bram.glb", "FaceBram", face_bram, 2.4, -1.6)
    make_and_export("face_sera.glb", "FaceSera", face_sera, 3.4, -1.6, use_emissive=True, use_glass=True)
    make_and_export("face_lyra.glb", "FaceLyra", face_lyra, 4.4, -1.6)

    make_and_export("weapon_kael_dagger.glb", "WeaponKaelDagger", weapon_kael_dagger, 1.4, -3.0)
    make_and_export("weapon_bram_wrench_hammer.glb", "WeaponBramWrenchHammer", weapon_bram_wrench_hammer, 2.4, -3.0)
    make_and_export("weapon_sera_tide_orb.glb", "WeaponSeraTideOrb", weapon_sera_tide_orb, 3.4, -3.0, use_emissive=True, use_glass=True)
    make_and_export("weapon_lyra_shortbow.glb", "WeaponLyraShortbow", weapon_lyra_shortbow, 4.4, -3.0)

    save_blend_file("characters")
    print("STYLIZED_CHARACTERS_OK:", len(exported))
    return exported


if __name__ == "__main__":
    generate_all_characters()
