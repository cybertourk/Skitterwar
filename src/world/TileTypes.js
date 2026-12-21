/**
 * Top-down 2D grid tile types and helper predicates.
 */
export const TILE = {
  VOID: 0,
  FLOOR: 1,
  WALL: 2,
  DOOR_CLOSED: 3,
  DOOR_OPEN: 4,
  STAIRS_DOWN: 5,
  PILLAR: 6,
  STAIRS_UP: 7,
  FURNITURE: 8,
};

export function isSolidTile(tile) {
  return (
    tile === TILE.VOID ||
    tile === TILE.WALL ||
    tile === TILE.DOOR_CLOSED ||
    tile === TILE.PILLAR ||
    tile === TILE.FURNITURE
  );
}

export function blocksSightTile(tile) {
  return tile === TILE.VOID || tile === TILE.WALL || tile === TILE.DOOR_CLOSED;
}

export function isDoorTile(tile) {
  return tile === TILE.DOOR_CLOSED || tile === TILE.DOOR_OPEN;
}

export function isTransitionTile(tile) {
  return tile === TILE.STAIRS_DOWN || tile === TILE.STAIRS_UP;
}

export function isWalkableTile(tile) {
  return (
    tile === TILE.FLOOR ||
    tile === TILE.DOOR_OPEN ||
    tile === TILE.STAIRS_DOWN ||
    tile === TILE.STAIRS_UP
  );
}
