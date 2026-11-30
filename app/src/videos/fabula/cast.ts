// The fable's cast: one fox, drawn as a flat lit card in the 3D vineyard (engine Pool/Actor/Fx machinery from the
// bridge short). The fox is a yaw-only billboard, always in profile facing screen-right (mirrored when she walks
// left); her pose is a pure function of the narration time. Dust and leaf cards carry the impacts.
import * as THREE from "three";
import { Pen, fxPuff, fxStars } from "./toon";
import { foxSide, FoxPose } from "./fox";
import {
  FPS, SHOTS, LEAPS, anyLeap, crouchAt, GRAZE, COLLAPSE, WALK_AWAY_T0, STAND, spotAt, clamp01, smooth, V3,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; size?: [number, number, number] };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 2.6 ? [1800, 3000, 3.0] : d < 6 ? [1080, 1800, 1.8] : d < 14 ? [480, 800, 0.8] : [240, 400, 0.4];

const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo) => {
  const sx = SUN.dot(cam.right), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

// ---------------- contact blobs ----------------
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.92 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.86 * sc, h: 0.5 * sc, flat: true, rot });
};
const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, "#ffffff", 0.08)); lg.addColorStop(0.55, mix(col, "#ffffff", 0.3)); lg.addColorStop(1, mix(col, "#ffffff", 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(34, 205); g.bezierCurveTo(30, 120, 42, 50, 64, 30); g.bezierCurveTo(86, 50, 98, 120, 94, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 36, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};
const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, "#ffffff", k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};

/** a falling grape leaf (green, 3 lobes) on a 200 x 200 canvas; t 0..1 */
const fxLeaf = (p: Pen, t: number, kind: number) => {
  const sway = Math.sin(t * 9 + kind * 2) * 26, x = 100 + sway, y = 24 + t * 150;
  const c = kind % 2 ? "#5d9c3c" : "#4c8a34";
  p.poly([[x, y - 22], [x + 30, y - 6], [x + 16, y + 18], [x - 6, y + 26], [x - 26, y + 4], [x - 24, y - 18]], c, 6);
  p.stroke([[x, y - 20], [x + 2, y + 12]], 3, "#2d5a22");
};

// ---------------- the fox's performance ----------------
type Shot = { x: number; y: number; z: number; pose: FoxPose };
const roundPose = (p: FoxPose): FoxPose => ({
  hip: Math.round((p.hip ?? 640) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});

/** the whole performance: position + drawing parameters at narration time t */
export const foxAt = (t: number): Shot => {
  const S = STAND[0], Z = STAND[2];
  // ---- walk in (0 - 3.35 s), from the left edge of the vineyard to the pergola
  if (t < 3.15) {
    const u = smooth(t / 3.15);
    const x = -2.2 + (S + 2.2) * u, z = 1.5 - (1.5 - Z) * u;
    const ph = ((x + 2.2) / 0.62) % 1;
    return { x, y: 0, z: Z, pose: roundPose({ legs: "walk", phase: ph, expr: u < 0.35 ? "neutral" : "curious", headTilt: 8, lean: 3, tail: 6 + 5 * Math.sin(t * 5.2), hip: 640 + Math.sin(t * 12) * 3 }) };
  }
  // ---- the four leaps
  const L = anyLeap(t);
  if (L) {
    const y = L.h * L.hf;
    const x = L.x0 + (L.x1 - L.x0) * smooth(clamp01(L.tt / (L.up + L.down)));
    const up = L.f < 0.5 ? smooth(L.f * 2) : 1;
    const falling = L.f < 0.35;
    return {
      x, y, z: Z,
      pose: roundPose({ hip: 640, lean: falling ? 4 : 18 + 8 * Math.sin(Math.PI * L.f), headTilt: falling ? 8 : 20, legs: falling ? "splay" : "tuck",
        arm: falling ? "shrug" : "reach", armK: falling ? 0 : up, expr: falling ? "shock" : "strain",
        tail: falling ? 18 : -6 + 8 * Math.sin(Math.PI * L.f), earBack: 0.25 }),
    };
  }
  // ---- crouch before each leap / landing squash after it
  const cr = crouchAt(t);
  if (cr > 0.02) {
    return { x: spotAt(t), y: 0, z: Z, pose: roundPose({ hip: 640 + 122 * cr, lean: 14 * cr, headTilt: 28, legs: "crouch", arm: "back", expr: "determined", tail: -14, earBack: 0.2 }) };
  }
  let sq = 0;
  for (const j of LEAPS) {
    const tl = j.t0 + j.up + j.down, u = (t - tl) / 0.3;
    if (u > 0 && u < 1) sq = Math.max(sq, (1 - u) ** 1.5);
  }
  if (sq > 0.02) return { x: spotAt(t), y: 0, z: Z, pose: roundPose({ hip: 640 + 52 * sq, squash: 0.7 * sq, lean: 4, headTilt: 10, legs: "crouch", expr: "shock", tail: 8 }) };
  // ---- collapsed, panting (18.82 - 21.5)
  if (t >= COLLAPSE && t < 21.5) {
    const u = clamp01((t - COLLAPSE) / 0.35);
    return { x: spotAt(t), y: 0, z: Z, pose: roundPose({ hip: 806 - 14 * u, lean: 10, headTilt: -34, legs: "sit", arm: "down", expr: "pant", tongue: true,
      pant: 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 7.4)), earBack: 0.85, tail: -34 }) };
  }
  // ---- gets up slowly (21.5 - 22.8)
  if (t >= 21.5 && t < 22.8) {
    const u = smooth((t - 21.5) / 1.3);
    return { x: spotAt(t), y: 0, z: Z, pose: roundPose({ hip: 800 - 160 * u, lean: 10 - 16 * u, headTilt: -34 + 48 * u, legs: u < 0.72 ? "sit" : "stand",
      arm: "down", expr: u < 0.5 ? "pant" : "neutral", tongue: u < 0.3, pant: 0.6 * (1 - u), earBack: 0.5 * (1 - u), tail: -30 + 40 * u }) };
  }
  // ---- looking up at the grapes, then the disdain (22.8 - 28.2)
  if (t < WALK_AWAY_T0) {
    const smug = clamp01((t - 24.0) / 1.2);
    return { x: spotAt(t), y: 0, z: Z, pose: roundPose({ hip: 640 + Math.sin(t * 2.1) * 2, lean: -6 * smug, headTilt: 16 + 12 * smug,
      legs: "stand", arm: smug > 0.5 ? "hip" : "down", expr: smug > 0.35 ? "disdain" : "neutral", tail: 10 + 26 * smug, earBack: 0.12 }) };
  }
  // ---- the exit: chin up, chest out, a strut (28.2 - 31.6)
  if (t < 31.62) {
    const u = (t - WALK_AWAY_T0) / (31.62 - WALK_AWAY_T0);
    const x0 = spotAt(WALK_AWAY_T0), x = x0 + 2.05 * smooth(u), ph = ((x - x0) / 0.55) % 1;
    return { x, y: 0, z: Z, pose: roundPose({ legs: "walk", phase: ph, lean: -6, headTilt: 20, arm: "hip", expr: "smug", tail: 40, hip: 640 + Math.abs(Math.sin(ph * Math.PI * 2)) * 6 }) };
  }
  return { x: S, y: 0, z: Z, pose: roundPose({ expr: "neutral" }) };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);
  if (!s.fox) return out;
  const st = foxAt(t);
  const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 1.1, st.z));
  const [w, h, k] = tier(d);
  const pose = st.pose, key = JSON.stringify(pose);
  out.places.push({ key, x: st.x, y: st.y, z: st.z, draw: (p) => foxSide(p, { ...pose, light: light2D(cam) }), size: [w, h, k] });
  // contact shadow: full under her feet, tiny while airborne
  const air = Math.min(1, st.y / 0.5);
  blob(out, st.x, 0, st.z, 1, 1 - 0.55 * air);
  // landing dust
  for (const j of LEAPS) {
    const tl = j.t0 + j.up + j.down, u = (t - tl) / 0.42;
    if (u >= 0 && u < 1) {
      const pu = q(u, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, pu), x: st.x + 0.1, y: 0.1, z: st.z + 0.12, w: 1.1 + u * 0.8, h: 1.1 + u * 0.8, soft: false });
    }
  }
  // leaves knocked off the bunch as her paws brush it
  if (t >= GRAZE - 0.1 && t < GRAZE + 1.6) {
    for (let i = 0; i < 4; i++) {
      const u = (t - GRAZE - i * 0.12) / 1.5;
      if (u <= 0 || u >= 1) continue;
      const pu = q(u, 30);
      out.fx.push({ key: `leaf${i % 2}|${pu}`, cw: 200, ch: 200, draw: (p) => fxLeaf(p, pu, i), x: 1.28 + (i - 1.5) * 0.1, y: 2.2 - i * 0.03, z: -0.3 + (i - 1.5) * 0.06, w: 0.16, h: 0.16 });
    }
  }
  // a little dizzy-star beat while she is on the ground after the first fall (11.6-12.6): did not reach
  if (id === 5 && t > 11.55 && t < 12.6) {
    const u = q((t - 11.55) / 1.05, 30);
    out.fx.push({ key: `stars${u}`, cw: 420, ch: 210, draw: (p) => fxStars(p, u), x: st.x + 0.35, y: 1.95, z: st.z, w: 0.55, h: 0.28 });
  }
  return out;
};
export { FPS };
