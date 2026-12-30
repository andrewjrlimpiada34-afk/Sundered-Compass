import './styles.css';

const REGIONS = [
  {
    order: 1,
    name: 'Briarhaven Town',
    biome: 'River Valley & Village',
    quests: 10,
    difficulty: 'Beginner',
    seal: 'Dawnbreak Seal (Town Shard)',
    img: './screenshots/map1_briarhaven.png',
    desc: 'Winding aqua stream, cedar footbridge, birch groves, clocktower chime puzzle & Dawnbreak Gate.',
  },
  {
    order: 2,
    name: 'Ironpeak Ridge',
    biome: 'Alpine Mountains',
    quests: 12,
    difficulty: 'Easy–Medium',
    seal: 'Summit Spire Seal (Mountain Shard)',
    img: './screenshots/map2_ironpeak.png',
    desc: 'Chalk-marked stamina climbing ledges, warmth watchfires, rockfall tremors, eagle stealth & sun-mirror puzzle.',
  },
  {
    order: 3,
    name: 'Solis Cay',
    biome: 'Tropical Island & Lagoon',
    quests: 12,
    difficulty: 'Medium',
    seal: 'Tidegate Arch Seal (Island Shard)',
    img: './screenshots/map3_solis_cay.png',
    desc: 'Drivable wooden skiff, dynamic tide clock, squall rain/thunder storms, macaque chase & sundial puzzle.',
  },
  {
    order: 4,
    name: 'The Abyssal Shelf',
    biome: 'Under Oceans',
    quests: 12,
    difficulty: 'Hard',
    seal: 'Trench Vault Seal (Abyss Shard)',
    img: './screenshots/map4_abyssal_shelf.png',
    desc: 'Full 3D buoyancy swimming, thermal O2 bubble vents, dimmable anglerfish headlamp stealth & brass astrolabe.',
  },
  {
    order: 5,
    name: 'The Convergent Reach',
    biome: 'Limited Open World',
    quests: 14,
    difficulty: 'Master',
    seal: 'Fifth Seal · Grand Compass',
    img: './screenshots/map5_convergent_reach.png',
    desc: 'Crosswind Outpost, 4 mini sub-biomes, Waystone fast travel, organic Drift Mist cliffs & Grand Sanctum finale.',
  },
];

const WAYFARERS = [
  {
    name: 'Kael',
    role: 'Path-Scout',
    accent: '#F4606C',
    tagline: 'Clean-cut ridge runner wielding Twin Climbing Daggers.',
    perkName: 'Windstride · Tempest Dash',
    perkDesc: 'Blitzes forward in a cream-and-teal wind ribbon, dodging swings and bursting foes (7s CD), paired with faster sprint & climbing stamina.',
  },
  {
    name: 'Bram',
    role: 'Guild Tinker',
    accent: '#E8B858',
    tagline: 'Mustachioed veteran hunter carrying a Brass Wrench-Hammer.',
    perkName: 'Clockwork Eye · Arc Coil',
    perkDesc: 'Drops a spinning brass coil that chains golden lightning bolts to stun up to 3 foes (15s CD) while pinging nearby hidden conduits & leaks.',
  },
  {
    name: 'Sera',
    role: 'Tide-Mariner',
    accent: '#4CD1C8',
    tagline: 'Upward-flowing water-haired navigator casting Water Splash bolts.',
    perkName: 'Deep Lung · Riptide Surge',
    perkDesc: 'Unleashes a 360° crashing aqua wave ring that shoves and slows foes, shields 1 hit (13.5s CD), and refills +25% O2 & swim/skiff speed in water.',
  },
  {
    name: 'Lyra',
    role: 'Wild-Naturalist',
    accent: '#A2AB74',
    tagline: 'Flower-ponytailed ranger firing woodland Shortbow arrows.',
    perkName: 'Softstep · Bramble Snare',
    perkDesc: 'Raises thorny olive-sage vines that root & chip enemies while siphoning HP & stamina (13s CD), leaving passive wildlife calm and revealing spoor.',
  },
];

const GRAPHICS_SPECS = {
  mid: {
    title: 'Mid Preset',
    badge: 'Default on Android & iGPUs',
    items: [
      ['Render Scale (DPR)', '1.0× – 1.25× sharp cap'],
      ['Antialiasing', 'Lightweight crisp edge mode'],
      ['Shadow Maps', '1024 × 1024 PCF shadows'],
      ['Draw Distance & Fog', '260m camera · closer horizon haze'],
      ['Water Rendering', 'Flat-shaded animated waves'],
      ['Foliage Density & Sway', '~60% instanced canopy density'],
      ['Particles', '50% cap (low-overhead motes)'],
      ['Post-Processing', 'ACES Filmic tone mapping only (no bloom)'],
    ],
  },
  high: {
    title: 'High Preset',
    badge: 'Default on Desktop GPUs',
    items: [
      ['Render Scale (DPR)', 'Up to 2.0× native crisp scaling'],
      ['Antialiasing', 'Hardware WebGL2 4× MSAA'],
      ['Shadow Maps', '2048 × 2048 PCFSoft shadows'],
      ['Draw Distance & Fog', '420m extended mountain horizon'],
      ['Water Rendering', 'Specular sunlit glints & shoreline foam'],
      ['Foliage Density & Sway', '100% density with vertex wind sway'],
      ['Particles', '100% dust motes, snow, mist & bubbles'],
      ['Post-Processing', 'ACES Filmic + selective warm/biolum bloom'],
    ],
  },
};

function detectPlatformOS() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows|Win64|Win32/i.test(ua)) return 'windows';
  return /Mobile|iPhone|iPad/i.test(ua) ? 'android' : 'windows';
}

let activeOS = detectPlatformOS();
let activeGalleryIdx = 0;
let releaseManifest = null;
let toastTimer = null;

function showToast(msg) {
  const el = document.getElementById('copy-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

function renderOsPrimaryCta() {
  const pill = document.getElementById('os-detect-pill');
  const pBtn = document.getElementById('hero-primary-btn');
  const pLbl = document.getElementById('hero-primary-label');
  const pSub = document.getElementById('hero-primary-sub');
  const sBtn = document.getElementById('hero-secondary-btn');
  const sLbl = document.getElementById('hero-secondary-label');
  const sSub = document.getElementById('hero-secondary-sub');
  const winCard = document.getElementById('card-windows');
  const andCard = document.getElementById('card-android');

  const ver = releaseManifest?.version || '1.0.0';
  const winInfo = releaseManifest?.artifacts?.windowsExe;
  const andInfo = releaseManifest?.artifacts?.androidApk;

  const getHref = (art) => {
    if (!art) return '#downloads';
    if (art.available && art.downloadUrl) return art.downloadUrl;
    if (art.available && art.relativePath) return `./${art.relativePath}`;
    return art.downloadUrl || '#downloads';
  };

  if (activeOS === 'android') {
    pill.textContent = 'Detected: Android Mobile';
    pBtn.className = 'btn btn-aqua btn-lg';
    pBtn.href = getHref(andInfo);
    pLbl.textContent = 'Download for Android (.apk)';
    pSub.textContent = `${andInfo?.sizeLabel || '~52 MB'} · v${ver} · Landscape Touch`;

    sBtn.href = getHref(winInfo);
    sLbl.textContent = 'Also for Windows PC (.exe)';
    sSub.textContent = `${winInfo?.sizeLabel || '~48 MB'} · Tauri v2 Native`;

    andCard.classList.add('recommended-os');
    winCard.classList.remove('recommended-os');
  } else {
    pill.textContent = 'Detected: Windows Desktop';
    pBtn.className = 'btn btn-primary btn-lg';
    pBtn.href = getHref(winInfo);
    pLbl.textContent = 'Download for Windows PC (.exe)';
    pSub.textContent = `${winInfo?.sizeLabel || '~48 MB'} · v${ver} · Tauri v2 Native`;

    sBtn.href = getHref(andInfo);
    sLbl.textContent = 'Also for Android (.apk)';
    sSub.textContent = `${andInfo?.sizeLabel || '~52 MB'} · Landscape Touch`;

    winCard.classList.add('recommended-os');
    andCard.classList.remove('recommended-os');
  }
}

function renderGallery(index) {
  activeGalleryIdx = index;
  const r = REGIONS[index] || REGIONS[0];
  document.getElementById('gallery-main-img').src = r.img;
  document.getElementById('gallery-main-img').alt = `${r.name} — ${r.biome}`;
  document.getElementById('gallery-region-badge').textContent = `Map ${r.order} · ${r.difficulty} · ${r.quests} Quests`;
  document.getElementById('gallery-title').textContent = r.name;
  document.getElementById('gallery-desc').textContent = r.desc;

  document.querySelectorAll('.thumb-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });
}

function initStaticSections() {
  // 1. Gallery thumbnails
  const thumbs = document.getElementById('gallery-thumbs');
  thumbs.innerHTML = '';
  REGIONS.forEach((r, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `thumb-btn${idx === 0 ? ' active' : ''}`;
    btn.title = `${r.order}. ${r.name}`;
    btn.innerHTML = `<img src="${r.img}" alt="${r.name}" loading="lazy" />`;
    btn.addEventListener('click', () => renderGallery(idx));
    thumbs.appendChild(btn);
  });
  renderGallery(0);

  // 2. 5-Map Progression Strip
  const strip = document.getElementById('progression-strip');
  strip.innerHTML = '';
  REGIONS.forEach((r, idx) => {
    const card = document.createElement('article');
    card.className = 'map-step card-faceted';
    card.innerHTML = `
      <div class="map-step-num">
        <span>MAP ${r.order} · ${r.quests} QUESTS</span>
        <span class="diff-badge">${r.difficulty}</span>
      </div>
      <h3>${r.name}</h3>
      <p>${r.desc}</p>
      <div class="map-step-foot">★ ${r.seal}</div>
    `;
    card.addEventListener('click', () => {
      renderGallery(idx);
      document.getElementById('top').scrollIntoView({ behavior: 'smooth' });
    });
    strip.appendChild(card);
  });

  // 3. 4 Wayfarer Avatars Showcase
  const wfGrid = document.getElementById('wayfarer-cards');
  wfGrid.innerHTML = '';
  WAYFARERS.forEach((w) => {
    const card = document.createElement('article');
    card.className = 'wf-card card-faceted';
    card.innerHTML = `
      <div class="wf-accent" style="background:${w.accent};"></div>
      <h3>${w.name}</h3>
      <div class="wf-role">${w.role}</div>
      <p style="margin:0;font-size:0.84rem;color:var(--cream-muted);">${w.tagline}</p>
      <div class="wf-perk">
        <strong>Perk: ${w.perkName}</strong>
        ${w.perkDesc}
      </div>
    `;
    wfGrid.appendChild(card);
  });

  // 4. Graphics Comparison (Mid vs High)
  renderGraphicsComparison('both');
  document.querySelectorAll('[data-gfx-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-gfx-view]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderGraphicsComparison(btn.getAttribute('data-gfx-view'));
    });
  });
}

function renderGraphicsComparison(view) {
  const grid = document.getElementById('gfx-compare-grid');
  grid.innerHTML = '';
  grid.classList.toggle('single', view !== 'both');
  const keys = view === 'both' ? ['mid', 'high'] : [view];
  for (const key of keys) {
    const spec = GRAPHICS_SPECS[key];
    const card = document.createElement('article');
    card.className = 'gfx-card card-faceted';
    card.innerHTML = `
      <h3>
        <span>${spec.title}</span>
        <span class="diff-badge">${spec.badge}</span>
      </h3>
      <ul class="gfx-list">
        ${spec.items.map(([k, v]) => `<li><span>${k}</span><strong>${v}</strong></li>`).join('')}
      </ul>
    `;
    grid.appendChild(card);
  }
}

async function loadReleaseManifest() {
  try {
    const res = await fetch('./release-manifest.json');
    if (!res.ok) throw new Error('Manifest unavailable');
    releaseManifest = await res.json();
  } catch {
    releaseManifest = {
      version: '1.0.0',
      releaseDate: new Date().toISOString().slice(0, 10),
      artifacts: {
        windowsExe: {
          available: false,
          filename: 'The-Sundered-Compass-Setup-x64.exe',
          relativePath: 'downloads/pc/The-Sundered-Compass-Setup-x64.exe',
          sizeLabel: '~48 MB (NSIS Installer)',
          sha256: 'PENDING_SIGNED_RELEASE_BUILD_RUN_NPM_RUN_CHECKSUMS',
        },
        windowsMsi: {
          available: false,
          filename: 'The-Sundered-Compass-x64.msi',
          relativePath: 'downloads/pc/The-Sundered-Compass-x64.msi',
        },
        androidApk: {
          available: false,
          filename: 'The-Sundered-Compass-v1.0.0.apk',
          relativePath: 'downloads/android/The-Sundered-Compass-v1.0.0.apk',
          sizeLabel: '~52 MB (Android ARM64 APK)',
          sha256: 'PENDING_SIGNED_RELEASE_BUILD_RUN_NPM_RUN_CHECKSUMS',
        },
      },
    };
  }

  // Hydrate live GitHub Release binaries & sizes automatically if local manifest is pending!
  if (!releaseManifest.artifacts?.windowsExe?.available || !releaseManifest.artifacts?.androidApk?.available) {
    try {
      const ghRes = await fetch(
        `https://api.github.com/repos/andrewjrlimpiada34-afk/Sundered-Compass/releases/latest?_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (ghRes.ok) {
        const ghRel = await ghRes.json();
        const tagVer = String(ghRel.tag_name || '1.0.0').replace(/^v/, '');
        const pubDate = String(ghRel.published_at || '').slice(0, 10);
        const assetsList = Array.isArray(ghRel.assets) ? ghRel.assets : [];

        // If the release attached a real release-manifest.json, prefer its exact SHA-256 hashes!
        const manifestAsset = assetsList.find((a) => a.name === 'release-manifest.json');
        const sumsAsset = assetsList.find((a) => a.name === 'SHA256SUMS.txt');
        const shaMap = {};
        if (sumsAsset?.browser_download_url) {
          try {
            const sumsText = await (await fetch(sumsAsset.browser_download_url)).text();
            for (const line of sumsText.split(/\r?\n/)) {
              const m = line.trim().match(/^([0-9a-fA-F]{64})\s+(.+)$/);
              if (m) shaMap[m[2].trim()] = m[1];
            }
          } catch {
            // CORS may block raw release asset fetch in some browsers; asset URLs & sizes still populate!
          }
        }

        const hydrate = (target, matchFn) => {
          const hit = assetsList.find(matchFn);
          if (!hit || !target) return;
          target.available = true;
          target.filename = hit.name;
          target.downloadUrl = hit.browser_download_url;
          target.sizeBytes = hit.size;
          target.sizeLabel = `${(hit.size / (1024 * 1024)).toFixed(1)} MB`;
          target.updatedAt = pubDate || target.updatedAt;
          if (shaMap[hit.name]) target.sha256 = shaMap[hit.name];
          else if (manifestAsset || sumsAsset) target.sha256 = 'See SHA256SUMS.txt in GitHub Release';
        };

        releaseManifest.version = tagVer;
        if (pubDate) releaseManifest.releaseDate = pubDate;
        hydrate(releaseManifest.artifacts.windowsExe, (a) => a.name.endsWith('.exe'));
        hydrate(releaseManifest.artifacts.windowsMsi, (a) => a.name.endsWith('.msi'));
        hydrate(releaseManifest.artifacts.androidApk, (a) => a.name.endsWith('.apk'));
        if (sumsAsset?.browser_download_url) {
          const sumsLink = document.querySelector('a[href="./SHA256SUMS.txt"]');
          if (sumsLink) sumsLink.href = sumsAsset.browser_download_url;
        }
      }
    } catch {
      // Offline or no release published yet — keep static manifest cleanly
    }
  }

  const ver = `v${releaseManifest.version || '1.0.0'}`;
  const date = releaseManifest.releaseDate || '—';
  const win = releaseManifest.artifacts.windowsExe;
  const msi = releaseManifest.artifacts.windowsMsi;
  const and = releaseManifest.artifacts.androidApk;

  const resolveArtifactHref = (art) => {
    if (!art) return '#downloads';
    if (art.available && art.downloadUrl) return art.downloadUrl;
    if (art.available && art.relativePath) return `./${art.relativePath}`;
    return art.downloadUrl || releaseManifest.releasesPage || '#downloads';
  };

  document.getElementById('win-version').textContent = ver;
  document.getElementById('win-date').textContent = win.updatedAt || date;
  document.getElementById('win-size').textContent = win.sizeLabel;
  document.getElementById('win-filename').textContent = win.filename;
  document.getElementById('win-sha256').textContent = win.sha256;
  document.getElementById('btn-dl-win-exe').href = resolveArtifactHref(win);
  if (msi) document.getElementById('btn-dl-win-msi').href = resolveArtifactHref(msi);

  const winStatus = document.getElementById('win-status-badge');
  winStatus.textContent = win.available ? 'Verified Binary Ready' : 'GitHub Releases Ready';
  winStatus.classList.toggle('pending', !win.available);

  document.getElementById('and-version').textContent = ver;
  document.getElementById('and-date').textContent = and.updatedAt || date;
  document.getElementById('and-size').textContent = and.sizeLabel;
  document.getElementById('and-filename').textContent = and.filename;
  document.getElementById('and-sha256').textContent = and.sha256;
  document.getElementById('btn-dl-android-apk').href = resolveArtifactHref(and);

  const andStatus = document.getElementById('and-status-badge');
  andStatus.textContent = and.available ? 'Verified APK Ready' : 'GitHub Releases Ready';
  andStatus.classList.toggle('pending', !and.available);

  renderOsPrimaryCta();
}

function initInteractions() {
  document.getElementById('btn-switch-os').addEventListener('click', () => {
    activeOS = activeOS === 'windows' ? 'android' : 'windows';
    renderOsPrimaryCta();
  });

  const bindCopy = (btnId, codeId, label) => {
    document.getElementById(btnId).addEventListener('click', async () => {
      const val = document.getElementById(codeId).textContent.trim();
      try {
        await navigator.clipboard.writeText(val);
        showToast(`${label} SHA-256 copied to clipboard!`);
      } catch {
        showToast(`Checksum: ${val.slice(0, 24)}...`);
      }
    });
  };
  bindCopy('btn-copy-win-sha', 'win-sha256', 'Windows');
  bindCopy('btn-copy-and-sha', 'and-sha256', 'Android');

  // Optional Browser Demo Toggle
  const demoToggle = document.getElementById('toggle-browser-demo');
  const demoPanel = document.getElementById('browser-demo-panel');
  const demoFrame = document.getElementById('demo-iframe');
  demoToggle.addEventListener('change', () => {
    const show = demoToggle.checked;
    demoPanel.classList.toggle('hidden', !show);
    if (show && !demoFrame.src) {
      demoFrame.src = './demo/index.html';
    }
  });

  // Changelog modal
  const modal = document.getElementById('changelog-modal');
  const openModal = () => modal.classList.remove('hidden');
  const closeModal = () => modal.classList.add('hidden');
  document.getElementById('btn-open-changelog').addEventListener('click', openModal);
  document.getElementById('btn-footer-changelog').addEventListener('click', openModal);
  document.getElementById('btn-close-changelog').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  });

  // Subtle low-poly mountain & cloud parallax (respects prefers-reduced-motion)
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced) {
    const layers = document.querySelectorAll('.plx-layer');
    window.addEventListener(
      'scroll',
      () => {
        const y = Math.min(window.scrollY, 480);
        layers.forEach((layer) => {
          const depth = Number(layer.getAttribute('data-depth') || 0.2);
          layer.style.transform = `translateY(${(y * depth * 0.35).toFixed(1)}px)`;
        });
      },
      { passive: true }
    );
  }
}

initStaticSections();
initInteractions();
loadReleaseManifest();
