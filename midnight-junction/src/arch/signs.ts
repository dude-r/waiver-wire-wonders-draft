/**
 * Sign registry. Signs are declared at module load (so geometry can reference their UVs without a canvas)
 * and painted into one shared atlas when the renderer starts.
 */
export type SignStyle = 'neon' | 'box' | 'letters' | 'vertical' | 'led' | 'ad';
export interface SignDef { id: string; text: string; sub?: string; style: SignStyle; color: string; ink?: string; w: number; h: number; x: number; y: number; font?: string }

export const ATLAS = 2048;
const signs = new Map<string, SignDef>();
let penX = 0, penY = 0, rowH = 0;

function define(id: string, style: SignStyle, text: string, color: string, w: number, h: number, extra: Partial<SignDef> = {}): void {
  if (penX + w + 4 > ATLAS) { penX = 0; penY += rowH + 4; rowH = 0; }
  signs.set(id, { id, text, style, color, w, h, x: penX, y: penY, ...extra });
  penX += w + 4; rowH = Math.max(rowH, h);
  if (penY + h > ATLAS) throw new Error(`Sign atlas overflow at ${id}`);
}

const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SCRIPT = '"Snell Roundhand", "Brush Script MT", "Segoe Script", "Barlow Condensed", cursive';
const JP = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", IPAPGothic, sans-serif';

// Ordered roughly by height so the shelf packer wastes little space.
define('ad-wave', 'ad', 'wave', '#33d6ff', 256, 512);
define('ad-sun', 'ad', 'sun', '#ff3d6e', 256, 512);
define('ad-bowl', 'ad', 'bowl', '#ff9a4d', 256, 512);
define('ad-eye', 'ad', 'eye', '#b07bff', 256, 512);
define('v-game', 'vertical', 'ゲーム', '#ff2f45', 128, 512, { font: JP });
define('v-ramen', 'vertical', 'ラーメン', '#ffb45e', 128, 512, { font: JP });
define('v-hotel', 'vertical', 'HOTEL', '#ff5a3c', 128, 512);
define('v-club', 'vertical', 'VANTA', '#ff3dbb', 128, 512);
define('v-sake', 'vertical', '酒場', '#ff4634', 128, 288, { font: JP });
define('v-neon', 'vertical', '電脳街', '#33d6ff', 128, 416, { font: JP });
define('v-open', 'vertical', '営業中', '#ff6a3a', 128, 416, { font: JP });
define('ad-strip', 'ad', 'strip', '#33d6ff', 1024, 192);
define('diner', 'neon', 'Lucky Meridian', '#ff5638', 896, 160, { font: SCRIPT });
define('dinersub', 'neon', 'DINER', '#ffb25a', 384, 160);
define('coffee', 'letters', 'HALFLIGHT COFFEE', '#ffd9a0', 896, 112);
define('arcade', 'neon', 'POLYBIUS TOWER', '#ff3d8a', 896, 144);
define('ramen', 'letters', 'KUMO らーめん', '#ffd08a', 768, 128, { font: JP });
define('lounge', 'neon', 'The Parapet', '#ffc27a', 640, 144, { font: SCRIPT });
define('hotel', 'letters', 'THE ALDERSGATE', '#ffe2b8', 832, 112);
define('club', 'neon', 'VANTA', '#ff3dbb', 512, 160);
define('market', 'letters', 'FOUNDRY MARKET HALL', '#ffd090', 1024, 112);
define('store', 'box', 'NIGHT & DAY', '#e9f6ff', 640, 112, { ink: '#0c3a52' });
define('store24', 'neon', '24h', '#4fe0c0', 192, 112);
define('pavilion', 'letters', 'STREET KITCHEN', '#ffc98a', 640, 96);
define('theater', 'neon', 'ORPHEUM', '#ff4a3a', 768, 176);
define('marquee', 'box', 'TONIGHT  THE LAST TRAIN HOME', '#ffe9c4', 1024, 96, { ink: '#2a0d0a' });
define('terminal', 'letters', 'DIMENSIONAL TRANSIT AUTHORITY', '#bfefff', 1200, 80);
define('neogate', 'letters', 'GATE 02  第二次元門', '#8ff0ff', 900, 96, { font: JP });
define('open', 'neon', 'OPEN', '#ff5a3c', 224, 96);
define('arrivals', 'led', 'ARRIVALS  ORIGIN 21:04  NEO TOKYO 21:12', '#ffb347', 1024, 64);
define('kiosk', 'led', 'YOU ARE HERE', '#6fe6ff', 320, 64);
define('news', 'box', 'EVENING EDITION', '#ffe2b0', 448, 72, { ink: '#241808' });
define('noodle', 'box', '麺', '#ff5a3a', 96, 96, { font: JP, ink: '#2b0500' });
define('eat', 'neon', 'EAT', '#ffb25a', 192, 96);
define('game', 'neon', 'ゲーム', '#33d6ff', 288, 96, { font: JP });
define('drink', 'neon', 'BAR', '#ff3d8a', 192, 96);

export const sign = (id: string): SignDef => {
  const s = signs.get(id);
  if (!s) throw new Error(`Unknown sign ${id}`);
  return s;
};

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function fit(g: CanvasRenderingContext2D, text: string, font: string, weight: string, maxW: number, start: number): number {
  let size = start;
  do { g.font = `${weight} ${size}px ${font}`; size -= 2; } while (g.measureText(text).width > maxW && size > 8);
  return size + 2;
}

function paintAd(g: CanvasRenderingContext2D, s: SignDef): void {
  const { w, h } = s;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, hexA(s.color, 0.32)); bg.addColorStop(1, hexA(s.color, 0.08));
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = s.color; g.fillStyle = s.color; g.lineWidth = 5; g.lineCap = 'round';
  if (s.text === 'wave') {
    for (let k = 0; k < 11; k++) {
      g.globalAlpha = 0.35 + k * 0.06; g.beginPath();
      for (let x = 0; x <= w; x += 6) g.lineTo(x, h * 0.42 + k * 22 + Math.sin(x * 0.028 + k * 0.7) * (34 - k * 2));
      g.stroke();
    }
    g.globalAlpha = 1; g.beginPath(); g.arc(w * 0.62, h * 0.24, 46, 0, 7); g.fillStyle = '#e8fbff'; g.fill();
  } else if (s.text === 'sun') {
    const sun = g.createLinearGradient(0, 100, 0, 300); sun.addColorStop(0, '#ffd27a'); sun.addColorStop(1, s.color);
    g.fillStyle = sun; g.beginPath(); g.arc(w / 2, 200, 88, 0, 7); g.fill();
    g.fillStyle = '#16060c'; for (let k = 0; k < 6; k++) g.fillRect(0, 196 + k * 17, w, 3 + k * 1.5);
    g.strokeStyle = s.color; g.lineWidth = 3;
    for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(w / 2 + (k - 4) * 14, 310); g.lineTo(w / 2 + (k - 4) * 74, h); g.stroke(); }
    for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(0, 310 + k * k * 5); g.lineTo(w, 310 + k * k * 5); g.stroke(); }
  } else if (s.text === 'bowl') {
    g.beginPath(); g.moveTo(36, 280); g.lineTo(w - 36, 280); g.quadraticCurveTo(w - 50, 400, w / 2 + 40, 404); g.lineTo(w / 2 - 40, 404); g.quadraticCurveTo(50, 400, 36, 280); g.fill();
    g.fillStyle = '#ffe9c0'; g.beginPath(); g.ellipse(w / 2, 278, 88, 22, 0, 0, 7); g.fill();
    g.strokeStyle = '#ffe0b0'; g.lineWidth = 6;
    for (let k = 0; k < 3; k++) { g.beginPath(); for (let y = 0; y < 130; y += 6) g.lineTo(w / 2 - 48 + k * 48 + Math.sin(y * 0.06 + k) * 13, 230 - y); g.stroke(); }
    g.strokeStyle = s.color; g.lineWidth = 8; g.beginPath(); g.moveTo(170, 262); g.lineTo(228, 150); g.moveTo(186, 266); g.lineTo(246, 160); g.stroke();
  } else if (s.text === 'eye') {
    for (let k = 0; k < 7; k++) { g.globalAlpha = 1 - k * 0.12; g.beginPath(); g.ellipse(w / 2, 220, 30 + k * 16, 14 + k * 13, 0, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.beginPath(); g.arc(w / 2, 220, 20, 0, 7); g.fillStyle = '#f3e8ff'; g.fill();
    g.fillStyle = s.color; for (let k = 0; k < 24; k++) g.fillRect(28 + (k % 8) * 26, 360 + Math.floor(k / 8) * 30, 16, k % 3 ? 8 : 18);
  } else {
    for (let k = 0; k < 64; k++) { g.globalAlpha = 0.25 + ((k * 37) % 10) / 14; g.fillStyle = k % 3 ? s.color : '#ff3d8a'; const bh = 18 + ((k * 53) % 120); g.fillRect(k * 16, h - bh, 10, bh); }
    g.globalAlpha = 1; g.fillStyle = '#eafcff'; g.font = `600 92px ${COND}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CROSS OVER TONIGHT', w / 2, h * 0.42);
  }
  g.globalAlpha = 1;
  if (s.w < 400) {
    g.fillStyle = '#f4fbff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const label = { wave: '海の記憶', sun: 'SUNSET LINE', bowl: '熱々', eye: 'SEE BEYOND' }[s.text] ?? '';
    const size = fit(g, label, JP, '700', w - 44, 54);
    g.font = `700 ${size}px ${JP}`; g.fillText(label, w / 2, h - 34);
  }
}

export function paintSigns(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const g = canvas.getContext('2d')!;
  for (const s of signs.values()) {
    g.save();
    g.translate(s.x, s.y);
    g.beginPath(); g.rect(0, 0, s.w, s.h); g.clip();
    const font = s.font ?? COND;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (s.style === 'ad') paintAd(g, s);
    else if (s.style === 'vertical') {
      const chars = [...s.text], step = s.h / chars.length;
      const size = Math.min(s.w * 0.82, step * 0.92);
      g.font = `700 ${size}px ${font}`;
      chars.forEach((c, i) => {
        // The long-vowel mark is drawn upright in vertical Japanese text.
        const y = step * (i + 0.5);
        g.save(); g.translate(s.w / 2, y); if (c === 'ー') g.rotate(Math.PI / 2);
        g.shadowColor = s.color; g.shadowBlur = 22; g.strokeStyle = s.color; g.lineWidth = 7; g.strokeText(c, 0, 0);
        g.shadowBlur = 0; g.fillStyle = '#fff3ea'; g.fillText(c, 0, 0); g.restore();
      });
    } else if (s.style === 'box') {
      const grad = g.createLinearGradient(0, 0, 0, s.h);
      grad.addColorStop(0, s.color); grad.addColorStop(1, hexA(s.color, 0.82));
      g.fillStyle = grad; g.fillRect(0, 0, s.w, s.h);
      const size = fit(g, s.text, font, '700', s.w * 0.9, s.h * 0.78);
      g.font = `700 ${size}px ${font}`; g.fillStyle = s.ink ?? '#111'; g.fillText(s.text, s.w / 2, s.h * 0.54);
    } else if (s.style === 'led') {
      g.fillStyle = 'rgba(6,8,10,1)'; g.fillRect(0, 0, s.w, s.h);
      const size = fit(g, s.text, font, '600', s.w * 0.95, s.h * 0.8);
      g.font = `600 ${size}px ${font}`; g.fillStyle = s.color; g.fillText(s.text, s.w / 2, s.h * 0.54);
      g.fillStyle = 'rgba(0,0,0,.55)';
      for (let x = 0; x < s.w; x += 4) g.fillRect(x, 0, 1, s.h);
      for (let y = 0; y < s.h; y += 4) g.fillRect(0, y, s.w, 1);
    } else if (s.style === 'neon') {
      const weight = font === SCRIPT ? '600' : '500';
      const size = fit(g, s.text, font, weight, s.w * 0.92, s.h * 0.86);
      g.font = `${weight} ${size}px ${font}`;
      g.shadowColor = s.color; g.shadowBlur = 20; g.strokeStyle = s.color; g.lineWidth = 9; g.strokeText(s.text, s.w / 2, s.h * 0.53);
      g.shadowBlur = 6; g.strokeStyle = '#fff1ea'; g.lineWidth = 2.6; g.strokeText(s.text, s.w / 2, s.h * 0.53);
    } else {
      const size = fit(g, s.text, font, '600', s.w * 0.96, s.h * 0.9);
      g.font = `600 ${size}px ${font}`; g.fillStyle = s.color; g.fillText(s.text, s.w / 2, s.h * 0.54);
    }
    g.restore();
  }
  return canvas;
}
