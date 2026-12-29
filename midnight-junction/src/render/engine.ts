import { BlendFunction, BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect, NoiseEffect, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { AmbientLight, Box3, Color, DirectionalLight, Group, HalfFloatType, Matrix4, Mesh, NoToneMapping, OrthographicCamera, PCFShadowMap, PerspectiveCamera, Plane, Quaternion, Ray, Raycaster, Scene, type ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three';
import { N8AOPostPass } from 'n8ao';
import { Glow, Kit, type BuiltModel, type LightDef, type SteamDef } from '../arch/kit';
import { getModel } from '../arch/models';
import { walkway } from '../arch/scenery';
import { paintSigns } from '../arch/signs';
import { CELLS, GRID_H, GRID_W, cellIndex, inGrid } from '../core/constants';
import { clamp } from '../core/rng';
import { getDef } from '../data/catalog';
import { isOpen } from '../sim/clock';
import type { Game } from '../sim/game';
import type { Visitor } from '../sim/visitors';
import { type Entity, entityCenter, isRailPillar, stairEnds } from '../world/world';
import { Atmosphere } from './atmosphere';
import { BatchSet, type Placed } from './batches';
import { CameraRig } from './camera';
import { Environs } from './environs';
import { Bursts, Rain, Steam } from './fx';
import { Ground } from './ground';
import { paintInteriors } from './interiors';
import { LightField, type WorldLight } from './lightfield';
import { beamMaterial, ghostMaterial, glassMaterial, signMaterial, uberMaterial } from './materials';
import { type Actor, People } from './people';
import { type GateVisual, Portals } from './portal';
import { StreetReflection } from './reflection';
import { G } from './shared';
import { canvasTexture, makeDetailArray } from './textures';
import { type BeamlessMaterials, QUALITY, type Quality } from './types';

interface Rise { id: number; t: number; h: number; base: Matrix4 }
interface Activation { id: number; t: number; lights: LightDef[] }
export interface FrameStats { fps: number; ms: number; calls: number; triangles: number; lights: number; people: number }

/** Recessed lamps along the open edges of streets, one every second cell. Drawn by the ground shader, lit here. */
function kerbLights(path: ArrayLike<number>): WorldLight[] {
  const out: WorldLight[] = [], street = (x: number, z: number): boolean => { const p = path[z * GRID_W + x]!; return p > 0 && p < 4; };
  for (let z = 0; z < GRID_H; z++) for (let x = 0; x < GRID_W; x++) { if ((x + z) % 2 || !street(x, z)) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GRID_W || nz >= GRID_H || street(nx, nz)) continue; out.push({ x: x * 4 + 2 + dx * 1.5, y: 0.35, z: z * 4 + 2 + dz * 1.5, color: 0xffb066, power: 5, radius: 11, glow: Glow.Night }); } }
  return out;
}

/** Owns the WebGL scene. Observes the game model and draws it; never changes simulation state. */
export class Engine {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly rig = new CameraRig(); readonly ground: Ground; readonly atmosphere: Atmosphere; readonly environs: Environs;
  private composer!: EffectComposer; private reflection: StreetReflection; private field!: LightField; private batches: BatchSet; private people!: People; private rain!: Rain; private steam!: Steam; private bursts = new Bursts(); private portals = new Portals(); private ghost = new Group(); private ghostMat: ShaderMaterial; private walk = new Group(); private mats: BeamlessMaterials;
  private walkModel: BuiltModel | null = null; private rises: Rise[] = []; private activations: Activation[] = []; private surge = 0; private crew: { biz: number; actors: Actor[] }[] = []; private onShift: Actor[] = []; private dirtyEntities = true; private dirtyWalk = true; private dirtyGround = true; private dirtyParcels = true; private w = 1; private h = 1; private frame = 0; private t = 0; private lightAcc = 0;
  quality: Quality = 'high'; hour = 0; permanentNight = false; reducedFlash = false; shadowClock = 0; stats: FrameStats = { fps: 0, ms: 0, calls: 0, triangles: 0, lights: 0, people: 0 }; resolutionScale = 1; pixelRatioCap = 3; dolly = { on: false };
  onLightning: (() => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement, readonly game: Game, quality: Quality) {
    this.quality = quality; const q = QUALITY[quality]; const r = (this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, preserveDrawingBuffer: false })); r.outputColorSpace = SRGBColorSpace; r.toneMapping = NoToneMapping; r.shadowMap.enabled = q.shadow > 0; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    const aniso = Math.min(8, r.capabilities.getMaxAnisotropy()); G.uDetail.value = makeDetailArray(q.detail, aniso); G.uSignMap.value = canvasTexture(paintSigns(), aniso); G.uRoomMap.value = canvasTexture(paintInteriors(), Math.min(4, aniso));
    this.mats = { opaque: uberMaterial(), glass: glassMaterial(), signs: signMaterial(), beams: beamMaterial() }; const cut: BeamlessMaterials = { ...this.mats, opaque: uberMaterial({ cut: true }), glass: glassMaterial(true) };
    this.ground = new Ground(); this.reflection = new StreetReflection(this.ground.uniforms.uReflMat.value); this.atmosphere = new Atmosphere(this.scene, r, q.shadow); this.environs = new Environs(this.mats, cut); this.batches = new BatchSet(this.mats); this.ghostMat = ghostMaterial(); this.ghostMat.uniforms['uTint']!.value = new Color(0x4fdcff); this.ghost.visible = false;
    this.scene.add(this.ground.mesh, this.environs.group, this.batches.group, this.bursts.mesh, this.portals.mesh, this.ghost, this.walk); this.buildTier(); this.bindGame();
  }

  // ---- quality ----------------------------------------------------------------------------------------------------
  private buildTier(): void {
    const q = QUALITY[this.quality]; if (this.people) { this.scene.remove(this.people.mesh, this.people.shadows, this.rain.mesh, this.steam.mesh); this.people.dispose(); this.field.target.dispose(); this.composer.dispose(); }
    this.field = new LightField(q.lightTexel); this.people = new People(1100, q.people, q.shadow > 0); this.rain = new Rain(q.rain); this.steam = new Steam(q.steam); this.scene.add(this.people.mesh, this.people.shadows, this.rain.mesh, this.steam.mesh); this.reflection.enabled = q.reflection > 0; this.reflection.scale = q.reflection || 0.1;
    const sh = this.atmosphere.sun.shadow; this.atmosphere.sun.castShadow = q.shadow > 0; if (q.shadow && sh.mapSize.x !== q.shadow) { sh.mapSize.set(q.shadow, q.shadow); sh.map?.dispose(); (sh as { map: unknown }).map = null; } this.renderer.shadowMap.enabled = q.shadow > 0; this.atmosphere.shadowsDirty = true;
    const cam = this.rig.camera, c = (this.composer = new EffectComposer(this.renderer, { frameBufferType: HalfFloatType, multisampling: Math.min(q.msaa, this.renderer.capabilities.maxSamples), stencilBuffer: false })); c.addPass(new RenderPass(this.scene, cam));
    if (q.ao) { const ao = new N8AOPostPass(this.scene, cam, this.w, this.h); Object.assign(ao.configuration, { aoRadius: 2.6, distanceFalloff: 0.6, intensity: 2.4, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, transparencyAware: false }); ao.configuration.color = new Color(0, 0, 0); ao.setQualityMode(this.quality === 'ultra' ? 'Medium' : 'Low'); c.addPass(ao); }
    const fx = [new BloomEffect({ intensity: 0.62, luminanceThreshold: 0.85, luminanceSmoothing: 0.5, mipmapBlur: true, radius: 0.72, levels: 7 }), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new HueSaturationEffect({ saturation: -0.04 }), new BrightnessContrastEffect({ brightness: 0, contrast: 0.05 }), new VignetteEffect({ offset: 0.28, darkness: 0.52 }), new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SCREEN })]; fx[5]!.blendMode.opacity.value = 0.16; if (q.msaa === 0) c.addPass(new EffectPass(cam, ...fx.slice(0, 5), new SMAAEffect())); else c.addPass(new EffectPass(cam, ...fx));
    this.dirtyEntities = true; this.resize(this.w, this.h);
  }
  setQuality(q: Quality): void { if (q === this.quality) return; this.quality = q; this.buildTier(); }
  resize(w: number, h: number): void {
    this.w = Math.max(1, w); this.h = Math.max(1, h); const pr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].pixelRatio, this.pixelRatioCap) * this.resolutionScale); this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false); this.composer.setSize(this.w, this.h, false); this.rig.resize(this.w, this.h); const s = this.renderer.getDrawingBufferSize(new Vector2()); this.reflection.resize(s.x, s.y); G.uRes.value.copy(s);
  }

  // ---- model → scene ----------------------------------------------------------------------------------------------
  private bindGame(): void {
    const g = this.game, w = g.world.events; w.on('entities', () => { this.dirtyEntities = this.dirtyGround = true; if (g.world.entities.size) this.dirtyWalk = true; }); w.on('paths', () => { this.dirtyGround = true; }); w.on('decks', () => { this.dirtyWalk = this.dirtyGround = true; }); w.on('parcels', () => { this.dirtyParcels = this.dirtyGround = this.dirtyEntities = true; });
    g.events.on('reset', () => this.invalidate());
    g.events.on('built', ({ e, def }) => { const c = entityCenter(def, e.x, e.z, e.rot), s = e.rot % 2 ? [def.d, def.w] : [def.w, def.d], m = getModel(e.def, e.level); this.rises.push({ id: e.id, t: 0, h: m.bounds.max.y + 0.5, base: this.matrixOf(e) }); this.bursts.emit(c.x, 0.4, c.z, s[0]! * 4, s[1]! * 4, this.t, [0.5, 0.46, 0.42], def.category === 'building' ? 40 : 10); if (def.category === 'building') this.rig.shake = Math.max(this.rig.shake, 0.05); });
    g.events.on('demolished', (e) => { const d = getDef(e.def), c = entityCenter(d, e.x, e.z, e.rot); this.bursts.emit(c.x, 1.5, c.z, d.w * 4, d.d * 4, this.t, [0.42, 0.4, 0.38], d.category === 'building' ? 60 : 14, 3); });
    g.events.on('expanded', (p) => { const x = (p % 5) * 64 + 32, z = Math.floor(p / 5) * 64 + 32; for (let i = 0; i < 4; i++) this.bursts.emit(x + (i % 2 ? 16 : -16), 2, z + (i > 1 ? 16 : -16), 26, 26, this.t, [0.42, 0.4, 0.38], 26, 4); });
    g.events.on('gateway', (e) => { this.activations.push({ id: e.id, t: 0, lights: [] }); }); g.events.on('surge', () => { this.surge = 1; });
  }
  invalidate(): void { this.dirtyEntities = this.dirtyGround = this.dirtyParcels = this.dirtyWalk = true; this.rises.length = this.activations.length = 0; this.surge = 0; }
  private matrixOf(e: Entity): Matrix4 { const c = entityCenter(getDef(e.def), e.x, e.z, e.rot); return new Matrix4().makeRotationY((e.rot * Math.PI) / 2).setPosition(c.x, 0, c.z); }

  private placedLights: WorldLight[] = []; private kerbLights: WorldLight[] = [];
  private syncScene(): void {
    const w = this.game.world; if (this.dirtyParcels) { this.environs.syncParcels(w); this.dirtyParcels = false; this.dirtyEntities = true; }
    if (this.dirtyWalk) { this.dirtyWalk = false; this.buildWalkway(); this.dirtyEntities = true; }
    if (this.dirtyGround) { this.dirtyGround = false; this.ground.sync(w); this.kerbLights = kerbLights(w.path); if (!this.dirtyEntities) this.field.setStatic([...this.placedLights, ...this.kerbLights]); }
    if (!this.dirtyEntities) return; this.dirtyEntities = false;
    const items: Placed[] = [], lights: WorldLight[] = [...this.environs.lights, ...(this.walkModel?.lights ?? [])], steam: SteamDef[] = [...this.environs.steam], gates: GateVisual[] = [Portals.origin()];
    for (const e of w.entities.values()) {
      const model = getModel(e.def, e.level), matrix = this.matrixOf(e), rise = this.rises.find((r) => r.id === e.id), act = this.activations.find((a) => a.id === e.id); if (rise) { rise.base = matrix; } items.push({ key: `${e.def}:${e.level}`, model, matrix: rise ? this.riseMatrix(rise) : matrix, id: e.id }); const m = matrix.elements; const wl: LightDef[] = [];
      for (const l of model.lights) wl.push({ ...l, x: m[0]! * l.x + m[8]! * l.z + m[12]!, z: m[2]! * l.x + m[10]! * l.z + m[14]! }); if (act) act.lights = wl; else lights.push(...wl); for (const s of model.steam) steam.push({ ...s, x: m[0]! * s.x + m[8]! * s.z + m[12]!, z: m[2]! * s.x + m[10]! * s.z + m[14]! });
      if (getDef(e.def).category === 'gateway') { const yaw = (e.rot * Math.PI) / 2, zc = -1.2; gates.push({ id: e.id, x: m[12]! + Math.sin(yaw) * zc, y: 1.5, z: m[14]! + Math.cos(yaw) * zc, yaw, ring: true }); }
    }
    this.crew = []; for (const e of w.entities.values()) { const model = getModel(e.def, e.level); if (!model.staff.length) continue; const m = this.matrixOf(e).elements, home = getDef(e.def).dimension; this.crew.push({ biz: e.id, actors: model.staff.map((s, i) => { const x = m[0]! * s.x + m[8]! * s.z + m[12]!, z = m[2]! * s.x + m[10]! * s.z + m[14]!, h = s.ry + (e.rot * Math.PI) / 2; return { id: -(e.id * 32 + i + 1), x, px: x, y: s.y, py: s.y, z, pz: z, heading: h, pHeading: h, pose: s.pose, hidden: false, umbrella: false, moving: 0, person: { seed: e.id * 77 + i * 13, home } }; }) }); }
    this.batches.sync(items); this.placedLights = lights; this.field.setStatic([...lights, ...this.kerbLights]); this.steam.set(steam); this.portals.sync(gates); this.atmosphere.shadowsDirty = true;
  }

  private buildWalkway(): void {
    const w = this.game.world, cells: { x: number; z: number }[] = []; for (let i = 0; i < CELLS; i++) if (w.deck[i]) cells.push({ x: i % GRID_W, z: Math.floor(i / GRID_W) }); for (const o of [...this.walk.children]) { (o as Mesh).geometry.dispose(); this.walk.remove(o); } this.walkModel = null; if (!cells.length) return;
    const heads = new Map<number, { x: number; z: number }[]>(); for (const e of w.entities.values()) if (e.def === 'stairs') { const s = stairEnds(getDef('stairs'), e.x, e.z, e.rot), k = cellIndex(s.head.x, s.head.z); const own: { x: number; z: number }[] = heads.get(k) ?? []; own.push({ x: e.x, z: e.z }); heads.set(k, own); }
    const on = (x: number, z: number): boolean => inGrid(x, z) && w.deck[cellIndex(x, z)] === 1, joined = (x: number, z: number, dx: number, dz: number): boolean => { if (!heads.has(cellIndex(x, z))) return false; return w.entityAt(x + dx, z + dz)?.def === 'stairs'; };
    const k = new Kit(9); walkway(k, on, joined, cells, (x, z) => w.path[cellIndex(x, z)] !== 2 && !isRailPillar(x, z)); const b = (this.walkModel = k.finish()); for (const [g, m] of [[b.opaque, this.mats.opaque], [b.signs, this.mats.signs]] as const) if (g) { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; this.walk.add(o); }
  }
  private riseMatrix(r: Rise): Matrix4 { const t = clamp(r.t / 1.25, 0, 1), e = 1 - (1 - t) ** 3, over = Math.sin(t * Math.PI) * 0.02; return r.base.clone().setPosition(r.base.elements[12]!, -r.h * (1 - e - over), r.base.elements[14]!); }

  // ---- previews ---------------------------------------------------------------------------------------------------
  setGhost(def: string | null, level = 1, x = 0, z = 0, rot = 0, ok = true): void {
    if (!def) { this.ghost.visible = false; return; } const key = `${def}:${level}`; if (this.ghost.name !== key) { this.ghost.clear(); this.ghost.name = key; const m = getModel(def, level); for (const g of [m.opaque, m.glass]) if (g) { const o = new Mesh(g, this.ghostMat); o.renderOrder = 9; o.layers.set(1); this.ghost.add(o); } }
    const c = entityCenter(getDef(def), x, z, rot); this.ghost.visible = true; this.ghost.position.set(c.x, 0.05, c.z); this.ghost.rotation.y = (rot * Math.PI) / 2; (this.ghostMat.uniforms['uTint']!.value as Color).setHex(ok ? 0x49d6ff : 0xff3b2a);
  }

  // ---- picking ----------------------------------------------------------------------------------------------------
  private ray(px: number, py: number): Ray { const rc = new Raycaster(); rc.setFromCamera(new Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.rig.camera); return rc.ray; }
  groundAt(px: number, py: number): { x: number; z: number } | null { const v = new Vector3(); return this.ray(px, py).intersectPlane(new Plane(new Vector3(0, 1, 0), 0), v) ? { x: v.x, z: v.z } : null; }
  pickEntity(px: number, py: number): Entity | null {
    const ray = this.ray(px, py), box = new Box3(), hit = new Vector3(), mi = new Matrix4(), lr = new Ray(); let best: Entity | null = null, bd = Infinity; for (const e of this.game.world.entities.values()) { const m = getModel(e.def, e.level), M = this.matrixOf(e); mi.copy(M).invert(); lr.copy(ray).applyMatrix4(mi); box.copy(m.bounds); const d = getDef(e.def); box.min.x = Math.max(box.min.x, -d.w * 2); box.max.x = Math.min(box.max.x, d.w * 2); box.min.z = Math.max(box.min.z, -d.d * 2); box.max.z = Math.min(box.max.z, d.d * 2); if (lr.intersectBox(box, hit)) { const q = hit.applyMatrix4(M).distanceTo(ray.origin); if (q < bd) { bd = q; best = e; } } } return best;
  }
  pickVisitor(px: number, py: number, tol: number): Visitor | null { const v = new Vector3(); let best: Visitor | null = null, bd = tol; for (const p of this.game.visitors.list) { if (p.hidden) continue; v.set(p.x, p.y + 1, p.z).project(this.rig.camera); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) * 0.5 * this.w - px, (1 - v.y) * 0.5 * this.h - py); if (d < bd) { bd = d; best = p; } } return best; }
  /** Screen position of a world point, or null when off screen. */
  project(x: number, y: number, z: number): { x: number; y: number } | null { const v = new Vector3(x, y, z).project(this.rig.camera); return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : { x: (v.x + 1) * 0.5 * this.w, y: (1 - v.y) * 0.5 * this.h }; }

  // ---- frame ------------------------------------------------------------------------------------------------------
  render(dt: number, simDt: number): void {
    const g = this.game, t0 = performance.now(); this.frame++; this.t += dt; this.rig.update(dt); const f = this.rig.focus, cam = this.rig.camera, dist = this.rig.dist;
    for (const r of this.rises) { r.t += dt; this.batches.move(r.id, this.riseMatrix(r)); } if (this.rises.some((r) => r.t >= 1.3)) { this.rises = this.rises.filter((r) => { if (r.t < 1.3) return true; this.batches.move(r.id, r.base); return false; }); } if (this.rises.length) this.atmosphere.shadowsDirty = true;
    this.syncScene(); this.environs.updateTrain(simDt); this.hour = this.permanentNight ? 23.2 : g.clock.visualHour; this.atmosphere.update(this.hour, g.weather, dt, this.t, f, dist, this.reducedFlash);
    G.uFocus.value.copy(f); G.uCamDist.value = dist; G.uNear.value = clamp((78 - dist) / 22, 0, 1); cam.getWorldDirection(G.uCamDir.value);
    const moving: WorldLight[] = this.environs.trainLights(); this.surge = Math.max(0, this.surge - dt / 14); this.portals.set(0, 1 + Math.sin(this.t * 0.9) * 0.04 + this.surge * (0.9 + 0.3 * Math.sin(this.t * 5)));
    this.activations = this.activations.filter((a) => { a.t += dt; const k = clamp((a.t - 1.4) / 5.6, 0, 1), flick = k < 0.45 && a.t > 1.4 ? (Math.sin(a.t * 37) * Math.sin(a.t * 23) > -0.2 ? 1 : 0.25) : 1, burst = Math.exp(-(((a.t - 7.2) / 0.55) ** 2)) * 2.2, p = k * k * flick + burst; this.portals.set(a.id, p); for (const l of a.lights) moving.push({ ...l, power: l.power * p }); if (a.t > 9.5) { this.portals.set(a.id, 1); this.dirtyEntities = true; return false; } return true; });
    this.lightAcc++; this.field.setMoving(moving); if (this.lightAcc >= QUALITY[this.quality].lightEvery || this.field.dirty) { this.lightAcc = 0; this.field.render(this.renderer, this.hour, this.t); }
    if (this.frame % 30 === 1) this.onShift = this.crew.flatMap((c) => { const b = g.economy.businesses.get(c.biz); return b && !isOpen(b.stats.hours, g.clock.hour) ? [] : c.actors; });
    const n = this.people.update(g.visitors.list, this.onShift, g.alpha, g.paused ? 0 : dt * g.speed, this.t, f, Math.min(420, dist * 1.5 + 70)); this.rain.update(g.weather.rain, dist); this.people.setDistance(dist, this.quality === 'low' ? 70 : this.quality === 'medium' ? 110 : 165); this.batches.cull(cam); this.environs.cull(cam);
    this.shadowClock += dt; if (this.renderer.shadowMap.enabled && (this.atmosphere.shadowsDirty || this.shadowClock > 0.12)) { this.renderer.shadowMap.needsUpdate = true; this.atmosphere.shadowsDirty = false; this.shadowClock = 0; }
    this.renderer.info.reset(); this.reflection.render(this.renderer, this.scene, cam); this.composer.render(dt); const i = this.renderer.info.render, ms = performance.now() - t0, s = this.stats; s.calls = i.calls; s.triangles = i.triangles; s.lights = this.field.count; s.people = n; s.ms = s.ms ? s.ms * 0.9 + ms * 0.1 : ms; if (dt > 0) s.fps = s.fps ? s.fps * 0.94 + (0.06 / dt) : 1 / dt;
  }

  // ---- thumbnails -------------------------------------------------------------------------------------------------
  /** Renders a catalog image of a model with studio lighting. */
  thumbnail(defId: string, w = 256, h = 192): string {
    const r = this.renderer, m = getModel(defId, 1), sc = new Scene(); sc.environment = this.scene.environment; sc.environmentIntensity = 1.2; const key = new DirectionalLight(0xffe2c0, 1.7), rim = new DirectionalLight(0x7fc4ff, 1.5); key.position.set(-3, 5, 6); rim.position.set(5, 4, -5); sc.add(key, rim, new AmbientLight(0x4a5870, 1.2)); for (const [g, mat] of [[m.opaque, this.mats.opaque], [m.glass, this.mats.glass], [m.signs, this.mats.signs]] as const) if (g) sc.add(new Mesh(g, mat));
    const b = m.bounds, c = b.getCenter(new Vector3()), cam = new PerspectiveCamera(20, w / h, 0.1, 600), dir = new Vector3(-0.62, 0.52, 0.9).normalize(); cam.position.copy(c).addScaledVector(dir, 100); cam.lookAt(c); cam.updateMatrixWorld(); const inv = new Quaternion().copy(cam.quaternion).invert(); let ex = 0, ey = 0; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const p = new Vector3(x, y, z).sub(c).applyQuaternion(inv); ex = Math.max(ex, Math.abs(p.x)); ey = Math.max(ey, Math.abs(p.y)); }
    const half = Math.max(ey, ex / (w / h)) * 1.06, o = new OrthographicCamera(-half * w / h, half * w / h, half, -half, 0.1, 400); o.position.copy(cam.position); o.quaternion.copy(cam.quaternion); o.updateMatrixWorld();
    const S = 2, rt = new WebGLRenderTarget(w * S, h * S, { type: HalfFloatType, samples: 4 }), hold = { studio: G.uStudio.value, night: G.uNight.value, wet: G.uWet.value, rain: G.uRain.value, flash: G.uFlash.value }; G.uStudio.value = 1; G.uNight.value = 1; G.uWet.value = 0; G.uRain.value = 0; G.uFlash.value = 0;
    const old = r.getRenderTarget(), cc = r.getClearColor(new Color()), ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(sc, o); const buf = new Uint16Array(w * S * h * S * 4); r.readRenderTargetPixels(rt, 0, 0, w * S, h * S, buf); r.setRenderTarget(old); r.setClearColor(cc, ca); rt.dispose(); G.uStudio.value = hold.studio; G.uNight.value = hold.night; G.uWet.value = hold.wet; G.uRain.value = hold.rain; G.uFlash.value = hold.flash;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d')!, img = cx.createImageData(w, h), half2 = (q: number): number => { const e = (q >> 10) & 31, fr = q & 1023; return (q & 32768 ? -1 : 1) * (e === 0 ? fr * 2 ** -24 : e === 31 ? 65504 : 2 ** (e - 15) * (1 + fr / 1024)); }, tone = (v: number): number => { const x = v * 0.9, y = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); return y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = [0, 0, 0, 0]; for (let j = 0; j < S; j++) for (let i2 = 0; i2 < S; i2++) { const k = (((h - 1 - y) * S + j) * w * S + x * S + i2) * 4; for (let q = 0; q < 4; q++) s[q]! += Math.min(8, half2(buf[k + q]!)) / (S * S); } const k = (y * w + x) * 4, a = clamp(s[3]!, 0, 1); for (let q = 0; q < 3; q++) img.data[k + q] = tone(s[q]! / Math.max(a, 0.001)) * 255; img.data[k + 3] = a * 255; }
    cx.putImageData(img, 0, 0); return cv.toDataURL('image/webp', 0.86);
  }
}
