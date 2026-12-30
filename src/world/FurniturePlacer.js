import { TILE } from './TileTypes.js';

const HALF_PI = Math.PI / 2;
const BLANKET_KEYS = [
  'blanket_red',
  'blanket_blue',
  'blanket_brown',
  'blanket_green',
  'blanket_purple',
  'blanket_black',
];
const PILLOW_KEYS = ['pillow_b', 'pillow_c', 'pillow_d'];
const WOOD_CHAIRS = ['chair_b', 'chair_d', 'chair_e'];
const FABRIC_BENCHES = ['bench_blue_2x1', 'bench_green_2x1', 'bench_purple_2x1', 'bench_red_2x1'];
const SCHOOL_DESKS = ['school_desk_a1', 'school_desk_a2', 'school_desk_a3'];
const SCHOOL_SEATS = ['school_seat_a1', 'school_seat_a2', 'school_seat_a3'];
const WINE_RACKS = ['wine_rack_a_2x1', 'wine_rack_b_2x1', 'wine_rack_c_2x1'];
const STEP_LADDERS = ['step_ladder_b1', 'step_ladder_c1'];
const BOOK_CLAMPS = ['book_clamp_a1', 'book_clamp_a2'];
const CLUTTER_TRAYS = ['clutter_board_a8', 'clutter_board_a13'];
const VAULT_CHESTS = ['treasure_chest_closed', 'treasure_chest_gold', 'treasure_chest_copper', 'treasure_chest_empty'];
const ALTAR_BASES = ['altar_slate_b_2x1', 'altar_slate_c_2x1', 'altar_slate_f_2x1'];
const ALTAR_RUNNERS = [
  'altar_runner_red',
  'altar_runner_blue',
  'altar_runner_green',
  'altar_runner_yellow',
  'altar_runner_black',
];
const RELIGIOUS_OPEN_BOOKS = [
  'book_open_yellow',
  'book_open_brown',
  'book_open_black_1',
  'book_open_black_2',
];
const ICONIC_STUDY_TOMES = [
  'tome_spell_b_blue',
  'tome_spell_c_purple',
  'tome_spell_d_blue',
  'tome_spell_e_blue',
  'book_unique_a1',
  'book_unique_f1',
  'tome_clear_thought',
  'tome_leadership',
  'tome_understanding',
  'manual_bodily_health',
  'manual_gainful_exercise',
];
const GOLEM_MANUALS = [
  'manual_golems_clay',
  'manual_golems_flesh',
  'manual_golems_iron',
  'manual_golems_stone',
];
const CANDLE_HOLDERS = ['candle_holder_fancy', 'candle_holder_large', 'candle_holder_med'];
const ALTAR_CANDLES = ['candle_white_large', 'candle_white_med', 'candle_white_small', 'candle_white_e'];
const SCATTERED_BOOKS = ['books_scattered_a_2x2', 'books_scattered_b_2x2', 'books_scattered_c_2x2'];

const DEITY_RUNNER_MAP = {
  oghma: 'altar_runner_red',
  gond: 'altar_runner_red',
  deneir: 'altar_runner_blue',
  mystra: 'altar_runner_blue',
  milil: 'altar_runner_green',
  waukeen: 'altar_runner_yellow',
  savras: 'altar_runner_yellow',
};

const RECT_RUGS_WARM = ['rug_red_b1', 'rug_red_c1', 'rug_rect_red_a1', 'rug_rect_purple_a1'];
const RECT_RUGS_STUDY = ['rug_rect_blue_a1', 'rug_rect_green_a1', 'rug_rect_purple_a1', 'rug_rect_red_a1', 'rug_red_b1'];
const CIRCLE_RUGS = ['rug_circle_red_b1', 'rug_circle_blue_a1', 'rug_circle_green_a1', 'rug_circle_purple_b1'];

export const CANDLEKEEP_DEITIES = [
  {
    id: 'oghma',
    key: 'deity_oghma',
    name: 'Oghma',
    title: 'God of Knowledge',
    rugKey: 'rug_circle_red_b1',
    accent: '#f0d494',
    blessingDesc: '+45 XP & reveals nearby unexplored chambers on your automap',
  },
  {
    id: 'deneir',
    key: 'deity_deneir',
    name: 'Deneir',
    title: 'God of Writing & Literacy',
    rugKey: 'rug_circle_blue_a1',
    accent: '#9ad4ff',
    blessingDesc: 'Restores +35% MP & grants +15 Avowed Renown',
  },
  {
    id: 'gond',
    key: 'deity_gond',
    name: 'Gond',
    title: 'God of Craft & Artifice',
    rugKey: 'rug_circle_red_b1',
    accent: '#f4b068',
    blessingDesc: 'Resets all ability cooldowns & grants +24 Temp HP',
  },
  {
    id: 'milil',
    key: 'deity_milil',
    name: 'Milil',
    title: 'God of Poetry & Song',
    rugKey: 'rug_circle_green_a1',
    accent: '#a2f2b4',
    blessingDesc: 'Restores +30% HP & +30% MP in a resonant chord',
  },
  {
    id: 'mystra',
    key: 'deity_mystra',
    name: 'Mystra',
    title: 'Goddess of Magic',
    rugKey: 'rug_circle_purple_b1',
    accent: '#c89aff',
    blessingDesc: 'Restores +50% MP & +2 Sorcery Points / +1 Wild Shape',
  },
  {
    id: 'waukeen',
    key: 'deity_waukeen',
    name: 'Waukeen',
    title: 'Goddess of Trade',
    rugKey: 'rug_circle_green_a1',
    accent: '#ffe27a',
    blessingDesc: 'Bestows a lucky merchant return (+45 Gold & +1 Potion or Ration)',
  },
  {
    id: 'savras',
    key: 'deity_savras',
    name: 'Savras',
    title: 'God of Divination & Fate',
    rugKey: 'rug_circle_purple_b1',
    accent: '#d6b6ff',
    blessingDesc: 'Reveals every Lost Volume & locked vault on this floor (+20 Temp HP)',
    rare: true,
  },
];

const MEMORIAL_PLAQUES = [
  '“Here stood the scribes of Oghma who copied Alaundo’s verses by tallow-light, lest a single syllable perish.”',
  '“Dedicated to Deneir, Lord of All Glyphs and Images — may every inkpot stay full and every ledger stay true.”',
  '“By Gond’s wheel and caliper were these vault doors balanced; no rust shall claim what craft preserves.”',
  '“Milil’s Choir once sang these lower stacks to quiet the echoes before the Emerald Door was ever hung.”',
  '“Mystra’s Weave binds the fire-wards of Candlekeep: no flame larger than a candle shall endure within these walls.”',
  '“Alaundo foresaw towers taking flight to the stars—yet the Avowed laughed until the Barn Door trembled.”',
];

/**
 * Exact nudge distances (in tiles) to push wall-backed furniture flush against
 * the slate wall masonry (which stops 0.21 tiles inside the wall tile) based
 * on each sprite's transparent top/back margin.
 */
const WALL_FLUSH_NUDGE = {
  bed_base: 0.37,
  altar_slate_b_2x1: 0.24,
  altar_slate_c_2x1: 0.24,
  altar_slate_f_2x1: 0.24,
  bookcase_4x1: 0.42,
  bookcase_j_3x1: 0.40,
  bookcase_2x1: 0.42,
  bookcase_b_2x1: 0.42,
  bookcase_corner_a1: 0.36,
  bookcase_corner_b1: 0.36,
  bookcase_end_a1: 0.36,
  bookcase_scrolls_4x1: 0.40,
  bookcase_scrolls_2x1: 0.40,
  bookshelf_4x1: 0.30,
  bookshelf_2x1: 0.30,
  scroll_shelf_2x1: 0.31,
  scroll_shelf_1x1: 0.31,
  book_stand: 0.36,
  book_clamp_a1: 0.35,
  book_clamp_a2: 0.35,
  step_ladder_b1: 0.36,
  step_ladder_c1: 0.36,
  library_rolling_stairs: 0.28,
  paper_rolls_box: 0.32,
  blackboard_3x1: 0.40,
  school_desk_a1: 0.32,
  school_desk_a2: 0.32,
  school_desk_a3: 0.32,
  school_seat_a1: 0.32,
  school_seat_a2: 0.32,
  school_seat_a3: 0.32,
  bench_blue_2x1: 0.34,
  bench_green_2x1: 0.34,
  bench_purple_2x1: 0.34,
  bench_red_2x1: 0.34,
  easel_2x1: 0.30,
  wine_rack_a_2x1: 0.42,
  wine_rack_b_2x1: 0.42,
  wine_rack_c_2x1: 0.42,
  toilet_b: 0.42,
  toilet_d: 0.42,
  treasure_chest_closed: 0.38,
  treasure_chest_copper: 0.38,
  treasure_chest_gold: 0.38,
  treasure_chest_empty: 0.38,
  wardrobe_2x1: 0.34,
  cupboard_a_2x1: 0.43,
  cupboard_a2_2x1: 0.43,
  pew_2x1: 0.43,
  basin_1x2: 0.34,
  chest_a: 0.38,
  chest_b: 0.38,
  crate_a: 0.34,
  crate_b: 0.34,
  barrel_a: 0.26,
  barrel_b: 0.26,
  washtub_1x1: 0.26,
  sack_f1: 0.25,
  sack_h1: 0.25,
  rubble_1x1: 0.22,
  rubble_2x2: 0.20,
  chair_b: 0.32,
  chair_d: 0.32,
  chair_e: 0.32,
  chair_fancy: 0.32,
  statue_bowl: 0.14,
  statue_hands_cupped: 0.14,
  statue_hands_out: 0.14,
  statue_lantern: 0.14,
  statue_pointing_a: 0.10,
  statue_pointing_b: 0.10,
  statue_praying: 0.14,
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getFlushNudge(key) {
  return WALL_FLUSH_NUDGE[key] ?? 0.28;
}

function touchesProtectedTile(map, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = map.getTile(x + dx, y + dy);
      if (
        t === TILE.DOOR_CLOSED ||
        t === TILE.DOOR_OPEN ||
        t === TILE.STAIRS_UP ||
        t === TILE.STAIRS_DOWN
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Ensures placing a solid footprint inside a room leaves every remaining
 * TILE.FLOOR cell inside the room 4-connected (no trapped pockets for
 * enemies, loot, or the player).
 */
function keepsRoomConnected(map, room, fx, fy, fw, fh) {
  const rw = room.w;
  const rh = room.h;
  const totalCells = rw * rh;
  const blocked = new Uint8Array(totalCells);
  let floorCount = 0;
  let startIdx = -1;

  for (let ry = 0; ry < rh; ry++) {
    const wy = room.y + ry;
    for (let rx = 0; rx < rw; rx++) {
      const wx = room.x + rx;
      const lIdx = ry * rw + rx;
      const inFootprint = wx >= fx && wx < fx + fw && wy >= fy && wy < fy + fh;
      if (inFootprint || map.getTile(wx, wy) !== TILE.FLOOR) {
        blocked[lIdx] = 1;
      } else {
        floorCount++;
        if (startIdx === -1) startIdx = lIdx;
      }
    }
  }

  if (floorCount <= 1) return floorCount === 1;

  const visited = new Uint8Array(totalCells);
  const queue = [startIdx];
  visited[startIdx] = 1;
  let seen = 1;
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % rw;
    const cy = (cur - cx) / rw;

    if (cx > 0) {
      const n = cur - 1;
      if (!blocked[n] && !visited[n]) { visited[n] = 1; seen++; queue.push(n); }
    }
    if (cx + 1 < rw) {
      const n = cur + 1;
      if (!blocked[n] && !visited[n]) { visited[n] = 1; seen++; queue.push(n); }
    }
    if (cy > 0) {
      const n = cur - rw;
      if (!blocked[n] && !visited[n]) { visited[n] = 1; seen++; queue.push(n); }
    }
    if (cy + 1 < rh) {
      const n = cur + rw;
      if (!blocked[n] && !visited[n]) { visited[n] = 1; seen++; queue.push(n); }
    }
  }

  return seen === floorCount;
}

/**
 * Checks whether a solid furniture piece fits cleanly inside a room on pure
 * TILE.FLOOR cells without blocking doorways, transitions, spawn points, or
 * isolating any interior pocket.
 */
function canPlaceSolid(map, room, x, y, w, h, blockedCoords) {
  if (x < room.x || y < room.y || x + w > room.x + room.w || y + h > room.y + room.h) {
    return false;
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (map.getTile(tx, ty) !== TILE.FLOOR) return false;
      if (touchesProtectedTile(map, tx, ty)) return false;
      if (blockedCoords.has(`${tx},${ty}`)) return false;
    }
  }
  return keepsRoomConnected(map, room, x, y, w, h);
}

function rotateLocalBox(localBox, cx, cy, rot) {
  const cos = Math.cos(rot || 0);
  const sin = Math.sin(rot || 0);
  const corners = [
    [localBox.minX, localBox.minY],
    [localBox.maxX, localBox.minY],
    [localBox.minX, localBox.maxY],
    [localBox.maxX, localBox.maxY],
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [lx, ly] of corners) {
    const wx = cx + lx * cos - ly * sin;
    const wy = cy + lx * sin + ly * cos;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
  }
  return { minX, maxX, minY, maxY };
}

function computeFurnitureHitboxes(key, x, y, w, h, rot, offsetX, offsetY) {
  // Curved 3x2 scribe desk: decompose into 3 tight wood segments matching the U-shaped art
  // so characters walk cleanly around the wings, outside margins, and inside the front alcove.
  if (key === 'desk_curved_3x2') {
    const cx = x + w / 2 + offsetX;
    const cy = y + h / 2 + offsetY;
    // Local coordinates centered on the 3x2 desk (width -1.5..+1.5, height -1.0..+1.0)
    const localSegments = [
      { minX: -1.08, maxX: -0.60, minY: -0.48, maxY: 0.12 }, // Left wing
      { minX: 0.60, maxX: 1.08, minY: -0.48, maxY: 0.12 },  // Right wing
      { minX: -0.78, maxX: 0.78, minY: 0.04, maxY: 0.46 },  // Curved center bridge
    ];
    return localSegments.map((seg) => rotateLocalBox(seg, cx, cy, rot));
  }

  // L-shaped 2x2 filled scholar's corner desk: 2 tight segments leaving the inner corner alcove open!
  if (key === 'table_desk_filled_2x2') {
    const cx = x + w / 2 + offsetX;
    const cy = y + h / 2 + offsetY;
    const localSegments = [
      { minX: -0.92, maxX: 0.92, minY: -0.92, maxY: -0.18 }, // Top (North) desk wing
      { minX: -0.92, maxX: -0.16, minY: -0.22, maxY: 0.92 }, // Left (West) desk wing
    ];
    return localSegments.map((seg) => rotateLocalBox(seg, cx, cy, rot));
  }

  let padX = 0.18;
  let padY = 0.18;
  if (key === 'desk_rect_2x1') {
    // Tight inset matching the actual wooden desk top (44..351 of 400px, 19..181 of 200px)
    if (w >= h) {
      padX = 0.30;
      padY = 0.24;
    } else {
      padX = 0.24;
      padY = 0.30;
    }
  } else if (key === 'table_round_filled_2x2') {
    padX = 0.36;
    padY = 0.36;
  } else if (key === 'table_rect_filled_2x2') {
    padX = 0.24;
    padY = 0.40;
  } else if (key === 'table_round_arr_2x2' || key === 'table_rect_arr_2x2') {
    padX = 0.22;
    padY = 0.22;
  } else if (key === 'library_rolling_stairs') {
    padX = 0.08;
    padY = 0.12;
  } else if (key.startsWith('chair_') || key.startsWith('school_seat_')) {
    padX = 0.28;
    padY = 0.28;
  } else if (key.startsWith('school_desk_')) {
    padX = 0.20;
    padY = 0.24;
  } else if (
    key.startsWith('barrel_') ||
    key.startsWith('crate_') ||
    key.startsWith('chest_') ||
    key.startsWith('treasure_chest_') ||
    key.startsWith('sack_') ||
    key.startsWith('book_clamp_') ||
    key.startsWith('step_ladder_') ||
    key.startsWith('toilet_') ||
    key === 'book_stand' ||
    key === 'paper_rolls_box' ||
    key === 'washtub_1x1' ||
    key === 'rubble_1x1' ||
    key === 'scroll_shelf_1x1'
  ) {
    padX = 0.25;
    padY = 0.25;
  } else if (
    key.startsWith('bookcase') ||
    key.startsWith('bookshelf') ||
    key.startsWith('scroll_shelf') ||
    key.startsWith('wardrobe') ||
    key.startsWith('cupboard') ||
    key.startsWith('bench_') ||
    key.startsWith('wine_rack_') ||
    key === 'blackboard_3x1' ||
    key === 'easel_2x1' ||
    key === 'pew_2x1' ||
    key === 'basin_1x2'
  ) {
    // Tighter depth along the thin axis, moderate inset along the long axis
    if (w > h) {
      padX = 0.14;
      padY = 0.25;
    } else {
      padX = 0.25;
      padY = 0.14;
    }
  } else if (key.startsWith('table_') || key === 'bed_base' || key === 'rubble_2x2') {
    padX = 0.20;
    padY = 0.20;
  }

  const minX = x + offsetX + padX;
  const maxX = x + w + offsetX - padX;
  const minY = y + offsetY + padY;
  const maxY = y + h + offsetY - padY;
  return [
    {
      minX: Math.min(minX, (minX + maxX) / 2 - 0.12),
      maxX: Math.max(maxX, (minX + maxX) / 2 + 0.12),
      minY: Math.min(minY, (minY + maxY) / 2 - 0.12),
      maxY: Math.max(maxY, (minY + maxY) / 2 + 0.12),
    },
  ];
}

function unionHitboxes(boxes) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    if (b.minX < minX) minX = b.minX;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, maxX, minY, maxY };
}

function placeSolid(map, room, key, x, y, w, h, rot, blockedCoords, extra = {}) {
  if (!canPlaceSolid(map, room, x, y, w, h, blockedCoords)) return false;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      map.setTile(x + dx, y + dy, TILE.FURNITURE);
    }
  }
  const offsetX = extra.offsetX || 0;
  const offsetY = extra.offsetY || 0;
  const hitboxes = computeFurnitureHitboxes(key, x, y, w, h, rot, offsetX, offsetY);
  const item = {
    key,
    x,
    y,
    w,
    h,
    rot,
    offsetX,
    offsetY,
    drawScaleX: extra.drawScaleX || 1,
    drawScaleY: extra.drawScaleY || 1,
    hitbox: unionHitboxes(hitboxes),
    hitboxes,
    layer: extra.layer || 'prop',
    solid: true,
    bedSpec: extra.bedSpec || null,
    altarSpec: extra.altarSpec || null,
  };
  map.furniture.push(item);
  return item;
}

function placeRug(map, room, key, x, y, w, h, rot, extra = {}) {
  if (x < room.x || y < room.y || x + w > room.x + room.w || y + h > room.y + room.h) {
    return false;
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const t = map.getTile(x + dx, y + dy);
      if (t !== TILE.FLOOR && t !== TILE.FURNITURE) return false;
    }
  }
  const rug = {
    key,
    x,
    y,
    w,
    h,
    rot,
    offsetX: extra.offsetX || 0,
    offsetY: extra.offsetY || 0,
    drawScaleX: extra.drawScaleX || 1,
    drawScaleY: extra.drawScaleY || 1,
    layer: 'rug',
    solid: false,
    deityKey: extra.deityKey || null,
    deityAccent: extra.deityAccent || null,
    isFloorInlay: Boolean(extra.isFloorInlay),
  };
  map.furniture.push(rug);
  return rug;
}

/**
 * Places a zero-collision small writing tray, iconic D&D tome, candle, or jewel box
 * directly atop a plain desk or table without adding any floor clutter or collision.
 */
function placeTabletopAccent(map, key, centerX, centerY, rot = 0, scale = 0.56, withCandleFlame = false) {
  const accent = {
    key,
    x: centerX - 0.5,
    y: centerY - 0.5,
    w: 1,
    h: 1,
    rot,
    offsetX: 0,
    offsetY: 0,
    drawScaleX: scale,
    drawScaleY: scale,
    layer: 'tabletop',
    solid: false,
    hitbox: null,
    hitboxes: [],
  };
  map.furniture.push(accent);
  if (withCandleFlame && Array.isArray(map.candleLights)) {
    map.candleLights.push({ x: centerX, y: centerY, phase: Math.random() * Math.PI * 2 });
  }
  return accent;
}

/**
 * Places a 2x1 sacred Candlekeep slate stone altar draped with a silk runner,
 * a wooden book cradle holding an open religious tome, and flanking lit candles.
 */
function placeSacredAltar(map, room, blockedCoords, depth, deityId = null) {
  const altarKey = pick(ALTAR_BASES);
  const runnerKey =
    (deityId && DEITY_RUNNER_MAP[deityId]) ||
    (depth >= 4 ? 'altar_runner_black' : pick(ALTAR_RUNNERS));
  const useOpenScripture = Math.random() < 0.78;
  const altarSpec = {
    runnerKey,
    holderKey: useOpenScripture ? 'book_holder' : null,
    bookKey: useOpenScripture ? pick(RELIGIOUS_OPEN_BOOKS) : pick(['tome_spell_c_purple', 'tome_understanding', 'book_unique_a1']),
    candleHolderKey: pick(CANDLE_HOLDERS),
    candleKey: pick(ALTAR_CANDLES),
  };

  const startOffset = Math.max(0, Math.floor((room.w - 2) / 2));
  const placed =
    tryPlaceAlongNorthWall(map, room, altarKey, 2, 1, blockedCoords, startOffset, { altarSpec }) ||
    tryPlaceAlongNorthWall(map, room, altarKey, 2, 1, blockedCoords, 0, { altarSpec }) ||
    tryPlaceAlongWestWall(map, room, altarKey, 2, 1, blockedCoords, { altarSpec }) ||
    tryPlaceAlongEastWall(map, room, altarKey, 2, 1, blockedCoords, { altarSpec });

  if (!placed) return null;

  // Register live flickering candle flame lights at the two flanking candle spots on the altar
  const altarItem = map.furniture[map.furniture.length - 1];
  if (altarItem && altarItem.altarSpec && Array.isArray(map.candleLights)) {
    const cx = altarItem.x + altarItem.w * 0.5 + (altarItem.offsetX || 0);
    const cy = altarItem.y + altarItem.h * 0.5 + (altarItem.offsetY || 0);
    const cos = Math.cos(altarItem.rot || 0);
    const sin = Math.sin(altarItem.rot || 0);
    const localOffsets = [
      [-0.66, -0.04],
      [0.66, -0.04],
    ];
    for (const [lx, ly] of localOffsets) {
      map.candleLights.push({
        x: cx + lx * cos - ly * sin,
        y: cy + lx * sin + ly * cos,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  return altarItem;
}

/**
 * Wall-mounted & corner decor specifications — ALWAYS zero-collision (`solid: false`,
 * never sets TILE.FURNITURE), baked after walls so mirrors, mounted trophies,
 * leaned paintings, ladders, letter racks, and brooms sit naturally against masonry.
 */
const WALL_DECOR_SPECS = {
  mirror_clean: { span: 1, wallPull: 0.52, scaleX: 0.78, scaleY: 0.78 },
  mirror_broken: { span: 1, wallPull: 0.52, scaleX: 0.78, scaleY: 0.78 },
  trophy_wolf: { span: 1, wallPull: 0.69, scaleX: 0.92, scaleY: 0.92 },
  trophy_reindeer: { span: 2, wallPull: 0.24, scaleX: 0.90, scaleY: 1.80 },
  painting_leaned_1x1: { span: 1, wallPull: 0.64, scaleX: 0.88, scaleY: 0.88 },
  painting_leaned_2x1: { span: 2, wallPull: 0.64, scaleX: 0.92, scaleY: 0.92 },
  ladder_leaned: { span: 1, wallPull: 0.47, scaleX: 0.86, scaleY: 0.86 },
  letter_rack: { span: 1, wallPull: 0.65, scaleX: 0.74, scaleY: 0.74 },
  broom_a2: { span: 1, wallPull: 0.56, scaleX: 0.82, scaleY: 0.82, preferCorner: true },
  broom_b1: { span: 1, wallPull: 0.61, scaleX: 0.78, scaleY: 0.78, spriteH: 2, preferCorner: true },
};

/**
 * Mounts a zero-collision wall or corner decor accent onto a bare interior wall
 * segment (never overlapping doors, tall wall furniture, or existing wall decor).
 */
function tryMountWallDecor(map, room, key, usedWallCoords, preferredSides = ['N', 'W', 'E', 'S']) {
  const spec = WALL_DECOR_SPECS[key];
  if (!spec) return null;
  const span = spec.span || 1;
  const spriteH = spec.spriteH || 1;

  const isWallSpotFree = (wx, wy, fx, fy) => {
    if (map.getTile(wx, wy) !== TILE.WALL) return false;
    if (map.getTile(fx, fy) !== TILE.FLOOR) return false;
    if (touchesProtectedTile(map, fx, fy)) return false;
    // Ensure a 1-tile breathing gap from other wall decor so walls stay tasteful
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (usedWallCoords.has(`${wx + dx},${wy + dy}`)) return false;
      }
    }
    return true;
  };

  for (const side of preferredSides) {
    const candidates = [];
    if (side === 'N' || side === 'S') {
      const fy = side === 'N' ? room.y : room.y + room.h - 1;
      const wy = side === 'N' ? room.y - 1 : room.y + room.h;
      const xStart = room.x;
      const xEnd = room.x + room.w - span;
      for (let fx = xStart; fx <= xEnd; fx++) {
        let ok = true;
        for (let s = 0; s < span; s++) {
          if (!isWallSpotFree(fx + s, wy, fx + s, fy)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const distCenter = Math.abs(fx + span / 2 - (room.x + room.w / 2));
        const isCorner = fx === xStart || fx === xEnd;
        const score = spec.preferCorner ? (isCorner ? -3 : 1) + Math.random() : distCenter + Math.random() * 0.6;
        candidates.push({ fx, fy, wy, side, score });
      }
    } else {
      const fx = side === 'W' ? room.x : room.x + room.w - 1;
      const wx = side === 'W' ? room.x - 1 : room.x + room.w;
      const yStart = room.y;
      const yEnd = room.y + room.h - span;
      for (let fy = yStart; fy <= yEnd; fy++) {
        let ok = true;
        for (let s = 0; s < span; s++) {
          if (!isWallSpotFree(wx, fy + s, fx, fy + s)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const distCenter = Math.abs(fy + span / 2 - (room.y + room.h / 2));
        const isCorner = fy === yStart || fy === yEnd;
        const score = spec.preferCorner ? (isCorner ? -3 : 1) + Math.random() : distCenter + Math.random() * 0.6;
        candidates.push({ fx, fy, wx, side, score });
      }
    }

    if (candidates.length === 0) continue;
    candidates.sort((a, b) => a.score - b.score);
    const chosen = candidates[0];

    let rot = 0;
    let offsetX = 0;
    let offsetY = 0;
    let w = span;
    let h = spriteH;
    const wallTiles = [];

    if (side === 'N') {
      rot = 0;
      offsetY = -spec.wallPull;
      for (let s = 0; s < span; s++) wallTiles.push([chosen.fx + s, chosen.wy]);
    } else if (side === 'S') {
      rot = Math.PI;
      offsetY = spec.wallPull;
      for (let s = 0; s < span; s++) wallTiles.push([chosen.fx + s, chosen.wy]);
    } else if (side === 'W') {
      rot = -HALF_PI;
      offsetX = -spec.wallPull;
      w = spriteH;
      h = span;
      for (let s = 0; s < span; s++) wallTiles.push([chosen.wx, chosen.fy + s]);
    } else {
      rot = HALF_PI;
      offsetX = spec.wallPull;
      w = spriteH;
      h = span;
      for (let s = 0; s < span; s++) wallTiles.push([chosen.wx, chosen.fy + s]);
    }

    // For 1x2 resting broom on South/East walls, anchor inside the room tile cleanly
    let itemX = chosen.fx;
    let itemY = chosen.fy;
    if (spriteH === 2) {
      if (side === 'S') itemY = chosen.fy - 1;
      if (side === 'E') itemX = chosen.fx - 1;
      if (
        itemX < room.x ||
        itemY < room.y ||
        itemX + w > room.x + room.w ||
        itemY + h > room.y + room.h
      ) {
        continue;
      }
    }

    for (const [wtX, wtY] of wallTiles) {
      usedWallCoords.add(`${wtX},${wtY}`);
    }

    const decor = {
      key,
      x: itemX,
      y: itemY,
      w,
      h,
      rot,
      offsetX,
      offsetY,
      drawScaleX: spec.scaleX,
      drawScaleY: spec.scaleY,
      layer: 'wall_decor',
      solid: false,
      hitbox: null,
      hitboxes: [],
      wallTiles,
    };
    map.furniture.push(decor);
    return decor;
  }
  return null;
}

/**
 * Places the 2x2 L-shaped filled scholar's desk flush into an available corner
 * of a study/scriptorium, oriented so both flat backs hug the stone walls.
 */
function tryPlaceCornerScholarDesk(map, room, blockedCoords) {
  const corners = [
    { x: room.x, y: room.y, rot: 0, ox: -0.15, oy: -0.15 }, // NW corner
    { x: room.x + room.w - 2, y: room.y, rot: HALF_PI, ox: 0.15, oy: -0.15 }, // NE corner
    { x: room.x, y: room.y + room.h - 2, rot: -HALF_PI, ox: -0.15, oy: 0.15 }, // SW corner
    { x: room.x + room.w - 2, y: room.y + room.h - 2, rot: Math.PI, ox: 0.15, oy: 0.15 }, // SE corner
  ];
  for (let i = corners.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [corners[i], corners[j]] = [corners[j], corners[i]];
  }
  for (const c of corners) {
    const item = placeSolid(map, room, 'table_desk_filled_2x2', c.x, c.y, 2, 2, c.rot, blockedCoords, {
      offsetX: c.ox,
      offsetY: c.oy,
    });
    if (item) return item;
  }
  return null;
}

function makeBedSpec(depth) {
  const blanketKey = depth >= 3
    ? pick(['blanket_brown', 'blanket_black', 'blanket_blue'])
    : pick(BLANKET_KEYS);
  return {
    blanketKey,
    pillowKey: pick(PILLOW_KEYS),
    flipBlanket: Math.random() < 0.5,
    flipPillow: Math.random() < 0.5,
  };
}

function tryPlaceAlongNorthWall(map, room, key, w, h, blockedCoords, startOffset = 0, extra = {}) {
  const nudge = getFlushNudge(key);
  for (let x = room.x + startOffset; x <= room.x + room.w - w; x++) {
    if (
      placeSolid(map, room, key, x, room.y, w, h, 0, blockedCoords, {
        ...extra,
        offsetX: 0,
        offsetY: -nudge,
      })
    ) {
      return { x, y: room.y };
    }
  }
  return null;
}

function tryPlaceAlongSouthWall(map, room, key, w, h, blockedCoords, startOffset = 0, extra = {}) {
  const nudge = getFlushNudge(key);
  const y = room.y + room.h - h;
  for (let x = room.x + startOffset; x <= room.x + room.w - w; x++) {
    if (
      placeSolid(map, room, key, x, y, w, h, Math.PI, blockedCoords, {
        ...extra,
        offsetX: 0,
        offsetY: nudge,
      })
    ) {
      return { x, y };
    }
  }
  return null;
}

function tryPlaceAlongWestWall(map, room, key, w, h, blockedCoords, extra = {}) {
  const nudge = getFlushNudge(key);
  const rw = h;
  const rh = w;
  for (let y = room.y; y <= room.y + room.h - rh; y++) {
    if (
      placeSolid(map, room, key, room.x, y, rw, rh, -HALF_PI, blockedCoords, {
        ...extra,
        offsetX: -nudge,
        offsetY: 0,
      })
    ) {
      return { x: room.x, y };
    }
  }
  return null;
}

function tryPlaceAlongEastWall(map, room, key, w, h, blockedCoords, extra = {}) {
  const nudge = getFlushNudge(key);
  const rw = h;
  const rh = w;
  const x = room.x + room.w - rw;
  for (let y = room.y; y <= room.y + room.h - rh; y++) {
    if (
      placeSolid(map, room, key, x, y, rw, rh, HALF_PI, blockedCoords, {
        ...extra,
        offsetX: nudge,
        offsetY: 0,
      })
    ) {
      return { x, y };
    }
  }
  return null;
}

function placeWallPieceAnySide(map, room, key, w, h, blockedCoords, extra = {}) {
  return (
    tryPlaceAlongNorthWall(map, room, key, w, h, blockedCoords, 0, extra) ||
    tryPlaceAlongWestWall(map, room, key, w, h, blockedCoords, extra) ||
    tryPlaceAlongEastWall(map, room, key, w, h, blockedCoords, extra) ||
    tryPlaceAlongSouthWall(map, room, key, w, h, blockedCoords, 0, extra)
  );
}

/**
 * Places 1x1 storage/prop items snugly against room corners & walls, oriented
 * so flat-backed items (chests, scroll shelves, crates) face inward cleanly.
 */
function placeCornerCluster(map, room, keys, maxCount, blockedCoords) {
  const corners = [
    [room.x, room.y],
    [room.x + room.w - 1, room.y],
    [room.x, room.y + room.h - 1],
    [room.x + room.w - 1, room.y + room.h - 1],
    [room.x + 1, room.y],
    [room.x + room.w - 2, room.y],
    [room.x, room.y + 1],
    [room.x + room.w - 1, room.y + 1],
    [room.x + 1, room.y + room.h - 1],
    [room.x + room.w - 2, room.y + room.h - 1],
  ];
  let placed = 0;
  for (const [cx, cy] of corners) {
    if (placed >= maxCount) break;
    const key = keys[placed % keys.length];

    const touchN = cy === room.y && map.getTile(cx, cy - 1) === TILE.WALL;
    const touchS = cy === room.y + room.h - 1 && map.getTile(cx, cy + 1) === TILE.WALL;
    const touchW = cx === room.x && map.getTile(cx - 1, cy) === TILE.WALL;
    const touchE = cx === room.x + room.w - 1 && map.getTile(cx + 1, cy) === TILE.WALL;

    const primaryNudge = getFlushNudge(key);
    const sideNudge = Math.min(0.24, primaryNudge * 0.72);

    // Orient flat-backed items to face into the room
    let rot = 0;
    let offsetX = 0;
    let offsetY = 0;

    if (touchN) {
      rot = 0;
      offsetY = -primaryNudge;
      if (touchW) offsetX = -sideNudge;
      else if (touchE) offsetX = sideNudge;
    } else if (touchS) {
      rot = Math.PI;
      offsetY = primaryNudge;
      if (touchW) offsetX = -sideNudge;
      else if (touchE) offsetX = sideNudge;
    } else if (touchW) {
      rot = -HALF_PI;
      offsetX = -primaryNudge;
    } else if (touchE) {
      rot = HALF_PI;
      offsetX = primaryNudge;
    }

    if (placeSolid(map, room, key, cx, cy, 1, 1, rot, blockedCoords, { offsetX, offsetY })) {
      placed++;
    }
  }
  return placed;
}

/**
 * Tucks a chair cleanly up against a desk or table on the 'chair' layer so its
 * front edge slides naturally beneath the tabletop overhang.
 */
function placeTuckedChair(map, room, chairKey, x, y, facing, blockedCoords) {
  let rot = 0;
  let offsetX = 0;
  let offsetY = 0;
  const tuck = 0.28;

  if (facing === 'S') {
    rot = 0;
    offsetY = tuck;
  } else if (facing === 'N') {
    rot = Math.PI;
    offsetY = -tuck;
  } else if (facing === 'E') {
    rot = -HALF_PI;
    offsetX = tuck;
  } else if (facing === 'W') {
    rot = HALF_PI;
    offsetX = -tuck;
  }

  return placeSolid(map, room, chairKey, x, y, 1, 1, rot, blockedCoords, {
    offsetX,
    offsetY,
    layer: 'chair',
  });
}

/**
 * Decorates every room on the floor with purposeful, wall-flush Candlekeep
 * furniture matched to the room's blueprint (`furnitureTags` & room name) and
 * the floor's decay level (swapping in broken tables & slate rubble in damaged
 * or deep chambers).
 */
export function populateDungeonFurniture(map) {
  map.furniture = [];
  map.statues = [];
  map.secretVaults = [];
  map.candleLights = [];
  const blockedCoords = new Set([
    `${Math.floor(map.spawn.x)},${Math.floor(map.spawn.y)}`,
    `${Math.floor(map.returnSpawn.x)},${Math.floor(map.returnSpawn.y)}`,
  ]);
  const usedWallCoords = new Set();

  const depth = map.depth;
  const placedRugs = [];
  let scatteredBooksPlaced = 0;

  const addRoomRug = (room, pool, allowCircle = true) => {
    if (allowCircle && room.w >= 6 && room.h >= 6 && Math.random() < 0.44) {
      const rx = Math.floor(room.cx - 1);
      const ry = Math.floor(room.cy - 1);
      const r = placeRug(map, room, pick(CIRCLE_RUGS), rx, ry, 3, 3, 0);
      if (r) {
        placedRugs.push({ rug: r, room });
        return r;
      }
    }
    const r = placeRug(map, room, pick(pool), Math.floor(room.cx - 1), Math.floor(room.cy - 1), 3, 2, 0);
    if (r) placedRugs.push({ rug: r, room });
    return r;
  };

  // Pick a dark bookcase variant sized to the available wall width
  const placeNorthBookcase = (room, preferScrolls = false) => {
    if (preferScrolls) {
      if (room.w >= 6 && Math.random() < 0.65) {
        if (tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_4x1', 4, 1, blockedCoords, 1)) return true;
      }
      if (room.w >= 5 && Math.random() < 0.45) {
        if (tryPlaceAlongNorthWall(map, room, 'bookcase_j_3x1', 3, 1, blockedCoords, 1)) return true;
      }
      return Boolean(
        tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_2x1', 2, 1, blockedCoords) ||
          tryPlaceAlongNorthWall(map, room, 'bookcase_b_2x1', 2, 1, blockedCoords)
      );
    }
    if (room.w >= 6) {
      const roll = Math.random();
      if (roll < 0.45 && tryPlaceAlongNorthWall(map, room, 'bookcase_4x1', 4, 1, blockedCoords, 1)) return true;
      if (roll < 0.85 && tryPlaceAlongNorthWall(map, room, 'bookcase_j_3x1', 3, 1, blockedCoords, 1)) return true;
    } else if (room.w >= 5 && Math.random() < 0.55) {
      if (tryPlaceAlongNorthWall(map, room, 'bookcase_j_3x1', 3, 1, blockedCoords, 1)) return true;
    }
    return Boolean(tryPlaceAlongNorthWall(map, room, pick(['bookcase_2x1', 'bookcase_b_2x1']), 2, 1, blockedCoords));
  };

  const placeSideBookcase = (room, side) => {
    const key = pick(['bookcase_2x1', 'bookcase_b_2x1']);
    return side === 'W'
      ? tryPlaceAlongWestWall(map, room, key, 2, 1, blockedCoords)
      : tryPlaceAlongEastWall(map, room, key, 2, 1, blockedCoords);
  };

  for (const room of map.rooms) {
    const tags = new Set(room.furnitureTags || []);
    const isDamaged = room.damaged || depth >= 4;
    const rName = (room.name || '').toLowerCase();
    const mirrorKey = isDamaged || depth >= 3 ? 'mirror_broken' : 'mirror_clean';

    // 1. Entry & Exit landings get light corner storage only (keep transitions clear)
    if (room.kind === 'entry' || room.kind === 'exit') {
      const propKeys = isDamaged
        ? ['rubble_1x1', 'crate_a', 'barrel_a']
        : ['barrel_a', 'crate_a', 'chest_a'];
      placeCornerCluster(map, room, propKeys, 2, blockedCoords);
      if (room.kind === 'entry' && !isDamaged && Math.random() < 0.45) {
        tryMountWallDecor(map, room, 'painting_leaned_1x1', usedWallCoords, ['N', 'S', 'W', 'E']);
      }
      continue;
    }

    // 2. Sleeping Quarters (Avowed / Custodial / Guest Cells / Dormitories)
    if (tags.has('bed')) {
      if (depth <= 3 && room.w >= 5 && room.h >= 5) {
        addRoomRug(room, RECT_RUGS_WARM, false);
      }

      // Place 2-3 neatly spaced single beds flush against North wall (with pillows & mirrored blankets)
      let bedsPlaced = 0;
      const bedNudge = getFlushNudge('bed_base');
      for (let x = room.x; x <= room.x + room.w - 1 && bedsPlaced < 3; x += 2) {
        if (
          placeSolid(map, room, 'bed_base', x, room.y, 1, 2, 0, blockedCoords, {
            offsetX: 0,
            offsetY: -bedNudge,
            bedSpec: makeBedSpec(depth),
          })
        ) {
          bedsPlaced++;
        }
      }
      if (bedsPlaced === 0) {
        placeWallPieceAnySide(map, room, 'bed_base', 1, 2, blockedCoords, {
          bedSpec: makeBedSpec(depth),
        });
      }

      // Footlocker chests, wardrobe & upholstered bench or reading chair (uncrowded)
      placeCornerCluster(map, room, ['chest_a', 'chest_b'], 2, blockedCoords);
      if (room.w >= 6) {
        const southPiece = Math.random() < 0.5 ? pick(FABRIC_BENCHES) : 'wardrobe_2x1';
        tryPlaceAlongSouthWall(map, room, southPiece, 2, 1, blockedCoords);
      }
      if (room.w >= 6 && room.h >= 6 && Math.random() < 0.65) {
        tryPlaceAlongEastWall(map, room, pick(WOOD_CHAIRS), 1, 1, blockedCoords);
      }

      // Zero-collision wall mirror or custodial broom on a bare wall
      if (rName.includes('custodial') || rName.includes('night-shift')) {
        tryMountWallDecor(map, room, 'broom_a2', usedWallCoords, ['E', 'W', 'S']);
      } else if (Math.random() < 0.65) {
        tryMountWallDecor(map, room, mirrorKey, usedWallCoords, ['W', 'E', 'S', 'N']);
      }
    }

    // 3. Chapels, Lecture Halls, Choir Lofts & Novice Reading Halls
    else if (tags.has('pew')) {
      if (!isDamaged && depth <= 3 && room.w >= 5 && room.h >= 5) {
        addRoomRug(room, RECT_RUGS_WARM, true);
      }

      const isLecture = rName.includes('lecture') || rName.includes('novice reading') || rName.includes('assembly');
      const isChapel = rName.includes('chapel') || rName.includes('crypt');
      if (isChapel) {
        // Sacred stone altar draped with silk runner, religious scripture, and flickering candles
        const altarPlaced = placeSacredAltar(map, room, blockedCoords, depth, rName.includes('chapel') ? pick(['oghma', 'deneir', 'milil']) : null);
        if (!altarPlaced) {
          placeNorthBookcase(room, false);
        }
      } else if (isLecture && !isDamaged && room.w >= 5) {
        // Front chalkboard + reading lectern
        const boardPlaced =
          tryPlaceAlongNorthWall(map, room, 'blackboard_3x1', 3, 1, blockedCoords, Math.max(0, Math.floor((room.w - 3) / 2))) ||
          placeNorthBookcase(room, false);
        if (!boardPlaced) placeSideBookcase(room, 'W');
        placeSolid(map, room, 'book_stand', room.cx, room.y + 1, 1, 1, Math.PI, blockedCoords);
      } else {
        const frontPlaced = placeNorthBookcase(room, false);
        if (!frontPlaced) placeSideBookcase(room, 'W');
        if (room.h >= 5) {
          placeSolid(map, room, 'book_stand', room.cx, room.y + 1, 1, 1, Math.PI, blockedCoords);
        }
      }

      // Classroom school desks OR traditional dark-oak pews (never both — keeps aisles open!)
      if (isLecture && !isDamaged && room.w >= 6 && room.h >= 6 && Math.random() < 0.58) {
        const deskRowY = Math.min(room.y + room.h - 3, room.y + 2);
        const deskXs = room.w >= 8 ? [room.x + 1, room.cx, room.x + room.w - 2] : [room.x + 1, room.x + room.w - 2];
        for (const dx of deskXs) {
          if (placeSolid(map, room, pick(SCHOOL_DESKS), dx, deskRowY, 1, 1, 0, blockedCoords)) {
            placeSolid(map, room, pick(SCHOOL_SEATS), dx, deskRowY + 1, 1, 1, 0, blockedCoords, {
              offsetY: -0.22,
              layer: 'chair',
            });
          }
        }
      } else {
        const pewX = Math.max(room.x + 1, Math.floor(room.cx - 1));
        const row1Y = Math.min(room.y + room.h - 2, room.y + 2);
        placeSolid(map, room, 'pew_2x1', pewX, row1Y, 2, 1, Math.PI, blockedCoords);
        if (room.h >= 6 && row1Y + 2 <= room.y + room.h - 1) {
          placeSolid(map, room, 'pew_2x1', pewX, row1Y + 2, 2, 1, Math.PI, blockedCoords);
        }
        if (room.w >= 8) {
          placeSolid(map, room, 'pew_2x1', room.x + 1, row1Y, 2, 1, Math.PI, blockedCoords);
          placeSolid(map, room, 'pew_2x1', room.x + room.w - 3, row1Y, 2, 1, Math.PI, blockedCoords);
        }
      }

      if (room.h >= 6 && Math.random() < 0.45) {
        tryPlaceAlongEastWall(map, room, pick(FABRIC_BENCHES), 2, 1, blockedCoords);
      }
      placeCornerCluster(map, room, ['paper_rolls_box', 'scroll_shelf_1x1', 'chest_b'], 2, blockedCoords);

      // Zero-collision leaned painting or shelf ladder
      if (Math.random() < 0.55) {
        const decorKey = room.w >= 6 && Math.random() < 0.5 ? 'painting_leaned_2x1' : 'ladder_leaned';
        tryMountWallDecor(map, room, decorKey, usedWallCoords, ['W', 'E', 'S']);
      }
    }

    // 4. Parchment Storage, Map & Chart Archives, Astronomical Rooms & Sealed Scroll Chambers
    else if (tags.has('scroll_rack')) {
      placeNorthBookcase(room, true);
      tryPlaceAlongWestWall(map, room, Math.random() < 0.65 ? 'scroll_shelf_2x1' : 'bookcase_b_2x1', 2, 1, blockedCoords);
      if (room.w >= 6) {
        tryPlaceAlongEastWall(map, room, 'scroll_shelf_2x1', 2, 1, blockedCoords);
      }

      const isChartRoom = rName.includes('map') || rName.includes('chart') || rName.includes('astronom');
      if ((tags.has('table') || isChartRoom) && room.w >= 6 && room.h >= 6) {
        const tx = Math.floor(room.cx - 1);
        const ty = Math.floor(room.cy - 1);
        if (isChartRoom && !isDamaged) {
          // Iconic round cartography & Sword Coast map table!
          const mapTable = Math.random() < 0.55 ? 'table_round_arr_2x2' : 'table_round_filled_2x2';
          placeSolid(map, room, mapTable, tx, ty, 2, 2, 0, blockedCoords);
          if (room.w >= 7 && Math.random() < 0.55) {
            tryPlaceAlongSouthWall(map, room, 'easel_2x1', 2, 1, blockedCoords);
          }
        } else {
          const tableKey = Math.random() < 0.5 ? 'table_rect_filled_2x2' : 'table_rect_2x1';
          const th = tableKey === 'table_rect_filled_2x2' ? 2 : 1;
          const placed = placeSolid(map, room, tableKey, tx, room.cy, 2, th, 0, blockedCoords);
          if (placed && tableKey === 'table_rect_2x1') {
            placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx, room.cy - 1, 'S', blockedCoords);
            placeTabletopAccent(map, pick(CLUTTER_TRAYS), tx + 1.0, room.cy + 0.5, 0, 1.05);
          }
        }
      }

      placeCornerCluster(map, room, ['paper_rolls_box', 'scroll_shelf_1x1', 'chest_a'], 2, blockedCoords);

      if (Math.random() < 0.6) {
        tryMountWallDecor(map, room, Math.random() < 0.55 ? 'letter_rack' : 'ladder_leaned', usedWallCoords, ['W', 'E', 'N', 'S']);
      }
    }

    // 5. Washrooms, Laundries & Cisterns
    else if (tags.has('basin') || rName.includes('cistern')) {
      tryPlaceAlongWestWall(map, room, 'basin_1x2', 1, 2, blockedCoords) ||
        tryPlaceAlongNorthWall(map, room, 'basin_1x2', 1, 2, blockedCoords);

      if (rName.includes('washroom')) {
        // Place dark wood privy benches opposite the stone wash basins
        tryPlaceAlongEastWall(map, room, 'toilet_b', 1, 1, blockedCoords) ||
          tryPlaceAlongNorthWall(map, room, 'toilet_d', 1, 1, blockedCoords);
        if (room.h >= 5) {
          tryPlaceAlongEastWall(map, room, 'toilet_d', 1, 1, blockedCoords);
        }
        placeCornerCluster(map, room, ['washtub_1x1', 'barrel_a'], 2, blockedCoords);
        // Zero-collision washroom mirror on a bare wall + optional broom
        tryMountWallDecor(map, room, mirrorKey, usedWallCoords, ['N', 'S', 'W', 'E']);
        tryMountWallDecor(map, room, 'broom_a2', usedWallCoords, ['S', 'W', 'E']);
      } else {
        placeCornerCluster(map, room, ['washtub_1x1', 'barrel_a', 'barrel_b'], 3, blockedCoords);
        if (Math.random() < 0.5) {
          tryMountWallDecor(map, room, 'broom_a2', usedWallCoords, ['E', 'W', 'S']);
        }
      }
    }

    // 6. Linen & Robe Closets / Wardrobes / Seal & Stamp Vaults
    else if (tags.has('wardrobe')) {
      tryPlaceAlongNorthWall(map, room, 'wardrobe_2x1', 2, 1, blockedCoords);
      tryPlaceAlongWestWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords) ||
        tryPlaceAlongEastWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      const closetKeys = rName.includes('vault') || rName.includes('seal')
        ? ['treasure_chest_closed', 'chest_a', 'chest_b']
        : ['chest_a', 'chest_b', 'crate_a'];
      placeCornerCluster(map, room, closetKeys, 2, blockedCoords);

      // Zero-collision dressing mirror in robe/cloak closets, broom in tool/boot lockers
      if (rName.includes('tool') || rName.includes('boot')) {
        tryMountWallDecor(map, room, 'broom_a2', usedWallCoords, ['E', 'W', 'S']);
      } else {
        tryMountWallDecor(map, room, mirrorKey, usedWallCoords, ['E', 'W', 'S', 'N']);
      }
    }

    // 7. Scriptorium / Study / Watch Post / Cataloging / Folio Vault / Parlour / Annex / Stack
    else if (tags.has('desk') || tags.has('bookshelf')) {
      if (!isDamaged && depth <= 3 && room.w >= 5 && room.h >= 5) {
        addRoomRug(room, RECT_RUGS_STUDY, true);
      }

      const isGrandStack =
        room.w >= 7 &&
        room.h >= 6 &&
        (rName.includes('vault') || rName.includes('annex') || rName.includes('stack') || rName.includes('undercroft'));
      const isParlourOrBestiary =
        rName.includes('parlour') || rName.includes('bestiary') || rName.includes('heraldry') || rName.includes('watch');
      const isCountingOrVault = rName.includes('counting') || rName.includes('vault') || rName.includes('folio');

      // Line North wall with a varied dark-wood bookcase (4x1, 3x1 J, 2x1 B/B1)
      placeNorthBookcase(room, false);

      // Center / Corner Scholar Desk OR Reading Table OR Grand Rolling Stairs (pick ONE centerpiece!)
      let centerpiecePlaced = false;
      if (isGrandStack && !isDamaged && Math.random() < 0.42) {
        const stairXs = [room.x + 1, room.x + room.w - 2, Math.floor(room.cx)];
        for (const sx of stairXs) {
          if (
            placeSolid(map, room, 'library_rolling_stairs', sx, room.y + 1, 1, 2, 0, blockedCoords, {
              drawScaleX: 1.9,
              drawScaleY: 1.4,
            })
          ) {
            centerpiecePlaced = true;
            tryPlaceAlongSouthWall(map, room, pick(FABRIC_BENCHES), 2, 1, blockedCoords);
            break;
          }
        }
      }

      if (!centerpiecePlaced && tags.has('desk')) {
        const styleRoll = Math.random();

        if (!isDamaged && room.w >= 6 && room.h >= 5 && styleRoll < 0.36) {
          // L-shaped filled scholar's desk with astrolabe, globe, hourglass & map (placed before side shelves)
          const cornerDesk = tryPlaceCornerScholarDesk(map, room, blockedCoords);
          if (cornerDesk) {
            centerpiecePlaced = true;
            if (room.w >= 7 && room.h >= 6 && Math.random() < 0.55) {
              tryPlaceAlongSouthWall(map, room, pick(FABRIC_BENCHES), 2, 1, blockedCoords);
            }
          }
        }

        if (!centerpiecePlaced && !isDamaged && room.w >= 6 && room.h >= 6 && styleRoll < 0.68) {
          // Tome-laden study table (with or without built-in chairs/bench)
          const tblKey = Math.random() < 0.55 ? 'table_rect_arr_2x2' : 'table_rect_filled_2x2';
          const tx = Math.floor(room.cx - 1);
          const ty = Math.floor(room.cy - 1);
          if (placeSolid(map, room, tblKey, tx, ty, 2, 2, 0, blockedCoords)) {
            centerpiecePlaced = true;
          }
        }

        if (!centerpiecePlaced) {
          if (room.w >= 7 && room.h >= 6) {
            const dx = Math.floor(room.cx - 1);
            const dy = Math.floor(room.cy - 1);
            if (placeSolid(map, room, 'desk_curved_3x2', dx, dy, 3, 2, 0, blockedCoords)) {
              centerpiecePlaced = true;
              placeSolid(map, room, 'chair_fancy', dx + 1, dy - 1, 1, 1, 0, blockedCoords, {
                offsetX: 0,
                offsetY: 0.44,
                layer: 'chair',
              });
              // Subtle tabletop iconic D&D tome, writing tray, or jewel box + optional flickering candle
              if (Math.random() < 0.78) {
                const topKey = rName.includes('bestiary')
                  ? 'monster_manual'
                  : rName.includes('gnomish') || rName.includes('machinist')
                    ? pick(GOLEM_MANUALS)
                    : isCountingOrVault
                      ? pick(['jewel_box_gold', 'jewel_box_silver', pick(ICONIC_STUDY_TOMES)])
                      : Math.random() < 0.55
                        ? pick(ICONIC_STUDY_TOMES)
                        : pick(CLUTTER_TRAYS);
                const topScale = topKey.startsWith('clutter_board_') ? 1.05 : 0.92;
                placeTabletopAccent(map, topKey, dx + 2.25, dy + 0.65, (Math.random() - 0.5) * 0.25, topScale);
                if (Math.random() < 0.5) {
                  placeTabletopAccent(map, 'candle_white_e', dx + 0.78, dy + 0.65, 0, 0.85, true);
                }
              }
            }
          } else {
            const dx = Math.floor(room.cx - 1);
            const dy = room.cy;
            if (placeSolid(map, room, 'desk_rect_2x1', dx, dy, 2, 1, 0, blockedCoords)) {
              centerpiecePlaced = true;
              const chairKey = depth <= 2 ? 'chair_fancy' : pick(WOOD_CHAIRS);
              placeTuckedChair(map, room, chairKey, dx, dy + 1, 'N', blockedCoords) ||
                placeTuckedChair(map, room, chairKey, dx + 1, dy + 1, 'N', blockedCoords);
              if (Math.random() < 0.8) {
                const topKey = rName.includes('bestiary')
                  ? 'monster_manual'
                  : rName.includes('gnomish') || rName.includes('machinist')
                    ? pick(GOLEM_MANUALS)
                    : isCountingOrVault
                      ? pick(['jewel_box_gold', 'jewel_box_silver', pick(ICONIC_STUDY_TOMES)])
                      : Math.random() < 0.58
                        ? pick(ICONIC_STUDY_TOMES)
                        : pick(CLUTTER_TRAYS);
                const topScale = topKey.startsWith('clutter_board_') ? 1.05 : 0.92;
                placeTabletopAccent(map, topKey, dx + 1.18, dy + 0.52, (Math.random() - 0.5) * 0.2, topScale);
                if (Math.random() < 0.45) {
                  placeTabletopAccent(map, 'candle_white_small', dx + 0.54, dy + 0.50, 0, 0.85, true);
                }
              }
            }
          }
        }
      } else if (!centerpiecePlaced && room.w >= 6 && room.h >= 6) {
        const bx = Math.floor(room.cx - 1);
        const by = room.cy;
        placeSolid(map, room, 'bookshelf_2x1', bx, by, 2, 1, 0, blockedCoords);
        if (Math.random() < 0.6) {
          tryPlaceAlongSouthWall(map, room, pick(FABRIC_BENCHES), 2, 1, blockedCoords);
        } else {
          tryPlaceAlongSouthWall(map, room, depth <= 2 ? 'chair_fancy' : pick(WOOD_CHAIRS), 1, 1, blockedCoords);
        }
      }

      // Sparse scattered books on the floor in collapsed / damaged archives (zero collision, max 2/floor)
      if (
        scatteredBooksPlaced < 2 &&
        room.w >= 5 &&
        room.h >= 5 &&
        (isDamaged || rName.includes('collapsed') || rName.includes('undercroft') || Math.random() < 0.16)
      ) {
        const sx = Math.max(room.x, Math.min(room.x + room.w - 2, Math.floor(room.cx - 1)));
        const sy = Math.max(room.y, Math.min(room.y + room.h - 2, Math.floor(room.cy)));
        if (placeRug(map, room, pick(SCATTERED_BOOKS), sx, sy, 2, 2, 0)) {
          scatteredBooksPlaced++;
        }
      }

      // Line remaining open side walls with dark-wood bookcases
      if (room.h >= 6) {
        placeSideBookcase(room, 'W');
        if (room.w >= 6 && Math.random() < 0.72) {
          placeSideBookcase(room, 'E');
        }
      }

      // Corner accent cluster (strictly max 2 so floor remains open & clean!)
      const cornerPool = isCountingOrVault
        ? ['treasure_chest_closed', 'book_stand', 'paper_rolls_box']
        : [pick(STEP_LADDERS), 'paper_rolls_box', 'book_stand', 'scroll_shelf_1x1'];
      placeCornerCluster(map, room, cornerPool, 2, blockedCoords);

      // Zero-collision wall decor (1–2 tasteful pieces, never blocking movement!)
      if (isParlourOrBestiary && Math.random() < 0.72) {
        const trophyKey = room.w >= 6 && Math.random() < 0.45 ? 'trophy_reindeer' : 'trophy_wolf';
        tryMountWallDecor(map, room, trophyKey, usedWallCoords, ['N', 'S', 'W', 'E']);
      } else if (Math.random() < 0.68) {
        const wallPick = pick(['painting_leaned_1x1', 'painting_leaned_2x1', 'ladder_leaned', 'letter_rack', mirrorKey]);
        tryMountWallDecor(map, room, wallPick, usedWallCoords, ['S', 'E', 'W', 'N']);
      }
      if (room.w >= 6 && room.h >= 6 && Math.random() < 0.4) {
        tryMountWallDecor(map, room, Math.random() < 0.55 ? 'ladder_leaned' : 'letter_rack', usedWallCoords, ['W', 'E', 'S']);
      }
    }

    // 8. Workshops, Refectories, Bookbinding, Conservator & Metalworking Bays
    else if (tags.has('workbench') || tags.has('table')) {
      if (!isDamaged && depth <= 2 && room.w >= 6 && room.h >= 6 && Math.random() < 0.45) {
        addRoomRug(room, RECT_RUGS_STUDY, true);
      }

      const isBookbinding = rName.includes('bookbind') || rName.includes('conservator') || rName.includes('vellum');
      const isDining = rName.includes('refectory') || rName.includes('break');

      let tableKey;
      let tw = 2;
      let th = 1;
      let hasBuiltInSeats = false;
      if (isDamaged) {
        tableKey = 'table_broken_2x1';
      } else if (isDining && room.w >= 6 && room.h >= 6 && Math.random() < 0.6) {
        tableKey = Math.random() < 0.5 ? 'table_round_arr_2x2' : 'table_rect_arr_2x2';
        th = 2;
        hasBuiltInSeats = true;
      } else if (isBookbinding && room.w >= 6 && room.h >= 6 && Math.random() < 0.55) {
        tableKey = 'table_rect_filled_2x2';
        th = 2;
      } else if (room.w >= 6 && room.h >= 6) {
        tableKey = 'table_fancy_2x2';
        th = 2;
      } else {
        tableKey = 'table_rect_2x1';
      }

      const tx = Math.floor(room.cx - 1);
      const ty = Math.floor(room.cy - Math.floor(th / 2));
      const placedTable = placeSolid(map, room, tableKey, tx, ty, tw, th, 0, blockedCoords);

      // Tuck wooden chairs around bare tables (skip when table sprite already includes seats!)
      if (placedTable && !isDamaged && !hasBuiltInSeats) {
        placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx, ty - 1, 'S', blockedCoords);
        placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx + 1, ty + th, 'N', blockedCoords);
        if (tags.has('chair') && room.w >= 6 && tableKey !== 'table_rect_filled_2x2') {
          placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx + 1, ty - 1, 'S', blockedCoords);
          placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx, ty + th, 'N', blockedCoords);
        }
        if (tableKey === 'table_fancy_2x2' || tableKey === 'table_rect_2x1') {
          placeTabletopAccent(map, pick(CLUTTER_TRAYS), tx + 1.0, ty + th * 0.5, 0, 1.05);
        }
      }

      // Wall utility fixture: wine rack in refectories, easel in conservator rooms, or cupboard
      if (isDining) {
        tryPlaceAlongNorthWall(map, room, pick(WINE_RACKS), 2, 1, blockedCoords) ||
          tryPlaceAlongWestWall(map, room, pick(WINE_RACKS), 2, 1, blockedCoords);
      } else if (isBookbinding && room.w >= 6 && Math.random() < 0.5) {
        tryPlaceAlongNorthWall(map, room, 'easel_2x1', 2, 1, blockedCoords);
      } else {
        tryPlaceAlongNorthWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords);
      }

      const workshopCorners = isBookbinding
        ? [BOOK_CLAMPS[0], BOOK_CLAMPS[1], 'paper_rolls_box']
        : ['crate_a', 'barrel_a', 'chest_a'];
      placeCornerCluster(map, room, workshopCorners, 3, blockedCoords);

      if (Math.random() < 0.55) {
        const wDecor = isDining
          ? pick(['painting_leaned_1x1', 'trophy_wolf'])
          : isBookbinding
            ? pick(['letter_rack', 'painting_leaned_1x1'])
            : 'broom_a2';
        tryMountWallDecor(map, room, wDecor, usedWallCoords, ['E', 'W', 'S', 'N']);
      }
    }

    // 9. Dry Goods Storage, Cellars, Pantries, Broom Depots & General Storerooms
    else if (tags.has('barrel') || tags.has('crate') || tags.has('sack')) {
      const isCellarOrPantry = rName.includes('cellar') || rName.includes('pantry') || rName.includes('dry goods');
      const isBroomDepot = rName.includes('broom') || rName.includes('custodial');
      const isRelicVault = rName.includes('relic') || rName.includes('vault');

      if (isCellarOrPantry && Math.random() < 0.72) {
        tryPlaceAlongNorthWall(map, room, pick(WINE_RACKS), 2, 1, blockedCoords);
      } else {
        tryPlaceAlongNorthWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      }

      // Occasional flat, zero-collision recessed cellar floor hatch in cellars/pantries
      if (isCellarOrPantry && room.w >= 5 && room.h >= 5 && Math.random() < 0.45) {
        const hatchKey = isDamaged && Math.random() < 0.35 ? 'cellar_door_open' : 'cellar_door_closed';
        const hh = hatchKey === 'cellar_door_open' ? 2 : 1;
        placeRug(map, room, hatchKey, Math.floor(room.cx - 1), Math.floor(room.cy), 2, hh, 0);
      }

      const storageKeys = isRelicVault
        ? [pick(VAULT_CHESTS), 'crate_a', 'barrel_a', 'chest_b']
        : tags.has('sack')
          ? ['barrel_a', 'sack_f1', 'crate_a', 'sack_h1']
          : ['crate_a', 'barrel_a', 'crate_b', 'chest_a'];
      placeCornerCluster(map, room, storageKeys, Math.min(4, Math.max(2, Math.floor((room.w * room.h) / 8))), blockedCoords);

      // Zero-collision brooms / leaned ladders in depots & storerooms
      if (isBroomDepot) {
        tryMountWallDecor(map, room, 'broom_a2', usedWallCoords, ['W', 'E', 'S']);
        tryMountWallDecor(map, room, 'broom_b1', usedWallCoords, ['N', 'S', 'W', 'E']);
      } else if (Math.random() < 0.45) {
        tryMountWallDecor(map, room, Math.random() < 0.5 ? 'broom_a2' : 'ladder_leaned', usedWallCoords, ['E', 'W', 'S']);
      }
    }

    // 10. Deep Ruined / Nursery / Scrap Rooms
    else {
      if (room.w >= 6 && room.h >= 6) {
        placeSolid(map, room, 'rubble_2x2', room.x, room.y, 2, 2, 0, blockedCoords, {
          offsetX: -0.18,
          offsetY: -0.18,
        });
      }
      placeCornerCluster(map, room, ['rubble_1x1', 'crate_b', 'barrel_b', 'rubble_1x1'], 3, blockedCoords);
      if (Math.random() < 0.35) {
        tryMountWallDecor(map, room, 'mirror_broken', usedWallCoords, ['N', 'W', 'E', 'S']);
      }
    }

    // 11. Extra damage dressing: add slate rubble in breached/deep rooms
    if (room.damaged || depth >= 4) {
      placeCornerCluster(map, room, ['rubble_1x1', 'rubble_1x1'], depth >= 4 ? 2 : 1, blockedCoords);
    }
  }

  // -------------------------------------------------------------------------
  // 12. Sparse Hooded Slate Statues (STRICTLY 0-2 per floor), Hidden Wayfinder
  //     Secret Vaults, Sacred Shrine Altars & Uncommon Candlekeep Deity Inlays
  // -------------------------------------------------------------------------
  const pickDeity = () => {
    const common = CANDLEKEEP_DEITIES.filter((d) => !d.rare);
    const rare = CANDLEKEEP_DEITIES.filter((d) => d.rare);
    // Savras appears rarely (~14% chance, slightly higher on deeper floors)
    const savrasChance = depth >= 3 ? 0.22 : 0.12;
    if (rare.length > 0 && Math.random() < savrasChance) {
      return pick(rare);
    }
    return pick(common);
  };

  const findStatueSpotInRoom = (room, preferNorthWall = false) => {
    const candidates = [];
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (!canPlaceSolid(map, room, x, y, 1, 1, blockedCoords)) continue;
        const onNorth = y === room.y;
        const onWall = onNorth || y === room.y + room.h - 1 || x === room.x || x === room.x + room.w - 1;
        const distCenter = Math.hypot(x + 0.5 - room.cx, y + 0.5 - room.cy);
        let score = distCenter;
        if (preferNorthWall) {
          score += onNorth ? -4.0 : onWall ? -1.2 : 1.5;
        } else {
          score += onWall ? -0.8 : 0.6;
        }
        candidates.push({ x, y, score });
      }
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.score - b.score);
    return candidates[0];
  };

  const findHiddenVaultSpot = (room) => {
    const spots = [];
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (map.getTile(x, y) !== TILE.FLOOR) continue;
        if (touchesProtectedTile(map, x, y)) continue;
        if (blockedCoords.has(`${x},${y}`)) continue;
        const onN = y === room.y;
        const onS = y === room.y + room.h - 1;
        const onW = x === room.x;
        const onE = x === room.x + room.w - 1;
        if (!onN && !onS && !onW && !onE) continue;
        const rot = onN ? 0 : onS ? Math.PI : onW ? -HALF_PI : HALF_PI;
        spots.push({ x, y, rot });
      }
    }
    return spots.length > 0 ? pick(spots) : null;
  };

  const statueCandidates = map.rooms
    .filter((r) => r.kind === 'room' && r.w >= 5 && r.h >= 5)
    .slice();
  for (let i = statueCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [statueCandidates[i], statueCandidates[j]] = [statueCandidates[j], statueCandidates[i]];
  }

  const usedStatueRooms = new Set();
  let statueId = 1;
  let secretVaultId = 1;
  let deityInlaysPlaced = 0;

  // Sparse statue budget: strictly 0, 1, or 2 statues per floor (~20% zero, ~45% one, ~35% two)
  const countRoll = Math.random();
  const targetStatueCount = countRoll < 0.2 ? 0 : countRoll < 0.65 ? 1 : 2;

  // Build this floor's sparse statue roster (Wayfinder is very uncommon: ~24% chance per floor!)
  const chosenKinds = [];
  if (targetStatueCount > 0) {
    if (statueCandidates.length >= 2 && Math.random() < 0.24) {
      chosenKinds.push('wayfinder');
    }
    const regularPool = ['shrine_offering', 'vigil_lantern', 'memorial'];
    for (let i = regularPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [regularPool[i], regularPool[j]] = [regularPool[j], regularPool[i]];
    }
    while (chosenKinds.length < targetStatueCount && regularPool.length > 0) {
      chosenKinds.push(regularPool.shift());
    }
  }

  const applyDeityInlayToRoom = (room, deity) => {
    const existingRugEntry = placedRugs.find((e) => e.room === room);
    if (existingRugEntry && !existingRugEntry.rug.deityKey) {
      existingRugEntry.rug.deityKey = deity.key;
      existingRugEntry.rug.deityAccent = deity.accent;
      deityInlaysPlaced++;
      return true;
    }
    if (room.w >= 5 && room.h >= 5) {
      const useStoneInlay = room.damaged || depth >= 3 || Math.random() < 0.42;
      if (useStoneInlay) {
        const ix = Math.max(room.x, Math.min(room.x + room.w - 2, Math.floor(room.cx - 1)));
        const iy = Math.max(room.y, Math.min(room.y + room.h - 2, Math.floor(room.cy - 1)));
        if (
          placeRug(map, room, 'deity_floor_inlay', ix, iy, 2, 2, 0, {
            deityKey: deity.key,
            deityAccent: deity.accent,
            isFloorInlay: true,
          })
        ) {
          deityInlaysPlaced++;
          return true;
        }
      } else {
        const rx = Math.max(room.x, Math.min(room.x + room.w - 3, Math.floor(room.cx - 1)));
        const ry = Math.max(room.y, Math.min(room.y + room.h - 3, Math.floor(room.cy - 1)));
        if (
          placeRug(map, room, deity.rugKey, rx, ry, 3, 3, 0, {
            deityKey: deity.key,
            deityAccent: deity.accent,
          })
        ) {
          deityInlaysPlaced++;
          return true;
        }
      }
    }
    return false;
  };

  for (const kind of chosenKinds) {
    if (kind === 'shrine_offering') {
      for (const room of statueCandidates) {
        if (usedStatueRooms.has(room)) continue;
        const spot = findStatueSpotInRoom(room, true);
        if (!spot) continue;
        const deity = pickDeity();
        const rot =
          spot.y === room.y
            ? 0
            : spot.y === room.y + room.h - 1
              ? Math.PI
              : spot.x === room.x
                ? -HALF_PI
                : HALF_PI;
        const placed = placeSolid(map, room, 'statue_bowl', spot.x, spot.y, 1, 1, rot, blockedCoords, {
          drawScaleX: 1.48,
          drawScaleY: 1.48,
        });
        if (!placed) continue;

        applyDeityInlayToRoom(room, deity);

        // Pair the deity shrine with a matching Sacred Altar if space permits along an open wall
        if (room.w >= 6 && Math.random() < 0.65) {
          placeSacredAltar(map, room, blockedCoords, depth, deity.id);
        }

        map.statues.push({
          id: statueId++,
          kind: 'shrine_offering',
          spriteKey: 'statue_bowl',
          x: spot.x,
          y: spot.y,
          cx: spot.x + 0.5,
          cy: spot.y + 0.5,
          rot,
          deity,
          cost: 20,
          used: false,
          roomName: room.name,
        });
        usedStatueRooms.add(room);
        break;
      }
    } else if (kind === 'wayfinder') {
      // Very uncommon Wayfinder Pointing Statue -> points to a HIDDEN Secret Avowed Strongbox
      // in another room that remains completely concealed & uninteractable until this statue is inspected!
      for (const room of statueCandidates) {
        if (usedStatueRooms.has(room)) continue;
        const spot = findStatueSpotInRoom(room, false);
        if (!spot) continue;

        // Pick a distant separate room for the hidden secret strongbox cache
        const vaultRooms = statueCandidates
          .filter((r) => r !== room && !usedStatueRooms.has(r))
          .sort(
            (a, b) =>
              Math.hypot(b.cx - room.cx, b.cy - room.cy) -
              Math.hypot(a.cx - room.cx, a.cy - room.cy)
          );
        let vault = null;
        for (const vr of vaultRooms) {
          const vSpot = findHiddenVaultSpot(vr);
          if (!vSpot) continue;
          vault = {
            id: secretVaultId++,
            x: vSpot.x,
            y: vSpot.y,
            cx: vSpot.x + 0.5,
            cy: vSpot.y + 0.5,
            rot: vSpot.rot,
            roomName: vr.name,
            discovered: false,
            opened: false,
            gold: 48 + depth * 14 + Math.floor(Math.random() * 22),
            bonusKind: pick(['hp_potion', 'mp_potion', 'ration']),
          };
          blockedCoords.add(`${vSpot.x},${vSpot.y}`);
          break;
        }
        if (!vault) continue;

        const dx = vault.cx - (spot.x + 0.5);
        const dy = vault.cy - (spot.y + 0.5);
        let spriteKey;
        let rot;
        let dirLabel;
        let drawScaleX;
        let drawScaleY;
        if (Math.abs(dx) >= Math.abs(dy)) {
          spriteKey = 'statue_pointing_a';
          rot = dx >= 0 ? 0 : Math.PI;
          dirLabel = dx >= 0 ? 'east' : 'west';
          drawScaleX = 2.15;
          drawScaleY = 1.08;
        } else {
          spriteKey = 'statue_pointing_b';
          rot = dy >= 0 ? 0 : Math.PI;
          dirLabel = dy >= 0 ? 'south' : 'north';
          drawScaleX = 1.12;
          drawScaleY = 1.68;
        }
        const placed = placeSolid(map, room, spriteKey, spot.x, spot.y, 1, 1, rot, blockedCoords, {
          drawScaleX,
          drawScaleY,
        });
        if (!placed) continue;

        map.secretVaults.push(vault);
        map.statues.push({
          id: statueId++,
          kind: 'wayfinder',
          spriteKey,
          x: spot.x,
          y: spot.y,
          cx: spot.x + 0.5,
          cy: spot.y + 0.5,
          rot,
          dirLabel,
          targetX: vault.cx,
          targetY: vault.cy,
          targetRoomName: vault.roomName,
          secretVaultId: vault.id,
          used: false,
          roomName: room.name,
        });
        usedStatueRooms.add(room);
        break;
      }
    } else if (kind === 'vigil_lantern') {
      for (const room of statueCandidates) {
        if (usedStatueRooms.has(room)) continue;
        const spot = findStatueSpotInRoom(room, true);
        if (!spot) continue;
        const rot =
          spot.y === room.y
            ? 0
            : spot.y === room.y + room.h - 1
              ? Math.PI
              : spot.x === room.x
                ? -HALF_PI
                : HALF_PI;
        const placed = placeSolid(map, room, 'statue_lantern', spot.x, spot.y, 1, 1, rot, blockedCoords, {
          drawScaleX: 1.46,
          drawScaleY: 1.46,
        });
        if (!placed) continue;

        map.statues.push({
          id: statueId++,
          kind: 'vigil_lantern',
          spriteKey: 'statue_lantern',
          x: spot.x,
          y: spot.y,
          cx: spot.x + 0.5,
          cy: spot.y + 0.5,
          rot,
          used: false,
          roomName: room.name,
        });
        usedStatueRooms.add(room);
        break;
      }
    } else if (kind === 'memorial') {
      for (const room of statueCandidates) {
        if (usedStatueRooms.has(room)) continue;
        const spot = findStatueSpotInRoom(room, true);
        if (!spot) continue;
        const spriteKey = pick(['statue_praying', 'statue_hands_cupped', 'statue_hands_out']);
        const rot =
          spot.y === room.y
            ? 0
            : spot.y === room.y + room.h - 1
              ? Math.PI
              : spot.x === room.x
                ? -HALF_PI
                : HALF_PI;
        const placed = placeSolid(map, room, spriteKey, spot.x, spot.y, 1, 1, rot, blockedCoords, {
          drawScaleX: 1.42,
          drawScaleY: 1.42,
        });
        if (!placed) continue;

        map.statues.push({
          id: statueId++,
          kind: 'memorial',
          spriteKey,
          x: spot.x,
          y: spot.y,
          cx: spot.x + 0.5,
          cy: spot.y + 0.5,
          rot,
          plaque: pick(MEMORIAL_PLAQUES),
          used: false,
          roomName: room.name,
        });
        usedStatueRooms.add(room);
        break;
      }
    }
  }

  // 12b. Ensure at most 1-2 uncommon Candlekeep Deity Floor/Rug Inlays per level
  if (deityInlaysPlaced === 0 && Math.random() < 0.65) {
    const deity = pickDeity();
    const candidateRoom = statueCandidates.find((r) => !usedStatueRooms.has(r));
    if (candidateRoom) {
      applyDeityInlayToRoom(candidateRoom, deity);
    }
  } else if (deityInlaysPlaced === 1 && Math.random() < 0.25) {
    const deity = pickDeity();
    const candidateRoom = statueCandidates.find((r) => !usedStatueRooms.has(r));
    if (candidateRoom) {
      applyDeityInlayToRoom(candidateRoom, deity);
    }
  }

  // 13. Ensure zero-collision wall decor never overlaps a tile later claimed by rubble or statues
  map.furniture = map.furniture.filter((item) => {
    if (item.layer !== 'wall_decor') return true;
    for (let dy = 0; dy < item.h; dy++) {
      for (let dx = 0; dx < item.w; dx++) {
        if (map.getTile(item.x + dx, item.y + dy) !== TILE.FLOOR) {
          return false;
        }
      }
    }
    return true;
  });
}
