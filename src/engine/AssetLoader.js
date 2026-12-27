import {
  ENEMY_MANIFEST,
  FURNITURE_MANIFEST,
  HERO_MANIFEST,
  ITEM_MANIFEST,
  NPC_MANIFEST,
  PORTRAIT_MANIFEST,
  TILE_MANIFEST,
  VFX_MANIFEST,
} from '../assets/tileManifest.js';
import { buildFallbackTileSet } from './FallbackTiles.js';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function resolveRepoUrl(relPath) {
  const cleanPath = relPath.replace(/^\.\//, '');
  const encodedPath = cleanPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return new URL(`../../${encodedPath}`, import.meta.url).href;
}

function buildCachedTokenCanvas(img, crop, outSize = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const sx = crop ? crop.x : 0;
  const sy = crop ? crop.y : 0;
  const sw = crop ? Math.min(crop.w, img.naturalWidth - sx) : img.naturalWidth;
  const sh = crop ? Math.min(crop.h, img.naturalHeight - sy) : img.naturalHeight;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);
  return canvas;
}

function compositeBed(baseImg, blanketImg) {
  const canvas = document.createElement('canvas');
  canvas.width = baseImg.naturalWidth || baseImg.width;
  canvas.height = baseImg.naturalHeight || baseImg.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(baseImg, 0, 0);
  if (blanketImg) {
    ctx.drawImage(blanketImg, 0, 0);
  }
  return canvas;
}

/**
 * Loads all modular dungeon tiles, furniture & lighting props, playable hero
 * tokens, NPC tokens, and Skitterwidget/Kiddywidget sprites from the repository.
 */
export class AssetLoader {
  constructor(tileSize = 56) {
    this.tileSize = tileSize;
    this.tiles = {};
    this.furniture = {};
    this.vfx = {};
    this.items = {};
    this.portraits = {};
    this.portraitUrls = {};
    this.heroes = {};
    this.heroMounted = {};
    this.heroUrls = {};
    this.enemies = {};
    this.npcs = {};
    this.status = [];
  }

  async loadAll() {
    const fallbacks = buildFallbackTileSet(this.tileSize);
    const customLoaded = new Map();

    // 1. Load dungeon tiles in parallel
    await Promise.all(
      TILE_MANIFEST.map(async (entry) => {
        const img = await loadImage(resolveRepoUrl(entry.path));
        if (img) customLoaded.set(entry.key, img);
      })
    );

    this.status = [];
    for (const entry of TILE_MANIFEST) {
      if (customLoaded.has(entry.key)) {
        this.tiles[entry.key] = customLoaded.get(entry.key);
        this.status.push({ ...entry, source: 'custom', note: 'Loaded from repository' });
      } else if (entry.inheritFrom && customLoaded.has(entry.inheritFrom)) {
        this.tiles[entry.key] = customLoaded.get(entry.inheritFrom);
        this.status.push({ ...entry, source: 'custom', note: `Inherited from ${entry.inheritFrom}` });
      } else if (entry.optionalOverlay) {
        this.tiles[entry.key] = null;
        this.status.push({ ...entry, source: 'fallback', note: 'Optional overlay not found' });
      } else {
        this.tiles[entry.key] = fallbacks[entry.fallbackKey] || fallbacks.floor;
        this.status.push({ ...entry, source: 'fallback', note: 'Procedural stone fallback' });
      }
    }

    // 2. Load furniture, rugs, rubble, and wall torches/sconces in parallel
    const loadedFurn = new Map();
    await Promise.all(
      FURNITURE_MANIFEST.map(async (entry) => {
        const img = await loadImage(resolveRepoUrl(entry.path));
        if (img) loadedFurn.set(entry.key, img);
      })
    );

    for (const entry of FURNITURE_MANIFEST) {
      const img = loadedFurn.get(entry.key) || null;
      this.furniture[entry.key] = img;
      this.status.push({
        ...entry,
        category: 'furniture',
        source: img ? 'custom' : 'fallback',
        note: img ? 'Loaded furniture PNG' : 'Missing furniture PNG',
      });
    }

    // Pre-composite the 6 colored bed blankets cleanly onto the bed frame
    const bedBase = this.furniture.bed_base;
    if (bedBase) {
      const colors = ['red', 'blue', 'brown', 'green', 'purple', 'black'];
      for (const c of colors) {
        this.furniture[`bed_${c}`] = compositeBed(bedBase, this.furniture[`blanket_${c}`]);
      }
    }

    // 2b. Load animated spell & combat VFX sprite sheets in parallel
    const loadedVfx = new Map();
    await Promise.all(
      VFX_MANIFEST.map(async (entry) => {
        const img = await loadImage(resolveRepoUrl(entry.path));
        if (img) loadedVfx.set(entry.key, img);
      })
    );

    for (const entry of VFX_MANIFEST) {
      const img = loadedVfx.get(entry.key) || null;
      this.vfx[entry.key] = img
        ? { img, cols: entry.cols, rows: entry.rows, frames: entry.frames }
        : null;
      this.status.push({
        ...entry,
        category: 'vfx',
        source: img ? 'custom' : 'fallback',
        note: img ? `Loaded ${entry.frames}-frame sprite sheet` : 'Procedural VFX fallback',
      });
    }

    // 2c. Load loot & consumable sprites (gold piles, travel rations, potion bottles)
    const loadedItems = new Map();
    await Promise.all(
      ITEM_MANIFEST.map(async (entry) => {
        const img = await loadImage(resolveRepoUrl(entry.path));
        if (img) loadedItems.set(entry.key, img);
      })
    );

    for (const entry of ITEM_MANIFEST) {
      const raw = loadedItems.get(entry.key) || null;
      this.items[entry.key] = raw ? buildCachedTokenCanvas(raw, entry.crop, 128) : null;
      this.status.push({
        ...entry,
        category: 'item',
        source: raw ? 'custom' : 'fallback',
        note: raw ? 'Loaded item sprite' : 'Procedural loot fallback',
      });
    }

    // 2d. Load cutscene character portraits
    const loadedPortraits = new Map();
    await Promise.all(
      PORTRAIT_MANIFEST.map(async (entry) => {
        const url = resolveRepoUrl(entry.path);
        this.portraitUrls[entry.key] = url;
        const img = await loadImage(url);
        if (img) loadedPortraits.set(entry.key, img);
      })
    );

    for (const entry of PORTRAIT_MANIFEST) {
      const img = loadedPortraits.get(entry.key) || null;
      this.portraits[entry.key] = img;
      this.status.push({
        ...entry,
        category: 'portrait',
        source: img ? 'custom' : 'fallback',
        note: img ? 'Loaded cutscene portrait' : 'Missing portrait PNG',
      });
    }

    // 3. Load playable hero tokens (plus optional mounted forms like Wizbang + K-9)
    await Promise.all(
      HERO_MANIFEST.map(async (hero) => {
        const url = resolveRepoUrl(hero.path);
        this.heroUrls[hero.id] = url;
        const img = await loadImage(url);
        if (img) {
          this.heroes[hero.id] = buildCachedTokenCanvas(img, hero.crop, 256);
          this.status.push({
            key: `hero_${hero.id}`,
            label: `Hero: ${hero.name} (${hero.classTitle})`,
            path: hero.path,
            category: 'hero',
            source: 'custom',
            note: 'Loaded token (cached 256px)',
          });
        } else {
          this.heroes[hero.id] = null;
          this.status.push({
            key: `hero_${hero.id}`,
            label: `Hero: ${hero.name} (${hero.classTitle})`,
            path: hero.path,
            category: 'hero',
            source: 'fallback',
            note: 'Procedural hero fallback',
          });
        }

        if (hero.mountedPath) {
          const mImg = await loadImage(resolveRepoUrl(hero.mountedPath));
          if (mImg) {
            this.heroMounted[hero.id] = buildCachedTokenCanvas(mImg, hero.mountedCrop, 256);
            this.status.push({
              key: `hero_${hero.id}_mounted`,
              label: `Hero Mounted: ${hero.name} Riding K-9`,
              path: hero.mountedPath,
              category: 'hero',
              source: 'custom',
              note: 'Loaded mounted token (cached 256px)',
            });
          } else {
            this.heroMounted[hero.id] = null;
            this.status.push({
              key: `hero_${hero.id}_mounted`,
              label: `Hero Mounted: ${hero.name} Riding K-9`,
              path: hero.mountedPath,
              category: 'hero',
              source: 'fallback',
              note: 'Missing mounted hero PNG',
            });
          }
        }
      })
    );

    // 4. Load construct enemy sprites
    await Promise.all(
      ENEMY_MANIFEST.map(async (enemy) => {
        const img = await loadImage(resolveRepoUrl(enemy.path));
        if (img) {
          this.enemies[enemy.kind] = img;
          this.status.push({
            key: `enemy_${enemy.kind}`,
            label: enemy.label,
            path: enemy.path,
            category: 'enemy',
            source: 'custom',
            note: 'Loaded construct sprite',
          });
        } else {
          this.enemies[enemy.kind] = null;
          this.status.push({
            key: `enemy_${enemy.kind}`,
            label: enemy.label,
            path: enemy.path,
            category: 'enemy',
            source: 'fallback',
            note: 'Procedural enemy fallback',
          });
        }
      })
    );

    // 4b. Load friendly NPC & companion tokens (Modron Quartermaster, Orrin Glass, K-9)
    await Promise.all(
      NPC_MANIFEST.map(async (npc) => {
        const img = await loadImage(resolveRepoUrl(npc.path));
        if (img) {
          this.npcs[npc.kind] = buildCachedTokenCanvas(img, npc.crop, 256);
          this.status.push({
            key: `npc_${npc.kind}`,
            label: npc.label,
            path: npc.path,
            category: 'npc',
            source: 'custom',
            note: 'Loaded NPC token (cached 256px)',
          });
        } else {
          this.npcs[npc.kind] = null;
          this.status.push({
            key: `npc_${npc.kind}`,
            label: npc.label,
            path: npc.path,
            category: 'npc',
            source: 'fallback',
            note: 'Procedural NPC fallback',
          });
        }
      })
    );

    return this.tiles;
  }

  get(key) {
    return this.tiles[key] || null;
  }

  getFurniture(key) {
    return this.furniture[key] || null;
  }

  getVfx(key) {
    return this.vfx[key] || null;
  }

  getItem(key) {
    return this.items[key] || null;
  }

  getPortraitUrl(key) {
    return this.portraitUrls[key] || '';
  }

  getHero(heroId) {
    return this.heroes[heroId] || null;
  }

  getHeroMounted(heroId) {
    return this.heroMounted[heroId] || null;
  }

  getEnemy(kind) {
    return this.enemies[kind] || null;
  }

  getNpc(kind) {
    return this.npcs[kind] || null;
  }

  getHeroPreviewDataUrl(heroId) {
    const cached = this.heroes[heroId];
    if (cached) {
      try {
        return cached.toDataURL('image/png');
      } catch {
        return this.heroUrls[heroId] || '';
      }
    }
    return this.heroUrls[heroId] || '';
  }
}
