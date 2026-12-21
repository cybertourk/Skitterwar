/**
 * Declarative manifest of dungeon tile graphics.
 *
 * When you add PNG files to `assets/tiles/`, AssetLoader automatically uses them
 * instead of the built-in procedural stone fallbacks.
 *
 * `inheritFrom` lets optional variants inherit a primary custom sprite when the
 * variant PNG isn't provided (so dropping just `floor.png` and `wall.png` cleanly
 * skins the whole dungeon without mixing custom art and fallback art).
 */
export const TILE_MANIFEST = [
  {
    key: 'floor',
    label: 'Dungeon Floor (Primary)',
    path: './assets/tiles/floor.png',
    category: 'floor',
    required: true,
  },
  {
    key: 'floor_alt_1',
    label: 'Dungeon Floor (Cracked Variant)',
    path: './assets/tiles/floor_alt_1.png',
    category: 'floor',
    inheritFrom: 'floor',
  },
  {
    key: 'floor_alt_2',
    label: 'Dungeon Floor (Cobble Variant)',
    path: './assets/tiles/floor_alt_2.png',
    category: 'floor',
    inheritFrom: 'floor',
  },
  {
    key: 'wall',
    label: 'Dungeon Wall (Top / Solid)',
    path: './assets/tiles/wall.png',
    category: 'wall',
    required: true,
  },
  {
    key: 'wall_front',
    label: 'Dungeon Wall (South-Facing Front)',
    path: './assets/tiles/wall_front.png',
    category: 'wall',
    inheritFrom: 'wall',
  },
  {
    key: 'door_closed_h',
    label: 'Door Closed (Horizontal)',
    path: './assets/tiles/door_closed.png',
    category: 'door',
    required: true,
  },
  {
    key: 'door_open_h',
    label: 'Door Open (Horizontal)',
    path: './assets/tiles/door_open.png',
    category: 'door',
    required: true,
  },
  {
    key: 'door_closed_v',
    label: 'Door Closed (Vertical)',
    path: './assets/tiles/door_closed_v.png',
    category: 'door',
    inheritFrom: 'door_closed_h',
    rotateFromParent: true,
  },
  {
    key: 'door_open_v',
    label: 'Door Open (Vertical)',
    path: './assets/tiles/door_open_v.png',
    category: 'door',
    inheritFrom: 'door_open_h',
    rotateFromParent: true,
  },
  {
    key: 'stairs_down',
    label: 'Stairs Down',
    path: './assets/tiles/stairs_down.png',
    category: 'prop',
  },
];
