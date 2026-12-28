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

function loadImage(src, timeoutMs = 10000) {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function runWithConcurrency(items, concurrency, worker) {
  let cursor = 0;
  const workerCount = Math.min(concurrency, items.length);
  const runners = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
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
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const sx = crop ? Math.max(0, Math.min(crop.x, img.naturalWidth - 1)) : 0;
    const sy = crop ? Math.max(0, Math.min(crop.y, img.naturalHeight - 1)) : 0;
    const sw = crop ? Math.max(1, Math.min(crop.w, img.naturalWidth - sx)) : img.naturalWidth;
    const sh = crop ? Math.max(1, Math.min(crop.h, img.naturalHeight - sy)) : img.naturalHeight;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);
    return canvas;
  } catch (err) {
    console.warn('Failed to cache token canvas:', err);
    return null;
  }
}

function compositeBed(baseImg, blanketImg) {
  if (!baseImg || !baseImg.naturalWidth || !baseImg.naturalHeight) return baseImg || null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = baseImg.naturalWidth || baseImg.width;
    canvas.height = baseImg.naturalHeight || baseImg.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return baseImg;
    ctx.drawImage(baseImg, 0, 0);
    if (blanketImg && blanketImg.naturalWidth > 0) {
      ctx.drawImage(blanketImg, 0, 0);
    }
    return canvas;
  } catch (err) {
    console.warn('Failed to composite bed canvas:', err);
    return baseImg;
  }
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

  async loadAll(onProgress = null) {
    const fallbacks = buildFallbackTileSet(this.tileSize);
    const customLoaded = new Map();
    const loadedFurn = new Map();
    const loadedVfx = new Map();
    const loadedItems = new Map();
    const loadedPortraits = new Map();
    const loadedHeroes = new Map();
    const loadedHeroMounted = new Map();
    const loadedEnemies = new Map();
    const loadedNpcs = new Map();

    // Build unified job list so all assets load through a controlled pool (12 concurrent)
    // with a 10s per-image timeout — prevents stalling on Opera VPN / strict connection pools.
    const jobs = [];
    for (const entry of TILE_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(entry.path), map: customLoaded, key: entry.key });
    }
    for (const entry of FURNITURE_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(entry.path), map: loadedFurn, key: entry.key });
    }
    for (const entry of VFX_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(entry.path), map: loadedVfx, key: entry.key });
    }
    for (const entry of ITEM_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(entry.path), map: loadedItems, key: entry.key });
    }
    for (const entry of PORTRAIT_MANIFEST) {
      const url = resolveRepoUrl(entry.path);
      this.portraitUrls[entry.key] = url;
      jobs.push({ url, map: loadedPortraits, key: entry.key });
    }
    for (const hero of HERO_MANIFEST) {
      const url = resolveRepoUrl(hero.path);
      this.heroUrls[hero.id] = url;
      jobs.push({ url, map: loadedHeroes, key: hero.id });
      if (hero.mountedPath) {
        jobs.push({
          url: resolveRepoUrl(hero.mountedPath),
          map: loadedHeroMounted,
          key: hero.id,
        });
      }
    }
    for (const enemy of ENEMY_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(enemy.path), map: loadedEnemies, key: enemy.kind });
    }
    for (const npc of NPC_MANIFEST) {
      jobs.push({ url: resolveRepoUrl(npc.path), map: loadedNpcs, key: npc.kind });
    }

    const total = jobs.length;
    let completed = 0;
    if (onProgress) onProgress(0, total);

    await runWithConcurrency(jobs, 12, async (job) => {
      const img = await loadImage(job.url, 10000);
      if (img) job.map.set(job.key, img);
      completed++;
      if (onProgress) onProgress(completed, total);
    });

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

    for (const hero of HERO_MANIFEST) {
      const img = loadedHeroes.get(hero.id) || null;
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
        const mImg = loadedHeroMounted.get(hero.id) || null;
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
    }

    for (const enemy of ENEMY_MANIFEST) {
      const img = loadedEnemies.get(enemy.kind) || null;
      this.enemies[enemy.kind] = img;
      this.status.push({
        key: `enemy_${enemy.kind}`,
        label: enemy.label,
        path: enemy.path,
        category: 'enemy',
        source: img ? 'custom' : 'fallback',
        note: img ? 'Loaded construct sprite' : 'Procedural enemy fallback',
      });
    }

    for (const npc of NPC_MANIFEST) {
      const img = loadedNpcs.get(npc.kind) || null;
      this.npcs[npc.kind] = img ? buildCachedTokenCanvas(img, npc.crop, 256) : null;
      this.status.push({
        key: `npc_${npc.kind}`,
        label: npc.label,
        path: npc.path,
        category: 'npc',
        source: img ? 'custom' : 'fallback',
        note: img ? 'Loaded NPC token (cached 256px)' : 'Procedural NPC fallback',
      });
    }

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
