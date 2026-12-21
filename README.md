# Skitterwar

A browser-based **top-down 2D dungeon roguelike** inspired by *Diablo 1* and set weeks after the events of D&D's *Kandlekeep Dekonstruktion*. The Great Readers of Candlekeep have just discovered an unchecked infestation of **Skitterwidgets** and **Kiddywidgets** breeding in the lower levels of the library—play as **Corval Shaedmocker** (Kenku Sorcerer) or **Wizbang** (Autognome Artificer) to descend and cull the swarm.

## Play Online (GitHub Pages)

Live site: **https://cybertourk.github.io/Skitterwar/**

All game files and images are hosted directly in this GitHub repository and published automatically from the `main` branch via GitHub Pages (no build step required).

## Quick Start (Local Development)

Serve the repository over HTTP (ES modules require a local static server rather than `file://`):

```bash
npm run dev
```

Or with Python:

```bash
python3 -m http.server 5173
```

Then open `http://localhost:5173` in your browser.

## Playable Heroes

Switch between heroes at startup or anytime with **`H`**:
- **Corval Shaedmocker — Kenku Sorcerer** (`assets/sprites/Corval Shaedmocker -Mini.png`): High mana (`85 MP`), fires **Shadow Bolts** from mid-range and unleashes **Shadowfire Nova** (`Q`).
- **Wizbang — Autognome Artificer** (`assets/sprites/Wizbang-Token2.png`): High durability (`120 HP`), rapid-fire **Aether Shot** blaster and concussive **Clockwork Blast** (`Q`).

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Arrow Keys | Move hero |
| `Left Click` on floor | A* click-to-move navigation |
| `Left Click` on enemy | Move into line-of-sight & fire |
| `E` / `Space` / `Left Click` on door | Open or close doors / descend stairs / fire at nearest foe |
| `Q` or `3` | Cast **Shadowfire Nova** (Corval) / **Clockwork Blast** (Wizbang) |
| `H` | Open **Choose Your Adventurer** hero picker |
| `1` / `2` | Drink Health / Mana potion |
| `M` | Toggle Automap |
| `G` | Open **Loaded Art Assets** inspector |

## Hosting Graphics in GitHub

All modular dungeon tiles (`assets/tiles/`) and hero tokens (`assets/sprites/`) live directly inside this repository and are served automatically by GitHub Pages using subpath-safe URLs configured in [`src/assets/tileManifest.js`](src/assets/tileManifest.js).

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
