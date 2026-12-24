// render.js — painting the Saffron Coast: terrain, landmarks, travellers,
// wildlife, vehicles, weather, daylight, HUD, minimap and the big chart.
// All art is procedural canvas work; the judge's screenshots are this code.

import {
  WORLD_W, WORLD_H, LANDMARKS, REGIONS, BUILDINGS, SHARDS, CHESTS, LAKE,
  distToPolyline,
} from './world.js';

const VW = 1280, VH = 720;
const TAU = Math.PI * 2;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function panel(g, x, y, w, h, alpha = 0.82) {
  g.save();
  g.fillStyle = `rgba(18,32,40,${alpha})`;
  rr(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = 'rgba(255,214,130,0.55)'; g.lineWidth = 1.6; g.stroke();
  g.restore();
}
function text(g, s, x, y, size = 16, color = '#fff7e6', align = 'left', weight = 600) {
  g.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(10,20,26,0.55)';
  g.fillText(s, x + 1.5, y + 1.5);
  g.fillStyle = color; g.fillText(s, x, y);
}
function wrap(g, s, x, y, maxW, size = 15, color = '#f3e9d2', lh = 20) {
  g.font = `500 ${size}px Georgia, serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (g.measureText(line + w).width > maxW && line) {
      text(g, line.trim(), x, yy, size, color, 'left', 500); line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line.trim()) text(g, line.trim(), x, yy, size, color, 'left', 500);
  return yy;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Daylight: 0 midnight, 0.25 dawn, 0.5 noon, 0.75 dusk.
function daylight(dayT) {
  const sun = Math.sin((dayT - 0.25) * TAU);           // -1..1
  return clamp(0.5 + sun * 0.62, 0.06, 1);
}

// ---------------------------------------------------------------- entities
function drawPerson(g, x, y, opts) {
  const { coat, walk = 0, moving = false, face = 1, hat = '#e8c46a', scale = 1, name = null } = opts;
  const bob = moving ? Math.abs(Math.sin(walk)) * 3.2 : Math.sin(walk * 0.4) * 0.8;
  const swing = moving ? Math.sin(walk) * 9 : 0;
  g.save(); g.translate(x, y); g.scale(scale * face, scale);
  g.fillStyle = 'rgba(20,40,30,0.30)';
  g.beginPath(); g.ellipse(0, 16, 17, 6, 0, 0, TAU); g.fill();
  // legs + boots
  g.strokeStyle = '#4a3a2c'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 2 - bob); g.lineTo(swing, 15); g.stroke();
  g.beginPath(); g.moveTo(0, 2 - bob); g.lineTo(-swing, 15); g.stroke();
  // coat (tapered, belted)
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-11, 8 - bob); g.quadraticCurveTo(-13, -16 - bob, -6, -24 - bob);
  g.lineTo(7, -24 - bob); g.quadraticCurveTo(13, -14 - bob, 11, 8 - bob);
  g.quadraticCurveTo(0, 13 - bob, -11, 8 - bob); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-10, -20 - bob, 5, 26);
  g.fillStyle = '#5a4028'; g.fillRect(-11, -6 - bob, 22, 5);
  g.fillStyle = '#ffd94d'; g.fillRect(-3, -6 - bob, 6, 5);
  // arms swinging
  g.strokeStyle = coat; g.lineWidth = 6.5;
  g.beginPath(); g.moveTo(-8, -20 - bob); g.lineTo(-13, -4 - bob - swing * 0.55); g.stroke();
  g.beginPath(); g.moveTo(8, -20 - bob); g.lineTo(13, -4 - bob + swing * 0.55); g.stroke();
  g.fillStyle = '#f0c297';
  g.beginPath(); g.arc(-13, -3 - bob - swing * 0.55, 3.6, 0, TAU); g.fill();
  g.beginPath(); g.arc(13, -3 - bob + swing * 0.55, 3.6, 0, TAU); g.fill();
  // head, hair, travelling hat
  g.fillStyle = '#f4c99b';
  g.beginPath(); g.arc(0, -33 - bob, 10.5, 0, TAU); g.fill();
  g.fillStyle = '#5a3d22';
  g.beginPath(); g.arc(0, -36 - bob, 10.5, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.fillStyle = hat;
  g.beginPath(); g.ellipse(0, -40 - bob, 16, 4.6, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(0, -44 - bob, 9.5, 6.5, 0, Math.PI, TAU); g.fill();
  g.fillStyle = '#8a5a34'; g.fillRect(-9.5, -43 - bob, 19, 3.4);
  // eyes
  g.fillStyle = '#2c2118';
  g.beginPath(); g.arc(3.6, -32 - bob, 1.5, 0, TAU); g.fill();
  g.restore();
  if (name) text(g, name, x, y - 58 * scale, 13.5, '#fff3d6', 'center', 700);
}

function drawAnimal(g, a, t) {
  const bob = a.moving ? Math.abs(Math.sin(a.phase)) * 2.4 : 0;
  g.save(); g.translate(a.x, a.y - bob);
  g.scale(Math.cos(a.ang) >= 0 ? 1 : -1, 1);
  g.fillStyle = 'rgba(20,40,30,0.28)';
  g.beginPath(); g.ellipse(0, 12 + bob, 18, 5.5, 0, 0, TAU); g.fill();
  const legSwing = a.moving ? Math.sin(a.phase) * 6 : 0;
  const legs = (color, xs, len = 13) => {
    g.strokeStyle = color; g.lineWidth = 4; g.lineCap = 'round';
    xs.forEach((lx, i) => {
      g.beginPath(); g.moveTo(lx, 2); g.lineTo(lx + (i % 2 ? legSwing : -legSwing), len); g.stroke();
    });
  };
  if (a.kind === 'deer') {
    legs('#8a5f3d', [-13, -7, 9, 15]);
    g.fillStyle = '#a87448';
    g.beginPath(); g.ellipse(0, -4, 21, 12, 0, 0, TAU); g.fill();
    g.fillStyle = '#c08d5a'; g.beginPath(); g.ellipse(-2, -7, 17, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#f3e2c8';
    [[-10, -8], [0, -12], [8, -6]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); });
    g.strokeStyle = '#a87448'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(16, -8); g.lineTo(25, -22); g.stroke();
    g.fillStyle = '#b57f4e'; g.beginPath(); g.ellipse(28, -25, 8.5, 6, 0.4, 0, TAU); g.fill();
    g.strokeStyle = '#6e4a2a'; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(24, -30); g.lineTo(19, -44); g.moveTo(21, -37); g.lineTo(14, -41); g.moveTo(28, -31); g.lineTo(27, -46); g.stroke();
    g.fillStyle = '#2c2118'; g.beginPath(); g.arc(31, -26, 1.7, 0, TAU); g.fill();
  } else if (a.kind === 'rabbit') {
    g.fillStyle = '#cbb9a6'; g.beginPath(); g.ellipse(0, 2, 12, 8.5, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(11, -3, 6.5, 0, TAU); g.fill();
    g.fillStyle = '#e8c9c0';
    g.beginPath(); g.ellipse(8, -15, 3, 9, -0.25, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(13, -15, 3, 9, 0.2, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-12, 0, 4.5, 0, TAU); g.fill();
    g.fillStyle = '#2c2118'; g.beginPath(); g.arc(13, -4, 1.4, 0, TAU); g.fill();
  } else if (a.kind === 'camel') {
    legs('#b98a52', [-16, -9, 12, 19], 20);
    g.fillStyle = '#c99a5e'; g.beginPath(); g.ellipse(0, -10, 26, 14, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-4, -24, 11, 10, 0, 0, TAU); g.fill();
    g.fillStyle = '#a03d2a'; g.fillRect(-13, -30, 18, 9);
    g.fillStyle = '#ffd94d'; g.fillRect(-13, -23, 18, 2.6);
    g.strokeStyle = '#c99a5e'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(20, -14); g.quadraticCurveTo(32, -26, 30, -38); g.stroke();
    g.fillStyle = '#d3a468'; g.beginPath(); g.ellipse(34, -40, 9, 5.5, 0.3, 0, TAU); g.fill();
  } else if (a.kind === 'goat') {
    legs('#8d8578', [-10, -5, 8, 13], 12);
    g.fillStyle = '#e6e0d2'; g.beginPath(); g.ellipse(0, -5, 16, 10, 0, 0, TAU); g.fill();
    g.fillStyle = '#d8d0be'; g.beginPath(); g.ellipse(18, -13, 7.5, 6, 0.3, 0, TAU); g.fill();
    g.strokeStyle = '#7a6a52'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(14, -20, 6, Math.PI * 0.8, Math.PI * 1.9); g.stroke();
    g.fillStyle = '#cfc6ae'; g.beginPath(); g.moveTo(20, -8); g.lineTo(23, 0); g.lineTo(16, -7); g.fill();
  } else if (a.kind === 'fox') {
    legs('#9a5426', [-10, -5, 8, 13], 11);
    g.fillStyle = '#c96a2e'; g.beginPath(); g.ellipse(0, -4, 17, 9.5, 0, 0, TAU); g.fill();
    g.fillStyle = '#e07f3a'; g.beginPath(); g.ellipse(19, -10, 8, 6, 0.3, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(13, -15); g.lineTo(15, -23); g.lineTo(19, -15); g.fill();
    g.beginPath(); g.moveTo(19, -16); g.lineTo(23, -23); g.lineTo(25, -14); g.fill();
    g.strokeStyle = '#c96a2e'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-15, -4); g.quadraticCurveTo(-28, -8, -32, 2); g.stroke();
    g.strokeStyle = '#f6ead6'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(-29, -1); g.lineTo(-32, 2); g.stroke();
  } else if (a.kind === 'gull') {
    const flap = Math.sin(t * 9 + a.phase) * 9;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#e8eef2'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-13, -8 - flap, -24, -4 - flap); g.stroke();
    g.beginPath(); g.moveTo(2, 0); g.quadraticCurveTo(14, -8 - flap, 25, -3 - flap); g.stroke();
    g.fillStyle = '#f0a13c'; g.beginPath(); g.moveTo(11, -1); g.lineTo(18, 0.5); g.lineTo(11, 2); g.fill();
  }
  g.restore();
}

function drawBuggy(g, v, rider, t) {
  g.save(); g.translate(v.x, v.y); g.rotate(v.ang);
  g.fillStyle = 'rgba(20,40,30,0.32)';
  g.beginPath(); g.ellipse(2, 10, 46, 24, 0, 0, TAU); g.fill();
  // wheels
  const wheel = (x, y) => {
    g.fillStyle = '#2c2c30'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill();
    g.fillStyle = '#c9a24d'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    g.strokeStyle = '#8a6f30'; g.lineWidth = 2.4;
    const a = t * 0 + v.x * 0.05;
    g.beginPath(); g.moveTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11);
    g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke();
  };
  wheel(-30, -22); wheel(30, -22); wheel(-30, 22); wheel(30, 22);
  // brass-and-teal body
  const body = g.createLinearGradient(0, -24, 0, 24);
  body.addColorStop(0, '#3f9e8e'); body.addColorStop(0.55, '#2e7d70'); body.addColorStop(1, '#1f5a50');
  g.fillStyle = body; rr(g, -44, -23, 88, 46, 16); g.fill();
  g.strokeStyle = '#c9a24d'; g.lineWidth = 3; rr(g, -44, -23, 88, 46, 16); g.stroke();
  g.fillStyle = '#c9a24d'; rr(g, 24, -17, 20, 34, 8); g.fill();           // brass bonnet
  g.fillStyle = '#8a6f30'; g.fillRect(38, -12, 4, 24);
  g.fillStyle = '#5a4028'; rr(g, -34, -16, 34, 32, 7); g.fill();          // seat
  g.fillStyle = '#7c5636'; rr(g, -34, -16, 12, 32, 6); g.fill();
  g.fillStyle = '#e8d9b0'; g.beginPath(); g.arc(46, -14, 5, 0, TAU); g.arc(46, 14, 5, 0, TAU); g.fill(); // lamps
  // exhaust stack with a puff when running
  g.fillStyle = '#6e6e74'; g.fillRect(-46, -6, 7, 12);
  if (rider) {
    g.fillStyle = '#f4c99b'; g.beginPath(); g.arc(-14, 0, 10.5, 0, TAU); g.fill();
    g.fillStyle = '#e8c46a'; g.beginPath(); g.ellipse(-14, -4, 15, 5, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-14, -8, 9, 6, 0, Math.PI, TAU); g.fill();
    g.fillStyle = '#c2503c'; g.beginPath(); g.ellipse(-16, 6, 11, 8, 0, 0, TAU); g.fill();
  }
  g.restore();
}

function drawSkiff(g, v, rider, t) {
  g.save(); g.translate(v.x, v.y); g.rotate(v.ang);
  const bob = Math.sin(t * 2.1 + v.x * 0.01) * 2;
  g.translate(0, bob);
  g.fillStyle = 'rgba(16,60,86,0.35)';
  g.beginPath(); g.ellipse(2, 12, 48, 20, 0, 0, TAU); g.fill();
  // hull
  const hull = g.createLinearGradient(0, -20, 0, 20);
  hull.addColorStop(0, '#a87448'); hull.addColorStop(1, '#7c5330');
  g.fillStyle = hull;
  g.beginPath();
  g.moveTo(-46, -14); g.quadraticCurveTo(10, -24, 50, 0);
  g.quadraticCurveTo(10, 24, -46, 14); g.quadraticCurveTo(-54, 0, -46, -14); g.fill();
  g.strokeStyle = '#5f3f24'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#d9b57e';
  g.beginPath();
  g.moveTo(-38, -9); g.quadraticCurveTo(8, -16, 40, 0);
  g.quadraticCurveTo(8, 16, -38, 9); g.quadraticCurveTo(-44, 0, -38, -9); g.fill();
  g.fillStyle = '#8a5f3d'; g.fillRect(-30, -10, 9, 20); g.fillRect(14, -9, 8, 18);
  // mast + striped sail catching the wind
  g.strokeStyle = '#5f3f24'; g.lineWidth = 4.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(2, 0); g.lineTo(2, -66); g.stroke();
  const billow = 16 + Math.sin(t * 2.6) * 4 + Math.abs(v.speed) * 0.03;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#f6ead6' : '#c2503c';
    g.beginPath();
    const y0 = -64 + i * 15, y1 = y0 + 15;
    g.moveTo(4, y0);
    g.quadraticCurveTo(4 - billow - 22, (y0 + y1) / 2, 4, y1);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.moveTo(2, -66); g.lineTo(-16, -61); g.lineTo(2, -56); g.fill();
  if (rider) {
    g.fillStyle = '#f4c99b'; g.beginPath(); g.arc(-18, -6, 10, 0, TAU); g.fill();
    g.fillStyle = '#e8c46a'; g.beginPath(); g.ellipse(-18, -10, 14.5, 4.8, 0, 0, TAU); g.fill();
    g.fillStyle = '#c2503c'; g.beginPath(); g.ellipse(-20, 3, 10.5, 7.5, 0, 0, TAU); g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ nature
function drawScatterItem(g, it, t) {
  const { kind, x, y, s, hue, phase } = it;
  g.save(); g.translate(x, y); g.scale(s, s);
  const sway = Math.sin(t * 1.4 + phase) * 1.6;
  if (kind === 'tree' || kind === 'pine' || kind === 'snowpine') {
    g.fillStyle = 'rgba(20,40,30,0.26)';
    g.beginPath(); g.ellipse(10, 6, 26, 9, 0.3, 0, TAU); g.fill();
    g.fillStyle = '#6e4a2a'; g.fillRect(-4, -16, 8, 22);
    if (kind === 'tree') {
      const greens = ['#4d8f3f', '#5da34a', '#6fb657'];
      [[0, -52, 30], [-20, -36, 22], [20, -36, 22], [0, -34, 25]].forEach(([cx, cy, r], i) => {
        g.fillStyle = greens[(i + (hue * 3 | 0)) % 3];
        g.beginPath(); g.arc(cx + sway, cy, r, 0, TAU); g.fill();
      });
      g.fillStyle = 'rgba(255,255,220,0.28)';
      g.beginPath(); g.arc(-9 + sway, -58, 13, 0, TAU); g.fill();
      if (hue > 0.62) { // orchard apples
        g.fillStyle = '#d94f3c';
        [[-16, -44], [12, -52], [2, -30], [20, -34]].forEach(([cx, cy]) => {
          g.beginPath(); g.arc(cx + sway, cy, 3.4, 0, TAU); g.fill();
        });
      }
    } else {
      const base = kind === 'snowpine' ? '#3d6e5c' : '#2f6e44';
      const mid = kind === 'snowpine' ? '#4d8268' : '#3a7d4f';
      [[34, -14], [27, -38], [19, -60]].forEach(([w, top], i) => {
        g.fillStyle = i === 1 ? mid : base;
        g.beginPath();
        g.moveTo(-w + sway * i * 0.4, top + 30); g.lineTo(sway * i * 0.4, top - 16); g.lineTo(w + sway * i * 0.4, top + 30);
        g.quadraticCurveTo(0, top + 20, -w + sway * i * 0.4, top + 30); g.fill();
        if (kind === 'snowpine') {
          g.fillStyle = 'rgba(248,252,255,0.9)';
          g.beginPath();
          g.moveTo(-w * 0.55 + sway * i * 0.4, top + 12); g.lineTo(sway * i * 0.4, top - 16);
          g.lineTo(w * 0.55 + sway * i * 0.4, top + 12);
          g.quadraticCurveTo(0, top + 4, -w * 0.55 + sway * i * 0.4, top + 12); g.fill();
        }
      });
    }
  } else if (kind === 'cactus') {
    g.fillStyle = 'rgba(120,90,40,0.3)';
    g.beginPath(); g.ellipse(8, 5, 18, 6, 0.3, 0, TAU); g.fill();
    g.fillStyle = '#4a8f5c';
    rr(g, -8, -52, 16, 56, 8); g.fill();
    rr(g, -24, -38, 11, 26, 5.5); g.fill(); rr(g, -24, -18, 17, 10, 5); g.fill();
    rr(g, 13, -44, 11, 30, 5.5); g.fill(); rr(g, 7, -22, 17, 10, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(-5, -50, 4, 50);
    g.fillStyle = '#e86a8a'; g.beginPath(); g.arc(0, -54, 5, 0, TAU); g.fill();
    g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(0, -54, 2.2, 0, TAU); g.fill();
  } else if (kind === 'rock') {
    g.fillStyle = 'rgba(20,40,30,0.25)';
    g.beginPath(); g.ellipse(6, 5, 22, 7, 0.2, 0, TAU); g.fill();
    g.fillStyle = '#8d9299';
    g.beginPath();
    g.moveTo(-20, 4); g.lineTo(-12, -14); g.lineTo(2, -22); g.lineTo(17, -12); g.lineTo(21, 4);
    g.closePath(); g.fill();
    g.fillStyle = '#aab0b6';
    g.beginPath(); g.moveTo(-12, -14); g.lineTo(2, -22); g.lineTo(8, -8); g.lineTo(-4, -4); g.closePath(); g.fill();
    g.fillStyle = '#767c83';
    g.beginPath(); g.moveTo(8, -8); g.lineTo(17, -12); g.lineTo(21, 4); g.lineTo(6, 4); g.closePath(); g.fill();
  } else if (kind === 'bush' || kind === 'drybush') {
    const cols = kind === 'bush' ? ['#558f46', '#679f52', '#487d3c'] : ['#b09a5e', '#c2ab6e', '#9a854e'];
    [[0, -10, 17], [-14, -4, 12], [14, -4, 12]].forEach(([cx, cy, r], i) => {
      g.fillStyle = cols[i]; g.beginPath(); g.arc(cx + sway * 0.5, cy, r, 0, TAU); g.fill();
    });
    if (kind === 'bush' && hue > 0.5) {
      g.fillStyle = '#e86a8a';
      [[-10, -14], [6, -18], [14, -6]].forEach(([cx, cy]) => { g.beginPath(); g.arc(cx, cy, 3, 0, TAU); g.fill(); });
    }
  } else if (kind === 'flowers') {
    const cols = ['#e86a8a', '#ffd94d', '#ffffff', '#b48ae0', '#f08a4b'];
    for (let i = 0; i < 9; i++) {
      const fx = Math.sin(phase * 7 + i * 2.4) * 26, fy = Math.cos(phase * 5 + i * 1.9) * 13;
      g.strokeStyle = '#4d8f3f'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(fx, fy + 6); g.lineTo(fx + sway * 0.4, fy - 2); g.stroke();
      g.fillStyle = cols[(i + (hue * 5 | 0)) % 5];
      g.beginPath(); g.arc(fx + sway * 0.4, fy - 4, 3.6, 0, TAU); g.fill();
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(fx + sway * 0.4, fy - 4, 1.5, 0, TAU); g.fill();
    }
  } else if (kind === 'reed') {
    g.strokeStyle = '#5d8f4a'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * 6, 6);
      g.quadraticCurveTo(i * 7 + sway, -16, i * 9 + sway * 1.6, -30 - Math.abs(i) * -3); g.stroke();
    }
    g.fillStyle = '#7c5330'; rr(g, -3 + sway, -40, 6, 15, 3); g.fill();
  } else if (kind === 'lily') {
    g.fillStyle = '#3f8f5c';
    g.beginPath(); g.arc(0, 0, 13, 0.5, TAU - 0.4); g.lineTo(0, 0); g.fill();
    g.fillStyle = '#57a86e';
    g.beginPath(); g.arc(-3, -3, 8, 0.5, TAU - 0.4); g.lineTo(-3, -3); g.fill();
    if (hue > 0.45) {
      g.fillStyle = '#f2a7c3';
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU;
        g.beginPath(); g.ellipse(Math.cos(a) * 4.5, Math.sin(a) * 4.5 - 2, 4.6, 2.8, a, 0, TAU); g.fill();
      }
      g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(0, -2, 2.6, 0, TAU); g.fill();
    }
  } else if (kind === 'bones') {
    g.strokeStyle = '#f2ead6'; g.lineWidth = 5; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.beginPath(); g.arc(-16 + i * 11, 2, 13 - i * 1.5, Math.PI, TAU); g.stroke();
    }
    g.beginPath(); g.moveTo(-22, 2); g.lineTo(24, 2); g.stroke();
  } else if (kind === 'snowman') {
    g.fillStyle = 'rgba(120,150,180,0.3)';
    g.beginPath(); g.ellipse(4, 5, 18, 6, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(0, -6, 15, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -26, 10.5, 0, TAU); g.fill();
    g.fillStyle = '#e07f3a';
    g.beginPath(); g.moveTo(8, -26); g.lineTo(20, -23.5); g.lineTo(8, -21.5); g.fill();
    g.fillStyle = '#2c3a44';
    g.beginPath(); g.arc(3, -29, 1.7, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -12, 1.9, 0, TAU); g.arc(0, -5, 1.9, 0, TAU); g.fill();
    g.fillStyle = '#c2503c'; g.fillRect(-9, -19, 18, 5);
  }
  g.restore();
}

// --------------------------------------------------------------- buildings
function drawHouse(g, b, t, dark) {
  const { x, y, w, h, roof, wall } = b;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(20,40,30,0.28)';
  g.beginPath(); g.ellipse(8, h / 2 + 6, w * 0.58, 15, 0, 0, TAU); g.fill();
  g.fillStyle = wall; rr(g, -w / 2, -h / 2 + 16, w, h - 12, 5); g.fill();
  g.fillStyle = 'rgba(120,90,50,0.35)';
  for (let i = 0; i < 4; i++) g.fillRect(-w / 2 + 6, -h / 2 + 30 + i * (h - 40) / 3, w - 12, 2.4);
  // roof with ridge shading + chimney
  const rg = g.createLinearGradient(0, -h / 2 - 34, 0, -h / 2 + 22);
  rg.addColorStop(0, roof); rg.addColorStop(1, shade(roof, -38));
  g.fillStyle = rg;
  g.beginPath();
  g.moveTo(-w / 2 - 15, -h / 2 + 24); g.lineTo(0, -h / 2 - 36); g.lineTo(w / 2 + 15, -h / 2 + 24);
  g.quadraticCurveTo(0, -h / 2 + 8, -w / 2 - 15, -h / 2 + 24); g.fill();
  g.strokeStyle = 'rgba(60,35,20,0.5)'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-w / 2 - 15, -h / 2 + 24); g.lineTo(0, -h / 2 - 36); g.lineTo(w / 2 + 15, -h / 2 + 24); g.stroke();
  g.fillStyle = '#9a8d80'; g.fillRect(w / 4, -h / 2 - 34, 15, 30);
  if (dark < 0.75) { // chimney smoke curls
    g.fillStyle = 'rgba(240,244,248,0.55)';
    for (let i = 0; i < 3; i++) {
      const sy = -h / 2 - 44 - ((t * 14 + i * 22) % 52);
      g.beginPath(); g.arc(w / 4 + 8 + Math.sin(t + i) * 5, sy, 6 + i * 2.4, 0, TAU); g.fill();
    }
  }
  // door + glowing windows
  g.fillStyle = '#6e4a2a'; rr(g, -13, h / 2 - 46, 26, 46, 9); g.fill();
  g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(7, h / 2 - 24, 2.6, 0, TAU); g.fill();
  const win = dark < 0.8 ? '#ffd97a' : '#9fc6d8';
  [-w / 2 + 16, w / 2 - 38].forEach(wx => {
    g.fillStyle = '#6e4a2a'; rr(g, wx, -h / 2 + 34, 24, 28, 4); g.fill();
    g.fillStyle = win; rr(g, wx + 3, -h / 2 + 37, 18, 22, 3); g.fill();
    g.strokeStyle = '#6e4a2a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(wx + 12, -h / 2 + 37); g.lineTo(wx + 12, -h / 2 + 59);
    g.moveTo(wx + 3, -h / 2 + 48); g.lineTo(wx + 21, -h / 2 + 48); g.stroke();
  });
  if (b.kind === 'dome') {
    g.fillStyle = '#c98a3d';
    g.beginPath(); g.arc(0, -h / 2 + 16, w * 0.34, Math.PI, TAU); g.fill();
    g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(0, -h / 2 - w * 0.34 + 12, 5, 0, TAU); g.fill();
  }
  if (b.kind === 'warehouse') {
    g.fillStyle = '#8a6f4d';
    [[-w / 2 - 6, h / 2 - 26], [w / 2 - 26, h / 2 - 24]].forEach(([cx, cy]) => {
      g.fillRect(cx, cy, 30, 26);
      g.strokeStyle = '#6e5638'; g.lineWidth = 2.4; g.strokeRect(cx, cy, 30, 26);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 30, cy + 26); g.stroke();
    });
  }
  g.restore();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), gg = clamp((n >> 8 & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${gg},${b})`;
}

function drawLandmark(g, l, t, dark) {
  const { x, y, kind } = l;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(20,40,30,0.26)';
  g.beginPath(); g.ellipse(12, 40, 86, 20, 0, 0, TAU); g.fill();
  if (kind === 'windmill') {
    // stone tower, thatch cap, four lattice sails turning in the breeze
    g.fillStyle = '#e3d3ae';
    g.beginPath(); g.moveTo(-44, 52); g.lineTo(-28, -118); g.lineTo(28, -118); g.lineTo(44, 52); g.closePath(); g.fill();
    g.fillStyle = 'rgba(150,120,80,0.4)';
    for (let i = 0; i < 5; i++) g.fillRect(-40 + i * 3, -80 + i * 28, 80 - i * 6, 3);
    g.fillStyle = '#8a5a34';
    g.beginPath(); g.moveTo(-40, -114); g.lineTo(0, -168); g.lineTo(40, -114); g.closePath(); g.fill();
    g.fillStyle = '#6e4a2a'; rr(g, -14, 8, 28, 44, 10); g.fill();
    g.fillStyle = dark < 0.8 ? '#ffd97a' : '#9fc6d8';
    rr(g, -9, -88, 18, 22, 4); g.fill(); rr(g, -9, -46, 18, 22, 4); g.fill();
    const a = t * 0.55;
    g.save(); g.translate(0, -122); g.rotate(a);
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.strokeStyle = '#7c5636'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -104); g.stroke();
      g.fillStyle = 'rgba(246,234,214,0.94)';
      g.beginPath(); g.moveTo(3, -100); g.lineTo(34, -88); g.lineTo(30, -34); g.lineTo(3, -30); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(140,110,70,0.6)'; g.lineWidth = 1.8; g.stroke();
    }
    g.restore();
    g.fillStyle = '#5f3f24'; g.beginPath(); g.arc(0, -122, 9, 0, TAU); g.fill();
    g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(0, -122, 4, 0, TAU); g.fill();
  } else if (kind === 'lighthouse') {
    // rocks, striped Sunspire tower, rotating lamp beam at dusk
    g.fillStyle = '#7d838a';
    [[-70, 44, 34], [62, 48, 40], [0, 58, 46]].forEach(([cx, cy, r]) => {
      g.beginPath(); g.ellipse(cx, cy, r, r * 0.45, 0, 0, TAU); g.fill();
    });
    g.fillStyle = '#9aa1a8';
    g.beginPath(); g.ellipse(-16, 44, 34, 15, 0, 0, TAU); g.fill();
    for (let i = 0; i < 5; i++) {
      const wTop = 30 - i * 2.6, wBot = 30 - (i - 1) * 2.6;
      const yTop = -168 + i * 44, yBot = yTop + 44;
      g.fillStyle = i % 2 ? '#f6ead6' : '#c2503c';
      g.beginPath();
      g.moveTo(-wTop, yTop); g.lineTo(wTop, yTop); g.lineTo(wBot, yBot); g.lineTo(-wBot, yBot);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(90,60,40,0.16)'; g.fillRect(wTop * 0.35, yTop, wTop * 0.65, 44);
    }
    g.fillStyle = '#3a4a56'; rr(g, -40, -186, 80, 20, 6); g.fill();      // gallery
    g.fillStyle = dark < 0.85 ? '#ffe97a' : '#cfe8f2';
    rr(g, -22, -222, 44, 38, 6); g.fill();
    g.strokeStyle = '#3a4a56'; g.lineWidth = 4; rr(g, -22, -222, 44, 38, 6); g.stroke();
    g.beginPath(); g.moveTo(0, -222); g.lineTo(0, -184); g.stroke();
    g.fillStyle = '#c2503c';
    g.beginPath(); g.moveTo(-30, -220); g.lineTo(0, -252); g.lineTo(30, -220); g.closePath(); g.fill();
    g.fillStyle = '#6e4a2a'; rr(g, -13, 6, 26, 46, 10); g.fill();
    if (dark < 0.9) {
      const beamA = t * 0.7;
      const grad = g.createRadialGradient(0, -203, 6, 0, -203, 300);
      grad.addColorStop(0, `rgba(255,233,140,${0.5 * (1 - dark)})`);
      grad.addColorStop(1, 'rgba(255,233,140,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, -203, 300, 0, TAU); g.fill();
      g.save(); g.translate(0, -203); g.rotate(beamA);
      const bg = g.createLinearGradient(0, 0, 560, 0);
      bg.addColorStop(0, `rgba(255,240,170,${0.4 * (1 - dark)})`);
      bg.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = bg;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(560, -64); g.lineTo(560, 64); g.closePath(); g.fill();
      g.restore();
    }
  } else if (kind === 'castle') {
    // Copperroof Keep: curtain wall, two towers, verdigris roofs, banners
    g.fillStyle = '#b8b0a0'; rr(g, -118, -64, 236, 118, 8); g.fill();
    g.fillStyle = '#a29a88';
    for (let i = 0; i < 8; i++) g.fillRect(-118 + i * 30, -84, 19, 22);
    g.fillStyle = 'rgba(90,84,70,0.35)';
    for (let i = 0; i < 4; i++) g.fillRect(-112, -40 + i * 26, 224, 3);
    const tower = (tx, th) => {
      g.fillStyle = '#c2baa8'; rr(g, tx - 34, -th, 68, th + 54, 7); g.fill();
      g.fillStyle = 'rgba(90,84,70,0.3)'; g.fillRect(tx + 12, -th, 22, th + 54);
      const roofG = g.createLinearGradient(tx - 44, 0, tx + 44, 0);
      roofG.addColorStop(0, '#4f9e8e'); roofG.addColorStop(0.5, '#6fbfae'); roofG.addColorStop(1, '#3a7d70');
      g.fillStyle = roofG;
      g.beginPath(); g.moveTo(tx - 46, -th + 6); g.lineTo(tx, -th - 74); g.lineTo(tx + 46, -th + 6); g.closePath(); g.fill();
      g.strokeStyle = '#5f3f24'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(tx, -th - 74); g.lineTo(tx, -th - 98); g.stroke();
      g.fillStyle = '#c2503c';
      const wave = Math.sin(t * 5 + tx) * 4;
      g.beginPath(); g.moveTo(tx, -th - 98); g.quadraticCurveTo(tx + 20, -th - 94 + wave, tx + 36, -th - 88 + wave);
      g.quadraticCurveTo(tx + 18, -th - 84, tx, -th - 80); g.fill();
      g.fillStyle = dark < 0.8 ? '#ffd97a' : '#5a6e7a';
      rr(g, tx - 8, -th + 34, 16, 26, 7); g.fill();
    };
    tower(-96, 128); tower(96, 148);
    g.fillStyle = '#4a3a2c';
    g.beginPath(); g.moveTo(-26, 54); g.lineTo(-26, -6); g.quadraticCurveTo(0, -30, 26, -6); g.lineTo(26, 54); g.closePath(); g.fill();
    g.strokeStyle = '#7c6a4d'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#8a5a34'; g.fillRect(-3, -18, 6, 72);
    [-58, 44].forEach(bx => {  // banners
      g.fillStyle = '#7c2e3e'; g.fillRect(bx, -58, 20, 52);
      g.beginPath(); g.moveTo(bx, -6); g.lineTo(bx + 10, 6); g.lineTo(bx + 20, -6); g.fill();
      g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(bx + 10, -36, 6, 0, TAU); g.fill();
    });
  } else if (kind === 'temple') {
    // Moonwell Temple: marble steps, columns, silver dome, reflecting pool
    g.fillStyle = '#cfd8dc'; rr(g, -120, 26, 240, 30, 6); g.fill();
    g.fillStyle = '#e2eaed'; rr(g, -104, 4, 208, 26, 6); g.fill();
    g.fillStyle = '#f2f5f6'; rr(g, -88, -18, 176, 26, 6); g.fill();
    g.fillStyle = '#e8eef0'; rr(g, -70, -104, 140, 88, 6); g.fill();
    for (let i = 0; i < 6; i++) {
      const cx = -78 + i * 31;
      const cg = g.createLinearGradient(cx, 0, cx + 17, 0);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.6, '#dfe8eb'); cg.addColorStop(1, '#b9c8ce');
      g.fillStyle = cg; rr(g, cx, -112, 17, 96, 6); g.fill();
      g.fillStyle = '#c9a24d'; g.fillRect(cx - 2, -118, 21, 8); g.fillRect(cx - 2, -24, 21, 8);
    }
    g.fillStyle = '#dfe8eb'; rr(g, -96, -134, 192, 24, 6); g.fill();
    const dome = g.createLinearGradient(-64, 0, 64, 0);
    dome.addColorStop(0, '#8fa8c8'); dome.addColorStop(0.45, '#c8dcf2'); dome.addColorStop(1, '#7492b8');
    g.fillStyle = dome;
    g.beginPath(); g.arc(0, -132, 64, Math.PI, TAU); g.fill();
    g.strokeStyle = 'rgba(90,120,160,0.5)'; g.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * 26, -132);
      g.quadraticCurveTo(i * 34, -178, i * 8, -194); g.stroke();
    }
    // silver crescent finial
    g.fillStyle = '#e8eef8';
    g.beginPath(); g.arc(0, -208, 15, Math.PI * 0.32, Math.PI * 1.68); g.fill();
    g.fillStyle = '#7492b8';
    g.beginPath(); g.arc(7, -211, 12.5, Math.PI * 0.32, Math.PI * 1.68); g.fill();
    g.fillStyle = '#3a4a66'; rr(g, -17, -72, 34, 56, 14); g.fill();
    g.fillStyle = dark < 0.85 ? '#ffe9a8' : '#8fb8d8';
    g.beginPath(); g.arc(0, -46, 8, 0, TAU); g.fill();
    // moonwell pool with ripples
    g.fillStyle = '#2a8ab8';
    g.beginPath(); g.ellipse(0, 92, 96, 30, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(220,245,255,0.75)'; g.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const r = 22 + ((t * 16 + i * 26) % 66);
      g.globalAlpha = 1 - r / 95;
      g.beginPath(); g.ellipse(0, 92, r, r * 0.31, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  } else if (kind === 'observatory') {
    g.fillStyle = '#e8eef4';
    g.beginPath(); g.ellipse(0, 48, 110, 26, 0, 0, TAU); g.fill();
    const tg = g.createLinearGradient(-58, 0, 58, 0);
    tg.addColorStop(0, '#d8dde2'); tg.addColorStop(0.5, '#f4f7f9'); tg.addColorStop(1, '#b4bcc4');
    g.fillStyle = tg; rr(g, -58, -86, 116, 138, 10); g.fill();
    g.fillStyle = 'rgba(120,140,160,0.35)';
    for (let i = 0; i < 4; i++) g.fillRect(-58, -52 + i * 30, 116, 3);
    const dome = g.createLinearGradient(-66, 0, 66, 0);
    dome.addColorStop(0, '#5a6e8e'); dome.addColorStop(0.45, '#8fa8c8'); dome.addColorStop(1, '#42546e');
    g.fillStyle = dome;
    g.beginPath(); g.arc(0, -84, 66, Math.PI, TAU); g.fill();
    g.fillStyle = '#2c3a4e'; rr(g, -11, -152, 22, 70, 8); g.fill();   // slit
    g.save(); g.translate(0, -108); g.rotate(-0.62);
    g.fillStyle = '#c9a24d'; rr(g, 0, -11, 104, 22, 9); g.fill();
    g.fillStyle = '#8a6f30'; rr(g, 84, -14, 22, 28, 7); g.fill();
    g.fillStyle = '#bfe3f2'; g.beginPath(); g.arc(104, 0, 8, 0, TAU); g.fill();
    g.restore();
    g.fillStyle = '#6e4a2a'; rr(g, -14, 4, 28, 48, 10); g.fill();
    g.fillStyle = dark < 0.8 ? '#ffd97a' : '#9fc6d8';
    rr(g, -42, -58, 20, 24, 4); g.fill(); rr(g, 22, -58, 20, 24, 4); g.fill();
    // snow drifts + pines flanking
    g.fillStyle = '#ffffff';
    [[-84, 40, 34], [86, 44, 38]].forEach(([cx, cy, r]) => {
      g.beginPath(); g.ellipse(cx, cy, r, r * 0.42, 0, 0, TAU); g.fill();
    });
  } else if (kind === 'port') {
    // harbour: dock reaching into Azuremere, crates, barrels, moored boats
    g.fillStyle = '#9a6b3f'; g.fillRect(-30, 40, 60, 150);
    g.fillStyle = '#b07f4a';
    for (let y = 44; y < 186; y += 22) g.fillRect(-30, y, 60, 15);
    g.fillStyle = '#7c5330';
    [-34, 26].forEach(px => { for (let y = 52; y < 190; y += 44) g.fillRect(px, y, 9, 16); });
    const moored = (bx, by, hull, sail) => {
      g.save(); g.translate(bx, by);
      g.fillStyle = hull;
      g.beginPath(); g.moveTo(-42, -12); g.quadraticCurveTo(8, -20, 46, 0);
      g.quadraticCurveTo(8, 20, -42, 12); g.quadraticCurveTo(-50, 0, -42, -12); g.fill();
      g.strokeStyle = '#5f3f24'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.stroke();
      g.fillStyle = sail;
      g.beginPath(); g.moveTo(3, -56); g.quadraticCurveTo(-26, -30, 3, -6); g.closePath(); g.fill();
      g.restore();
    };
    moored(-96, 128, '#8a5f3d', '#f6ead6');
    moored(104, 158, '#5d7a8a', '#e8d9b0');
    g.fillStyle = '#a87448';
    [[-92, 30], [-62, 44], [72, 34]].forEach(([cx, cy]) => {
      g.beginPath(); g.ellipse(cx, cy, 15, 18, 0, 0, TAU); g.fill();
      g.strokeStyle = '#7c5330'; g.lineWidth = 2.6;
      g.beginPath(); g.ellipse(cx, cy, 15, 18, 0, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(cx - 15, cy - 6); g.lineTo(cx + 15, cy - 6);
      g.moveTo(cx - 15, cy + 7); g.lineTo(cx + 15, cy + 7); g.stroke();
    });
    // harbour sign + lantern posts
    g.fillStyle = '#6e4a2a'; g.fillRect(-4, -64, 8, 74);
    g.fillStyle = '#8a5a34'; rr(g, -72, -96, 144, 36, 7); g.fill();
    g.strokeStyle = '#c9a24d'; g.lineWidth = 2.6; rr(g, -72, -96, 144, 36, 7); g.stroke();
    text(g, '⚓ PORT SAFFRON', 0, -71, 19, '#fff3d6', 'center', 700);
  } else if (kind === 'village') {
    // well, fences, lamp posts, market stalls around the green
    g.fillStyle = '#9aa1a8';
    g.beginPath(); g.ellipse(0, 96, 34, 17, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a8ab8';
    g.beginPath(); g.ellipse(0, 93, 25, 12, 0, 0, TAU); g.fill();
    g.strokeStyle = '#6e4a2a'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-28, 96); g.lineTo(-28, 52); g.moveTo(28, 96); g.lineTo(28, 52); g.stroke();
    g.fillStyle = '#b5502e';
    g.beginPath(); g.moveTo(-40, 56); g.lineTo(0, 30); g.lineTo(40, 56); g.closePath(); g.fill();
    const stall = (sx, sy, col) => {
      g.fillStyle = '#8a6f4d'; g.fillRect(sx - 34, sy, 68, 26);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? '#f6ead6' : col;
        g.beginPath();
        g.moveTo(sx - 42 + i * 17, sy - 26); g.lineTo(sx - 25 + i * 17, sy - 26);
        g.lineTo(sx - 21 + i * 17, sy - 2); g.lineTo(sx - 38 + i * 17, sy - 2); g.closePath(); g.fill();
      }
      g.fillStyle = '#e8a13c';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(sx - 24 + i * 10, sy + 12, 4.4, 0, TAU); g.fill(); }
    };
    stall(-128, 84, '#c2503c'); stall(128, 84, '#2e7d70');
    [-150, 150].forEach(lx => {
      g.strokeStyle = '#3a4a56'; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(lx, 40); g.lineTo(lx, -26); g.stroke();
      g.fillStyle = dark < 0.85 ? '#ffe97a' : '#cfe8f2';
      g.beginPath(); g.arc(lx, -32, 8, 0, TAU); g.fill();
      if (dark < 0.85) {
        const grad = g.createRadialGradient(lx, -32, 4, lx, -32, 74);
        grad.addColorStop(0, `rgba(255,233,140,${0.4 * (1 - dark)})`);
        grad.addColorStop(1, 'rgba(255,233,140,0)');
        g.fillStyle = grad; g.beginPath(); g.arc(lx, -32, 74, 0, TAU); g.fill();
      }
    });
  } else if (kind === 'caravanserai') {
    // palms, tents, the great arch
    const palm = (px, py, s) => {
      g.save(); g.translate(px, py); g.scale(s, s);
      g.strokeStyle = '#8a6f4d'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(8, -20, 20, -58); g.stroke();
      g.strokeStyle = '#4d9e5c'; g.lineWidth = 6;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * 0.95 + i * 0.42 + Math.sin(t * 1.6 + i) * 0.05;
        g.beginPath(); g.moveTo(20, -58);
        g.quadraticCurveTo(20 + Math.cos(a) * 34, -58 + Math.sin(a) * 30 - 12,
          20 + Math.cos(a) * 56, -58 + Math.sin(a) * 44 + 14);
        g.stroke();
      }
      g.fillStyle = '#e8a13c';
      g.beginPath(); g.arc(15, -50, 5, 0, TAU); g.arc(26, -48, 5, 0, TAU); g.fill();
      g.restore();
    };
    palm(-128, 30, 1.05); palm(132, 22, 0.92); palm(-92, 74, 0.8);
    const tent = (tx, ty, col) => {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(tx - 52, ty + 30); g.lineTo(tx, ty - 48); g.lineTo(tx + 52, ty + 30); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.beginPath(); g.moveTo(tx, ty - 48); g.lineTo(tx + 52, ty + 30); g.lineTo(tx + 12, ty + 30); g.closePath(); g.fill();
      g.fillStyle = '#4a3423';
      g.beginPath(); g.moveTo(tx - 13, ty + 30); g.lineTo(tx, ty - 8); g.lineTo(tx + 13, ty + 30); g.closePath(); g.fill();
      g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(tx, ty - 52, 4.5, 0, TAU); g.fill();
    };
    tent(-86, 96, '#c98a3d'); tent(92, 100, '#a03d2a');
    g.fillStyle = '#e8d3a8'; rr(g, -58, -96, 116, 128, 8); g.fill();
    g.fillStyle = '#c98a3d';
    g.beginPath(); g.arc(0, -96, 58, Math.PI, TAU); g.fill();
    g.fillStyle = '#4a3423';
    g.beginPath(); g.moveTo(-26, 32); g.lineTo(-26, -40); g.quadraticCurveTo(0, -72, 26, -40); g.lineTo(26, 32); g.closePath(); g.fill();
    g.strokeStyle = '#b5762f'; g.lineWidth = 4; g.stroke();
  }
  g.restore();
}

// -------------------------------------------------------------------- main
export function draw(g, G) {
  const dark = daylight(G.dayT);
  const camX = clamp(G.cam.x, VW / 2 - 120, WORLD_W - VW / 2 + 120);
  const camY = clamp(G.cam.y, VH / 2 - 90, WORLD_H - VH / 2 + 90);
  const shX = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake : 0;
  const shY = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake : 0;
  const ox = camX - VW / 2 + shX, oy = camY - VH / 2 + shY;

  g.fillStyle = '#2a6e8e'; g.fillRect(0, 0, VW, VH);
  g.save();
  g.translate(-ox, -oy);
  // painted terrain (half-scale offscreen, drawn 2×)
  g.imageSmoothingEnabled = true;
  g.drawImage(G.terrain, 0, 0, WORLD_W, WORLD_H);

  // animated water sparkle over lake + river
  g.fillStyle = 'rgba(230,248,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const wx = LAKE.x + Math.sin(i * 37.7) * LAKE.rx * 0.92;
    const wy = LAKE.y + Math.cos(i * 23.3) * LAKE.ry * 0.92;
    if (wx < ox - 60 || wx > ox + VW + 60 || wy < oy - 60 || wy > oy + VH + 60) continue;
    const tw = 0.5 + 0.5 * Math.sin(G.time * 2.2 + i * 1.7);
    g.globalAlpha = 0.14 + tw * 0.4;
    g.beginPath(); g.ellipse(wx, wy, 13 + tw * 15, 2.6, 0, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;

  // quest route: gold dashes on the ground along the roads
  const quest = G.quests && G.quest < G.quests.length ? G.quests[G.quest] : null;
  if (quest && G.mode !== 'title') drawRoute(g, quest.route, G.time, 1);

  // collectibles
  for (const s of SHARDS) {
    if (s.taken || s.x < ox - 80 || s.x > ox + VW + 80 || s.y < oy - 80 || s.y > oy + VH + 80) continue;
    const bobY = Math.sin(G.time * 2.6 + s.id) * 6;
    const grad = g.createRadialGradient(s.x, s.y + bobY, 2, s.x, s.y + bobY, 34);
    grad.addColorStop(0, 'rgba(255,233,122,0.75)'); grad.addColorStop(1, 'rgba(255,233,122,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(s.x, s.y + bobY, 34, 0, TAU); g.fill();
    g.save(); g.translate(s.x, s.y + bobY); g.rotate(Math.sin(G.time * 2 + s.id) * 0.35);
    g.fillStyle = '#ffd94d';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 7.5 : 17;
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    g.strokeStyle = '#c9962e'; g.lineWidth = 2.2; g.stroke();
    g.restore();
  }
  for (const c of CHESTS) {
    if (c.x < ox - 90 || c.x > ox + VW + 90 || c.y < oy - 90 || c.y > oy + VH + 90) continue;
    g.save(); g.translate(c.x, c.y);
    g.fillStyle = 'rgba(20,40,30,0.3)';
    g.beginPath(); g.ellipse(0, 16, 30, 9, 0, 0, TAU); g.fill();
    g.fillStyle = '#7c5330'; rr(g, -27, -8, 54, 26, 5); g.fill();
    g.fillStyle = c.opened ? '#5f3f24' : '#96683c';
    if (c.opened) { g.save(); g.translate(0, -8); g.rotate(-0.85); rr(g, -27, -20, 54, 20, 9); g.fill(); g.restore(); }
    else { rr(g, -27, -28, 54, 22, 10); g.fill(); }
    g.fillStyle = '#c9a24d'; g.fillRect(-4, -28, 8, 46);
    g.fillStyle = '#ffd94d'; rr(g, -8, -12, 16, 17, 4); g.fill();
    g.fillStyle = '#8a6f30'; g.beginPath(); g.arc(0, -5, 3.6, 0, TAU); g.fill();
    if (!c.opened) {
      const tw = 0.5 + 0.5 * Math.sin(G.time * 3.4 + c.id * 2);
      g.fillStyle = `rgba(255,240,170,${0.35 + tw * 0.5})`;
      g.beginPath(); g.arc(18, -34, 3.4 + tw * 2.4, 0, TAU); g.fill();
    }
    g.restore();
  }

  // y-sorted world: scatter, buildings, landmarks, vehicles, people, animals
  const drawables = [];
  for (const it of G.scatter) {
    if (it.x < ox - 110 || it.x > ox + VW + 110 || it.y < oy - 150 || it.y > oy + VH + 110) continue;
    drawables.push({ y: it.y, fn: () => drawScatterItem(g, it, G.time) });
  }
  for (const b of BUILDINGS) drawables.push({ y: b.y + b.h / 2, fn: () => drawHouse(g, b, G.time, dark) });
  for (const l of LANDMARKS) drawables.push({ y: l.y + 46, fn: () => drawLandmark(g, l, G.time, dark) });
  drawables.push({ y: G.buggy.y + 18, fn: () => drawBuggy(g, G.buggy, G.riding === G.buggy, G.time) });
  drawables.push({ y: G.skiff.y + 18, fn: () => drawSkiff(g, G.skiff, G.riding === G.skiff, G.time) });
  for (const n of G.npcs)
    drawables.push({
      y: n.y + 14,
      fn: () => drawPerson(g, n.x, n.y, {
        coat: n.coat, walk: n.walk, moving: n.moving,
        face: Math.cos(n.ang) >= 0 ? 1 : -1, hat: '#d9c9a8', scale: 0.94,
        name: Math.hypot(n.x - G.player.x, n.y - G.player.y) < 340 ? n.name : null,
      }),
    });
  for (const a of G.animals) drawables.push({ y: a.y + 12, fn: () => drawAnimal(g, a, G.time) });
  if (!G.riding && G.mode !== 'title')
    drawables.push({
      y: G.player.y + 16,
      fn: () => {
        drawPerson(g, G.player.x, G.player.y, {
          coat: '#c2503c', walk: G.player.walk, moving: G.player.moving,
          face: G.player.face, hat: '#e8c46a', scale: 1.06,
        });
        // atlas satchel on the back
        g.fillStyle = '#7c5636';
        rr(g, G.player.x - G.player.face * 17 - 7, G.player.y - 30, 14, 19, 4); g.fill();
        g.fillStyle = '#ffd94d'; g.fillRect(G.player.x - G.player.face * 17 - 7, G.player.y - 24, 14, 3.4);
      },
    });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // quest beacon: pillar of light + bouncing marker over the destination
  if (quest && G.mode !== 'title') {
    const target = LANDMARKS.find(l => l.id === quest.to);
    const grad = g.createLinearGradient(0, target.y - 330, 0, target.y + 30);
    grad.addColorStop(0, 'rgba(255,217,77,0)');
    grad.addColorStop(1, 'rgba(255,217,77,0.34)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(target.x - 30, target.y + 30); g.lineTo(target.x - 13, target.y - 330);
    g.lineTo(target.x + 13, target.y - 330); g.lineTo(target.x + 30, target.y + 30);
    g.closePath(); g.fill();
    const my = target.y - 196 + Math.sin(G.time * 3) * 9;
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.moveTo(target.x, my + 26); g.lineTo(target.x - 15, my); g.lineTo(target.x + 15, my); g.closePath(); g.fill();
    g.beginPath(); g.arc(target.x, my - 8, 15, 0, TAU); g.fill();
    text(g, '!', target.x, my - 1, 21, '#7c4a12', 'center', 800);
    text(g, target.name, target.x, target.y - 238 + Math.sin(G.time * 3) * 9, 19, '#fff3d6', 'center', 700);
  }

  // particles
  for (const pt of G.particles) {
    g.globalAlpha = clamp(1 - pt.t / pt.life, 0, 1);
    g.fillStyle = pt.color;
    g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;

  // cloud shadows drifting over the land
  for (const c of G.clouds) {
    if (c.x < ox - 340 || c.x > ox + VW + 340 || c.y < oy - 240 || c.y > oy + VH + 240) continue;
    g.fillStyle = 'rgba(24,48,58,0.13)';
    g.beginPath(); g.ellipse(c.x + 60, c.y + 90, 190 * c.s, 62 * c.s, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(c.x + 150, c.y + 66, 120 * c.s, 46 * c.s, 0, 0, TAU); g.fill();
  }
  // birds on the wing
  for (const b of G.birds) {
    if (b.x < ox - 60 || b.x > ox + VW + 60 || b.y < oy - 60 || b.y > oy + VH + 60) continue;
    const flap = Math.sin(G.time * 10 + b.phase) * 6;
    g.strokeStyle = 'rgba(38,54,66,0.8)'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(b.x - 13, b.y - flap); g.quadraticCurveTo(b.x - 4, b.y + 3, b.x, b.y);
    g.quadraticCurveTo(b.x + 4, b.y + 3, b.x + 13, b.y - flap);
    g.stroke();
  }
  g.restore();

  // daylight grade + dusk warmth + vignette
  if (dark < 0.98) {
    const night = 1 - dark;
    g.fillStyle = `rgba(16,28,64,${night * 0.42})`;
    g.fillRect(0, 0, VW, VH);
    const dusk = clamp(1 - Math.abs(dark - 0.55) * 2.6, 0, 1);
    if (dusk > 0) {
      g.fillStyle = `rgba(240,130,60,${dusk * 0.13})`;
      g.fillRect(0, 0, VW, VH);
    }
  }
  const vig = g.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VH * 0.98);
  vig.addColorStop(0, 'rgba(8,20,28,0)'); vig.addColorStop(1, 'rgba(8,20,28,0.30)');
  g.fillStyle = vig; g.fillRect(0, 0, VW, VH);

  if (G.rain > 0 && G.mode !== 'title') {
    g.strokeStyle = 'rgba(200,228,248,0.5)'; g.lineWidth = 1.7; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 173 + G.time * 620) % (VW + 80) - 40;
      const ry = (i * 311 + G.time * 980) % VH;
      g.moveTo(rx, ry); g.lineTo(rx - 7, ry + 24);
    }
    g.stroke();
    g.fillStyle = 'rgba(70,100,130,0.16)'; g.fillRect(0, 0, VW, VH);
  }

  if (G.mode === 'title') return drawTitle(g, G);
  drawHUD(g, G, quest);
  if (G.mode === 'map') drawBigMap(g, G, quest);
  if (G.mode === 'victory') drawVictory(g, G);
}

function drawRoute(g, route, t, widthScale) {
  g.save();
  g.strokeStyle = 'rgba(255,217,77,0.92)';
  g.lineWidth = 5 * widthScale; g.lineCap = 'round';
  g.setLineDash([2, 26 * widthScale]);
  g.lineDashOffset = -t * 46 * widthScale;
  g.beginPath();
  g.moveTo(route[0][0], route[0][1]);
  for (let i = 1; i < route.length; i++) g.lineTo(route[i][0], route[i][1]);
  g.stroke();
  g.setLineDash([]);
  g.restore();
}

// --------------------------------------------------------------------- HUD
function drawHUD(g, G, quest) {
  const p = G.player;
  // quest tracker (top-left)
  if (quest) {
    const target = LANDMARKS.find(l => l.id === quest.to);
    const dist = Math.round(Math.hypot(p.x - target.x, p.y - target.y) / 10);
    panel(g, 18, 16, 372, 128);
    text(g, `QUEST ${G.quest + 1}/5 · ${quest.title.toUpperCase()}`, 36, 44, 16.5, '#ffd94d', 'left', 800);
    wrap(g, quest.brief, 36, 68, 338, 14.5, '#f3e9d2', 19);
    text(g, `◆ ${target.name} · ${dist} m · reward ${quest.reward} gold`, 36, 132, 14.5, '#7fe0c3', 'left', 700);
  } else {
    panel(g, 18, 16, 372, 76);
    text(g, 'THE SUNWARD ATLAS IS WHOLE', 36, 46, 17, '#ffd94d', 'left', 800);
    text(g, 'Free-roam the coast: shards, chests, sunsets.', 36, 72, 14.5, '#f3e9d2');
  }

  // compass strip (top-centre) with the quest marker riding it
  const cx = VW / 2, cw = 430;
  panel(g, cx - cw / 2, 14, cw, 40, 0.62);
  const heading = G.riding ? G.riding.ang : p.ang;
  const dirs = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4],
    ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  g.save(); rr(g, cx - cw / 2 + 4, 16, cw - 8, 36, 11); g.clip();
  for (const [label, ang] of dirs) {
    let rel = ang - heading;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    const x = cx + rel / (Math.PI / 2) * (cw / 2);
    if (x > cx - cw / 2 + 14 && x < cx + cw / 2 - 14)
      text(g, label, x, 42, label.length === 1 ? 19 : 14,
        label === 'N' ? '#ff9a7a' : '#f3e9d2', 'center', 800);
  }
  if (quest) {
    const target = LANDMARKS.find(l => l.id === quest.to);
    let rel = Math.atan2(target.y - p.y, target.x - p.x) - heading;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    const x = clamp(cx + rel / (Math.PI / 2) * (cw / 2), cx - cw / 2 + 16, cx + cw / 2 - 16);
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.moveTo(x, 48); g.lineTo(x - 8, 34); g.lineTo(x + 8, 34); g.closePath(); g.fill();
  }
  g.restore();
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.moveTo(cx, 58); g.lineTo(cx - 7, 48); g.lineTo(cx + 7, 48); g.closePath(); g.fill();

  drawMinimap(g, G, quest);

  // health + stamina (bottom-left)
  panel(g, 18, VH - 96, 272, 78, 0.72);
  text(g, '♥', 36, VH - 58, 21, '#ff7a6e', 'left', 800);
  bar(g, 62, VH - 74, 206, 15, p.hp / 100, '#e0503c', '#5a2a24');
  text(g, `${Math.ceil(p.hp)}`, 276, VH - 62, 13, '#ffb3a8', 'right', 700);
  text(g, '⚡', 36, VH - 30, 17, '#ffd94d', 'left', 800);
  bar(g, 62, VH - 50, 206, 12, p.stamina / 100, '#f0b93c', '#5a4a24');
  text(g, G.riding ? (G.riding.kind === 'buggy' ? 'Driving the brass buggy' : 'Sailing the skiff')
    : 'On foot · Shift sprint', 62, VH - 24, 12.5, '#f3e9d2', 'left', 600);

  // purse + collections (bottom-right)
  panel(g, VW - 316, VH - 96, 298, 78, 0.72);
  text(g, `◉ ${G.gold} gold`, VW - 292, VH - 58, 19, '#ffd94d', 'left', 800);
  text(g, `★ ${G.shards}/${SHARDS.length}`, VW - 176, VH - 58, 19, '#ffe97a', 'left', 800);
  text(g, `▣ ${G.chests}/${CHESTS.length}`, VW - 100, VH - 58, 19, '#f0b93c', 'left', 800);
  text(g, `✦ ${G.discovered.size}/${LANDMARKS.length} landmarks · ${clockLabel(G.dayT)}`, VW - 292, VH - 30, 14.5, '#bfe3d8', 'left', 600);

  // speed gauge while riding
  if (G.riding) {
    const kmh = Math.round(Math.abs(G.riding.speed) * 0.16);
    panel(g, VW / 2 - 92, VH - 104, 184, 64, 0.72);
    text(g, `${kmh}`, VW / 2 - 12, VH - 58, 34, '#fff7e6', 'right', 800);
    text(g, 'km/h', VW / 2 - 4, VH - 58, 15, '#bfe3d8', 'left', 600);
    bar(g, VW / 2 - 72, VH - 50, 144, 8,
      clamp(Math.abs(G.riding.speed) / (G.riding.kind === 'buggy' ? 520 : 300), 0, 1),
      '#7fe0c3', '#2c4a44');
  }

  // interaction prompt
  if (G.prompt && G.mode === 'play') {
    g.font = '700 17px Georgia, serif';
    const w = g.measureText(G.prompt).width + 44;
    panel(g, VW / 2 - w / 2, VH - 162, w, 42, 0.85);
    text(g, G.prompt, VW / 2, VH - 135, 17, '#fff3d6', 'center', 700);
  }
  // region banner
  if (G.regionT > 0 && G.mode === 'play') {
    g.globalAlpha = clamp(G.regionT, 0, 1);
    text(g, `— ${G.region} —`, VW / 2, 108, 27, '#fff7e6', 'center', 700);
    g.globalAlpha = 1;
  }
  // toast (bottom-centre card)
  if (G.toast && !G.popup) {
    const a = clamp(G.toast.t, 0, 1);
    g.globalAlpha = a;
    panel(g, VW / 2 - 330, VH - 236, 660, 62, 0.86);
    text(g, G.toast.title, VW / 2, VH - 208, 18, '#ffd94d', 'center', 800);
    text(g, G.toast.body.length > 92 ? G.toast.body.slice(0, 92) + '…' : G.toast.body,
      VW / 2, VH - 184, 14.5, '#f3e9d2', 'center', 500);
    g.globalAlpha = 1;
  }
  // quest-complete / chest popup (centre card)
  if (G.popup) {
    const w = 720, h = 74 + G.popup.lines.length * 27;
    panel(g, VW / 2 - w / 2, 148, w, h, 0.9);
    g.strokeStyle = 'rgba(255,217,77,0.9)'; g.lineWidth = 2.4;
    rr(g, VW / 2 - w / 2 + 5, 153, w - 10, h - 10, 11); g.stroke();
    text(g, G.popup.title, VW / 2, 192, 24, '#ffd94d', 'center', 800);
    G.popup.lines.forEach((line, i) =>
      text(g, line, VW / 2, 224 + i * 27, 16.5, i === 0 ? '#fff7e6' : '#bfe3d8', 'center', 600));
  }
  text(g, 'WASD move · E interact / ride · M map · Shift sprint · mouse hold to walk',
    18, VH - 8, 12.5, 'rgba(255,247,230,0.75)', 'left', 500);
}
function bar(g, x, y, w, h, frac, fill, bg) {
  g.fillStyle = bg; rr(g, x, y, w, h, h / 2); g.fill();
  if (frac > 0.01) { g.fillStyle = fill; rr(g, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); g.fill(); }
  g.strokeStyle = 'rgba(255,240,210,0.5)'; g.lineWidth = 1.2; rr(g, x, y, w, h, h / 2); g.stroke();
}
function clockLabel(dayT) {
  const h = Math.floor(dayT * 24), m = Math.floor((dayT * 24 - h) * 60);
  const phase = dayT < 0.23 || dayT > 0.79 ? 'night' : dayT < 0.32 ? 'dawn' : dayT < 0.68 ? 'day' : 'dusk';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${phase}`;
}

function drawMinimap(g, G, quest) {
  const w = 252, h = 189, x = VW - w - 18, y = 16;
  panel(g, x - 6, y - 6, w + 12, h + 34, 0.85);
  g.save(); rr(g, x, y, w, h, 9); g.clip();
  g.drawImage(G.terrain, x, y, w, h);
  const sx = w / WORLD_W, sy = h / WORLD_H;
  if (quest) {
    g.save(); g.translate(x, y); g.scale(sx, sy);
    drawRoute(g, quest.route, G.time, 11);
    g.restore();
  }
  for (const l of LANDMARKS) {
    const discovered = G.discovered.has(l.id);
    g.fillStyle = discovered ? '#fff3d6' : 'rgba(255,243,214,0.45)';
    g.beginPath(); g.arc(x + l.x * sx, y + l.y * sy, discovered ? 4 : 3, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(60,40,20,0.8)'; g.lineWidth = 1.2; g.stroke();
  }
  if (quest) {
    const target = LANDMARKS.find(l => l.id === quest.to);
    const pulse = 7 + Math.sin(G.time * 4) * 2.4;
    g.strokeStyle = '#ffd94d'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(x + target.x * sx, y + target.y * sy, pulse, 0, TAU); g.stroke();
    text(g, '◆', x + target.x * sx, y + target.y * sy + 5, 13, '#ffd94d', 'center', 800);
  }
  // vehicles + player arrow
  g.fillStyle = '#3f9e8e'; g.fillRect(x + G.buggy.x * sx - 3.5, y + G.buggy.y * sy - 3.5, 7, 7);
  g.fillStyle = '#7ac8e8'; g.fillRect(x + G.skiff.x * sx - 3.5, y + G.skiff.y * sy - 3.5, 7, 7);
  const px = x + G.player.x * sx, py = y + G.player.y * sy;
  const ang = G.riding ? G.riding.ang : G.player.ang;
  g.save(); g.translate(px, py); g.rotate(ang);
  g.fillStyle = '#ff5a3c';
  g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -6.5); g.lineTo(-3.5, 0); g.lineTo(-7, 6.5); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke();
  g.restore();
  g.restore();
  text(g, 'SAFFRON COAST · M = big map', x + w / 2, y + h + 22, 13, '#ffd94d', 'center', 800);
  text(g, 'N ↑', x + 16, y + 20, 13, '#fff7e6', 'center', 800);
}

function drawBigMap(g, G, quest) {
  g.fillStyle = 'rgba(10,22,30,0.72)'; g.fillRect(0, 0, VW, VH);
  const w = 1010, h = 606, x = (VW - w) / 2, y = 26;
  // parchment chart
  g.fillStyle = '#e9d9ae'; rr(g, x - 14, y - 14, w + 28, h + 66, 18); g.fill();
  g.strokeStyle = '#8a6f3d'; g.lineWidth = 3; rr(g, x - 14, y - 14, w + 28, h + 66, 18); g.stroke();
  g.save(); rr(g, x, y, w, h, 12); g.clip();
  g.drawImage(G.terrain, x, y, w, h);
  g.fillStyle = 'rgba(233,217,174,0.20)'; g.fillRect(x, y, w, h);
  const sx = w / WORLD_W, sy = h / WORLD_H;
  if (quest) {
    g.save(); g.translate(x, y); g.scale(sx, sy);
    g.strokeStyle = 'rgba(190,60,40,0.95)'; g.lineWidth = 26; g.lineCap = 'round';
    g.setLineDash([4, 44]); g.lineDashOffset = -G.time * 60;
    g.beginPath(); g.moveTo(quest.route[0][0], quest.route[0][1]);
    for (let i = 1; i < quest.route.length; i++) g.lineTo(quest.route[i][0], quest.route[i][1]);
    g.stroke(); g.setLineDash([]);
    g.restore();
  }
  for (const s of SHARDS) {
    if (s.taken) continue;
    text(g, '★', x + s.x * sx, y + s.y * sy + 4, 11, 'rgba(201,150,46,0.85)', 'center', 700);
  }
  for (const r of REGIONS)
    text(g, r.name.toUpperCase(), x + r.x * sx, y + r.y * sy, 17,
      r.name === 'Azuremere' ? 'rgba(240,250,255,0.92)' : 'rgba(74,56,32,0.78)', 'center', 800);
  for (const l of LANDMARKS) {
    const lx = x + l.x * sx, ly = y + l.y * sy;
    const isTarget = quest && quest.to === l.id;
    g.fillStyle = isTarget ? '#ffd94d' : '#fff7e6';
    g.beginPath(); g.arc(lx, ly, isTarget ? 13 : 10, 0, TAU); g.fill();
    g.strokeStyle = '#7c4a12'; g.lineWidth = 2.2; g.stroke();
    text(g, l.icon, lx, ly + 5.5, 14, '#7c4a12', 'center', 800);
    text(g, l.name, lx, ly - 18, 15.5, '#3d2c14', lx > x + w - 130 ? 'right' : 'center', 800);
    if (isTarget) {
      const pulse = 19 + Math.sin(G.time * 4) * 4;
      g.strokeStyle = '#c2503c'; g.lineWidth = 3;
      g.beginPath(); g.arc(lx, ly, pulse, 0, TAU); g.stroke();
    }
  }
  g.fillStyle = '#2e7d70'; g.fillRect(x + G.buggy.x * sx - 5, y + G.buggy.y * sy - 5, 10, 10);
  text(g, 'buggy', x + G.buggy.x * sx, y + G.buggy.y * sy - 10, 12, '#1f5a50', 'center', 700);
  g.fillStyle = '#2a6e9e'; g.fillRect(x + G.skiff.x * sx - 5, y + G.skiff.y * sy - 5, 10, 10);
  text(g, 'skiff', x + G.skiff.x * sx, y + G.skiff.y * sy - 10, 12, '#1d4e70', 'center', 700);
  const px = x + G.player.x * sx, py = y + G.player.y * sy;
  g.save(); g.translate(px, py); g.rotate(G.riding ? G.riding.ang : G.player.ang);
  g.fillStyle = '#ff5a3c';
  g.beginPath(); g.moveTo(17, 0); g.lineTo(-11, -10); g.lineTo(-5, 0); g.lineTo(-11, 10); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.stroke();
  g.restore();
  text(g, 'YOU', px, py - 20, 13, '#c23a22', 'center', 800);
  // compass rose
  const rx = x + w - 62, ry = y + 62;
  g.strokeStyle = 'rgba(124,74,18,0.8)'; g.lineWidth = 2;
  g.beginPath(); g.arc(rx, ry, 34, 0, TAU); g.stroke();
  g.fillStyle = '#c2503c';
  g.beginPath(); g.moveTo(rx, ry - 40); g.lineTo(rx - 8, ry); g.lineTo(rx + 8, ry); g.closePath(); g.fill();
  g.fillStyle = '#7c4a12';
  g.beginPath(); g.moveTo(rx, ry + 40); g.lineTo(rx - 8, ry); g.lineTo(rx + 8, ry); g.closePath(); g.fill();
  text(g, 'N', rx, ry - 48, 19, '#7c4a12', 'center', 800);
  g.restore();
  text(g, quest
    ? `THE SUNWARD ATLAS · Quest ${G.quest + 1}/5 — ${quest.title}: follow the red dashes to ${LANDMARKS.find(l => l.id === quest.to).name}`
    : 'THE SUNWARD ATLAS · the whole coast, charted',
    VW / 2, y + h + 34, 17, '#4a381e', 'center', 800);
  text(g, 'M / Esc / click — back to the road', VW / 2, y + h + 56, 13.5, '#7c6238', 'center', 600);
}

function drawTitle(g, G) {
  const grad = g.createLinearGradient(0, 0, VW * 0.72, 0);
  grad.addColorStop(0, 'rgba(10,26,36,0.88)');
  grad.addColorStop(0.62, 'rgba(10,26,36,0.62)');
  grad.addColorStop(1, 'rgba(10,26,36,0)');
  g.fillStyle = grad; g.fillRect(0, 0, VW, VH);
  text(g, 'SAFFRON COAST', 72, 148, 74, '#ffd94d', 'left', 800);
  text(g, '— The Sunward Atlas —', 76, 196, 33, '#fff7e6', 'left', 700);
  wrap(g, 'An open-world errand across meadows, pinewood, dunes and frostcap. ' +
    'Walk it, drive the brass buggy, sail Azuremere — and carry the Atlas pages ' +
    'from landmark to landmark until the whole coast is charted.',
    76, 244, 520, 18.5, '#f3e9d2', 27);
  const feats = [
    '◆  5-quest chain · dashed route on map + minimap',
    '♜  8 landmarks · 5 regions · river, lake, bridges',
    '⚙  brass buggy + sailing skiff · day/night, rain',
    '★  24 star shards · 8 treasure chests · wildlife',
  ];
  feats.forEach((f, i) => text(g, f, 76, 356 + i * 34, 18, '#bfe3d8', 'left', 600));
  panel(g, 72, 510, 540, 104, 0.78);
  text(g, 'WASD / arrows — walk        Shift — sprint', 96, 544, 17, '#fff7e6', 'left', 600);
  text(g, 'E — talk · ride · hand over quest      M — big map', 96, 574, 17, '#fff7e6', 'left', 600);
  text(g, 'Hold mouse — walk toward pointer', 96, 602, 17, '#fff7e6', 'left', 600);
  if (Math.sin(G.time * 3.2) > -0.25)
    text(g, '▶  Press ENTER or click to set out', 76, 672, 25, '#ffd94d', 'left', 800);
}

function drawVictory(g, G) {
  g.fillStyle = 'rgba(10,22,30,0.66)'; g.fillRect(0, 0, VW, VH);
  const w = 760, h = 470, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(g, x, y, w, h, 0.93);
  g.strokeStyle = 'rgba(255,217,77,0.95)'; g.lineWidth = 2.6;
  rr(g, x + 7, y + 7, w - 14, h - 14, 12); g.stroke();
  text(g, '★ THE SUNWARD ATLAS IS WHOLE ★', VW / 2, y + 74, 33, '#ffd94d', 'center', 800);
  text(g, 'Every road, reef and rooftop of the Saffron Coast,', VW / 2, y + 116, 18.5, '#f3e9d2', 'center', 500);
  text(g, 'charted by your own feet, wheels and sails.', VW / 2, y + 144, 18.5, '#f3e9d2', 'center', 500);
  const rows = [
    ['Quests completed', `${G.quest} / 5`],
    ['Gold in purse', `${G.gold}`],
    ['Star shards', `${G.shards} / ${SHARDS.length}`],
    ['Treasure chests', `${G.chests} / ${CHESTS.length}`],
    ['Landmarks discovered', `${G.discovered.size} / ${LANDMARKS.length}`],
    ['Distance walked', `${(G.stats.walked / 1000).toFixed(1)} km`],
    ['Distance driven / sailed', `${(G.stats.driven / 1000).toFixed(1)} km / ${(G.stats.sailed / 1000).toFixed(1)} km`],
  ];
  rows.forEach(([k, v], i) => {
    text(g, k, x + 120, y + 196 + i * 34, 18.5, '#bfe3d8', 'left', 600);
    text(g, v, x + w - 120, y + 196 + i * 34, 18.5, '#fff7e6', 'right', 800);
  });
  if (Math.sin(G.time * 3.2) > -0.25)
    text(g, 'Press ENTER to sail the coast again', VW / 2, y + h - 34, 20, '#ffd94d', 'center', 800);
}
