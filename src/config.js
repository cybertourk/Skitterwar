/**
 * Central game configuration for Skitterwar.
 * Adjust TILE_SIZE or dungeon dimensions here as your custom art evolves.
 */
export const CONFIG = {
  // Top-down 2D square tile size in screen pixels (crisp nearest-neighbor scaling)
  TILE_SIZE: 48,

  // Dungeon grid dimensions (in tiles)
  MAP_WIDTH: 56,
  MAP_HEIGHT: 44,
  MIN_ROOMS: 10,
  MAX_ROOMS: 15,
  ROOM_MIN_SIZE: 5,
  ROOM_MAX_SIZE: 10,

  // Vision & Diablo-style torchlight atmosphere
  FOV_RADIUS: 8,
  TORCH_FLICKER_SPEED: 6.5,
  TORCH_FLICKER_AMOUNT: 0.06,

  // Player defaults
  PLAYER_SPEED: 4.9, // tiles per second
  PLAYER_RADIUS: 0.32, // collision radius in tile units
  PLAYER_ATTACK_RANGE: 1.55, // tiles
  PLAYER_ATTACK_COOLDOWN: 0.42, // seconds
  PLAYER_NOVA_COST: 20,
  PLAYER_NOVA_RADIUS: 2.8, // tiles
  PLAYER_NOVA_COOLDOWN: 1.6,

  // Camera
  CAMERA_LERP: 10,
};
