import { Rng } from '../core/rng';

/**
 * Paints the interior atlas used by the window shader. Rows follow the `Room` enum.
 * Columns 0-3 are back walls; 4-7 are foreground cut-outs (people, furniture) with alpha.
 */
export const TILE = 256, COLS = 8, ROOMS = 12;
type G = CanvasRenderingContext2D;

const person = (g: G, x: number, base: number, h: number, coat: string, o: { sit?: boolean; arm?: boolean; hair?: string; skin?: string } = {}): void => {
  const s = h / 100; g.save(); g.translate(x, base); g.scale(s, s);
  g.fillStyle = o.sit ? '#15151a' : '#111318';
  if (o.sit) { g.fillRect(-15, -48, 32, 14); g.fillRect(12, -46, 9, 46); } else { g.fillRect(-11, -48, 9, 48); g.fillRect(2, -48, 9, 48); }
  g.fillStyle = coat; g.beginPath(); g.moveTo(-15, -40); g.lineTo(-19, -72); g.quadraticCurveTo(-16, -84, -5, -86); g.lineTo(5, -86); g.quadraticCurveTo(16, -84, 19, -72); g.lineTo(15, -40); g.fill();
  if (o.arm) { g.save(); g.translate(16, -76); g.rotate(-1.1); g.fillRect(-4, 0, 8, 32); g.restore(); }
  g.fillStyle = o.skin ?? '#b98a68'; g.fillRect(-4, -91, 8, 8); g.beginPath(); g.ellipse(0, -97, 7.5, 9.5, 0, 0, 7); g.fill();
  g.fillStyle = o.hair ?? '#1a1210'; g.beginPath(); g.ellipse(0, -101, 8.4, 7.4, 0, Math.PI, 0); g.fill(); g.restore();
};
const glow = (g: G, x: number, y: number, r: number, c: string, a = 1): void => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const wall = (g: G, a: string, b: string): void => { const q = g.createLinearGradient(0, 0, 0, TILE); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, TILE, TILE); };
const COATS = ['#2a2e36', '#4a3a30', '#5a2226', '#26333c', '#3c3a44', '#6a5a48', '#1c1e24', '#33424a'], SKIN = ['#d2a27e', '#a87652', '#7a5238', '#c08c66', '#e0b494'], HAIR = ['#15100e', '#3a2418', '#5a3a20', '#777', '#241a2a'];

export function paintInteriors(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = TILE * COLS; c.height = TILE * ROOMS; const g = c.getContext('2d')!, R = new Rng(44);
  const tile = (row: number, col: number, fn: () => void): void => { g.save(); g.translate(col * TILE, row * TILE); g.beginPath(); g.rect(0, 0, TILE, TILE); g.clip(); fn(); g.restore(); };
  const crowd = (n: number, base: number, h: number, o: { sit?: number; dark?: boolean } = {}): void => { for (let i = 0; i < n; i++) person(g, 24 + ((i + R.next() * 0.6) * 212) / n, base + R.range(-3, 3), h * R.range(0.92, 1.07), o.dark ? R.pick(['#120a16', '#1a0c1e', '#0c0a14']) : R.pick(COATS), { sit: R.chance(o.sit ?? 0), arm: R.chance(0.3), hair: R.pick(HAIR), skin: o.dark ? '#5a2a4a' : R.pick(SKIN) }); };
  const tables = (y: number, col: string, lamp?: string): void => { for (const x of [52, 134, 214]) { g.fillStyle = '#1a120d'; g.fillRect(x - 3, y, 6, TILE - y); g.fillStyle = col; g.fillRect(x - 34, y - 6, 68, 8); if (lamp) { glow(g, x, y - 18, 26, lamp, 0.9); g.fillStyle = '#ffe9c0'; g.fillRect(x - 3, y - 17, 6, 11); } } };
  const pendants = (y: number, col: string, n = 4): void => { for (let i = 0; i < n; i++) { const x = ((i + 0.5) * TILE) / n; g.fillStyle = '#111'; g.fillRect(x - 1, 0, 2, y); glow(g, x, y + 8, 46, col, 0.9); g.fillStyle = '#fff0cc'; g.beginPath(); g.arc(x, y + 6, 6, 0, 7); g.fill(); } };
  const shelves = (rows: number, y0: number, h: number, cols: string[], lit = 'rgba(255,190,110,.7)'): void => { for (let r = 0; r < rows; r++) { const y = y0 + r * h; g.fillStyle = lit; g.fillRect(8, y + h - 5, 240, 3); for (let x = 12; x < 244;) { const w = R.range(5, 12), hh = R.range(h * 0.4, h * 0.8); g.fillStyle = R.pick(cols); g.fillRect(x, y + h - 5 - hh, w, hh); x += w + R.range(1, 5); } } };

  for (let v = 0; v < 4; v++) {
    // 0 Dining
    tile(0, v, () => { wall(g, '#7a4a26', '#4a2814'); for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(30,14,6,.4)'; g.fillRect(x, 120, 2, 136); } shelves(2, 20 + v * 4, 34, ['#8a3a1a', '#c08a3a', '#4a5a3a', '#d8b070']); pendants(64, 'rgba(255,180,90,.8)'); g.fillStyle = '#c89a5a'; g.fillRect(0, 150, 256, 7); });
    tile(0, 4 + v, () => { crowd(4 + (v % 3), 250, 158, { sit: 0.75 }); tables(178, '#8a5a34', 'rgba(255,170,80,.9)'); });
    // 1 Cafe
    tile(1, v, () => { wall(g, '#8a6a48', '#4e3622'); g.fillStyle = '#17201c'; g.fillRect(20, 22, 130, 64); g.fillStyle = 'rgba(235,230,210,.75)'; for (let i = 0; i < 6; i++) g.fillRect(30, 32 + i * 8, 40 + R.range(0, 60), 2); shelves(2, 94, 30, ['#e0d2b8', '#a8773e', '#6a4a30', '#3c5a50']); pendants(50, 'rgba(255,200,130,.8)', 3); });
    tile(1, 4 + v, () => { g.fillStyle = '#5a3a22'; g.fillRect(0, 176, 256, 80); g.fillStyle = '#c8a070'; g.fillRect(0, 170, 256, 8); g.fillStyle = '#b8bcc0'; g.fillRect(150 - v * 20, 134, 48, 36); crowd(3 + (v % 2), 246, 160, { sit: 0.4 }); });
    // 2 Hotel room
    tile(2, v, () => { wall(g, ['#8a6a4a', '#6a5a52', '#94744e', '#5e5048'][v]!, '#4a3626'); glow(g, 60, 110, 100, 'rgba(255,190,110,.95)'); g.fillStyle = '#ffe6b8'; g.fillRect(48, 96, 24, 20); g.fillStyle = '#d8ccb8'; g.fillRect(90, 168, 150, 40); g.fillStyle = '#4a2a20'; g.fillRect(90, 120, 150, 48); g.fillStyle = '#2a2018'; g.strokeStyle = '#a8803e'; g.lineWidth = 3; g.strokeRect(130, 50, 66, 46); });
    tile(2, 4 + v, () => { const cur = ['#5a3a2a', '#4a4038', '#6a4a34', '#3a3634'][v]!; g.fillStyle = cur; const w = 34 + v * 24; g.fillRect(0, 0, w, 256); g.fillRect(256 - w * 0.7, 0, w * 0.7, 256); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 9) g.fillRect(x, 0, 3, 256); for (let x = 256 - w * 0.7; x < 256; x += 9) g.fillRect(x, 0, 3, 256); if (v % 2) person(g, 140, 252, 158, R.pick(COATS), { skin: R.pick(SKIN) }); });
    // 3 Office
    tile(3, v, () => { wall(g, '#6e6a5c', '#3a372f'); g.fillStyle = 'rgba(255,240,205,.9)'; for (let i = 0; i < 3; i++) g.fillRect(20 + i * 80, 8, 56, 7); shelves(2, 40, 36, ['#5a4a3a', '#8a7a5a', '#3a4a52', '#7a3a2a'], 'rgba(40,36,30,.9)'); g.fillStyle = '#22262a'; g.fillRect(40, 128, 60, 40); g.fillStyle = 'rgba(120,190,220,.6)'; g.fillRect(44, 132, 52, 32); });
    tile(3, 4 + v, () => { g.fillStyle = '#2e261e'; g.fillRect(20, 178, 120, 10); g.fillRect(26, 186, 8, 70); g.fillRect(126, 186, 8, 70); if (v !== 2) person(g, 90 + v * 26, 250, 156, R.pick(COATS), { sit: v === 1, skin: R.pick(SKIN) }); });
    // 4 Arcade cabinets
    tile(4, v, () => { wall(g, '#3a1448', '#1a0824'); for (let i = 0; i < 5; i++) { const x = 8 + i * 50, col = ['#ff3d8a', '#33d6ff', '#9a5cff', '#ffcc4a', '#4affb0'][(i + v) % 5]!; g.fillStyle = '#0c0912'; g.fillRect(x, 80, 42, 176); glow(g, x + 21, 122, 44, col, 0.75); g.fillStyle = col; g.fillRect(x + 5, 104, 32, 34); g.fillStyle = '#fff'; g.fillRect(x + 10 + R.range(0, 14), 110 + R.range(0, 14), 8, 6); g.fillStyle = col; g.fillRect(x + 4, 86, 34, 10); } g.fillStyle = '#ff5ab0'; g.fillRect(0, 40, 256, 5); g.fillStyle = '#48d8ff'; g.fillRect(0, 54, 256, 3); glow(g, 128, 44, 120, 'rgba(255,70,170,.8)', 0.7); });
    tile(4, 4 + v, () => { for (let i = 0; i < 3; i++) { const x = 16 + i * 84 + v * 6, col = ['#33d6ff', '#ff3d8a', '#a07aff'][(i + v) % 3]!; g.fillStyle = '#0a0810'; g.fillRect(x, 120, 40, 136); g.fillStyle = col; g.fillRect(x + 4, 128, 32, 26); g.fillRect(x, 156, 40, 3); } crowd(3 + (v % 2), 252, 166, { dark: true }); });
    // 5 Claw machines
    tile(5, v, () => { wall(g, '#4a1c4a', '#22102c'); for (let i = 0; i < 3; i++) { const x = 8 + i * 84; g.fillStyle = ['#6a1c48', '#1c3a5a', '#4a2468'][(i + v) % 3]!; g.fillRect(x, 58, 74, 198); g.fillStyle = ['#ff4aa0', '#3fd0ff', '#b478ff'][(i + v) % 3]!; g.fillRect(x, 58, 74, 9); g.fillRect(x, 176, 74, 5); g.fillStyle = '#4a3a30'; g.fillRect(x + 6, 76, 62, 86); for (let k = 0; k < 26; k++) { g.fillStyle = R.pick(['#ff7a4a', '#ffd04a', '#6ad0ff', '#ff8ac8', '#8aff9a', '#fff']); g.beginPath(); g.arc(x + 10 + R.range(0, 54), 142 + R.range(-16, 16), 7, 0, 7); g.fill(); } g.fillStyle = '#777'; g.fillRect(x + 34, 76, 4, 26); g.fillRect(x + 27, 100, 18, 4); glow(g, x + 37, 110, 60, 'rgba(255,230,190,.9)', 0.8); } });
    tile(5, 4 + v, () => { for (let i = 0; i < 2; i++) { const x = 30 + i * 122 + v * 8; g.fillStyle = 'rgba(255,90,170,.95)'; g.fillRect(x, 108, 6, 148); g.fillRect(x + 66, 108, 6, 148); g.fillRect(x, 104, 72, 12); g.fillRect(x, 186, 72, 70); g.fillStyle = 'rgba(255,240,220,.9)'; for (let k = 0; k < 9; k++) { g.fillStyle = R.pick(['#ffb04a', '#6ad8ff', '#ff6a9a', '#fff']); g.beginPath(); g.arc(x + 12 + k * 6, 178 + (k % 3) * 3, 8, 0, 7); g.fill(); } } crowd(3, 252, 164, { dark: v % 2 === 0 }); });
    // 6 Club
    tile(6, v, () => { wall(g, '#2a0838', '#12041c'); for (let i = 0; i < 6; i++) { g.save(); g.translate(30 + i * 42, 0); g.rotate((i - 2.5) * 0.16 + v * 0.1); const q = g.createLinearGradient(0, 0, 0, 220); q.addColorStop(0, i % 2 ? 'rgba(255,60,180,.9)' : 'rgba(130,90,255,.9)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(26, 230); g.lineTo(-26, 230); g.fill(); g.restore(); } g.fillStyle = 'rgba(255,120,210,.95)'; for (let i = 0; i < 16; i++) { const h = R.range(6, 52); g.fillRect(10 + i * 15, 150 - h, 9, h); } });
    tile(6, 4 + v, () => { crowd(6, 254, 160, { dark: true }); for (let i = 0; i < 2; i++) glow(g, R.range(40, 210), 150, 50, 'rgba(255,60,180,.5)'); });
    // 7 Lounge
    tile(7, v, () => { wall(g, '#5c3820', '#2e1a10'); shelves(3, 34, 30, ['#a86a2a', '#c89a4a', '#5a6a4a', '#8a3a2a', '#d8c090']); pendants(26, 'rgba(255,170,80,.7)', 3); g.fillStyle = '#7a4a28'; g.fillRect(0, 140, 256, 8); });
    tile(7, 4 + v, () => { crowd(4 + (v % 2), 252, 160, { sit: 0.35 }); g.fillStyle = '#4a2a18'; g.fillRect(0, 196, 120 + v * 30, 60); g.fillStyle = '#d0a060'; g.fillRect(0, 190, 126 + v * 30, 7); glow(g, 60 + v * 20, 178, 34, 'rgba(255,170,80,.9)'); });
    // 8 Shop
    tile(8, v, () => { wall(g, '#d6e0e2', '#a8b4b8'); g.fillStyle = '#fff'; g.fillRect(0, 6, 256, 9); shelves(5, 28, 38, ['#c03a2a', '#e0a030', '#2a7ab0', '#3a8a4a', '#e8e4da', '#8a3a7a', '#f0d060'], 'rgba(255,255,255,.95)'); });
    tile(8, 4 + v, () => { for (let i = 0; i < 2; i++) { const x = 10 + i * 130 + v * 6; g.fillStyle = '#7a868c'; g.fillRect(x, 170, 100, 86); for (let r = 0; r < 3; r++) { g.fillStyle = '#e8eef0'; g.fillRect(x, 190 + r * 24, 100, 3); for (let k = 0; k < 11; k++) { g.fillStyle = R.pick(['#c8452f', '#e8b040', '#3a86ba', '#4a9a58', '#efe9dc']); g.fillRect(x + 3 + k * 9, 175 + r * 24, 7, 15); } } } crowd(2 + (v % 2), 252, 164); });
    // 9 Ramen
    tile(9, v, () => { wall(g, '#9a6234', '#5a3418'); for (let i = 0; i < 6; i++) { g.fillStyle = '#e8d2a0'; g.fillRect(16 + i * 40, 26, 22, 66); g.fillStyle = '#7a1e12'; for (let k = 0; k < 4; k++) g.fillRect(22 + i * 40, 32 + k * 14, 10, 7); } shelves(1, 104, 34, ['#d8cab0', '#8a2a1a', '#2a4650']); for (const x of [50, 206]) { glow(g, x, 40, 60, 'rgba(255,90,40,.9)'); g.fillStyle = '#ff6a3a'; g.beginPath(); g.ellipse(x, 40, 14, 18, 0, 0, 7); g.fill(); } });
    tile(9, 4 + v, () => { crowd(4, 252, 156, { sit: 0.8 }); g.fillStyle = '#7a4a26'; g.fillRect(0, 180, 256, 10); g.fillStyle = '#3a2010'; g.fillRect(0, 190, 256, 66); for (let i = 0; i < 4; i++) { g.fillStyle = '#efe4d0'; g.fillRect(24 + i * 62, 172, 20, 9); } });
    // 10 Lobby
    tile(10, v, () => { wall(g, '#8a4a2a', '#4a1e16'); for (let i = 0; i < 5; i++) { g.fillStyle = '#c89a4a'; g.fillRect(i * 62, 0, 6, 256); glow(g, i * 62 + 34, 70, 44, 'rgba(255,200,120,.95)'); g.fillStyle = '#ffeec8'; g.fillRect(i * 62 + 28, 58, 12, 24); } g.fillStyle = '#5a1416'; g.fillRect(70, 120, 116, 136); g.fillStyle = '#d8a850'; g.fillRect(66, 116, 124, 6); });
    tile(10, 4 + v, () => { crowd(3 + (v % 3), 252, 158); });
    // 11 Loft
    tile(11, v, () => { wall(g, '#6e4a34', '#3c281c'); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 256; y += 12) g.fillRect(0, y, 256, 1.5); shelves(2, 30, 34, ['#8a3a2a', '#3a4a5a', '#b8904a', '#d8ccb4', '#4a5a3a']); glow(g, 190, 130, 80, 'rgba(255,190,110,.95)'); g.fillStyle = '#ffe6b8'; g.fillRect(180, 118, 20, 18); });
    tile(11, 4 + v, () => { g.fillStyle = '#4a3428'; g.fillRect(30 + v * 16, 196, 120, 60); g.fillRect(30 + v * 16, 170, 16, 40); if (v !== 3) person(g, 176 - v * 18, 250, 156, R.pick(COATS), { sit: v === 0, skin: R.pick(SKIN), hair: R.pick(HAIR) }); g.fillStyle = '#23381f'; g.beginPath(); g.ellipse(226, 176, 22, 40, 0, 0, 7); g.fill(); });
  }
  return c;
}
