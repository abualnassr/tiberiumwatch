# Tiberium Watch

A miniature 3D isometric real-time strategy game inspired by *Command & Conquer 3: Tiberium Wars*, built with the single-file procedural diorama aesthetic of Cinderwatch.

## Features

- **Zero external asset files** — all textures, 3D structures, vehicles, mechs, infantry, Tiberium crystals, lighting, post-processing, and Web Audio SFX/faction-adaptive synth music are generated in code and bundled into a single standalone `index.html`.
- **Miniature Diorama Post-Processing** — half-res texel-snapped orthographic rendering with depth-reconstructed SSAO, 14-light volumetric low-lying mist, tilt-shift bokeh depth of field, dual-scale HDR bloom, ACES filmic tone mapping, Bayer 8×8 ordered dithering, and 3D terrain-hugging Fog of War.
- **Three Playable Factions (GDI, Nod & Scrin)** — asymmetric structures, defenses, units, tech upgrades, commander support powers, and superweapons:
  - **GDI**: Construction Yard (packable MCV), Power Plant, Refinery (+ Harvester), Barracks, War Factory (with visible Repair Drones), Command Post, Watchtower, Guardian Cannon, Sonic Emitter, Ion Cannon Control; Rifle, Missile, **Zone Troopers** (Jumpjets!), **Engineer**; Pitbull (stealth detector), Predator Tank, **Juggernaut** artillery walker, Mammoth Tank, Orca Gunship, **Surveyor** expansion outpost; **Railguns** & **Composite Armor** upgrades; **Radar Scan** & **Zone Drop Pods** powers.
  - **Nod**: Construction Yard (packable MCV), Power Plant, Refinery (+ Harvester), Hand of Nod, War Factory, Operations Center, Shredder Turret, Laser Turret, Obelisk of Light, Temple of Nod (Nuclear Missile); Militant, Rocket, **Black Hand**, **Saboteur**; Attack Bike, Scorpion Tank, **Stealth Tank** (cloaked!), Flame Tank, **Avatar Mech**, Venom Craft, **Emissary** expansion outpost; **Laser Capacitors** & **Tiberium Core Missiles** upgrades; **Cloaking Field** & **Catalyst Strike** powers.
  - **Scrin**: Drone Platform (packable Drone Ship), Reactor, Extractor (+ Harvester), Portal, Warp Sphere, Nerve Center, Buzzer Hive, Photon Cannon, **Storm Column** (lightning!), **Rift Generator** (gravity vortex!); **Buzzers**, **Disintegrators**, **Shock Troopers**, **Assimilator**; **Seeker Tank**, **Devourer Tank**, **Annihilator Tripod**, **Stormrider**, **Explorer** expansion outpost; **Plasma Discs** & **Forcefields** upgrades; **Ion Storm** & **Phase Field** powers.
- **Auto-Parallel Production & Tactical Depth** — Multiple War Factories and Barracks train and deploy simultaneously to their individual rally points (`PRIMARY` toggle), directional rear-armor flanking bonus (+35%), **Reverse Move** (`V`), **Garrisonable buildings** (cleared by Flame/Black Hand/Buzzers), Engineer building capture, and toggleable **Fog of War** (`F`).
- **Three Handcrafted Map Layouts & 5 AI Personalities** — *Tournament Dustbowl* (Yellow Zone), *Small Town USA* (Blue Zone), and *Redzone Rampage* (Red Zone) with Balanced, Rusher, Turtle, Steamroller, and Guerrilla AI + active base defense reactions.
- **1v1, 2v2 Allied Skirmish & Direct P2P Multiplayer** — Zero-server WebRTC invite codes for **1v1 VS Brother** and **2v2 Co-op vs AI**, plus post-match battle timeline debrief.
- **Desktop & Touch Controls** — drag-box selection, right-click move/attack/harvest/rally/garrison, control groups (`1`–`5`), `WASD`/scroll/`Q`/`E` camera, `V` reverse move, `J` jumpjets, `F` fog toggle, plus touch pan, pinch-zoom, box-select toggle, and floating deploy confirm/cancel.

## Build & Run

Open `index.html` directly in any WebGL 2 browser (the original v1 build is also preserved at `v1/index.html`), or rebuild from `src/`:

```bash
python3 tools/build.py
```
