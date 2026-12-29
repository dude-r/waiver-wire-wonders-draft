import { Engine } from './render/engine';
import { Game } from './sim/game';
import { buildShowcase } from './sim/showcase';
const g = new Game(); g.reset('showcase'); buildShowcase(g); g.visitors.populate(460);
const e = new Engine(document.getElementById('view') as HTMLCanvasElement, g, 'high'); e.resize(innerWidth, innerHeight); addEventListener('resize', () => e.resize(innerWidth, innerHeight));
Object.assign(window, { g, e, step: (n: number, dt = 0.1) => { for (let i = 0; i < n; i++) { g.update(dt); e.render(dt, dt); } } });
if (!location.hash) { let l = performance.now(); const f = (n: number): void => { const dt = Math.min(0.1, (n - l) / 1000); l = n; g.update(dt); e.render(dt, dt); requestAnimationFrame(f); }; requestAnimationFrame(f); }
