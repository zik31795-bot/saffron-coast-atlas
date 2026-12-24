# 🌅 Saffron Coast — The Sunward Atlas

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/zik31795-bot/saffron-coast-atlas/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/zik31795-bot/saffron-coast-atlas/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world adventure built for the
[make.fun "Make the best open world game" bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).
Cross a whole coast — Verdant Meadows, Pinewood Deep, the Saffron Dunes,
Frostcap Heights and the great lake Azuremere — on foot, in a brass buggy,
and under sail, carrying the pages of the Sunward Atlas from landmark to
landmark until the chart is whole.

![Cover](screenshots/1-cover.jpg)

## The world

- **Five regions, eight landmarks**: Port Saffron, Meadowbrook, the Skywheel
  Windmill, Copperroof Keep, Moonwell Temple, the Sunspire Lighthouse, the
  Frost Observatory and the Dune Caravanserai — joined by roads, three
  bridges over the Glasswater River, and open water.
- **A five-quest chain** that criss-crosses the coast, with a dashed route
  drawn on the ground, the minimap and the full-screen parchment chart,
  a compass strip, a light-pillar beacon and a quest tracker with distance.
- **Two vehicles**: drive the brass buggy on roads (faster) or cross-country,
  and sail the striped-sail skiff across Azuremere and up the river.
- **Things to find**: 24 star shards, 8 treasure chests, landmark discovery,
  10 named NPCs, deer, rabbits, camels, goats, a fox and gulls.
- **A living coast**: day/night cycle with dawn and dusk grades, lamp glow
  and a rotating lighthouse beam, drifting cloud shadows, rain showers,
  chimney smoke, water sparkle and synthesized WebAudio sound throughout.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server) — no build step, no network, no assets. Everything — art,
world, sound — is generated in code.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | walk · drive · sail |
| Shift | sprint (stamina) |
| E | talk · ride / step out · hand over a quest |
| M / Tab | full-screen map |
| Space | buggy brake |
| Hold mouse | walk toward the pointer |

## Layout

- `game/` — the static game (`index.html` + `src/world.js`, `src/main.js`,
  `src/render.js`, `src/audio.js`)
- `screenshots/` — four real renders: cover, big map, bridge crossing,
  quest complete
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
