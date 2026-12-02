// The fable's cast: a fox and a cat, both flat lit cards in the 3D vineyard (engine Pool/Actor/Fx machinery from
// the bridge short). The fox is a yaw-only billboard, always in profile facing screen-right; the cat walks in
// facing right and then turns (mirrored) to face her, and stays mirrored up on the limb looking down.
// The dogs are never on screen: they live in the sound and in the two animals' bodies.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { foxSide, FoxPose } from "./fox";
import { catSide, CatPose } from "./cat";
import {
  FPS, SHOTS, STAND, PERCH, CAT_STAND, WALK_IN,
  CAT_LEAP_T0, CAT_LEAP_UP, CAT_LEAP_DOWN, CAT_LAND, CAT_X0, CAT_X1, clamp01, smooth,
} from "./story";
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

const hh2 = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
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

// ---------------- the fox's performance ----------------
type Shot = { x: number; y: number; z: number; pose: FoxPose };
const roundPose = (p: FoxPose): FoxPose => ({
  hip: Math.round((p.hip ?? 640) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);

/** the whole fox performance: position + drawing parameters at narration time t */
export const foxAt = (t: number): Shot => {
  const X = STAND[0], Z = STAND[2];
  // ---- walk in from the left, along the path (0 - 3.0 s)
  if (t < WALK_IN) {
    const u = smooth(t / WALK_IN);
    const x = -2.35 + (X + 2.35) * u, z = 1.75 - (1.75 - Z) * u;
    const ph = ((x + 2.35) / 0.62) % 1;
    return { x, y: 0, z, pose: roundPose({ legs: "walk", phase: ph, expr: u < 0.5 ? "neutral" : "smug", headTilt: u < 0.5 ? 4 : 14, lean: 3, tail: 8 + 5 * Math.sin(t * 5.2), hip: 640 + Math.sin(t * 12) * 3 }) };
  }
  // ---- she boasts: "yo sé mil trucos" / "¿y tú?" (3.0 - 7.4)
  if (t < 7.4) {
    const w = Math.sin((t - 3.0) * 3.4);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: t < 5.8 ? "smug" : "happy", headTilt: 22, lean: -3, arm: t < 5.8 ? "wave" : "reach", armK: 0.9, tail: 24 + 8 * w, legs: "stand", hip: 640 + Math.sin(t * 2.2) * 4, blink: blinkAt(t, 3.1) }) };
  }
  // ---- the cat answers, she listens (7.4 - 9.6)
  if (t < 9.6) {
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "neutral", headTilt: 16, lean: 2, arm: "hip", tail: 14, blink: blinkAt(t, 2.4) }) };
  }
  // ---- the cat points up the tree (9.6 - 11.6)
  if (t < 11.6) {
    const u = smooth((t - 9.6) / 0.8);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "smug", headTilt: 16 + 14 * u, lean: -2, arm: "hip", tail: 18 }) };
  }
  // ---- she laughs in his face (11.6 - 13.1)
  if (t < 13.1) {
    const b = Math.sin((t - 11.6) * 13);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "happy", headTilt: 20, lean: -8, arm: "hip", tail: 30 + 10 * b, hip: 640 + Math.abs(b) * 8, legs: "stand", squash: Math.abs(b) * 0.12 }) };
  }
  // ---- the barks: she freezes, ears back, eyes wide (13.1 - 16.3)
  if (t < 16.3) {
    const look = t < 14.4 ? -0.9 : t < 15.4 ? 0.9 : 0;
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "shock", headTilt: 6, lean: -4, arm: "back", tail: -14, earBack: 0.45, look, hip: 640 - Math.abs(Math.sin(t * 7)) * 6 }) };
  }
  // ---- the cat is gone: she looks up at the limb (16.3 - 20.1)
  if (t < 20.1) {
    const u = smooth((t - 16.3) / 0.7);
    const look = t > 18.6 ? 0.5 : -0.2;
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "shock", headTilt: 8 + 26 * u, lean: -6, arm: "reach", armK: 0.6, tail: -10, earBack: 0.3, look, blink: 0 }) };
  }
  // ---- she hesitates: ¿corro? ¿me escondo? (20.1 - 24.0)
  if (t < 24.0) {
    const look = t < 21.3 ? -1 : t < 22.6 ? 1 : -0.4;
    const sw = Math.sin((t - 20.1) * 5.5);
    return { x: X + sw * 0.1, y: 0, z: Z, pose: roundPose({ expr: "strain", headTilt: 18, lean: 4 * sw, arm: "reach", armK: 0.4 + 0.3 * Math.abs(sw), tail: 8 + 12 * sw, earBack: 0.2, look, hip: 640 + Math.abs(sw) * 10 }) };
  }
  // ---- "mil trucos y ninguno a tiempo": she spins in place (24.0 - 26.9)
  if (t < 26.9) {
    const sw = Math.sin((t - 24.0) * 8.5);
    const look = sw > 0 ? 0.9 : -0.9;
    return { x: X + sw * 0.16, y: 0, z: Z, pose: roundPose({ expr: "strain", headTilt: 10, lean: 6 * sw, arm: "reach", armK: 0.5 + 0.4 * Math.abs(sw), legs: Math.abs(sw) > 0.5 ? "crouch" : "stand", tail: 20 * sw, earBack: 0.35, look, pant: 0.4, hip: 640 + Math.abs(sw) * 14 }) };
  }
  // ---- "ya era tarde": frozen, tail down (26.9 - 29.9)
  if (t < 29.9) {
    const u = smooth((t - 26.9) / 0.8);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "sad", headTilt: 4 - 6 * u, lean: 2, arm: "down", tail: -22, earBack: 0.4, squash: 0.1 * u, hip: 640 - 20 * u, blink: 0 }) };
  }
  // ---- she looks up at the cat on the limb (29.9 - end)
  const u2 = smooth((t - 29.9) / 1.0);
  return { x: X, y: 0, z: Z, pose: roundPose({ expr: "sad", headTilt: -2 + 30 * u2, lean: 0, arm: "down", tail: -16, earBack: 0.3, hip: 620, blink: blinkAt(t, 3.4) }) };
};

// ---------------- the cat's performance ----------------
type CatShot = { x: number; y: number; z: number; pose: CatPose; mirror: boolean };
const roundCat = (p: CatPose): CatPose => ({
  hip: Math.round((p.hip ?? 660) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});

export const catAt = (t: number): CatShot => {
  // ---- walk in beside the fox (0 - 3.0): facing screen-right, not mirrored
  if (t < WALK_IN) {
    const u = smooth(t / WALK_IN);
    const x = -1.45 + (CAT_STAND[0] + 1.45) * u, z = 1.85 - (1.85 - CAT_STAND[2]) * u;
    const ph = ((x + 1.45) / 0.44) % 1;
    return { x, y: 0, z, mirror: false, pose: roundCat({ legs: "walk", phase: ph, expr: "neutral", headTilt: 6, lean: 2, tail: 16 + 6 * Math.sin(t * 6), hip: 660 + Math.sin(t * 14) * 4 }) };
  }
  // ---- he listens, one ear up (3.0 - 7.4): he has turned to face her
  if (t < 7.4) {
    return { x: CAT_STAND[0], y: 0, z: CAT_STAND[2], mirror: true, pose: roundCat({ expr: "neutral", headTilt: 12, lean: -2, arm: "hip", tail: 20 + 6 * Math.sin(t * 2.6), blink: blinkAt(t, 2.7) }) };
  }
  // ---- "solo uno" (7.4 - 9.6)
  if (t < 9.6) {
    const u = smooth((t - 7.4) / 0.5);
    return { x: CAT_STAND[0], y: 0, z: CAT_STAND[2], mirror: true, pose: roundCat({ expr: t > 8.2 ? "happy" : "neutral", headTilt: 12 - 8 * u, lean: -2, arm: "wave", armK: 0.5, tail: 24, blink: 0 }) };
  }
  // ---- "subirme a un árbol": he looks up the trunk (9.6 - 11.6)
  if (t < 11.6) {
    const u = smooth((t - 9.6) / 0.7);
    return { x: CAT_STAND[0], y: 0, z: CAT_STAND[2], mirror: true, pose: roundCat({ expr: "curious", headTilt: 4 + 38 * u, lean: 4, arm: "hip", tail: 18, earBack: 0 }) };
  }
  // ---- the fox laughs, he does not (11.6 - 13.1)
  if (t < 13.1) {
    return { x: CAT_STAND[0], y: 0, z: CAT_STAND[2], mirror: true, pose: roundCat({ expr: "smug", headTilt: 40, lean: 0, arm: "hip", tail: 30 + 8 * Math.sin(t * 3), blink: blinkAt(t, 2.1) }) };
  }
  // ---- the barks: he is already set to run (13.1 - 16.6)
  if (t < CAT_LEAP_T0) {
    const u = smooth((t - 13.1) / (CAT_LEAP_T0 - 13.1));
    return { x: CAT_STAND[0], y: 0, z: CAT_STAND[2], mirror: true, pose: roundCat({ expr: "determined", headTilt: 4, lean: 6, arm: "back", legs: u > 0.35 ? "crouch" : "stand", tail: -16, earBack: 0.4, hip: 660 + 40 * u }) };
  }
  // ---- the leap: a smooth rise to the limb, a smooth settle on it (16.6 - 18.7)
  if (t < CAT_LAND) {
    const tt = t - CAT_LEAP_T0, rise = tt <= CAT_LEAP_UP;
    const hf = rise ? Math.sin((Math.PI / 2) * (tt / CAT_LEAP_UP)) : Math.cos((Math.PI / 2) * ((tt - CAT_LEAP_UP) / CAT_LEAP_DOWN));
    const k = Math.max(0, hf);
    const x = CAT_X0 + (CAT_X1 - CAT_X0) * Math.min(1, (tt / (CAT_LEAP_UP + CAT_LEAP_DOWN)) * 1.15);
    return { x, y: PERCH[1] * k, z: CAT_STAND[2] + (PERCH[2] - CAT_STAND[2]) * k, mirror: true,
      pose: roundCat({ expr: "determined", legs: rise ? "splay" : "tuck", arm: "reach", armK: 0.9, headTilt: 34, tail: rise ? 24 : -16, earBack: 0.3, hip: 660 }) };
  }
  // ---- landing squash on the limb (18.7 - 20.1)
  if (t < 20.1) {
    const u = clamp01((t - CAT_LAND) / 0.34);
    return { x: PERCH[0], y: PERCH[1], z: PERCH[2], mirror: true, pose: roundCat({ expr: "happy", legs: "crouch", squash: 0.7 * (1 - u), headTilt: 18, tail: 22, hip: 660 + 40 * (1 - u) }) };
  }
  // ---- perched on the limb, still, looking down at her (20.1 - end)
  const look = t > 29.6 ? 0.2 : 0.7;
  return { x: PERCH[0], y: PERCH[1], z: PERCH[2], mirror: true,
    pose: roundCat({ expr: t > 29.6 ? "smug" : "neutral", legs: "sit", headTilt: -26, lean: -2, arm: "hip", tail: 30 + 10 * Math.sin(t * 1.5), look, blink: blinkAt(t, 3.2, 0.5), earBack: 0.05 }) };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  // ---- the fox
  if (s.fox) {
    const st = foxAt(t);
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 1.1, st.z));
    const [w, h, k] = tier(d);
    const pose = st.pose, key = "fox|" + JSON.stringify(pose);
    out.places.push({ key, x: st.x, y: st.y, z: st.z, draw: (pen) => foxSide(pen, { ...pose, light: light2D(cam) }), size: [w, h, k] });
    blob(out, st.x, 0, st.z, 1, 1);
  }

  // ---- the cat: a smaller card, 0.55 of the fox's world scale (a metre tall)
  if (s.cat) {
    const st = catAt(t);
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 0.55, st.z));
    const [w, h, k] = tier(d);
    // mirrored card: a head tilt / eye look authored in screen terms has to flip with it
    const p0 = st.pose;
    const pose = st.mirror
      ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) }
      : p0;
    const key = "cat|" + JSON.stringify(pose);
    out.places.push({ key, x: st.x, y: st.y, z: st.z, mirror: st.mirror, scale: 0.55, draw: (pen) => catSide(pen, { ...pose, light: light2D(cam) }), size: [w, h, k] });
    // on the ground he casts the same contact shadow; on the limb it sits under his paws
    if (st.y < 0.4) blob(out, st.x, 0, st.z, 0.6, 1);
    else out.fx.push({ key: `blob|contact|catsit`, cw: 128, ch: 128, draw: (p) => fxContact(p, hexOf(CONTACT[LNAME], 1)), x: st.x, y: st.y + 0.02, z: st.z, w: 0.5, h: 0.28, flat: true, rot: 0 });
    // landing dust on the limb
    const lu = (t - CAT_LAND) / 0.34;
    if (lu >= 0 && lu < 1) {
      const pu = q(lu, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: st.x + 0.05, y: st.y + 0.02, z: st.z + 0.1, w: 0.5 + lu * 0.4, h: 0.5 + lu * 0.4, soft: false });
    }
  }
  return out;
};

export { FPS };
