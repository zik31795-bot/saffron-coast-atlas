// world.js — the Saffron Coast itself: geography, regions, roads, river,
// landmarks, scatter (trees/rocks/cacti), collectibles and the painted
// terrain. Everything is generated from a fixed seed so the coast is the
// same for every traveller. No assets, no network: pure canvas painting.

export const WORLD_W = 4800;
export const WORLD_H = 3600;

// Deterministic RNG (mulberry32) so terrain/scatter never change between runs.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LAKE = { x: 3820, y: 2720, rx: 760, ry: 610 };
// The Glasswater River: frostcap meltwater running south into Azuremere.
export const RIVER = [
  [2380, -60], [2520, 420], [2360, 880], [2580, 1320],
  [2380, 1760], [2720, 2080], [3120, 2320], [3440, 2520],
];

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}
export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++)
    best = Math.min(best, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return best;
}

export function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.x) / (LAKE.rx + pad), dy = (y - LAKE.y) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}
export function isWater(x, y) {
  return inLake(x, y) || distToPolyline(x, y, RIVER) < 74;
}

// Bridges carry the roads over the Glasswater. [x1,y1,x2,y2]
export const BRIDGES = [
  [2420, 1990, 2860, 2140],   // Meadowbrook–Moonwell road over the river bend
  [2280, 1060, 2520, 1180],   // Frostcap trail crossing
  [2960, 2240, 3300, 2400],   // Sunspire shore road crossing
];
export function onBridge(x, y) {
  return BRIDGES.some(b => distToSegment(x, y, b[0], b[1], b[2], b[3]) < 46);
}

// Regions, roughly: frostcap north-centre, dunes north-east, pinewood
// north-west, meadows the green heart, Azuremere the great south-east lake.
export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (inLake(x, y, 90)) return 'beach';
  const frost = y < 700 - Math.abs(x - 2400) * 0.10 && x > 1300 && x < 3500;
  if (frost) return 'snow';
  if (x > 3350 && y < 1500 - (x - 3350) * 0.25) return 'desert';
  if (x < 1550 && y < 1850 - x * 0.18) return 'forest';
  return 'meadow';
}

export const REGIONS = [
  { name: 'Frostcap Heights', x: 1960, y: 250 },
  { name: 'Pinewood Deep', x: 720, y: 980 },
  { name: 'Saffron Dunes', x: 4080, y: 620 },
  { name: 'Verdant Meadows', x: 1650, y: 2980 },
  { name: 'Azuremere', x: 3820, y: 2720 },
  { name: 'Glasswater River', x: 2240, y: 1560 },
];

// Landmarks: the named places quests and the map point at.
export const LANDMARKS = [
  { id: 'port', name: 'Port Saffron', icon: '⚓', x: 3480, y: 3340, kind: 'port' },
  { id: 'village', name: 'Meadowbrook', icon: '⌂', x: 2080, y: 2840, kind: 'village' },
  { id: 'windmill', name: 'Skywheel Windmill', icon: '✦', x: 1480, y: 2240, kind: 'windmill' },
  { id: 'castle', name: 'Copperroof Keep', icon: '♜', x: 760, y: 760, kind: 'castle' },
  { id: 'temple', name: 'Moonwell Temple', icon: '☾', x: 2620, y: 1620, kind: 'temple' },
  { id: 'lighthouse', name: 'Sunspire Lighthouse', icon: '☀', x: 4520, y: 2180, kind: 'lighthouse' },
  { id: 'observatory', name: 'Frost Observatory', icon: '✧', x: 2420, y: 430, kind: 'observatory' },
  { id: 'caravanserai', name: 'Dune Caravanserai', icon: '☼', x: 4120, y: 900, kind: 'caravanserai' },
];
export const landmark = id => LANDMARKS.find(l => l.id === id);

// Roads join the landmarks; quest routes follow these waypoints so the
// dashed line on the map is a road you can actually drive.
export const ROADS = [
  [[3480, 3340], [2920, 3120], [2440, 2960], [2080, 2840]],                    // port → village
  [[2080, 2840], [1780, 2540], [1480, 2240]],                                  // village → windmill
  [[1480, 2240], [1180, 1880], [940, 1420], [820, 1080], [760, 760]],          // windmill → keep
  [[2080, 2840], [2380, 2440], [2640, 2065], [2620, 1620]],                    // village → temple (bridge)
  [[2620, 1620], [3120, 1900], [3680, 2040], [4200, 2120], [4520, 2180]],      // temple → lighthouse
  [[2620, 1620], [2480, 1180], [2400, 1120], [2420, 430]],                     // temple → observatory (bridge)
  [[2620, 1620], [3180, 1300], [3680, 1080], [4120, 900]],                     // temple → caravanserai
  [[4120, 900], [4380, 1500], [4520, 2180]],                                   // caravanserai → lighthouse
  [[3480, 3340], [3980, 3300], [4380, 2920], [4520, 2180]],                    // port → lighthouse shore road
];
export function onRoad(x, y) {
  return ROADS.some(r => distToPolyline(x, y, r) < 52);
}

// Buildings with collision circles: village houses, port warehouses, etc.
export const BUILDINGS = [
  // Meadowbrook cottages
  { x: 1960, y: 2740, w: 120, h: 92, roof: '#b5502e', wall: '#f2e3c2', kind: 'house' },
  { x: 2200, y: 2720, w: 132, h: 98, roof: '#8a5a34', wall: '#efe0bd', kind: 'house' },
  { x: 1930, y: 2960, w: 112, h: 88, roof: '#a03d2a', wall: '#f6e8c8', kind: 'house' },
  { x: 2240, y: 2960, w: 124, h: 94, roof: '#b5502e', wall: '#eed9ae', kind: 'house' },
  { x: 2080, y: 2840, w: 150, h: 112, roof: '#7c4a26', wall: '#f8ecd0', kind: 'hall' },
  // Port Saffron warehouses + dock houses
  { x: 3300, y: 3260, w: 150, h: 104, roof: '#5d6e7a', wall: '#e8dcc0', kind: 'warehouse' },
  { x: 3660, y: 3280, w: 140, h: 100, roof: '#96603a', wall: '#f0e2c4', kind: 'warehouse' },
  { x: 3480, y: 3340, w: 132, h: 100, roof: '#b5502e', wall: '#f8ecd0', kind: 'hall' },
  // Caravanserai domes
  { x: 4000, y: 980, w: 128, h: 96, roof: '#c98a3d', wall: '#f3dfba', kind: 'dome' },
  { x: 4240, y: 820, w: 116, h: 90, roof: '#b5762f', wall: '#eed7ae', kind: 'dome' },
];

// Scatter: trees, pines, cacti, rocks, flowers, reeds — seeded, biome-aware,
// kept off roads, water and landmark aprons.
export function buildScatter() {
  const rand = rng(20261224);
  const items = [];
  const clear = (x, y, r) =>
    !isWater(x, y) && !onRoad(x, y) && !onBridge(x, y) &&
    LANDMARKS.every(l => Math.hypot(x - l.x, y - l.y) > r) &&
    BUILDINGS.every(b => Math.abs(x - b.x) > b.w * 0.85 || Math.abs(y - b.y) > b.h * 0.95);
  let guard = 0;
  while (items.length < 1500 && guard++ < 30000) {
    const x = 60 + rand() * (WORLD_W - 120), y = 60 + rand() * (WORLD_H - 120);
    const b = biomeAt(x, y);
    if (b === 'water' || b === 'beach') continue;
    const roll = rand();
    let kind = null;
    if (b === 'forest') kind = roll < 0.82 ? 'pine' : roll < 0.92 ? 'rock' : 'bush';
    else if (b === 'meadow') kind = roll < 0.30 ? 'tree' : roll < 0.42 ? 'pine' : roll < 0.72 ? 'flowers' : roll < 0.86 ? 'bush' : 'rock';
    else if (b === 'desert') kind = roll < 0.34 ? 'cactus' : roll < 0.62 ? 'rock' : roll < 0.8 ? 'bones' : 'drybush';
    else if (b === 'snow') kind = roll < 0.55 ? 'snowpine' : roll < 0.85 ? 'rock' : 'snowman';
    if (!kind || !clear(x, y, kind === 'flowers' ? 90 : 170)) continue;
    items.push({ kind, x, y, s: 0.75 + rand() * 0.7, hue: rand(), phase: rand() * 6.28 });
  }
  // Reeds and lily pads along the shores.
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.283, rr = 0.97 + rand() * 0.06;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rr, y = LAKE.y + Math.sin(a) * LAKE.ry * rr;
    items.push({ kind: rand() < 0.6 ? 'reed' : 'lily', x, y, s: 0.7 + rand() * 0.8, hue: rand(), phase: rand() * 6.28 });
  }
  items.sort((p, q) => p.y - q.y);
  return items;
}

// Star shards (collectible) and treasure chests, tucked at scenic spots.
export const SHARDS = [
  [1180, 2620], [1620, 1980], [760, 1180], [420, 520], [1180, 640], [1980, 1180],
  [2860, 880], [3380, 620], [3980, 420], [4520, 760], [4460, 1520], [3820, 1760],
  [3180, 1640], [2260, 2060], [1720, 3160], [2620, 3260], [3160, 2920], [4200, 3120],
  [4620, 2620], [3820, 2720], [1020, 3180], [520, 2380], [2420, 240], [2080, 1560],
].map(([x, y], i) => ({ id: i, x, y, taken: false }));
export const CHESTS = [
  [880, 880], [4280, 640], [2980, 1420], [1320, 2920],
  [4520, 1960], [2380, 560], [3560, 3180], [560, 1760],
].map(([x, y], i) => ({ id: i, x, y, opened: false }));

// ---- painted terrain (offscreen, half scale) ------------------------------
const BIOME_PAINT = {
  meadow: ['#79b657', '#8ac46a', '#6aa84e', '#97cc74'],
  forest: ['#4d7d45', '#5c8f50', '#426e3c', '#679a58'],
  desert: ['#e6c078', '#efcb8a', '#dcb26a', '#f4d79c'],
  snow: ['#eef4f8', '#e2edf4', '#f7fbfd', '#d8e6ef'],
  beach: ['#ecd9a4', '#f2e2b2', '#e4cd92', '#f6eabe'],
};
export function paintTerrain(scale = 0.5) {
  const c = document.createElement('canvas');
  c.width = WORLD_W * scale; c.height = WORLD_H * scale;
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const rand = rng(777001);
  g.fillStyle = '#79b657'; g.fillRect(0, 0, WORLD_W, WORLD_H);
  // Large soft biome washes first, then texture.
  for (let i = 0; i < 2600; i++) {
    const x = rand() * WORLD_W, y = rand() * WORLD_H;
    const b = biomeAt(x, y);
    if (b === 'water') continue;
    const pal = BIOME_PAINT[b];
    g.fillStyle = pal[(rand() * pal.length) | 0];
    g.globalAlpha = 0.5 + rand() * 0.5;
    g.beginPath();
    g.ellipse(x, y, 90 + rand() * 260, 60 + rand() * 170, rand() * 3.14, 0, 6.29);
    g.fill();
  }
  g.globalAlpha = 1;
  // Dune ridges in the north-east.
  g.strokeStyle = 'rgba(196,150,80,0.55)'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = 3450 + rand() * 1250, y = 80 + rand() * 1250;
    if (biomeAt(x, y) !== 'desert') continue;
    g.beginPath(); g.arc(x, y, 60 + rand() * 130, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  }
  // Meadow mow-stripes near the village fields.
  for (let i = 0; i < 7; i++) {
    g.fillStyle = i % 2 ? 'rgba(214,178,92,0.5)' : 'rgba(140,190,90,0.5)';
    g.fillRect(1560 + i * 62, 3000, 62, 330);
  }
  // Fine speckle texture everywhere on land.
  for (let i = 0; i < 26000; i++) {
    const x = rand() * WORLD_W, y = rand() * WORLD_H;
    const b = biomeAt(x, y);
    if (b === 'water') continue;
    g.fillStyle = BIOME_PAINT[b][(rand() * 4) | 0];
    g.globalAlpha = 0.35 + rand() * 0.45;
    g.fillRect(x, y, 3 + rand() * 7, 2 + rand() * 5);
  }
  g.globalAlpha = 1;
  // Water: lake + river with a pale shore rim and deep centre.
  const waterPath = () => {
    g.beginPath();
    g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29);
    g.moveTo(RIVER[0][0], RIVER[0][1]);
    for (let i = 1; i < RIVER.length; i++) {
      const [x, y] = RIVER[i], [px, py] = RIVER[i - 1];
      g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
    }
    g.lineTo(RIVER[RIVER.length - 1][0], RIVER[RIVER.length - 1][1]);
  };
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = '#ecd9a4'; g.lineWidth = 178; waterPath(); g.stroke();       // sandy rim (river)
  g.fillStyle = '#ecd9a4';
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 26, 0, 0, 6.29); g.fill();
  const grad = g.createRadialGradient(LAKE.x, LAKE.y, 80, LAKE.x, LAKE.y, LAKE.rx);
  grad.addColorStop(0, '#1d6f9e'); grad.addColorStop(0.65, '#2a8ab8'); grad.addColorStop(1, '#57b6d4');
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29); g.fill();
  g.strokeStyle = '#3d9cc4'; g.lineWidth = 148; waterPath(); g.stroke();
  g.strokeStyle = '#2a7fae'; g.lineWidth = 104; waterPath(); g.stroke();
  // Roads: dark edge, packed earth, pale centre dashes.
  for (const road of ROADS) {
    const trace = () => {
      g.beginPath(); g.moveTo(road[0][0], road[0][1]);
      for (let i = 1; i < road.length; i++) {
        const [x, y] = road[i], [px, py] = road[i - 1];
        g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      }
      g.lineTo(road[road.length - 1][0], road[road.length - 1][1]);
    };
    g.strokeStyle = 'rgba(122,92,58,0.85)'; g.lineWidth = 58; trace(); g.stroke();
    g.strokeStyle = '#d9b57e'; g.lineWidth = 46; trace(); g.stroke();
    g.strokeStyle = 'rgba(240,220,170,0.9)'; g.lineWidth = 5;
    g.setLineDash([26, 34]); trace(); g.stroke(); g.setLineDash([]);
  }
  // Bridges over the river (planks + rails), drawn above road and water.
  for (const b of BRIDGES) {
    const ang = Math.atan2(b[3] - b[1], b[2] - b[0]);
    const len = Math.hypot(b[2] - b[0], b[3] - b[1]);
    g.save(); g.translate((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); g.rotate(ang);
    g.fillStyle = 'rgba(40,60,70,0.35)'; g.fillRect(-len / 2, -22, len, 58);
    g.fillStyle = '#9a6b3f'; g.fillRect(-len / 2, -30, len, 60);
    g.fillStyle = '#b07f4a';
    for (let x = -len / 2; x < len / 2; x += 26) g.fillRect(x, -30, 20, 60);
    g.fillStyle = '#7c5330'; g.fillRect(-len / 2, -38, len, 9); g.fillRect(-len / 2, 29, len, 9);
    g.fillStyle = '#5f3f24';
    for (let x = -len / 2 + 8; x < len / 2; x += 64) { g.fillRect(x, -42, 9, 16); g.fillRect(x, 26, 9, 16); }
    g.restore();
  }
  // Landmark aprons: worn-earth discs so places read as destinations.
  for (const l of LANDMARKS) {
    g.fillStyle = 'rgba(222,196,144,0.75)';
    g.beginPath(); g.ellipse(l.x, l.y + 26, 150, 104, 0, 0, 6.29); g.fill();
    g.strokeStyle = 'rgba(150,116,70,0.5)'; g.lineWidth = 4; g.stroke();
  }
  return c;
}
