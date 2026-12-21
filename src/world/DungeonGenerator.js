import { CONFIG } from '../config.js';
import { TILE } from './TileTypes.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) >>> 0;
}

const CANDLEKEEP_FLOORS = [
  'Inner Ward — Lower Stacks',
  'Restricted Vaults — Sublevel 2',
  'Custodial Tunnels — Sublevel 3',
  'Barn Door Foundations — Sublevel 4',
  'Deep Underlevel — Nesting Halls',
];

export function getFloorDisplayName(depth) {
  if (depth >= 1 && depth <= CANDLEKEEP_FLOORS.length) {
    return CANDLEKEEP_FLOORS[depth - 1];
  }
  return `Candlekeep Underlevel — Depth ${depth}`;
}

/**
 * Procedural top-down 2D Candlekeep Lower Levels floor with cleanly spaced
 * rooms, corridors, modular walls, stone pillars, oriented doors, and
 * Skitterwidget / Kiddywidget brood spawns.
 */
export class DungeonMap {
  constructor(width = CONFIG.MAP_WIDTH, height = CONFIG.MAP_HEIGHT, depth = 1) {
    this.width = width;
    this.height = height;
    this.depth = depth;
    this.displayName = getFloorDisplayName(depth);

    this.tiles = new Uint8Array(width * height);
    this.variants = new Uint8Array(width * height);
    this.doorOrientations = new Map();
    this.explored = new Uint8Array(width * height);
    this.visible = new Uint8Array(width * height);
    this.lightLevel = new Float32Array(width * height);

    this.rooms = [];
    this.torches = [];
    this.floorDecals = [];
    this.spawn = { x: 2, y: 2 };
    this.stairs = { x: 4, y: 4 };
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
    const fallbackRoom = { x: 4, y: 4, w: 8, h: 8, cx: 8, cy: 8 };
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

  // Add 1 extra loop corridor for tactical exploration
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

  // 6. Player spawn in first room, stairs in farthest room
  const startRoom = map.rooms[0];
  map.spawn = { x: startRoom.cx + 0.5, y: startRoom.cy + 0.5 };

  let farthestRoom = map.rooms[map.rooms.length - 1];
  let bestDist = -1;
  for (const room of map.rooms) {
    const dist = Math.hypot(room.cx - startRoom.cx, room.cy - startRoom.cy);
    if (dist > bestDist) {
      bestDist = dist;
      farthestRoom = room;
    }
  }

  map.stairs = { x: farthestRoom.cx, y: farthestRoom.cy };
  map.setTile(farthestRoom.cx, farthestRoom.cy, TILE.STAIRS_DOWN);

  // 7. Place torches, pillars, grates, and Skitterwidget / Kiddywidget broods
  let grateCount = 0;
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

    if (room.w >= 7 && room.h >= 7) {
      const pillarSpots = [
        [room.x + 1, room.y + 1],
        [room.x + room.w - 2, room.y + 1],
        [room.x + 1, room.y + room.h - 2],
        [room.x + room.w - 2, room.y + room.h - 2],
      ];
      for (const [px, py] of pillarSpots) {
        if (px === room.cx && py === room.cy) continue;
        if (px === map.stairs.x && py === map.stairs.y) continue;
        if (map.getTile(px, py) === TILE.FLOOR) {
          map.setTile(px, py, TILE.PILLAR);
        }
      }
    }

    if (
      roomIdx > 0 &&
      room !== farthestRoom &&
      grateCount < 2 &&
      room.w >= 6 &&
      room.h >= 6 &&
      Math.random() < 0.45
    ) {
      map.floorDecals.push({
        key: 'floor_broken_cell',
        x: room.cx - 1,
        y: room.cy - 1,
        w: 2,
        h: 2,
      });
      grateCount++;
    }

    if (roomIdx === 0) return; // keep entry chamber safe

    // Spawn Skitterwidget & Kiddywidget broods (no cultists or golems)
    const packRoll = Math.random();
    if (packRoll < 0.45) {
      // Protective parent Skitterwidget + 1-2 Kiddywidget offspring
      spawnInRoom(map, room, 'skitterwidget');
      const kids = randInt(1, Math.min(3, 1 + Math.floor(depth * 0.6)));
      for (let k = 0; k < kids; k++) {
        spawnInRoom(map, room, 'kiddywidget');
      }
    } else if (packRoll < 0.78) {
      // Pack of Kiddywidgets scurrying through the library stacks
      const kids = randInt(2, Math.min(4, 2 + Math.floor(depth * 0.5)));
      for (let k = 0; k < kids; k++) {
        spawnInRoom(map, room, 'kiddywidget');
      }
    } else {
      // 1-2 full-grown Skitterwidgets patrolling
      const adults = randInt(1, depth >= 2 ? 2 : 1);
      for (let a = 0; a < adults; a++) {
        spawnInRoom(map, room, 'skitterwidget');
      }
    }

    // Standard gold & potion drops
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
