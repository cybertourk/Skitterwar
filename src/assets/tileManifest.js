/**
 * Declarative manifest for Skitterwar's modular dungeon tileset, grunge overlays,
 * stair & broken-grate level transitions, playable heroes, and construct enemies.
 */

export const TILE_MANIFEST = [
  // Seamless multi-tile floor sheets (1000x1000 = 5x5 grid of 200px tiles)
  {
    key: 'floor_stone_a',
    label: 'Stone Floor (Clean Slate)',
    path: './assets/tiles/Stone_Tiles_A_03.jpg',
    category: 'floor',
    fallbackKey: 'floor',
  },
  {
    key: 'floor_rect_b1',
    label: 'Stone Floor (Vault Cobbles)',
    path: './assets/tiles/Rectangular_Tiles_01_B1.png',
    category: 'floor',
    fallbackKey: 'floor_alt_2',
  },
  {
    key: 'floor_stone_cracked',
    label: 'Stone Floor (Cracked)',
    path: './assets/tiles/Stone_Tiles_Cracked_A2_03.jpg',
    category: 'floor',
    fallbackKey: 'floor_alt_1',
  },
  {
    key: 'floor_stone_dark',
    label: 'Stone Floor (Scorched Deep Vault)',
    path: './assets/tiles/Stone_Tiles_A_04.jpg',
    category: 'floor',
    fallbackKey: 'floor',
  },
  {
    key: 'floor_grunge_a',
    label: 'Grunge Overlay A (Soot & Scuffs)',
    path: './assets/tiles/Grunge_A.png',
    category: 'floor',
    optionalOverlay: true,
  },
  {
    key: 'floor_grunge_b',
    label: 'Grunge Overlay B (Damp & Stains)',
    path: './assets/tiles/Grunge_B.png',
    category: 'floor',
    optionalOverlay: true,
  },

  // Modular Slate Stone Walls (J1 clean + J2 cracked/broken, 200px per cell)
  {
    key: 'wall_straight_3x1_1',
    label: 'Wall Straight 3x1 (J1 Clean)',
    path: './assets/tiles/86939_Wall_Stone_Slate_J1_Straight_A_3x1_600x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_3x1_2',
    label: 'Wall Straight 3x1 (J2 Cracked)',
    path: './assets/tiles/86961_Wall_Stone_Slate_J2_Straight_A_3x1_600x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_3x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_2x1_1',
    label: 'Wall Straight 2x1 (J1 Clean)',
    path: './assets/tiles/86940_Wall_Stone_Slate_J1_Straight_B_2x1_400x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_2x1_2',
    label: 'Wall Straight 2x1 (J2 Broken)',
    path: './assets/tiles/86962_Wall_Stone_Slate_J2_Straight_B_2x1_400x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_2x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_1x1_1',
    label: 'Wall Straight 1x1 (J1 Clean)',
    path: './assets/tiles/86941_Wall_Stone_Slate_J1_Straight_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_straight_1x1_2',
    label: 'Wall Straight 1x1 (J2 Broken)',
    path: './assets/tiles/86963_Wall_Stone_Slate_J2_Straight_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_straight_1x1_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_end_1',
    label: 'Wall Endcap 1x1 (J1 Clean)',
    path: './assets/tiles/86942_Wall_Stone_Slate_J1_Straight_D_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_end_2',
    label: 'Wall Endcap 1x1 (J2 Broken)',
    path: './assets/tiles/86964_Wall_Stone_Slate_J2_Straight_D_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_end_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_corner_1',
    label: 'Wall Corner (J1 Clean)',
    path: './assets/tiles/86928_Wall_Stone_Slate_J1_Corner_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_corner_2',
    label: 'Wall Corner (J2 Broken)',
    path: './assets/tiles/86946_Wall_Stone_Slate_J2_Corner_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_corner_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_tee_1',
    label: 'Wall T-Junction (J1 Clean)',
    path: './assets/tiles/86938_Wall_Stone_Slate_J1_Joint_D_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_tee_2',
    label: 'Wall T-Junction (J2 Broken)',
    path: './assets/tiles/86960_Wall_Stone_Slate_J2_Joint_D_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_tee_1',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_cross_1',
    label: 'Wall Cross Joint (J1 Clean)',
    path: './assets/tiles/86937_Wall_Stone_Slate_J1_Joint_C_1x1_200x200.png',
    category: 'wall',
    fallbackKey: 'wall',
  },
  {
    key: 'wall_cross_2',
    label: 'Wall Cross Joint (J2 Broken)',
    path: './assets/tiles/86959_Wall_Stone_Slate_J2_Joint_C_1x1_200x200.png',
    category: 'wall',
    inheritFrom: 'wall_cross_1',
    fallbackKey: 'wall',
  },

  // Doors & Stone Door Frames
  {
    key: 'door_slate_d',
    label: 'Slate Iron Door (Clean Riveted)',
    path: './assets/tiles/Door_Stone_Slate_D_1x1.png',
    category: 'door',
    fallbackKey: 'door_closed_h',
  },
  {
    key: 'door_slate_e',
    label: 'Slate Iron Door (Heavy Barred)',
    path: './assets/tiles/Door_Stone_Slate_E_1x1.png',
    category: 'door',
    inheritFrom: 'door_slate_d',
    fallbackKey: 'door_closed_h',
  },
  {
    key: 'door_frame_a',
    label: 'Stone Door Frame (2x1)',
    path: './assets/tiles/Door_Frame_Stone_Earthy_A_2x1.png',
    category: 'door',
    optionalOverlay: true,
  },

  // Pillars (clean brick -> solid slate -> weathered earthy)
  {
    key: 'pillar_brick',
    label: 'Slate Brick Pillar (Clean)',
    path: './assets/tiles/Pillar_Brick_Slate_A1_1x1.png',
    category: 'prop',
    fallbackKey: 'wall',
  },
  {
    key: 'pillar_solid',
    label: 'Solid Slate Pillar (Worn)',
    path: './assets/tiles/Pillar_Solid_Slate_B1_1x1.png',
    category: 'prop',
    fallbackKey: 'wall',
  },
  {
    key: 'pillar_earthy',
    label: 'Earthy Stone Pillar (Cracked)',
    path: './assets/tiles/Pillar_Stone_Earthy_F2_1x1.png',
    category: 'prop',
    inheritFrom: 'pillar_solid',
    fallbackKey: 'wall',
  },

  // Level Transition Pieces (Stairs & Broken Floor Grate)
  {
    key: 'stairs_a',
    label: 'Slate Stairs Long (1x3)',
    path: './assets/tiles/Stairs_Stone_Slate_A_1x3.png',
    category: 'transition',
    fallbackKey: 'stairs_down',
  },
  {
    key: 'stairs_b',
    label: 'Slate Stairs Medium (1x2)',
    path: './assets/tiles/Stairs_Stone_Slate_B_1x2.png',
    category: 'transition',
    fallbackKey: 'stairs_down',
  },
  {
    key: 'stairs_c',
    label: 'Slate Stairs Compact (1x1)',
    path: './assets/tiles/Stairs_Stone_Slate_C_1x1.png',
    category: 'transition',
    fallbackKey: 'stairs_down',
  },
  {
    key: 'transition_grate',
    label: 'Broken Floor Grate Transition (2x2)',
    path: './assets/tiles/Torment_Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A3_2x2.png',
    category: 'transition',
    fallbackKey: 'stairs_down',
  },
];

export const HERO_MANIFEST = [
  {
    id: 'corval',
    name: 'Corval',
    fullName: 'Corval Shaedmokker',
    classTitle: 'Kenku Aberrant Mind Sorcerer',
    path: './assets/sprites/Corval Shaedmocker -Mini.png',
    crop: { x: 60, y: 150, w: 1940, h: 1940 },
    facingOffset: Math.PI / 2,
    drawScale: 0.94,
    stats: {
      maxHp: 78,
      maxMp: 95,
      maxSp: 6,
      minDamage: 14,
      maxDamage: 22,
      attackRange: 5.4,
      attackCooldown: 0.42,
      speed: 5.15,
    },
    attack: {
      name: 'Mind Sliver',
      speed: 12.6,
      coreColor: '#f4dcff',
      glowColor: '#7b2cbf',
      trailColor: 'rgba(84, 24, 138, 0.72)',
      smoky: true,
    },
    nova: {
      name: 'Wither and Bloom',
      cost: 28,
      radius: 3.2,
      multiplier: 1.55,
      strokeColor: 'rgba(168, 85, 247, 0.92)',
      fillColor: 'rgba(72, 18, 122, 0.28)',
    },
    abilities: {
      telekineticShove: { name: 'Telekinetic Shove', key: '3', unlockLevel: 1, cost: 10, cooldown: 4.5, radius: 2.8, pushDist: 2.1 },
      protectiveWings: { name: 'Shield', key: '4', unlockLevel: 1, cost: 20, cooldown: 12.0, duration: 4.5, charges: 2 },
      witherBloom: { name: 'Wither and Bloom', key: '5', unlockLevel: 2, cost: 28, cooldown: 9.0, radius: 3.2 },
      mistyStep: { name: 'Misty Step', key: '6', unlockLevel: 3, cost: 18, cooldown: 6.0, range: 4.2 },
      metamagic: { name: 'Twinned / Quickened Metamagic', key: '7', unlockLevel: 4, spCost: 2, cooldown: 14.0, duration: 6.0 },
      enervation: { name: 'Enervation', key: '8', unlockLevel: 5, cost: 34, cooldown: 11.0, range: 5.8 },
    },
    familiar: {
      kind: 'ash',
      sitKind: 'ash_sit',
      name: 'Ash',
      spellName: 'Find Familiar',
      duration: 120,
      cooldown: 5,
      iconPath: './assets/sprites/Ash-Token.webp',
      description:
        'Non-combat familiar (2 min). Immune to attacks and ignored by constructs. Glides across furniture to gather nearby gold, potions, and rations (leaves books untouched).',
    },
    bio: 'Snow-white Kenku Aberrant Mind Sorcerer of the Peculiar Periodicals, bound to The Tenebris Devoratem. Starts with Mind Sliver, Telekinetic Shove, Shield, and his feline familiar Ash — unlocking Wither and Bloom, Misty Step, Metamagic, and Enervation as he levels up.',
    sheet: {
      origin: 'Peculiar Periodicals · Avowed Initiate · Bound to The Tenebris Devoratem',
      scores: { STR: 8, DEX: 14, CON: 10, INT: 14, WIS: 12, CHA: 20 },
      abilitiesList: [
        {
          id: 'mindSliver',
          unlockLevel: 1,
          key: 'Click',
          iconClass: 'skill-icon--mind-sliver',
          name: 'Mind Sliver',
          source: 'Enchantment Cantrip',
          meta: '0 MP · 0.42s CD · 5.4 tiles',
          desc: 'Fires a dark purple smoky psychic lance from The Tenebris Devoratem that bypasses Skitterwidget lightning absorption. Applies Mind Sliver (4.5s), causing afflicted constructs to take +25% bonus damage from Corval’s spells.',
        },
        {
          id: 'telekineticShove',
          unlockLevel: 1,
          key: '3',
          iconClass: 'skill-icon--shove',
          name: 'Telekinetic Shove',
          source: 'Telekinetic Feat',
          meta: '10 MP · 4.5s CD · 2.8-tile radius',
          desc: 'Sends a rippling wave of dark violet smoke outward, shoving nearby constructs back 2.1 tiles (+0.85 tiles with Metamagic), briefly staggering them (0.6s), dealing force damage, and immediately breaking any active Grapple.',
        },
        {
          id: 'protectiveWings',
          unlockLevel: 1,
          key: '4',
          iconClass: 'skill-icon--shield',
          name: 'Shield',
          source: '1st-Level Abjuration',
          meta: '20 MP · 12.0s CD · 4.5s (2 charges)',
          desc: 'Raises a shimmering dark-purple smoky arcane barrier around Corval (3 charges with Metamagic). Each charge deflects 80% of an incoming strike, blocks Stun and Grapple, and knocks the attacker back.',
        },
        {
          id: 'witherBloom',
          unlockLevel: 2,
          key: '5',
          iconClass: 'skill-icon--wither',
          name: 'Wither and Bloom',
          source: '2nd-Level Necromancy',
          meta: '28 MP · 9.0s CD · 3.2-tile radius',
          desc: 'Unfurls writhing dark purple tendrils from The Tenebris Devoratem around Corval, dealing heavy necrotic damage to all constructs in range. Siphons 4 + 4 HP per foe struck (max 18 HP) — only heals when at least one enemy is withered.',
        },
        {
          id: 'mistyStep',
          unlockLevel: 3,
          key: '6',
          iconClass: 'skill-icon--misty',
          name: 'Misty Step',
          source: '2nd-Level Conjuration',
          meta: '18 MP · 6.0s CD · 4.2-tile blink',
          desc: 'Dissolves Corval into a swirl of dark violet smoke and blinks toward your cursor (or facing direction), crossing enemies and low furniture while breaking Grapple. Blocked by solid walls and closed doors.',
        },
        {
          id: 'metamagic',
          unlockLevel: 4,
          key: '7',
          iconClass: 'skill-icon--meta',
          name: 'Twinned & Quickened Metamagic',
          source: 'Font of Magic · Sorcerer',
          meta: '2 SP · 14.0s CD · 6.0s surge',
          desc: 'Ignites The Tenebris Devoratem with orbiting charred embers. Immediately cuts active spell cooldowns by 45%, twins Mind Sliver and Enervation onto a second construct, boosts spell damage, and speeds up casts while active.',
        },
        {
          id: 'enervation',
          unlockLevel: 5,
          key: '8',
          iconClass: 'skill-icon--drain',
          name: 'Enervation',
          source: '5th-Level Necromancy',
          meta: '34 MP · 11.0s CD · 5.8 tiles',
          desc: 'Lashes a visible construct with a crackling dark purple necrotic tether from The Tenebris Devoratem, dealing heavy necrotic damage and draining 35% of damage dealt as HP (up to 22 HP).',
        },
      ],
      passives: [
        {
          name: 'Find Familiar — Ash (Q)',
          desc: 'Non-combat ritual (2 min, 0 MP): Summons Corval’s smoky-grey feline familiar Ash. Immune to attacks and ignored by constructs; hops freely across furniture to collect nearby gold, potions, and rations (never disturbs books).',
        },
        {
          name: 'Short Rest & Rations (R)',
          desc: 'Leveling up increases your maximum HP, MP, SP, and spell power without refilling health or mana. Collect Food Rations and press R in a safe room to fully recover.',
        },
        {
          name: 'Bloodwell Vial +2 & The Tenebris Devoratem',
          desc: 'Drinking a Sapphire Mana Vial restores +2 Sorcery Points (+1 SP every 3rd construct destroyed); Corval channels his dark-purple magic through The Tenebris Devoratem.',
        },
      ],
    },
  },
  {
    id: 'wizbang',
    name: 'Wizbang',
    fullName: 'Wizbang Coppertop-Bronzebeard',
    classTitle: 'Autognome Battle Smith Artificer',
    path: './assets/sprites/Wizbang-Token2.png',
    crop: { x: 280, y: 470, w: 1500, h: 1500 },
    facingOffset: Math.PI / 2,
    drawScale: 0.84,
    mountedPath: './assets/sprites/Wizbang_Ride_and_fire-Token.png',
    mountedCrop: { x: 98, y: 132, w: 1760, h: 1760 },
    mountedFacingOffset: -Math.PI / 2,
    mountedDrawScale: 1.54,
    stats: {
      maxHp: 112,
      maxMp: 72,
      minDamage: 14,
      maxDamage: 21,
      attackRange: 5.6,
      attackCooldown: 0.34,
      speed: 4.85,
    },
    attack: {
      name: 'Repeating Shot Revolver',
      speed: 15.2,
      coreColor: '#fff7d6',
      glowColor: '#f5922e',
      trailColor: 'rgba(245, 162, 56, 0.72)',
      bullet: true,
    },
    nova: {
      name: 'Conjure Barrage',
      cost: 30,
      radius: 5.6,
      multiplier: 1.35,
      strokeColor: 'rgba(246, 172, 62, 0.92)',
      fillColor: 'rgba(220, 114, 34, 0.24)',
    },
    abilities: {
      deployK9: { name: 'Deploy K-9', key: '3', unlockLevel: 1, cost: 16, cooldown: 14.0, duration: 28.0 },
      mountK9: { name: 'Ride & Fire', key: '4', unlockLevel: 1, cost: 14, cooldown: 16.0, duration: 13.0, speedMult: 1.48 },
      doubleTap: { name: 'Double Tap', key: '5', unlockLevel: 2, cost: 16, cooldown: 5.0, range: 5.8, shots: 3 },
      brandingShot: { name: 'Branding Shot', key: '6', unlockLevel: 3, cost: 20, cooldown: 7.5, range: 6.0, splashRadius: 1.85 },
      fieldRepair: { name: 'K-9 Repair & Jolt', key: '7', unlockLevel: 4, cost: 22, cooldown: 13.0, radius: 2.75, healPct: 0.28 },
      conjureBarrage: { name: 'Conjure Barrage', key: '8', unlockLevel: 5, cost: 30, cooldown: 10.5, range: 5.6, pellets: 7 },
    },
    bio: 'Autognome Battle Smith of the Peculiar Periodicals, crafted by Breena Coppertop & Bjorn Bronzebeard. Fights with an infused Repeating Shot Revolver and his proper British Steel Defender, K-9 — deploying K-9 to maul constructs or mounting up to ride and gun at full gallop.',
    sheet: {
      origin: 'Peculiar Periodicals · Coppertop-Bronzebeard Clan · Autognome Battle Smith',
      scores: { STR: 19, DEX: 14, CON: 17, INT: 20, WIS: 10, CHA: 8 },
      abilitiesList: [
        {
          id: 'revolver',
          unlockLevel: 1,
          key: 'Click',
          iconClass: 'skill-icon--revolver',
          name: 'Repeating Shot Revolver',
          source: 'Infused Firearm · Battle Ready',
          meta: '0 MP · 0.34s CD · 5.6 tiles',
          desc: 'Fires rapid, self-reloading brass rounds infused with Repeating Shot (never runs dry, aimed with 20 INT). Fires 20% faster while mounted astride K-9.',
        },
        {
          id: 'deployK9',
          unlockLevel: 1,
          key: '3',
          iconClass: 'skill-icon--k9-deploy',
          name: 'Deploy K-9 (Attack Whistle)',
          source: '3rd-Level Battle Smith · Steel Defender',
          meta: '16 MP · 14.0s CD · 28.0s active',
          desc: 'Blows Wizbang’s brass Attack Whistle to send K-9 charging into the fray. K-9 hunts down nearby Skitterwidgets and Brood Nests with Force-Empowered Rend bites, draws their ire, and offers impeccably polite British commentary.',
        },
        {
          id: 'mountK9',
          unlockLevel: 1,
          key: '4',
          iconClass: 'skill-icon--k9-ride',
          name: 'Mount K-9 (Ride & Fire)',
          source: 'Steel Defender Mount · Deflect Attack',
          meta: '14 MP · 16.0s CD · 13.0s mounted',
          desc: 'Hops astride K-9 at full 40-ft gallop (+48% Move Speed), breaks Grapple, boosts Revolver fire rate by +20%, and lets K-9 deflect 30% of incoming damage while shoving attackers back with a cyan force spark.',
        },
        {
          id: 'doubleTap',
          unlockLevel: 2,
          key: '5',
          iconClass: 'skill-icon--double-tap',
          name: 'Double Tap (Fan the Hammer)',
          source: '5th-Level Battle Smith · Extra Attack',
          meta: '16 MP · 5.0s CD · 3-round burst',
          desc: 'Fans the Revolver’s hammer to unleash a tight 3-round high-velocity burst toward your target or cursor with boosted critical strike chance and brief construct stagger.',
        },
        {
          id: 'brandingShot',
          unlockLevel: 3,
          key: '6',
          iconClass: 'skill-icon--branding-shot',
          name: 'Branding Shot',
          source: 'Infused Incendiary Round · Battle Smith',
          meta: '20 MP · 7.5s CD · 1.85-tile blast',
          desc: 'Fires a radiant copper-gold round that detonates on impact in a fiery shockwave, searing nearby constructs and Branding them for 5s so they take +25% bonus damage from Wizbang’s gun and K-9.',
        },
        {
          id: 'fieldRepair',
          unlockLevel: 4,
          key: '7',
          iconClass: 'skill-icon--field-repair',
          name: 'K-9 Repair & Arcane Jolt',
          source: '9th-Level Battle Smith · Healing Machine',
          meta: '22 MP · 13.0s CD · 2.75-tile pulse',
          desc: 'Triggers K-9’s internal Repair mechanisms and Arcane Jolt: restores 28% of Wizbang’s Max HP (and patches up an active K-9) while blasting surrounding constructs back with a cyan-gold force jolt.',
        },
        {
          id: 'conjureBarrage',
          unlockLevel: 5,
          key: '8',
          iconClass: 'skill-icon--barrage',
          name: 'Conjure Barrage',
          source: '9th-Level Battle Smith · Scattergun Volley',
          meta: '30 MP · 10.5s CD · 7-slug cone',
          desc: 'Fires an infused brass slug that splits mid-flight into a devastating 7-round fan volley across a wide cone, tearing through packs of Kiddywidgets and Brood Nests.',
        },
      ],
      passives: [
        {
          name: 'Adamantine Breastplate +1 & Shield +1',
          desc: 'Sturdy Autognome armored plating (AC 23) grants higher starting health and larger HP gains per level.',
        },
        {
          name: 'Steel Defender: K-9',
          desc: 'Faithful mechanical hound built by Wizbang. Equipped with Force-Empowered Rend, Deflect Attack, Repair, and a proper British voice module.',
        },
        {
          name: 'Coppertop Arcane Power Pack',
          desc: 'Repeating Shot keeps Wizbang’s Revolver endlessly loaded; press R with a Ration when safe to recalibrate and restore full HP & power.',
        },
      ],
    },
  },
];

export const ENEMY_MANIFEST = [
  {
    kind: 'skitterwidget',
    label: 'Enemy: Skitterwidget (Medium Construct)',
    path: './assets/sprites/Skitterwidget.png',
    facingOffset: Math.PI / 2,
    drawScale: 1.12,
  },
  {
    kind: 'kiddywidget',
    label: 'Enemy: Kiddywidget (Small Construct)',
    path: './assets/sprites/Kiddywidget.png',
    facingOffset: Math.PI / 2,
    drawScale: 1.04,
  },
];

export const FURNITURE_MANIFEST = [
  // Beds (base frame + 6 blanket overlays + 3 pillows)
  { key: 'bed_base', label: 'Single Bed Frame (1x2)', path: './assets/furniture/Single_Bed_Ashen_B_1x2.png' },
  { key: 'blanket_red', label: 'Bed Blanket (Red)', path: './assets/furniture/Single_Bed_Red_Blanket_B_1x2.png' },
  { key: 'blanket_blue', label: 'Bed Blanket (Blue)', path: './assets/furniture/Single_Bed_Blue_Blanket_B_1x2.png' },
  { key: 'blanket_brown', label: 'Bed Blanket (Brown)', path: './assets/furniture/Single_Bed_Brown_Blanket_B_1x2.png' },
  { key: 'blanket_green', label: 'Bed Blanket (Green)', path: './assets/furniture/Single_Bed_Green_Blanket_B_1x2.png' },
  { key: 'blanket_purple', label: 'Bed Blanket (Purple)', path: './assets/furniture/Single_Bed_Purple_Blanket_B_1x2.png' },
  { key: 'blanket_black', label: 'Bed Blanket (Black)', path: './assets/furniture/Single_Bed_Black_Blanket_B_1x2.png' },
  { key: 'pillow_b', label: 'Bed Pillow White B (1x1)', path: './assets/furniture/Pillow_White_B_1x1.png' },
  { key: 'pillow_c', label: 'Bed Pillow White C (1x1)', path: './assets/furniture/Pillow_White_C_1x1.png' },
  { key: 'pillow_d', label: 'Bed Pillow White D (1x1)', path: './assets/furniture/Pillow_White_D_1x1.png' },

  // Chairs & Pews
  { key: 'chair_b', label: 'Dark Wood Chair B (1x1)', path: './assets/furniture/Chair_Wood_Dark_B_1x1.png' },
  { key: 'chair_d', label: 'Dark Wood Chair D (1x1)', path: './assets/furniture/Chair_Wood_Dark_D_1x1.png' },
  { key: 'chair_e', label: 'Dark Wood Chair E (1x1)', path: './assets/furniture/Chair_Wood_Dark_E_1x1.png' },
  { key: 'chair_fancy', label: 'Fancy Fabric Chair (1x1)', path: './assets/furniture/Fancy_Chair_Fabric_Brown_Wood_Dark_B1_1x1.png' },
  { key: 'pew_2x1', label: 'Dark Wood Pew (2x1)', path: './assets/furniture/Pew_Wood_Dark_A_2x1.png' },

  // Bookcases, Bookshelves & Scroll Shelves
  { key: 'bookcase_4x1', label: 'Dark Bookcase (4x1)', path: './assets/furniture/Bookcase_Wood_Dark_A1_4x1.png' },
  { key: 'bookcase_2x1', label: 'Dark Bookcase (2x1)', path: './assets/furniture/Bookcase_Wood_Dark_B1_2x1.png' },
  { key: 'bookcase_scrolls_4x1', label: 'Scroll Bookcase (4x1)', path: './assets/furniture/Bookcase_Wood_Dark_Scrolls_A1_4x1.png' },
  { key: 'bookcase_scrolls_2x1', label: 'Scroll Bookcase (2x1)', path: './assets/furniture/Bookcase_Wood_Dark_Scrolls_B1_2x1.png' },
  { key: 'bookshelf_4x1', label: 'Double Bookshelf (4x1)', path: './assets/furniture/Bookshelf_Wood_Dark_A1_4x1.png' },
  { key: 'bookshelf_2x1', label: 'Double Bookshelf (2x1)', path: './assets/furniture/Bookshelf_Wood_Dark_B1_2x1.png' },
  { key: 'scroll_shelf_1x1', label: 'Filled Scroll Shelf (1x1)', path: './assets/furniture/Scroll_Shelf_Wood_Ashen_Filled_A2_1x1.png' },
  { key: 'scroll_shelf_2x1', label: 'Filled Scroll Shelf (2x1)', path: './assets/furniture/Scroll_Shelf_Wood_Ashen_Filled_A3_2x1.png' },

  // Desks & Tables
  { key: 'desk_curved_3x2', label: 'Curved Scribe Desk (3x2)', path: './assets/furniture/Desk_Curved_Wood_Dark_A_3x2.png' },
  { key: 'desk_rect_2x1', label: 'Scribe Desk (2x1)', path: './assets/furniture/Desk_Rectangle_Wood_Dark_D1_2x1.png' },
  { key: 'table_fancy_2x2', label: 'Fancy Oak Table (2x2)', path: './assets/furniture/Table_Fancy_Rectangle_Wood_Dark_A1_2x2.png' },
  { key: 'table_rect_2x1', label: 'Work Table (2x1)', path: './assets/furniture/Table_Rectangle_Wood_Dark_F_2x1.png' },
  { key: 'table_broken_2x1', label: 'Broken Table (2x1)', path: './assets/furniture/Table_Rectangle_Broken_Wood_Dark_C1_2x1.png' },

  // Cupboards & Wardrobes
  { key: 'wardrobe_2x1', label: 'Dark Wardrobe (2x1)', path: './assets/furniture/Wardrobe_Wood_Dark_A1_2x1.png' },
  { key: 'cupboard_a_2x1', label: 'Dark Cupboard A (2x1)', path: './assets/furniture/Cupboard_Wood_Dark_A_2x1.png' },
  { key: 'cupboard_a2_2x1', label: 'Dark Cupboard B (2x1)', path: './assets/furniture/Cupboard_Wood_Dark_A2_2x1.png' },

  // Storage: Barrels, Crates, Chests, Sacks
  { key: 'barrel_a', label: 'Dark Barrel A (1x1)', path: './assets/furniture/Barrel_Wood_Dark_A_1x1.png' },
  { key: 'barrel_b', label: 'Dark Barrel B (1x1)', path: './assets/furniture/Barrel_Wood_Dark_B_1x1.png' },
  { key: 'crate_a', label: 'Dark Crate A (1x1)', path: './assets/furniture/Crate_Wood_Dark_A_1x1.png' },
  { key: 'crate_b', label: 'Dark Crate B (1x1)', path: './assets/furniture/Crate_Wood_Dark_B_1x1.png' },
  { key: 'chest_a', label: 'Wood Chest A (1x1)', path: './assets/furniture/Chest_Wood_Dark_A_1x1.png' },
  { key: 'chest_b', label: 'Wood Chest B (1x1)', path: './assets/furniture/Chest_Wood_Dark_B_1x1.png' },
  { key: 'sack_f1', label: 'Supply Sack A (1x1)', path: './assets/furniture/Sack_Tan_F1_1x1.png' },
  { key: 'sack_h1', label: 'Supply Sack B (1x1)', path: './assets/furniture/Sack_Tan_H1_1x1.png' },

  // Rugs, Washing, Rubble & Wall Lighting
  { key: 'rug_red_b1', label: 'Red Library Rug B (3x2)', path: './assets/furniture/Rug_Rectangle_Red_B1_3x2.png' },
  { key: 'rug_red_c1', label: 'Red Library Rug C (3x2)', path: './assets/furniture/Rug_Rectangle_Red_C1_3x2.png' },
  { key: 'basin_1x2', label: 'Stone Wash Basin (1x2)', path: './assets/furniture/Basin_Stone_01_A1_Full_1x2.png' },
  { key: 'washtub_1x1', label: 'Wooden Wash Tub (1x1)', path: './assets/furniture/Wash_Tub_Wood_Dark_A_1x1.png' },
  { key: 'rubble_1x1', label: 'Slate Rubble Pile (1x1)', path: './assets/furniture/Rubble_Pile_Stone_Slate_A1_1x1.png' },
  { key: 'rubble_2x2', label: 'Slate Rubble Pile (2x2)', path: './assets/furniture/Rubble_Pile_Stone_Slate_A10_2x2.png' },
  { key: 'nest_small', label: 'Brood Nest: Small Slate & Wood Pile (2x2)', path: './assets/furniture/Rubble_Pile_Stone_Slate_Wood_Ashen_A12_2x2.png' },
  { key: 'nest_medium', label: 'Brood Nest: Medium Slate & Wood Pile (2x2)', path: './assets/furniture/Rubble_Pile_Stone_Slate_Wood_Ashen_A14_2x2.png' },
  { key: 'nest_large', label: 'Brood Nest: Large Slate & Wood Pile (3x2)', path: './assets/furniture/Rubble_Pile_Stone_Slate_Wood_Ashen_A15_3x2.png' },
  { key: 'wall_torch', label: 'Lit Wall Torch (1x1)', path: './assets/furniture/Wall_Torch_01_A_Lit_1x1.png' },
  { key: 'wall_sconce', label: 'Lit Wall Sconce (1x1)', path: './assets/furniture/Sconce_Orange_A_Lit_1x1.png' },
];

export const VFX_MANIFEST = [
  { key: 'wither_bloom', label: 'Spell VFX: Wither & Bloom (Dark Purple Tendrils)', path: './assets/vfx/wither_bloom_sheet.png', cols: 4, rows: 4, frames: 16 },
  { key: 'mind_sliver', label: 'Spell VFX: Mind Sliver (Purple Lance)', path: './assets/vfx/mind_sliver_sheet.png', cols: 4, rows: 3, frames: 12 },
  { key: 'misty_step', label: 'Spell VFX: Misty Step (Dark Purple Smoke)', path: './assets/vfx/misty_step_sheet.png', cols: 4, rows: 4, frames: 16 },
  { key: 'shield_ward', label: 'Spell VFX: Arcane Shield (Purple Barrier)', path: './assets/vfx/shield_ward_sheet.png', cols: 4, rows: 4, frames: 16 },
  { key: 'telekinetic_shove', label: 'Spell VFX: Telekinetic Shove (Purple Wave)', path: './assets/vfx/telekinetic_shove_sheet.png', cols: 4, rows: 3, frames: 12 },
  { key: 'enervation_beam', label: 'Spell VFX: Enervation Tether (Dark Purple Bolt)', path: './assets/vfx/enervation_beam_sheet.png', cols: 3, rows: 4, frames: 12 },
  { key: 'skitter_lightning', label: 'Enemy VFX: Skitterwidget Lightning Tail', path: './assets/vfx/skitter_lightning_sheet.png', cols: 2, rows: 4, frames: 8 },
];

export const ITEM_MANIFEST = [
  { key: 'gold_small', label: 'Loot: Small Gold Coins', path: './assets/items/Coin_Pile_Gold_A11_1x1.png', crop: { x: 72, y: 72, w: 56, h: 56 } },
  { key: 'gold_med', label: 'Loot: Medium Gold Pile', path: './assets/items/Coin_Pile_Gold_A13_1x1.png', crop: { x: 72, y: 68, w: 60, h: 60 } },
  { key: 'gold_large', label: 'Loot: Large Gold Hoard', path: './assets/items/Coin_Pile_Gold_A14_1x1.png', crop: { x: 72, y: 68, w: 68, h: 68 } },
  { key: 'ration', label: 'Loot: Travel Rations Pack', path: './assets/items/Food_Ration_Cloth_White_F_1x1.png', crop: { x: 64, y: 60, w: 74, h: 82 } },
  { key: 'hp_potion', label: 'Loot: Red Health Potion Bottle', path: './assets/items/Glassware_Red_Potion_Bottle_D_1x1.png', crop: { x: 66, y: 60, w: 68, h: 72 } },
  { key: 'mp_potion', label: 'Loot: Blue Mana Potion Bottle', path: './assets/items/Glassware_Blue_Potion_Bottle_D_1x1.png', crop: { x: 66, y: 60, w: 68, h: 72 } },
  { key: 'book_black', label: 'Lost Volume: Black Leather', path: './assets/items/Book_A_Black_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_blue', label: 'Lost Volume: Sapphire Binding', path: './assets/items/Book_A_Blue_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_brown', label: 'Lost Volume: Aged Calfskin', path: './assets/items/Book_A_Brown_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_green', label: 'Lost Volume: Emerald Folio', path: './assets/items/Book_A_Green_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_purple', label: 'Lost Volume: Amethyst Codex', path: './assets/items/Book_A_Purple_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_red', label: 'Lost Volume: Crimson Volume', path: './assets/items/Book_A_Red_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
  { key: 'book_yellow', label: 'Lost Volume: Ochre Binding', path: './assets/items/Book_A_Yellow_1x1.png', crop: { x: 56, y: 56, w: 88, h: 88 } },
];

export const NPC_MANIFEST = [
  {
    kind: 'modron',
    label: 'NPC: Monodrone-417 (Candlekeep Quartermaster)',
    path: './assets/sprites/Modron_Merchant-Token.png',
    crop: { x: 0, y: 0, w: 400, h: 400 },
    facingOffset: Math.PI / 2,
    drawScale: 0.96,
  },
  {
    kind: 'orrin',
    label: 'NPC: Avowed Adjutant Orrin Glass (Priest of Deneir)',
    path: './assets/sprites/Orrin_Glass-Token.png',
    crop: { x: 200, y: 240, w: 800, h: 800 },
    facingOffset: Math.PI / 2,
    drawScale: 0.94,
  },
  {
    kind: 'k9',
    label: 'Companion: K-9 (Steel Defender)',
    path: './assets/sprites/K9-Token.png',
    crop: { x: 52, y: 144, w: 1840, h: 1840 },
    facingOffset: -Math.PI / 2,
    drawScale: 1.48,
  },
  {
    kind: 'ash',
    label: 'Familiar: Ash — Walking (Find Familiar Cat)',
    path: './assets/sprites/Ash-Walk-Token.webp',
    crop: { x: 0, y: 0, w: 320, h: 320 },
    facingOffset: Math.PI / 2,
    drawScale: 1.04,
  },
  {
    kind: 'ash_sit',
    label: 'Familiar: Ash — Sitting (Find Familiar Cat)',
    path: './assets/sprites/Ash-Token.webp',
    crop: { x: 0, y: 0, w: 230, h: 230 },
    facingOffset: Math.PI / 2,
    drawScale: 0.68,
  },
];

export const PORTRAIT_MANIFEST = [
  { key: 'aivenmore', label: 'Portrait: Great Reader A’lai Aivenmore', path: './assets/portraits/Alai_Aivenmore.png', flipForLeft: false, flipForRight: true, opaqueBg: true },
  { key: 'orrin', label: 'Portrait: Avowed Adjutant Orrin Glass', path: './assets/portraits/Orrin_Glass.png', flipForLeft: false, flipForRight: true, opaqueBg: false },
  { key: 'modron', label: 'Portrait: Monodrone-417 (Quartermaster)', path: './assets/portraits/Modron_Merchant.png', flipForLeft: false, flipForRight: true, opaqueBg: false },
  { key: 'k9', label: 'Portrait: K-9 (Steel Defender)', path: './assets/portraits/K9_Chat.png', flipForLeft: true, flipForRight: false, opaqueBg: false },
  { key: 'corval', label: 'Portrait: Corval Shaedmokker', path: './assets/portraits/Corval_Chat.png', flipForLeft: true, flipForRight: false, opaqueBg: false },
  { key: 'wizbang', label: 'Portrait: Wizbang', path: './assets/portraits/Wizbang_Chat.png', flipForLeft: false, flipForRight: true, opaqueBg: false },
];

export function getHeroSpec(heroId) {
  return HERO_MANIFEST.find((h) => h.id === heroId) || HERO_MANIFEST[0];
}

export function getEnemySpriteSpec(kind) {
  return ENEMY_MANIFEST.find((e) => e.kind === kind) || ENEMY_MANIFEST[0];
}

export function getNpcSpriteSpec(kind) {
  return NPC_MANIFEST.find((n) => n.kind === kind) || NPC_MANIFEST[0];
}

export function getPortraitSpec(key) {
  return PORTRAIT_MANIFEST.find((p) => p.key === key) || PORTRAIT_MANIFEST[0];
}
