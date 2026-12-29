"""
Master headless orchestrator for The Sundered Compass — Phase 1 Asset Pipeline.

Run via:
  blender --background --python blender-source/scripts/export_all.py

Actions:
  1. Generates the shared 16x16 palette atlas PNG (public/assets/textures/palette_atlas.png)
  2. Executes all modular generators (characters, nature, town, biomes, wildlife, props)
  3. Saves organized .blend source files into blender-source/
  4. Exports all flat-shaded low-poly .glb files to projects/sundered-compass/public/assets/models/
  5. Inspects every binary .glb header directly to record exact triangle counts,
     glTF Y-up bounding box dimensions, and animation clips in asset_manifest.json
  6. Checks triangle budgets from docs/art-bible.md and reports any issues
"""

import json
import os
import struct
import sys

# Ensure blender-source/scripts is on sys.path when invoked via Blender CLI
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from palette import (
    BLENDER_SOURCE_DIR,
    MODELS_DIR,
    PALETTE_ATLAS_PATH,
    PALETTE_SWATCHES,
    ensure_palette_atlas,
)
from generate_characters import generate_all_characters
from generate_nature import generate_all_nature
from generate_town import generate_all_town
from generate_biomes import generate_all_biomes
from generate_wildlife import generate_all_wildlife
from generate_props import generate_all_props


# Strict triangle budgets from docs/art-bible.md
CATEGORY_TRI_LIMITS = {
    "characters_base": (600, 1400),
    "characters_attachment": (40, 280),
    "nature_tree": (120, 450),
    "nature_prop": (40, 420),
    "structures": (40, 1800),
    "wildlife": (200, 700),
    "items": (40, 250),
}


def inspect_glb(glb_path: str):
    """Read binary GLB JSON chunk directly for exact runtime tris, bounds, and clips."""
    with open(glb_path, "rb") as f:
        header = f.read(12)
        magic, version, _length = struct.unpack("<4sII", header)
        if magic != b"glTF":
            raise ValueError(f"Invalid GLB magic in {glb_path}: {magic!r}")
        chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
        if chunk_type != b"JSON":
            raise ValueError(f"Expected JSON chunk first in {glb_path}")
        gltf = json.loads(f.read(chunk_len).decode("utf-8"))

    accessors = gltf.get("accessors", [])
    total_tris = 0
    mins = [float("inf"), float("inf"), float("inf")]
    maxs = [float("-inf"), float("-inf"), float("-inf")]

    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if "indices" in prim:
                total_tris += accessors[prim["indices"]]["count"] // 3
            elif "POSITION" in prim.get("attributes", {}):
                total_tris += accessors[prim["attributes"]["POSITION"]]["count"] // 3

            pos_idx = prim.get("attributes", {}).get("POSITION")
            if pos_idx is not None:
                acc = accessors[pos_idx]
                if "min" in acc and "max" in acc:
                    for i in range(3):
                        mins[i] = min(mins[i], acc["min"][i])
                        maxs[i] = max(maxs[i], acc["max"][i])

    if mins[0] == float("inf"):
        mins = [0.0, 0.0, 0.0]
        maxs = [0.0, 0.0, 0.0]

    dims = [round(maxs[i] - mins[i], 3) for i in range(3)]
    animations = [a.get("name", f"anim_{i}") for i, a in enumerate(gltf.get("animations", []))]
    materials = [m.get("name", f"mat_{i}") for i, m in enumerate(gltf.get("materials", []))]
    size_bytes = os.path.getsize(glb_path)

    return {
        "triangles": int(total_tris),
        "dimensions": {
            "width": dims[0],
            "height": dims[1],
            "depth": dims[2],
        },
        "boundsMin": [round(v, 3) for v in mins],
        "boundsMax": [round(v, 3) for v in maxs],
        "animations": animations,
        "materials": materials,
        "sizeBytes": size_bytes,
    }


def _budget_bucket(category: str, filename: str) -> str:
    if category == "characters":
        return "characters_base" if filename == "avatar_base.glb" else "characters_attachment"
    if category == "nature":
        return "nature_tree" if filename.startswith("tree_") else "nature_prop"
    return category


def main():
    print("=" * 72)
    print("THE SUNDERED COMPASS — PHASE 1 BLENDER ASSET PIPELINE")
    print("=" * 72)

    atlas_path = ensure_palette_atlas()
    print(f"[Palette] Generated 16x16 swatch atlas ({len(PALETTE_SWATCHES)} swatches): {atlas_path}")

    all_exported = []
    runners = [
        ("characters", generate_all_characters),
        ("nature", generate_all_nature),
        ("town", generate_all_town),
        ("biomes", generate_all_biomes),
        ("wildlife", generate_all_wildlife),
        ("items", generate_all_props),
    ]

    for label, fn in runners:
        print(f"\n[Generator] Running {label}...")
        paths = fn()
        print(f"[Generator] Exported {len(paths)} GLB assets for {label}.")
        all_exported.extend(paths)

    # Inspect every exported GLB & build asset_manifest.json
    manifest_assets = []
    budget_warnings = []
    category_counts = {}
    total_bytes = 0

    for full_path in sorted(all_exported):
        rel_path = os.path.relpath(full_path, MODELS_DIR).replace("\\", "/")
        parts = rel_path.split("/")
        category = parts[0]
        filename = parts[-1]
        info = inspect_glb(full_path)

        bucket = _budget_bucket(category, filename)
        lo, hi = CATEGORY_TRI_LIMITS.get(bucket, (0, 2000))
        in_budget = lo <= info["triangles"] <= hi
        if not in_budget:
            budget_warnings.append(f"{rel_path}: {info['triangles']} tris (expected {lo}..{hi} for {bucket})")

        category_counts[category] = category_counts.get(category, 0) + 1
        total_bytes += info["sizeBytes"]

        manifest_assets.append(
            {
                "id": os.path.splitext(filename)[0],
                "category": category,
                "path": f"/assets/models/{rel_path}",
                "triangles": info["triangles"],
                "withinBudget": in_budget,
                "dimensions": info["dimensions"],
                "boundsMin": info["boundsMin"],
                "boundsMax": info["boundsMax"],
                "animations": info["animations"],
                "materials": info["materials"],
                "sizeBytes": info["sizeBytes"],
            }
        )

    manifest = {
        "schemaVersion": "1.0.0",
        "project": "The Sundered Compass",
        "paletteAtlas": "/assets/textures/palette_atlas.png",
        "paletteSwatchCount": len(PALETTE_SWATCHES),
        "totalAssets": len(manifest_assets),
        "totalSizeBytes": total_bytes,
        "countsByCategory": category_counts,
        "budgetWarnings": budget_warnings,
        "assets": manifest_assets,
    }

    manifest_path = os.path.join(MODELS_DIR, "asset_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("\n" + "=" * 72)
    print(f"EXPORT COMPLETE: {len(manifest_assets)} GLB assets ({total_bytes / 1024:.1f} KB total)")
    for cat, cnt in sorted(category_counts.items()):
        print(f"  - {cat}: {cnt} models")
    print(f"Manifest saved: {manifest_path}")
    print(f"Blend sources saved in: {BLENDER_SOURCE_DIR}")
    if budget_warnings:
        print("\nBUDGET WARNINGS:")
        for w in budget_warnings:
            print(f"  ! {w}")
    else:
        print("\nALL ASSETS PASSED STRICT TRIANGLE BUDGETS!")
    print("=" * 72)


if __name__ == "__main__":
    main()
