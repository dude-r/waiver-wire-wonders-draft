import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three';
import { G } from './shared';

/** Mirrors the scene about street level into a mipmapped HDR target that the ground shader blurs by wetness. */
export class StreetReflection {
  readonly target = new WebGLRenderTarget(8, 8, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private cam = new PerspectiveCamera(); private tm: Matrix4; enabled = true; scale = 0.5;
  constructor(matrix: Matrix4) { this.tm = matrix; this.cam.layers.set(0); G.uReflMap.value = this.target.texture; }
  resize(w: number, h: number): void { this.target.setSize(Math.max(8, Math.round(w * this.scale)), Math.max(8, Math.round(h * this.scale))); }
  render(r: WebGLRenderer, scene: Scene, cam: PerspectiveCamera): void {
    G.uReflOn.value = this.enabled ? 1 : 0; if (!this.enabled) return;
    const m = this.cam, p = new Vector3().setFromMatrixPosition(cam.matrixWorld), dir = new Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    m.position.set(p.x, -p.y, p.z); m.up.set(up.x, -up.y, up.z); m.lookAt(p.x + dir.x, -p.y - dir.y, p.z + dir.z);
    m.projectionMatrix.copy(cam.projectionMatrix); m.updateMatrixWorld(true); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // Oblique near plane: clip everything below the street.
    const plane = new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3(0, 0.02, 0)).applyMatrix4(m.matrixWorldInverse), c = new Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = m.projectionMatrix.elements, q = new Vector4((Math.sign(c.x) + e[8]!) / e[0]!, (Math.sign(c.y) + e[9]!) / e[5]!, -1, (1 + e[10]!) / e[14]!);
    c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.target); r.clear(); r.render(scene, m); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh;
  }
}
