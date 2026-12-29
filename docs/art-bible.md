# The Sundered Compass — Art Bible

**Visual Target:** Minimal Flat-Shaded Low-Poly 3D Adventure Diorama  
**Reference Benchmark:** Attached Briarhaven valley concept still (hard triangular facets, flat matte palette colors, zero photo textures, warm golden-peach sunlight paired with deep cool teal/indigo shadows, puffy flat-shaded clouds, soft atmospheric distance fog over jagged mountains).

---

## 1. Visual Style Pillars (Non-Negotiable Rules)

1. **Hard Triangular Facets Everywhere:** Every terrain chunk, rock, tree canopy, cloud, prop, character, and creature uses flat shading (`flatShading: true` in Three.js, `Shade Flat` / split edge normals in Blender). Smooth Gouraud/Phong shading is **forbidden** so light breaks cleanly across crisp polygonal planes.
2. **Zero Photo Textures:** No photorealistic bark, grass, stone, wood grain, or normal maps. Surface richness comes strictly from intentional low-poly silhouette breaks, planar bevels, and bold color-blocking via a single shared **256×256 Flat Palette Atlas** (nearest-neighbor filtered, mipmaps disabled) and/or per-face vertex colors (`COLOR_0`).
3. **Matte Tactile Surface Response:**
   - Default World Material: `MeshStandardMaterial` with `roughness: 0.90`, `metalness: 0.0`, `flatShading: true`.
   - Water Material: `roughness: 0.25`, `metalness: 0.08`, crisp faceted normal perturbation.
   - Metal / Compass Brass / Waygate Gold: `roughness: 0.38`, `metalness: 0.45`.
   - Emissive Runes / Bioluminescence / Lanterns: Flat unlit/emissive swatch (`emissiveIntensity: 1.2 – 1.8`, selectively caught by Bloom on `High` preset).
4. **Warm Sunlight vs. Cool Teal-Indigo Shadows:** This is the defining signature extracted directly from the reference artwork. Shadows are **never neutral gray or pure black**—they shift decisively into saturated deep teal (`#0B5C6F`) and rich midnight indigo (`#07215A` / `#000040`), contrasting against warm cream-peach directional sunlight (`#FFE8C2`).
5. **Layered Atmospheric Depth:** Foreground silhouettes drop into dark indigo-navy (`#07215A`–`#000040`) to frame bright sunlit mid-grounds, while background jagged mountains desaturate smoothly into airy aqua-sage fog (`#AEC3BE` / `#AABAB7`).
6. **Flat-Shaded Puffy Clouds:** Built from merged, slightly flattened low-poly icosahedrons (`20–40 tris` per puff, `80–160 tris` per cloud cluster) tinted warm cream on top (`#FFDDBD`) and soft apricot underneath (`#E8C9AC`), floating slowly across the teal sky dome.

---

## 2. Master Lighting & Atmosphere Formula

| Light / Atmosphere Layer | Map 1 Reference Values | Technical Notes |
|---|---|---|
| **Key Directional Sun** | Color `#FFE8C2`, Intensity `2.1`, Elevation `36°`, Azimuth `42°` | Warm cream-gold raking light that emphasizes triangular facets across hillsides and canopies |
| **Hemisphere Fill Light** | Sky `#5BBCCD`, Ground `#0B5C6F`, Intensity `0.85` | Pushes upward-facing shadows into crisp teal and downward-facing crevices into cool blue-indigo |
| **Ambient Shadow Floor** | Color `#07215A`, Intensity `0.28` | Guarantees shadowed rock faces and foreground silhouettes read deep indigo rather than muddy brown |
| **Atmospheric Distance Fog** | `THREE.Fog` (Linear) or `FogExp2` tinted `#AEC3BE` | Begins at `95m` (`Mid`) / `150m` (`High`), seamlessly blending jagged background peaks into the horizon |
| **Sky Gradient Dome** | Zenith `#53ACBE` → Mid `#5BBCCD` → Horizon `#9ECDD0` | Custom lightweight vertex-colored low-poly skydome (`128 tris`) |

---

## 3. Exact Regional Color Palettes

### 3.1 Map 1 — Briarhaven Town *(Directly Extracted from Reference Image)*

Every hex swatch below is sampled directly from the reference scene to lock our flagship visual identity:

| Palette Group | Swatch Name | Hex | Usage in Scene |
|---|---|---|---|
| **Sky & Atmosphere** | Zenith Teal | `#53ACBE` | Upper sky dome |
| | Horizon Aqua | `#5BBCCD` | Mid-to-lower sky gradient |
| | Valley Distance Fog | `#AEC3BE` | Distance fog & mountain haze |
| **Flat-Shaded Clouds** | Cloud Cream Highlight | `#FFDDBD` | Sun-facing upper cloud facets |
| | Cloud Soft Apricot | `#EDD2B7` | Mid-tone cloud facets |
| | Cloud Warm Underside | `#E8C9AC` | Shaded lower cloud facets |
| **Distant Mountains** | Sunlit Peak Pale Sage | `#C4C7B6` | Sun-catching facets of distant jagged peaks |
| | Cool Mist Slope | `#B5BCB5` | Mid-distance mountain faces |
| | Far Ridge Blue-Grey | `#AABAB7` | Deep background silhouette peaks |
| **Foliage & Trees** | Sunlit Lime Tip | `#FFEF9A` | Brightest sunlit canopy & wildflower tips |
| | Warm Chartreuse Leaf | `#B2B97A` | Lit upper oak/birch foliage facets |
| | Mid Sage Canopy | `#749374` | Primary mid-tone tree crown facets |
| | Shaded Olive Canopy | `#628C73` | Secondary shaded foliage planes |
| | Deep Pine Teal Shadow | `#0B5C6F` | Deep underside of tree crowns & bushes |
| **Meadow & Terrain** | Sunlit Meadow Grass | `#A2AB74` | Sun-facing rolling grass slopes |
| | Mid Olive Turf | `#8A9D6F` | Standard valley meadow facets |
| | Shaded Meadow Sage | `#6C745D` | Away-facing hill planes & dirt verges |
| **Riverbank & Sandstone** | Lit Peach Sandstone | `#F8B07E` | Sun-facing terraced riverbank cliffs |
| | Warm Tan Sand | `#D7AF82` | Mid riverbank earth & dry paths |
| | Ochre Clay Bank | `#BC9762` | Lower damp bank strata |
| | Terracotta Shadow Earth | `#B07D68` | Shaded riverbank facets & boulders |
| **River Water** | Shallow Mint Foam | `#E2EEC8` | Shoreline edge & gentle current ripples |
| | Bright River Aqua | `#63B3BC` | Lit stream surface facets |
| | Shaded Turquoise Water | `#5BAFB9` | Deeper mid-channel water planes |
| **Wood & Architecture** | Lit Plank Cedar | `#DFCE9A` | Arched wooden bridge top planks |
| | Warm Cedar Timber | `#C6A577` | Fences, beams, cottage framing |
| | Weathered Crate Cedar | `#956A59` | Crates, barrels, shaded timber posts |
| | Birch Bark Cream | `#C0AB8E` | Pale birch tree trunks |
| | Birch Bark Slate Shadow | `#0F5378` | Shaded side of pale trunks |
| **Deep Shadows** | Shadow Blue-Teal | `#03476E` | Cast ground shadows across roads & grass |
| | Deep Indigo Rock | `#07215A` | Heavy foreground cliff/boulder shadow facets |
| | Foreground Navy Silhouette | `#000040` | Darkest foreground cattail/reed silhouettes |
| **Character & Accents** | Wayfarer Flannel Coral | `#F4606C` | Hero accent cloth & ribbons |
| | Wildflower Violet | `#6E5AA8` | Meadow flower clusters (lit) / `#3F3F71` (shadow) |
| | Lilypad Emerald | `#64A06C` | River lilypads & reeds |
| | Lotus Petal Blush | `#FCDDAE` | Pond blossom accent |

---

### 3.2 Map 2 — Ironpeak Ridge *(Alpine Mountains)*

Preserves the exact warm-key / cool-indigo-shadow contrast while shifting the base hue into crisp alpine granite, snow ivory, autumn larch gold, and oxidized iron:

| Palette Group | Swatch Name | Hex | Usage |
|---|---|---|---|
| **Sky & Fog** | Crisp Alpine Cerulean | `#4B96B8` | Upper sky dome |
| | Glacial Mist Fog | `#BDD1D9` | High-altitude distance fog |
| | Cloud Ivory Peach | `#FCE4CE` | Flat-shaded alpine cloud caps |
| **Rock & Snow** | Sunlit Snow Cap | `#F4F1E6` | Ridge tops & sunlit snowdrifts |
| | Shaded Ice Blue | `#9BBCD1` | Away-facing snow facets |
| | Lit Granite Facet | `#B8B3A8` | Sunlit cliff ledges & boulders |
| | Slate Crag Mid | `#7B8996` | Vertical mountain walls |
| | Deep Cobalt Shadow | `#122B5C` | Steep crag crevices & cast shadows |
| **Alpine Flora** | Golden Larch Crown | `#E8B858` | Sunlit autumn mountain larches |
| | Frost Pine Mid | `#3F6F6B` | Evergreen spruce & alpine pines |
| | Pine Shadow Teal | `#0E3C52` | Under-canopy shadow facets |
| **Mine & Iron Props** | Oxidized Iron Ore | `#C96846` | Iron veins, brazier bowls, cable hooks |
| | Mine Timber Amber | `#A87B54` | Trestles, cable-car pylons, ladders |
| | Copper Lantern Glow | `#FFCA6B` | Signal beacons & mine lanterns (emissive) |

---

### 3.3 Map 3 — Solis Cay *(Sunlit Tropical Island)*

Vibrant turquoise lagoons, warm coral-biscuit sand, lime palm fronds, whitewashed coastal stucco, and cool turquoise-indigo shadows:

| Palette Group | Swatch Name | Hex | Usage |
|---|---|---|---|
| **Sky & Fog** | Tropical Zenith Cyan | `#38A9C7` | Overhead sunlit sky |
| | Sun-Haze Aqua Fog | `#A8DEE0` | Horizon ocean mist |
| | Tradewind Cloud Cream | `#FFF0D6` | Puffy coastal cumulus clusters |
| **Ocean & Lagoon** | Shoreline Foam White | `#EEF8E8` | Breaking surf ring & shallow sandbars |
| | Shallow Lagoon Aqua | `#4CD1C8` | Waist-deep cove water |
| | Mid Reef Turquoise | `#249BB3` | Navigable skiff waters |
| | Deep Pelagic Indigo | `#104973` | Outer reef drop-off & water shadows |
| **Island Terrain** | Sunlit Biscuit Sand | `#F7D7A0` | Beaches & tidal sandbars |
| | Warm Coral Sandstone | `#E6996E` | Coastal bluffs & sea-arch stone |
| | Terracotta Cliff Shadow | `#8E545F` | Shaded cliff strata |
| | Deep Cove Shadow | `#153363` | Cave mouths & palm cast shadows |
| **Coastal Flora & Props** | Sunlit Palm Lime | `#B8CF65` | Upper palm fronds & coastal grass |
| | Sea-Grape Emerald | `#4D9668` | Dense island scrub & shaded fronds |
| | Whitewashed Stucco | `#F4ECDC` | Lighthouse tower & harbor cottages |
| | Driftwood Sun-Bleached | `#C9B294` | Docks, wooden skiff hull, boardwalks |
| | Hibiscus Coral Accent | `#F2666B` | Sails, buoys, island blossoms |

---

### 3.4 Map 4 — The Abyssal Shelf *(Under Oceans)*

A dramatic underwater low-poly world illuminated by sunlit caustic shafts from above and glowing bioluminescent flora below, preserving clean polygonal readability:

| Palette Group | Swatch Name | Hex | Usage |
|---|---|---|---|
| **Water Volume & Fog** | Surface Caustic Aqua | `#5FD4CF` | Upper dome / light-shaft source |
| | Mid Pelagic Teal | `#176B87` | Underwater ambient distance fog |
| | Abyssal Trench Navy | `#061B3A` | Deep backdrop & heavy shadow floor |
| **Seabed & Ruins** | Lit Limestone Silt | `#88B8B0` | Sun-dappled sandy ocean floor |
| | Sunken Temple Stone | `#4A7C85` | Carved underwater archways & pillars |
| | Basalt Trench Rock | `#193A57` | Deep rift walls & vent chimneys |
| | Shadow Trench Indigo | `#071636` | Deep overhangs & shaded ruin interiors |
| **Underwater Flora** | Kelp Canopy Olive-Teal | `#3C8C7E` | Swaying low-poly giant kelp blades |
| | Coral Fan Salmon | `#F08575` | Shallow-shelf coral structures |
| | Anemone Violet | `#7E5CA8` | Reef accents & sponge clusters |
| **Bioluminescence & Props** | Biolum Cyan Glow | `#66FFF0` | Glowing polyps, sonar rings, O₂ bubble vents (emissive) |
| | Lanternfish Amber | `#FFB85C` | Deep conduit orbs & diving bell lamps (emissive) |
| | Oxidized Diving Bronze | `#9E7A56` | Sunken shipwrecks, brass valves, diving bells |

---

### 3.5 Map 5 — The Convergent Reach *(Limited Open World)*

A majestic high-altitude golden-hour sanctuary uniting all four earlier biome echoes around the ancient Convergence Spire, framed by obsidian basalt cliffs and luminescent indigo-violet Drift Mist:

| Palette Group | Swatch Name | Hex | Usage |
|---|---|---|---|
| **Sky & Drift Horizon** | Dusk-Teal Zenith | `#2D7D9A` | High plateau sky |
| | Golden-Mist Horizon | `#DFC4A4` | Warm horizon glow behind the Spire |
| | Cloud Rose-Peach | `#FAD1B4` | High golden-hour cloud clusters |
| **Drift Mist Perimeter** | Drift Violet Core | `#6A4BC2` | Glowing boundary mist ribbons (emissive) |
| | Drift Indigo Haze | `#251C5E` | Impassable outer Drift Mist wall |
| **Plateau & Cliffs** | High Plateau Gold-Sage | `#C4BA76` | Sunlit central grasslands |
| | Ancient Olive Steppe | `#7E916A` | Secondary meadow terraces |
| | Basalt Perimeter Cliff | `#2B354D` | Sheer un-climbable boundary walls |
| | Obsidian Shadow Facet | `#0A1230` | Deep chasm & cliff underside shadows |
| **Spire & Monuments** | Ancient Ivory Monolith | `#E5DEC9` | Convergence Spire & Waygate rings |
| | Weathered Marble Cool | `#9BA8B0` | Shaded stone plinths & stairs |
| | Grand Compass Gold | `#FFD15C` | Compass conduits, active Seal inlays (emissive/metallic) |
| | Harmonic Cyan Energy | `#66E6DB` | Stabilized Waygate ley-lines connecting all 5 Seals |

---

## 4. Strict Triangle & Draw-Call Budgets

Every Blender asset created in Phase 1 MUST conform to these hard upper and lower triangle limits (counted as **triangulated faces** prior to `.glb` export):

### 4.1 Per-Asset Triangle Budgets

| Asset Category | Strict Tri Budget | Sub-Tier Breakdown & Guidelines |
|---|---:|---|
| **Props (Small / Medium / Hero)** | **40 – 250 tris** | Tiny scatter (rocks, wildflowers, mushrooms, shells, reeds): `40–80 tris`<br>Standard props (crates, barrels, fence segments, signposts, lanterns, campfires, ore nodes): `80–160 tris`<br>Hero props (Waygate pedestals, repairable pumps, prism mirrors, compass shrines, treasure chests): `160–250 tris` |
| **Trees & Large Flora** | **120 – 450 tris** | Bushes, cattail clusters, coral fans, saplings: `120–180 tris`<br>Standard trees (birch, oak, alpine pine, golden larch, island palm, kelp stalk): `180–320 tris`<br>Hero landmark trees (ancient town oak, giant banyan, glowing abyssal coral tree): `320–450 tris` |
| **Characters & NPCs (Shared Rig)** | **600 – 1,400 tris** | Playable Wayfarer base mesh (body + tunic/flannel + boots): `800–1,100 tris`<br>Attachable Hats (`socket_head`): `60–140 tris` *(included within 1,400 max cap)*<br>Attachable Backpacks (`socket_back`): `80–180 tris` *(included within 1,400 max cap)*<br>Regional NPCs (villagers, miners, lighthouse keeper, diver, scholar): `600–1,200 tris` |
| **Wildlife & Creatures** | **200 – 700 tris** | Small fauna (rabbits, crabs, gulls, glowing fish, firefly wisps): `200–350 tris`<br>Medium wildlife (meadow sheep, deer, mountain goats, sea turtles): `350–550 tris`<br>Large fauna (abyssal manta rays, whale-spirit silhouette, plateau stag): `550–700 tris` |
| **Vehicles & Rideables** | **350 – 900 tris** | Wooden Solis Skiff + sail/oar: `450–700 tris`<br>Ironpeak Cable Car gondola: `500–800 tris`<br>Abyssal Diving Bell landmark: `600–900 tris` |
| **Buildings & Landmarks** | **300 – 1,800 tris** | Arched wooden bridge / dock module: `250–450 tris`<br>Village cottage / smithy / boathouse: `500–1,100 tris`<br>Lighthouse / Waygate Arch / Convergence Spire: `900–1,800 tris` |
| **Terrain Tiles (Flat-Shaded)** | **2,500 – 6,000 tris / 64m² tile** | Triangulated irregular/jittered grid (`1.5m–3.0m` spacing) with explicit `Shade Flat` / non-indexed split normals so every ground triangle catches directional light cleanly. Outer background mountain silhouettes: `800–1,500 tris` combined per region. |
| **Flat-Shaded Clouds** | **80 – 160 tris / cluster** | 3–5 merged deformed icosahedrons (`subdivision = 1`), flat-shaded, instanced in sky layer. |

### 4.2 Scene-Wide Performance Budgets

| Metric | `Mid` Preset Budget | `High` Preset Budget |
|---|---:|---:|
| Active Visible Triangles | `≤ 85,000 tris` | `≤ 150,000 tris` |
| Active Draw Calls per Frame | `≤ 80` | `≤ 120` |
| Shared Palette Atlas Memory | `< 256 KB` (1× `256×256` PNG) | `< 256 KB` (1× `256×256` PNG) |
| Instancing Strategy | All repeated trees, grass tufts, flowers, rocks, fences, and clouds MUST use `THREE.InstancedMesh` sharing the unified palette material | Same instancing architecture with `100%` density & full wind shader |

---

## 5. Character Silhouette & Shared Rig Specification

Inspired directly by the seated flannel-shirt figure and standing bridge guard in the reference image:

- **Proportions:** Stylized sturdy ~5.5-head height (`1.75m` total height in world units). Slightly broad faceted chest/shoulders, expressive tapered hexagonal/octagonal limbs, bold chunk-sculpted hair/beards, and crisp waist/belt color breaks that remain unmistakable from third-person camera distance.
- **Shared Humanoid Rig (`wayfarer_rig_v1`):**
  - **22 Bones Maximum:** `Root`, `Pelvis`, `Spine`, `Chest`, `Neck`, `Head`, `Shoulder.L/R`, `UpperArm.L/R`, `Forearm.L/R`, `Hand.L/R`, `Thigh.L/R`, `Shin.L/R`, `Foot.L/R`, plus empty attachment empties `socket_head`, `socket_back`, `socket_hand_r`.
  - **Shared Animation Set:** `Idle`, `Walk`, `Run`, `Jump_Start`, `Jump_Loop`, `Climb_Idle`, `Climb_Up`, `Swim_Idle`, `Swim_Forward`, `Row_Skiff`, `Interact_Repair`, `Compass_Pulse`, `Sit_Rest`, `Emote_Wave`, `Celebrate_Seal`.
  - **Zero Individual Bone Bloat:** No individual finger bones (mitten-faceted hands read cleaner in low-poly and keep vertex skinning at ≤2 bone weights per vertex for optimal mobile WebGL2 vertex throughput).

---

## 6. Blender-to-Three.js Production Standards (Phase 1 Ready)

1. **Units & Orientation:** `1 Blender Unit = 1 Meter`. Characters and props face `-Y` in Blender (Front Orthographic `Numpad 1`), origin snapped to bottom-center contact point `(0, 0, 0)`, all transforms applied (`Ctrl+A → Rotation & Scale`).
2. **Flat Shading Enforcement:** Apply `Object → Shade Flat` on all meshes; do NOT enable Auto-Smooth or smooth normals. On Three.js import, verify `material.flatShading = true` (or export split normals via Edge Split / glTF flat face export).
3. **Palette Atlas UV Workflow:**
   - All five regional palettes are packed into a single `256 × 256 px` PNG (`public/assets/palettes/orelia_palette_atlas.png`) arranged as a `16 × 16` grid of `16 × 16 px` solid color cells (256 swatches total — 50+ swatches per map with room for UI/VFX/cosmetics).
   - In Blender, each face (or material island) has its UVs scaled to `0` (`S → 0`) and positioned squarely at the center of its target color cell to prevent any edge bleeding.
   - Three.js loads the atlas with `texture.colorSpace = THREE.SRGBColorSpace`, `texture.magFilter = THREE.NearestFilter`, `texture.minFilter = THREE.NearestFilter`, `texture.generateMipmaps = false`.
4. **Terrain Vertex Colors:** Terrain tiles may use flat per-face `COLOR_0` vertex colors (exported via Blender Face-Corner Byte Color attributes) so elevation bands, sunlit grass, sandy riverbanks, and cliff faces blend cleanly facet-by-facet without UV seams.
5. **glTF 2.0 Export Settings:** Export `.glb` (Binary), `+Y Up` enabled, `Apply Modifiers` enabled, `Normals` & `UVs` & `Vertex Colors` enabled, `Tangents` disabled (no normal maps), `Skinning` & `Animations` enabled only for rigged character/wildlife packs.
