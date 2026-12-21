/**
 * Central game configuration for Skitterwar.
 */
export const CONFIG = {
  // Top-down 2D square tile size in screen pixels (sized to showcase 200px painted tiles)
  TILE_SIZE: 56,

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
  TORCH_FLICKER_AMOUNT: 0.055,

  // Player defaults (overridden per-hero in HERO_MANIFEST)
  PLAYER_SPEED: 4.9,
  PLAYER_RADIUS: 0.32,
  PLAYER_ATTACK_RANGE: 4.4,
  PLAYER_ATTACK_COOLDOWN: 0.44,
  PLAYER_NOVA_COST: 20,
  PLAYER_NOVA_RADIUS: 3.0,
  PLAYER_NOVA_COOLDOWN: 1.6,

  // Camera
  CAMERA_LERP: 10,
};
