// The fable's cast: the young mouse, the old one and four neighbours, plus the farm cat, as flat lit cards in the
// 3D vineyard (engine Pool/Actor/Fx machinery from the bridge short). Cards face screen-right as drawn; the cat and
// the mice on the right of the stone are mirrored (facing left). The bell is held in the paw and then left on the stone.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { mouseSide, MousePose, MouseKind } from "./mouse";
import { catSide, CatPose } from "./cat";
import {
  FPS, SHOTS, YOUNG_GROUND, YOUNG_ON, OLD, CROWD, BELL, STONE_TOP, CAT_START_X, CAT_END_X, CAT_Z, CAT_WALK,
  CLIMB, clamp01, smooth,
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

// ---------------- poses ----------------
type Shot = { x: number; y: number; z: number; pose: MousePose; mirror: boolean };
const roundPose = (p: MousePose): MousePose => ({
  hip: Math.round((p.hip ?? 700) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
  prop: p.prop ?? null,
});
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);

/** the young mouse: climbs the stone, holds the bell up, then discovers what the idea costs */
export const youngAt = (t: number): Shot => {
  const X0 = YOUNG_GROUND[0], Z0 = YOUNG_GROUND[2], X1 = YOUNG_ON[0], Z1 = YOUNG_ON[2];
  // ---- on the ground, nervous, watching the row the cat uses (0 - 5.25)
  if (t < CLIMB[0]) {
    return { x: X0, y: 0, z: Z0, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: 3, headTilt: 4, arm: "hip",
      expr: "curious", look: 0.9, tail: 10, earBack: 0.2, blink: blinkAt(t, 2.4) }) };
  }
  // ---- up on the stone: crouch, spring, land (5.25 - 7.15)
  if (t < CLIMB[1]) {
    const u = smooth((t - CLIMB[0]) / 1.9);
    const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.15) / 0.7)));
    return { x: X0 + (X1 - X0) * u, y: STONE_TOP * smooth((u - 0.42) / 0.45) + hop * 0.30, z: Z0 + (Z1 - Z0) * u, mirror: false,
      pose: roundPose({ legs: u < 0.55 ? "crouch" : "stand", hip: u < 0.5 ? 660 : 700, lean: 10 - 8 * u, headTilt: 8,
        arm: "reach", armK: 0.75, expr: "determined", tail: 18 - 8 * u, earBack: 0.15, squash: u < 0.5 ? 0.08 : 0 }) };
  }
  // ---- "le pondremos un cascabel al gato": arm up with the bell (7.15 - 13.1)
  if (t < 13.1) {
    const w = Math.sin((t - 7.15) * 3.4);
    const bell = t >= 8.35;
    return { x: X1, y: STONE_TOP, z: Z1, mirror: false, pose: roundPose({ legs: "stand", hip: 704, lean: -4, headTilt: -12,
      arm: "reach", armK: bell ? 0.45 : 0.6, expr: "happy", look: -0.2, tail: 22 + 8 * w, blink: blinkAt(t, 2.2),
      prop: bell ? "bell" : null }) };
  }
  // ---- "todos aplaudieron": bouncing on the stone (13.1 - 17.5)
  if (t < 17.5) {
    const hop = Math.abs(Math.sin(Math.PI * (t - 13.1) * 1.9));
    return { x: X1, y: STONE_TOP + hop * 0.05, z: Z1, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: -2,
      headTilt: -8, arm: "up", armK: 0.9, expr: "happy", tail: 26, squash: 0.06 * (1 - hop), blink: 0 }) };
  }
  // ---- listening to the old one (17.5 - 27.5)
  if (t < 27.5) {
    const u = smooth((t - 17.5) / 0.8);
    return { x: X1, y: STONE_TOP, z: Z1, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: 2, headTilt: 6 + 8 * u,
      arm: t > 21.0 && t < 24.6 ? "hip" : "down", expr: t > 24.5 ? "curious" : "neutral", look: 0.9, tail: 8 - 4 * u,
      earBack: 0.1 + 0.15 * u, blink: blinkAt(t, 3.1) }) };
  }
  // ---- he looks down at the bell in his paw (27.5 - 30.0)
  if (t < 30.0) {
    const u = smooth((t - 27.5) / 0.7);
    return { x: X1, y: STONE_TOP, z: Z1, mirror: false, pose: roundPose({ legs: "stand", hip: 696, lean: 4, headTilt: -4 - 9 * u,
      arm: "reach", armK: 0.75, expr: "neutral", look: 0.7, tail: 4 - 12 * u, earBack: 0.2, blink: 0.6 }) };
  }
  // ---- nobody answers: ears back, still (30.0 - end)
  return { x: X1, y: STONE_TOP, z: Z1, mirror: false, pose: roundPose({ legs: "stand", hip: 692, lean: 3, headTilt: 2,
    arm: "hip", expr: "sad", look: 0.5, tail: -10, earBack: 0.45, blink: blinkAt(t, 3.6, 0.3) }) };
};

/** the old mouse: listens, then asks the one question the assembly cannot answer */
export const oldAt = (t: number): Shot => {
  const X = OLD[0], Z = OLD[2];
  // ---- quiet, paws folded, listening to the young one (0 - 17.5)
  if (t < 17.5) {
    const ch = Math.sin(t * 1.6);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 688, lean: 5, headTilt: 6, arm: "hip",
      expr: "neutral", look: -0.9, tail: 6, earBack: 0.1, blink: blinkAt(t, 2.8), squash: 0.01 * ch }) };
  }
  // ---- "entonces habló": she lifts a paw, slow and calm (17.5 - 24.5)
  if (t < 24.5) {
    const u = smooth((t - 17.7) / 0.9);
    const w = Math.sin((t - 21.2) * 2.2);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 690, lean: 3, headTilt: 2 - 6 * u,
      arm: "reach", armK: 0.15 + 0.28 * u, expr: t > 21.2 ? "smug" : "neutral", look: -0.6, tail: 10 + 3 * w,
      earBack: 0.08, blink: blinkAt(t, 3.4, 0.5) }) };
  }
  // ---- the question: the paw opens out to the side (24.5 - 30.0)
  if (t < 30.0) {
    const u = smooth((t - 27.4) / 0.5);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 694, lean: -2 * u, headTilt: 2 - 6 * u,
      arm: "shrug", armK: 0.35 + 0.55 * u, expr: t > 27.6 ? "determined" : "smug", look: -0.3, tail: 14, earBack: 0, blink: 0 }) };
  }
  // ---- the silence: she lowers the paw, waits (30.0 - end)
  const u2 = smooth((t - 30.2) / 1.0);
  return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 686, lean: 6, headTilt: 10 * u2,
    arm: "hip", expr: "sad", look: -0.7, tail: 2 - 8 * u2, earBack: 0.3, blink: blinkAt(t, 3.0, 1.1) }) };
};

/** the crowd: four field mice; they listen, cheer, turn, and finally look at the ground */
export const crowdAt = (i: number, t: number): Shot => {
  const P = CROWD[i % CROWD.length];
  const right = i % 2 === 0; // 0,2 face the stone from the left of it; 1,3 from the right
  const mirror = !right;
  const lookAtStone = right ? 0.9 : -0.9;
  const base = { x: P[0], y: 0, z: P[2], mirror };
  const seed = i * 1.7;
  // ---- before the climb: nervous, ears twitching (0 - 7.15)
  if (t < 7.15) {
    return { ...base, pose: roundPose({ legs: "stand", hip: 698 - 4 * (i % 2), lean: 2, headTilt: 6 + 6 * Math.sin(t * 1.7 + seed),
      arm: i % 2 ? "hip" : "down", expr: "curious", look: t < 5.2 ? (i < 2 ? 0.8 : -0.6) : lookAtStone, tail: 8 + 4 * Math.sin(t * 2 + seed),
      earBack: 0.2, blink: blinkAt(t, 2.6, seed) }) };
  }
  // ---- watching the bell go up (7.15 - 13.1)
  if (t < 13.1) {
    return { ...base, pose: roundPose({ legs: "stand", hip: 700, lean: 0, headTilt: i === 1 ? -14 : -8, arm: "hip",
      expr: i === 3 ? "smug" : "curious", look: lookAtStone, tail: 12 + 5 * Math.sin(t * 2.4 + seed), earBack: 0.05,
      blink: blinkAt(t, 3.2, seed) }) };
  }
  // ---- "todos aplaudieron": arms up, little jumps (13.1 - 17.5)
  if (t < 17.5) {
    const hop = Math.abs(Math.sin(Math.PI * (t - 13.1) * 1.7 + seed));
    return { ...base, y: hop * 0.04, pose: roundPose({ legs: "stand", hip: 700, lean: -3, headTilt: -10, arm: "up", armK: 0.85,
      expr: "happy", look: lookAtStone, tail: 24 + 4 * Math.sin(t * 5 + seed), squash: 0.05 * (1 - hop), blink: 0 }) };
  }
  // ---- the old one speaks: they settle and turn to her (17.5 - 30.0)
  if (t < 30.0) {
    const u = smooth((t - 17.8) / 0.7);
    return { ...base, pose: roundPose({ legs: "stand", hip: 700, lean: 2, headTilt: 8 - 6 * u, arm: "hip",
      expr: t > 25.0 ? "curious" : "neutral", look: u > 0.5 ? 0.7 : lookAtStone, tail: 10 - 6 * u, earBack: 0.1,
      blink: blinkAt(t, 3.0, seed) }) };
  }
  // ---- "nadie respondió": every head down (30.0 - end)
  const u2 = smooth((t - 30.3) / 0.9);
  return { ...base, pose: roundPose({ legs: "stand", hip: 694, lean: 6 * u2, headTilt: 14 * u2, arm: "hip", expr: "sad",
    look: 0.2, tail: -8, earBack: 0.35 + 0.2 * u2, blink: blinkAt(t, 3.4, seed) }) };
};

/** the cat: crosses the row, low and unhurried, while the narrator says he comes every night */
type CatShot = { x: number; y: number; z: number; pose: CatPose; mirror: boolean };
const roundCat = (p: CatPose): CatPose => ({
  hip: Math.round((p.hip ?? 660) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});

export const catAt = (t: number): CatShot => {
  const u = smooth((t - CAT_WALK[0]) / (CAT_WALK[1] - CAT_WALK[0]));
  const x = CAT_START_X + (CAT_END_X - CAT_START_X) * u;
  const ph = ((CAT_START_X - x) / 0.62) % 1;
  return { x, y: 0, z: CAT_Z, mirror: true, pose: roundCat({ legs: "walk", phase: ph, hip: 652, lean: 7, headTilt: -8,
    arm: "down", expr: "determined", look: -1, tail: -12 + 6 * Math.sin(t * 1.7), blink: 0 }) };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** a brass bell standing on the stone: the whole 256 canvas is the bell */
const bellDraw = (p: Pen) => {
  const g = p.g;
  g.lineJoin = "round"; g.strokeStyle = "#241726"; g.lineWidth = 9;
  // the loop on top
  g.strokeStyle = "#241726"; g.lineWidth = 7;
  g.beginPath(); g.arc(128, 42, 17, 0, Math.PI * 2); g.stroke();
  // body
  g.fillStyle = "#e8c45a";
  g.beginPath(); g.moveTo(128, 52); g.bezierCurveTo(84, 56, 74, 96, 68, 168); g.lineTo(188, 168);
  g.bezierCurveTo(182, 96, 172, 56, 128, 52); g.closePath(); g.fill(); g.stroke();
  // the rim
  g.fillStyle = "#f2d77e";
  g.beginPath(); g.ellipse(128, 168, 62, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  // the clapper
  g.fillStyle = "#8a6a24";
  g.beginPath(); g.arc(128, 186, 13, 0, Math.PI * 2); g.fill(); g.stroke();
  // highlight
  g.fillStyle = "rgba(255,250,220,0.75)";
  g.beginPath(); g.ellipse(104, 104, 9, 24, -0.2, 0, Math.PI * 2); g.fill();
};

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  const mouse = (st: Shot, kind: MouseKind, h: number, sz: number) => {
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + h * 0.5, st.z));
    const [w, hh, k] = tier(d);
    // a mirrored card flips head pitch and eye direction, so author them again in screen terms
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `${kind}|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror, scale: sz,
      draw: (pen) => mouseSide(pen, { ...pose, light: light2D(cam) }, kind), size: [w, hh, k] });
    if (st.y < 0.4) blob(out, st.x, st.y, st.z, sz * 2.2, 1);
  };

  if (s.young) mouse(youngAt(t), "field", 0.55, 0.34);
  if (s.old) mouse(oldAt(t), "old", 0.55, 0.34);
  if (s.crowd) for (let i = 0; i < CROWD.length; i++) mouse(crowdAt(i, t), "field", 0.55, 0.34);

  if (s.cat) {
    const st = catAt(t);
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + 0.55, st.z));
    const [w, hh, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `cat|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror, scale: 0.55,
      draw: (pen) => catSide(pen, { ...pose, light: light2D(cam) }), size: [w, hh, k] });
    blob(out, st.x, 0, st.z, 1.3, 1);
  }

  // the bell: in the young one's paw until 27.5, then standing on the stone for the rest
  if (s.bell && t >= 28.4) out.fx.push({ key: "bell", cw: 256, ch: 256, draw: bellDraw, x: BELL[0], y: BELL[1], z: BELL[2], w: 0.19, h: 0.19, soft: false });
  return out;
};

export { FPS };
