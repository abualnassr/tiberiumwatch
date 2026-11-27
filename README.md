# Tiberium Watch

A miniature 3D isometric real-time strategy game inspired by *Command & Conquer 3: Tiberium Wars*, built with the single-file procedural diorama aesthetic of Cinderwatch.

## Features

- **Zero external asset files** — all textures, 3D structures, vehicles, infantry, Tiberium crystals, lighting, post-processing, and Web Audio SFX/synth music are generated in code and bundled into a single standalone `index.html`.
- **Miniature Diorama Post-Processing** — half-res texel-snapped orthographic rendering with depth-reconstructed SSAO, 14-light volumetric low-lying mist, tilt-shift bokeh depth of field, dual-scale HDR bloom, ACES filmic tone mapping, Bayer 8×8 ordered dithering, and film grain.
- **Two Playable Factions (GDI & Nod)** — distinct structures, defenses, units, and superweapons:
  - **GDI**: Construction Yard, Power Plant, Refinery (+ Harvester), Barracks, War Factory, Command Post (Radar), Watchtower, Guardian Cannon, Sonic Emitter, Ion Cannon Control; Rifle & Missile Squads, Pitbull, Predator Tank, Mammoth Tank, Orca Gunship.
  - **Nod**: Construction Yard, Power Plant, Refinery (+ Harvester), Hand of Nod, War Factory, Operations Center (Radar), Shredder Turret, Laser Turret, Obelisk of Light, Temple of Nod (Nuclear Missile); Militant & Rocket Squads, Attack Bike, Scorpion Tank, Flame Tank, Venom Craft.
- **Three Tiberium Zones** — Yellow Zone (*Dustbowl*), Blue Zone (*Dusk Metro*), and Red Zone (*Ion Crater*), with dramatic diorama crumble-and-rise transitions between sectors.
- **Desktop & Touch Controls** — drag-box selection, right-click move/attack/harvest/rally, control groups (`1`–`5`), `WASD`/scroll camera, plus first-class touch pan, pinch-zoom, box-select toggle, and floating deploy confirm/cancel.

## Build & Run

Open `index.html` directly in any WebGL 2 browser, or rebuild from `src/`:

```bash
python3 tools/build.py
```
