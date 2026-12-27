import { TILE } from './TileTypes.js';

/**
 * Lightweight A* pathfinder on the 2D dungeon grid for Diablo-style click-to-move.
 * Allows routing through explored floor, open doors, stairs, and optionally closed doors.
 */
export function findPath(map, startX, startY, goalX, goalY, allowClosedDoors = true) {
  if (!map.inBounds(goalX, goalY)) return [];
  if (startX === goalX && startY === goalY) return [];

  const goalTile = map.getTile(goalX, goalY);
  if (
    goalTile === TILE.VOID ||
    goalTile === TILE.WALL ||
    goalTile === TILE.PILLAR ||
    goalTile === TILE.FURNITURE
  ) {
    return [];
  }
  if (goalTile === TILE.DOOR_CLOSED && !allowClosedDoors) return [];

  const key = (x, y) => y * map.width + x;
  const startKey = key(startX, startY);
  const goalKey = key(goalX, goalY);

  const open = [startKey];
  const inOpen = new Set([startKey]);
  const closed = new Set();
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const fScore = new Map([[startKey, heuristic(startX, startY, goalX, goalY)]]);

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [-1, 1, 1.414],
    [1, -1, 1.414],
    [-1, -1, 1.414],
  ];

  let iterations = 0;
  const maxIterations = 900;

  while (open.length > 0 && iterations++ < maxIterations) {
    // Pick lowest fScore node
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = open.splice(bestIdx, 1)[0];
    inOpen.delete(current);

    if (current === goalKey) {
      return reconstructPath(cameFrom, current, map.width);
    }

    closed.add(current);
    const cx = current % map.width;
    const cy = Math.floor(current / map.width);
    const currentG = gScore.get(current) ?? Infinity;

    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!map.inBounds(nx, ny)) continue;

      const nKey = key(nx, ny);
      if (closed.has(nKey)) continue;

      const tile = map.getTile(nx, ny);
      if (
        tile === TILE.VOID ||
        tile === TILE.WALL ||
        tile === TILE.PILLAR ||
        tile === TILE.FURNITURE
      ) {
        continue;
      }
      if (tile === TILE.DOOR_CLOSED) {
        if (!allowClosedDoors) continue;
        if (
          nKey !== goalKey &&
          ((map.isCrushedDoor && map.isCrushedDoor(nx, ny)) ||
            (map.getDoorLock && map.getDoorLock(nx, ny)))
        ) {
          continue;
        }
      }

      // Prevent diagonal corner cutting through walls, pillars, furniture, or closed doors
      if (dx !== 0 && dy !== 0) {
        const adj1 = map.getTile(cx + dx, cy);
        const adj2 = map.getTile(cx, cy + dy);
        if (
          adj1 === TILE.WALL ||
          adj1 === TILE.VOID ||
          adj1 === TILE.PILLAR ||
          adj1 === TILE.FURNITURE ||
          adj1 === TILE.DOOR_CLOSED ||
          adj2 === TILE.WALL ||
          adj2 === TILE.VOID ||
          adj2 === TILE.PILLAR ||
          adj2 === TILE.FURNITURE ||
          adj2 === TILE.DOOR_CLOSED
        ) {
          continue;
        }
      }

      const stepCost = tile === TILE.DOOR_CLOSED ? cost + 0.6 : cost;
      const tentativeG = currentG + stepCost;

      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + heuristic(nx, ny, goalX, goalY));
        if (!inOpen.has(nKey)) {
          open.push(nKey);
          inOpen.add(nKey);
        }
      }
    }
  }

  return [];
}

function heuristic(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function reconstructPath(cameFrom, current, width) {
  const path = [];
  let node = current;
  while (cameFrom.has(node)) {
    path.push({
      x: (node % width) + 0.5,
      y: Math.floor(node / width) + 0.5,
    });
    node = cameFrom.get(node);
  }
  path.reverse();
  return path;
}
