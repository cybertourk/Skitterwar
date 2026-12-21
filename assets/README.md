# Art & Tile Assets Guide

Drop your custom PNG graphics into `assets/tiles/` (and later `assets/sprites/`).
The engine loads these files automatically on startup via [`src/assets/tileManifest.js`](../src/assets/tileManifest.js) and falls back to built-in procedural stone textures for any file not yet present.

## Dungeon Tile Slots (`assets/tiles/`)

All tiles are rendered on a **top-down 2D square grid** (`TILE_SIZE = 48` px by default in `src/config.js`).
Recommended artwork sizes: **32×32**, **48×48**, or **64×64** PNGs (scaled crisp with nearest-neighbor pixel rendering).

| Slot Key | File Path | Required? | Notes |
| --- | --- | --- | --- |
| `floor` | `assets/tiles/floor.png` | Primary | Base dungeon floor tile |
| `floor_alt_1` | `assets/tiles/floor_alt_1.png` | Optional | Floor variant (cracked/mossy stone); falls back to `floor` |
| `floor_alt_2` | `assets/tiles/floor_alt_2.png` | Optional | Floor variant (cobbles/rubble); falls back to `floor` |
| `wall` | `assets/tiles/wall.png` | Primary | Standard solid dungeon wall tile |
| `wall_front` | `assets/tiles/wall_front.png` | Optional | Wall face when directly north of an open floor tile; falls back to `wall` |
| `door_closed_h` | `assets/tiles/door_closed.png` | Primary | Closed horizontal door (spanning left-to-right across a north/south passage) |
| `door_open_h` | `assets/tiles/door_open.png` | Primary | Open horizontal door (drawn over floor) |
| `door_closed_v` | `assets/tiles/door_closed_v.png` | Optional | Closed vertical door; auto-rotates `door_closed.png` 90° if omitted |
| `door_open_v` | `assets/tiles/door_open_v.png` | Optional | Open vertical door; auto-rotates `door_open.png` 90° if omitted |
| `stairs_down` | `assets/tiles/stairs_down.png` | Optional | Stone stairwell leading to the next dungeon level |

## Tips for Best Results
- **Transparent backgrounds for doors**: Keep open/closed doors transparent around the frame so the underlying floor tile shows cleanly underneath.
- **Live check in-game**: Press **`G`** (or click **Tiles** in the top bar) while playing to see which slots loaded your custom PNGs vs. fallback graphics.
- **Adjust tile scale**: Change `TILE_SIZE` in `src/config.js` anytime to match your preferred zoom level.
