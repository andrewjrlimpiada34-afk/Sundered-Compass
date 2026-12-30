"""
Shared flat-shaded low-poly color palette atlas & Blender 5.2 bmesh utilities
for The Sundered Compass.

Generates a 256x256 PNG arranged as a 16x16 grid of solid flat swatches
(public/assets/textures/palette_atlas.png) strictly aligned with docs/art-bible.md.
"""

import math
import os
import random
import struct
import zlib
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

# Resolve project paths robustly whether running from assets-source/scripts or legacy blender-source/scripts
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BLENDER_SOURCE_DIR = os.path.dirname(SCRIPTS_DIR)
_CANDIDATE_ROOT = os.path.dirname(BLENDER_SOURCE_DIR)
if os.path.isdir(os.path.join(_CANDIDATE_ROOT, "public", "assets")):
    PROJECT_ROOT = _CANDIDATE_ROOT
else:
    PROJECT_ROOT = os.path.join(_CANDIDATE_ROOT, "projects", "sundered-compass")
TEXTURES_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "textures")
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "models")
PALETTE_ATLAS_PATH = os.path.join(TEXTURES_DIR, "palette_atlas.png")

GRID_SIZE = 16
CELL_PX = 16  # 16x16 grid * 16px = 256x256 PNG (~1.8 KB, zero bleed)

# Exact hex palette aligned with docs/art-bible.md & reference image
PALETTE_SWATCHES = [
    # Row 0: Map 1 Briarhaven Sky, Clouds & Distant Mountains
    ("sky_zenith", "#53ACBE"),
    ("sky_horizon", "#5BBCCD"),
    ("fog_valley", "#AEC3BE"),
    ("cloud_cream", "#FFDDBD"),
    ("cloud_apricot", "#EDD2B7"),
    ("cloud_warm_under", "#E8C9AC"),
    ("mtn_peak_sage", "#C4C7B6"),
    ("mtn_cool_slope", "#B5BCB5"),
    ("mtn_far_blue", "#AABAB7"),
    ("meadow_lit", "#A2AB74"),
    ("meadow_mid", "#8A9D6F"),
    ("meadow_shadow", "#6C745D"),
    ("leaf_lime", "#FFEF9A"),
    ("leaf_chartreuse", "#B2B97A"),
    ("leaf_sage", "#749374"),
    ("leaf_pine_shadow", "#0B5C6F"),

    # Row 1: Map 1 Riverbank, Water, Cedar Wood, Bark & Deep Indigo Shadows
    ("sand_peach", "#F8B07E"),
    ("sand_tan", "#D7AF82"),
    ("clay_ochre", "#BC9762"),
    ("clay_terracotta", "#B07D68"),
    ("water_mint", "#E2EEC8"),
    ("water_aqua", "#63B3BC"),
    ("water_turquoise", "#5BAFB9"),
    ("wood_cedar_lit", "#DFCE9A"),
    ("wood_cedar_warm", "#C6A577"),
    ("wood_crate_dark", "#956A59"),
    ("birch_cream", "#C0AB8E"),
    ("birch_shadow", "#0F5378"),
    ("shadow_teal", "#03476E"),
    ("shadow_indigo", "#07215A"),
    ("shadow_navy", "#000040"),
    ("flannel_coral", "#F4606C"),

    # Row 2: Map 1 Accents, Characters & Skin/Fabric
    ("flower_violet", "#6E5AA8"),
    ("flower_violet_dark", "#3F3F71"),
    ("lilypad_emerald", "#64A06C"),
    ("lotus_blush", "#FCDDAE"),
    ("skin_warm", "#EBC19D"),
    ("skin_tan", "#C9936D"),
    ("hair_chestnut", "#4E342E"),
    ("hair_espresso", "#2A1F2D"),
    ("cloth_indigo", "#0E2366"),
    ("cloth_cream", "#F3E8D2"),
    ("leather_brown", "#6D4735"),
    ("leather_dark", "#3D2926"),
    ("roof_terracotta", "#C4634D"),
    ("roof_slate", "#3D556E"),
    ("stone_warm", "#B7B09C"),
    ("stone_cool", "#7F8E99"),

    # Row 3: Map 2 Ironpeak Ridge (Alpine Mountains)
    ("alpine_sky", "#4B96B8"),
    ("alpine_fog", "#BDD1D9"),
    ("snow_lit", "#F4F1E6"),
    ("snow_shadow", "#9BBCD1"),
    ("granite_lit", "#B8B3A8"),
    ("granite_slate", "#7B8996"),
    ("alpine_cobalt", "#122B5C"),
    ("larch_gold", "#E8B858"),
    ("pine_frost", "#3F6F6B"),
    ("pine_deep", "#0E3C52"),
    ("iron_ore", "#C96846"),
    ("mine_timber", "#A87B54"),
    ("copper_glow", "#FFCA6B"),
    ("iron_dark", "#3A4454"),
    ("frost_mint_lit", "#8CF2E0"),
    ("frost_mint_leaf", "#49B5A8"),

    # Row 4: Map 3 Solis Cay (Tropical Island)
    ("solis_sky", "#38A9C7"),
    ("solis_foam", "#EEF8E8"),
    ("lagoon_aqua", "#4CD1C8"),
    ("reef_turq", "#249BB3"),
    ("pelagic_indigo", "#104973"),
    ("sand_biscuit", "#F7D7A0"),
    ("coral_sandstone", "#E6996E"),
    ("cliff_plum", "#8E545F"),
    ("cove_shadow", "#153363"),
    ("palm_lime", "#B8CF65"),
    ("seagrape_green", "#4D9668"),
    ("stucco_white", "#F4ECDC"),
    ("driftwood", "#C9B294"),
    ("hibiscus_red", "#F2666B"),
    ("bamboo_gold", "#D9BE79"),
    ("bamboo_node", "#8C7646"),

    # Row 5: Map 4 The Abyssal Shelf (Underwater)
    ("abyss_caustic", "#5FD4CF"),
    ("abyss_pelagic", "#176B87"),
    ("abyss_trench", "#061B3A"),
    ("silt_limestone", "#88B8B0"),
    ("ruin_teal", "#4A7C85"),
    ("basalt_trench", "#193A57"),
    ("trench_indigo", "#071636"),
    ("kelp_olive", "#3C8C7E"),
    ("coral_salmon", "#F08575"),
    ("anemone_violet", "#7E5CA8"),
    ("biolum_cyan", "#66FFF0"),
    ("lantern_amber", "#FFB85C"),
    ("bronze_diving", "#9E7A56"),
    ("bronze_lit", "#D1AC77"),
    ("pearl_cream", "#FFF7E6"),
    ("glass_cyan", "#89E8EC"),

    # Row 6: Map 5 The Convergent Reach & Wildlife Fur/Feathers
    ("reach_gold_sage", "#C4BA76"),
    ("reach_steppe", "#7E916A"),
    ("basalt_cliff", "#2B354D"),
    ("obsidian_shadow", "#0A1230"),
    ("drift_violet", "#6A4BC2"),
    ("drift_indigo", "#251C5E"),
    ("monolith_ivory", "#E5DEC9"),
    ("marble_cool", "#9BA8B0"),
    ("compass_gold", "#FFD15C"),
    ("harmonic_cyan", "#66E6DB"),
    ("fox_orange", "#E07243"),
    ("fur_cream", "#F2E6D0"),
    ("fur_taupe", "#9C846E"),
    ("fur_charcoal", "#333A4A"),
    ("crab_scarlet", "#E8564A"),
    ("turtle_shell", "#4C8563"),

    # Row 7: Extra Natural & Bread/Relic Swatches
    ("bread_crust", "#D9924A"),
    ("bread_crumb", "#F5D79E"),
    ("parchment", "#EFE0BC"),
    ("brass_bright", "#F0C362"),
    ("brass_dark", "#8F6B36"),
    ("leaf_olive_mid", "#628C73"),
    ("cattail_brown", "#5C3A2E"),
    ("beak_gold", "#F2B138"),
    ("whale_blue", "#2F6690"),
    ("whale_belly", "#BFD7E3"),
    ("manta_navy", "#14375E"),
    ("clam_lavender", "#A68BB8"),
    ("ember_orange", "#FF7B3B"),
    ("flame_yellow", "#FFE566"),
    ("rope_hemp", "#C4A472"),
    ("pure_white", "#FAF7F0"),
]

SWATCH_INDEX = {name: idx for idx, (name, _) in enumerate(PALETTE_SWATCHES)}


def _hex_to_rgb(hex_str: str):
    h = hex_str.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _write_png_rgba(path: str, width: int, height: int, pixels_rgba: bytes):
    """Minimal dependency-free PNG writer for crisp 256x256 palette atlas."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        row_start = y * stride
        raw.extend(pixels_rgba[row_start : row_start + stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), level=9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def ensure_palette_atlas() -> str:
    """Generate the shared 16x16 swatch grid PNG (256x256px) on disk."""
    w = GRID_SIZE * CELL_PX
    h = GRID_SIZE * CELL_PX
    buf = bytearray(w * h * 4)

    # Default fill neutral dark indigo
    for i in range(0, len(buf), 4):
        buf[i : i + 4] = bytes((7, 33, 90, 255))

    for idx, (_name, hx) in enumerate(PALETTE_SWATCHES):
        if idx >= GRID_SIZE * GRID_SIZE:
            break
        col = idx % GRID_SIZE
        row = idx // GRID_SIZE
        r, g, b = _hex_to_rgb(hx)
        for py in range(row * CELL_PX, (row + 1) * CELL_PX):
            for px in range(col * CELL_PX, (col + 1) * CELL_PX):
                off = (py * w + px) * 4
                buf[off] = r
                buf[off + 1] = g
                buf[off + 2] = b
                buf[off + 3] = 255

    _write_png_rgba(PALETTE_ATLAS_PATH, w, h, bytes(buf))
    return PALETTE_ATLAS_PATH


def swatch_uv(swatch_name: str):
    """Return exact UV center (u, v) in Blender bottom-left UV coordinates."""
    if swatch_name not in SWATCH_INDEX:
        raise KeyError(f"Unknown palette swatch '{swatch_name}'")
    idx = SWATCH_INDEX[swatch_name]
    col = idx % GRID_SIZE
    row = idx // GRID_SIZE
    u = (col + 0.5) / GRID_SIZE
    # PNG row 0 is top of image -> v near 1.0 in Blender UV space
    v = 1.0 - (row + 0.5) / GRID_SIZE
    return (u, v)


def clear_scene():
    """Completely reset current Blender scene for clean headless generation."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Ensure a clean scene collection
    if bpy.context.scene is None:
        bpy.ops.scene.new(type="NEW")


def get_palette_materials():
    """
    Create or return the 3 shared low-poly materials referencing palette_atlas.png:
      - mat_matte:    flat matte world/character material (roughness 0.90, metalness 0.0)
      - mat_emissive: flat emissive glow accents (runes, lanterns, bioluminescence)
      - mat_glass:    subtle translucent faceted glass (underwater dome, diving bell)
    """
    ensure_palette_atlas()

    img = bpy.data.images.get("palette_atlas.png")
    if img is None:
        img = bpy.data.images.load(PALETTE_ATLAS_PATH, check_existing=True)
        img.name = "palette_atlas.png"
        try:
            img.colorspace_settings.name = "sRGB"
        except Exception:
            pass
        img.pack()

    def _build_mat(name, roughness=0.90, metallic=0.0, emission=0.0, alpha=1.0):
        mat = bpy.data.materials.get(name)
        if mat is not None:
            return mat
        mat = bpy.data.materials.new(name=name)
        if hasattr(mat, "use_nodes") and not mat.use_nodes:
            mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.interpolation = "Closest"

        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.12 if alpha >= 1.0 else 0.45
        if emission > 0.0:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emission
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"

        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    mat_matte = _build_mat("PaletteMatte", roughness=0.90, metallic=0.0, emission=0.0, alpha=1.0)
    mat_emissive = _build_mat("PaletteEmissive", roughness=0.55, metallic=0.05, emission=1.6, alpha=1.0)
    mat_glass = _build_mat("PaletteGlass", roughness=0.22, metallic=0.05, emission=0.15, alpha=0.45)
    return mat_matte, mat_emissive, mat_glass


# ---------------------------------------------------------------------------
# BMesh Flat-Shaded Low-Poly Construction Helpers
# ---------------------------------------------------------------------------

def _tag_faces(bm, faces, swatch_name: str, mat_idx: int = 0):
    uv_layer = bm.loops.layers.uv.verify()
    uv = swatch_uv(swatch_name)
    for f in faces:
        f.smooth = False
        f.material_index = mat_idx
        for loop in f.loops:
            loop[uv_layer].uv = uv


def add_box(bm, size=(1, 1, 1), center=(0, 0, 0), rot=(0, 0, 0), swatch="wood_cedar_warm", mat_idx=0, taper_top=1.0):
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    if taper_top != 1.0:
        for v in verts:
            if v.co.z > 0.0:
                v.co.x *= taper_top
                v.co.y *= taper_top
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    faces = list({f for v in verts for f in v.link_faces})
    _tag_faces(bm, faces, swatch, mat_idx)
    return verts, faces


def add_cylinder(
    bm,
    segments=6,
    radius1=0.5,
    radius2=0.5,
    depth=1.0,
    center=(0, 0, 0),
    rot=(0, 0, 0),
    swatch="wood_cedar_warm",
    mat_idx=0,
    cap_ends=True,
):
    mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=True,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
        matrix=mat,
    )
    verts = res["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    _tag_faces(bm, faces, swatch, mat_idx)
    return verts, faces


def add_icosphere(
    bm,
    subdivisions=1,
    radius=1.0,
    scale=(1, 1, 1),
    center=(0, 0, 0),
    rot=(0, 0, 0),
    swatch="leaf_sage",
    mat_idx=0,
    jitter=0.0,
    seed=1,
    top_swatch=None,
    bottom_swatch=None,
):
    res = bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    verts = res["verts"]
    if jitter > 0.0:
        rng = random.Random(seed)
        for v in verts:
            factor = 1.0 + rng.uniform(-jitter, jitter)
            v.co *= factor
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    )
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    faces = list({f for v in verts for f in v.link_faces})
    if top_swatch or bottom_swatch:
        bmesh.ops.recalc_face_normals(bm, faces=faces)
        uv_layer = bm.loops.layers.uv.verify()
        for f in faces:
            f.smooth = False
            f.material_index = mat_idx
            nz = f.normal.z
            if top_swatch and nz > 0.35:
                uv = swatch_uv(top_swatch)
            elif bottom_swatch and nz < -0.25:
                uv = swatch_uv(bottom_swatch)
            else:
                uv = swatch_uv(swatch)
            for loop in f.loops:
                loop[uv_layer].uv = uv
    else:
        _tag_faces(bm, faces, swatch, mat_idx)
    return verts, faces


def add_prism_roof(bm, width=3.0, depth=4.0, height=1.8, center=(0, 0, 0), rot=(0, 0, 0), swatch="roof_terracotta", mat_idx=0):
    hw, hd = width * 0.5, depth * 0.5
    coords = [
        (-hw, -hd, 0.0),
        (hw, -hd, 0.0),
        (hw, hd, 0.0),
        (-hw, hd, 0.0),
        (0.0, -hd, height),
        (0.0, hd, height),
    ]
    verts = [bm.verts.new(c) for c in coords]
    face_defs = [
        (0, 1, 2, 3),  # bottom
        (0, 1, 4),     # front gable
        (2, 3, 5),     # back gable
        (1, 2, 5, 4),  # right slope
        (3, 0, 4, 5),  # left slope
    ]
    faces = []
    for fd in face_defs:
        faces.append(bm.faces.new([verts[i] for i in fd]))
    mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    _tag_faces(bm, faces, swatch, mat_idx)
    return verts, faces


def add_ribbon_segment(bm, p0, p1, r0, r1, segments=5, swatch="wood_cedar_warm", mat_idx=0):
    """Create a tapered faceted cylinder segment directly between two 3D points."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return [], []
    mid = (v0 + v1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    mat = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=True,
        segments=segments,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=mat,
    )
    verts = res["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    _tag_faces(bm, faces, swatch, mat_idx)
    return verts, faces


def finalize_bmesh_to_object(
    name: str,
    bm: bmesh.types.BMesh,
    ground_origin: bool = True,
    center_xy: bool = False,
    use_emissive: bool = False,
    use_glass: bool = False,
):
    """
    Triangulate bmesh, enforce strict flat shading, optionally ground bottom at Z=0,
    attach shared palette materials, and link into the active scene.
    """
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)

    if len(bm.verts) > 0 and (ground_origin or center_xy):
        xs = [v.co.x for v in bm.verts]
        ys = [v.co.y for v in bm.verts]
        zs = [v.co.z for v in bm.verts]
        dx = -(min(xs) + max(xs)) * 0.5 if center_xy else 0.0
        dy = -(min(ys) + max(ys)) * 0.5 if center_xy else 0.0
        dz = -min(zs) if ground_origin else 0.0
        if abs(dx) > 1e-6 or abs(dy) > 1e-6 or abs(dz) > 1e-6:
            bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((dx, dy, dz)))

    for f in bm.faces:
        f.smooth = False

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Strictly disable smooth shading on every polygon
    if len(mesh.polygons) > 0:
        mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    mesh.update()

    mat_matte, mat_emissive, mat_glass = get_palette_materials()
    mesh.materials.append(mat_matte)
    if use_emissive or use_glass:
        mesh.materials.append(mat_emissive)
    if use_glass:
        mesh.materials.append(mat_glass)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def export_objects_to_glb(objects, category: str, filename: str, has_armature: bool = False):
    """Export one or more Blender objects cleanly to public/assets/models/<category>/<filename>."""
    out_dir = os.path.join(MODELS_DIR, category)
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, filename)

    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]

    # Apply transforms cleanly for non-armature assets
    if not has_armature:
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    kwargs = dict(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=(not has_armature),
        export_normals=True,
        export_texcoords=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_animations=has_armature,
        export_skins=has_armature,
        export_def_bones=False,
        export_cameras=False,
        export_lights=False,
    )
    if has_armature:
        kwargs["export_animation_mode"] = "NLA_TRACKS"
        kwargs["export_force_sampling"] = True
        kwargs["export_frame_step"] = 1

    bpy.ops.export_scene.gltf(**kwargs)
    return out_path


def save_blend_file(blend_name: str):
    """Save the current generated category scene to assets-source/blend/<blend_name>.blend."""
    blend_dir = os.path.join(BLENDER_SOURCE_DIR, "blend")
    out_dir = blend_dir if os.path.isdir(blend_dir) else BLENDER_SOURCE_DIR
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{blend_name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    return out_path
