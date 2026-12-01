// The fable's cast: one fox, drawn as a flat lit card in the 3D vineyard (engine Pool/Actor/Fx machinery from the
// bridge short). The fox is a yaw-only billboard, always in profile facing screen-right (mirrored when she walks
// left); her pose is a pure function of the narration time. Dust and leaf cards carry the impacts.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { foxSide, FoxPose } from "./fox";
import { crowSide, cheeseCard, CrowPose } from "./crow";
import {
  FPS, SHOTS, STAND, PERCH, CHEESE_BEAK, CHEESE_CATCH, CHEESE_DROP_T0, CATCH_T, SING_T0,
  LEAP_T0, LEAP_UP, LEAP_DOWN, LEAP_H, WALK_IN, WALK_OUT_T0, clamp01, smooth,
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

const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);

/** the leap parameters: a smooth rise to the apex, then a smooth fall, so the catch sits on the apex */
const leapAt = (t: number) => {
  const tt = t - LEAP_T0;
  if (tt < 0 || tt > LEAP_UP + LEAP_DOWN) return null;
  const rise = tt <= LEAP_UP;
  const hf = rise ? Math.sin((Math.PI / 2) * (tt / LEAP_UP)) : Math.cos((Math.PI / 2) * ((tt - LEAP_UP) / LEAP_DOWN));
  return { y: LEAP_H * Math.max(0, hf), rise, tt };
};

/** the whole performance: position + drawing parameters at narration time t */
export const foxAt = (t: number): Shot => {
  const X = STAND[0], Z = STAND[2];
  // ---- walk in from the left edge of the vineyard, under the pergola (0 - 3.6 s)
  if (t < WALK_IN) {
    const u = smooth(t / WALK_IN);
    const x = -2.35 + (X + 2.35) * u, z = 2.0 - (2.0 - Z) * u;
    const ph = ((x + 2.35) / 0.62) % 1;
    return { x, y: 0, z, pose: roundPose({ legs: "walk", phase: ph, expr: u < 0.55 ? "neutral" : "curious", headTilt: u < 0.55 ? 4 : 16, lean: 3, tail: 6 + 5 * Math.sin(t * 5.2), hip: 640 + Math.sin(t * 12) * 3 }) };
  }
  // ---- stops under the pergola and looks up at the crow (3.6 - 5.6)
  if (t < 5.6) {
    const u = smooth((t - WALK_IN) / 0.7);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "curious", headTilt: 8 + 26 * u, lean: 2 - 6 * u, arm: "down", tail: 8 }) };
  }
  // ---- hungry lick of the lips (5.6 - 7.1)
  if (t < 7.1) {
    const u = (t - 5.6) / 0.9;
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "happy", headTilt: 30, lean: -2, tongue: u > 0.25 && u < 0.75, tail: 12 + 10 * Math.sin(t * 6), earBack: 0.1 }) };
  }
  // ---- flattery: "buenos días, señor cuervo" / "qué plumas tan brillantes" (7.1 - 11.4)
  if (t < 11.4) {
    const a = clamp01((t - 7.1) / 0.4), b = clamp01((t - 8.3) / 0.5);
    const bow = Math.sin(Math.PI * clamp01((t - 7.1) / 2.6));
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "happy", headTilt: 26 - 6 * bow, lean: 5 + 10 * bow, arm: t < 8.6 ? "reach" : "wave", armK: 0.75 + 0.25 * a, tail: 16 + 8 * b, legs: "stand" }) };
  }
  // ---- the pause: she waits, sure of herself (11.4 - 15.0)
  if (t < 15.0) {
    const u = smooth((t - 11.4) / 0.8);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: t > 13.2 ? "smug" : "neutral", headTilt: 18 - 12 * u, lean: -3, arm: "hip", tail: 24 + 6 * Math.sin(t * 1.6), blink: blinkAt(t, 3.2) }) };
  }
  // ---- flattery again: "dicen que tu canto es el más hermoso del valle" (15.0 - 19.2)
  if (t < 19.2) {
    const w = Math.sin((t - 15.0) * 3.1);
    return { x: X, y: 0, z: Z, pose: roundPose({ expr: "happy", headTilt: 24, lean: 6, arm: t < 17.6 ? "wave" : "reach", armK: 0.9, tail: 20 + 8 * w, legs: "stand", blink: blinkAt(t, 2.6, 0.4) }) };
  }
  // ---- anticipation: crouch, eyes on the cheese (19.2 - 22.1)
  if (t < LEAP_T0) {
    const u = smooth((t - 19.2) / (LEAP_T0 - 19.2));
    return { x: X, y: 0, z: Z, pose: roundPose({ hip: 640 + 120 * u, legs: u > 0.4 ? "crouch" : "stand", lean: 12 * u, headTilt: 34, expr: "determined", arm: "back", tail: -12, earBack: 0.2 }) };
  }
  // ---- the jump: paws up, catch at the apex (22.1 - 24.35)
  const L = leapAt(t);
  if (L) {
    return { x: X, y: L.y, z: Z, pose: roundPose({ hip: 640, legs: L.rise ? "tuck" : "splay", arm: "reach", armK: 1, headTilt: 40, expr: L.tt > LEAP_UP ? "happy" : "strain", tail: L.rise ? -18 : 22, earBack: 0.3 }) };
  }
  // ---- landing with the cheese (24.35 - 25.4)
  if (t < 25.4) {
    const u = clamp01((t - 24.35) / 0.32);
    return { x: X, y: 0, z: Z, pose: roundPose({ hip: 640 + 90 * (1 - u), legs: "crouch", squash: 0.8 * (1 - u), lean: 6, headTilt: 10, arm: "hip", expr: "happy", tail: 14 }) };
  }
  // ---- "gracias por el queso": she shows it off and chews (25.4 - 27.5)
  if (t < WALK_OUT_T0) {
    const chew = Math.sin(t * 9) * 0.5 + 0.5;
    return { x: X, y: 0, z: Z, pose: roundPose({ hip: 640 + Math.sin(t * 2.4) * 3, legs: "stand", lean: -4, headTilt: t > 26.6 ? 4 : 14, arm: "hip", expr: "smug", tongue: t > 26.8 && chew > 0.55, tail: 30 + 10 * Math.sin(t * 2.2), blink: blinkAt(t, 2.2) }) };
  }
  // ---- exits with the cheese, chin up (27.5 - 30.6)
  if (t < 30.6) {
    const u = smooth((t - WALK_OUT_T0) / 3.1);
    const x = X + 2.6 * u, ph = ((x - X) / 0.58) % 1;
    return { x, y: 0, z: Z, pose: roundPose({ legs: "walk", phase: ph, lean: -6, headTilt: 18, arm: "hip", expr: "smug", tail: 40, hip: 640 + Math.abs(Math.sin(ph * Math.PI * 2)) * 6 }) };
  }
  return { x: X + 2.6, y: 0, z: Z, pose: roundPose({ expr: "smug", legs: "stand" }) };
};

/** where the cheese is at time t, and whether it should be drawn at all */
export const cheeseAt = (t: number): { p: [number, number, number]; show: boolean; rot: number } => {
  if (t < CHEESE_DROP_T0) {
    // in the beak; a tiny shiver as the beak opens
    const j = t > SING_T0 ? 0.006 * Math.sin(t * 31) : 0;
    return { p: [CHEESE_BEAK[0], CHEESE_BEAK[1] + j, CHEESE_BEAK[2]], show: true, rot: 0.25 * Math.sin(t * 1.3) };
  }
  if (t < CATCH_T) {
    // falling, accelerating a little (it is a short drop, the camera sells the weight)
    const u = (t - CHEESE_DROP_T0) / (CATCH_T - CHEESE_DROP_T0);
    const k = u * u * 0.55 + u * 0.45;
    return {
      p: [CHEESE_BEAK[0] + (CHEESE_CATCH[0] - CHEESE_BEAK[0]) * u, CHEESE_BEAK[1] + (CHEESE_CATCH[1] - CHEESE_BEAK[1]) * k, CHEESE_BEAK[2] + (CHEESE_CATCH[2] - CHEESE_BEAK[2]) * u],
      show: true, rot: 0.9 * u,
    };
  }
  // in her paws: held up while she gloats, then eaten on the way out
  const f = foxAt(t);
  const up = t < 26.7 ? 1 : Math.max(0, 1 - (t - 26.7) / 1.1);
  return { p: [f.x + 0.4, f.y + 0.95 + 0.16 * up, f.z + 0.06], show: t < 27.9, rot: 0.15 + 0.25 * (1 - up) };
};

// ---------------- the crow's performance ----------------
export type CrowShot = { pose: CrowPose; squash?: number };
export const crowAt = (t: number): CrowPose => {
  // the cheese sits in the beak until it drops
  const has = t < CHEESE_DROP_T0;
  if (t < 3.5) return { puff: 0.05, lookDown: 0.55, expr: "neutral", tail: 0, beak: 0, blink: blinkAt(t, 3.4) };
  if (t < 7.1) return { puff: 0.18, lookDown: 0.4, expr: "proud", tail: 4, beak: 0 };
  if (t < 11.4) return { puff: 0.32, lookDown: 0.2, expr: "smug", tail: 8, beak: 0, blink: blinkAt(t, 3.9, 0.7) };
  if (t < 15.0) {
    // "El cuervo estiró el pecho, orgulloso." - the chest swells
    const u = smooth((t - 12.3) / 1.6);
    return { puff: 0.32 + 0.55 * u, lookDown: 0.15 * (1 - u), expr: "proud", headTilt: 6 * u, tail: 8 + 8 * u, beak: 0 };
  }
  if (t < SING_T0) return { puff: 0.92, lookDown: 0.05, expr: "smug", headTilt: 8, tail: 16, beak: 0, blink: blinkAt(t, 3.0) };
  if (t < 22.35 && has) {
    // singing: beak wide open, chest at its proudest, head thrown back
    const u = smooth((t - SING_T0) / 0.45);
    return { puff: 0.95, lookDown: 0, expr: "sing", headTilt: 8 + 16 * u, tail: 20 + 4 * Math.sin(t * 7), beak: Math.min(1, u * 1.1) };
  }
  if (t < 23.6) {
    // the cheese is gone: the beak snaps shut, the eye goes wide
    const u = clamp01((t - 22.35) / 0.35);
    return { puff: 0.8 - 0.3 * u, lookDown: 0.25 * u, expr: "alarm", headTilt: 20 - 26 * u, beak: Math.max(0.15, 1 - u * 2.4), tail: 14 };
  }
  if (t < 27.5) {
    const u = smooth((t - 23.6) / 1.6);
    return { puff: 0.5 - 0.2 * u, lookDown: 0.3 + 0.5 * u, expr: "sad", headTilt: -6 - 10 * u, beak: 0.05, tail: 6 - 8 * u, wing: 0.08 * Math.sin(t * 2) };
  }
  const u = smooth((t - 27.5) / 1.8);
  return { puff: 0.3 - 0.12 * u, lookDown: 0.8, expr: "sad", headTilt: -16 - 4 * u, beak: 0, tail: -4, squash: 0.12 * u, wing: 0 };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  // ---- the crow on the pergola beam (mirrored: he faces screen-left, down at the fox)
  if (s.crow) {
    const pose = crowAt(t);
    const key = "crow|" + JSON.stringify(pose);
    const p: [number, number, number] = PERCH;
    const d = cam.pos.distanceTo(tmp.set(p[0], p[1] + 0.6, p[2]));
    const [w, h, k] = tier(d);
    out.places.push({ key, x: p[0], y: p[1], z: p[2], mirror: true, scale: 0.95,
      draw: (pen) => crowSide(pen, { ...pose, light: light2D(cam) }), size: [w * 0.8, h * 0.8, k * 0.8] });
    // his shadow on the beam is tiny; the contact blob keeps him planted
    blob(out, p[0], p[1], p[2], 0.34, 1);
  }

  // ---- the fox under the pergola
  if (s.fox) {
    const st = foxAt(t);
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 1.1, st.z));
    const [w, h, k] = tier(d);
    const pose = st.pose, key = JSON.stringify(pose);
    out.places.push({ key, x: st.x, y: st.y, z: st.z, draw: (pen) => foxSide(pen, { ...pose, light: light2D(cam) }), size: [w, h, k] });
    const air = Math.min(1, st.y / 0.5);
    blob(out, st.x, 0, st.z, 1, 1 - 0.55 * air);
    // landing dust
    const lu = (t - (LEAP_T0 + LEAP_UP + LEAP_DOWN)) / 0.42;
    if (lu >= 0 && lu < 1) {
      const pu = q(lu, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: st.x + 0.1, y: 0.1, z: st.z + 0.12, w: 1.1 + lu * 0.8, h: 1.1 + lu * 0.8, soft: false });
    }
  }

  // ---- the cheese (in the beak, falling, then in her paws)
  const ch = cheeseAt(t);
  if (ch.show) {
    out.fx.push({ key: "cheese", cw: 200, ch: 170, draw: (pen) => cheeseCard(pen), x: ch.p[0], y: ch.p[1], z: ch.p[2], w: 0.26, h: 0.22, rot: ch.rot });
  }
  return out;
};

export { FPS };
