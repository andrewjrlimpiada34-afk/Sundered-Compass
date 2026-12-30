"""
Headless Blender 5.2 Stylized PBR 3D Screenshot & Story Intro Frame Renderer (v2.1.0).
Imports actual exported smooth crease-split .glb game assets, binds the live 1024x1024
painterly PBR atlas (albedo + roughness + bump), and renders:
  - website/public/screenshots/map1_briarhaven.png .. map5_convergent_reach.png (960x540)
  - public/assets/intro/scene1_briarhaven.png .. scene4_sanctum.png
  - Artifact verification renders (v2_1_stylized_heroes.png, v2_1_stylized_briarhaven.png)
"""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "public" / "assets" / "models"
TEX_DIR = ROOT / "public" / "assets" / "textures"
WEBSITE_SHOTS = ROOT / "website" / "public" / "screenshots"
INTRO_DIR = ROOT / "public" / "assets" / "intro"
ARTIFACT_DIR = Path(r"C:\Users\asus\.gemini\antigravity\brain\4a3e7015-fc15-442e-b51f-fca1783b0c04")

_SHARED_PBR = {}


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)


def clear_scene(res_x=960, res_y=540, samples=28):
    global _SHARED_PBR
    _SHARED_PBR = {}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.use_denoising = True
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.20


def get_pbr_materials():
    """Bind the live 1024x1024 painterly PBR atlas, roughness map & bump map cleanly in Cycles."""
    if _SHARED_PBR:
        return _SHARED_PBR

    img_albedo = bpy.data.images.load(str(TEX_DIR / "palette_atlas.png"), check_existing=True)
    img_albedo.colorspace_settings.name = "sRGB"

    img_rough = None
    if (TEX_DIR / "palette_roughness.png").exists():
        img_rough = bpy.data.images.load(str(TEX_DIR / "palette_roughness.png"), check_existing=True)
        img_rough.colorspace_settings.name = "Non-Color"

    img_bump = None
    if (TEX_DIR / "palette_bump.png").exists():
        img_bump = bpy.data.images.load(str(TEX_DIR / "palette_bump.png"), check_existing=True)
        img_bump.colorspace_settings.name = "Non-Color"

    def _make(name, is_emissive=False, is_glass=False):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        t_col = nt.nodes.new("ShaderNodeTexImage")
        t_col.image = img_albedo
        t_col.interpolation = "Linear"
        nt.links.new(t_col.outputs["Color"], bsdf.inputs["Base Color"])

        if img_rough and not is_glass:
            t_r = nt.nodes.new("ShaderNodeTexImage")
            t_r.image = img_rough
            nt.links.new(t_r.outputs["Color"], bsdf.inputs["Roughness"])
        else:
            bsdf.inputs["Roughness"].default_value = 0.16 if is_glass else 0.78

        if img_bump and not is_glass:
            t_b = nt.nodes.new("ShaderNodeTexImage")
            t_b.image = img_bump
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.18
            bump.inputs["Distance"].default_value = 0.04
            nt.links.new(t_b.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        bsdf.inputs["Metallic"].default_value = 0.08 if not is_glass else 0.12
        if is_emissive:
            nt.links.new(t_col.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 2.4
        if is_glass:
            bsdf.inputs["Alpha"].default_value = 0.45
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    _SHARED_PBR["matte"] = _make("StylizedMatte")
    _SHARED_PBR["emissive"] = _make("StylizedEmissive", is_emissive=True)
    _SHARED_PBR["glass"] = _make("StylizedGlass", is_glass=True)
    return _SHARED_PBR


def make_stylized_mat(name, color_hex, roughness=0.84, metallic=0.0, bump_scale=8.0, bump_strength=0.14):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    col = hex_rgba(color_hex)

    # Subtle painterly noise tint variation + surface bump
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = bump_scale
    noise.inputs["Detail"].default_value = 4.0
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["Factor"].default_value = 0.14
    mix.inputs["A"].default_value = col
    mix.inputs["B"].default_value = (min(1.0, col[0] * 1.25), min(1.0, col[1] * 1.2), min(1.0, col[2] * 1.1), 1.0)
    nt.links.new(noise.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.08
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_water_mat(name, color_hex="#3FB5C4"):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex)
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Metallic"].default_value = 0.18
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.65

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Distortion"].default_value = 4.5
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.05
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def setup_world_and_lights(sky_hex, sun_hex, sun_energy, sun_rot, world_strength=0.92):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("BiomeWorld")
    scene.world = world
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    bg = nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = hex_rgba(sky_hex)
    bg.inputs["Strength"].default_value = world_strength
    out = nodes.new("ShaderNodeOutputWorld")
    links.new(bg.outputs["Background"], out.inputs["Surface"])

    sun_data = bpy.data.lights.new("KeySun", type="SUN")
    sun_data.energy = sun_energy
    sun_data.color = hex_rgba(sun_hex)[:3]
    sun_data.angle = math.radians(2.8)
    sun_obj = bpy.data.objects.new("KeySun", sun_data)
    sun_obj.rotation_euler = sun_rot
    scene.collection.objects.link(sun_obj)


def setup_camera(loc, target, lens=34):
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = lens
    cam_data.clip_end = 500.0
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    cam_obj.location = Vector(loc)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj


def add_ground(color_hex, size=180, z=0.0, hills=0.8):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=44, y_subdivisions=44, size=size, location=(0, 0, z))
    obj = bpy.context.active_object
    for v in obj.data.vertices:
        d = math.hypot(v.co.x, v.co.y)
        if d > 8:
            v.co.z += (math.sin(v.co.x * 0.14) * math.cos(v.co.y * 0.14)) * hills
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.materials.append(make_stylized_mat("GroundMat", color_hex))
    return obj


def _rebind_pbr_materials(obj):
    pbr = get_pbr_materials()
    if obj.type != "MESH" or not obj.data:
        return
    for p in obj.data.polygons:
        p.use_smooth = True
    for i, m in enumerate(obj.data.materials):
        mname = (m.name if m else "").lower()
        if "emissive" in mname:
            obj.data.materials[i] = pbr["emissive"]
        elif "glass" in mname:
            obj.data.materials[i] = pbr["glass"]
        else:
            obj.data.materials[i] = pbr["matte"]


def place_glb(rel_path, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
    full = MODELS / rel_path
    if not full.exists():
        print("WARN missing:", full)
        return None
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(full))
    after = [o for o in bpy.context.scene.objects if o not in before]
    parent = bpy.data.objects.new(f"Inst_{full.stem}", None)
    bpy.context.scene.collection.objects.link(parent)
    for o in after:
        if o.parent is None:
            o.parent = parent
        _rebind_pbr_materials(o)
    parent.location = Vector(loc)
    parent.rotation_euler = (0.0, 0.0, rot_z)
    parent.scale = (scale, scale, scale)
    return parent


def save_render(out_paths):
    first = Path(out_paths[0])
    first.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.scene.render.filepath = str(first)
    bpy.ops.render.render(write_still=True)
    data = first.read_bytes()
    for extra in out_paths[1:]:
        p = Path(extra)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)


def render_heroes_lineup():
    """Picture-1 inspired Studio Showcase of all 4 Smooth Stylized Wayfarers on their Hex Plinths!"""
    clear_scene(res_x=1280, res_y=720, samples=36)
    setup_world_and_lights("#0B1B36", "#FFE8C6", 3.6, (math.radians(44), 0, math.radians(-28)), 0.55)

    # Cool teal rim back-light for crisp storybook hero silhouettes
    rim = bpy.data.lights.new("Rim", type="AREA")
    rim.energy = 260.0
    rim.size = 6.0
    rim.color = hex_rgba("#62D8E6")[:3]
    rim_obj = bpy.data.objects.new("Rim", rim)
    rim_obj.location = (0.0, 5.2, 3.6)
    rim_obj.rotation_euler = (math.radians(-62), 0, 0)
    bpy.context.scene.collection.objects.link(rim_obj)

    # Warm front fill
    fill = bpy.data.lights.new("Fill", type="AREA")
    fill.energy = 110.0
    fill.size = 7.0
    fill.color = hex_rgba("#FFDCA8")[:3]
    fill_obj = bpy.data.objects.new("Fill", fill)
    fill_obj.location = (-1.5, -5.2, 2.2)
    fill_obj.rotation_euler = (math.radians(74), 0, math.radians(-14))
    bpy.context.scene.collection.objects.link(fill_obj)

    heroes = [
        ("kael", -2.55, 0.14, "#D65A58", "props/plinth_kael.glb", "characters/face_kael.glb", "characters/hat_scout_brim.glb", "characters/backpack_scout_trail.glb", "characters/weapon_kael_dagger.glb", "characters/weapon_kael_dagger.glb"),
        ("bram", -0.85, 0.06, "#C99660", "props/plinth_bram.glb", "characters/face_bram.glb", "characters/hat_tinker_goggles.glb", "characters/backpack_tinker_satchel.glb", "characters/weapon_bram_wrench_hammer.glb", None),
        ("sera", 0.85, -0.06, "#2D7A8E", "props/plinth_sera.glb", "characters/face_sera.glb", None, "characters/backpack_mariner_drybag.glb", "characters/weapon_sera_tide_orb.glb", None),
        ("lyra", 2.55, -0.14, "#7EA058", "props/plinth_lyra.glb", "characters/face_lyra.glb", None, "characters/backpack_naturalist_basket.glb", None, "characters/weapon_lyra_shortbow.glb"),
    ]

    for name, x, rot_z, tint_hex, plinth, face, hat, pack, r_wep, l_wep in heroes:
        place_glb(plinth, (x, 0.0, 0.0), rot_z, 1.0)
        body = place_glb("characters/avatar_base.glb", (x, 0.0, 0.0), rot_z, 1.0)
        # Apply per-hero signature outfit tint in studio render (mirrors in-game getTintedAvatarMaterial!)
        if body and name != "kael":
            tint_mat = _SHARED_PBR["matte"].copy()
            tint_mat.name = f"HeroTint_{name}"
            nt = tint_mat.node_tree
            bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
            src_link = bsdf.inputs["Base Color"].links[0].from_socket
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "COLOR"
            mix.inputs["Factor"].default_value = 0.58
            mix.inputs["B"].default_value = hex_rgba(tint_hex)
            nt.links.new(src_link, mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
            for ch in body.children_recursive:
                if ch.type == "MESH" and ch.data and len(ch.data.materials) > 0:
                    ch.data.materials[0] = tint_mat
        place_glb(face, (x, 0.0, 1.62), rot_z, 1.0)
        if hat:
            place_glb(hat, (x, 0.0, 1.65), rot_z, 1.0)
        if pack:
            place_glb(pack, (x, 0.24, 1.24), rot_z, 1.0)
        if r_wep:
            place_glb(r_wep, (x - 0.36, -0.06, 0.82), rot_z, 1.0)
        if l_wep:
            place_glb(l_wep, (x + 0.36, -0.06, 0.82), rot_z, 1.0)

    setup_camera((0.0, -8.35, 1.62), (0.0, 0.0, 0.96), lens=44)
    save_render([
        ARTIFACT_DIR / "v2_1_stylized_heroes.png",
        INTRO_DIR / "scene3_wayfarers.png",
    ])


def render_briarhaven():
    """Picture-2 inspired Stylized Storybook Briarhaven Town (Map 1) using real v2.1.0 GLBs."""
    clear_scene(res_x=1120, res_y=630, samples=32)
    setup_world_and_lights("#6EC8DC", "#FFE8BF", 4.5, (math.radians(46), 0, math.radians(-34)), 0.95)

    bpy.ops.mesh.primitive_grid_add(x_subdivisions=56, y_subdivisions=56, size=150, location=(0, 14, 0.0))
    terrain = bpy.context.active_object
    mat_grass = make_stylized_mat("BriarMeadow", "#8FAE68", roughness=0.90, bump_scale=6.0, bump_strength=0.14)
    mat_bank = make_stylized_mat("BriarSandBank", "#E2B584", roughness=0.88, bump_scale=8.0, bump_strength=0.14)
    mat_cobble = make_stylized_mat("BriarCobble", "#C7BEAA", roughness=0.86, bump_scale=18.0, bump_strength=0.25)
    terrain.data.materials.append(mat_grass)
    terrain.data.materials.append(mat_bank)
    terrain.data.materials.append(mat_cobble)

    def brook_cx(y):
        return 2.6 + math.sin(y * 0.11) * 3.0

    for v in terrain.data.vertices:
        wx = v.co.x
        wy = v.co.y + 14.0
        dist_b = abs(wx - brook_cx(wy))
        h = 1.65 + math.sin(wx * 0.08) * 0.42 + math.cos(wy * 0.07) * 0.36
        if wy > 42:
            h += min(4.2, ((wy - 42) / 34.0) ** 2 * 2.2)
        if dist_b < 5.6 and wy < 50:
            t = max(0.0, min(1.0, (dist_b - 2.1) / 3.5))
            t = t * t * (3 - 2 * t)
            fade_back = max(0.0, min(1.0, (50 - wy) / 10.0))
            h = (-0.95 * (1 - t) + h * t) * fade_back + h * (1 - fade_back)
        v.co.z = h

    for p in terrain.data.polygons:
        p.use_smooth = True
        c = p.center
        wx, wy, wz = c.x, c.y + 14.0, c.z
        dist_b = abs(wx - brook_cx(wy))
        if dist_b < 5.1 and wz < 1.35:
            p.material_index = 1
        elif -7.5 < wx < 0.8 and -1.0 < wy < 22.0 and abs(wx + 3.4 - (wy - 8.0) * 0.12) < 2.3:
            p.material_index = 2
        else:
            p.material_index = 0

    # Shimmering rippled aqua brook
    bpy.ops.mesh.primitive_plane_add(size=140, location=(0, 14, 0.08))
    brook = bpy.context.active_object
    brook.data.materials.append(make_water_mat("BriarBrookWater", "#42B4C2"))

    # Arched stone-and-timber footbridge spanning the creek + half-timbered storybook cottages
    place_glb("structures/bridge_wood.glb", (brook_cx(11.8), 11.8, 0.48), math.pi * 0.5 + 0.08, 1.18)
    place_glb("structures/briarhaven_cottage.glb", (-10.4, 7.6, 1.62), 0.72, 1.05)
    place_glb("structures/briarhaven_cottage.glb", (12.8, 10.0, 1.65), -2.35, 1.02)
    place_glb("structures/briarhaven_cottage.glb", (-6.2, 23.2, 1.78), 0.25, 0.96)
    place_glb("structures/briarhaven_clocktower.glb", (-16.5, 14.5, 1.72), 0.42, 1.02)
    place_glb("structures/briarhaven_guildhall.glb", (14.5, 23.8, 1.85), -1.15, 0.94)
    place_glb("structures/gate_seal.glb", (brook_cx(34.5) + 0.6, 34.5, 2.05), -0.08, 1.15)

    # Stocked fruit & bread market stalls lining the cobblestone lane!
    place_glb("structures/market_stall.glb", (-6.8, 11.6, 1.64), 0.42, 1.02)
    place_glb("structures/market_stall.glb", (-4.4, 14.8, 1.64), 0.34, 1.0)
    place_glb("structures/dock_lantern.glb", (-0.8, 9.6, 1.56), 0.2, 1.05)
    place_glb("structures/dock_lantern.glb", (brook_cx(18.5) - 4.0, 18.5, 1.56), 0.0, 1.05)
    place_glb("structures/fence_wood.glb", (-0.4, 6.2, 1.54), 1.35, 1.0)
    place_glb("structures/fence_wood.glb", (-7.8, 4.6, 1.60), 0.22, 1.0)
    place_glb("structures/crate_wood.glb", (-2.2, 8.8, 1.60), 0.35, 0.95)

    # Stylized Hero Kael (back-turned walking into market lane) + Baker Tomas & village sheepdog
    place_glb("characters/avatar_base.glb", (-3.2, 5.2, 1.62), 2.95, 1.0)
    place_glb("characters/face_kael.glb", (-3.2, 5.2, 3.24), 2.95, 1.0)
    place_glb("characters/hat_scout_brim.glb", (-3.2, 5.2, 3.27), 2.95, 1.0)
    place_glb("characters/backpack_scout_trail.glb", (-3.2, 4.96, 2.86), 2.95, 1.0)
    place_glb("characters/avatar_base.glb", (-3.4, 11.2, 1.64), 0.10, 1.0)
    place_glb("characters/npc_acc_baker_apron.glb", (-3.4, 11.2, 1.64), 0.10, 1.0)
    place_glb("wildlife/wildlife_sheepdog.glb", (-1.5, 10.2, 1.60), 0.85, 1.05)
    place_glb("wildlife/wildlife_gull.glb", (-2.5, 22.0, 11.4), 0.35, 1.1)

    # Lush billowy storybook oaks, birches, river reeds, lily pads, blossoms & clouds!
    for path, lx, ly, lz, sc in [
        ("nature/tree_oak_a.glb", -12.6, 12.6, 1.68, 1.24),
        ("nature/tree_birch_a.glb", -9.5, 20.5, 1.76, 1.20),
        ("nature/tree_oak_b.glb", -1.4, 26.5, 1.84, 1.20),
        ("nature/tree_oak_a.glb", 11.2, 16.5, 1.72, 1.22),
        ("nature/tree_birch_a.glb", 15.5, 11.5, 1.72, 1.22),
        ("nature/tree_oak_a.glb", 6.8, 27.5, 1.85, 1.18),
        ("nature/tree_pine_b.glb", 16.0, 29.0, 1.95, 1.30),
        ("nature/bush_a.glb", -6.2, 5.4, 1.60, 1.05),
        ("nature/bush_b.glb", 8.0, 6.4, 1.56, 1.05),
        ("nature/flower_meadow_a.glb", -5.2, 4.2, 1.60, 1.25),
        ("nature/flower_meadow_b.glb", -0.8, 4.4, 1.56, 1.25),
        ("nature/plant_cattails.glb", brook_cx(5.6) - 2.1, 5.6, 0.08, 1.20),
        ("nature/plant_cattails.glb", brook_cx(8.6) + 2.1, 8.6, 0.08, 1.15),
        ("nature/plant_lilypad.glb", brook_cx(6.6) + 0.4, 6.6, 0.10, 1.28),
        ("nature/plant_lilypad.glb", brook_cx(9.4) - 0.6, 9.4, 0.10, 1.22),
    ]:
        place_glb(path, (lx, ly, lz), lx * 0.37, sc)

    place_glb("nature/mountain_peak_a.glb", (-34, 82, 0.5), 0.25, 1.55)
    place_glb("nature/mountain_peak_b.glb", (8, 88, 0.5), -0.35, 1.75)
    place_glb("nature/mountain_peak_a.glb", (42, 78, 0.5), 0.5, 1.45)
    for c_path, c_loc, c_rot, c_sc in [
        ("nature/cloud_puff_a.glb", (-20, 62, 23), 0.1, 1.85),
        ("nature/cloud_puff_b.glb", (18, 66, 25), -0.2, 1.75),
        ("nature/cloud_puff_a.glb", (-1, 74, 28), 0.4, 1.55),
    ]:
        cp = place_glb(c_path, c_loc, c_rot, c_sc)
        if cp:
            for ch in cp.children_recursive:
                ch.visible_shadow = False

    setup_camera((-2.6, -2.2, 4.4), (-1.2, 14.5, 3.2), lens=27)
    save_render([
        WEBSITE_SHOTS / "map1_briarhaven.png",
        INTRO_DIR / "scene1_briarhaven.png",
        ARTIFACT_DIR / "v2_1_stylized_briarhaven.png",
    ])


def render_ironpeak():
    clear_scene()
    setup_world_and_lights("#6DAAC4", "#FFE6C2", 4.3, (math.radians(52), 0, math.radians(-38)), 0.85)
    add_ground("#8B9AA8", size=180, z=0.0, hills=1.1)
    place_glb("nature/mountain_peak_a.glb", (-26, 48, -1), 0.3, 1.55)
    place_glb("nature/mountain_peak_b.glb", (22, 54, -1), -0.4, 1.65)
    place_glb("nature/cloud_puff_a.glb", (-14, 34, 21), 0.2, 1.8)
    place_glb("nature/cloud_puff_b.glb", (18, 38, 24), -0.2, 1.6)
    place_glb("structures/mountain_hut.glb", (6.5, 12.0, 0.0), -0.6, 1.05)
    place_glb("structures/watchfire_brazier.glb", (-1.8, 7.2, 0.0), 0.0, 1.1)
    place_glb("structures/gate_seal.glb", (-10.0, 22.0, 0.0), 0.35, 1.05)
    place_glb("characters/avatar_base.glb", (-4.2, 4.5, 0.0), 0.5, 1.0)
    place_glb("characters/face_bram.glb", (-4.2, 4.5, 1.62), 0.5, 1.0)
    place_glb("wildlife/wildlife_mountain_ram.glb", (2.4, 5.2, 0.0), -0.8, 1.05)
    place_glb("wildlife/wildlife_pack_mule.glb", (-7.0, 10.5, 0.0), 0.6, 1.0)
    place_glb("wildlife/wildlife_eagle.glb", (3.5, 16.0, 9.5), 0.4, 1.15)
    for lx, ly, sc in [(-11, 8, 1.15), (-8, 15, 1.25), (12, 9, 1.2), (14, 18, 1.3), (-3, 19, 1.1)]:
        place_glb("nature/tree_pine_a.glb", (lx, ly, 0.0), lx * 0.4, sc)
    place_glb("nature/rock_boulder_a.glb", (4.5, 3.2, 0.0), 0.5, 1.1)
    setup_camera((0.5, -6.5, 4.6), (0.0, 11.5, 3.2), lens=32)
    save_render([
        WEBSITE_SHOTS / "map2_ironpeak.png",
        INTRO_DIR / "scene2_drift.png",
    ])


def render_solis_cay():
    clear_scene()
    setup_world_and_lights("#5BC2D6", "#FFE2AA", 4.6, (math.radians(46), 0, math.radians(-30)), 0.90)
    bpy.ops.mesh.primitive_plane_add(size=220, location=(0, 18, 0.0))
    water = bpy.context.active_object
    water.data.materials.append(make_water_mat("LagoonWater", "#34B8C6"))

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=16, depth=2.6, location=(-6, 3, -0.3))
    isle1 = bpy.context.active_object
    for p in isle1.data.polygons:
        p.use_smooth = True
    isle1.data.materials.append(make_stylized_mat("SandA", "#ECD09A", bump_scale=10.0))

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=15, depth=4.5, location=(14, 24, 0.8))
    isle2 = bpy.context.active_object
    for p in isle2.data.polygons:
        p.use_smooth = True
    isle2.data.materials.append(make_stylized_mat("SandB", "#E4C488", bump_scale=10.0))

    place_glb("structures/bamboo_pier.glb", (4.8, 7.2, 0.2), -0.5, 1.15)
    place_glb("structures/skiff_boat.glb", (0.5, 11.5, 0.05), 0.75, 1.15)
    place_glb("structures/lighthouse.glb", (12.0, 22.0, 2.9), -0.4, 1.05)
    place_glb("structures/gate_seal.glb", (-12.0, 26.0, 0.2), 0.45, 1.1)
    place_glb("characters/avatar_base.glb", (-3.5, 5.2, 1.0), -0.3, 1.0)
    place_glb("characters/face_sera.glb", (-3.5, 5.2, 2.62), -0.3, 1.0)
    place_glb("wildlife/wildlife_sea_turtle.glb", (-6.2, 8.8, 1.0), 0.9, 1.1)
    place_glb("wildlife/wildlife_reef_crab.glb", (-1.5, 5.8, 1.0), -0.6, 1.2)
    place_glb("wildlife/wildlife_gull.glb", (-2.0, 14.0, 7.8), 0.5, 1.1)
    for lx, ly, lz, sc in [(-10, 4, 1.0, 1.2), (-12, 9, 0.9, 1.05), (9, 20, 2.9, 1.15), (17, 24, 2.9, 1.2)]:
        place_glb("nature/tree_palm_a.glb", (lx, ly, lz), lx * 0.5, sc)
    place_glb("nature/coral_cluster_a.glb", (5.5, 13.5, 0.0), 0.3, 1.25)
    place_glb("nature/cloud_puff_a.glb", (-12, 42, 20), 0.0, 1.8)
    place_glb("nature/cloud_puff_b.glb", (16, 46, 22), 0.2, 1.7)
    setup_camera((-3.0, -7.0, 5.2), (2.5, 15.0, 3.8), lens=31)
    save_render([WEBSITE_SHOTS / "map3_solis_cay.png"])


def render_abyssal():
    clear_scene()
    setup_world_and_lights("#0B3F5E", "#72F0F2", 3.8, (math.radians(32), 0, math.radians(-20)), 0.90)
    add_ground("#1A5873", size=160, z=0.0, hills=1.2)
    place_glb("structures/underwater_dome.glb", (5.8, 13.5, -0.2), -0.45, 1.05)
    place_glb("structures/diving_bell.glb", (-5.5, 9.2, 0.0), 0.3, 1.05)
    place_glb("structures/gate_seal.glb", (-1.0, 24.5, 0.0), 0.0, 1.15)
    place_glb("characters/avatar_base.glb", (-2.2, 6.2, 1.8), 0.2, 1.0)
    place_glb("characters/face_sera.glb", (-2.2, 6.2, 3.42), 0.2, 1.0)
    place_glb("wildlife/wildlife_manta_ray.glb", (1.2, 11.5, 5.8), 0.65, 1.25)
    place_glb("wildlife/wildlife_jellyfish.glb", (-4.8, 13.0, 4.4), 0.0, 1.2)
    place_glb("wildlife/wildlife_jellyfish.glb", (4.5, 8.2, 4.8), 0.4, 1.1)
    place_glb("wildlife/wildlife_giant_clam.glb", (2.8, 6.2, 0.0), -0.5, 1.15)
    place_glb("wildlife/wildlife_whale_calf.glb", (-8.0, 24.0, 9.0), 0.4, 1.35)
    for lx, ly, sc in [(-10, 7, 1.25), (-8, 15, 1.35), (10, 8, 1.2), (12, 17, 1.35), (-12, 20, 1.4)]:
        place_glb("nature/tree_kelp_a.glb", (lx, ly, -0.2), lx * 0.4, sc)
    place_glb("nature/coral_cluster_a.glb", (-3.8, 5.2, 0.0), 0.3, 1.25)
    place_glb("nature/coral_cluster_b.glb", (6.5, 6.8, 0.0), -0.5, 1.3)
    setup_camera((0.0, -5.8, 4.4), (0.5, 14.0, 3.6), lens=32)
    save_render([WEBSITE_SHOTS / "map4_abyssal_shelf.png"])


def render_convergent():
    clear_scene()
    setup_world_and_lights("#4CA5BF", "#FFDEA6", 4.6, (math.radians(48), 0, math.radians(-42)), 0.90)
    add_ground("#97A87A", size=190, z=0.0, hills=0.9)
    place_glb("structures/grand_sanctum_pedestal.glb", (0.0, 15.0, 0.0), 0.0, 1.3)
    place_glb("structures/gate_seal.glb", (0.0, 22.0, 0.0), 0.0, 1.2)
    place_glb("structures/waystone_beacon.glb", (-7.5, 10.5, 0.0), 0.3, 1.1)
    place_glb("structures/waystone_beacon.glb", (7.5, 10.5, 0.0), -0.3, 1.1)
    place_glb("structures/briarhaven_guildhall.glb", (-13.5, 14.0, 0.0), 0.55, 0.95)
    place_glb("structures/watchfire_brazier.glb", (-4.2, 8.2, 0.0), 0.0, 1.0)
    place_glb("structures/watchfire_brazier.glb", (4.2, 8.2, 0.0), 0.0, 1.0)
    place_glb("items/item_compass_shard.glb", (0.0, 15.0, 6.8), 0.4, 2.2)
    place_glb("characters/avatar_base.glb", (-2.6, 5.5, 0.0), 0.25, 1.0)
    place_glb("characters/face_lyra.glb", (-2.6, 5.5, 1.62), 0.25, 1.0)
    place_glb("nature/tree_birch_a.glb", (-11.0, 6.5, 0.0), 0.2, 1.1)
    place_glb("nature/tree_pine_a.glb", (12.0, 12.5, 0.0), 0.4, 1.2)
    place_glb("nature/tree_palm_a.glb", (10.5, 6.5, 0.0), -0.4, 1.05)
    place_glb("nature/mountain_peak_a.glb", (-28, 52, -2), 0.2, 1.6)
    place_glb("nature/mountain_peak_b.glb", (26, 54, -2), -0.3, 1.6)
    place_glb("nature/cloud_puff_a.glb", (-14, 38, 22), 0.1, 1.8)
    place_glb("nature/cloud_puff_b.glb", (16, 40, 24), -0.1, 1.7)
    setup_camera((0.0, -5.8, 4.8), (0.0, 15.0, 4.2), lens=31)
    save_render([
        WEBSITE_SHOTS / "map5_convergent_reach.png",
        INTRO_DIR / "scene4_sanctum.png",
    ])


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = argv[0].lower() if argv else "all"
    targets = {
        "heroes": render_heroes_lineup,
        "briarhaven": render_briarhaven,
        "ironpeak": render_ironpeak,
        "solis": render_solis_cay,
        "abyssal": render_abyssal,
        "convergent": render_convergent,
    }
    if only in targets:
        targets[only]()
    else:
        for fn in targets.values():
            fn()
    print("BLENDER_STYLIZED_V2_1_SCREENSHOTS_OK")
