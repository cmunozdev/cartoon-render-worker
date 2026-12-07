// The cast of "La zorra sin cola": the young vixen who lost her tail (fox.ts, stub), the old vixen who calls
// the advice what it is, and the companion she was strolling with — flat lit cards in the 3D vineyard (engine
// Pool/Actor/Fx machinery from the bridge short). Every pose is a pure function of the narration time.
import * as THREE from "three";
import { Pen, fxPuff, fxStars } from "./toon";
import { foxSide, FoxPose } from "./fox";
import {
  FPS, SHOTS, SNARE, HERO_FROM, WALK_TO, HIDE, TALK, OLD_STOP, WALKERS_Z, WALKERS_T, WALK_IN,
  SNAP, BITE_T, FREE_T, HIDE_T, IDEA_T, STEP_OUT_T, OLD_STOP_T, LEAVE_T,
  clamp01, smooth, easeOut,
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
type Shot = { x: number; y: number; z: number; pose: FoxPose; mirror: boolean };
const roundPose = (p: FoxPose): FoxPose => ({
  hip: Math.round((p.hip ?? 640) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
  stub: !!p.stub, fur: p.fur, tip: p.tip,
});
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);
const HERO_FUR = "#e07a3c", HERO_TIP = "#f7e5c9";
const OLD_FUR = "#c08d68", OLD_TIP = "#efe0cd";
const FRIEND_FUR = "#d98a4e", FRIEND_TIP = "#f3e2c8";

/** the young vixen, who paid for her walk with her tail and then asked the others to pay too */
export const heroAt = (t: number): Shot => {
  const fur = HERO_FUR, tip = HERO_TIP;
  // ---- trotting in along the row (0 - 1.52 s)
  if (t < SNAP) {
    const u = (t - 0) / SNAP;
    const x = HERO_FROM + (WALK_TO - HERO_FROM) * u;
    const ph = ((x - HERO_FROM) / 0.34) % 1;
    return { x, y: 0, z: 0.32, mirror: false,
      pose: roundPose({ legs: "walk", phase: ph, hip: 648, lean: 4, headTilt: -6, arm: "down",
        expr: "happy", tail: 14 + 4 * Math.sin(t * 3.1), blink: blinkAt(t, 2.6), fur, tip }) };
  }
  // ---- the wire closes on her tail (1.52 - 3.10 s)
  if (t < BITE_T[0]) {
    const u = smooth((t - SNAP) / 0.22);
    const shake = Math.sin((t - SNAP) * 26) * Math.exp(-(t - SNAP) * 2.2);
    return { x: WALK_TO - 0.16 * u, y: 0.03 * u, z: 0.32 - 0.02 * u, mirror: false,
      pose: roundPose({ legs: "crouch", hip: 560 + 14 * u, lean: -14 + 4 * shake, headTilt: 12,
        arm: "reach", armK: 0.8, expr: "shock", tail: -18 + 6 * shake, earBack: 0.75, squash: 0.08, tongue: true, fur, tip }) };
  }
  // ---- biting at the wire, and tearing free (3.10 - 4.68 s)
  if (t < FREE_T + 0.02) {
    const u = smooth((t - BITE_T[0]) / 0.4);
    const chew = Math.sin((t - BITE_T[0]) * 9) * 0.5 + 0.5;
    const pull = smooth((t - 4.30) / 0.38);
    return { x: WALK_TO - 0.16 + 0.10 * pull, y: 0, z: 0.32, mirror: false,
      pose: roundPose({ legs: "crouch", hip: 566 + 10 * chew + 30 * pull, lean: 22 + 4 * chew - 8 * pull,
        headTilt: -30 + 8 * chew, arm: "reach", armK: 0.55 + 0.3 * pull, expr: "strain", tail: -22 + 4 * chew,
        earBack: 0.6, pant: 0.35, squash: 0.04 * chew, tongue: true, fur, tip, stub: pull > 0.6 }) };
  }
  // ---- the stumble forward, tail and all gone (4.68 - 7.10 s)
  if (t < HIDE_T[0]) {
    const u = smooth((t - FREE_T) / 0.35);
    const back = smooth((t - 5.10) / 0.5);
    const x = WALK_TO - 0.06 + 0.52 * u;
    return { x, y: 0.12 * Math.sin(Math.PI * Math.min(1, (t - FREE_T) / 0.55)) * (1 - u * 0.6), z: 0.32 + 0.03 * u,
      mirror: false,
      pose: roundPose({ legs: u < 0.55 ? "splay" : "stand", phase: 0, hip: 600 + 44 * u, lean: 14 - 8 * u,
        headTilt: -4 - 10 * back, arm: back > 0.4 ? "back" : "reach", armK: 0.6, expr: back > 0.5 ? "sad" : "shock",
        tail: 0, earBack: 0.6 - 0.2 * u, squash: 0.08 * (1 - u), look: 0.6 * back, blink: 0, stub: true, fur, tip }) };
  }
  // ---- slinking behind the vines, then hiding (7.10 - 10.95 s)
  if (t < HIDE_T[1]) {
    const u = smooth((t - HIDE_T[0]) / 2.4);
    const ease = smooth((t - HIDE_T[0]) / 0.6);
    const x = WALK_TO + 0.40 + (HIDE[0] - (WALK_TO + 0.40)) * u;
    const z = 0.35 + (HIDE[2] - 0.35) * u;
    const ph = ((WALK_TO + 0.40 - x) / 0.30) % 1;
    return { x, y: 0, z, mirror: true,
      pose: roundPose({ legs: u < 0.82 ? "walk" : "crouch", phase: ph, hip: u < 0.82 ? 620 : 520,
        lean: 10 + 10 * ease, headTilt: -18 - 8 * ease, arm: "down", expr: u < 0.55 ? "sad" : "sad",
        tail: 0, earBack: 0.55 + 0.3 * ease, look: -0.5, blink: blinkAt(t, 3.2, 0.4), stub: true, fur, tip }) };
  }
  // ---- peeking out of the vine row at the others (10.95 - 14.40 s)
  if (t < IDEA_T) {
    const up = smooth((t - HIDE_T[1]) / 0.5);
    const crane = Math.sin((t - 11.4) * 1.3) * 0.4;
    return { x: HIDE[0], y: 0, z: HIDE[2], mirror: false,
      pose: roundPose({ legs: "crouch", hip: 512 + 34 * up, lean: 8, headTilt: -6 + 3 * crane, arm: "hip", armK: 0.7,
        expr: "curious", tail: 0, earBack: 0.35 - 0.15 * up, look: 0.75, blink: blinkAt(t, 2.9, 1.2), stub: true, fur, tip }) };
  }
  // ---- the idea arrives (14.40 - 15.60 s)
  if (t < STEP_OUT_T[0]) {
    const u = smooth((t - IDEA_T) / 0.45);
    const perk = smooth((t - 14.90) / 0.35);
    return { x: HIDE[0], y: 0, z: HIDE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 552 + 70 * u, lean: -2 - 4 * u, headTilt: -4 + 12 * perk,
        arm: "hip", armK: 0.8, expr: perk > 0.4 ? "smug" : "curious", tail: 0, earBack: 0.3 - 0.3 * perk,
        look: 0.4, blink: 0, stub: true, fur, tip }) };
  }
  // ---- she steps out and holds court (15.60 - 19.80 s)
  if (t < 19.80) {
    const u = smooth((t - STEP_OUT_T[0]) / (STEP_OUT_T[1] - STEP_OUT_T[0]));
    const x = HIDE[0] + (TALK[0] - HIDE[0]) * u;
    const z = HIDE[2] + (TALK[2] - HIDE[2]) * u;
    const ph = ((x - HIDE[0]) / 0.22) % 1;
    const declaim = smooth((t - 16.40) / 0.5);
    const beat = Math.sin((t - 16.5) * 2.6) * 0.5 + 0.5;
    return { x, y: 0, z, mirror: false,
      pose: roundPose({ legs: u < 0.95 ? "walk" : "stand", phase: ph, hip: 640 + 14 * declaim, lean: -6 - 3 * declaim,
        headTilt: -10 - 8 * declaim + 2 * beat, arm: declaim > 0.5 ? "wave" : "hip", armK: 0.65 + 0.3 * beat,
        expr: "smug", tail: 0, earBack: 0, look: 0.1, blink: blinkAt(t, 3.6, 0.7), stub: true, fur, tip }) };
  }
  // ---- "córtenselas", and waiting for the applause (19.80 - 22.00 s)
  if (t < 22.00) {
    const u = smooth((t - 19.80) / 0.4);
    const fade = smooth((t - 20.90) / 0.7);
    return { x: TALK[0], y: 0, z: TALK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 654, lean: -9 + 4 * fade, headTilt: -16 + 6 * fade,
        arm: fade > 0.5 ? "hip" : "wave", armK: 0.85, expr: fade > 0.5 ? "neutral" : "smug",
        tail: 0, earBack: 0.05 + 0.2 * fade, look: 0.15, blink: blinkAt(t, 2.4, 0.2), stub: true, fur, tip }) };
  }
  // ---- the old vixen answers; the young one listens (22.00 - 26.90 s)
  if (t < 26.90) {
    const shrink = smooth((t - 23.20) / 2.2);
    const gulp = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 25.90) / 0.5)));
    return { x: TALK[0], y: 0, z: TALK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 654 - 54 * shrink - 10 * gulp, lean: -5 + 8 * shrink,
        headTilt: -10 - 8 * shrink, arm: "hip", armK: 0.75 - 0.3 * shrink,
        expr: shrink > 0.55 ? "sad" : "neutral", tail: 0, earBack: 0.1 + 0.45 * shrink,
        look: 0.2, blink: Math.max(blinkAt(t, 2.2, 1.1), 0.35 * shrink), squash: 0.03 * gulp, stub: true, fur, tip }) };
  }
  // ---- the truth lands (26.90 - 29.90 s)
  if (t < LEAVE_T) {
    const u = smooth((t - 26.90) / 0.35);
    const droop = smooth((t - 27.60) / 1.0);
    return { x: TALK[0], y: 0, z: TALK[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 600 - 26 * droop, lean: 3 + 9 * droop, headTilt: -18 - 10 * droop,
        arm: "hip", armK: 0.5, expr: droop > 0.45 ? "sad" : "shock", tail: 0,
        earBack: 0.55 + 0.35 * droop, look: 0.25, blink: u > 0.5 ? 0.45 : 0, stub: true, fur, tip }) };
  }
  // ---- alone while they walk off with what she lost (29.90 s -> end)
  const u = smooth((t - LEAVE_T) / 1.2);
  const sway = Math.sin((t - LEAVE_T) * 1.1) * 0.6;
  return { x: TALK[0] - 0.04 * u, y: 0, z: TALK[2], mirror: false,
    pose: roundPose({ legs: "stand", hip: 574, lean: 12, headTilt: -28 + 2 * sway, arm: "down",
      expr: "sad", tail: 0, earBack: 0.85, look: 0.15, blink: blinkAt(t, 3.4, 0.5), stub: true, fur, tip }) };
};

/** the old vixen: grey round the muzzle, a full tail, and no patience for charity that costs others */
export const oldAt = (t: number): Shot => {
  const fur = OLD_FUR, tip = OLD_TIP;
  const walked = (t: number) => {
    // 10.95 -> 15.50 : from 2.55 to 1.45 ; 16.40 -> 19.60 : two more steps to 1.30
    if (t < 15.50) return { x: 2.55 + (1.45 - 2.55) * ((t - WALKERS_T[0]) / (15.50 - WALKERS_T[0])), walking: true };
    if (t < 16.40) return { x: 1.45, walking: false };
    if (t < OLD_STOP_T) return { x: 1.45 + (OLD_STOP[0] - 1.45) * ((t - 16.40) / (OLD_STOP_T - 16.40)), walking: true };
    return { x: OLD_STOP[0], walking: false };
  };
  // ---- the stroll past the row (10.95 - 15.50 s)
  if (t < 15.50) {
    const w = walked(t);
    const ph = ((2.55 - w.x) / 0.34) % 1;
    return { x: w.x, y: 0, z: WALKERS_Z, mirror: true,
      pose: roundPose({ legs: "walk", phase: ph, hip: 642, lean: 3, headTilt: -4, arm: "down",
        expr: "neutral", tail: 12 + 3 * Math.sin(t * 2.2), blink: blinkAt(t, 3.1, 0.8), fur, tip }) };
  }
  // ---- she feels the young one step out, and stops (15.50 - 19.60 s)
  if (t < OLD_STOP_T) {
    const w = walked(t);
    const turn = smooth((t - 16.90) / 0.7);
    const ph = ((1.45 - w.x) / 0.34) % 1;
    const x = w.x;
    return { x, y: 0, z: WALKERS_Z, mirror: true,
      pose: roundPose({ legs: w.walking ? "walk" : "stand", phase: ph, hip: 642, lean: 2,
        headTilt: -6 + 4 * turn, arm: "down", expr: turn > 0.5 ? "curious" : "neutral",
        tail: 12, earBack: 0.05 + 0.15 * turn, look: 0.5 * turn, blink: blinkAt(t, 2.8, 0.3), fur, tip }) };
  }
  // ---- the appraisal (19.60 - 23.49 s)
  if (t < 23.49) {
    const u = smooth((t - OLD_STOP_T) / 0.6);
    const sweep = smooth((t - 21.20) / 1.4);
    return { x: OLD_STOP[0], y: 0, z: OLD_STOP[2], mirror: true,
      pose: roundPose({ legs: "stand", hip: 646, lean: 1 + 3 * u, headTilt: -2 - 4 * u - 6 * sweep,
        arm: "hip", armK: 0.55, expr: "neutral", tail: 14 + 2 * Math.sin(t * 1.7),
        earBack: 0.05, look: 0.35 + 0.35 * sweep, blink: blinkAt(t, 3.3, 1.4), fur, tip }) };
  }
  // ---- "tu consejo no es para nosotras" (23.49 - 27.00 s)
  if (t < 27.00) {
    const say = Math.sin((t - 23.49) * 3.0) * 0.5 + 0.5;
    const calm = smooth((t - 23.49) / 0.5);
    return { x: OLD_STOP[0], y: 0, z: OLD_STOP[2], mirror: true,
      pose: roundPose({ legs: "stand", hip: 646, lean: 2 + 4 * calm, headTilt: -4 - 3 * say,
        arm: "hip", armK: 0.5, expr: calm > 0.5 ? "determined" : "neutral", tail: 15,
        earBack: 0.1, look: 0.55, blink: blinkAt(t, 3.6, 0.9), fur, tip }) };
  }
  // ---- "para que nadie note lo que perdiste" (27.00 - 29.90 s)
  if (t < LEAVE_T) {
    const look = smooth((t - 27.30) / 0.6);
    const say = Math.sin((t - 27.0) * 3.2) * 0.5 + 0.5;
    return { x: OLD_STOP[0], y: 0, z: OLD_STOP[2], mirror: true,
      pose: roundPose({ legs: "stand", hip: 646, lean: 5 - 2 * look, headTilt: -2 - 8 * look - 2 * say,
        arm: "hip", armK: 0.45, expr: "determined", tail: 16, earBack: 0.12, look: 0.35 - 0.5 * look,
        blink: 0.15, fur, tip }) };
  }
  // ---- and off she goes, tail up (29.90 s -> )
  const u = smooth((t - LEAVE_T) / 0.6);
  const x = OLD_STOP[0] + (WALK_IN[1] - 1.6 - OLD_STOP[0]) * smooth((t - LEAVE_T) / 3.0);
  const ph = ((OLD_STOP[0] - x) / 0.34) % 1;
  return { x, y: 0, z: OLD_STOP[2], mirror: true,
    pose: roundPose({ legs: "walk", phase: ph, hip: 648, lean: 2, headTilt: -10 - 4 * u,
      arm: "down", expr: "neutral", tail: 26 + 6 * u, earBack: 0, blink: blinkAt(t, 2.6, 0.2), fur, tip }) };
};

/** the companion the old vixen was walking with: young, cheerful, gone by the time it matters */
export const friendAt = (t: number): Shot => {
  const fur = FRIEND_FUR, tip = FRIEND_TIP;
  const x = 3.05 + (-1.30 - 3.05) * ((t - WALKERS_T[0]) / 3.6);
  const ph = ((3.05 - x) / 0.32) % 1;
  return { x, y: 0, z: -0.62, mirror: true,
    pose: roundPose({ legs: "walk", phase: ph, hip: 646, lean: 4, headTilt: -2, arm: "down",
      expr: "happy", tail: 18 + 4 * Math.sin(t * 2.6), blink: blinkAt(t, 2.2, 0.5), fur, tip }) };
};

// ---------------- the snare (props of the same folk who set it) ----------------
/** the peg and the wire loop lying in the row, on a 256 x 256 canvas seen from above */
const snareLoopDraw = (p: Pen) => {
  const g = p.g;
  g.strokeStyle = "#6b6f76"; g.lineWidth = 5;
  g.beginPath(); g.ellipse(128, 128, 92, 58, 0.18, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "#8f959d"; g.lineWidth = 2.4;
  g.beginPath(); g.ellipse(128, 128, 92, 58, 0.18, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "#5a5f66"; g.lineWidth = 3.4;
  g.beginPath(); g.moveTo(206, 96); g.quadraticCurveTo(236, 118, 244, 150); g.stroke();
};
/** the peg it is tied to, upright, 160 x 300 */
const snarePegDraw = (p: Pen) => {
  const g = p.g;
  p.poly([[56, 288], [76, 40], [104, 40], [96, 288]], "#8a5a3c", 6);
  p.poly([[76, 40], [104, 40], [112, 26], [82, 26]], "#6f4529", 5);
  g.strokeStyle = "#6b6f76"; g.lineWidth = 4;
  g.beginPath(); g.moveTo(88, 74); g.quadraticCurveTo(140, 96, 150, 150); g.stroke();
  g.strokeStyle = "#e8e2d2"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(88, 78); g.quadraticCurveTo(136, 100, 146, 146); g.stroke();
};
/** what the wire kept: a bushy vixen's tail with its cream tip, still in the loop, 320 x 200 */
const tailCaughtDraw = (p: Pen) => {
  const g = p.g;
  // spine of the tail, root at the left, brush at the right
  const spine: [number, number][] = [[44, 138], [86, 108], [136, 84], [190, 70], [238, 64], [276, 66]];
  const up: [number, number][] = [], dn: [number, number][] = [];
  for (let i = 0; i < spine.length; i++) {
    const [x, y] = spine[i];
    const t = i / (spine.length - 1);
    const w = 16 + 46 * Math.sin(Math.PI * Math.min(1, t ** 0.65));
    up.push([x, y - w]);
    dn.push([x, y + w * 0.94]);
  }
  const body = [...up, ...dn.slice().reverse()] as [number, number][];
  p.shadedFill(body, HERO_FUR, "#a4501f", 0, 150, 0.35);
  const tip = [[238, 64], [276, 66], [292, 92], [286, 118], [250, 112], [232, 88]] as [number, number][];
  p.poly(tip, HERO_TIP, 0);
  p.poly(body, null, 7);
  // a few fur strokes so it reads as hair, not a slab
  for (let i = 0; i < 5; i++) {
    const x = 70 + i * 34, y = 76 + (i % 2) * 12;
    p.stroke([[x, y], [x + 16, y + 26]], 2, "#b25a25");
  }
  // the loop that kept it
  g.strokeStyle = "#5a5f66"; g.lineWidth = 6;
  g.beginPath(); g.ellipse(150, 116, 104, 44, 0.08, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "#9aa0a8"; g.lineWidth = 2.6;
  g.beginPath(); g.ellipse(150, 116, 104, 44, 0.08, 0, Math.PI * 2); g.stroke();
};

/** the loop, closed: two turns of wire with a twist at the top, 200 x 200 */
const wireRingDraw = (p: Pen) => {
  const g = p.g;
  for (const [rx, ry, w, col] of [[74, 62, 6, "#5a5f66"], [74, 62, 2.6, "#9aa0a8"], [62, 50, 3, "#6b6f76"]] as const) {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.ellipse(100, 104, rx, ry, 0.18, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = "#4c5157"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(96, 42); g.quadraticCurveTo(120, 20, 148, 34); g.stroke();
  g.beginPath(); g.moveTo(72, 40); g.quadraticCurveTo(50, 18, 24, 36); g.stroke();
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  const fox = (st: Shot, h: number) => {
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + h * 0.5, st.z));
    const [w, hh, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `fox|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror,
      draw: (pen) => foxSide(pen, { ...pose, light: light2D(cam) }), size: [w, hh, k] });
    if (st.y > -0.05) blob(out, st.x, 0, st.z, 1, 1);
  };

  if (s.hero) fox(heroAt(t), 1.78);
  if (s.walker) fox(friendAt(t), 1.72);
  if (s.old) fox(oldAt(t), 1.80);

  // ---- the snare: the peg, the loop, and after she is free, the tail in the loop
  if (t < 900) {
    out.fx.push({ key: "snareLoop", cw: 256, ch: 256, draw: snareLoopDraw, x: SNARE[0], y: 0.02, z: SNARE[2], w: 1.05, h: 1.05, flat: true, rot: 0.1 });
    out.fx.push({ key: "snarePeg", cw: 160, ch: 300, draw: snarePegDraw, x: SNARE[0] - 0.34, y: 0.34, z: SNARE[2] + 0.30, w: 0.30, h: 0.62, rot: 0 });
  }
  if (t >= FREE_T + 0.06 && t < 900) {
    out.fx.push({ key: "tailCaught", cw: 320, ch: 200, draw: tailCaughtDraw, x: SNARE[0], y: 0.10, z: SNARE[2], w: 0.80, h: 0.50, flat: false, rot: -0.05 });
  }
  // ---- the loop itself, drawn round the root of her tail while she is caught
  if (t >= SNAP && t < FREE_T + 0.08) {
    const h = heroAt(t);
    out.fx.push({ key: "wireRing", cw: 200, ch: 200, draw: wireRingDraw, x: h.x - 0.17, y: 0.62, z: h.z - 0.01, w: 0.30, h: 0.30, rot: 0.2 });
  }
  // ---- dust when the wire bites and when she tears loose
  for (const [t0, sx, sz, sc] of [[SNAP, WALK_TO - 0.16, 0.32, 0.7], [FREE_T + 0.05, WALK_TO, 0.34, 0.9]] as const) {
    const u = (t - t0) / 0.55;
    if (u >= 0 && u < 1) {
      const pu = q(u, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, pu), x: sx, y: 0.08, z: sz + 0.1,
        w: sc + u * 0.9, h: sc + u * 0.9, soft: false });
    }
  }
  return out;
};

export { FPS };
void hh;
void easeOut;
