import { CONFIG } from '../config.js';
import { getLevelTheme } from './LevelThemes.js';
import { TILE } from './TileTypes.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) >>> 0;
}

export function getFloorDisplayName(depth) {
  return getLevelTheme(depth).name;
}

function getTransitionFootprint(kind) {
  if (kind === 'grate') return { w: 2, h: 2 };
  if (kind === 'stairs_a') return { w: 1, h: 2 };
  return { w: 1, h: 1 };
}

/**
 * Procedural top-down 2D Candlekeep Lower Levels floor with progressive visual
 * decay themes, localized damaged rooms, up/down level transitions (slate stairs
 * or 2x2 broken grates), pillars, oriented doors, and widget brood spawns.
 */
export class DungeonMap {
  constructor(width = CONFIG.MAP_WIDTH, height = CONFIG.MAP_HEIGHT, depth = 1) {
    this.width = width;
    this.height = height;
    this.depth = depth;
    this.theme = getLevelTheme(depth);
    this.displayName = this.theme.name;

    this.tiles = new Uint8Array(width * height);
    this.variants = new Uint8Array(width * height);
    this.damagedMask = new Uint8Array(width * height); // 1 = localized damaged/breached area
    this.doorOrientations = new Map();
    this.explored = new Uint8Array(width * height);
    this.visible = new Uint8Array(width * height);
    this.lightLevel = new Float32Array(width * height);

    this.rooms = [];
    this.torches = [];
    this.spawn = { x: 2.5, y: 2.5 };
    this.returnSpawn = { x: 2.5, y: 2.5 }; // Where player appears when climbing UP from depth+1
    this.upTransition = null;   // { x, y, w, h, kind, cx, cy }
    this.downTransition = null; // { x, y, w, h, kind, cx, cy }
    this.enemySpawns = [];
    this.lootSpawns = [];
  }

  idx(x, y) {
    return y * this.width + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return TILE.VOID;
    return this.tiles[this.idx(x, y)];
  }

  setTile(x, y, tile) {
    if (!this.inBounds(x, y)) return;
    this.tiles[this.idx(x, y)] = tile;
  }

  isDamaged(x, y) {
    if (!this.inBounds(x, y)) return false;
    return this.damagedMask[this.idx(x, y)] === 1;
  }

  getDoorOrientation(x, y) {
    return this.doorOrientations.get(`${x},${y}`) || 'h';
  }

  toggleDoor(x, y) {
    const t = this.getTile(x, y);
    if (t === TILE.DOOR_CLOSED) {
      this.setTile(x, y, TILE.DOOR_OPEN);
      return 'opened';
    }
    if (t === TILE.DOOR_OPEN) {
      this.setTile(x, y, TILE.DOOR_CLOSED);
      return 'closed';
    }
    return null;
  }
}

export function generateDungeon(depth = 1) {
  const map = new DungeonMap(CONFIG.MAP_WIDTH, CONFIG.MAP_HEIGHT, depth);
  const theme = map.theme;
  const targetRooms = randInt(CONFIG.MIN_ROOMS, CONFIG.MAX_ROOMS);
  const attempts = 110;

  // 1. Carve non-overlapping rooms with >= 3 tile separation to avoid jammed double walls
  for (let i = 0; i < attempts && map.rooms.length < targetRooms; i++) {
    const w = randInt(CONFIG.ROOM_MIN_SIZE, CONFIG.ROOM_MAX_SIZE);
    const h = randInt(CONFIG.ROOM_MIN_SIZE, CONFIG.ROOM_MAX_SIZE);
    const x = randInt(2, map.width - w - 3);
    const y = randInt(2, map.height - h - 3);

    const candidate = {
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
      damaged: false,
    };

    const overlaps = map.rooms.some(
      (r) =>
        candidate.x <= r.x + r.w + 2 &&
        candidate.x + candidate.w + 2 >= r.x &&
        candidate.y <= r.y + r.h + 2 &&
        candidate.y + candidate.h + 2 >= r.y
    );

    if (!overlaps) {
      map.rooms.push(candidate);
      for (let ry = candidate.y; ry < candidate.y + candidate.h; ry++) {
        for (let rx = candidate.x; rx < candidate.x + candidate.w; rx++) {
          map.setTile(rx, ry, TILE.FLOOR);
        }
      }
    }
  }

  if (map.rooms.length < 2) {
    const fallbackRoom = { x: 4, y: 4, w: 8, h: 8, cx: 8, cy: 8, damaged: false };
    map.rooms.push(fallbackRoom);
    for (let ry = 4; ry < 12; ry++) {
      for (let rx = 4; rx < 12; rx++) {
        map.setTile(rx, ry, TILE.FLOOR);
      }
    }
  }

  // 2. Connect rooms sequentially with L-shaped corridors
  for (let i = 1; i < map.rooms.length; i++) {
    const prev = map.rooms[i - 1];
    const curr = map.rooms[i];
    carveCorridor(map, prev.cx, prev.cy, curr.cx, curr.cy);
  }

  if (map.rooms.length >= 5) {
    const a = map.rooms[randInt(0, map.rooms.length - 1)];
    const b = map.rooms[randInt(0, map.rooms.length - 1)];
    if (a !== b) {
      carveCorridor(map, a.cx, a.cy, b.cx, b.cy);
    }
  }

  // 3. Surround all FLOOR tiles with WALL tiles
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.getTile(x, y) !== TILE.VOID) continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1 && !touchesFloor; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (map.getTile(x + dx, y + dy) === TILE.FLOOR) {
            touchesFloor = true;
            break;
          }
        }
      }
      if (touchesFloor) {
        map.setTile(x, y, TILE.WALL);
      }
    }
  }

  // 4. Detect clean doorways at room entrances and place closed doors
  placeRoomDoors(map);

  // 5. Assign deterministic weathering hash (0..99)
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      map.variants[map.idx(x, y)] = tileHash(x, y) % 100;
    }
  }

  // 6. Pick entry room (rooms[0]) and farthest room for down transition
  const startRoom = map.rooms[0];
  let farthestRoom = map.rooms[map.rooms.length - 1];
  let bestDist = -1;
  for (const room of map.rooms) {
    const dist = Math.hypot(room.cx - startRoom.cx, room.cy - startRoom.cy);
    if (dist > bestDist) {
      bestDist = dist;
      farthestRoom = room;
    }
  }

  // 7. Mark localized "damaged / breached" rooms (even clean Level 1 has 1 breached room!)
  const damageCandidates = map.rooms.filter((r) => r !== startRoom);
  // Shuffle deterministically-ish and pick theme.damagedRoomCount rooms
  for (let i = damageCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [damageCandidates[i], damageCandidates[j]] = [damageCandidates[j], damageCandidates[i]];
  }
  // If downTransition is a broken grate, ensure the farthest room is marked damaged!
  const chosenDamaged = new Set();
  if (theme.downTransition === 'grate') {
    chosenDamaged.add(farthestRoom);
  }
  for (const room of damageCandidates) {
    if (chosenDamaged.size >= theme.damagedRoomCount) break;
    chosenDamaged.add(room);
  }

  for (const room of chosenDamaged) {
    room.damaged = true;
    // Mark room interior AND its surrounding 1-tile perimeter walls as damaged
    for (let ry = room.y - 1; ry <= room.y + room.h; ry++) {
      for (let rx = room.x - 1; rx <= room.x + room.w; rx++) {
        if (map.inBounds(rx, ry)) {
          map.damagedMask[map.idx(rx, ry)] = 1;
        }
      }
    }
  }

  // 8. Place UP transition in startRoom & DOWN transition in farthestRoom
  map.upTransition = placeTransitionInRoom(map, startRoom, theme.upTransition, TILE.STAIRS_UP);
  map.downTransition = placeTransitionInRoom(map, farthestRoom, theme.downTransition, TILE.STAIRS_DOWN);

  // Place player safely adjacent to the UP transition (and returnSpawn adjacent to DOWN transition)
  map.spawn = findSafeStandSpot(map, startRoom, map.upTransition);
  map.returnSpawn = findSafeStandSpot(map, farthestRoom, map.downTransition);

  // 9. Place torches, pillars, and Skitterwidget / Kiddywidget broods
  map.rooms.forEach((room, roomIdx) => {
    const ty = room.y - 1;
    for (let offset = 0; offset < room.w; offset++) {
      const candidateX =
        room.cx + (offset % 2 === 0 ? Math.floor(offset / 2) : -Math.ceil(offset / 2));
      if (
        candidateX >= room.x &&
        candidateX < room.x + room.w &&
        map.getTile(candidateX, ty) === TILE.WALL
      ) {
        map.torches.push({
          x: candidateX + 0.5,
          y: ty + 0.72,
          phase: Math.random() * Math.PI * 2,
        });
        break;
      }
    }

    // Symmetrical pillars in spacious rooms (avoiding transitions & spawn)
    if (room.w >= 7 && room.h >= 7) {
      const pillarSpots = [
        [room.x + 1, room.y + 1],
        [room.x + room.w - 2, room.y + 1],
        [room.x + 1, room.y + room.h - 2],
        [room.x + room.w - 2, room.y + room.h - 2],
      ];
      for (const [px, py] of pillarSpots) {
        if (px === Math.floor(map.spawn.x) && py === Math.floor(map.spawn.y)) continue;
        if (px === Math.floor(map.returnSpawn.x) && py === Math.floor(map.returnSpawn.y)) continue;
        if (map.getTile(px, py) === TILE.FLOOR) {
          map.setTile(px, py, TILE.PILLAR);
        }
      }
    }

    if (roomIdx === 0) return; // keep entry chamber safe

    const packRoll = Math.random();
    if (packRoll < 0.45) {
      spawnInRoom(map, room, 'skitterwidget');
      const kids = randInt(1, Math.min(3, 1 + Math.floor(depth * 0.6)));
      for (let k = 0; k < kids; k++) {
        spawnInRoom(map, room, 'kiddywidget');
      }
    } else if (packRoll < 0.78) {
      const kids = randInt(2, Math.min(4, 2 + Math.floor(depth * 0.5)));
      for (let k = 0; k < kids; k++) {
        spawnInRoom(map, room, 'kiddywidget');
      }
    } else {
      const adults = randInt(1, depth >= 2 ? 2 : 1);
      for (let a = 0; a < adults; a++) {
        spawnInRoom(map, room, 'skitterwidget');
      }
    }

    if (Math.random() < 0.65) {
      const lx = randInt(room.x + 1, room.x + room.w - 2);
      const ly = randInt(room.y + 1, room.y + room.h - 2);
      if (map.getTile(lx, ly) === TILE.FLOOR) {
        map.lootSpawns.push({
          x: lx + 0.5,
          y: ly + 0.5,
          kind:
            Math.random() < 0.72 ? 'gold' : Math.random() < 0.6 ? 'hp_potion' : 'mp_potion',
          amount: randInt(8, 22) * depth,
        });
      }
    }
  });

  return map;
}

function placeTransitionInRoom(map, room, kind, tileType) {
  const fp = getTransitionFootprint(kind);
  // Center footprint cleanly inside the room with 1-tile walking margin around it
  const x = Math.max(room.x + 1, Math.min(room.x + room.w - fp.w - 1, Math.floor(room.cx - fp.w / 2)));
  const y = Math.max(room.y + 1, Math.min(room.y + room.h - fp.h - 1, Math.floor(room.cy - fp.h / 2)));

  for (let dy = 0; dy < fp.h; dy++) {
    for (let dx = 0; dx < fp.w; dx++) {
      map.setTile(x + dx, y + dy, tileType);
    }
  }

  return {
    x,
    y,
    w: fp.w,
    h: fp.h,
    kind,
    cx: x + fp.w / 2,
    cy: y + fp.h / 2,
  };
}

function findSafeStandSpot(map, room, transition) {
  // Prefer standing just south or east of the transition piece on clean FLOOR
  const candidates = [
    [transition.x, transition.y + transition.h],
    [transition.x + transition.w, transition.y],
    [transition.x - 1, transition.y],
    [transition.x, transition.y - 1],
    [room.cx, room.cy],
  ];
  for (const [cx, cy] of candidates) {
    if (
      cx >= room.x &&
      cx < room.x + room.w &&
      cy >= room.y &&
      cy < room.y + room.h &&
      map.getTile(cx, cy) === TILE.FLOOR
    ) {
      return { x: cx + 0.5, y: cy + 0.5 };
    }
  }
  return { x: transition.cx, y: transition.cy };
}

function spawnInRoom(map, room, kind) {
  for (let tries = 0; tries < 8; tries++) {
    const ex = randInt(room.x + 1, room.x + room.w - 2);
    const ey = randInt(room.y + 1, room.y + room.h - 2);
    if (map.getTile(ex, ey) !== TILE.FLOOR) continue;
    const occupied = map.enemySpawns.some(
      (s) => Math.floor(s.x) === ex && Math.floor(s.y) === ey
    );
    if (!occupied) {
      map.enemySpawns.push({ x: ex + 0.5, y: ey + 0.5, kind });
      return;
    }
  }
}

function carveCorridor(map, x1, y1, x2, y2) {
  const horizFirst = Math.random() < 0.5;
  if (horizFirst) {
    carveH(map, x1, x2, y1);
    carveV(map, y1, y2, x2);
  } else {
    carveV(map, y1, y2, x1);
    carveH(map, x1, x2, y2);
  }
}

function carveH(map, x1, x2, y) {
  const start = Math.min(x1, x2);
  const end = Math.max(x1, x2);
  for (let x = start; x <= end; x++) {
    map.setTile(x, y, TILE.FLOOR);
  }
}

function carveV(map, y1, y2, x) {
  const start = Math.min(y1, y2);
  const end = Math.max(y1, y2);
  for (let y = start; y <= end; y++) {
    map.setTile(x, y, TILE.FLOOR);
  }
}

function placeRoomDoors(map) {
  const placed = new Set();

  for (const room of map.rooms) {
    const candidates = [];

    for (let x = room.x; x < room.x + room.w; x++) {
      candidates.push({ x, y: room.y - 1, orient: 'h' });
      candidates.push({ x, y: room.y + room.h, orient: 'h' });
    }
    for (let y = room.y; y < room.y + room.h; y++) {
      candidates.push({ x: room.x - 1, y, orient: 'v' });
      candidates.push({ x: room.x + room.w, y, orient: 'v' });
    }

    for (const c of candidates) {
      if (map.getTile(c.x, c.y) !== TILE.FLOOR) continue;

      const nearExisting =
        placed.has(`${c.x - 1},${c.y}`) ||
        placed.has(`${c.x + 1},${c.y}`) ||
        placed.has(`${c.x},${c.y - 1}`) ||
        placed.has(`${c.x},${c.y + 1}`);
      if (nearExisting) continue;

      if (c.orient === 'h') {
        const leftWall = map.getTile(c.x - 1, c.y) === TILE.WALL;
        const rightWall = map.getTile(c.x + 1, c.y) === TILE.WALL;
        const upFloor = map.getTile(c.x, c.y - 1) === TILE.FLOOR;
        const downFloor = map.getTile(c.x, c.y + 1) === TILE.FLOOR;

        if (leftWall && rightWall && upFloor && downFloor) {
          map.setTile(c.x, c.y, TILE.DOOR_CLOSED);
          map.doorOrientations.set(`${c.x},${c.y}`, 'h');
          placed.add(`${c.x},${c.y}`);
        }
      } else {
        const upWall = map.getTile(c.x, c.y - 1) === TILE.WALL;
        const downWall = map.getTile(c.x, c.y + 1) === TILE.WALL;
        const leftFloor = map.getTile(c.x - 1, c.y) === TILE.FLOOR;
        const rightFloor = map.getTile(c.x + 1, c.y) === TILE.FLOOR;

        if (upWall && downWall && leftFloor && rightFloor) {
          map.setTile(c.x, c.y, TILE.DOOR_CLOSED);
          map.doorOrientations.set(`${c.x},${c.y}`, 'v');
          placed.add(`${c.x},${c.y}`);
        }
      }
    }
  }
}
