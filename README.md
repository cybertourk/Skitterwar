# Skitterwar

A browser-based **top-down 2D dark-fantasy roguelike** inspired by *Diablo 1*, built with zero-dependency HTML5 Canvas and ES Modules.

## Quick Start

Serve the repository over HTTP (ES modules require a local static server rather than `file://`):

```bash
npm run dev
```

Or with Python:

```bash
python3 -m http.server 5173
```

Then open `http://localhost:5173` in your browser.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Arrow Keys | Move hero |
| `Left Click` on floor | A* click-to-move navigation |
| `Left Click` on enemy | Move into range & attack |
| `E` / `Space` / `Left Click` on door | Open or close doors / descend stairs / melee strike |
| `Q` or `3` | Cast **Flame Nova** (AoE fire ring, 20 Mana) |
| `1` / `2` | Drink Health / Mana potion |
| `M` | Toggle Automap |
| `G` | Open **Tile Graphics Pipeline** inspector |

## Adding Your Dungeon Tile, Wall & Door Graphics

The engine is pre-wired to load custom PNG tiles from `assets/tiles/` via [`src/assets/tileManifest.js`](src/assets/tileManifest.js). Until your artwork is placed there, procedural stone textures are generated automatically as fallbacks.

Drop these files into `assets/tiles/` to immediately reskin the dungeon:
- `assets/tiles/floor.png` (optional variants: `floor_alt_1.png`, `floor_alt_2.png`)
- `assets/tiles/wall.png` (optional south-facing wall face: `wall_front.png`)
- `assets/tiles/door_closed.png` and `assets/tiles/door_open.png` (optional vertical doors: `door_closed_v.png`, `door_open_v.png` — otherwise auto-rotated 90°)
- `assets/tiles/stairs_down.png`

See [`assets/README.md`](assets/README.md) for dimensions and transparency tips, and press **`G`** in-game to verify which graphics loaded as custom PNGs vs. fallback.

## Project Structure

```text
Skitterwar/
├── index.html                  # Game shell & Diablo-inspired gothic HUD
├── styles/main.css             # Stone frames, health/mana orbs, belt & overlays
├── assets/
│   ├── README.md               # Drop-in guide for tile & sprite graphics
│   ├── tiles/                  # Drop floor, wall, door & stair PNGs here
│   └── sprites/                # Future hero, enemy & item sprites
└── src/
    ├── main.js                 # Bootstrap entry point
    ├── config.js               # Tile size, map bounds, FOV & combat tuning
    ├── assets/tileManifest.js  # Declarative tile slot paths & fallback rules
    ├── engine/
    │   ├── AssetLoader.js      # Async PNG loader with procedural fallback
    │   ├── FallbackTiles.js    # Built-in stone floor/wall/door canvas textures
    │   ├── Camera.js           # Smooth top-down camera & hit shake
    │   └── Input.js            # Keyboard & mouse controls
    ├── world/
    │   ├── TileTypes.js        # Grid tile enum & solid/sight predicates
    │   ├── DungeonGenerator.js # Procedural rooms, corridors, oriented doors & torches
    │   ├── Visibility.js       # Line-of-sight FOV & torchlight falloff
    │   └── Pathfinding.js      # A* grid pathfinding for click-to-move
    ├── entities/
    │   ├── Player.js           # Hero movement, combat, potions & leveling
    │   └── Enemy.js            # Crypt Skitterer, Skeleton & Ash Cultist AI
    ├── render/Renderer.js      # 2D Canvas dungeon, lighting, entity & automap renderer
    ├── ui/HUD.js               # Orbs, XP bar, belt, log & tile inspector drawer
    └── game/Game.js            # Main real-time game loop & state orchestration
```
