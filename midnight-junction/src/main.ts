import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import { App } from './app/app';
import { allDefs } from './data/catalog';
import { loadAssets } from './arch/gltf';
import { getModel } from './arch/models';

const boot = document.getElementById('boot')!, bar = boot.querySelector('u')!, canvas = document.getElementById('view') as HTMLCanvasElement;
const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const say = (t: string): void => { boot.firstElementChild!.textContent = t; };

async function start(): Promise<void> {
  if (!document.createElement('canvas').getContext('webgl2')) { say('Midnight Junction needs WebGL 2. Please try a current version of Chrome, Edge, Firefox or Safari.'); return; }
  // Signs are painted to a texture, so their typefaces have to be ready first.
  await Promise.race([Promise.all(['500 20px "Barlow Condensed"', '600 20px "Barlow Condensed"', '500 16px Barlow', '600 16px Barlow'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]).catch(() => undefined);
  const missing = await loadAssets(allDefs()); if (missing.length) console.warn(`Models not loaded, using the built-in versions: ${missing.join(', ')}`);
  const defs = allDefs(); for (let i = 0; i < defs.length; i++) { getModel(defs[i]!.id, 1); if (i % 3 === 0) { bar.style.width = `${Math.round((i / defs.length) * 70)}%`; await pause(); } }
  bar.style.width = '80%'; await pause(); const app = new App(canvas, document.getElementById('app')!); if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { app }); bar.style.width = '92%'; await pause(); app.advance(0.016); bar.style.width = '100%';
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); app.autosave(); boot.style.opacity = '1'; boot.hidden = false; say('The graphics driver stopped. Your district was saved. Reload the page to go on.'); });
  boot.style.opacity = '0'; setTimeout(() => (boot.hidden = true), 950); if (location.hash === '#test') return; let bad = 0;
  const loop = (now: number): void => { try { app.frame(now); bad = 0; } catch (e) { console.error(e); if (++bad > 30) { say('Something went wrong and the game had to stop. Reload to continue from the last autosave.'); boot.hidden = false; boot.style.opacity = '1'; return; } } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
start().catch((e: unknown) => { console.error(e); say('The game could not start on this device. ' + (e instanceof Error ? e.message : '')); });
