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

/**
 * Generates a procedural top-down 2D dungeon floor with rooms, stone corridors,
 * walls, correctly oriented doorways, descending stairs, wall torches, and spawn data.
 */
export class DungeonMap {
  constructor(width = CONFIG.MAP_WIDTH, height = CONFIG.MAP_HEIGHT, depth = 1) {
    this.width = width;
    this.height = height;
    this.depth = depth;

    this.tiles = new Uint8Array(width * height); // defaults to TILE.VOID
    this.variants = new Uint8Array(width * height); // deterministic floor variant 0..2
    this.doorOrientations = new Map(); // key "x,y" -> 'h' | 'v'
    this.explored = new Uint8Array(width * height);
    this.visible = new Uint8Array(width * height);
    this.lightLevel = new Float32Array(width * height);

    this.rooms = [];
    this.torches = [];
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
  const attempts = 90;

  // 1. Carve non-overlapping rooms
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
        candidate.x <= r.x + r.w + 1 &&
        candidate.x + candidate.w + 1 >= r.x &&
        candidate.y <= r.y + r.h + 1 &&
        candidate.y + candidate.h + 1 >= r.y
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

  // Fallback guarantee if RNG ever produces fewer than 2 rooms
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

  // Add 1-2 extra loop corridors for richer Diablo-style exploration
  if (map.rooms.length >= 4) {
    const extraCount = Math.min(2, Math.floor(map.rooms.length / 4));
    for (let e = 0; e < extraCount; e++) {
      const a = map.rooms[randInt(0, map.rooms.length - 1)];
      const b = map.rooms[randInt(0, map.rooms.length - 1)];
      if (a !== b) {
        carveCorridor(map, a.cx, a.cy, b.cx, b.cy);
      }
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

  // 5. Assign deterministic floor tile variants (mostly base floor, ~28% weathered variants)
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const h = tileHash(x, y) % 100;
      let variant = 0;
      if (h < 16) variant = 1;
      else if (h < 28) variant = 2;
      map.variants[map.idx(x, y)] = variant;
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

  // 7. Place flickering wall torches inside rooms & spawn enemies / loot in non-start rooms
  map.rooms.forEach((room, roomIdx) => {
    // Find a solid wall along the north edge for a flickering torch sconce
    const ty = room.y - 1;
    for (let offset = 0; offset < room.w; offset++) {
      const candidateX = room.cx + (offset % 2 === 0 ? Math.floor(offset / 2) : -Math.ceil(offset / 2));
      if (candidateX >= room.x && candidateX < room.x + room.w && map.getTile(candidateX, ty) === TILE.WALL) {
        map.torches.push({ x: candidateX + 0.5, y: ty + 0.72, phase: Math.random() * Math.PI * 2 });
        break;
      }
    }

    if (roomIdx === 0) return; // keep starting room safe

    const enemyCount = randInt(1, Math.min(3, 1 + Math.floor(depth * 0.7)));
    for (let i = 0; i < enemyCount; i++) {
      const ex = randInt(room.x + 1, room.x + room.w - 2);
      const ey = randInt(room.y + 1, room.y + room.h - 2);
      if (ex === map.stairs.x && ey === map.stairs.y) continue;
      map.enemySpawns.push({
        x: ex + 0.5,
        y: ey + 0.5,
        kind: pickEnemyKind(depth),
      });
    }

    // Occasional gold pile or potion drop
    if (Math.random() < 0.65) {
      const lx = randInt(room.x + 1, room.x + room.w - 2);
      const ly = randInt(room.y + 1, room.y + room.h - 2);
      if (lx !== map.stairs.x || ly !== map.stairs.y) {
        map.lootSpawns.push({
          x: lx + 0.5,
          y: ly + 0.5,
          kind: Math.random() < 0.72 ? 'gold' : Math.random() < 0.6 ? 'hp_potion' : 'mp_potion',
          amount: randInt(8, 22) * depth,
        });
      }
    }
  });

  return map;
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
    // Check perimeter just outside each room edge for 1-tile corridor throats
    const candidates = [];

    // North & south edges (horizontal doors)
    for (let x = room.x; x < room.x + room.w; x++) {
      candidates.push({ x, y: room.y - 1, orient: 'h' });
      candidates.push({ x, y: room.y + room.h, orient: 'h' });
    }
    // West & east edges (vertical doors)
    for (let y = room.y; y < room.y + room.h; y++) {
      candidates.push({ x: room.x - 1, y, orient: 'v' });
      candidates.push({ x: room.x + room.w, y, orient: 'v' });
    }

    for (const c of candidates) {
      if (map.getTile(c.x, c.y) !== TILE.FLOOR) continue;

      // Avoid adjacent double doors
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

function pickEnemyKind(depth) {
  const roll = Math.random();
  if (depth >= 2 && roll < 0.25) return 'cultist';
  if (roll < 0.62) return 'skitterer';
  return 'skeleton';
}
