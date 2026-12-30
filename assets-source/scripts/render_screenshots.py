"""
Headless Blender 5.2 Real 3D Flat-Shaded Biome Diorama Screenshot Renderer
for The Sundered Compass website gallery (Maps 1, 2, 3, 4, and 5).
Imports actual exported .glb game assets and renders crisp 960x540 flat-shaded
stills matching docs/art-bible.md warm sunlight vs cool indigo shadow lighting.
"""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "public" / "assets" / "models"
OUT_DIRS = [
    ROOT / "website" / "public" / "screenshots",
]


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    # Approximate sRGB -> linear for Cycles shader color inputs
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.15


def make_flat_mat(name, color_hex, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    col = hex_rgba(color_hex)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = 0.92
    if emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = col
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def setup_world_and_lights(sky_hex, sun_hex, sun_energy, sun_rot, world_strength=0.75):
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
    sun_data.angle = math.radians(1.5)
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
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=26, y_subdivisions=26, size=size, location=(0, 0, z))
    obj = bpy.context.active_object
    for v in obj.data.vertices:
        d = math.hypot(v.co.x, v.co.y)
        if d > 8:
            v.co.z += (math.sin(v.co.x * 0.14) * math.cos(v.co.y * 0.14)) * hills
    for p in obj.data.polygons:
        p.use_smooth = False
    obj.data.materials.append(make_flat_mat("GroundMat", color_hex))
    return obj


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
        if o.type == "MESH" and o.data:
            for p in o.data.polygons:
                p.use_smooth = False
    parent.location = Vector(loc)
    parent.rotation_euler = (0.0, 0.0, rot_z)
    parent.scale = (scale, scale, scale)
    return parent


def save_render(filename):
    for out_dir in OUT_DIRS:
        out_dir.mkdir(parents=True, exist_ok=True)
        bpy.context.scene.render.filepath = str(out_dir / filename)
        bpy.ops.render.render(write_still=True)
        break
    # Mirror to any additional output dirs
    first = OUT_DIRS[0] / filename
    for extra in OUT_DIRS[1:]:
        extra.mkdir(parents=True, exist_ok=True)
        (extra / filename).write_bytes(first.read_bytes())


def render_briarhaven():
    """Authentic Briarhaven Town (Map 1) using the game's actual exported .glb assets."""
    clear_scene()
    setup_world_and_lights("#5BBCCD", "#FFE6BC", 4.6, (math.radians(48), 0, math.radians(-36)), 0.85)

    # Sculpted meadow valley with carved winding brook channel & sandstone riverbanks
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=42, y_subdivisions=42, size=150, location=(0, 14, 0.0))
    terrain = bpy.context.active_object
    mat_grass = make_flat_mat("BriarMeadow", "#93A46E")
    mat_bank = make_flat_mat("BriarSandBank", "#E2B07E")
    mat_path = make_flat_mat("BriarDirtPath", "#C6A16B")
    terrain.data.materials.append(mat_grass)
    terrain.data.materials.append(mat_bank)
    terrain.data.materials.append(mat_path)

    def brook_cx(y):
        return 1.2 + math.sin(y * 0.11) * 3.4

    for v in terrain.data.vertices:
        wx = v.co.x
        wy = v.co.y + 14.0
        dist_b = abs(wx - brook_cx(wy))
        h = 1.65 + math.sin(wx * 0.08) * 0.45 + math.cos(wy * 0.07) * 0.4
        # Gentle low valley rolling horizon so distant mountain peaks shine clearly
        if wy > 42:
            h += min(4.2, ((wy - 42) / 34.0) ** 2 * 2.2)
        if dist_b < 5.6 and wy < 50:
            t = max(0.0, min(1.0, (dist_b - 2.1) / 3.5))
            t = t * t * (3 - 2 * t)
            fade_back = max(0.0, min(1.0, (50 - wy) / 10.0))
            h = (-0.95 * (1 - t) + h * t) * fade_back + h * (1 - fade_back)
        v.co.z = h

    for p in terrain.data.polygons:
        p.use_smooth = False
        c = p.center
        wx, wy, wz = c.x, c.y + 14.0, c.z
        dist_b = abs(wx - brook_cx(wy))
        if dist_b < 5.2 and wz < 1.35:
            p.material_index = 1
        elif -9.5 < wx < 2.0 and 2.5 < wy < 14.0 and abs(wx + 5.5) < 2.1:
            p.material_index = 2
        else:
            p.material_index = 0

    # Winding aqua brook water plane
    bpy.ops.mesh.primitive_plane_add(size=140, location=(0, 14, 0.05))
    brook = bpy.context.active_object
    brook.data.materials.append(make_flat_mat("BriarBrookWater", "#56B8C4"))

    # Iconic Briarhaven Structures (matching the live in-game Briarhaven composition!)
    # Bridge spans cleanly ACROSS the aqua brook from left meadow bank to right cottage bank
    place_glb("structures/bridge_wood.glb", (brook_cx(12.2), 12.2, 0.55), math.pi * 0.5 + 0.08, 1.2)
    place_glb("structures/briarhaven_cottage.glb", (12.2, 8.2, 1.65), -2.35, 1.05)
    place_glb("structures/briarhaven_cottage.glb", (-11.6, 17.2, 1.68), 0.52, 0.98)
    place_glb("structures/briarhaven_cottage.glb", (-5.8, 24.5, 1.82), 0.2, 0.95)
    place_glb("structures/briarhaven_clocktower.glb", (-15.2, 9.2, 1.68), 0.42, 1.02)
    place_glb("structures/briarhaven_guildhall.glb", (16.5, 22.0, 1.85), -1.1, 0.92)
    place_glb("structures/gate_seal.glb", (brook_cx(33.5) + 0.8, 33.5, 2.05), -0.08, 1.15)

    # Market Lane stalls, fences, crates, Waystone & glowing dock lanterns on the banks
    place_glb("structures/market_stall.glb", (-9.6, 10.2, 1.65), 0.35, 1.0)
    place_glb("structures/market_stall.glb", (-6.4, 12.6, 1.62), 0.28, 1.0)
    place_glb("structures/market_stall.glb", (-3.8, 15.2, 1.6), 0.15, 0.98)
    place_glb("structures/waystone_beacon.glb", (-11.8, 6.2, 1.65), 0.0, 1.0)
    place_glb("structures/dock_lantern.glb", (brook_cx(7.5) + 4.3, 7.5, 1.52), 0.0, 1.05)
    place_glb("structures/dock_lantern.glb", (brook_cx(18.5) - 4.4, 18.5, 1.55), 0.0, 1.05)
    place_glb("structures/fence_wood.glb", (-2.6, 18.8, 1.58), 0.35, 1.0)
    place_glb("structures/fence_wood.glb", (9.2, 17.0, 1.68), -0.4, 1.0)
    place_glb("structures/crate_wood.glb", (-4.8, 8.8, 1.62), 0.4, 1.0)
    place_glb("structures/crate_wood.glb", (7.8, 12.6, 1.62), -0.2, 0.95)

    # Wayfarer (with Scout hat!), Baker Tomas & living Briarhaven wildlife
    place_glb("characters/avatar_base.glb", (-4.6, 6.4, 1.62), 0.48, 1.0)
    place_glb("characters/hat_scout_brim.glb", (-4.6, 6.4, 3.24), 0.48, 1.0)
    place_glb("characters/avatar_base.glb", (-7.9, 8.2, 1.65), -0.55, 1.0)
    place_glb("wildlife/wildlife_sheepdog.glb", (-2.5, 8.4, 1.58), 0.9, 1.05)
    place_glb("wildlife/wildlife_fox.glb", (7.6, 15.6, 1.65), -1.1, 1.05)
    place_glb("wildlife/wildlife_chicken.glb", (9.0, 14.2, 1.65), 0.5, 1.1)
    place_glb("wildlife/wildlife_gull.glb", (-3.5, 22.0, 11.2), 0.35, 1.1)
    place_glb("wildlife/wildlife_gull.glb", (6.5, 26.0, 12.5), -0.25, 1.0)

    # Clustered birch & oak trees, river cattails, lily pads, flowers, distant jagged peaks & puffy clouds
    for path, lx, ly, lz, sc in [
        ("nature/tree_birch_a.glb", -13.2, 13.5, 1.68, 1.18),
        ("nature/tree_oak_a.glb", -8.8, 21.8, 1.78, 1.12),
        ("nature/tree_birch_b.glb", -1.8, 27.5, 1.85, 1.18),
        ("nature/tree_oak_b.glb", 12.5, 15.5, 1.72, 1.15),
        ("nature/tree_birch_a.glb", 16.0, 11.5, 1.72, 1.2),
        ("nature/tree_oak_a.glb", 6.5, 27.5, 1.85, 1.15),
        ("nature/tree_birch_b.glb", -16.2, 23.0, 1.85, 1.25),
        ("nature/bush_a.glb", 8.2, 6.2, 1.55, 1.0),
        ("nature/bush_b.glb", -6.4, 5.2, 1.62, 1.0),
        ("nature/flower_meadow_a.glb", 6.8, 4.4, 1.52, 1.2),
        ("nature/flower_meadow_b.glb", -3.2, 4.6, 1.6, 1.2),
        ("nature/plant_cattails.glb", brook_cx(5.6) - 2.3, 5.6, 0.08, 1.15),
        ("nature/plant_cattails.glb", brook_cx(8.6) + 2.2, 8.6, 0.08, 1.1),
        ("nature/plant_lilypad.glb", brook_cx(6.8) + 0.5, 6.8, 0.08, 1.25),
        ("nature/plant_lilypad.glb", brook_cx(9.6) - 0.7, 9.6, 0.08, 1.2),
    ]:
        place_glb(path, (lx, ly, lz), lx * 0.37, sc)

    # Distant low-poly mountain silhouettes & floating clouds (clouds shadowless so hills stay sunny!)
    place_glb("nature/mountain_peak_a.glb", (-34, 82, 0.5), 0.25, 1.55)
    place_glb("nature/mountain_peak_b.glb", (8, 88, 0.5), -0.35, 1.75)
    place_glb("nature/mountain_peak_a.glb", (42, 78, 0.5), 0.5, 1.45)
    for c_path, c_loc, c_rot, c_sc in [
        ("nature/cloud_puff_a.glb", (-20, 62, 23), 0.1, 1.8),
        ("nature/cloud_puff_b.glb", (18, 66, 25), -0.2, 1.7),
        ("nature/cloud_puff_a.glb", (-1, 74, 28), 0.4, 1.5),
    ]:
        cp = place_glb(c_path, c_loc, c_rot, c_sc)
        if cp:
            for ch in cp.children_recursive:
                ch.visible_shadow = False

    setup_camera((1.6, -6.5, 6.0), (-0.6, 16.0, 4.6), lens=28)
    save_render("map1_briarhaven.png")


def render_ironpeak():
    clear_scene()
    setup_world_and_lights("#6DAAC4", "#FFE6C2", 4.2, (math.radians(52), 0, math.radians(-38)), 0.8)
    add_ground("#8B9AA8", size=180, z=0.0, hills=1.1)
    # Distant peaks & clouds
    place_glb("nature/mountain_peak_a.glb", (-26, 48, -1), 0.3, 1.55)
    place_glb("nature/mountain_peak_b.glb", (22, 54, -1), -0.4, 1.65)
    place_glb("nature/cloud_puff_a.glb", (-14, 34, 21), 0.2, 1.8)
    place_glb("nature/cloud_puff_b.glb", (18, 38, 24), -0.2, 1.6)
    # Watchfire camp, alpine hut, pines & wildlife
    place_glb("structures/mountain_hut.glb", (6.5, 12.0, 0.0), -0.6, 1.05)
    place_glb("structures/watchfire_brazier.glb", (-1.8, 7.2, 0.0), 0.0, 1.1)
    place_glb("structures/gate_seal.glb", (-10.0, 22.0, 0.0), 0.35, 1.05)
    place_glb("characters/avatar_base.glb", (-4.2, 4.5, 0.0), 0.5, 1.0)
    place_glb("wildlife/wildlife_mountain_ram.glb", (2.4, 5.2, 0.0), -0.8, 1.05)
    place_glb("wildlife/wildlife_pack_mule.glb", (-7.0, 10.5, 0.0), 0.6, 1.0)
    place_glb("wildlife/wildlife_eagle.glb", (3.5, 16.0, 9.5), 0.4, 1.15)
    for lx, ly, sc in [(-11, 8, 1.15), (-8, 15, 1.25), (12, 9, 1.2), (14, 18, 1.3), (-3, 19, 1.1)]:
        place_glb("nature/tree_pine_a.glb", (lx, ly, 0.0), lx * 0.4, sc)
    place_glb("nature/rock_boulder_a.glb", (4.5, 3.2, 0.0), 0.5, 1.1)
    setup_camera((0.5, -6.5, 4.6), (0.0, 11.5, 3.2), lens=32)
    save_render("map2_ironpeak.png")


def render_solis_cay():
    clear_scene()
    setup_world_and_lights("#5BC2D6", "#FFE2AA", 4.6, (math.radians(46), 0, math.radians(-30)), 0.85)
    # Turquoise ocean plane + sandy beach islet
    bpy.ops.mesh.primitive_plane_add(size=220, location=(0, 18, 0.0))
    water = bpy.context.active_object
    water.data.materials.append(make_flat_mat("LagoonWater", "#34B8C6"))

    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=16, depth=2.6, location=(-6, 3, -0.3))
    isle1 = bpy.context.active_object
    for p in isle1.data.polygons:
        p.use_smooth = False
    isle1.data.materials.append(make_flat_mat("SandA", "#ECD09A"))

    bpy.ops.mesh.primitive_cylinder_add(vertices=9, radius=15, depth=4.5, location=(14, 24, 0.8))
    isle2 = bpy.context.active_object
    for p in isle2.data.polygons:
        p.use_smooth = False
    isle2.data.materials.append(make_flat_mat("SandB", "#E4C488"))

    place_glb("structures/bamboo_pier.glb", (4.8, 7.2, 0.2), -0.5, 1.15)
    place_glb("structures/skiff_boat.glb", (0.5, 11.5, 0.05), 0.75, 1.15)
    place_glb("structures/lighthouse.glb", (12.0, 22.0, 2.9), -0.4, 1.05)
    place_glb("structures/gate_seal.glb", (-12.0, 26.0, 0.2), 0.45, 1.1)
    place_glb("characters/avatar_base.glb", (-3.5, 5.2, 1.0), -0.3, 1.0)
    place_glb("wildlife/wildlife_sea_turtle.glb", (-6.2, 8.8, 1.0), 0.9, 1.1)
    place_glb("wildlife/wildlife_reef_crab.glb", (-1.5, 5.8, 1.0), -0.6, 1.2)
    place_glb("wildlife/wildlife_gull.glb", (-2.0, 14.0, 7.8), 0.5, 1.1)
    for lx, ly, lz, sc in [(-10, 4, 1.0, 1.2), (-12, 9, 0.9, 1.05), (9, 20, 2.9, 1.15), (17, 24, 2.9, 1.2)]:
        place_glb("nature/tree_palm_a.glb", (lx, ly, lz), lx * 0.5, sc)
    place_glb("nature/coral_cluster_a.glb", (5.5, 13.5, 0.0), 0.3, 1.25)
    place_glb("nature/cloud_puff_a.glb", (-12, 42, 20), 0.0, 1.8)
    place_glb("nature/cloud_puff_b.glb", (16, 46, 22), 0.2, 1.7)
    setup_camera((-3.0, -7.0, 5.2), (2.5, 15.0, 3.8), lens=31)
    save_render("map3_solis_cay.png")


def render_abyssal():
    clear_scene()
    setup_world_and_lights("#0B3F5E", "#72F0F2", 3.6, (math.radians(32), 0, math.radians(-20)), 0.85)
    add_ground("#17516B", size=160, z=0.0, hills=1.2)
    place_glb("structures/underwater_dome.glb", (5.8, 13.5, -0.2), -0.45, 1.05)
    place_glb("structures/diving_bell.glb", (-5.5, 9.2, 0.0), 0.3, 1.05)
    place_glb("structures/gate_seal.glb", (-1.0, 24.5, 0.0), 0.0, 1.15)
    place_glb("characters/avatar_base.glb", (-2.2, 6.2, 1.8), 0.2, 1.0)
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
    save_render("map4_abyssal_shelf.png")


def render_convergent():
    clear_scene()
    setup_world_and_lights("#4395B0", "#FFDEA6", 4.6, (math.radians(48), 0, math.radians(-42)), 0.85)
    add_ground("#97A87A", size=190, z=0.0, hills=0.9)
    # Grand Sanctum central hub + Waystones + Multi-biome landmarks
    place_glb("structures/grand_sanctum_pedestal.glb", (0.0, 15.0, 0.0), 0.0, 1.3)
    place_glb("structures/gate_seal.glb", (0.0, 22.0, 0.0), 0.0, 1.2)
    place_glb("structures/waystone_beacon.glb", (-7.5, 10.5, 0.0), 0.3, 1.1)
    place_glb("structures/waystone_beacon.glb", (7.5, 10.5, 0.0), -0.3, 1.1)
    place_glb("structures/briarhaven_guildhall.glb", (-13.5, 14.0, 0.0), 0.55, 0.95)
    place_glb("structures/watchfire_brazier.glb", (-4.2, 8.2, 0.0), 0.0, 1.0)
    place_glb("structures/watchfire_brazier.glb", (4.2, 8.2, 0.0), 0.0, 1.0)
    place_glb("items/item_compass_shard.glb", (0.0, 15.0, 6.8), 0.4, 2.2)
    place_glb("characters/avatar_base.glb", (-2.6, 5.5, 0.0), 0.25, 1.0)
    place_glb("nature/tree_birch_a.glb", (-11.0, 6.5, 0.0), 0.2, 1.1)
    place_glb("nature/tree_pine_a.glb", (12.0, 12.5, 0.0), 0.4, 1.2)
    place_glb("nature/tree_palm_a.glb", (10.5, 6.5, 0.0), -0.4, 1.05)
    place_glb("nature/mountain_peak_a.glb", (-28, 52, -2), 0.2, 1.6)
    place_glb("nature/mountain_peak_b.glb", (26, 54, -2), -0.3, 1.6)
    place_glb("nature/cloud_puff_a.glb", (-14, 38, 22), 0.1, 1.8)
    place_glb("nature/cloud_puff_b.glb", (16, 40, 24), -0.1, 1.7)
    setup_camera((0.0, -5.8, 4.8), (0.0, 15.0, 4.2), lens=31)
    save_render("map5_convergent_reach.png")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = argv[0].lower() if argv else "all"
    targets = {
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
    print("BLENDER_REAL_SCREENSHOTS_OK")
