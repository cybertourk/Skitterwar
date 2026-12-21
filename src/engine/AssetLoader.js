import { TILE_MANIFEST } from '../assets/tileManifest.js';
import { buildFallbackTileSet, rotateCanvas90 } from './FallbackTiles.js';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Loads custom PNG tiles defined in TILE_MANIFEST and cleanly falls back to
 * procedural stone graphics for any asset not yet added to `assets/tiles/`.
 */
export class AssetLoader {
  constructor(tileSize = 48) {
    this.tileSize = tileSize;
    this.tiles = {};
    this.status = [];
  }

  async loadAll() {
    const fallbacks = buildFallbackTileSet(this.tileSize);
    const customLoaded = new Map();

    // Attempt to fetch all declared PNGs in parallel, resolved relative to repo root
    // so images hosted in the GitHub repository load cleanly on GitHub Pages subpaths.
    await Promise.all(
      TILE_MANIFEST.map(async (entry) => {
        const cleanPath = entry.path.replace(/^\.\//, '');
        const resolvedUrl = new URL(`../../${cleanPath}`, import.meta.url).href;
        const img = await loadImage(resolvedUrl);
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
          note: 'Loaded custom PNG',
        });
      } else if (entry.inheritFrom && customLoaded.has(entry.inheritFrom)) {
        const parentImg = customLoaded.get(entry.inheritFrom);
        this.tiles[entry.key] = entry.rotateFromParent
          ? rotateCanvas90(parentImg)
          : parentImg;
        this.status.push({
          ...entry,
          source: 'custom',
          note: entry.rotateFromParent
            ? `Rotated from ${entry.inheritFrom}`
            : `Inherited from ${entry.inheritFrom}`,
        });
      } else {
        this.tiles[entry.key] = fallbacks[entry.key];
        this.status.push({
          ...entry,
          source: 'fallback',
          note: 'Procedural stone fallback',
        });
      }
    }

    return this.tiles;
  }

  get(key) {
    return this.tiles[key] || this.tiles.floor;
  }
}
