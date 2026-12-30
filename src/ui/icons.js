/**
 * Flat-Shaded Low-Poly Faceted SVG Icon Suite for The Sundered Compass.
 * Visually anchored to the game's palette & reference badges:
 *   - Deep navy rounded square badge (#0E2440) + warm parchment cream border (#E8DFBE)
 *   - Hard angular geometric silhouettes split into sunlit cream (#FAF0CE),
 *     shaded gold (#E8C670 / #F3BA42), sea teal (#369CA3 / #247882 / #185662),
 *     and coral accent (#F4606C / #C9424E) flat-shaded facets.
 */

const FRAME_BG =
  '<rect x="3" y="3" width="58" height="58" rx="14" fill="#0E2440" stroke="#E8DFBE" stroke-width="3.6"/>';

/**
 * Raw 64x64 viewBox SVG inner geometry for every game icon.
 */
export const ICON_GLYPHS = {
  // --- Exact Style Anchors ---
  audio: `
    <path d="M13 26.5 C13 24.5 14.5 23 16.5 23 L21 23 L21 32 L13 32 Z" fill="#FAF0CE"/>
    <path d="M13 32 L21 32 L21 41 L16.5 41 C14.5 41 13 39.5 13 37.5 Z" fill="#DFC388"/>
    <polygon points="23,23 34,13 34,32 23,32" fill="#FAF0CE"/>
    <polygon points="23,32 34,32 34,51 23,41" fill="#E3C380"/>
    <path d="M35.5 26 A6 6 0 0 1 35.5 38 Z" fill="#F3BA42"/>
    <path d="M35.5 32 L41.5 32 A6 6 0 0 1 35.5 38 Z" fill="#D9982B"/>
    <path d="M41.5 21.5 A14.5 14.5 0 0 1 41.5 42.5" fill="none" stroke="#F3BA42" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M46.5 16.5 A21 21 0 0 1 46.5 47.5" fill="none" stroke="#E8B43C" stroke-width="3.6" stroke-linecap="round"/>
  `,

  audio_muted: `
    <path d="M12 26.5 C12 24.5 13.5 23 15.5 23 L20 23 L20 32 L12 32 Z" fill="#FAF0CE"/>
    <path d="M12 32 L20 32 L20 41 L15.5 41 C13.5 41 12 39.5 12 37.5 Z" fill="#D9BE85"/>
    <polygon points="22,23 33,13 33,32 22,32" fill="#FAF0CE"/>
    <polygon points="22,32 33,32 33,51 22,41" fill="#DEC07E"/>
    <line x1="39" y1="24" x2="51" y2="40" stroke="#F4606C" stroke-width="4.4" stroke-linecap="round"/>
    <line x1="51" y1="24" x2="39" y2="40" stroke="#FF858F" stroke-width="4.4" stroke-linecap="round"/>
  `,

  bag: `
    <polygon points="24,18 27,11 37,11 40,18 36,18 35,14.5 29,14.5 28,18" fill="#2A848D"/>
    <polygon points="27,11 37,11 35,14.5 29,14.5" fill="#3BA4AB"/>
    <polygon points="15,34 11,39 11,48 16,51 19,48 19,34" fill="#28808A"/>
    <polygon points="49,34 53,39 53,48 48,51 45,48 45,34" fill="#369CA3"/>
    <polygon points="13,33 19,33 18,38 11,39" fill="#FAF0CE"/>
    <polygon points="45,33 51,33 53,39 46,38" fill="#E8D3A1"/>
    <polygon points="18,22 46,22 48,50 43,54 21,54 16,50" fill="#1D6770"/>
    <polygon points="18,22 32,22 32,54 21,54 16,50" fill="#267982"/>
    <polygon points="18,18 46,18 48,29 41,35 23,35 16,29" fill="#FAF0CE"/>
    <polygon points="32,18 46,18 48,29 41,35 32,35" fill="#EFE0B8"/>
    <polygon points="28.5,29 35.5,29 35.5,37 32,40.5 28.5,37" fill="#F3BA42"/>
    <polygon points="32,29 35.5,29 35.5,37 32,40.5" fill="#D99B2E"/>
    <polygon points="22,42 42,42 43,50 21,50" fill="#369CA3"/>
    <polygon points="21,41 43,41 40,46 24,46" fill="#FAF0CE"/>
  `,

  pause: `
    <polygon points="19,16 30,16 19,48" fill="#FAF0CE"/>
    <polygon points="30,16 30,48 19,48" fill="#ECC56E"/>
    <polygon points="35,16 46,16 35,48" fill="#FAF0CE"/>
    <polygon points="46,16 46,48 35,48" fill="#ECC56E"/>
  `,

  // --- Navigation, Title & HUD ---
  play: `
    <polygon points="21,15 49,32 21,32" fill="#FAF0CE"/>
    <polygon points="21,32 49,32 21,49" fill="#F3BA42"/>
  `,

  resume: `
    <polygon points="21,15 49,32 21,32" fill="#FAF0CE"/>
    <polygon points="21,32 49,32 21,49" fill="#F3BA42"/>
  `,

  compass: `
    <polygon points="32,10 38,32 32,32" fill="#F4606C"/>
    <polygon points="32,10 32,32 26,32" fill="#FF858F"/>
    <polygon points="32,54 38,32 32,32" fill="#E3BC65"/>
    <polygon points="32,54 32,32 26,32" fill="#FAF0CE"/>
    <polygon points="10,32 32,27 32,32" fill="#3BA4AB"/>
    <polygon points="10,32 32,32 32,37" fill="#1F6D76"/>
    <polygon points="54,32 32,27 32,32" fill="#3BA4AB"/>
    <polygon points="54,32 32,32 32,37" fill="#1F6D76"/>
    <polygon points="32,27 37,32 32,37 27,32" fill="#F3BA42"/>
  `,

  map: `
    <polygon points="12,18 25,14 25,46 12,50" fill="#FAF0CE"/>
    <polygon points="25,14 39,19 39,51 25,46" fill="#2E8E96"/>
    <polygon points="39,19 52,15 52,47 39,51" fill="#E7D3A3"/>
    <polyline points="17,39 25,31 35,36 45,25" fill="none" stroke="#F3BA42" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <polygon points="45,18 49,25 45,30 41,25" fill="#F4606C"/>
  `,

  quest: `
    <polygon points="17,14 47,14 47,50 17,50" fill="#FAF0CE"/>
    <polygon points="32,14 47,14 47,50 32,50" fill="#EAE0BE"/>
    <polygon points="14,13 50,13 48,19 16,19" fill="#E8B952"/>
    <polygon points="16,46 48,46 50,52 14,52" fill="#D59A34"/>
    <rect x="23" y="25" width="18" height="3.2" rx="1.5" fill="#1E5F6E"/>
    <rect x="23" y="32" width="13" height="3.2" rx="1.5" fill="#2E8E96"/>
    <polygon points="42,33 46,38 42,43 38,38" fill="#F4606C"/>
  `,

  waystone: `
    <polygon points="32,9 43,26 32,29" fill="#8BF3EB"/>
    <polygon points="32,9 32,29 21,26" fill="#46C7C2"/>
    <polygon points="21,26 32,29 32,48 23,44" fill="#227E8A"/>
    <polygon points="43,26 41,44 32,48 32,29" fill="#329EA6"/>
    <polygon points="18,48 46,48 49,54 15,54" fill="#E8D3A1"/>
    <polygon points="32,19 36,27 32,35 28,27" fill="#FFF8DD"/>
  `,

  gfx_high: `
    <polygon points="11,48 27,20 39,48" fill="#369CA3"/>
    <polygon points="27,20 39,48 27,48" fill="#1F6C75"/>
    <polygon points="28,48 42,27 53,48" fill="#2A848D"/>
    <polygon points="42,27 53,48 42,48" fill="#185662"/>
    <polygon points="46,12 48.5,17.5 54,20 48.5,22.5 46,28 43.5,22.5 38,20 43.5,17.5" fill="#F3BA42"/>
    <polygon points="46,12 48.5,17.5 46,20 43.5,17.5" fill="#FAF0CE"/>
  `,

  gfx_mid: `
    <polygon points="11,48 27,22 40,48" fill="#369CA3"/>
    <polygon points="27,22 40,48 27,48" fill="#1D6770"/>
    <polygon points="30,48 43,29 53,48" fill="#E8D3A1"/>
    <polygon points="43,29 53,48 43,48" fill="#D0B074"/>
    <circle cx="44" cy="18" r="5.5" fill="#FAF0CE"/>
  `,

  settings: `
    <polygon points="28,11 36,11 38,18 45,16 49,22 44,28 51,32 51,36 44,39 48,46 43,50 37,46 35,53 29,53 27,46 21,50 16,45 20,39 13,36 13,31 20,28 16,22 21,16 27,19" fill="#E8C670"/>
    <polygon points="28,11 36,11 38,18 32,32 21,16 27,19" fill="#FAF0CE"/>
    <polygon points="13,31 20,28 32,32 20,39 13,36" fill="#FAF0CE"/>
    <circle cx="32" cy="32" r="10.5" fill="#0E2440"/>
    <circle cx="32" cy="32" r="6" fill="#369CA3"/>
  `,

  display: `
    <rect x="12" y="15" width="40" height="28" rx="4" fill="#1D6770" stroke="#FAF0CE" stroke-width="2.6"/>
    <polygon points="15,41 27,25 38,41" fill="#369CA3"/>
    <polygon points="30,41 40,29 49,41" fill="#E8C670"/>
    <circle cx="42" cy="22" r="4" fill="#FAF0CE"/>
    <polygon points="25,45 39,45 43,51 21,51" fill="#E8C670"/>
  `,

  controls: `
    <polygon points="16,23 48,23 53,34 48,45 39,45 35,38 29,38 25,45 16,45 11,34" fill="#2A848D"/>
    <polygon points="16,23 32,23 32,38 29,38 25,45 16,45 11,34" fill="#369CA3"/>
    <rect x="20" y="29" width="3.5" height="10" rx="1" fill="#FAF0CE"/>
    <rect x="16.8" y="32.2" width="10" height="3.5" rx="1" fill="#FAF0CE"/>
    <polygon points="42,27 45.5,30.5 42,34 38.5,30.5" fill="#F3BA42"/>
    <polygon points="46,33 49.5,36.5 46,40 42.5,36.5" fill="#F4606C"/>
  `,

  system: `
    <polygon points="15,14 43,14 50,21 50,50 15,50" fill="#267982"/>
    <polygon points="15,14 33,14 33,50 15,50" fill="#34969E"/>
    <rect x="22" y="14" width="18" height="13" fill="#FAF0CE"/>
    <rect x="34" y="17" width="4" height="7" fill="#0E2440"/>
    <rect x="21" y="33" width="22" height="14" rx="2" fill="#E8C670"/>
    <rect x="21" y="33" width="22" height="6" rx="1" fill="#FAF0CE"/>
  `,

  // --- Contextual Touch Action Icons ---
  talk: `
    <polygon points="13,16 51,16 51,42 32,42 20,51 23,42 13,42" fill="#FAF0CE"/>
    <polygon points="32,16 51,16 51,42 32,42" fill="#EAD49D"/>
    <polygon points="22,26 26,29 22,32 18,29" fill="#0E2440"/>
    <polygon points="32,26 36,29 32,32 28,29" fill="#0E2440"/>
    <polygon points="42,26 46,29 42,32 38,29" fill="#0E2440"/>
  `,

  pick: `
    <polygon points="32,10 47,29 32,33" fill="#7BECE3"/>
    <polygon points="32,10 32,33 17,29" fill="#FAF0CE"/>
    <polygon points="17,29 32,33 32,54" fill="#369CA3"/>
    <polygon points="47,29 32,54 32,33" fill="#1F6C75"/>
    <polygon points="32,21 37,30 32,39 27,30" fill="#F3BA42"/>
  `,

  repair: `
    <polygon points="16,44 37,23 42,28 21,49" fill="#E8C670"/>
    <polygon points="16,44 37,23 39.5,25.5 18.5,46.5" fill="#FAF0CE"/>
    <polygon points="32,14 45,14 51,23 44,29 35,20" fill="#369CA3"/>
    <polygon points="32,14 45,14 41,21 35,20" fill="#6ED7D1"/>
  `,

  read: `
    <polygon points="12,18 32,22 32,49 12,45" fill="#FAF0CE"/>
    <polygon points="52,18 32,22 32,49 52,45" fill="#E7D19B"/>
    <polygon points="37,21 44,19.5 44,35 40.5,32 37,36" fill="#F4606C"/>
    <line x1="17" y1="27" x2="27" y2="29" stroke="#1E5F6E" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="17" y1="34" x2="27" y2="36" stroke="#1E5F6E" stroke-width="2.6" stroke-linecap="round"/>
  `,

  board: `
    <polygon points="11,36 53,36 46,48 18,48" fill="#E8C670"/>
    <polygon points="11,36 32,36 32,48 18,48" fill="#FAF0CE"/>
    <polygon points="30,13 34,13 34,36 30,36" fill="#D59A34"/>
    <polygon points="34,15 49,32 34,32" fill="#369CA3"/>
    <polygon points="30,18 18,32 30,32" fill="#65CEC8"/>
  `,

  use: `
    <polygon points="32,10 38,26 54,32 38,38 32,54 26,38 10,32 26,26" fill="#F3BA42"/>
    <polygon points="32,10 38,26 32,32 26,26" fill="#FAF0CE"/>
    <polygon points="10,32 26,26 32,32 26,38" fill="#FAF0CE"/>
  `,

  // --- Movement & Tool Touch Buttons ---
  sprint: `
    <polygon points="14,20 26,20 38,32 26,44 14,44 26,32" fill="#369CA3"/>
    <polygon points="29,17 42,17 54,32 42,47 29,47 41,32" fill="#F3BA42"/>
    <polygon points="29,17 42,17 54,32 41,32" fill="#FAF0CE"/>
  `,

  jump: `
    <polygon points="32,13 50,33 41,33 41,50 23,50 23,33 14,33" fill="#F3BA42"/>
    <polygon points="32,13 32,50 23,50 23,33 14,33" fill="#FAF0CE"/>
  `,

  swim_up: `
    <polygon points="32,12 48,30 39,30 39,40 25,40 25,30 16,30" fill="#FAF0CE"/>
    <polygon points="32,12 48,30 39,30 39,40 32,40" fill="#66E6DB"/>
    <polyline points="14,48 23,43 32,48 41,43 50,48" fill="none" stroke="#369CA3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  dive: `
    <polygon points="32,52 14,32 23,32 23,15 41,15 41,32 50,32" fill="#2A848D"/>
    <polygon points="32,52 14,32 23,32 23,15 32,15" fill="#66E6DB"/>
  `,

  lamp_bright: `
    <polygon points="25,22 39,22 43,43 21,43" fill="#F3BA42"/>
    <polygon points="25,22 32,22 32,43 21,43" fill="#FFF4CC"/>
    <polygon points="22,17 42,17 40,22 24,22" fill="#2A848D"/>
    <polygon points="20,43 44,43 46,49 18,49" fill="#1D6770"/>
    <line x1="32" y1="8" x2="32" y2="14" stroke="#FAF0CE" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="12" y1="29" x2="18" y2="29" stroke="#F3BA42" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="46" y1="29" x2="52" y2="29" stroke="#F3BA42" stroke-width="3.2" stroke-linecap="round"/>
  `,

  lamp_dim: `
    <polygon points="25,22 39,22 43,43 21,43" fill="#2A848D"/>
    <polygon points="25,22 32,22 32,43 21,43" fill="#47AEB5"/>
    <polygon points="22,17 42,17 40,22 24,22" fill="#D5B26E"/>
    <polygon points="20,43 44,43 46,49 18,49" fill="#185662"/>
  `,

  // --- Footer, Save & Utility Icons ---
  save: `
    <polygon points="14,33 20,27 28,36 45,17 51,23 28,48" fill="#F3BA42"/>
    <polygon points="14,33 20,27 28,36 28,48" fill="#FAF0CE"/>
  `,

  quit: `
    <polygon points="14,14 35,14 35,23 30,23 30,19 19,19 19,45 30,45 30,41 35,41 35,50 14,50" fill="#FAF0CE"/>
    <polygon points="29,28 42,28 42,21 53,32 42,43 42,36 29,36" fill="#F4606C"/>
    <polygon points="29,28 42,28 42,21 53,32 29,32" fill="#FF8690"/>
  `,

  export: `
    <polygon points="32,12 45,26 37,26 37,39 27,39 27,26 19,26" fill="#FAF0CE"/>
    <polygon points="32,12 45,26 37,26 37,39 32,39" fill="#F3BA42"/>
    <polygon points="15,43 49,43 49,50 15,50" fill="#369CA3"/>
  `,

  import: `
    <polygon points="32,40 19,26 27,26 27,13 37,13 37,26 45,26" fill="#66E6DB"/>
    <polygon points="32,40 19,26 27,26 27,13 32,13" fill="#FAF0CE"/>
    <polygon points="15,44 49,44 49,51 15,51" fill="#E8C670"/>
  `,

  reset: `
    <path d="M46 32 A14 14 0 1 1 39 19.5" fill="none" stroke="#F4606C" stroke-width="5" stroke-linecap="round"/>
    <polygon points="41,11 49,23 35,23" fill="#FAF0CE"/>
  `,

  close: `
    <line x1="18" y1="18" x2="46" y2="46" stroke="#FAF0CE" stroke-width="5.5" stroke-linecap="round"/>
    <line x1="46" y1="18" x2="18" y2="46" stroke="#E8C670" stroke-width="5.5" stroke-linecap="round"/>
  `,

  back: `
    <polygon points="15,32 33,16 33,26 49,26 49,38 33,38 33,48" fill="#E8C670"/>
    <polygon points="15,32 33,16 33,26 49,26 49,32" fill="#FAF0CE"/>
  `,

  // --- Atmosphere & Weather Icons ---
  weather_day: `
    <polygon points="32,14 45,21 49,32 45,43 32,50 19,43 15,32 19,21" fill="#F3BA42"/>
    <polygon points="32,14 45,21 32,32 19,21" fill="#FAF0CE"/>
    <polygon points="15,32 19,21 32,32 19,43" fill="#FFF3C8"/>
  `,

  weather_dusk: `
    <polygon points="15,40 22,26 32,22 42,26 49,40" fill="#F8A16B"/>
    <polygon points="15,40 22,26 32,22 32,40" fill="#FFD17A"/>
    <polygon points="11,42 53,42 49,49 15,49" fill="#2A848D"/>
  `,

  weather_night: `
    <path d="M38 15 A17 17 0 1 0 48 44 A13 13 0 1 1 38 15 Z" fill="#FAF0CE"/>
    <polygon points="46,16 48,21 53,23 48,25 46,30 44,25 39,23 44,21" fill="#F3BA42"/>
  `,

  weather_rain: `
    <polygon points="18,35 14,27 21,19 33,17 44,21 50,29 46,35" fill="#DCE9EB"/>
    <polygon points="33,17 44,21 50,29 46,35 32,35" fill="#99BCC4"/>
    <line x1="22" y1="40" x2="19" y2="50" stroke="#66E6DB" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="33" y1="40" x2="30" y2="50" stroke="#66E6DB" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="44" y1="40" x2="41" y2="50" stroke="#66E6DB" stroke-width="3.6" stroke-linecap="round"/>
  `,

  weather_storm: `
    <polygon points="17,33 13,25 21,17 34,15 45,19 51,27 47,33" fill="#89A9B8"/>
    <polygon points="34,15 45,19 51,27 47,33 33,33" fill="#5D7D94"/>
    <polygon points="33,30 23,44 31,44 27,54 42,38 34,38 38,30" fill="#F3BA42"/>
    <polygon points="33,30 23,44 31,44 34,38 38,30" fill="#FAF0CE"/>
  `,

  // --- Hero Basic Weapons (v1.2.0) ---
  weapon_daggers: `
    <polygon points="14,14 24,18 44,38 38,44 18,24" fill="#FAF0CE"/>
    <polygon points="14,14 24,18 38,44 18,24" fill="#A9BCC6"/>
    <polygon points="36,36 48,48 44,52 32,40" fill="#C6A577"/>
    <polygon points="50,14 40,18 20,38 26,44 46,24" fill="#FAF0CE"/>
    <polygon points="50,14 40,18 26,44 46,24" fill="#66E6DB"/>
    <polygon points="28,36 16,48 20,52 32,40" fill="#956A59"/>
  `,

  weapon_wrench: `
    <polygon points="16,46 38,24 44,30 22,52" fill="#C6A577"/>
    <polygon points="16,46 38,24 41,27 19,49" fill="#FAF0CE"/>
    <polygon points="27,16 39,10 53,24 47,36 33,22" fill="#F3BA42"/>
    <polygon points="27,16 39,10 46,17 33,22" fill="#FAF0CE"/>
    <polygon points="40,26 52,20 50,32 42,30" fill="#0E2440"/>
  `,

  weapon_splash: `
    <polygon points="32,10 45,28 32,33" fill="#8BF3EB"/>
    <polygon points="32,10 32,33 19,28" fill="#FAF0CE"/>
    <polygon points="19,28 32,33 32,52 21,44" fill="#369CA3"/>
    <polygon points="45,28 43,44 32,52 32,33" fill="#1D6770"/>
    <polygon points="15,16 20,21 15,24 12,20" fill="#EEF8E8"/>
    <polygon points="50,18 53,23 48,25 46,20" fill="#66E6DB"/>
  `,

  weapon_bow: `
    <path d="M22 12 C42 18 42 46 22 52" fill="none" stroke="#E8C670" stroke-width="5.2" stroke-linecap="round"/>
    <line x1="22" y1="13" x2="22" y2="51" stroke="#FAF0CE" stroke-width="2.2"/>
    <line x1="16" y1="32" x2="50" y2="32" stroke="#FAF0CE" stroke-width="3.2" stroke-linecap="round"/>
    <polygon points="54,32 44,26 44,38" fill="#F3BA42"/>
    <polygon points="12,27 21,32 12,37 16,32" fill="#A2AB74"/>
  `,

  // --- Hero Signature Active Abilities (v1.2.0) ---
  ability_tempest: `
    <polygon points="10,42 36,16 54,14 34,34 46,34 18,52 26,38" fill="#4CD1C8"/>
    <polygon points="10,42 36,16 54,14 32,28" fill="#FAF0CE"/>
    <polygon points="46,42 54,38 50,48" fill="#F3BA42"/>
  `,

  ability_coil: `
    <circle cx="32" cy="44" r="10" fill="#D99B2E" stroke="#FAF0CE" stroke-width="2.6"/>
    <circle cx="32" cy="44" r="4.5" fill="#0E2440"/>
    <polygon points="34,10 21,28 30,28 24,42 43,23 34,23 40,10" fill="#F3BA42"/>
    <polygon points="34,10 21,28 30,28 34,23 40,10" fill="#FAF0CE"/>
  `,

  ability_riptide: `
    <path d="M12 42 C18 22 34 16 46 24 C36 24 32 32 40 36 C46 39 52 34 53 42 L48 50 L16 50 Z" fill="#369CA3"/>
    <path d="M12 42 C18 22 34 16 46 24 C35 21 26 27 24 38 Z" fill="#66E6DB"/>
    <polygon points="44,15 51,21 43,24" fill="#FAF0CE"/>
    <polygon points="22,14 27,18 21,21" fill="#FAF0CE"/>
  `,

  ability_bramble: `
    <polygon points="32,12 39,48 25,48" fill="#749374"/>
    <polygon points="32,12 32,48 25,48" fill="#A2AB74"/>
    <polygon points="16,22 28,48 16,50" fill="#5D7D5D"/>
    <polygon points="48,22 48,50 36,48" fill="#8A9D6F"/>
    <polygon points="32,17 36,22 32,27 28,22" fill="#F3BA42"/>
    <polygon points="20,16 23,19 20,22 17,19" fill="#FFEF9A"/>
    <polygon points="45,15 48,18 45,21 42,18" fill="#FFEF9A"/>
  `,
};

/**
 * Render an inline flat-shaded SVG icon.
 * @param {string} name - Key in ICON_GLYPHS
 * @param {{ size?: number, framed?: boolean, className?: string }} [opts]
 */
export function renderIcon(name, { size = 20, framed = false, className = '' } = {}) {
  const glyph = ICON_GLYPHS[name] || ICON_GLYPHS.compass;
  const cls = `game-icon${framed ? ' game-icon-framed' : ''}${className ? ` ${className}` : ''}`;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${
    framed ? FRAME_BG : ''
  }${glyph}</svg>`;
}

/**
 * Render the live-rotating Low-Poly Faceted Sundered Compass Rose SVG for the HUD.
 * Exposes two transformable <g> elements:
 *   - #compass-rose-needle (rotates smoothly with player heading)
 *   - #compass-obj-pip (orbits bezel rim pointing directly toward the tracked quest objective)
 */
export function renderCompassDialSvg() {
  return `
    <svg class="compass-dial-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <!-- Octagonal deep navy housing + parchment bezel -->
      <polygon points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20" fill="#0B1F3A" stroke="#E8DFBE" stroke-width="3.2"/>
      <polygon points="22,9 42,9 55,22 55,42 42,55 22,55 9,42 9,22" fill="#102C4F" stroke="rgba(223,206,154,0.35)" stroke-width="1.4"/>
      <!-- Static bezel cardinal notches -->
      <polygon points="32,7 35,12 29,12" fill="#F4606C"/>
      <rect x="31" y="52" width="2" height="5" fill="#E8DFBE" opacity="0.7"/>
      <rect x="7" y="31" width="5" height="2" fill="#E8DFBE" opacity="0.7"/>
      <rect x="52" y="31" width="5" height="2" fill="#E8DFBE" opacity="0.7"/>

      <!-- Live rotating faceted compass rose -->
      <g id="compass-rose-needle" style="transform-origin: 32px 32px;">
        <!-- East / West sea-teal wing facets -->
        <polygon points="14,32 32,27 32,32" fill="#3BA4AB"/>
        <polygon points="14,32 32,32 32,37" fill="#1D6770"/>
        <polygon points="50,32 32,27 32,32" fill="#3BA4AB"/>
        <polygon points="50,32 32,32 32,37" fill="#1D6770"/>
        <!-- North coral needle (bright sunlit left / shaded right) -->
        <polygon points="32,12 32,32 26.5,32" fill="#FF7B85"/>
        <polygon points="32,12 37.5,32 32,32" fill="#D94552"/>
        <!-- South cream/gold needle -->
        <polygon points="32,52 32,32 26.5,32" fill="#FAF0CE"/>
        <polygon points="32,52 37.5,32 32,32" fill="#DFB65D"/>
        <!-- Brass center jewel -->
        <polygon points="32,27.5 36.5,32 32,36.5 27.5,32" fill="#F3BA42"/>
      </g>

      <!-- Live orbiting golden objective pip -->
      <g id="compass-obj-pip" class="hidden" style="transform-origin: 32px 32px;">
        <polygon points="32,2 37,10 32,13 27,10" fill="#FFD15C" stroke="#07215A" stroke-width="1.4"/>
      </g>
    </svg>
  `;
}
