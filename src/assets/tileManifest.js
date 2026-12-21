/**
 * Declarative manifest for Skitterwar's modular dungeon tileset, playable heroes,
 * and Candlekeep construct enemies (Skitterwidgets & Kiddywidgets).
 */

export const TILE_MANIFEST = [
  // Seamless multi-tile floor sheets (1000x1000 = 5x5 grid of 200px tiles)
  {
    key: 'floor_stone_a',
    label: 'Stone Floor (Slate)',
    path: './assets/tiles/Stone_Tiles_A_03.jpg',
    category: 'floor',
    fallbackKey: 'floor',
  },
  {
    key: 'floor_stone_cracked',
    label: 'Stone Floor (Cracked)',
    path: './assets/tiles/Stone_Tiles_Cracked_A2_03.jpg',
    category: 'floor',
    fallbackKey: 'floor_alt_1',
  },
  {
    key: 'floor_rect_b1',
    label: 'Stone Floor (Cobbles)',
    path: './assets/tiles/Rectangular_Tiles_01_B1.png',
    category: 'floor',
    fallbackKey: 'floor_alt_2',
  },
  {
    key: 'floor_stone_dark',
    label: 'Stone Floor (Deep Vault)',
    path: './assets/tiles/Stone_Tiles_A_04.jpg',
    category: 'floor',
    fallbackKey: 'floor',
  },
  {
    key: 'floor_grunge_a',
    label: 'Floor Grunge Overlay',
    path: './assets/tiles/Grunge_A.png',
    category: 'floor',
    optionalOverlay: true,
  },
  {
    key: 'floor_broken_cell',
    label: 'Broken Floor Grate (2x2)',
    path: './assets/tiles/Torment_Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A3_2x2.png',
    category: 'prop',
    optionalOverlay: true,
  },

  // Modular Slate Stone Walls (J1 crisp + J2 weathered, 200px per cell)
  {
    key: 'wall_straight_3x1_1',
    label: 'Wall Straight 3x1 (J1)',
    path: './assets/tiles/86939_Wall_Stone_Slate_J1_Straight_A_3x1_600x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_3x1_2',
    label: 'Wall Straight 3x1 (J2 Weathered)',
    path: './assets/tiles/86961_Wall_Stone_Slate_J2_Straight_A_3x1_600x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_3x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_2x1_1',
    label: 'Wall Straight 2x1 (J1)',
    path: './assets/tiles/86940_Wall_Stone_Slate_J1_Straight_B_2x1_400x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_2x1_2',
    label: 'Wall Straight 2x1 (J2 Weathered)',
    path: './assets/tiles/86962_Wall_Stone_Slate_J2_Straight_B_2x1_400x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_2x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_1x1_1',
    label: 'Wall Straight 1x1 (J1)',
    path: './assets/tiles/86941_Wall_Stone_Slate_J1_Straight_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_1x1_2',
    label: 'Wall Straight 1x1 (J2 Weathered)',
    path: './assets/tiles/86963_Wall_Stone_Slate_J2_Straight_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_1x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_end_1',
    label: 'Wall Endcap 1x1 (J1)',
    path: './assets/tiles/86942_Wall_Stone_Slate_J1_Straight_D_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_end_2',
    label: 'Wall Endcap 1x1 (J2 Weathered)',
    path: './assets/tiles/86964_Wall_Stone_Slate_J2_Straight_D_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_end_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_corner_1',
    label: 'Wall Corner (J1)',
    path: './assets/tiles/86928_Wall_Stone_Slate_J1_Corner_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_corner_2',
    label: 'Wall Corner (J2 Weathered)',
    path: './assets/tiles/86946_Wall_Stone_Slate_J2_Corner_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_corner_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_tee_1',
    label: 'Wall T-Junction (J1)',
    path: './assets/tiles/86938_Wall_Stone_Slate_J1_Joint_D_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_tee_2',
    label: 'Wall T-Junction (J2 Weathered)',
    path: './assets/tiles/86960_Wall_Stone_Slate_J2_Joint_D_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_tee_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_cross_1',
    label: 'Wall Cross Joint (J1)',
    path: './assets/tiles/86937_Wall_Stone_Slate_J1_Joint_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_cross_2',
    label: 'Wall Cross Joint (J2 Weathered)',
    path: './assets/tiles/86959_Wall_Stone_Slate_J2_Joint_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_cross_1',
    fallbackKey: 'wall',
  },

  // Doors & Stone Door Frames
  {
    key: 'door_slate_e',
    label: 'Slate Iron Door (Heavy)',
    path: './assets/tiles/Door_Stone_Slate_E_1x1.png',
    category: 'door',
    fallbackKey: 'door_closed_h',
  },
  {
    key: 'door_slate_d',
    label: 'Slate Iron Door (Riveted)',
    path: './assets/tiles/Door_Stone_Slate_D_1x1.png',
    category: 'door',
    inheritFrom: 'door_slate_e',
    fallbackKey: 'door_closed_h',
  },
  {
    key: 'door_frame_a',
    label: 'Stone Door Frame (2x1)',
    path: './assets/tiles/Door_Frame_Stone_Earthy_A_2x1.png',
    category: 'door',
    optionalOverlay: true,
  },

  // Pillars & Stairs
  {
    key: 'pillar_brick',
    label: 'Slate Brick Pillar',
    path: './assets/tiles/Pillar_Brick_Slate_A1_1x1.png',
    category: 'prop',
    fallbackKey: 'wall',
  },
  {
    key: 'pillar_solid',
    label: 'Solid Slate Pillar',
    path: './assets/tiles/Pillar_Solid_Slate_B1_1x1.png',
    category: 'prop',
    fallbackKey: 'wall',
  },
  {
    key: 'stairs_down',
    label: 'Slate Stairs Down',
    path: './assets/tiles/Stairs_Stone_Slate_C_1x1.png',
    category: 'prop',
    fallbackKey: 'stairs_down',
  },
];

export const HERO_MANIFEST = [
  {
    id: 'corval',
    name: 'Corval',
    fullName: 'Corval Shaedmocker',
    classTitle: 'Kenku Sorcerer',
    path: './assets/sprites/Corval Shaedmocker -Mini.png',
    crop: { x: 60, y: 150, w: 1940, h: 1940 },
    facingOffset: Math.PI / 2, // Faces South (+90 deg)
    drawScale: 0.94, // Medium creature proportional to 1-tile doorways
    stats: {
      maxHp: 90,
      maxMp: 85,
      minDamage: 14,
      maxDamage: 22,
      attackRange: 4.5,
      attackCooldown: 0.44,
      speed: 5.05,
    },
    attack: {
      name: 'Shadow Bolt',
      speed: 11.5,
      coreColor: '#f3d9ff',
      glowColor: '#8f4ef0',
      trailColor: 'rgba(130, 68, 224, 0.55)',
    },
    nova: {
      name: 'Shadowfire Nova',
      cost: 20,
      radius: 3.1,
      multiplier: 1.55,
      strokeColor: 'rgba(170, 96, 255, 0.92)',
      fillColor: 'rgba(116, 46, 214, 0.24)',
    },
    bio: 'Kenku Sorcerer wielding a crackling arcane grimoire. Fires Shadow Bolts from mid-range and unleashes Shadowfire Novas.',
  },
  {
    id: 'wizbang',
    name: 'Wizbang',
    fullName: 'Wizbang',
    classTitle: 'Autognome Artificer',
    path: './assets/sprites/Wizbang-Token2.png',
    crop: { x: 280, y: 470, w: 1500, h: 1500 },
    facingOffset: Math.PI / 2, // Blaster aims South (+90 deg)
    drawScale: 0.84, // Small creature proportional to 1-tile doorways
    stats: {
      maxHp: 120,
      maxMp: 60,
      minDamage: 12,
      maxDamage: 19,
      attackRange: 4.8,
      attackCooldown: 0.36,
      speed: 4.85,
    },
    attack: {
      name: 'Aether Shot',
      speed: 13.5,
      coreColor: '#fff4cf',
      glowColor: '#e69932',
      trailColor: 'rgba(232, 148, 48, 0.55)',
    },
    nova: {
      name: 'Clockwork Blast',
      cost: 20,
      radius: 2.9,
      multiplier: 1.45,
      strokeColor: 'rgba(246, 172, 62, 0.92)',
      fillColor: 'rgba(220, 114, 34, 0.24)',
    },
    bio: 'Armored Autognome Artificer. Higher durability, rapid-fire Aether Pistol bolts, and concussive Clockwork Blasts.',
  },
];

export const ENEMY_MANIFEST = [
  {
    kind: 'skitterwidget',
    label: 'Enemy: Skitterwidget (Medium Construct)',
    path: './assets/sprites/Skitterwidget.png',
    facingOffset: Math.PI / 2, // Snout faces South, tail points North
    drawScale: 1.12,
  },
  {
    kind: 'kiddywidget',
    label: 'Enemy: Kiddywidget (Small Construct)',
    path: './assets/sprites/Kiddywidget.png',
    facingOffset: Math.PI / 2, // Snout faces South, sparking tail points North
    drawScale: 1.04,
  },
];

export function getHeroSpec(heroId) {
  return HERO_MANIFEST.find((h) => h.id === heroId) || HERO_MANIFEST[0];
}

export function getEnemySpriteSpec(kind) {
  return ENEMY_MANIFEST.find((e) => e.kind === kind) || ENEMY_MANIFEST[0];
}
