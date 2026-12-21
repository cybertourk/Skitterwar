import { TILE } from './TileTypes.js';

const HALF_PI = Math.PI / 2;
const BED_COLORS = ['bed_red', 'bed_blue', 'bed_brown', 'bed_green', 'bed_purple', 'bed_black'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function touchesDoor(map, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = map.getTile(x + dx, y + dy);
      if (t === TILE.DOOR_CLOSED || t === TILE.DOOR_OPEN) return true;
    }
  }
  return false;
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

function placeSolid(map, room, key, x, y, w, h, rot, blockedCoords) {
  if (!canPlaceSolid(map, room, x, y, w, h, blockedCoords)) return false;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      map.setTile(x + dx, y + dy, TILE.FURNITURE);
    }
  }
  map.furniture.push({ key, x, y, w, h, rot, layer: 'prop', solid: true });
  return true;
}

function placeRug(map, room, key, x, y, w, h, rot) {
  if (x < room.x || y < room.y || x + w > room.x + room.w || y + h > room.y + room.h) {
    return false;
  }
  // Rugs sit underneath everything on walkable interior tiles (avoid overlapping stairs/grates)
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const t = map.getTile(x + dx, y + dy);
      if (t !== TILE.FLOOR && t !== TILE.FURNITURE) return false;
    }
  }
  map.furniture.push({ key, x, y, w, h, rot, layer: 'rug', solid: false });
  return true;
}

function tryPlaceAlongNorthWall(map, room, key, w, h, blockedCoords, startOffset = 0) {
  for (let x = room.x + startOffset; x <= room.x + room.w - w; x++) {
    if (placeSolid(map, room, key, x, room.y, w, h, 0, blockedCoords)) {
      return { x, y: room.y };
    }
  }
  return null;
}

function tryPlaceAlongSouthWall(map, room, key, w, h, blockedCoords, startOffset = 0) {
  const y = room.y + room.h - h;
  for (let x = room.x + startOffset; x <= room.x + room.w - w; x++) {
    if (placeSolid(map, room, key, x, y, w, h, Math.PI, blockedCoords)) {
      return { x, y };
    }
  }
  return null;
}

function tryPlaceAlongWestWall(map, room, key, w, h, blockedCoords) {
  // Unrotated w x h becomes rotated h x w on West wall (rot = -HALF_PI)
  const rw = h;
  const rh = w;
  for (let y = room.y; y <= room.y + room.h - rh; y++) {
    if (placeSolid(map, room, key, room.x, y, rw, rh, -HALF_PI, blockedCoords)) {
      return { x: room.x, y };
    }
  }
  return null;
}

function tryPlaceAlongEastWall(map, room, key, w, h, blockedCoords) {
  const rw = h;
  const rh = w;
  const x = room.x + room.w - rw;
  for (let y = room.y; y <= room.y + room.h - rh; y++) {
    if (placeSolid(map, room, key, x, y, rw, rh, HALF_PI, blockedCoords)) {
      return { x, y };
    }
  }
  return null;
}

function placeWallPieceAnySide(map, room, key, w, h, blockedCoords) {
  return (
    tryPlaceAlongNorthWall(map, room, key, w, h, blockedCoords) ||
    tryPlaceAlongWestWall(map, room, key, w, h, blockedCoords) ||
    tryPlaceAlongEastWall(map, room, key, w, h, blockedCoords) ||
    tryPlaceAlongSouthWall(map, room, key, w, h, blockedCoords)
  );
}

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
    const rot = (placed % 4) * HALF_PI;
    if (placeSolid(map, room, key, cx, cy, 1, 1, rot, blockedCoords)) {
      placed++;
    }
  }
  return placed;
}

/**
 * Decorates every room on the floor with purposeful, non-blocking Candlekeep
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

    // 2. Sleeping Quarters (Avowed / Custodial)
    if (tags.has('bed')) {
      if (depth <= 2 && room.w >= 5 && room.h >= 5) {
        const rugKey = pick(['rug_red_b1', 'rug_red_c1']);
        placeRug(map, room, rugKey, Math.floor(room.cx - 1), Math.floor(room.cy - 1), 3, 2, 0);
      }

      // Place 2-3 neatly spaced single beds along North wall (or side walls)
      let bedsPlaced = 0;
      for (let x = room.x; x <= room.x + room.w - 1 && bedsPlaced < 3; x += 2) {
        const bedKey = depth >= 3 ? pick(['bed_brown', 'bed_black']) : pick(BED_COLORS);
        if (placeSolid(map, room, bedKey, x, room.y, 1, 2, 0, blockedCoords)) {
          bedsPlaced++;
        }
      }
      if (bedsPlaced === 0) {
        const bedKey = pick(BED_COLORS);
        placeWallPieceAnySide(map, room, bedKey, 1, 2, blockedCoords);
      }

      // Footlocker chests & wardrobe
      placeCornerCluster(map, room, ['chest_a', 'chest_b'], 2, blockedCoords);
      if (room.w >= 6) {
        tryPlaceAlongSouthWall(map, room, 'wardrobe_2x1', 2, 1, blockedCoords);
      }
    }

    // 3. Parchment Storage & Sealed Scroll Chambers
    else if (tags.has('scroll_rack')) {
      if (room.w >= 6) {
        tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_4x1', 4, 1, blockedCoords, 1) ||
          tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_2x1', 2, 1, blockedCoords);
      } else {
        tryPlaceAlongNorthWall(map, room, 'bookcase_scrolls_2x1', 2, 1, blockedCoords);
      }
      tryPlaceAlongWestWall(map, room, 'scroll_shelf_2x1', 2, 1, blockedCoords);
      tryPlaceAlongEastWall(map, room, 'scroll_shelf_2x1', 2, 1, blockedCoords);
      placeCornerCluster(map, room, ['scroll_shelf_1x1', 'chest_a', 'crate_b'], 2, blockedCoords);
    }

    // 4. Washrooms & Cisterns
    else if (tags.has('basin') || room.name.includes('Cistern')) {
      tryPlaceAlongWestWall(map, room, 'basin_1x2', 1, 2, blockedCoords) ||
        tryPlaceAlongNorthWall(map, room, 'basin_1x2', 1, 2, blockedCoords);
      placeCornerCluster(map, room, ['washtub_1x1', 'barrel_a', 'barrel_b'], 3, blockedCoords);
    }

    // 5. Linen & Robe Closets / Wardrobes
    else if (tags.has('wardrobe')) {
      tryPlaceAlongNorthWall(map, room, 'wardrobe_2x1', 2, 1, blockedCoords);
      tryPlaceAlongWestWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords) ||
        tryPlaceAlongEastWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      placeCornerCluster(map, room, ['chest_a', 'chest_b', 'crate_a'], 2, blockedCoords);
    }

    // 6. Scriptorium / Study / Watch Post / Cataloging / Folio Vault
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

      // Line walls with dark wood bookcases (4x1 in wide rooms, 2x1 in compact rooms)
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

      // Center desk or freestanding double bookshelf
      if (tags.has('desk')) {
        if (room.w >= 7 && room.h >= 6) {
          placeSolid(
            map,
            room,
            'desk_curved_3x2',
            Math.floor(room.cx - 1),
            Math.floor(room.cy - 1),
            3,
            2,
            0,
            blockedCoords
          );
        } else {
          placeSolid(
            map,
            room,
            'desk_rect_2x1',
            Math.floor(room.cx - 1),
            room.cy,
            2,
            1,
            0,
            blockedCoords
          );
        }
      } else if (room.w >= 6 && room.h >= 6) {
        placeSolid(
          map,
          room,
          'bookshelf_2x1',
          Math.floor(room.cx - 1),
          room.cy,
          2,
          1,
          0,
          blockedCoords
        );
      }

      placeCornerCluster(map, room, ['chest_b', 'scroll_shelf_1x1', 'crate_a'], 2, blockedCoords);
    }

    // 7. Workshops, Map Archives, Bookbinding & Metalworking Bays
    else if (tags.has('workbench') || tags.has('table')) {
      const tableKey = isDamaged
        ? 'table_broken_2x1'
        : room.w >= 6 && room.h >= 6
          ? 'table_fancy_2x2'
          : 'table_rect_2x1';
      const tw = 2;
      const th = tableKey === 'table_fancy_2x2' ? 2 : 1;
      placeSolid(
        map,
        room,
        tableKey,
        Math.floor(room.cx - 1),
        Math.floor(room.cy - Math.floor(th / 2)),
        tw,
        th,
        0,
        blockedCoords
      );

      tryPlaceAlongNorthWall(map, room, 'cupboard_a_2x1', 2, 1, blockedCoords);
      placeCornerCluster(map, room, ['crate_a', 'barrel_a', 'chest_a', 'crate_b'], 3, blockedCoords);
    }

    // 8. Dry Goods Storage, Cellars, Depots & General Storerooms
    else if (tags.has('barrel') || tags.has('crate') || tags.has('sack')) {
      tryPlaceAlongNorthWall(map, room, 'cupboard_a2_2x1', 2, 1, blockedCoords);
      const storageKeys = tags.has('sack')
        ? ['barrel_a', 'sack_f1', 'crate_a', 'sack_h1', 'barrel_b', 'crate_b']
        : ['crate_a', 'barrel_a', 'crate_b', 'barrel_b', 'chest_a'];
      placeCornerCluster(map, room, storageKeys, Math.min(6, Math.floor((room.w * room.h) / 6)), blockedCoords);
    }

    // 9. Deep Ruined / Nursery / Scrap Rooms
    else {
      if (room.w >= 6 && room.h >= 6) {
        placeSolid(map, room, 'rubble_2x2', room.x, room.y, 2, 2, 0, blockedCoords);
      }
      placeCornerCluster(map, room, ['rubble_1x1', 'crate_b', 'barrel_b', 'rubble_1x1'], 4, blockedCoords);
    }

    // 10. Extra damage dressing: add slate rubble (and occasional broken table) in breached/deep rooms
    if (room.damaged || depth >= 4) {
      placeCornerCluster(map, room, ['rubble_1x1', 'rubble_1x1'], depth >= 4 ? 2 : 1, blockedCoords);
    }
  }
}
