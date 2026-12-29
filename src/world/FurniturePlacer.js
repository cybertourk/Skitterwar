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

/**
 * Exact nudge distances (in tiles) to push wall-backed furniture flush against
 * the slate wall masonry (which stops 0.21 tiles inside the wall tile) based
 * on each sprite's transparent top/back margin.
 */
const WALL_FLUSH_NUDGE = {
  bed_base: 0.37,
  bookcase_4x1: 0.42,
  bookcase_2x1: 0.42,
  bookcase_scrolls_4x1: 0.40,
  bookcase_scrolls_2x1: 0.40,
  bookshelf_4x1: 0.30,
  bookshelf_2x1: 0.30,
  scroll_shelf_2x1: 0.31,
  scroll_shelf_1x1: 0.31,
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
  } else if (key.startsWith('chair_')) {
    padX = 0.28;
    padY = 0.28;
  } else if (
    key.startsWith('barrel_') ||
    key.startsWith('crate_') ||
    key.startsWith('chest_') ||
    key.startsWith('sack_') ||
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
    key === 'pew_2x1' ||
    key === 'basin_1x2'
  ) {
    // Tighter depth along the thin axis, moderate inset along the long axis
    if (w > h) {
      padX = 0.12;
      padY = 0.23;
    } else {
      padX = 0.23;
      padY = 0.12;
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
  map.furniture.push({
    key,
    x,
    y,
    w,
    h,
    rot,
    offsetX,
    offsetY,
    hitbox: unionHitboxes(hitboxes),
    hitboxes,
    layer: extra.layer || 'prop',
    solid: true,
    bedSpec: extra.bedSpec || null,
  });
  return true;
}

function placeRug(map, room, key, x, y, w, h, rot) {
  if (x < room.x || y < room.y || x + w > room.x + room.w || y + h > room.y + room.h) {
    return false;
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const t = map.getTile(x + dx, y + dy);
      if (t !== TILE.FLOOR && t !== TILE.FURNITURE) return false;
    }
  }
  map.furniture.push({ key, x, y, w, h, rot, offsetX: 0, offsetY: 0, layer: 'rug', solid: false });
  return true;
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
  const blockedCoords = new Set([
    `${Math.floor(map.spawn.x)},${Math.floor(map.spawn.y)}`,
    `${Math.floor(map.returnSpawn.x)},${Math.floor(map.returnSpawn.y)}`,
  ]);

  const depth = map.depth;

  for (const room of map.rooms) {
    const tags = new Set(room.furnitureTags || []);
    const isDamaged = room.damaged || depth >= 4;

    // 1. Entry & Exit landings get light corner storage only (keep transitions clear)
    if (room.kind === 'entry' || room.kind === 'exit') {
      const propKeys = isDamaged
        ? ['rubble_1x1', 'crate_a', 'barrel_a']
        : ['barrel_a', 'crate_a', 'chest_a'];
      placeCornerCluster(map, room, propKeys, 2, blockedCoords);
      continue;
    }

    // 2. Sleeping Quarters (Avowed / Custodial / Guest Cells)
    if (tags.has('bed')) {
      if (depth <= 2 && room.w >= 5 && room.h >= 5) {
        const rugKey = pick(['rug_red_b1', 'rug_red_c1']);
        placeRug(map, room, rugKey, Math.floor(room.cx - 1), Math.floor(room.cy - 1), 3, 2, 0);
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

      // Footlocker chests, wardrobe & reading chair
      placeCornerCluster(map, room, ['chest_a', 'chest_b'], 2, blockedCoords);
      if (room.w >= 6) {
        tryPlaceAlongSouthWall(map, room, 'wardrobe_2x1', 2, 1, blockedCoords);
      }
      if (room.w >= 6 && room.h >= 6) {
        tryPlaceAlongEastWall(map, room, pick(WOOD_CHAIRS), 1, 1, blockedCoords);
      }
    }

    // 3. Chapels, Lecture Halls, Choir Lofts & Novice Reading Halls (Pews!)
    else if (tags.has('pew')) {
      if (!isDamaged && depth <= 3 && room.w >= 5 && room.h >= 5) {
        placeRug(
          map,
          room,
          pick(['rug_red_b1', 'rug_red_c1']),
          Math.floor(room.cx - 1),
          Math.floor(room.cy - 1),
          3,
          2,
          0
        );
      }

      // North lectern/desk or bookcase at the front of the hall
      const deskPlaced =
        tryPlaceAlongNorthWall(map, room, 'bookcase_4x1', 4, 1, blockedCoords, 1) ||
        tryPlaceAlongNorthWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
      if (!deskPlaced) {
        tryPlaceAlongWestWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
      }

      // Rows of dark wooden pews facing North toward the front of the chamber
      const pewX = Math.max(room.x + 1, Math.floor(room.cx - 1));
      const row1Y = Math.min(room.y + room.h - 2, room.y + 2);
      placeSolid(map, room, 'pew_2x1', pewX, row1Y, 2, 1, Math.PI, blockedCoords);
      if (room.h >= 6 && row1Y + 2 <= room.y + room.h - 1) {
        placeSolid(map, room, 'pew_2x1', pewX, row1Y + 2, 2, 1, Math.PI, blockedCoords);
      }
      if (room.w >= 8) {
        // Flanking second column of pews in grand lecture halls
        placeSolid(map, room, 'pew_2x1', room.x + 1, row1Y, 2, 1, Math.PI, blockedCoords);
        placeSolid(map, room, 'pew_2x1', room.x + room.w - 3, row1Y, 2, 1, Math.PI, blockedCoords);
      }

      placeCornerCluster(map, room, ['chest_b', 'scroll_shelf_1x1'], 2, blockedCoords);
    }

    // 4. Parchment Storage & Sealed Scroll Chambers
    else if (tags.has('scroll_rack')) {
      if (room.w >= 6) {
        tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_4x1', 4, 1, blockedCoords, 1) ||
          tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_2x1', 2, 1, blockedCoords);
      } else {
        tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_2x1', 2, 1, blockedCoords);
      }
      tryPlaceAlongWestWall(map, room, 'scroll_shelf_2x1', 2, 1, blockedCoords);
      tryPlaceAlongEastWall(map, room, 'scroll_shelf_2x1', 2, 1, blockedCoords);

      if (tags.has('table') && room.w >= 6 && room.h >= 6) {
        const tx = Math.floor(room.cx - 1);
        const ty = room.cy;
        if (placeSolid(map, room, 'table_rect_2x1', tx, ty, 2, 1, 0, blockedCoords)) {
          placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx, ty - 1, 'S', blockedCoords);
        }
      }
      placeCornerCluster(map, room, ['scroll_shelf_1x1', 'chest_a', 'crate_b'], 2, blockedCoords);
    }

    // 5. Washrooms, Laundries & Cisterns
    else if (tags.has('basin') || room.name.includes('Cistern')) {
      tryPlaceAlongWestWall(map, room, 'basin_1x2', 1, 2, blockedCoords) ||
        tryPlaceAlongNorthWall(map, room, 'basin_1x2', 1, 2, blockedCoords);
      placeCornerCluster(map, room, ['washtub_1x1', 'barrel_a', 'barrel_b'], 3, blockedCoords);
    }

    // 6. Linen & Robe Closets / Wardrobes
    else if (tags.has('wardrobe')) {
      tryPlaceAlongNorthWall(map, room, 'wardrobe_2x1', 2, 1, blockedCoords);
      tryPlaceAlongWestWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords) ||
        tryPlaceAlongEastWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      placeCornerCluster(map, room, ['chest_a', 'chest_b', 'crate_a'], 2, blockedCoords);
    }

    // 7. Scriptorium / Study / Watch Post / Cataloging / Folio Vault / Parlour
    else if (tags.has('desk') || tags.has('bookshelf')) {
      if (!isDamaged && depth <= 2 && room.w >= 5 && room.h >= 5) {
        placeRug(
          map,
          room,
          pick(['rug_red_b1', 'rug_red_c1']),
          Math.floor(room.cx - 1),
          Math.floor(room.cy - 1),
          3,
          2,
          0
        );
      }

      // Line walls with flush dark wood bookcases
      if (room.w >= 6) {
        tryPlaceAlongNorthWall(map, room, 'bookcase_4x1', 4, 1, blockedCoords, 1) ||
          tryPlaceAlongNorthWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
      } else {
        tryPlaceAlongNorthWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
      }

      if (room.h >= 6) {
        tryPlaceAlongWestWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
        tryPlaceAlongEastWall(map, room, 'bookcase_2x1', 2, 1, blockedCoords);
      }

      // Center desk + tucked fancy or wooden chair on the proper seated side
      if (tags.has('desk')) {
        if (room.w >= 7 && room.h >= 6) {
          const dx = Math.floor(room.cx - 1);
          const dy = Math.floor(room.cy - 1);
          if (placeSolid(map, room, 'desk_curved_3x2', dx, dy, 3, 2, 0, blockedCoords)) {
            // Curved desk opens North (U-alcove faces North), so chair sits at North bay facing South
            placeSolid(map, room, 'chair_fancy', dx + 1, dy - 1, 1, 1, 0, blockedCoords, {
              offsetX: 0,
              offsetY: 0.44,
              layer: 'chair',
            });
          }
        } else {
          const dx = Math.floor(room.cx - 1);
          const dy = room.cy;
          if (placeSolid(map, room, 'desk_rect_2x1', dx, dy, 2, 1, 0, blockedCoords)) {
            // Rectangular desk has raised hutch along North edge; seated writing side is South facing North
            const chairKey = depth <= 2 ? 'chair_fancy' : pick(WOOD_CHAIRS);
            placeTuckedChair(map, room, chairKey, dx, dy + 1, 'N', blockedCoords) ||
              placeTuckedChair(map, room, chairKey, dx + 1, dy + 1, 'N', blockedCoords);
          }
        }
      } else if (room.w >= 6 && room.h >= 6) {
        const bx = Math.floor(room.cx - 1);
        const by = room.cy;
        placeSolid(map, room, 'bookshelf_2x1', bx, by, 2, 1, 0, blockedCoords);
        // Add a quiet reading chair along South wall
        tryPlaceAlongSouthWall(map, room, depth <= 2 ? 'chair_fancy' : pick(WOOD_CHAIRS), 1, 1, blockedCoords);
      }

      placeCornerCluster(map, room, ['chest_b', 'scroll_shelf_1x1', 'crate_a'], 2, blockedCoords);
    }

    // 8. Workshops, Refectories, Map Archives, Bookbinding & Metalworking Bays
    else if (tags.has('workbench') || tags.has('table')) {
      const tableKey = isDamaged
        ? 'table_broken_2x1'
        : room.w >= 6 && room.h >= 6
          ? 'table_fancy_2x2'
          : 'table_rect_2x1';
      const tw = 2;
      const th = tableKey === 'table_fancy_2x2' ? 2 : 1;
      const tx = Math.floor(room.cx - 1);
      const ty = Math.floor(room.cy - Math.floor(th / 2));
      const placedTable = placeSolid(map, room, tableKey, tx, ty, tw, th, 0, blockedCoords);

      // Tuck wooden chairs neatly around intact dining/work tables
      if (placedTable && !isDamaged) {
        const c1 = pick(WOOD_CHAIRS);
        const c2 = pick(WOOD_CHAIRS);
        placeTuckedChair(map, room, c1, tx, ty - 1, 'S', blockedCoords);
        placeTuckedChair(map, room, c2, tx + 1, ty + th, 'N', blockedCoords);
        if (tags.has('chair') && room.w >= 6) {
          placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx + 1, ty - 1, 'S', blockedCoords);
          placeTuckedChair(map, room, pick(WOOD_CHAIRS), tx, ty + th, 'N', blockedCoords);
        }
      }

      tryPlaceAlongNorthWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords);
      placeCornerCluster(map, room, ['crate_a', 'barrel_a', 'chest_a', 'crate_b'], 3, blockedCoords);
    }

    // 9. Dry Goods Storage, Cellars, Depots & General Storerooms
    else if (tags.has('barrel') || tags.has('crate') || tags.has('sack')) {
      tryPlaceAlongNorthWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      const storageKeys = tags.has('sack')
        ? ['barrel_a', 'sack_f1', 'crate_a', 'sack_h1', 'barrel_b', 'crate_b']
        : ['crate_a', 'barrel_a', 'crate_b', 'barrel_b', 'chest_a'];
      placeCornerCluster(map, room, storageKeys, Math.min(6, Math.floor((room.w * room.h) / 6)), blockedCoords);
    }

    // 10. Deep Ruined / Nursery / Scrap Rooms
    else {
      if (room.w >= 6 && room.h >= 6) {
        placeSolid(map, room, 'rubble_2x2', room.x, room.y, 2, 2, 0, blockedCoords, {
          offsetX: -0.18,
          offsetY: -0.18,
        });
      }
      placeCornerCluster(map, room, ['rubble_1x1', 'crate_b', 'barrel_b', 'rubble_1x1'], 4, blockedCoords);
    }

    // 11. Extra damage dressing: add slate rubble in breached/deep rooms
    if (room.damaged || depth >= 4) {
      placeCornerCluster(map, room, ['rubble_1x1', 'rubble_1x1'], depth >= 4 ? 2 : 1, blockedCoords);
    }
  }
}
