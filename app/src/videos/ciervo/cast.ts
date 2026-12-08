// The cast of "El ciervo y el estanque": one deer (deer.ts) in the engine's vineyard (Pool/Actor/Fx machinery
// from the bridge short), the pool's ripples, and the low limb that keeps his antlers. Every pose is a pure
// function of the narration time.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { deerSide, DeerPose, COAT, BELLY } from "./deer";
import {
  FPS, SHOTS, DRINK, POND, POND_R, STAND_RUN, LEAVE_TO_X,
  WALK_T, HEAD_DOWN_T, HEAD_UP_T, LEGS_T, SMIRK_T, HORN_T, RUN_T, SNAG_T, FREE_T, LEAVE_T,
  clamp01, smooth, easeOut,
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

// ---------------- the deer's performance ----------------
type Shot = { x: number; y: number; z: number; pose: DeerPose; mirror: boolean };
const roundPose = (p: DeerPose): DeerPose => ({
  hip: Math.round((p.hip ?? 560) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
  antlerBreak: q(p.antlerBreak ?? 0, 6), fur: p.fur, tip: p.tip,
});
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);
const COAT_H = COAT, BELLY_H = BELLY;

/** the young stag: vain about the antlers, contemptuous of the legs that will save him */
export const deerAt = (t: number): Shot => {
  const fur = COAT_H, tip = BELLY_H;
  // ---- trotting in along the path (0.25 - 2.35 s)
  if (t < WALK_T[1]) {
    const u = smooth(clamp01((t - WALK_T[0]) / (WALK_T[1] - WALK_T[0])));
    const x = -2.30 + (DRINK[0] + 2.30) * u;
    const ph = ((x + 2.30) / 0.46) % 1;
    return { x, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "walk", phase: ph, hip: 566, lean: 3, headTilt: -4, arm: "down",
        expr: "happy", tail: 10 + 3 * Math.sin(t * 2.6), blink: blinkAt(t, 2.8), fur, tip }) };
  }
  // ---- at the edge, the water still (2.35 - 5.70 s)
  if (t < HEAD_DOWN_T[0]) {
    const u = smooth((t - WALK_T[1]) / 0.9);
    const settle = smooth((t - 3.6) / 1.2);
    return { x: DRINK[0] + 0.06 * u, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 560 - 6 * settle, lean: 2 + 6 * settle, headTilt: -6 - 16 * settle,
        arm: "down", expr: settle > 0.5 ? "curious" : "neutral", tail: 6, look: 0.4,
        blink: blinkAt(t, 3.1, 0.6), fur, tip }) };
  }
  // ---- muzzle over the water: his reflection (5.70 - 8.30 s)
  if (t < HEAD_DOWN_T[1]) {
    const u = smooth((t - HEAD_DOWN_T[0]) / 0.7);
    const sip = Math.sin((t - 6.4) * 2.2) * 0.5 + 0.5;
    return { x: DRINK[0] + 0.06, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 556, lean: 10 + 4 * u, headTilt: -30 - 10 * u, arm: "down",
        expr: "curious", tail: 6, look: 0.6, tongue: sip > 0.7, blink: blinkAt(t, 2.6, 1.1), fur, tip }) };
  }
  // ---- he lifts his head and admires himself (8.30 - 15.50 s)
  if (t < LEGS_T[0]) {
    const up = smooth((t - HEAD_DOWN_T[1]) / 0.7);
    const puff = smooth((t - 9.9) / 0.6);
    const sass = Math.sin((t - 10.6) * 1.5) * 0.5 + 0.5;
    return { x: DRINK[0] + 0.06, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 560 + 10 * puff, lean: 2 - 12 * puff, headTilt: -30 + 44 * up + 4 * sass,
        arm: "hip", armK: 0.5 + 0.2 * sass, expr: puff > 0.5 ? "smug" : "curious", tail: 12 + 4 * sass,
        earBack: 0, look: 0.15, blink: blinkAt(t, 3.4, 0.3), fur, tip }) };
  }
  // ---- he looks down at his own legs (15.50 - 18.70 s)
  if (t < LEGS_T[1]) {
    const u = smooth((t - LEGS_T[0]) / 0.6);
    const wag = Math.sin((t - 16.2) * 2.0) * 0.5 + 0.5;
    return { x: DRINK[0] + 0.06, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 556 - 8 * u, lean: 8 + 6 * u, headTilt: 4 - 40 * u, arm: "hip", armK: 0.6,
        expr: u > 0.55 ? "disdain" : "neutral", tail: 8 - 6 * u, look: -0.5, earBack: 0.15 * wag,
        blink: blinkAt(t, 2.9, 1.5), fur, tip }) };
  }
  // ---- the smirk, one front hoof raised in contempt (18.70 - 23.30 s)
  if (t < HORN_T) {
    const lift = smooth((t - 19.0) / 0.5);
    const say = Math.sin((t - 19.3) * 2.8) * 0.5 + 0.5;
    return { x: DRINK[0] + 0.06, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 558 + 8 * lift, lean: 6 - 6 * lift, headTilt: -16 - 4 * say,
        arm: lift > 0.4 ? "reach" : "hip", armK: 0.35 + 0.35 * say, expr: "smug", tail: 10,
        earBack: 0.05, look: -0.2, blink: blinkAt(t, 3.2, 0.9), fur, tip }) };
  }
  // ---- the horn: head snaps up, ears bolt back (23.30 - 26.30 s)
  if (t < RUN_T[0]) {
    const snap = smooth((t - HORN_T) / 0.25);
    const tremble = Math.sin((t - HORN_T) * 18) * Math.exp(-(t - HORN_T) * 1.6) * 0.5;
    return { x: DRINK[0] + 0.06, y: 0, z: DRINK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 560 + 16 * snap + 8 * tremble, lean: 4 - 10 * snap, headTilt: -12 + 34 * snap + 4 * tremble,
        arm: "hip", armK: 0.7, expr: snap > 0.35 ? "shock" : "neutral", tail: 6 - 4 * snap,
        earBack: 0.85 * snap, look: 0.3, blink: 0, fur, tip }) };
  }
  // ---- running for the vines (26.30 - 29.30 s)
  if (t < SNAG_T) {
    const u = clamp01((t - RUN_T[0]) / (RUN_T[1] - RUN_T[0]));
    const x = DRINK[0] + 0.06 + (STAND_RUN[0] - DRINK[0] - 0.06) * easeOut(u);
    const ph = ((DRINK[0] + 0.06 - x) / 0.62) % 1;
    return { x, y: 0, z: DRINK[2] + (STAND_RUN[2] - DRINK[2]) * u, mirror: true,
      pose: roundPose({ legs: "run", phase: ph, hip: 556 + 10 * Math.abs(Math.sin(t * 7)), lean: 16, headTilt: 18,
        arm: "down", expr: "shock", tail: 24, earBack: 0.8, look: 0.2, fur, tip }) };
  }
  // ---- caught: the antlers are in the limb, and his own weight pins him (29.30 - 33.05 s)
  if (t < FREE_T) {
    const u = smooth((t - SNAG_T) / 0.3);
    const pull = Math.sin((t - 29.9) * 6.5) * 0.5 + 0.5;
    const kick = Math.sin((t - 30.4) * 4.2) * 0.5 + 0.5;
    const x = STAND_RUN[0] + 0.05 * u + 0.03 * pull;
    return { x, y: 0, z: STAND_RUN[2], mirror: true,
      pose: roundPose({ legs: "crouch", hip: 528 + 44 * pull, lean: -20 + 6 * pull,
        headTilt: 26 + 10 * pull, arm: "reach", armK: 0.55 + 0.35 * kick, expr: "strain",
        tail: -8 + 6 * pull, earBack: 0.9, squash: 0.06, tongue: true, pant: 0.5,
        blink: 0, look: 0.1, fur, tip }) };
  }
  // ---- he wrenches his head around and the antlers let go (33.05 - 36.20 s)
  if (t < LEAVE_T) {
    const u = smooth((t - FREE_T) / 0.3);
    const back = smooth((t - 34.2) / 0.8);
    const x = STAND_RUN[0] + 0.25 * u - 0.55 * back;
    return { x, y: 0.16 * Math.sin(Math.PI * Math.min(1, (t - FREE_T) / 0.6)), z: STAND_RUN[2],
      mirror: true,
      pose: roundPose({ legs: u < 0.5 ? "rear" : "splay", hip: 600 + 40 * u, lean: -22 + 26 * u,
        headTilt: 30 - 40 * u, arm: u < 0.5 ? "reach" : "down", armK: 0.7, expr: u < 0.5 ? "strain" : "shock",
        tail: 16, earBack: 0.7, tongue: true, pant: 0.6, look: 0.4, fur, tip }) };
  }
  // ---- gone: a last limping step out of frame (36.20 s ->)
  const u = smooth((t - LEAVE_T) / 2.2);
  const x = STAND_RUN[0] - 0.30 + (LEAVE_TO_X - STAND_RUN[0] + 0.30) * u;
  const ph = ((STAND_RUN[0] - 0.30 - x) / 0.5) % 1;
  return { x, y: 0, z: STAND_RUN[2] + 0.2 * u, mirror: true,
    pose: roundPose({ legs: "walk", phase: ph, hip: 540, lean: 8, headTilt: -14,
      arm: "down", expr: "sad", tail: -4, earBack: 0.4, look: 0.2, blink: blinkAt(t, 3.0, 0.4), fur, tip }) };
};

// ---------------- props: ripples, the limb, tendrils ----------------
/** one soft ripple ring on the water, 256 x 256, t 0..1 */
const fxRipple = (p: Pen, t: number) => {
  const g = p.g;
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(255,255,255,0.92)";
  g.lineWidth = 7 * (1 - t) + 1.5;
  g.beginPath(); g.ellipse(128, 128, 26 + t * 96, 18 + t * 66, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(230,250,255,0.55)";
  g.lineWidth = 3 * (1 - t) + 1;
  g.beginPath(); g.ellipse(128, 128, 12 + t * 52, 8 + t * 36, 0, 0, Math.PI * 2); g.stroke();
};

/** the vine tendril that has wrapped his antlers, 256 x 256 */
const tendrilDraw = (p: Pen) => {
  const g = p.g;
  g.lineCap = "round";
  for (const [pts, w, c] of [
    [[[30, 210], [70, 150], [110, 120], [150, 96], [200, 86]], 7, "#5e7a34"],
    [[[92, 178], [130, 150], [168, 128], [214, 122]], 5, "#6f8c3c"],
    [[[120, 130], [150, 100], [186, 74], [228, 62]], 5, "#5e7a34"],
  ] as const) {
    g.strokeStyle = "#241726"; g.lineWidth = w + 5;
    g.beginPath(); (pts as readonly (readonly number[])[]).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.strokeStyle = c; g.lineWidth = w;
    g.beginPath(); (pts as readonly (readonly number[])[]).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  for (const [x, y] of [[84, 168], [140, 132], [196, 100]] as const) {
    p.poly([[x, y - 14], [x + 20, y - 6], [x + 12, y + 14], [x - 12, y + 10], [x - 16, y - 4]], "#5d9c3c", 5);
  }
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  if (s.deer) {
    const st = deerAt(t), h = 1.95;
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + h * 0.5, st.z));
    const [w, hh, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `deer|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror,
      draw: (pen) => deerSide(pen, { ...pose, light: light2D(cam) }), size: [w, hh, k] });
    if (st.y > -0.05) blob(out, st.x, 0, st.z, 1, 1);
  }

  // ---- the pool's ripples: two at the muzzle while he drinks, one when he lifts his head
  const ripple = (cx: number, cz: number, t0: number, life: number, sc: number) => {
    const u = (t - t0) / life;
    if (u < 0 || u >= 1) return;
    const pu = q(u, 24);
    out.fx.push({ key: `ripple${pu}`, cw: 256, ch: 256, draw: (p) => fxRipple(p, pu), x: cx, y: POND[1] + 0.008, z: cz,
      w: 0.9 * sc, h: 0.7 * sc, flat: true, rot: 0, soft: true });
  };
  for (const t0 of [6.0, 6.9, 7.8, 8.6]) ripple(DRINK[0] + 0.55, DRINK[2] + 0.62, t0, 1.5, 1 + 0.25 * (t0 - 6.0));

  // ---- the tendril wrapped round the antlers while he is caught
  if (t >= SNAG_T && t < FREE_T + 0.15) {
    const st = deerAt(t);
    out.fx.push({ key: "tendril", cw: 256, ch: 256, draw: tendrilDraw, x: st.x - 0.30, y: 2.00, z: st.z,
      w: 0.85, h: 0.85, rot: 0.12 });
  }

  // ---- dust: the horn (he bolts), the snag, and when he tears free
  for (const [t0, sx, sz, sc] of [[HORN_T + 0.25, DRINK[0], DRINK[2], 0.6], [SNAG_T + 0.1, STAND_RUN[0], STAND_RUN[2], 0.8], [FREE_T + 0.05, STAND_RUN[0], STAND_RUN[2], 0.9]] as const) {
    const u = (t - t0) / 0.55;
    if (u >= 0 && u < 1) {
      const pu = q(u, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, pu), x: sx, y: 0.08, z: sz + 0.15,
        w: sc + u * 0.9, h: sc + u * 0.9, soft: false });
    }
  }
  return out;
};

export { FPS };
void POND_R;
