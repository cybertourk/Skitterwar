import { ENEMY_MANIFEST, HERO_MANIFEST, TILE_MANIFEST } from '../assets/tileManifest.js';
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

/**
 * Crops and downscales a high-res character token into a crisp 256x256
 * offscreen canvas once at startup for smooth 60 FPS canvas rendering.
 */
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

/**
 * Loads all modular dungeon tiles, playable hero tokens, and Skitterwidget /
 * Kiddywidget sprites from the repository with clean fallbacks.
 */
export class AssetLoader {
  constructor(tileSize = 56) {
    this.tileSize = tileSize;
    this.tiles = {};
    this.heroes = {};
    this.heroUrls = {};
    this.enemies = {};
    this.status = [];
  }

  async loadAll() {
    const fallbacks = buildFallbackTileSet(this.tileSize);
    const customLoaded = new Map();

    // 1. Load tile assets in parallel
    await Promise.all(
      TILE_MANIFEST.map(async (entry) => {
        const img = await loadImage(resolveRepoUrl(entry.path));
        if (img) {
          customLoaded.set(entry.key, img);
        }
      })
    );

    this.status = [];
    for (const entry of TILE_MANIFEST) {
      if (customLoaded.has(entry.key)) {
        this.tiles[entry.key] = customLoaded.get(entry.key);
        this.status.push({
          ...entry,
          source: 'custom',
          note: 'Loaded from repository',
        });
      } else if (entry.inheritFrom && customLoaded.has(entry.inheritFrom)) {
        this.tiles[entry.key] = customLoaded.get(entry.inheritFrom);
        this.status.push({
          ...entry,
          source: 'custom',
          note: `Inherited from ${entry.inheritFrom}`,
        });
      } else if (entry.optionalOverlay) {
        this.tiles[entry.key] = null;
        this.status.push({
          ...entry,
          source: 'fallback',
          note: 'Optional overlay not found',
        });
      } else {
        this.tiles[entry.key] = fallbacks[entry.fallbackKey] || fallbacks.floor;
        this.status.push({
          ...entry,
          source: 'fallback',
          note: 'Procedural stone fallback',
        });
      }
    }

    // 2. Load playable hero tokens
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
      })
    );

    // 3. Load construct enemy sprites (Skitterwidget & Kiddywidget)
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

    return this.tiles;
  }

  get(key) {
    return this.tiles[key] || null;
  }

  getHero(heroId) {
    return this.heroes[heroId] || null;
  }

  getEnemy(kind) {
    return this.enemies[kind] || null;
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
