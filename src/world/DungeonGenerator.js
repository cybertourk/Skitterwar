import { CONFIG } from '../config.js';
import { AVOWED_RIDDLES, THIRD_EYE_TOMES } from '../data/LoreData.js';
import { populateDungeonFurniture } from './FurniturePlacer.js';
import { getLevelTheme } from './LevelThemes.js';
import { getFloorBlueprintSet } from './RoomBlueprints.js';
import { TILE, isSolidTile } from './TileTypes.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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
 * Architectural Candlekeep Lower Levels floor map.
 * Every carved room and gallery has a semantic zone (name, note, furnitureTags,
 * furnitureAnchors) tracked per-tile via `zoneIds` so the HUD always knows
 * exactly which room the hero is exploring.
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
    this.damagedMask = new Uint8Array(width * height);
    this.zoneIds = new Int16Array(width * height).fill(-1);
    this.doorOrientations = new Map();
    this.crushedDoors = new Set(); // "x,y" keys of doors collapsed by rubble
    this.lockedDoors = new Map(); // "x,y" -> { x, y, kind: 'riddle'|'key', secret, unlocked, riddle?, roomName, fromRoomName?, bypassFor? }
    this.wallCracks = new Map(); // "x,y" -> { x, y, orient: 'h'|'v', lockX, lockY, roomName } (Tiny Rat/Spider passable wall crack)
    this.explored = new Uint8Array(width * height);
    this.visible = new Uint8Array(width * height);
    this.lightLevel = new Float32Array(width * height);

    this.zones = []; // Rooms & hallways with semantic names and furniture anchors
    this.rooms = []; // Room zones only (subset of zones)
    this.furniture = []; // Placed rugs, deity inlays, and solid room furniture props
    this.statues = []; // Interactive hooded slate statues (sparse 0-2 per floor)
    this.secretVaults = []; // Concealed Avowed strongboxes unlocked only by Wayfinder Pointing Statues
    this.candleLights = []; // Flickering warm altar & desk candle flame coordinates
    this.searchables = []; // Interactive furniture caches (tomes, keys, rations, gold)
    this.torches = [];
    this.spawn = { x: 2.5, y: 2.5 };
    this.returnSpawn = { x: 2.5, y: 2.5 };
    this.upTransition = null;
    this.downTransition = null;
    this.enemySpawns = [];
    this.nestSpawns = [];
    this.lootSpawns = [];
    this.tomesTotal = 3;
    this.tomesFound = 0;
    this.floorRiddle = null;
    this.clueTomeId = null;
    this.merchant = null;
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

  isVisible(x, y) {
    if (!this.inBounds(x, y)) return false;
    return this.visible[this.idx(x, y)] === 1;
  }

  getZoneAt(x, y) {
    if (!this.inBounds(x, y)) return null;
    const zId = this.zoneIds[this.idx(x, y)];
    return zId >= 0 ? this.zones[zId] : null;
  }

  getDoorOrientation(x, y) {
    return this.doorOrientations.get(`${x},${y}`) || 'h';
  }

  isCrushedDoor(x, y) {
    return this.crushedDoors.has(`${x},${y}`);
  }

  getDoorLock(x, y) {
    const lock = this.lockedDoors.get(`${x},${y}`);
    return lock && !lock.unlocked ? lock : null;
  }

  unlockDoor(x, y) {
    const lock = this.lockedDoors.get(`${x},${y}`);
    if (lock) {
      lock.unlocked = true;
    }
    if (this.getTile(x, y) === TILE.DOOR_CLOSED) {
      this.setTile(x, y, TILE.DOOR_OPEN);
      return true;
    }
    return false;
  }

  toggleDoor(x, y) {
    if (this.isCrushedDoor(x, y)) return 'crushed';
    if (this.getDoorLock(x, y)) return 'locked';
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

  getWallCrack(x, y) {
    return this.wallCracks.get(`${x},${y}`) || null;
  }

  isWallCrack(x, y) {
    return this.wallCracks.has(`${x},${y}`);
  }

  /**
   * Checks whether an entity bounding box [cx-r, cx+r] x [cy-r, cy+r] hits
   * structural walls, void, pillars (tight visual 0.42×0.42 core), or closed doors
   * (ignoring furniture so nimble familiars like Ash and Tiny Rat/Spider forms can
   * pass across/under desks, beds, and tables; Tiny beasts can also walk through wall cracks).
   */
  collidesWithStructure(cx, cy, r, canUseWallCracks = false) {
    const minTx = Math.floor(cx - r);
    const maxTx = Math.floor(cx + r);
    const minTy = Math.floor(cy - r);
    const maxTy = Math.floor(cy + r);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = this.getTile(tx, ty);
        if (tile === TILE.PILLAR) {
          // Stone pillars visually occupy ~0.29..0.71 inside their 1x1 tile
          if (
            cx + r > tx + 0.29 &&
            cx - r < tx + 0.71 &&
            cy + r > ty + 0.29 &&
            cy - r < ty + 0.71
          ) {
            return true;
          }
          continue;
        }
        if (canUseWallCracks && tile === TILE.WALL && this.isWallCrack(tx, ty)) {
          continue;
        }
        if (tile !== TILE.FURNITURE && isSolidTile(tile)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Checks whether an entity bounding box [cx-r, cx+r] x [cy-r, cy+r] hits
   * structural walls/pillars/closed doors OR a furniture prop's tight visual hitbox(es).
   */
  collidesWithSolid(cx, cy, r, options = null) {
    const canUseWallCracks = Boolean(options && options.canUseWallCracks);
    if (this.collidesWithStructure(cx, cy, r, canUseWallCracks)) {
      return true;
    }
    if (options && options.ignoreFurniture) {
      return false;
    }
    for (const f of this.furniture) {
      if (!f.solid) continue;
      if (f.hitboxes && f.hitboxes.length > 0) {
        for (const hb of f.hitboxes) {
          if (cx + r > hb.minX && cx - r < hb.maxX && cy + r > hb.minY && cy - r < hb.maxY) {
            return true;
          }
        }
      } else if (f.hitbox) {
        const hb = f.hitbox;
        if (cx + r > hb.minX && cx - r < hb.maxX && cy + r > hb.minY && cy - r < hb.maxY) {
          return true;
        }
      }
    }
    return false;
  }
}

/**
 * Generates an intentional, architecturally coherent Candlekeep lower level:
 * - A 2-tile-wide main stone gallery spine running East–West
 * - Dedicated Entry Stairwell (West) and Exit/Descent Chamber (East)
 * - 1–2 perpendicular side wing corridors (North Wing & South Wing)
 * - Tightly fitted, purpose-named Candlekeep rooms sharing crisp 1-tile walls
 *   with centered doorways and occasional logical room-to-room doors
 * - Pre-computed furniture anchor slots per room for upcoming furniture art
 */
export function generateDungeon(depth = 1, options = {}) {
  const map = new DungeonMap(CONFIG.MAP_WIDTH, CONFIG.MAP_HEIGHT, depth);
  const theme = map.theme;
  const blueprints = getFloorBlueprintSet(depth);
  const usedAcrossFloors = options.usedRoomNames instanceof Set ? options.usedRoomNames : null;
  const usedOnThisFloor = new Set();

  const plannedDoors = []; // { x, y, orient: 'h' | 'v' }
  const occupiedRects = []; // Used to keep wing chambers cleanly non-overlapping

  const registerZone = (rect, meta) => {
    const id = map.zones.length;
    const zone = {
      id,
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      cx: Math.floor(rect.x + rect.w / 2),
      cy: Math.floor(rect.y + rect.h / 2),
      kind: meta.kind, // 'entry' | 'exit' | 'hall' | 'room'
      name: meta.name,
      note: meta.note || '',
      furnitureTags: meta.furnitureTags || [],
      furnitureAnchors: [],
      damaged: false,
      discovered: false,
    };

    map.zones.push(zone);
    if (meta.kind !== 'hall') {
      map.rooms.push(zone);
    }
    occupiedRects.push(rect);

    for (let ry = rect.y; ry < rect.y + rect.h; ry++) {
      for (let rx = rect.x; rx < rect.x + rect.w; rx++) {
        map.setTile(rx, ry, TILE.FLOOR);
        map.zoneIds[map.idx(rx, ry)] = id;
      }
    }
    return zone;
  };

  const canPlaceRect = (x, y, w, h) => {
    if (x < 2 || y < 2 || x + w > map.width - 2 || y + h > map.height - 2) return false;
    // Allow crisp 1-tile shared walls (strictly >= 1 tile gap between carved interiors)
    for (const r of occupiedRects) {
      if (x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y) {
        return false;
      }
    }
    return true;
  };

  // Strictly ordered pools so primary-tier unseen rooms are ALWAYS picked first
  // (matching size if available, otherwise any size) before ever touching spillover or repeats.
  const primaryFresh = [];
  const staplesSeen = [];
  const primarySeen = [];
  for (const bp of shuffle(blueprints.rooms)) {
    if (!usedAcrossFloors || !usedAcrossFloors.has(bp.name)) {
      primaryFresh.push(bp);
    } else if (bp.allowRepeatAcrossFloors) {
      staplesSeen.push(bp);
    } else {
      primarySeen.push(bp);
    }
  }
  const spilloverFresh = shuffle(blueprints.spilloverRooms || []).filter(
    (bp) => !usedAcrossFloors || !usedAcrossFloors.has(bp.name)
  );
  const mixedPrimary = [...primaryFresh];
  if (staplesSeen.length > 0 && Math.random() < 0.3) {
    const insertAt = randInt(0, mixedPrimary.length);
    mixedPrimary.splice(insertAt, 0, staplesSeen[0]);
  }
  const orderedPools = [mixedPrimary, spilloverFresh, primarySeen];

  const takeRoomBlueprint = (preferredSize = null) => {
    for (const pool of orderedPools) {
      if (preferredSize) {
        const sizeIdx = pool.findIndex(
          (bp) => bp.size === preferredSize && !usedOnThisFloor.has(bp.name)
        );
        if (sizeIdx !== -1) {
          const [picked] = pool.splice(sizeIdx, 1);
          usedOnThisFloor.add(picked.name);
          if (usedAcrossFloors) usedAcrossFloors.add(picked.name);
          return picked;
        }
      }
      const anyIdx = pool.findIndex((bp) => !usedOnThisFloor.has(bp.name));
      if (anyIdx !== -1) {
        const [picked] = pool.splice(anyIdx, 1);
        usedOnThisFloor.add(picked.name);
        if (usedAcrossFloors) usedAcrossFloors.add(picked.name);
        return picked;
      }
    }
    const fallback = blueprints.rooms[usedOnThisFloor.size % blueprints.rooms.length];
    return { ...fallback };
  };

  // 1. Main 2-tile-wide East-West Gallery Spine
  const spineY = 21; // rows 21..22
  const spineH = 2;
  const spineX = 11;
  const spineW = 34; // cols 11..44
  const mainHallMeta = blueprints.halls[0] || { name: 'Main Gallery', note: 'Vaulted stone passage' };
  const mainHall = registerZone(
    { x: spineX, y: spineY, w: spineW, h: spineH },
    { kind: 'hall', name: mainHallMeta.name, note: mainHallMeta.note }
  );

  // 2. Carve West & East gallery end chambers (roles assigned randomly after all wings are carved)
  const endW = 6;
  const endH = 6;
  const westEndRoom = registerZone(
    { x: spineX - endW - 1, y: spineY - 2, w: endW, h: endH },
    { kind: 'room', name: 'West Terminal', note: '', furnitureTags: [] }
  );
  plannedDoors.push({ x: spineX - 1, y: spineY, orient: 'v' });

  const eastEndRoom = registerZone(
    { x: spineX + spineW + 1, y: spineY - 2, w: endW, h: endH },
    { kind: 'room', name: 'East Terminal', note: '', furnitureTags: [] }
  );
  plannedDoors.push({ x: spineX + spineW, y: spineY, orient: 'v' });

  // 3. Branching Side Wing Corridors (North Wing and South Wing)
  // Positioned cleanly along the spine so rooms pack flush on both sides of each wing!
  const northWingX = randInt(22, 31); // 2 tiles wide: northWingX..northWingX+1
  const northWingLen = randInt(8, 10);
  const northHallMeta = blueprints.halls[1] || { name: 'North Wing Corridor', note: 'Side stone passage' };
  const northWingRect = {
    x: northWingX,
    y: spineY - northWingLen,
    w: 2,
    h: northWingLen,
  };
  const northWing = registerZone(northWingRect, {
    kind: 'hall',
    name: northHallMeta.name,
    note: northHallMeta.note,
  });

  // 90% chance for a second South Wing corridor (gives rich 4-way layouts with varied exit wings!)
  const hasSouthWing = Math.random() < 0.9;
  let southWing = null;
  let southWingX = -1;
  if (hasSouthWing) {
    southWingX = Math.random() < 0.45 ? northWingX : randInt(21, 32);
    const southWingLen = randInt(8, 10);
    const southHallMeta = blueprints.halls[2] || { name: 'South Wing Corridor', note: 'Side stone passage' };
    southWing = registerZone(
      { x: southWingX, y: spineY + spineH, w: 2, h: southWingLen },
      { kind: 'hall', name: southHallMeta.name, note: southHallMeta.note }
    );
  }

  // 4. Pack purposeful rooms cleanly along horizontal gallery segments
  // Each segment [segStart..segEnd] is subdivided into 1–3 tightly adjoining rooms
  // sharing 1-tile dividing walls and opening onto the gallery with a centered door.
  const packStripRooms = (segStart, segEnd, side) => {
    const segLen = segEnd - segStart + 1;
    if (segLen < 5) return [];

    // Choose 1, 2, or 3 room widths summing neatly with 1-tile dividers between them
    const widths = [];
    if (segLen >= 19) {
      const w1 = randInt(5, 7);
      const w2 = randInt(5, 7);
      const w3 = segLen - w1 - w2 - 2;
      if (w3 >= 5) widths.push(w1, w2, w3);
      else widths.push(Math.floor((segLen - 1) / 2), segLen - 1 - Math.floor((segLen - 1) / 2));
    } else if (segLen >= 11) {
      const w1 = randInt(5, Math.min(8, segLen - 6));
      const w2 = segLen - w1 - 1;
      widths.push(w1, w2);
    } else {
      widths.push(segLen);
    }

    const created = [];
    let cursorX = segStart;
    for (const rw of widths) {
      const rh = randInt(5, 7);
      const ry = side === 'north' ? spineY - 1 - rh : spineY + spineH + 1;

      if (canPlaceRect(cursorX, ry, rw, rh)) {
        const sizeHint = rw * rh >= 42 ? 'large' : rw * rh <= 30 ? 'small' : 'medium';
        const bp = takeRoomBlueprint(sizeHint);
        const room = registerZone(
          { x: cursorX, y: ry, w: rw, h: rh },
          {
            kind: 'room',
            name: bp.name,
            note: bp.note,
            furnitureTags: bp.furnitureTags,
          }
        );

        // One centered doorway on the 1-tile wall separating this room from the Main Gallery
        const doorY = side === 'north' ? spineY - 1 : spineY + spineH;
        const doorX = Math.floor(room.x + room.w / 2);
        plannedDoors.push({ x: doorX, y: doorY, orient: 'h' });
        created.push(room);
      }
      cursorX += rw + 1; // crisp 1-tile dividing wall before next room
    }

    // Occasionally add ONE interior connecting door between two adjacent rooms (e.g. Study <-> Storage)
    if (created.length >= 2 && Math.random() < 0.45) {
      const a = created[0];
      const b = created[1];
      if (b.x === a.x + a.w + 1) {
        const overlapTop = Math.max(a.y, b.y) + 1;
        const overlapBot = Math.min(a.y + a.h, b.y + b.h) - 2;
        if (overlapBot >= overlapTop) {
          const connectY = Math.floor((overlapTop + overlapBot) / 2);
          plannedDoors.push({ x: a.x + a.w, y: connectY, orient: 'v' });
        }
      }
    }

    return created;
  };

  // Pack North side of Main Gallery (left & right of North Wing)
  packStripRooms(spineX, northWingX - 2, 'north');
  packStripRooms(northWingX + 3, spineX + spineW - 1, 'north');

  // Pack South side of Main Gallery
  if (hasSouthWing) {
    packStripRooms(spineX, southWingX - 2, 'south');
    packStripRooms(southWingX + 3, spineX + spineW - 1, 'south');
  } else {
    packStripRooms(spineX + 1, spineX + spineW - 2, 'south');
  }

  // 5. Cap the North Wing & South Wing with grand terminal chambers
  let northCapRoom = null;
  const northCapW = randInt(7, 9);
  const northCapH = randInt(5, 7);
  const northCapX = Math.max(3, Math.min(map.width - northCapW - 3, northWingX - Math.floor((northCapW - 2) / 2)));
  const northCapY = northWing.y - 1 - northCapH;
  if (canPlaceRect(northCapX, northCapY, northCapW, northCapH)) {
    northCapRoom = registerZone(
      { x: northCapX, y: northCapY, w: northCapW, h: northCapH },
      { kind: 'room', name: 'North Terminal', note: '', furnitureTags: [] }
    );
    plannedDoors.push({ x: northWingX, y: northWing.y - 1, orient: 'h' });
  }

  let southCapRoom = null;
  if (southWing) {
    const southCapW = randInt(7, 9);
    const southCapH = randInt(5, 7);
    const southCapX = Math.max(3, Math.min(map.width - southCapW - 3, southWingX - Math.floor((southCapW - 2) / 2)));
    const southCapY = southWing.y + southWing.h + 1;
    if (canPlaceRect(southCapX, southCapY, southCapW, southCapH)) {
      southCapRoom = registerZone(
        { x: southCapX, y: southCapY, w: southCapW, h: southCapH },
        { kind: 'room', name: 'South Terminal', note: '', furnitureTags: [] }
      );
      plannedDoors.push({ x: southWingX, y: southWing.y + southWing.h, orient: 'h' });
    }
  }

  // 5b. Randomly assign Entry Stairwell & Descent Exit across the floor's wing ends and far chambers
  // so the level exit is NEVER predictably stuck at the right end of the map!
  const terminalRooms = [westEndRoom, eastEndRoom, northCapRoom, southCapRoom].filter(Boolean);
  const startRoom = terminalRooms[randInt(0, terminalRooms.length - 1)];

  // Candidate exits: prefer far terminal wing caps + any distant chambers (>= 15 tiles away from spawn)
  const distFromStart = (r) => Math.hypot(r.cx - startRoom.cx, r.cy - startRoom.cy);
  const farTerminals = terminalRooms.filter((r) => r !== startRoom && distFromStart(r) >= 15);
  const farOtherRooms = map.rooms.filter(
    (r) => r !== startRoom && !terminalRooms.includes(r) && distFromStart(r) >= 18
  );
  // Build a balanced pool (terminal wing caps + up to 2 far side rooms) so exits can appear North, South, West, East, or deep side vaults
  const exitPool = [...farTerminals, ...shuffle(farOtherRooms).slice(0, 2)];
  const exitRoom =
    exitPool.length > 0
      ? exitPool[randInt(0, exitPool.length - 1)]
      : map.rooms
          .filter((r) => r !== startRoom)
          .sort((a, b) => distFromStart(b) - distFromStart(a))[0];

  // Apply Entry / Exit metadata, and assign fresh room blueprints to unused terminal chambers
  startRoom.kind = 'entry';
  startRoom.name = blueprints.entry.name;
  startRoom.note = blueprints.entry.note;
  startRoom.furnitureTags = blueprints.entry.furnitureTags || [];

  exitRoom.kind = 'exit';
  exitRoom.name = blueprints.exit.name;
  exitRoom.note = blueprints.exit.note;
  exitRoom.furnitureTags = blueprints.exit.furnitureTags || [];

  for (const term of terminalRooms) {
    if (term === startRoom || term === exitRoom) continue;
    const sizeHint = term.w * term.h >= 40 ? 'large' : 'medium';
    const bp = takeRoomBlueprint(sizeHint);
    term.kind = 'room';
    term.name = bp.name;
    term.note = bp.note;
    term.furnitureTags = bp.furnitureTags || [];
  }

  // 6. Surround all carved floor tiles with crisp 1-tile WALL masonry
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

  // 7. Stamp all intentionally placed doorways (guaranteed crisp 1-tile flanked walls)
  for (const d of plannedDoors) {
    if (!map.inBounds(d.x, d.y)) continue;
    const validH =
      d.orient === 'h' &&
      map.getTile(d.x - 1, d.y) === TILE.WALL &&
      map.getTile(d.x + 1, d.y) === TILE.WALL &&
      map.getTile(d.x, d.y - 1) === TILE.FLOOR &&
      map.getTile(d.x, d.y + 1) === TILE.FLOOR;
    const validV =
      d.orient === 'v' &&
      map.getTile(d.x, d.y - 1) === TILE.WALL &&
      map.getTile(d.x, d.y + 1) === TILE.WALL &&
      map.getTile(d.x - 1, d.y) === TILE.FLOOR &&
      map.getTile(d.x + 1, d.y) === TILE.FLOOR;

    if (validH || validV) {
      map.setTile(d.x, d.y, TILE.DOOR_CLOSED);
      map.doorOrientations.set(`${d.x},${d.y}`, d.orient);
    }
  }

  // 8. Deterministic weathering hash (0..99)
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      map.variants[map.idx(x, y)] = tileHash(x, y) % 100;
    }
  }

  // 9. Mark localized "damaged / breached" rooms according to floor depth theme
  const damageCandidates = shuffle(map.rooms.filter((r) => r !== startRoom));
  const chosenDamaged = new Set();
  if (theme.downTransition === 'grate') {
    chosenDamaged.add(exitRoom);
  }
  for (const room of damageCandidates) {
    if (chosenDamaged.size >= theme.damagedRoomCount) break;
    chosenDamaged.add(room);
  }
  for (const room of chosenDamaged) {
    room.damaged = true;
    for (let ry = room.y - 1; ry <= room.y + room.h; ry++) {
      for (let rx = room.x - 1; rx <= room.x + room.w; rx++) {
        if (map.inBounds(rx, ry)) {
          map.damagedMask[map.idx(rx, ry)] = 1;
        }
      }
    }
  }

  // 10. Place UP transition in startRoom & DOWN transition in exitRoom
  map.upTransition = placeTransitionInRoom(map, startRoom, theme.upTransition, TILE.STAIRS_UP);
  map.downTransition = placeTransitionInRoom(map, exitRoom, theme.downTransition, TILE.STAIRS_DOWN);

  map.spawn = findSafeStandSpot(map, startRoom, map.upTransition);
  map.returnSpawn = findSafeStandSpot(map, exitRoom, map.downTransition);

  // 11. Place symmetrical pillars in grand rooms
  map.rooms.forEach((room) => {
    if (room.kind === 'room' && room.w >= 7 && room.h >= 6) {
      const pillarSpots = [
        [room.x + 1, room.y + 1],
        [room.x + room.w - 2, room.y + 1],
        [room.x + 1, room.y + room.h - 2],
        [room.x + room.w - 2, room.y + room.h - 2],
      ];
      for (const [px, py] of pillarSpots) {
        if (map.getTile(px, py) === TILE.FLOOR && !touchesDoor(map, px, py)) {
          map.setTile(px, py, TILE.PILLAR);
        }
      }
    }
  });

  // 12. Furnish every Candlekeep room according to its role BEFORE torches, enemies & loot
  populateDungeonFurniture(map);

  // 12b. Mount wall sconces/torches on clean wall faces (avoiding doors & flush furniture)
  const isDoor = (tx, ty) => {
    const t = map.getTile(tx, ty);
    return t === TILE.DOOR_CLOSED || t === TILE.DOOR_OPEN;
  };
  const addWallTorch = (wallTx, wallTy, side) => {
    const fx = wallTx + (side === 'W' ? 1 : side === 'E' ? -1 : 0);
    const fy = wallTy + (side === 'N' ? 1 : side === 'S' ? -1 : 0);
    map.torches.push({
      wallTx,
      wallTy,
      side,
      x: fx + 0.5,
      y: fy + 0.5,
      phase: Math.random() * Math.PI * 2,
    });
  };
  // Collect wall tiles already claimed by wall-mounted decor (mirrors, trophies, leaned frames)
  const wallDecorWalls = new Set();
  for (const f of map.furniture) {
    if (f.layer === 'wall_decor' && Array.isArray(f.wallTiles)) {
      for (const [wx, wy] of f.wallTiles) {
        wallDecorWalls.add(`${wx},${wy}`);
      }
    }
  }
  const isCleanWallMount = (wallTx, wallTy, side, requireOpenFloor) => {
    if (map.getTile(wallTx, wallTy) !== TILE.WALL) return false;
    if (wallDecorWalls.has(`${wallTx},${wallTy}`)) return false;
    // Keep sconces away from flanking door frames
    if (side === 'N' || side === 'S') {
      if (isDoor(wallTx - 1, wallTy) || isDoor(wallTx + 1, wallTy)) return false;
    } else {
      if (isDoor(wallTx, wallTy - 1) || isDoor(wallTx, wallTy + 1)) return false;
    }
    const fx = wallTx + (side === 'W' ? 1 : side === 'E' ? -1 : 0);
    const fy = wallTy + (side === 'N' ? 1 : side === 'S' ? -1 : 0);
    const ft = map.getTile(fx, fy);
    if (requireOpenFloor) return ft === TILE.FLOOR;
    return ft === TILE.FLOOR || ft === TILE.FURNITURE;
  };

  // Main gallery wall sconces spaced cleanly along north wall (falling back to south wall)
  for (let tx = mainHall.x + 3; tx < mainHall.x + mainHall.w - 2; tx += 7) {
    if (isCleanWallMount(tx, mainHall.y - 1, 'N', true)) {
      addWallTorch(tx, mainHall.y - 1, 'N');
    } else if (isCleanWallMount(tx, mainHall.y + mainHall.h, 'S', true)) {
      addWallTorch(tx, mainHall.y + mainHall.h, 'S');
    }
  }

  // Room wall sconces/torches: prefer clear open-floor wall spots on N -> W -> E -> S
  map.rooms.forEach((room) => {
    const wallCandidates = [];
    // North wall (centered outward)
    for (let offset = 0; offset < room.w; offset++) {
      const cx = room.cx + (offset % 2 === 0 ? Math.floor(offset / 2) : -Math.ceil(offset / 2));
      if (cx >= room.x && cx < room.x + room.w) {
        wallCandidates.push({ wallTx: cx, wallTy: room.y - 1, side: 'N' });
      }
    }
    // West & East walls
    for (let offset = 0; offset < room.h; offset++) {
      const cy = room.cy + (offset % 2 === 0 ? Math.floor(offset / 2) : -Math.ceil(offset / 2));
      if (cy >= room.y && cy < room.y + room.h) {
        wallCandidates.push({ wallTx: room.x - 1, wallTy: cy, side: 'W' });
        wallCandidates.push({ wallTx: room.x + room.w, wallTy: cy, side: 'E' });
      }
    }
    // South wall
    for (let offset = 0; offset < room.w; offset++) {
      const cx = room.cx + (offset % 2 === 0 ? Math.floor(offset / 2) : -Math.ceil(offset / 2));
      if (cx >= room.x && cx < room.x + room.w) {
        wallCandidates.push({ wallTx: cx, wallTy: room.y + room.h, side: 'S' });
      }
    }

    let placed = false;
    for (const c of wallCandidates) {
      if (isCleanWallMount(c.wallTx, c.wallTy, c.side, true)) {
        addWallTorch(c.wallTx, c.wallTy, c.side);
        placed = true;
        break;
      }
    }
    if (!placed) {
      for (const c of wallCandidates) {
        if (isCleanWallMount(c.wallTx, c.wallTy, c.side, false)) {
          addWallTorch(c.wallTx, c.wallTy, c.side);
          break;
        }
      }
    }
  });

  // 13. Spawn Skitterwidget & Kiddywidget broods and loot on remaining open floor tiles
  let floorProvisionRations = 0;
  map.rooms.forEach((room) => {
    if (room === startRoom) return; // keep entry landing safe

    const packRoll = Math.random();
    if (room === exitRoom) {
      spawnInRoom(map, room, 'skitterwidget');
      spawnInRoom(map, room, 'kiddywidget');
      if (depth >= 2) spawnInRoom(map, room, 'kiddywidget');
    } else if (packRoll < 0.46) {
      spawnInRoom(map, room, 'skitterwidget');
      const kids = randInt(1, Math.min(3, 1 + Math.floor(depth * 0.6)));
      for (let k = 0; k < kids; k++) {
        spawnInRoom(map, room, 'kiddywidget');
      }
    } else if (packRoll < 0.8) {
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

    const isProvisionRoom =
      /pantry|dry goods|refectory|provisions|sleeping|dormitory|quarters|kitchen|larder|cellarer|mess|storeroom|cellar|bunk/i.test(
        `${room.name} ${room.note || ''}`
      );

    // At most 1 loose Travel Ration in provision/sleeping rooms per floor so resting stays tactical
    if (isProvisionRoom && floorProvisionRations < 1 && Math.random() < 0.28) {
      for (let tries = 0; tries < 8; tries++) {
        const rx = randInt(room.x + 1, room.x + room.w - 2);
        const ry = randInt(room.y + 1, room.y + room.h - 2);
        if (map.getTile(rx, ry) === TILE.FLOOR) {
          map.lootSpawns.push({
            x: rx + 0.5,
            y: ry + 0.5,
            kind: 'ration',
            amount: 1,
          });
          floorProvisionRations += 1;
          break;
        }
      }
    }

    if (Math.random() < 0.30) {
      for (let tries = 0; tries < 8; tries++) {
        const lx = randInt(room.x + 1, room.x + room.w - 2);
        const ly = randInt(room.y + 1, room.y + room.h - 2);
        if (map.getTile(lx, ly) === TILE.FLOOR) {
          const roll = Math.random();
          let kind = 'gold';
          let amount = randInt(4, 9) * depth;
          if (roll >= 0.78 && roll < 0.91) {
            kind = 'hp_potion';
            amount = 1;
          } else if (roll >= 0.91) {
            kind = 'mp_potion';
            amount = 1;
          }
          map.lootSpawns.push({
            x: lx + 0.5,
            y: ly + 0.5,
            kind,
            amount,
          });
          break;
        }
      }
    }
  });

  // Add 1-2 patrolling widgets in the main gallery so hallways feel alive
  const patrolCount = depth >= 2 ? 2 : 1;
  for (let p = 0; p < patrolCount; p++) {
    const px = randInt(mainHall.x + 5, mainHall.x + mainHall.w - 5);
    const py = mainHall.y + (p % 2);
    if (map.getTile(px, py) === TILE.FLOOR) {
      map.enemySpawns.push({
        x: px + 0.5,
        y: py + 0.5,
        kind: p === 0 ? 'kiddywidget' : 'skitterwidget',
      });
    }
  }

  // 14. Ancient Avowed secret passages, crushed doorways, iron-key vaults,
  //     3 hidden Benign Order tomes (with guaranteed unlocked lore clue tome),
  //     and 2-3 destructible Brood Nests.
  const usedTomeIds = options.usedTomeIds instanceof Set ? options.usedTomeIds : new Set();
  const usedRiddleIds = options.usedRiddleIds instanceof Set ? options.usedRiddleIds : new Set();

  const pickRiddle = () => {
    let pool = shuffle(AVOWED_RIDDLES.filter((r) => !usedRiddleIds.has(r.id)));
    if (pool.length === 0) pool = shuffle(AVOWED_RIDDLES);
    const chosen = pool[0];
    usedRiddleIds.add(chosen.id);
    // Shuffle the 4 choices so the correct answer is randomly placed across all 4 slots
    const tagged = chosen.choices.map((text, idx) => ({
      text,
      isCorrect: idx === chosen.answerIndex,
    }));
    const shuffled = shuffle(tagged);
    return {
      ...chosen,
      choices: shuffled.map((entry) => entry.text),
      answerIndex: shuffled.findIndex((entry) => entry.isCorrect),
    };
  };

  const pickExtraTomes = (count, excludeIds = []) => {
    const blocked = new Set(excludeIds);
    let pool = shuffle(
      THIRD_EYE_TOMES.filter((t) => !usedTomeIds.has(t.id) && !blocked.has(t.id))
    );
    if (pool.length < count) {
      pool = pool.concat(
        shuffle(THIRD_EYE_TOMES.filter((t) => usedTomeIds.has(t.id) && !blocked.has(t.id)))
      );
    }
    const chosen = pool.slice(0, count).map((t) => ({ ...t }));
    for (const t of chosen) usedTomeIds.add(t.id);
    return chosen;
  };

  const floorRiddle = pickRiddle();
  const clueTomeDef = THIRD_EYE_TOMES.find((t) => t.id === floorRiddle.clueTomeId) || THIRD_EYE_TOMES[0];
  const clueTome = { ...clueTomeDef };
  usedTomeIds.add(clueTome.id);
  const extraTomes = pickExtraTomes(2, [clueTome.id]);

  // floorTomes[0] -> sealed/secret Avowed chamber
  // floorTomes[1] -> guaranteed unlocked searchable container (lore clue for floorRiddle!)
  // floorTomes[2] -> largest Brood Nest on the floor
  const floorTomes = [extraTomes[0], clueTome, extraTomes[1]].filter(Boolean);
  map.tomesTotal = floorTomes.length;
  map.tomesFound = 0;
  map.floorRiddle = floorRiddle;
  map.clueTomeId = clueTome.id;

  // Helper: collect all door coordinates along a room's 1-tile perimeter wall
  const getRoomDoors = (room) => {
    const doors = [];
    for (let x = room.x; x < room.x + room.w; x++) {
      if (map.getTile(x, room.y - 1) === TILE.DOOR_CLOSED) doors.push({ x, y: room.y - 1 });
      if (map.getTile(x, room.y + room.h) === TILE.DOOR_CLOSED) doors.push({ x, y: room.y + room.h });
    }
    for (let y = room.y; y < room.y + room.h; y++) {
      if (map.getTile(room.x - 1, y) === TILE.DOOR_CLOSED) doors.push({ x: room.x - 1, y });
      if (map.getTile(room.x + room.w, y) === TILE.DOOR_CLOSED) doors.push({ x: room.x + room.w, y });
    }
    return doors;
  };

  const findOpenFloorInRoom = (room, avoidDoors = true) => {
    const spots = [];
    for (let ry = room.y + 1; ry <= room.y + room.h - 2; ry++) {
      for (let rx = room.x + 1; rx <= room.x + room.w - 2; rx++) {
        if (map.getTile(rx, ry) !== TILE.FLOOR) continue;
        if (avoidDoors && touchesDoor(map, rx, ry)) continue;
        spots.push({ x: rx + 0.5, y: ry + 0.5, tx: rx, ty: ry });
      }
    }
    if (spots.length === 0) {
      for (let ry = room.y; ry < room.y + room.h; ry++) {
        for (let rx = room.x; rx < room.x + room.w; rx++) {
          if (map.getTile(rx, ry) === TILE.FLOOR) {
            spots.push({ x: rx + 0.5, y: ry + 0.5, tx: rx, ty: ry });
          }
        }
      }
    }
    return spots.length > 0 ? spots[Math.floor(Math.random() * spots.length)] : null;
  };

  // Helper: find clean shared 1-tile wall positions between two adjacent rooms
  const findSharedWallCandidates = (roomA, roomB) => {
    const candidates = [];
    // Vertical shared wall (roomA west of roomB)
    if (roomA.x + roomA.w + 1 === roomB.x) {
      const wx = roomA.x + roomA.w;
      const yMin = Math.max(roomA.y, roomB.y);
      const yMax = Math.min(roomA.y + roomA.h - 1, roomB.y + roomB.h - 1);
      for (let wy = yMin; wy <= yMax; wy++) {
        if (
          map.getTile(wx, wy) === TILE.WALL &&
          map.getTile(wx - 1, wy) === TILE.FLOOR &&
          map.getTile(wx + 1, wy) === TILE.FLOOR
        ) {
          candidates.push({ x: wx, y: wy, orient: 'v' });
        }
      }
    }
    // Vertical shared wall (roomB west of roomA)
    if (roomB.x + roomB.w + 1 === roomA.x) {
      const wx = roomB.x + roomB.w;
      const yMin = Math.max(roomA.y, roomB.y);
      const yMax = Math.min(roomA.y + roomA.h - 1, roomB.y + roomB.h - 1);
      for (let wy = yMin; wy <= yMax; wy++) {
        if (
          map.getTile(wx, wy) === TILE.WALL &&
          map.getTile(wx - 1, wy) === TILE.FLOOR &&
          map.getTile(wx + 1, wy) === TILE.FLOOR
        ) {
          candidates.push({ x: wx, y: wy, orient: 'v' });
        }
      }
    }
    // Horizontal shared wall (roomA north of roomB)
    if (roomA.y + roomA.h + 1 === roomB.y) {
      const wy = roomA.y + roomA.h;
      const xMin = Math.max(roomA.x, roomB.x);
      const xMax = Math.min(roomA.x + roomA.w - 1, roomB.x + roomB.w - 1);
      for (let wx = xMin; wx <= xMax; wx++) {
        if (
          map.getTile(wx, wy) === TILE.WALL &&
          map.getTile(wx, wy - 1) === TILE.FLOOR &&
          map.getTile(wx, wy + 1) === TILE.FLOOR
        ) {
          candidates.push({ x: wx, y: wy, orient: 'h' });
        }
      }
    }
    // Horizontal shared wall (roomB north of roomA)
    if (roomB.y + roomB.h + 1 === roomA.y) {
      const wy = roomB.y + roomB.h;
      const xMin = Math.max(roomA.x, roomB.x);
      const xMax = Math.min(roomA.x + roomA.w - 1, roomB.x + roomB.w - 1);
      for (let wx = xMin; wx <= xMax; wx++) {
        if (
          map.getTile(wx, wy) === TILE.WALL &&
          map.getTile(wx, wy - 1) === TILE.FLOOR &&
          map.getTile(wx, wy + 1) === TILE.FLOOR
        ) {
          candidates.push({ x: wx, y: wy, orient: 'h' });
        }
      }
    }
    return candidates;
  };

  // 14a. Crushed Doorway + Secret Ancient Avowed Riddle Bypass (or single-door riddle vault fallback)
  let riddleRoom = null;
  let bypassSourceRoom = null;
  const sideRooms = shuffle(map.rooms.filter((r) => r.kind === 'room' && r !== startRoom && r !== exitRoom));

  outerBypass: for (const roomB of sideRooms) {
    const doorsB = getRoomDoors(roomB);
    if (doorsB.length !== 1) continue;
    const mainDoorB = doorsB[0];

    for (const roomA of sideRooms) {
      if (roomA === roomB) continue;
      const doorsA = getRoomDoors(roomA);
      if (doorsA.length < 1) continue;

      const sharedSpots = findSharedWallCandidates(roomA, roomB);
      if (sharedSpots.length === 0) continue;

      // Pick a clean middle tile along the shared wall
      const chosenSpot = sharedSpots[Math.floor(sharedSpots.length / 2)];

      // Crush roomB's hallway doorway with collapsed rubble
      map.crushedDoors.add(`${mainDoorB.x},${mainDoorB.y}`);

      // Carve an ancient Avowed secret riddle doorway between roomA and roomB
      map.setTile(chosenSpot.x, chosenSpot.y, TILE.DOOR_CLOSED);
      map.doorOrientations.set(`${chosenSpot.x},${chosenSpot.y}`, chosenSpot.orient);
      // Clear any torch mounted on that newly carved doorway wall tile
      map.torches = map.torches.filter(
        (t) => !(t.wallTx === chosenSpot.x && t.wallTy === chosenSpot.y)
      );
      map.lockedDoors.set(`${chosenSpot.x},${chosenSpot.y}`, {
        x: chosenSpot.x,
        y: chosenSpot.y,
        kind: 'riddle',
        secret: true,
        unlocked: false,
        riddle: floorRiddle,
        roomName: roomB.name,
        fromRoomName: roomA.name,
        bypassFor: { x: mainDoorB.x, y: mainDoorB.y },
      });

      roomB.lockedVault = true;
      riddleRoom = roomB;
      bypassSourceRoom = roomA;
      break outerBypass;
    }
  }

  // Fallback if no adjacent side-room pair shared a clean 1-tile wall
  if (!riddleRoom) {
    for (const r of sideRooms) {
      const doors = getRoomDoors(r);
      if (doors.length === 1) {
        const d = doors[0];
        map.lockedDoors.set(`${d.x},${d.y}`, {
          x: d.x,
          y: d.y,
          kind: 'riddle',
          secret: false,
          unlocked: false,
          riddle: floorRiddle,
          roomName: r.name,
        });
        r.lockedVault = true;
        riddleRoom = r;
        break;
      }
    }
  }

  // 14a. Register a physical Wall Crack in a flanking stone wall tile beside every
  //      riddle door so Tiny Wild Shape forms (Rat / Spider) can physically walk through!
  const isPassableInterior = (tx, ty) => {
    const t = map.getTile(tx, ty);
    return t === TILE.FLOOR || t === TILE.FURNITURE;
  };
  for (const lock of map.lockedDoors.values()) {
    if (lock.kind !== 'riddle') continue;
    const orient = map.doorOrientations.get(`${lock.x},${lock.y}`) || 'h';
    const offsets = orient === 'h' ? [[-1, 0], [1, 0], [-2, 0], [2, 0]] : [[0, -1], [0, 1], [0, -2], [0, 2]];
    for (const [ox, oy] of offsets) {
      const cx = lock.x + ox;
      const cy = lock.y + oy;
      if (map.getTile(cx, cy) !== TILE.WALL) continue;
      const bridgesRooms =
        orient === 'h'
          ? isPassableInterior(cx, cy - 1) && isPassableInterior(cx, cy + 1)
          : isPassableInterior(cx - 1, cy) && isPassableInterior(cx + 1, cy);
      if (!bridgesRooms) continue;
      map.wallCracks.set(`${cx},${cy}`, {
        x: cx,
        y: cy,
        orient,
        lockX: lock.x,
        lockY: lock.y,
        roomName: lock.roomName,
      });
      // Keep the cracked masonry tile clear of mounted wall sconces & wall decor
      map.torches = map.torches.filter((t) => !(t.wallTx === cx && t.wallTy === cy));
      map.furniture = map.furniture.filter(
        (f) => !(f.layer === 'wall_decor' && Array.isArray(f.wallTiles) && f.wallTiles.some(([wx, wy]) => wx === cx && wy === cy))
      );
      break;
    }
  }

  // Place Tome #1 + bonus Travel Ration inside the ancient Avowed riddle chamber
  if (riddleRoom) {
    const spot = findOpenFloorInRoom(riddleRoom, true);
    if (spot && floorTomes[0]) {
      map.lootSpawns.push({
        x: spot.x,
        y: spot.y,
        kind: 'tome',
        tome: floorTomes[0],
        amount: 1,
      });
      floorTomes[0]._placed = true;
    }
    const bonusSpot = findOpenFloorInRoom(riddleRoom, false);
    if (bonusSpot) {
      map.lootSpawns.push({
        x: bonusSpot.x + 0.16,
        y: bonusSpot.y - 0.12,
        kind: 'gold',
        amount: randInt(6, 12) * depth,
      });
    }
  }

  // 14b. Physically Key-Locked Chamber (unlocked by an Avowed Iron Key hidden on this floor)
  //      Never lock bypassSourceRoom so the player can always reach the secret riddle passage!
  let keyLockedRoom = null;
  for (const r of sideRooms) {
    if (r === riddleRoom || r === bypassSourceRoom) continue;
    const doors = getRoomDoors(r);
    if (doors.length === 1) {
      const d = doors[0];
      map.lockedDoors.set(`${d.x},${d.y}`, {
        x: d.x,
        y: d.y,
        kind: 'key',
        secret: false,
        unlocked: false,
        riddle: null,
        roomName: r.name,
      });
      r.keyVault = true;
      keyLockedRoom = r;

      // Stock the key-locked chamber with gold, potion, and 1 prized Travel Ration
      const spotA = findOpenFloorInRoom(r, true);
      if (spotA) {
        map.lootSpawns.push({
          x: spotA.x,
          y: spotA.y,
          kind: 'gold',
          amount: randInt(12, 22) * depth,
        });
      }
      const spotB = findOpenFloorInRoom(r, false);
      if (spotB) {
        map.lootSpawns.push({
          x: spotB.x - 0.16,
          y: spotB.y + 0.12,
          kind: Math.random() < 0.5 ? 'hp_potion' : 'mp_potion',
          amount: 1,
        });
        map.lootSpawns.push({
          x: spotB.x + 0.18,
          y: spotB.y - 0.12,
          kind: 'ration',
          amount: 1,
        });
      }
      break;
    }
  }

  // 14c. Spawn 2-3 destructible Brood Nests in unlocked rooms (small/medium/large slate & wood piles)
  const nestRooms = shuffle(
    map.rooms.filter((r) => r !== startRoom && r !== riddleRoom && r !== keyLockedRoom)
  );
  const desiredNests = depth >= 2 ? 3 : 2;
  const nestSizes = depth >= 2 ? ['large', 'medium', 'small'] : ['medium', 'small'];

  for (const r of nestRooms) {
    if (map.nestSpawns.length >= desiredNests) break;
    const spot = findOpenFloorInRoom(r, true);
    if (!spot) continue;
    const sizeIdx = Math.min(map.nestSpawns.length, nestSizes.length - 1);
    const size = r.w >= 6 && r.h >= 6 && map.nestSpawns.length === 0 ? 'large' : nestSizes[sizeIdx];
    const hasTome = map.nestSpawns.length === 0 && floorTomes[2] && !floorTomes[2]._placed;
    map.nestSpawns.push({
      x: spot.x,
      y: spot.y,
      size,
      roomId: r.id,
      tome: hasTome ? floorTomes[2] : null,
    });
    if (hasTome) floorTomes[2]._placed = true;
  }

  // 14d. Mark searchable furniture pieces in UNLOCKED rooms
  //      (guarantees the riddle's clue tome AND the Avowed Iron Key are reachable without locks!)
  const SEARCHABLE_LABELS = {
    chest_a: 'Ironbound Chest',
    chest_b: 'Locked Archive Chest',
    treasure_chest_closed: 'Vault Strongbox',
    treasure_chest_gold: 'Gilded Strongbox',
    treasure_chest_copper: 'Coin Strongbox',
    crate_a: 'Supply Crate',
    crate_b: 'Marked Crate',
    barrel_a: 'Oak Barrel',
    barrel_b: 'Sealed Barrel',
    sack_f1: 'Provision Sack',
    sack_h1: 'Burlap Sack',
    bookcase_4x1: 'Restricted Bookcase',
    bookcase_j_3x1: 'Carved Archive Bookcase',
    bookcase_2x1: 'Tall Bookcase',
    bookcase_b_2x1: 'Folio Bookcase',
    bookcase_scrolls_4x1: 'Scroll Bookcase',
    bookcase_scrolls_2x1: 'Scroll Case',
    bookshelf_4x1: 'Archive Shelf',
    bookshelf_2x1: 'Catalog Shelf',
    scroll_shelf_2x1: 'Scroll Rack',
    scroll_shelf_1x1: 'Scroll Cubby',
    paper_rolls_box: 'Parchment Roll Bin',
    book_stand: 'Arcane Lectern',
    desk_curved_3x2: 'Scribe’s Desk',
    desk_rect_2x1: 'Reading Desk',
    table_desk_filled_2x2: 'Scholar’s Corner Desk',
    table_rect_filled_2x2: 'Tome-Laden Study Table',
    table_rect_arr_2x2: 'Archive Study Table',
    table_round_filled_2x2: 'Cartography Table',
    table_round_arr_2x2: 'Charting Table',
    wine_rack_a_2x1: 'Cellar Wine Rack',
    wine_rack_b_2x1: 'Vintage Rack',
    wine_rack_c_2x1: 'Cellar Bottle Rack',
    cupboard_a_2x1: 'Custodial Cupboard',
    cupboard_a2_2x1: 'Supply Cupboard',
    wardrobe_2x1: 'Avowed Wardrobe',
  };

  let nextSearchId = 1;
  const unlockedCandidates = [];
  for (const prop of map.furniture) {
    if (!prop.solid) continue;
    const label = SEARCHABLE_LABELS[prop.key];
    if (!label) continue;
    const zone = map.getZoneAt(prop.x, prop.y);
    if (!zone || zone === startRoom || zone === riddleRoom || zone === keyLockedRoom) continue;
    const isHighPriority = /^(chest|treasure_chest|bookcase|bookshelf|desk|scroll_shelf|book_stand|table_desk|paper_rolls)/.test(prop.key);
    unlockedCandidates.push({
      prop,
      label,
      zone,
      isHighPriority,
    });
  }

  // Prioritize chests, bookcases & desks, then sample up to 8 interactive caches per floor
  const highPrio = shuffle(unlockedCandidates.filter((c) => c.isHighPriority));
  const lowPrio = shuffle(unlockedCandidates.filter((c) => !c.isHighPriority));
  const pickedCaches = [...highPrio, ...lowPrio].slice(0, 8);

  let keyPlaced = false;
  pickedCaches.forEach((entry, idx) => {
    const p = entry.prop;
    let rewardKind = 'gold';
    let tome = null;
    let amount = randInt(5, 11) * depth;

    if (idx === 0 && floorTomes[1] && !floorTomes[1]._placed) {
      // Guaranteed unlocked clue tome for this floor's Avowed riddle!
      rewardKind = 'tome';
      tome = floorTomes[1];
      floorTomes[1]._placed = true;
      amount = 1;
    } else if (idx === 1 && keyLockedRoom) {
      rewardKind = 'key';
      keyPlaced = true;
      amount = 1;
    } else if (idx === 2) {
      rewardKind = 'ration';
      amount = 1;
    } else if (idx === 3) {
      rewardKind = Math.random() < 0.55 ? 'hp_potion' : 'mp_potion';
      amount = 1;
    } else if (idx === 4) {
      rewardKind = 'ambush';
      amount = 1;
    } else {
      const r = Math.random();
      if (r < 0.65) {
        rewardKind = 'gold';
        amount = randInt(5, 11) * depth;
      } else {
        rewardKind = 'lore';
        amount = 0;
      }
    }

    map.searchables.push({
      id: nextSearchId++,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      offsetX: p.offsetX || 0,
      offsetY: p.offsetY || 0,
      hitbox: p.hitbox || null,
      cx: p.x + p.w / 2 + (p.offsetX || 0),
      cy: p.y + p.h / 2 + (p.offsetY || 0),
      key: p.key,
      label: entry.label,
      roomName: entry.zone.name,
      searched: false,
      rewardKind,
      tome,
      amount,
    });
  });

  // Safety guarantee: if a key-locked room exists but fewer than 2 searchable props existed,
  // place a key directly in an unlocked room.
  if (keyLockedRoom && !keyPlaced) {
    const fallbackRoom =
      sideRooms.find((r) => r !== riddleRoom && r !== keyLockedRoom) || exitRoom;
    const spot = findOpenFloorInRoom(fallbackRoom, false) || { x: map.spawn.x + 1, y: map.spawn.y };
    map.lootSpawns.push({ x: spot.x, y: spot.y, kind: 'key', amount: 1 });
  }

  // Safety guarantee: ensure all 3 floor tomes are placed in reachable locations
  for (const t of floorTomes) {
    if (!t._placed) {
      const fallbackRoom =
        sideRooms.find((r) => r !== riddleRoom && r !== keyLockedRoom) || exitRoom;
      const spot = findOpenFloorInRoom(fallbackRoom, false) || { x: map.spawn.x + 1, y: map.spawn.y };
      map.lootSpawns.push({
        x: spot.x,
        y: spot.y,
        kind: 'tome',
        tome: t,
        amount: 1,
      });
      t._placed = true;
    }
  }

  // 15. Candlekeep Modron Quartermaster Depot at the start of every 2nd stage (Floors 2, 4, 6, ...)
  if (depth % 2 === 0) {
    const merchantSpot = findMerchantSpotInStartRoom(map, startRoom);
    if (merchantSpot) {
      map.merchant = {
        kind: 'modron',
        name: 'Monodrone-417',
        title: 'Candlekeep Quartermaster',
        x: merchantSpot.x,
        y: merchantSpot.y,
        facingAngle: Math.PI / 2,
        stock: {
          hp_potion: 3,
          mp_potion: 3,
          ration: 2,
          key: 1,
        },
      };
    }
  }

  return map;
}

function findMerchantSpotInStartRoom(map, startRoom) {
  const spawnTx = Math.floor(map.spawn.x);
  const spawnTy = Math.floor(map.spawn.y);
  const candidates = [];

  for (let ry = startRoom.y; ry < startRoom.y + startRoom.h; ry++) {
    for (let rx = startRoom.x; rx < startRoom.x + startRoom.w; rx++) {
      if (map.getTile(rx, ry) !== TILE.FLOOR) continue;
      if (rx === spawnTx && ry === spawnTy) continue;
      const nearDoor = touchesDoor(map, rx, ry);
      const dSpawn = Math.hypot(rx + 0.5 - map.spawn.x, ry + 0.5 - map.spawn.y);
      candidates.push({
        x: rx + 0.5,
        y: ry + 0.5,
        nearDoor,
        score: (nearDoor ? 10 : 0) + Math.abs(dSpawn - 1.8),
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.score - b.score);
  return candidates[0];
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

function computeFurnitureAnchors(map, room) {
  const anchors = [];
  for (let ry = room.y; ry < room.y + room.h; ry++) {
    for (let rx = room.x; rx < room.x + room.w; rx++) {
      if (map.getTile(rx, ry) !== TILE.FLOOR) continue;
      if (touchesDoor(map, rx, ry)) continue;

      const againstN = ry === room.y;
      const againstS = ry === room.y + room.h - 1;
      const againstW = rx === room.x;
      const againstE = rx === room.x + room.w - 1;

      if (againstN || againstS || againstW || againstE) {
        anchors.push({
          x: rx,
          y: ry,
          placement: 'wall',
          wallSide: againstN ? 'N' : againstS ? 'S' : againstW ? 'W' : 'E',
        });
      } else if (rx === room.cx && ry === room.cy) {
        anchors.push({ x: rx, y: ry, placement: 'center', wallSide: null });
      }
    }
  }
  return anchors;
}

function placeTransitionInRoom(map, room, kind, tileType) {
  const fp = getTransitionFootprint(kind);
  const x = Math.max(
    room.x + 1,
    Math.min(room.x + room.w - fp.w - 1, Math.floor(room.cx - fp.w / 2))
  );
  const y = Math.max(
    room.y + 1,
    Math.min(room.y + room.h - fp.h - 1, Math.floor(room.cy - fp.h / 2))
  );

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
