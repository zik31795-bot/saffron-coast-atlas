// main.js — Saffron Coast: The Sunward Atlas. An open-world errand across
// meadows, pinewood, dunes and frostcap: walk, sprint, drive the brass
// buggy, sail the Azuremere skiff, follow the dashed route on your map,
// and carry the Atlas pieces from landmark to landmark until the chart
// of the whole coast is whole again.

import {
  WORLD_W, WORLD_H, LANDMARKS, landmark, BUILDINGS, SHARDS, CHESTS,
  buildScatter, paintTerrain, biomeAt, isWater, onBridge, onRoad, inLake,
} from './world.js';
import { draw } from './render.js';
import { wakeAudio, sfx } from './audio.js';

export const VIEW_W = 1280, VIEW_H = 720;

// The quest chain: five errands that criss-cross the whole coast, each
// with a road-following route for the map's dashed line.
export const QUESTS = [
  {
    title: 'A Parcel for the Miller', giver: 'Mara of Meadowbrook', from: 'village', to: 'windmill',
    brief: 'Take Mara’s parcel of saffron seed up the west road to Bram at the Skywheel Windmill.',
    reward: 40, route: [[2080, 2840], [1780, 2540], [1480, 2240]],
    done: 'Bram grins: “Seed for spring! Take this lamp-oil on to the Sunspire, would you?”',
  },
  {
    title: 'Oil for the Sunspire', giver: 'Bram the Miller', from: 'windmill', to: 'lighthouse',
    brief: 'Carry the lamp-oil east — over the Glasswater bridge, past Moonwell Temple — to Wren at the Sunspire Lighthouse.',
    reward: 65, route: [[1480, 2240], [1780, 2540], [2080, 2840], [2380, 2440], [2640, 2065], [2620, 1620], [3120, 1900], [3680, 2040], [4200, 2120], [4520, 2180]],
    done: 'Wren lights the great lamp. “The Moonwell keepers guard a relic your Atlas needs. Go.”',
  },
  {
    title: 'The Moonwell Relic', giver: 'Wren the Lampkeeper', from: 'lighthouse', to: 'temple',
    brief: 'Sail or ride back west to Moonwell Temple and claim the silver relic from Keeper Sela.',
    reward: 80, route: [[4520, 2180], [4200, 2120], [3680, 2040], [3120, 1900], [2620, 1620]],
    done: 'Sela presses the relic into your hands. “The Frost Observatory charts the last page.”',
  },
  {
    title: 'Charts of the Frostcap', giver: 'Keeper Sela', from: 'temple', to: 'observatory',
    brief: 'Cross the north bridge and climb into the snow to the Frost Observatory. Dress warm, run fast.',
    reward: 100, route: [[2620, 1620], [2480, 1180], [2400, 1120], [2420, 430]],
    done: 'Astronomer Ivo unrolls the star chart. “One page left — the harbour page, at Port Saffron.”',
  },
  {
    title: 'The Sunward Atlas', giver: 'Astronomer Ivo', from: 'observatory', to: 'port',
    brief: 'Bring every page home to Port Saffron and bind the Sunward Atlas on the harbour steps.',
    reward: 150, route: [[2420, 430], [2400, 1120], [2480, 1180], [2620, 1620], [2640, 2065], [2380, 2440], [2080, 2840], [2440, 2960], [2920, 3120], [3480, 3340]],
    done: 'The Atlas is whole. Every road, reef and rooftop of the Saffron Coast, charted by your own feet.',
  },
];

const NPC_DEFS = [
  { name: 'Mara', role: 'seed-keeper', x: 2020, y: 2900, coat: '#c2503c', home: [2020, 2900], wander: 90 },
  { name: 'Bram', role: 'the miller', x: 1540, y: 2320, coat: '#7c5a2e', home: [1540, 2320], wander: 80 },
  { name: 'Wren', role: 'lampkeeper', x: 4460, y: 2260, coat: '#2e6e8e', home: [4460, 2260], wander: 70 },
  { name: 'Sela', role: 'temple keeper', x: 2560, y: 1700, coat: '#5a4a8e', home: [2560, 1700], wander: 70 },
  { name: 'Ivo', role: 'astronomer', x: 2480, y: 510, coat: '#31456e', home: [2480, 510], wander: 60 },
  { name: 'Old Tam', role: 'harbourmaster', x: 3540, y: 3410, coat: '#38624a', home: [3540, 3410], wander: 90 },
  { name: 'Yusra', role: 'caravan chief', x: 4060, y: 980, coat: '#b5762f', home: [4060, 980], wander: 110 },
  { name: 'Fen', role: 'keep warden', x: 820, y: 850, coat: '#6e3a2e', home: [820, 850], wander: 80 },
  { name: 'Pip', role: 'goatherd', x: 1760, y: 2620, coat: '#4a7d3a', home: [1760, 2620], wander: 160 },
  { name: 'Noor', role: 'fisher', x: 3360, y: 3180, coat: '#2e7d7a', home: [3360, 3180], wander: 80 },
];

function makeAnimals() {
  const defs = [];
  const spots = [
    ['deer', 900, 1600], ['deer', 1200, 1200], ['deer', 1700, 2400], ['deer', 600, 2100],
    ['rabbit', 1900, 2600], ['rabbit', 1500, 2800], ['rabbit', 2300, 2700],
    ['camel', 3950, 760], ['camel', 4300, 1180], ['goat', 2250, 700], ['goat', 2620, 620],
    ['gull', 3700, 2400], ['gull', 4100, 2900], ['gull', 3400, 3000], ['fox', 1100, 2000],
  ];
  for (const [kind, x, y] of spots)
    defs.push({ kind, x, y, home: [x, y], ang: Math.random() * 6.28, t: Math.random() * 4, moving: false, phase: Math.random() * 6.28 });
  return defs;
}

export function newGame() {
  return {
    mode: 'title',            // title | play | map | victory
    time: 0, dayT: 0.32,      // dayT 0..1, starts mid-morning
    player: { x: 2020, y: 2970, vx: 0, vy: 0, face: 1, ang: -Math.PI / 2, walk: 0, moving: false, hp: 100, stamina: 100 },
    buggy: { x: 2140, y: 3010, ang: -0.6, speed: 0, kind: 'buggy' },
    skiff: { x: 3560, y: 3180, ang: 0.4, speed: 0, kind: 'skiff' },
    riding: null,             // null | buggy | skiff
    quest: 0, questState: 'active',   // active | done(all)
    gold: 12, shards: 0, chests: 0,
    toast: null, popup: null, prompt: '',
    cam: { x: 2020, y: 2900, shake: 0 },
    scatter: buildScatter(),
    npcs: NPC_DEFS.map(d => ({ ...d, ang: 0, t: Math.random() * 3, tx: d.x, ty: d.y, walk: 0, moving: false })),
    animals: makeAnimals(),
    particles: [], clouds: Array.from({ length: 26 }, (_, i) => ({
      x: (i * 613) % WORLD_W, y: (i * 389) % WORLD_H, s: 0.7 + (i % 5) * 0.22, v: 9 + (i % 4) * 4,
    })),
    birds: Array.from({ length: 14 }, (_, i) => ({ x: (i * 977) % WORLD_W, y: (i * 571) % WORLD_H, ang: i, phase: i * 1.7 })),
    keys: new Set(), mouse: { x: 640, y: 360, down: false },
    discovered: new Set(['village']), region: 'Verdant Meadows', regionT: 0,
    stats: { walked: 0, driven: 0, sailed: 0, started: 0 },
    rain: 0, rainT: 50, stepT: 0, birdT: 6, hint: '',
  };
}

const G = newGame();
G.quests = QUESTS;
G.terrain = paintTerrain(0.5);
window.__game = G;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW_W * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW_H * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas); fitCanvas();

export function toast(title, body, secs = 4.5) {
  G.toast = { title, body, t: secs };
  statusEl.textContent = `${title}. ${body}`;
}
function popup(title, lines) { G.popup = { title, lines, t: 6 }; }

function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = speed * (0.35 + Math.random() * 0.85);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 0.7 + Math.random() * 0.6, t: 0, color, r: 2.5 + Math.random() * 3.5 });
  }
}

function solidAt(x, y) {
  for (const b of BUILDINGS)
    if (Math.abs(x - b.x) < b.w / 2 + 12 && Math.abs(y - b.y) < b.h / 2 + 6 && y < b.y + b.h / 2 + 14) return true;
  for (const l of LANDMARKS) {
    const r = l.kind === 'windmill' || l.kind === 'lighthouse' ? 58 : l.kind === 'castle' ? 150 : 86;
    if (Math.hypot(x - l.x, y - l.y) < r && (l.kind === 'windmill' || l.kind === 'lighthouse' || l.kind === 'castle' || l.kind === 'observatory' || l.kind === 'temple')) return true;
  }
  return false;
}
function walkable(x, y) {
  if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return false;
  if (solidAt(x, y)) return false;
  if (isWater(x, y) && !onBridge(x, y)) return false;
  return true;
}
function drivable(x, y) {
  if (x < 50 || y < 50 || x > WORLD_W - 50 || y > WORLD_H - 50) return false;
  if (solidAt(x, y)) return false;
  if (isWater(x, y) && !onBridge(x, y)) return false;
  return true;
}
function sailable(x, y) {
  if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return false;
  return isWater(x, y) || inLake(x, y, 26);
}

export function questTarget() {
  if (G.quest >= QUESTS.length) return null;
  return landmark(QUESTS[G.quest].to);
}

function completeQuest() {
  const q = QUESTS[G.quest];
  G.gold += q.reward;
  sfx.quest(); burst(G.player.x, G.player.y - 30, '#ffd94d', 42, 190);
  burst(G.player.x, G.player.y - 30, '#7fe0c3', 26, 150);
  G.quest++;
  if (G.quest >= QUESTS.length) {
    G.questState = 'done';
    popup('★ Quest complete — The Sunward Atlas ★', [q.done, `Reward +${q.reward} gold · Total ${G.gold} gold`, 'Press Enter for your traveller’s summary']);
    G.mode = 'victory-pending';
  } else {
    const next = QUESTS[G.quest];
    popup(`★ Quest complete — ${q.title} ★`, [q.done, `Reward +${q.reward} gold · Shards ${G.shards}/${SHARDS.length} · Chests ${G.chests}/${CHESTS.length}`,
      `New quest: ${next.title} — follow the dashed route (M for map)`]);
    toast(`New quest: ${next.title}`, next.brief, 6);
  }
}

function tryInteract() {
  const p = G.player;
  if (G.riding) { // step out beside the vehicle
    const v = G.riding;
    const side = v.ang + Math.PI / 2;
    const nx = v.x + Math.cos(side) * 58, ny = v.y + Math.sin(side) * 58;
    if (v.kind === 'skiff' ? (walkable(nx, ny) || sailable(nx, ny)) : walkable(nx, ny)) {
      p.x = nx; p.y = ny;
    } else { p.x = v.x; p.y = v.y + 56; }
    if (v.kind === 'skiff' && isWater(p.x, p.y) && !onBridge(p.x, p.y)) {
      // wade to the nearest shore step: nudge toward land
      for (let r = 20; r < 220; r += 20) {
        let found = false;
        for (let a = 0; a < 6.28; a += 0.5) {
          const tx = v.x + Math.cos(a) * r, ty = v.y + Math.sin(a) * r;
          if (walkable(tx, ty)) { p.x = tx; p.y = ty; found = true; break; }
        }
        if (found) break;
      }
    }
    v.speed = 0; G.riding = null; sfx.splash();
    toast('On foot', 'WASD to walk · Shift to sprint · E to ride again', 2.5);
    return;
  }
  const target = questTarget();
  if (target && Math.hypot(p.x - target.x, p.y - target.y) < 190) { completeQuest(); return; }
  for (const v of [G.buggy, G.skiff]) {
    if (Math.hypot(p.x - v.x, p.y - v.y) < 92) {
      G.riding = v; p.x = v.x; p.y = v.y;
      toast(v.kind === 'buggy' ? 'Brass buggy' : 'Azuremere skiff',
        v.kind === 'buggy' ? 'W/S drive · A/D steer · Space brake · E step out' : 'W/S sail · A/D steer · E step ashore', 3.5);
      sfx.talk();
      return;
    }
  }
  for (const n of G.npcs) {
    if (Math.hypot(p.x - n.x, p.y - n.y) < 84) {
      const q = QUESTS[G.quest];
      sfx.talk();
      toast(`${n.name}, ${n.role}`, q && landmark(q.to) && Math.hypot(n.x - landmark(q.to).x, n.y - landmark(q.to).y) < 260
        ? '“You made it! Press E here to hand it over.”'
        : '“Follow the gold dashes on your map, traveller. M opens the big chart.”', 4);
      return;
    }
  }
}

function updatePrompt() {
  const p = G.player;
  if (G.mode !== 'play') { G.prompt = ''; return; }
  if (G.riding) { G.prompt = `E — step out of the ${G.riding.kind === 'buggy' ? 'buggy' : 'skiff'}`; return; }
  const target = questTarget();
  if (target && Math.hypot(p.x - target.x, p.y - target.y) < 190) {
    G.prompt = `E — complete “${QUESTS[G.quest].title}” at ${target.name}`; return;
  }
  for (const v of [G.buggy, G.skiff])
    if (Math.hypot(p.x - v.x, p.y - v.y) < 92) {
      G.prompt = `E — ${v.kind === 'buggy' ? 'drive the brass buggy' : 'sail the skiff'}`; return;
    }
  for (const n of G.npcs)
    if (Math.hypot(p.x - n.x, p.y - n.y) < 84) { G.prompt = `E — talk to ${n.name}`; return; }
  G.prompt = '';
}

function movePlayer(dt) {
  const p = G.player, k = G.keys;
  let dx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
  let dy = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
  // Mouse: hold to walk toward the pointer (screen centre is the player).
  if (G.mouse.down && dx === 0 && dy === 0) {
    const mx = G.mouse.x - VIEW_W / 2, my = G.mouse.y - VIEW_H / 2;
    if (Math.hypot(mx, my) > 36) { dx = mx; dy = my; }
  }
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (!p.moving) { p.vx *= 0.8; p.vy *= 0.8; return; }
  dx /= len; dy /= len;
  const biome = biomeAt(p.x, p.y);
  const sprinting = (k.has('shift')) && p.stamina > 1;
  let speed = sprinting ? 338 : 196;
  if (biome === 'snow') speed *= 0.78;
  if (biome === 'desert') speed *= 0.9;
  if (onRoad(p.x, p.y) || onBridge(p.x, p.y)) speed *= 1.14;
  p.stamina = Math.max(0, Math.min(100, p.stamina + (sprinting ? -26 * dt : 15 * dt)));
  p.ang = Math.atan2(dy, dx);
  if (dx !== 0) p.face = dx > 0 ? 1 : -1;
  const nx = p.x + dx * speed * dt, ny = p.y + dy * speed * dt;
  if (walkable(nx, p.y)) { G.stats.walked += Math.abs(nx - p.x); p.x = nx; }
  if (walkable(p.x, ny)) { G.stats.walked += Math.abs(ny - p.y); p.y = ny; }
  p.walk += dt * (sprinting ? 13 : 9.5);
  G.stepT -= dt;
  if (G.stepT <= 0) { sfx.step(); G.stepT = sprinting ? 0.27 : 0.38; }
  if (Math.random() < dt * 7) // dust / snow puffs at the heels
    G.particles.push({ x: p.x, y: p.y + 14, vx: -dx * 24, vy: -8, life: 0.5, t: 0, color: biome === 'snow' ? '#ffffff' : 'rgba(210,190,150,0.8)', r: 3.5 });
}

function moveVehicle(dt) {
  const v = G.riding, k = G.keys, p = G.player;
  const fwd = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
  const steer = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
  const isBoat = v.kind === 'skiff';
  const offroad = !isBoat && !onRoad(v.x, v.y) && !onBridge(v.x, v.y);
  const maxSpeed = isBoat ? 300 : offroad ? 330 : 520;
  const accel = isBoat ? 150 : 360;
  if (fwd !== 0) v.speed += fwd * accel * dt;
  else v.speed -= v.speed * (isBoat ? 0.55 : 1.5) * dt;
  if (k.has(' ')) v.speed -= v.speed * 4.2 * dt;
  v.speed = Math.max(-maxSpeed * 0.42, Math.min(maxSpeed, v.speed));
  if (Math.abs(v.speed) > 6)
    v.ang += steer * dt * (isBoat ? 1.15 : 1.9) * Math.sign(v.speed) * Math.min(1, Math.abs(v.speed) / 190);
  const nx = v.x + Math.cos(v.ang) * v.speed * dt;
  const ny = v.y + Math.sin(v.ang) * v.speed * dt;
  const ok = isBoat ? sailable(nx, ny) : drivable(nx, ny);
  if (ok) {
    const d = Math.hypot(nx - v.x, ny - v.y);
    if (isBoat) G.stats.sailed += d; else G.stats.driven += d;
    v.x = nx; v.y = ny;
  } else if (Math.abs(v.speed) > 90) {
    sfx.bump(); G.cam.shake = 6; burst(v.x, v.y, '#e8d9b0', 10, 110);
    v.speed *= -0.22;
  } else v.speed = 0;
  p.x = v.x; p.y = v.y; p.ang = v.ang; p.face = Math.cos(v.ang) >= 0 ? 1 : -1; p.moving = Math.abs(v.speed) > 8;
  if (isBoat && Math.abs(v.speed) > 40 && Math.random() < dt * 22)
    G.particles.push({ x: v.x - Math.cos(v.ang) * 34, y: v.y - Math.sin(v.ang) * 34, vx: -Math.cos(v.ang) * 40, vy: -Math.sin(v.ang) * 40, life: 0.9, t: 0, color: 'rgba(230,248,255,0.85)', r: 4.5 });
  if (!isBoat && Math.abs(v.speed) > 160 && Math.random() < dt * 16)
    G.particles.push({ x: v.x - Math.cos(v.ang) * 30, y: v.y - Math.sin(v.ang) * 30 + 12, vx: -Math.cos(v.ang) * 60, vy: -14, life: 0.6, t: 0, color: 'rgba(216,192,150,0.75)', r: 5 });
  sfx.engine(v.speed / 520, !isBoat);
}

function updatePickups() {
  const p = G.player;
  for (const s of SHARDS) {
    if (!s.taken && Math.hypot(p.x - s.x, p.y - s.y) < 46) {
      s.taken = true; G.shards++; sfx.pickup();
      burst(s.x, s.y, '#ffe97a', 18, 130);
      toast('★ Star shard', `${G.shards} of ${SHARDS.length} gathered. The Atlas margins glitter.`, 2.6);
    }
  }
  for (const c of CHESTS) {
    if (!c.opened && Math.hypot(p.x - c.x, p.y - c.y) < 58) {
      c.opened = true; G.chests++; G.gold += 25; p.hp = Math.min(100, p.hp + 30);
      sfx.chest(); burst(c.x, c.y - 14, '#ffd94d', 30, 170);
      popup('Treasure chest!', [`+25 gold · +30 health · Gold ${G.gold}`, `Chests opened ${G.chests}/${CHESTS.length}`]);
    }
  }
}

function updateWorld(dt) {
  G.time += dt;
  G.dayT = (G.dayT + dt / 300) % 1;                 // a full day every 5 minutes
  G.rainT -= dt;
  if (G.rainT <= 0) { G.rain = G.rain > 0 ? 0 : 1; G.rainT = G.rain ? 26 : 65 + Math.random() * 50; }
  for (const c of G.clouds) { c.x += c.v * dt; if (c.x > WORLD_W + 320) c.x = -320; }
  for (const b of G.birds) {
    b.ang += Math.sin(G.time * 0.4 + b.phase) * dt * 0.7;
    b.x += Math.cos(b.ang) * 62 * dt; b.y += Math.sin(b.ang) * 62 * dt;
    if (b.x < 0) b.x += WORLD_W; if (b.x > WORLD_W) b.x -= WORLD_W;
    if (b.y < 0) b.y += WORLD_H; if (b.y > WORLD_H) b.y -= WORLD_H;
  }
  G.birdT -= dt;
  if (G.birdT <= 0) { if (G.mode === 'play') sfx.bird(); G.birdT = 5 + Math.random() * 9; }
  for (const n of G.npcs) {
    n.t -= dt;
    if (n.t <= 0) {
      n.t = 2.5 + Math.random() * 4;
      n.tx = n.home[0] + (Math.random() - 0.5) * 2 * n.wander;
      n.ty = n.home[1] + (Math.random() - 0.5) * 2 * n.wander;
    }
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    n.moving = d > 8 && walkable(n.x + dx / d * 4, n.y + dy / d * 4);
    if (n.moving) {
      n.x += dx / d * 52 * dt; n.y += dy / d * 52 * dt;
      n.walk += dt * 8; n.ang = Math.atan2(dy, dx);
    }
  }
  for (const a of G.animals) {
    a.t -= dt;
    const pd = Math.hypot(G.player.x - a.x, G.player.y - a.y);
    if (a.kind !== 'gull' && pd < 150 && G.mode === 'play') { // shy wildlife flees
      const ang = Math.atan2(a.y - G.player.y, a.x - G.player.x);
      const nx = a.x + Math.cos(ang) * 215 * dt, ny = a.y + Math.sin(ang) * 215 * dt;
      if (walkable(nx, ny)) { a.x = nx; a.y = ny; }
      a.ang = ang; a.moving = true; a.phase += dt * 14; continue;
    }
    if (a.t <= 0) { a.t = 2 + Math.random() * 4; a.ang = Math.random() * 6.28; a.moving = Math.random() < 0.65; }
    if (a.moving) {
      const sp = a.kind === 'gull' ? 90 : 56;
      const nx = a.x + Math.cos(a.ang) * sp * dt, ny = a.y + Math.sin(a.ang) * sp * dt;
      if (a.kind === 'gull' || walkable(nx, ny)) { a.x = nx; a.y = ny; }
      else a.ang += 2.4;
      if (Math.hypot(a.x - a.home[0], a.y - a.home[1]) > 420) a.ang = Math.atan2(a.home[1] - a.y, a.home[0] - a.x);
      a.phase += dt * 10;
    }
  }
  G.particles = G.particles.filter(pt => {
    pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 130 * dt;
    return pt.t < pt.life;
  });
  // Region discovery + health: frost and dune heat nibble, villages mend.
  const p = G.player, biome = biomeAt(p.x, p.y);
  const regionName = { snow: 'Frostcap Heights', desert: 'Saffron Dunes', forest: 'Pinewood Deep', meadow: 'Verdant Meadows', beach: 'Azuremere Shore', water: 'Azuremere' }[biome];
  if (regionName !== G.region) { G.region = regionName; G.regionT = 3.2; }
  G.regionT = Math.max(0, G.regionT - dt);
  for (const l of LANDMARKS)
    if (!G.discovered.has(l.id) && Math.hypot(p.x - l.x, p.y - l.y) < 330) {
      G.discovered.add(l.id);
      toast(`✦ Discovered — ${l.name}`, `${G.discovered.size} of ${LANDMARKS.length} landmarks found`, 3.5);
      sfx.pickup();
    }
  if (G.mode === 'play' && !G.riding) {
    if (biome === 'snow' || biome === 'desert') p.hp -= dt * 0.55;
    else p.hp = Math.min(100, p.hp + dt * 1.1);
    if (p.hp <= 0) {
      p.hp = 70; p.x = 2080; p.y = 2970; G.gold = Math.max(0, G.gold - 10);
      toast('You wake in Meadowbrook', 'Mara dragged you home. −10 gold for the trouble.', 5);
    }
  }
  if (G.toast) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }
  if (G.popup) { G.popup.t -= dt; if (G.popup.t <= 0) G.popup = null; }
}

function update(dt) {
  if (G.mode === 'title') { // slow pan over the coast behind the title
    G.time += dt; G.dayT = 0.34;
    G.cam.x = 2400 + Math.sin(G.time * 0.05) * 1250;
    G.cam.y = 1850 + Math.cos(G.time * 0.037) * 820;
    updateWorldAmbient(dt);
    return;
  }
  if (G.mode === 'map' || G.mode === 'victory') { G.time += dt; return; }
  if (G.riding) moveVehicle(dt); else { movePlayer(dt); sfx.engine(0, false); }
  updatePickups();
  updateWorld(dt);
  updatePrompt();
  const p = G.player;
  const lookX = G.riding ? Math.cos(G.riding.ang) * Math.min(150, Math.abs(G.riding.speed) * 0.28) : 0;
  const lookY = G.riding ? Math.sin(G.riding.ang) * Math.min(110, Math.abs(G.riding.speed) * 0.2) : 0;
  G.cam.x += (p.x + lookX - G.cam.x) * Math.min(1, dt * 5.5);
  G.cam.y += (p.y + lookY - G.cam.y) * Math.min(1, dt * 5.5);
  G.cam.shake = Math.max(0, G.cam.shake - dt * 26);
}
function updateWorldAmbient(dt) {
  for (const c of G.clouds) { c.x += c.v * dt; if (c.x > WORLD_W + 320) c.x = -320; }
  for (const b of G.birds) { b.x += 55 * dt; if (b.x > WORLD_W) b.x = 0; }
}

function startGame() {
  if (G.mode !== 'title') return;
  G.mode = 'play'; G.stats.started = G.time;
  G.cam.x = G.player.x; G.cam.y = G.player.y;
  toast(`Quest 1 — ${QUESTS[0].title}`, QUESTS[0].brief, 7);
  sfx.quest();
}

addEventListener('keydown', e => {
  wakeAudio();
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  G.keys.add(key === 'shift' ? 'shift' : key);
  if (G.mode === 'title' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if (G.mode === 'victory-pending' && key === 'enter') { G.mode = 'victory'; G.popup = null; return; }
  if (G.mode === 'victory' && key === 'enter') { location.reload(); return; }
  if (key === 'm' || key === 'tab') {
    e.preventDefault();
    if (G.mode === 'play') G.mode = 'map';
    else if (G.mode === 'map') G.mode = 'play';
    return;
  }
  if (key === 'escape' && G.mode === 'map') { G.mode = 'play'; return; }
  if (key === 'e' && G.mode === 'play' && !e.repeat) tryInteract();
});
addEventListener('keyup', e => G.keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  G.mouse.x = (e.clientX - r.left) / r.width * VIEW_W;
  G.mouse.y = (e.clientY - r.top) / r.height * VIEW_H;
});
canvas.addEventListener('pointerdown', e => {
  wakeAudio(); G.mouse.down = true;
  canvas.dispatchEvent(new PointerEvent('pointermove', e));
  if (G.mode === 'title') startGame();
  else if (G.mode === 'map') G.mode = 'play';
  else if (G.mode === 'victory-pending') { G.mode = 'victory'; G.popup = null; }
});
addEventListener('pointerup', () => { G.mouse.down = false; });

// ---- screenshot staging (?shot=cover|map|vehicle|quest) -------------------
// Drives the real game into the state each screenshot must show.
function stageShot(name) {
  const p = G.player;
  G.mode = 'play'; G.dayT = 0.36; G.rain = 0; G.rainT = 999;
  if (name === 'cover') {
    G.quest = 0; G.gold = 52; G.shards = 3; G.chests = 1;
    SHARDS.slice(0, 3).forEach(s => { s.taken = true; });
    p.x = 1700; p.y = 2330; p.ang = -2.25; p.face = -1; p.walk = 1.2; p.moving = true;
    G.buggy.x = 1830; G.buggy.y = 2410; G.buggy.ang = -2.25;
    G.skiff.x = 3560; G.skiff.y = 3180;
    const pip = G.npcs.find(n => n.name === 'Pip'); pip.x = 1595; pip.y = 2450;
    const deer = G.animals.find(a => a.kind === 'deer'); deer.x = 1920; deer.y = 2210; deer.ang = 2.6;
    G.toast = null;
  } else if (name === 'map') {
    G.quest = 1; G.gold = 92; G.shards = 7; G.chests = 2;
    LANDMARKS.forEach(l => G.discovered.add(l.id));
    p.x = 2080; p.y = 2840;
    G.mode = 'map';
  } else if (name === 'vehicle') {
    G.quest = 1; G.gold = 92; G.shards = 6; G.chests = 2;
    G.buggy.x = 2640; G.buggy.y = 2065; G.buggy.ang = -1.25; G.buggy.speed = 430;
    G.riding = G.buggy; p.x = G.buggy.x; p.y = G.buggy.y;
    G.skiff.x = 3120; G.skiff.y = 2380; G.skiff.ang = 0.7;
    toast('Oil for the Sunspire', 'Over the Glasswater bridge — Moonwell Temple ahead', 99);
  } else if (name === 'quest') {
    G.quest = 1; G.gold = 64; G.shards = 4; G.chests = 1;
    p.x = 1700; p.y = 2420; p.ang = -2.2; p.face = -1; p.walk = 0.6;
    G.buggy.x = 1880; G.buggy.y = 2520; G.buggy.ang = -2.25;
    const bram = G.npcs.find(n => n.name === 'Bram'); bram.x = 1560; bram.y = 2340;
    popup('★ Quest complete — A Parcel for the Miller ★',
      ['Bram grins: “Seed for spring! Take this lamp-oil to the Sunspire.”',
       'Reward +40 gold · Gold 64 · Shards 4/24 · Chests 1/8',
       'New quest: Oil for the Sunspire — east over the Glasswater bridge']);
  }
  G.cam.x = p.x; G.cam.y = p.y;
  if (name === 'quest') { G.cam.x = p.x + 180; G.cam.y = p.y - 60; }
  G.staged = name;
}

const params = new URLSearchParams(location.search);
if (params.has('shot')) stageShot(params.get('shot'));

// ---- headless self-test (?test=1): drives the real update loop -----------
if (params.has('test')) {
  const log = [];
  const step = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) update(dt); };
  const press = (...ks) => { G.keys.clear(); ks.forEach(k => G.keys.add(k)); };
  G.mode = 'play'; G.player.x = 1600; G.player.y = 3050; G.cam.x = 1600; G.cam.y = 3050;
  const startX = G.player.x, startY = G.player.y;
  press('w'); step(90);
  log.push(`walk:${Math.round(Math.hypot(G.player.x - startX, G.player.y - startY))}`);
  press('shift', 'd'); step(60);
  log.push(`sprint-stamina:${Math.round(G.player.stamina)}`);
  // walk to the buggy and drive it
  G.buggy.x = 2560; G.buggy.y = 3090; G.player.x = G.buggy.x - 40; G.player.y = G.buggy.y; press();
  tryInteract(); log.push(`riding:${G.riding ? G.riding.kind : 'none'}`);
  G.buggy.ang = Math.atan2(250, 920); press('w'); step(120);
  log.push(`buggy-speed:${Math.round(G.buggy.speed)} driven:${Math.round(G.stats.driven)}`);
  press(); tryInteract(); log.push(`dismount:${G.riding === null}`);
  // sail the skiff
  G.player.x = G.skiff.x - 40; G.player.y = G.skiff.y;
  tryInteract(); log.push(`sailing:${G.riding ? G.riding.kind : 'none'}`);
  G.skiff.ang = 0.2; press('w'); step(150);
  log.push(`skiff-speed:${Math.round(G.skiff.speed)} sailed:${Math.round(G.stats.sailed)}`);
  press(); tryInteract();
  log.push(`ashore:${!isWater(G.player.x, G.player.y) || onBridge(G.player.x, G.player.y)}`);
  // complete quest 1 at the windmill, then check the chain advanced
  const wm = landmark('windmill');
  G.player.x = wm.x + 90; G.player.y = wm.y + 90;
  const goldBefore = G.gold; tryInteract();
  log.push(`quest:${G.quest} gold:+${G.gold - goldBefore}`);
  // pick up a shard and open a chest
  const shard = SHARDS.find(s => !s.taken);
  G.player.x = shard.x; G.player.y = shard.y; updatePickups();
  log.push(`shards:${G.shards}`);
  const chest = CHESTS.find(c => !c.opened);
  G.player.x = chest.x; G.player.y = chest.y; updatePickups();
  log.push(`chests:${G.chests}`);
  // map toggle + a long soak for stability
  G.mode = 'map'; step(30); log.push(`map:${G.mode}`);
  G.mode = 'play'; press('a'); step(600);
  log.push(`soak-ok hp:${Math.round(G.player.hp)} region:${G.region}`);
  window.__test = log.join(' ');
  document.title = `TEST ${window.__test}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.staged) update(dt);
  else { G.time += dt; }        // staged screenshots hold their pose
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
