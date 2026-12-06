// The cast of "El ratón que quiso ser gato": a proud grey tabby (cat.ts) and a young field mouse
// (mouse.ts), both flat lit cards in the 3D vineyard (Pool/Actor/Fx machinery from the bridge short).
// The cat is a yaw-only billboard facing screen-left (mirror); the mouse faces screen-right.
// Everything here is a pure function of the frame.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { catSide, CatPose } from "./cat";
import { mouseSide, MousePose, MouseKind } from "./mouse";
import {
  FPS, SHOTS, CAT, CAT_FROM, WALK, BURROW, MOUSE, STRUT, STRUT_T, RISE, RUN_IN,
  LEAP_T, LEAP_FROM, LEAP_TO, LEAP_H, clamp01, smooth, easeOut,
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

/** the burrow: a dark mouth in the soil with a rim of loose earth */
const burrowDraw = (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#3a2a22";
  g.beginPath(); g.ellipse(128, 128, 96, 54, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a1c16";
  g.beginPath(); g.ellipse(128, 132, 76, 38, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#7a5a3a"; g.lineWidth = 7;
  g.beginPath(); g.ellipse(128, 128, 96, 54, 0, 0, Math.PI * 2); g.stroke();
};

// ---------------- poses ----------------
type MouseShot = { x: number; y: number; z: number; pose: MousePose; mirror: boolean } | null;
const roundPose = (p: MousePose): MousePose => ({
  hip: Math.round((p.hip ?? 700) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
  prop: p.prop ?? null,
});
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);

/** the mouse: surfaces, adores the cat, apes him, and only sees the danger one beat too late */
export const mouseAt = (t: number): MouseShot => {
  // ---- still in the hole
  if (t < RISE[0]) return null;
  // ---- the head comes up out of the hole
  if (t < RISE[1]) {
    const u = smooth((t - RISE[0]) / (RISE[1] - RISE[0]));
    return { x: MOUSE[0], y: -0.20 * (1 - u), z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: -4, headTilt: 6 - 20 * u, arm: "hip", expr: "curious", tail: 6, blink: 0 }) };
  }
  // ---- up: he cranes at the cat walking by (1.30 - 4.06)
  if (t < 4.06) {
    const u = smooth((t - RISE[1]) / 0.7);
    return { x: MOUSE[0], y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: 2, headTilt: -10 + 8 * u, arm: "hip", expr: "curious",
        tail: 8 + 4 * Math.sin(t * 2.4), earBack: 0.06, blink: blinkAt(t, 2.8, 0.3) }) };
  }
  // ---- "cada tarde lo espiaba": leaning out, one eye on the cat (4.06 - 6.26)
  if (t < 6.26) {
    const u = smooth((t - 4.06) / 0.5);
    return { x: MOUSE[0] + 0.03 * u, y: 0, z: MOUSE[2] - 0.02 * u, mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: 8 * u, headTilt: 22 + 4 * u, arm: "hip", expr: "curious",
        tail: 14, earBack: 0, look: 0.9, blink: 0 }) };
  }
  // ---- "cómo caminaba, cómo movía la cola": two steps to see him better (6.26 - 9.74)
  if (t < 9.74) {
    const u = smooth((t - 6.26) / 2.0);
    const ph = ((t - 6.26) * 1.6) % 1;
    return { x: MOUSE[0] + 0.03 + 0.06 * u, y: 0, z: MOUSE[2] - 0.02, mirror: false,
      pose: roundPose({ legs: u < 0.85 ? "walk" : "stand", phase: ph, hip: 700, lean: 6, headTilt: 20, arm: "hip",
        expr: "happy", tail: 12 + 3 * Math.sin(t * 2.2), look: 0.95, blink: blinkAt(t, 3.1) }) };
  }
  // ---- "«si yo fuera gato», se decía": dreaming, eyes half shut (9.74 - 12.24)
  if (t < 12.24) {
    const u = smooth((t - 9.74) / 0.6);
    return { x: MOUSE[0] + 0.09, y: 0, z: MOUSE[2] - 0.02, mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: -2 - 3 * u, headTilt: 14 + 6 * u, arm: "hip", expr: "happy",
        tail: 18 + 4 * Math.sin(t * 1.8), look: 0.4, blink: 0.55 + 0.35 * u }) };
  }
  // ---- "«nadie se atrevería conmigo»": chin up, paws on hips (12.24 - 14.95)
  if (t < STRUT_T[0]) {
    const u = smooth((t - 12.24) / 0.55);
    return { x: MOUSE[0] + 0.09 - 0.12 * u, y: 0, z: MOUSE[2] - 0.02, mirror: false,
      pose: roundPose({ legs: "stand", hip: 706, lean: -4, headTilt: 10 - 26 * u, arm: "hip", armK: 0.9,
        expr: "determined", tail: 22 + 10 * u, earBack: 0, look: 0, blink: 0 }) };
  }
  // ---- the promenade: a stiff, dignified cat-walk (14.95 - 19.30)
  if (t < STRUT_T[1]) {
    const u = (t - STRUT_T[0]) / (STRUT_T[1] - STRUT_T[0]);
    const x = STRUT[0] + (MOUSE[0] + 0.12 - STRUT[0]) * u;
    const ph = ((x - STRUT[0]) / 0.14) % 1;
    const lift = t >= 18.30 ? smooth((t - 18.30) / 0.5) : 0;
    return { x, y: 0, z: STRUT[2], mirror: false,
      pose: roundPose({ legs: "walk", phase: ph, hip: 706, lean: 1, headTilt: -16, arm: "hip", armK: 0.95,
        expr: "smug", tail: 26 + 20 * lift, earBack: 0, look: 0, blink: 0 }) };
  }
  // ---- "se sintió el rey del viñedo": planted, chest out (19.30 - 22.90)
  if (t < 22.90) {
    const u = smooth((t - 19.30) / 0.5);
    const sway = Math.sin((t - 19.3) * 1.7) * 0.5;
    return { x: MOUSE[0] + 0.12, y: 0, z: STRUT[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 710, lean: -5 - 2 * u, headTilt: -22 + 2 * sway, arm: "hip", armK: 1,
        expr: "smug", tail: 46 + 3 * sway, earBack: 0, look: 0.2 * sway, blink: blinkAt(t, 3.4, 0.6) }) };
  }
  // ---- the cat is behind him and he has not noticed (22.90 - 27.70)
  if (t < LEAP_T[0]) {
    const sway = Math.sin((t - 22.9) * 1.4);
    return { x: MOUSE[0] + 0.12, y: 0, z: STRUT[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 710, lean: -7, headTilt: -24 + 2 * sway, arm: "hip", armK: 1,
        expr: "smug", tail: 48 + 4 * sway, earBack: 0, look: 0.3, blink: 0.15 }) };
  }
  // ---- he hears the grass bend: ears back, all of it too late (27.70 - 29.45)
  if (t < RUN_IN[0]) {
    const u = smooth((t - 27.70) / 0.35);
    const flinch = smooth((t - 28.30) / 0.22);
    return { x: MOUSE[0] + 0.12 - 0.04 * flinch, y: 0.04 * flinch, z: STRUT[2], mirror: false,
      pose: roundPose({ legs: flinch > 0.4 ? "crouch" : "stand", hip: 710 - 60 * flinch, lean: -7 + 16 * u + 8 * flinch,
        headTilt: -24 + 26 * u, arm: flinch > 0.4 ? "up" : "hip", armK: 0.9, expr: "shock",
        tail: 48 - 30 * u, earBack: 0.55 + 0.4 * u, squash: 0.1 * flinch, blink: 0, tongue: true }) };
  }
  // ---- "y el ratón volvió a su agujero": the dash (29.45 - 30.95)
  if (t < RUN_IN[1]) {
    const u = smooth((t - RUN_IN[0]) / (RUN_IN[1] - RUN_IN[0]));
    const x = MOUSE[0] + 0.08 + (BURROW[0] - (MOUSE[0] + 0.08)) * u;
    const z = STRUT[2] + (BURROW[2] - STRUT[2]) * u;
    return { x, y: -0.22 * Math.max(0, (u - 0.66) / 0.34), z, mirror: true,
      pose: roundPose({ legs: "run", phase: (t * 9) % 1, hip: 690, lean: 16, headTilt: 6, arm: "reach", armK: 0.9,
        expr: "strain", tail: -10, earBack: 0.6, squash: 0.06 }) };
  }
  return null;
};

/** the cat: strolls his row, sits to watch the ape, drops into the grass, and misses */
type CatShot = { x: number; y: number; z: number; pose: CatPose; mirror: boolean };
const roundCat = (p: CatPose): CatPose => ({
  hip: Math.round((p.hip ?? 660) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: q(p.blink ?? 0, 4), look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});
/** the lazy wave of a tail that owns the place */
const tailWave = (t: number, amp = 12, rate = 1.9) => {
  const slow = Math.sin((t - 5.0) * rate) * amp * smooth((t - 5.0) / 1.2);
  const flick = amp * Math.exp(-((t - 20.35) ** 2) / 0.02) * Math.cos((t - 20.35) * 24);
  return 8 + slow + flick;
};

export const catAt = (t: number): CatShot => {
  // ---- walking in from the right along the row (0.10 - 2.55)
  if (t < WALK[1]) {
    const u = smooth((t - WALK[0]) / (WALK[1] - WALK[0]));
    const x = CAT_FROM + (CAT[0] - CAT_FROM) * u, z = 0.62 + (CAT[2] - 0.62) * u;
    const ph = ((CAT_FROM - x) / 0.36) % 1;
    return { x, y: 0, z, mirror: true,
      pose: roundCat({ legs: "walk", phase: ph, hip: 646, lean: 3, headTilt: -8, arm: "down", expr: "smug",
        tail: 8 + 3 * Math.sin(t * 3), earBack: 0.05, blink: 0.15 }) };
  }
  // ---- he stops in the middle of his vineyard, chin up (2.55 - 5.0)
  if (t < 5.0) {
    const u = smooth((t - 2.55) / 0.7);
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "stand", hip: 646, lean: 3 - 3 * u, headTilt: -8 - 6 * u, arm: "hip", armK: 0.8,
        expr: "smug", tail: 10, blink: 0.2, earBack: 0.03 }) };
  }
  // ---- the tail lives its own life (5.0 - 9.74)
  if (t < 9.74) {
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "stand", hip: 646, lean: 0, headTilt: -14, arm: "hip", armK: 0.8,
        expr: "smug", tail: tailWave(t), blink: blinkAt(t, 3.4, 1.1), earBack: 0.03, look: 0.2 }) };
  }
  // ---- he notices the little ape: one ear, one brow (9.74 - 14.95)
  if (t < 14.95) {
    const u = smooth((t - 9.74) / 0.7);
    const step = smooth((t - 11.6) / 1.6);
    return { x: CAT[0] - 0.09 * step, y: 0, z: CAT[2] + 0.02 * step, mirror: true,
      pose: roundCat({ legs: step > 0.05 && step < 0.95 ? "walk" : "stand", phase: (t * 1.1) % 1, hip: 646,
        lean: 2, headTilt: -14 + 6 * u, arm: "hip", armK: 0.8, expr: "smug",
        tail: tailWave(t, 10, 1.5), blink: blinkAt(t, 4.1, 0.4), earBack: 0.02 + 0.12 * u, look: 0.75 }) };
  }
  // ---- he sits down to enjoy it (14.95 - 22.90)
  if (t < 22.90) {
    const sit = smooth((t - 14.95) / 0.9);
    const tilt = smooth((t - 20.3) / 0.6);
    return { x: CAT[0] - 0.09, y: 0, z: CAT[2] + 0.02, mirror: true,
      pose: roundCat({ legs: sit > 0.55 ? "sit" : "crouch", hip: 646 + 74 * sit, lean: 2 - 2 * sit,
        headTilt: -8 + 2 * sit - 6 * tilt, arm: "hip", armK: 0.85, expr: tilt > 0.5 ? "disdain" : "smug",
        tail: tailWave(t, 9, 1.3), blink: 0.35 + 0.25 * sit, earBack: 0.14, look: 0.8 }) };
  }
  // ---- "pero olvidó una cosa": down into the grass (22.90 - 27.85)
  if (t < LEAP_T[0]) {
    const drop = smooth((t - 22.90) / 0.9);
    const coil = smooth((t - 25.6) / 1.2);
    return { x: CAT[0] - 0.09 + 0.0 * drop, y: 0, z: CAT[2] + 0.02, mirror: true,
      pose: roundCat({ legs: "crouch", hip: 720 - 150 * drop - 40 * coil, lean: 2 + 17 * drop + 7 * coil,
        headTilt: -6 + 4 * drop, arm: drop > 0.4 ? "reach" : "hip", armK: 0.9, expr: "determined",
        tail: drop > 0.5 ? 6 + 14 * Math.sin((t - 22.9) * 9) : 10, blink: 0, earBack: 0.1 + 0.2 * coil,
        squash: 0.02 * drop, look: 0.9 }) };
  }
  // ---- the leap (27.85 - 29.02)
  if (t < LEAP_T[1]) {
    const u = (t - LEAP_T[0]) / (LEAP_T[1] - LEAP_T[0]);
    const x = LEAP_FROM[0] + (LEAP_TO[0] - LEAP_FROM[0]) * u;
    const z = LEAP_FROM[2] + (LEAP_TO[2] - LEAP_FROM[2]) * u;
    const y = 4 * LEAP_H * u * (1 - u);
    return { x, y, z, mirror: true,
      pose: roundCat({ legs: "splay", hip: 596, lean: 12, headTilt: -10, arm: "reach", armK: 1,
        expr: "determined", tail: -6, earBack: 0.3, squash: -0.05, blink: 0, look: 0.6 }) };
  }
  // ---- the landing, and the mouthful of dirt (29.02 - 31.6)
  if (t < 31.6) {
    const u = smooth((t - LEAP_T[1]) / 0.25);
    const shock = smooth((t - 29.5) / 0.4);
    return { x: LEAP_TO[0], y: 0, z: LEAP_TO[2], mirror: true,
      pose: roundCat({ legs: "crouch", hip: 560 + 40 * u, lean: 12, headTilt: -8 + 20 * u, arm: "reach", armK: 0.85,
        expr: shock > 0.4 ? "shock" : "strain", tail: 6, earBack: 0.5, squash: 0.14 * (1 - u), blink: 0.2,
        look: 0.5 }) };
  }
  // ---- alone: he sits up and looks at the hole (31.6 - end)
  const up = smooth((t - 31.6) / 1.0);
  const sad = smooth((t - 33.0) / 1.2);
  return { x: LEAP_TO[0], y: 0, z: LEAP_TO[2], mirror: true,
    pose: roundCat({ legs: up > 0.5 ? "sit" : "crouch", hip: 560 + 160 * up, lean: 12 - 12 * up,
      headTilt: 12 - 8 * up, arm: "hip", armK: 0.9, expr: sad > 0.4 ? "sad" : "shock",
      tail: 4 + 4 * up, earBack: 0.5 - 0.2 * up, blink: blinkAt(t, 3.6, 0.9), pant: 0.2 * sad, squash: 0.01 * Math.sin(t * 1.9) }) };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  const mouse = (st: MouseShot, kind: MouseKind, h: number, sz: number) => {
    if (!st) return;
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + h * 0.5, st.z));
    const [w, hh, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `${kind}|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror, scale: sz,
      draw: (pen) => mouseSide(pen, { ...pose, light: light2D(cam) }, kind), size: [w, hh, k] });
    if (st.y > -0.05) blob(out, st.x, 0, st.z, sz * 2.0, 1);
  };

  if (s.mouse) mouse(mouseAt(t), "field", 0.55, 0.22);

  if (s.cat) {
    const st = catAt(t);
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 0.55, st.z));
    const [w, hh, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `cat|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror, scale: 0.55,
      draw: (pen) => catSide(pen, { ...pose, light: light2D(cam) }), size: [w, hh, k] });
    if (st.y > -0.05) blob(out, st.x, 0, st.z, 1.25, 1);
  }

  // the hole itself: there from the first frame (the mouse lives in it)
  out.fx.push({ key: "burrow", cw: 256, ch: 256, draw: burrowDraw, x: BURROW[0], y: BURROW[1], z: BURROW[2], w: 0.52, h: 0.36, flat: true, rot: 0.1 });

  // the cat lands short: a puff of dust where his paws bite
  const du = (t - LEAP_T[1]) / 0.55;
  if (du >= 0 && du < 1) {
    const pu = q(du, 30);
    out.fx.push({ key: `dust${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: LEAP_TO[0] - 0.05, y: 0.02, z: LEAP_TO[2] + 0.04,
      w: 0.5 + du * 0.7, h: 0.5 + du * 0.7, soft: false });
  }
  // and the small one when the mouse dives in
  const pu2 = (t - (RUN_IN[1] - 0.06)) / 0.4;
  if (pu2 >= 0 && pu2 < 1) {
    const pu = q(pu2, 30);
    out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: BURROW[0] + 0.06, y: 0.02, z: BURROW[2],
      w: 0.32 + pu2 * 0.34, h: 0.32 + pu2 * 0.34, soft: false });
  }
  return out;
};

export { FPS };
void hh2;
void easeOut;
