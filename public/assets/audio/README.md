# Optional Audio Stems (`public/assets/audio/`)

*The Sundered Compass* includes a full zero-footprint procedural Web Audio API soundscape and SFX engine (`src/audio/`), so the game plays complete biome ambience, spatial rivers/braziers/vents, footsteps, wildlife calls, and acoustic melody cues right away with **0 KB** of mandatory audio downloads.

To layer or override any biome bed with compressed `.ogg` (Vorbis/Opus) or `.mp3` stems, drop the files here and map them inside `stems.json`, for example:

```json
{
  "schemaVersion": "1.0.0",
  "stems": {
    "map_01_briarhaven": "./assets/audio/briarhaven_ambience.ogg",
    "map_02_ironpeak": "./assets/audio/ironpeak_wind.ogg",
    "map_03_solis_cay": "./assets/audio/solis_waves.ogg",
    "map_04_abyssal_shelf": "./assets/audio/abyssal_depths.ogg",
    "map_05_convergent_reach": "./assets/audio/reach_harmonic.ogg"
  }
}
```
