/**
 * Progressive visual decay & transition themes as the hero descends deeper
 * beneath Candlekeep's Inner Ward.
 *
 * Level 1 is clean and maintained (100% crisp J1 walls, spotless stone floor)
 * except for a single localized room breached by Skitterwidgets. Each deeper
 * level becomes progressively more worn, cracked, grungy, and ruined—shifting
 * from tidy stone stairs down to breached 2x2 broken floor grates.
 */

export const LEVEL_THEMES = [
  {
    depth: 1,
    name: 'Inner Ward — Lower Stacks',
    minimapLabel: 'Level -1 · Lower Stacks',
    condition: 'Pristine',
    floorKey: 'floor_stone_a',
    damagedFloorKey: 'floor_stone_cracked',
    wallCrackedChance: 0.0,         // 100% fresh J1 stone across clean areas
    damagedWallCrackedChance: 0.72, // Localized Skitterwidget breach room
    grungeAAlpha: 0.0,
    grungeBAlpha: 0.0,
    damagedGrungeA: 0.28,
    damagedGrungeB: 0.22,
    doorStyle: 'd',
    pillarStyle: 'brick',
    damagedRoomCount: 1,
    upTransition: 'stairs_b',       // Clean stone stairs back toward Inner Ward
    downTransition: 'stairs_a',     // Tall 1x2 slate staircase down to Sublevel 2
  },
  {
    depth: 2,
    name: 'Restricted Vaults — Sublevel 2',
    minimapLabel: 'Level -2 · Upper Vaults',
    condition: 'Dusty & Aged',
    floorKey: 'floor_rect_b1',
    damagedFloorKey: 'floor_stone_cracked',
    wallCrackedChance: 0.14,
    damagedWallCrackedChance: 0.84,
    grungeAAlpha: 0.04,
    grungeBAlpha: 0.18,             // Light damp mottled age via Grunge_B
    damagedGrungeA: 0.34,
    damagedGrungeB: 0.32,
    doorStyle: 'mix',
    pillarStyle: 'mix',
    damagedRoomCount: 2,
    upTransition: 'stairs_b',
    downTransition: 'stairs_c',
  },
  {
    depth: 3,
    name: 'Custodial Tunnels — Sublevel 3',
    minimapLabel: 'Level -3 · Custodial Tunnels',
    condition: 'Cracked & Worn',
    floorKey: 'floor_stone_cracked',
    damagedFloorKey: 'floor_stone_dark',
    wallCrackedChance: 0.56,
    damagedWallCrackedChance: 0.94,
    grungeAAlpha: 0.22,
    grungeBAlpha: 0.28,
    damagedGrungeA: 0.42,
    damagedGrungeB: 0.40,
    doorStyle: 'e',
    pillarStyle: 'solid',
    damagedRoomCount: 3,
    upTransition: 'stairs_c',
    downTransition: 'grate',        // Breached 2x2 floor grate down into Foundations
  },
  {
    depth: 4,
    name: 'Barn Door Foundations — Sublevel 4',
    minimapLabel: 'Level -4 · Deep Storage',
    condition: 'Scorched & Broken',
    floorKey: 'floor_stone_dark',
    damagedFloorKey: 'floor_stone_dark',
    wallCrackedChance: 0.86,
    damagedWallCrackedChance: 1.0,
    grungeAAlpha: 0.36,
    grungeBAlpha: 0.36,
    damagedGrungeA: 0.50,
    damagedGrungeB: 0.48,
    doorStyle: 'e',
    pillarStyle: 'earthy',
    damagedRoomCount: 4,
    upTransition: 'grate',
    downTransition: 'grate',
  },
  {
    depth: 5,
    name: 'Deep Underlevel — Nesting Halls',
    minimapLabel: 'Level -5 · Nesting Halls',
    condition: 'Ruined & Overrun',
    floorKey: 'floor_stone_dark',
    damagedFloorKey: 'floor_stone_dark',
    wallCrackedChance: 1.0,         // 100% cracked/broken J2 masonry
    damagedWallCrackedChance: 1.0,
    grungeAAlpha: 0.46,
    grungeBAlpha: 0.48,
    damagedGrungeA: 0.56,
    damagedGrungeB: 0.54,
    doorStyle: 'e',
    pillarStyle: 'earthy',
    damagedRoomCount: 5,
    upTransition: 'grate',
    downTransition: 'grate',
  },
];

export function getLevelTheme(depth) {
  if (depth >= 1 && depth <= LEVEL_THEMES.length) {
    return LEVEL_THEMES[depth - 1];
  }
  const deepest = LEVEL_THEMES[LEVEL_THEMES.length - 1];
  return {
    ...deepest,
    depth,
    name: `Deep Underlevel — Depth ${depth}`,
    minimapLabel: `Level -${depth} · Deep Underlevel`,
  };
}
