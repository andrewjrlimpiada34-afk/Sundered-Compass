"""
Low-Poly Flat-Shaded Grand Compass Icon, Splash & Screenshot Generator
for The Sundered Compass (Tauri v2 PC, Capacitor Android, and Download Website).
Uses Pillow with hard geometric triangular facets matching docs/art-bible.md.
"""
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw

GAME_DIR = Path(__file__).resolve().parents[1]  # Sundered-Compass repo root
TAURI_ICONS = GAME_DIR / "src-tauri" / "icons"
ANDROID_RES_SRC = GAME_DIR / "resources" / "android"
WEB_PUBLIC = GAME_DIR / "website" / "public"
WEB_SHOTS = WEB_PUBLIC / "screenshots"

# Exact palette hexes from docs/art-bible.md
C_INDIGO_DEEP = (7, 33, 90, 255)
C_INDIGO_DARK = (11, 22, 54, 255)
C_TEAL_SKY = (91, 188, 205, 255)
C_TEAL_SHADOW = (11, 92, 111, 255)
C_GOLD_LIT = (255, 209, 92, 255)
C_GOLD_MID = (232, 184, 88, 255)
C_GOLD_DARK = (168, 114, 42, 255)
C_CRIMSON_LIT = (244, 96, 108, 255)
C_CRIMSON_DARK = (176, 48, 68, 255)
C_AQUA_LIT = (102, 255, 240, 255)
C_AQUA_MID = (76, 209, 200, 255)
C_AQUA_DARK = (24, 134, 146, 255)
C_CREAM = (255, 246, 214, 255)


def poly_pts(cx, cy, r, sides, angle_offset=0.0):
    return [
        (
            cx + math.cos(angle_offset + (2 * math.pi * i) / sides) * r,
            cy + math.sin(angle_offset + (2 * math.pi * i) / sides) * r,
        )
        for i in range(sides)
    ]


def draw_compass_emblem(draw, cx, cy, radius, include_bg=True):
    """Draws a crisp flat-shaded faceted 8-point Grand Compass emblem."""
    if include_bg:
        # Faceted octagonal slate-indigo crest backdrop
        outer = poly_pts(cx, cy, radius * 0.96, 8, math.pi / 8)
        draw.polygon(outer, fill=C_INDIGO_DARK)
        # Upper-left sunlit teal bevel vs lower-right deep shadow bevel
        inner = poly_pts(cx, cy, radius * 0.87, 8, math.pi / 8)
        for i in range(8):
            j = (i + 1) % 8
            col = C_TEAL_SKY if i in (4, 5, 6) else (C_TEAL_SHADOW if i in (3, 7) else C_INDIGO_DEEP)
            draw.polygon([outer[i], outer[j], inner[j], inner[i]], fill=col)
        # Inner faceted sky dome split into 8 subtle triangles
        for i in range(8):
            j = (i + 1) % 8
            tri_col = (14, 48, 108, 255) if i % 2 == 0 else C_INDIGO_DEEP
            draw.polygon([(cx, cy), inner[i], inner[j]], fill=tri_col)

    # Outer brass compass bezel ring (faceted 12-gon)
    ring_out = poly_pts(cx, cy, radius * 0.72, 12, math.pi / 12)
    ring_in = poly_pts(cx, cy, radius * 0.59, 12, math.pi / 12)
    for i in range(12):
        j = (i + 1) % 12
        col = C_GOLD_LIT if i in (6, 7, 8, 9) else (C_GOLD_MID if i in (5, 10, 11) else C_GOLD_DARK)
        draw.polygon([ring_out[i], ring_out[j], ring_in[j], ring_in[i]], fill=col)

    # 4 Minor Diagonal Rays (NE, SE, SW, NW)
    for k in range(4):
        ang = math.pi / 4 + k * (math.pi / 2)
        tip = (cx + math.cos(ang) * radius * 0.56, cy + math.sin(ang) * radius * 0.56)
        left = (cx + math.cos(ang - 0.34) * radius * 0.18, cy + math.sin(ang - 0.34) * radius * 0.18)
        right = (cx + math.cos(ang + 0.34) * radius * 0.18, cy + math.sin(ang + 0.34) * radius * 0.18)
        draw.polygon([(cx, cy), left, tip], fill=C_GOLD_MID)
        draw.polygon([(cx, cy), tip, right], fill=C_GOLD_DARK)

    # 4 Major Cardinal Star Needles (N=Crimson True-North, E/W=Gold, S=Aqua)
    cardinals = [
        (-math.pi / 2, C_CRIMSON_LIT, C_CRIMSON_DARK, 0.84),  # North
        (0.0, C_GOLD_LIT, C_GOLD_DARK, 0.76),                 # East
        (math.pi / 2, C_AQUA_LIT, C_AQUA_DARK, 0.78),         # South
        (math.pi, C_GOLD_LIT, C_GOLD_MID, 0.76),              # West
    ]
    for ang, c_lit, c_dark, r_mult in cardinals:
        tip = (cx + math.cos(ang) * radius * r_mult, cy + math.sin(ang) * radius * r_mult)
        left = (cx + math.cos(ang - 0.32) * radius * 0.22, cy + math.sin(ang - 0.32) * radius * 0.22)
        right = (cx + math.cos(ang + 0.32) * radius * 0.22, cy + math.sin(ang + 0.32) * radius * 0.22)
        draw.polygon([(cx, cy), left, tip], fill=c_lit)
        draw.polygon([(cx, cy), tip, right], fill=c_dark)

    # Center Faceted True-North Jewel (Octahedron)
    jewel = poly_pts(cx, cy, radius * 0.20, 4, 0.0)
    draw.polygon([(cx, cy), jewel[2], jewel[3]], fill=C_CREAM)
    draw.polygon([(cx, cy), jewel[3], jewel[0]], fill=C_GOLD_LIT)
    draw.polygon([(cx, cy), jewel[0], jewel[1]], fill=C_AQUA_MID)
    draw.polygon([(cx, cy), jewel[1], jewel[2]], fill=C_AQUA_LIT)


def render_icon(size, include_bg=True, scale=0.92):
    # Render at 2x supersampling then LANCZOS downsample for ultra-crisp geometric edges
    ss = size * 2
    img = Image.new("RGBA", (ss, ss), C_INDIGO_DARK if include_bg else (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    if include_bg:
        # Subtle faceted diagonal split background
        draw.polygon([(0, 0), (ss, 0), (0, ss)], fill=(12, 42, 98, 255))
        draw.polygon([(ss, 0), (ss, ss), (0, ss)], fill=C_INDIGO_DARK)
    draw_compass_emblem(draw, ss / 2, ss / 2, (ss / 2) * scale, include_bg=include_bg)
    return img.resize((size, size), Image.Resampling.LANCZOS)


def render_splash(w, h):
    img = Image.new("RGBA", (w, h), C_INDIGO_DARK)
    draw = ImageDraw.Draw(img)
    # Stratified low-poly sky bands
    bands = [
        (0.0, 0.25, (62, 162, 184, 255)),
        (0.25, 0.48, (91, 188, 205, 255)),
        (0.48, 0.68, (174, 195, 190, 255)),
        (0.68, 1.0, (14, 48, 92, 255)),
    ]
    for y0, y1, col in bands:
        draw.rectangle([0, int(h * y0), w, int(h * y1)], fill=col)

    # Jagged distant flat-shaded mountain silhouette (lit left face / cool shaded right face)
    peaks = [
        (0.08, 0.68, 0.22, 0.34, 0.38, 0.70),
        (0.28, 0.70, 0.50, 0.26, 0.72, 0.70),
        (0.60, 0.70, 0.80, 0.36, 0.96, 0.68),
    ]
    for x0, y0, px, py, x1, y1 in peaks:
        draw.polygon([(w * x0, h * y0), (w * px, h * py), (w * px, h * y1)], fill=(198, 214, 196, 255))
        draw.polygon([(w * px, h * py), (w * x1, h * y1), (w * px, h * y1)], fill=(48, 114, 134, 255))

    # Foreground angular hills
    draw.polygon([(0, h), (0, h * 0.72), (w * 0.42, h * 0.65), (w * 0.55, h)], fill=(116, 147, 116, 255))
    draw.polygon([(w, h), (w * 0.45, h), (w * 0.62, h * 0.66), (w, h * 0.74)], fill=(11, 92, 111, 255))

    # Center Compass Emblem
    r = min(w, h) * 0.24
    draw_compass_emblem(draw, w / 2, h * 0.48, r, include_bg=True)
    return img


def render_region_diorama(path, palette, title_style):
    """Generates a crisp 960x540 flat-shaded low-poly diorama art card for each biome."""
    w, h = 960, 540
    img = Image.new("RGBA", (w, h), palette["sky_top"])
    draw = ImageDraw.Draw(img)

    # Sky gradient facets
    draw.rectangle([0, 0, w, int(h * 0.35)], fill=palette["sky_top"])
    draw.rectangle([0, int(h * 0.35), w, int(h * 0.62)], fill=palette["sky_mid"])
    draw.rectangle([0, int(h * 0.62), w, h], fill=palette["ground_dark"])

    # Warm sun disc or glowing portal
    sx, sy = int(w * 0.76), int(h * 0.20)
    draw.polygon(poly_pts(sx, sy, 42, 8, math.pi / 8), fill=palette["sun"])

    # Low-poly puffy clouds
    for cx, cy, cr in [(170, 95, 36), (210, 90, 28), (520, 78, 32), (558, 84, 24), (830, 125, 26)]:
        draw.polygon(poly_pts(cx, cy, cr, 7, 0.2), fill=palette["cloud"])

    # Mountain / Canyon ridge facets
    ridges = [
        (0, 360, 160, 165, 330, 360),
        (210, 370, 440, 120, 660, 370),
        (540, 365, 760, 175, 960, 365),
    ]
    for x0, y0, px, py, x1, y1 in ridges:
        draw.polygon([(x0, y0), (px, py), (px, y1)], fill=palette["peak_lit"])
        draw.polygon([(px, py), (x1, y1), (px, y1)], fill=palette["peak_dark"])

    # Midground rolling low-poly terrain wedges
    draw.polygon([(0, h), (0, 345), (340, 325), (490, h)], fill=palette["ground_lit"])
    draw.polygon([(310, h), (530, 330), (960, 355), (960, h)], fill=palette["ground_mid"])

    # Water / River / Lagoon / Trench accent
    if title_style in ("briarhaven", "solis_cay", "abyssal", "convergent"):
        draw.polygon([(260, 540), (420, 360), (545, 360), (700, 540)], fill=palette["water_lit"])
        draw.polygon([(340, 540), (455, 360), (505, 360), (560, 540)], fill=palette["water_bright"])

    # Signature foreground landmark silhouettes (low-poly faceted)
    if title_style == "ironpeak":
        # Watchfire brazier & pine silhouettes
        for tx, ty, sc in [(140, 440, 1.0), (210, 460, 0.85), (790, 450, 1.1)]:
            draw.polygon([(tx, ty - 95 * sc), (tx - 38 * sc, ty), (tx, ty)], fill=(70, 118, 92, 255))
            draw.polygon([(tx, ty - 95 * sc), (tx + 38 * sc, ty), (tx, ty)], fill=(24, 62, 74, 255))
        draw.polygon([(465, 455), (495, 455), (490, 405), (470, 405)], fill=(62, 74, 92, 255))
        draw.polygon([(480, 365), (464, 405), (496, 405)], fill=(255, 198, 92, 255))
    elif title_style == "solis_cay":
        # Lighthouse & Wooden Skiff
        draw.polygon([(710, 410), (748, 410), (740, 255), (718, 255)], fill=(246, 240, 224, 255))
        draw.polygon([(715, 255), (743, 255), (729, 222)], fill=(244, 96, 108, 255))
        draw.polygon([(400, 460), (510, 460), (490, 485), (420, 485)], fill=(168, 112, 72, 255))
        draw.polygon([(456, 458), (456, 378), (498, 440)], fill=(255, 242, 212, 255))
    elif title_style == "abyssal":
        # Glowing Kelp stalks, Geodesic Dome & Manta Ray
        for kx in [130, 185, 790, 845]:
            draw.polygon([(kx, 540), (kx - 14, 340), (kx + 18, 355), (kx + 12, 540)], fill=(36, 178, 160, 255))
            draw.polygon(poly_pts(kx + 2, 338, 12, 6), fill=(102, 255, 240, 255))
        draw.polygon(poly_pts(480, 425, 78, 8, math.pi / 8), fill=(26, 118, 146, 255))
        draw.polygon(poly_pts(480, 425, 62, 8, math.pi / 8), fill=(102, 255, 240, 255))
        # Manta silhouette overhead
        draw.polygon([(300, 215), (370, 185), (440, 215), (370, 242)], fill=(66, 232, 224, 255))
    elif title_style == "convergent":
        # Grand Sanctum Pedestal & 5-Seal Compass Beacon
        draw.polygon([(400, 470), (560, 470), (532, 412), (428, 412)], fill=(220, 210, 190, 255))
        draw.polygon([(476, 412), (484, 412), (484, 150), (476, 150)], fill=(255, 224, 128, 255))
        draw_compass_emblem(draw, 480, 278, 66, include_bg=False)

    img.convert("RGB").save(path, format="PNG", optimize=True)


def main():
    for d in [TAURI_ICONS, ANDROID_RES_SRC, WEB_PUBLIC, WEB_SHOTS]:
        d.mkdir(parents=True, exist_ok=True)

    # 1. Tauri v2 Desktop & Windows Installer Icons
    tauri_sizes = {
        "32x32.png": 32,
        "128x128.png": 128,
        "128x128@2x.png": 256,
        "icon.png": 512,
        "StoreLogo.png": 50,
        "Square30x30Logo.png": 30,
        "Square44x44Logo.png": 44,
        "Square71x71Logo.png": 71,
        "Square89x89Logo.png": 89,
        "Square107x107Logo.png": 107,
        "Square142x142Logo.png": 142,
        "Square150x150Logo.png": 150,
        "Square284x284Logo.png": 284,
        "Square310x310Logo.png": 310,
    }
    base_512 = render_icon(512, include_bg=True)
    for name, sz in tauri_sizes.items():
        render_icon(sz, include_bg=True).save(TAURI_ICONS / name, format="PNG", optimize=True)
    base_512.save(
        TAURI_ICONS / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    # 2. Android Adaptive Icons & Splash Screens
    render_icon(1024, include_bg=True).save(ANDROID_RES_SRC / "icon-only.png", format="PNG", optimize=True)
    render_icon(432, include_bg=False, scale=0.66).save(
        ANDROID_RES_SRC / "icon-foreground.png", format="PNG", optimize=True
    )
    render_splash(1920, 1080).save(ANDROID_RES_SRC / "splash-land.png", format="PNG", optimize=True)
    render_splash(1080, 1920).save(ANDROID_RES_SRC / "splash-port.png", format="PNG", optimize=True)

    # 3. Website Favicon, Touch Icon & OG Banner
    render_icon(64, include_bg=True).save(WEB_PUBLIC / "favicon.png", format="PNG", optimize=True)
    render_icon(180, include_bg=True).save(WEB_PUBLIC / "apple-touch-icon.png", format="PNG", optimize=True)
    render_splash(1200, 630).convert("RGB").save(WEB_PUBLIC / "og-card.png", format="PNG", optimize=True)

    # 4. Region Gallery Diorama Captures (Briarhaven uses exact reference still if present!)
    ref_img = Path(r"C:\Users\asus\.gemini\antigravity\brain\4a3e7015-fc15-442e-b51f-fca1783b0c04\.user_uploaded\media_1798562982055_8e252dac.jpg")
    if ref_img.exists():
        Image.open(ref_img).convert("RGB").resize((960, 540), Image.Resampling.LANCZOS).save(
            WEB_SHOTS / "map1_briarhaven.png", format="PNG", optimize=True
        )
    else:
        render_region_diorama(
            WEB_SHOTS / "map1_briarhaven.png",
            {
                "sky_top": (83, 172, 190), "sky_mid": (174, 195, 190), "sun": (255, 232, 194),
                "cloud": (255, 240, 224), "peak_lit": (190, 212, 192), "peak_dark": (72, 132, 146),
                "ground_lit": (162, 178, 118), "ground_mid": (116, 147, 116), "ground_dark": (11, 92, 111),
                "water_lit": (78, 198, 210), "water_bright": (132, 232, 238),
            },
            "briarhaven",
        )

    render_region_diorama(
        WEB_SHOTS / "map2_ironpeak.png",
        {
            "sky_top": (78, 138, 174), "sky_mid": (182, 202, 214), "sun": (255, 238, 204),
            "cloud": (244, 246, 250), "peak_lit": (228, 236, 244), "peak_dark": (68, 88, 116),
            "ground_lit": (152, 166, 178), "ground_mid": (92, 108, 126), "ground_dark": (24, 42, 76),
            "water_lit": (92, 176, 196), "water_bright": (150, 220, 236),
        },
        "ironpeak",
    )
    render_region_diorama(
        WEB_SHOTS / "map3_solis_cay.png",
        {
            "sky_top": (56, 176, 206), "sky_mid": (166, 222, 224), "sun": (255, 224, 152),
            "cloud": (255, 244, 228), "peak_lit": (242, 204, 156), "peak_dark": (156, 126, 108),
            "ground_lit": (236, 204, 148), "ground_mid": (122, 172, 118), "ground_dark": (16, 106, 128),
            "water_lit": (48, 192, 204), "water_bright": (112, 242, 236),
        },
        "solis_cay",
    )
    render_region_diorama(
        WEB_SHOTS / "map4_abyssal_shelf.png",
        {
            "sky_top": (10, 62, 92), "sky_mid": (18, 96, 124), "sun": (124, 244, 242),
            "cloud": (48, 156, 174), "peak_lit": (38, 126, 148), "peak_dark": (10, 40, 74),
            "ground_lit": (26, 98, 120), "ground_mid": (14, 66, 96), "ground_dark": (6, 27, 58),
            "water_lit": (28, 134, 156), "water_bright": (102, 255, 240),
        },
        "abyssal",
    )
    render_region_diorama(
        WEB_SHOTS / "map5_convergent_reach.png",
        {
            "sky_top": (45, 125, 154), "sky_mid": (218, 194, 168), "sun": (255, 214, 124),
            "cloud": (250, 236, 218), "peak_lit": (182, 168, 194), "peak_dark": (54, 48, 98),
            "ground_lit": (168, 176, 132), "ground_mid": (104, 118, 128), "ground_dark": (22, 32, 74),
            "water_lit": (64, 184, 198), "water_bright": (160, 238, 228),
        },
        "convergent",
    )

    print("GENERATED_ICONS_AND_SCREENSHOTS_OK")


if __name__ == "__main__":
    main()
