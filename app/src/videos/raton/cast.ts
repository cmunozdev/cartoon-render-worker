// The fable's cast: two mice and the farm cat, flat lit cards in the 3D vineyard (engine Pool/Actor/Fx machinery
// from the bridge short). Cards face screen-right as drawn; the cousin and the cat walk in mirrored (facing left).
// The cheese is a card on the ground and the burrow is a flat card painted into the soil.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { mouseSide, MousePose, MouseKind } from "./mouse";
import { catSide, CatPose } from "./cat";
import {
  FPS, SHOTS, FIELD, CITY_STAND, CITY_ENTER_X, CITY_WALK, CAT_WALK, CAT_STAND, CAT_LUNGE,
  CHEESE, BURROW, RUN, clamp01, smooth,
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

/** the field mouse: eats, listens, offers, freezes, runs, and finally sits by his burrow */
export const fieldAt = (t: number): Shot => {
  const X = FIELD[0], Z = FIELD[2];
  // ---- eating wheat, happy, alone (0 - 6.2)
  if (t < 6.2) {
    const ch = Math.abs(Math.sin(t * 6.4));
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "sit", hip: 712, lean: 8, headTilt: -24 - ch * 4, arm: "reach", armK: 0.5,
      expr: "happy", prop: "grain", tail: 6 + 5 * Math.sin(t * 2.2), blink: blinkAt(t, 2.9), squash: ch * 0.04 }) };
  }
  // ---- the cousin arrives: he looks up, curious (6.2 - 12.9)
  if (t < 12.9) {
    const u = smooth((t - 6.2) / 0.9);
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: 2, headTilt: 6 + 24 * u, arm: "hip",
      expr: t > 10.6 ? "neutral" : "curious", tail: 14, earBack: 0.1, blink: blinkAt(t, 2.6, 0.4) }) };
  }
  // ---- the boasting: he shrinks a little (12.9 - 15.9)
  if (t < 15.9) {
    const u = smooth((t - 12.9) / 0.8);
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "stand", hip: 700 - 8 * u, lean: -3 * u, headTilt: 8 - 10 * u, arm: "hip",
      expr: "sad", tail: 4 - 12 * u, earBack: 0.2 + 0.2 * u, blink: blinkAt(t, 3.4) }) };
  }
  // ---- he offers his grain (16.0 - 18.0)
  if (t < 18.0) {
    const u = smooth((t - 16.0) / 0.55);
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: 4, headTilt: 12, arm: "reach", armK: 0.35 + 0.5 * u,
      expr: "happy", prop: "grain", tail: 18 + 6 * Math.sin(t * 3) }) };
  }
  // ---- the cousin spits it out: he freezes, ears up (18.0 - 19.8)
  if (t < 19.8) {
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: -2, headTilt: 6, arm: "reach", armK: 0.3,
      expr: "neutral", tail: 8, earBack: 0, blink: 0 }) };
  }
  // ---- the cheese comes out: he leans in, half tempted (19.8 - 21.5)
  if (t < 21.5) {
    const u = smooth((t - 19.8) / 0.8);
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "stand", hip: 700, lean: 6 * u, headTilt: 10 + 8 * u, arm: "reach", armK: 0.4,
      expr: "curious", tail: 12 + 8 * u, blink: blinkAt(t, 2.4) }) };
  }
  // ---- the cat: both freeze (21.5 - 24.1)
  if (t < 24.1) {
    const look = t < 22.6 ? 0.9 : -0.3;
    return { x: X, y: 0, z: Z, mirror: false, pose: roundPose({ legs: "crouch", hip: 690, lean: -4, headTilt: 4, arm: "back",
      expr: "shock", tail: -18, earBack: 0.5, look, squash: 0.1 }) };
  }
  // ---- the bolt to the burrow (24.1 - 26.0)
  if (t < 26.0) {
    const u = smooth((t - RUN[0]) / (RUN[1] - RUN[0]));
    const x = X + (BURROW[0] - X) * u, z = Z + (BURROW[2] - Z) * u;
    return { x, y: 0, z, mirror: false, pose: roundPose({ legs: "run", phase: (t * 8) % 1, hip: 690, lean: 14, headTilt: 8, arm: "reach", armK: 0.8,
      expr: "strain", tail: -8, earBack: 0.45, squash: 0.06 }) };
  }
  // ---- "allí se come con miedo": sitting at the burrow mouth, calm (26.0 - end)
  const u2 = smooth((t - 29.0) / 1.0);
  return { x: BURROW[0] + 0.06, y: 0, z: BURROW[2] - 0.06, mirror: true,
    pose: roundPose({ legs: "sit", hip: 712, lean: 2, headTilt: 6 - 4 * u2, arm: "hip", expr: t > 28.9 ? "sad" : "neutral",
      tail: 10, earBack: 0.15, blink: blinkAt(t, 3.2) }) };
};

/** the city cousin: walks in, sneers, boasts, tastes, spits, produces the cheese, panics, runs */
export const cityAt = (t: number): Shot => {
  const X = CITY_STAND[0], Z = CITY_STAND[2];
  // ---- walking in up the row, facing left (mirror) (6.2 - 9.6)
  if (t < CITY_WALK[1]) {
    const u = smooth((t - CITY_WALK[0]) / (CITY_WALK[1] - CITY_WALK[0]));
    const x = CITY_ENTER_X + (X - CITY_ENTER_X) * u, z = 0.55 + (Z - 0.55) * u;
    const ph = ((CITY_ENTER_X - x) / 0.42) % 1;
    return { x, y: 0, z, mirror: true, pose: roundPose({ legs: "walk", phase: ph, hip: 700, lean: 4, headTilt: 8, arm: "hip",
      expr: "smug", tail: 16 + 6 * Math.sin(t * 5), blink: 0 }) };
  }
  // ---- "¿comes esto?" he turns the grain over: disdain (9.6 - 12.9)
  if (t < 12.9) {
    const u = smooth((t - 10.7) / 0.6);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 700, lean: -2, headTilt: 12, arm: "reach", armK: 0.2 + 0.45 * u,
      expr: "disdain", prop: u > 0.5 ? "grain" : null, tail: 22, look: -0.6, blink: 0 }) };
  }
  // ---- "en la ciudad hay pastel y queso": chest out, grand gesture (12.9 - 15.9)
  if (t < 15.9) {
    const w = Math.sin((t - 12.9) * 3.2);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 700, lean: -5, headTilt: -18, arm: "up", armK: 0.9,
      expr: "smug", tail: 26 + 8 * w, blink: blinkAt(t, 2.8) }) };
  }
  // ---- he takes the offered grain and tastes it (15.9 - 18.0)
  if (t < 18.0) {
    const u = smooth((t - 15.9) / 0.6);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 700, lean: 6 * u, headTilt: 12 - 18 * u, arm: "reach", armK: 0.65,
      expr: u > 0.6 ? "disdain" : "neutral", prop: "grain", tail: 14, blink: 0 }) };
  }
  // ---- he spits it out: head shake, tongue, cheeks (18.0 - 19.8)
  if (t < 19.8) {
    const w = Math.sin((t - 18.0) * 26);
    return { x: X + w * 0.02, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 700, lean: -6, headTilt: -10 + w * 8, arm: "wave", armK: 0.6,
      expr: "strain", tongue: true, tail: 20, earBack: 0.25, squash: Math.abs(w) * 0.06 }) };
  }
  // ---- "sacó un trozo de queso": proud, holds it up (19.8 - 21.5)
  if (t < 21.5) {
    const u = smooth((t - 19.8) / 0.7);
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "stand", hip: 700, lean: -3, headTilt: -8, arm: "up", armK: 0.95,
      expr: "smug", prop: u > 0.45 ? "cheese" : null, tail: 24, blink: 0 }) };
  }
  // ---- the cat: shock (21.5 - 24.1)
  if (t < 24.1) {
    return { x: X, y: 0, z: Z, mirror: true, pose: roundPose({ legs: "crouch", hip: 690, lean: -6, headTilt: 2, arm: "back",
      expr: "shock", tail: -20, earBack: 0.55, look: 0.8, squash: 0.1 }) };
  }
  // ---- the bolt (24.1 - 26.0)
  const u = smooth((t - RUN[0]) / (RUN[1] - RUN[0]));
  const x = X + (BURROW[0] + 0.12 - X) * u, z = Z + (BURROW[2] - Z) * u;
  return { x, y: 0, z, mirror: true, pose: roundPose({ legs: "run", phase: (t * 8 + 0.5) % 1, hip: 690, lean: 12, headTilt: 6, arm: "reach", armK: 0.8,
    expr: "strain", tail: -6, earBack: 0.5, squash: 0.05 }) };
};

/** the cat: stalks up the row, lunges, then puts his nose on the cheese */
type CatShot = { x: number; y: number; z: number; pose: CatPose; mirror: boolean };
const roundCat = (p: CatPose): CatPose => ({
  hip: Math.round((p.hip ?? 660) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: p.blink ?? 0, look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});

export const catAt = (t: number): CatShot => {
  // ---- stalking in from the right, low and slow (21.55 - 23.3)
  if (t < 24.1) {
    const u = smooth((t - CAT_WALK[0]) / (CAT_WALK[1] - CAT_WALK[0]));
    const x = 4.35 + (CAT_STAND[0] - 4.35) * u, z = 0.05;
    const ph = ((4.35 - x) / 0.7) % 1;
    return { x, y: 0, z, mirror: true, pose: roundCat({ legs: "walk", phase: ph, hip: 648, lean: 6, headTilt: -12, arm: "down",
      expr: "determined", tail: -10, look: 0.7, blink: 0 }) };
  }
  // ---- the pounce towards them (24.1 - 25.6)
  if (t < 25.6) {
    const u = smooth((t - 24.1) / 1.2);
    return { x: CAT_STAND[0] + (CAT_LUNGE[0] - CAT_STAND[0]) * u, y: 0, z: CAT_STAND[2] + (CAT_LUNGE[2] - CAT_STAND[2]) * u, mirror: true,
      pose: roundCat({ legs: "crouch", hip: 620, lean: 18, headTilt: -18, arm: "reach", armK: 0.9, expr: "determined", tail: -16, squash: 0.08 }) };
  }
  // ---- "el queso quedó en el suelo": nose down on the cheese (26.0 - end)
  const u = smooth((t - 26.0) / 0.9);
  return { x: 1.92, y: 0, z: 0.86, mirror: true,
    pose: roundCat({ legs: "crouch", hip: 648 - 26 * u, lean: 20 + 18 * u, headTilt: 34 + 18 * u, arm: "down", expr: "curious", tail: 6 + 4 * Math.sin(t * 2), look: 0.7, blink: 0 }) };
};

export type Stage = { places: Place[]; fx: FxPlace[] };

/** a chunky wedge of cheese standing on the ground: the whole 256 canvas is the cheese */
const cheeseDraw = (p: Pen) => {
  const g = p.g;
  g.lineJoin = "round"; g.strokeStyle = "#241726"; g.lineWidth = 9;
  // the body of the wedge
  g.fillStyle = "#f2ca5c";
  g.beginPath(); g.moveTo(14, 232); g.lineTo(196, 44); g.lineTo(246, 176); g.lineTo(70, 250); g.closePath(); g.fill(); g.stroke();
  // the rind along the top-left edge
  g.fillStyle = "#e0b445";
  g.beginPath(); g.moveTo(14, 232); g.lineTo(196, 44); g.lineTo(214, 74); g.lineTo(34, 250); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(14, 232); g.lineTo(196, 44); g.lineTo(214, 74); g.lineTo(34, 250); g.closePath(); g.stroke();
  // holes
  g.fillStyle = "#c99a33";
  for (const [x, y, r] of [[120, 186, 15], [168, 128, 11], [96, 214, 9], [206, 176, 8]] as const) {
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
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
    if (st.y < 0.4) blob(out, st.x, 0, st.z, sz * 2.2, 1);
  };

  if (s.field) mouse(fieldAt(t), "field", 0.55, 0.34);
  if (s.city) mouse(cityAt(t), "city", 0.55, 0.34);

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

  // the cheese: in the cousin's paw until 21.4, then standing on the ground for the rest
  if (t >= 21.4) out.fx.push({ key: "cheese", cw: 256, ch: 256, draw: cheeseDraw, x: CHEESE[0], y: 0.13, z: CHEESE[2], w: 0.26, h: 0.26, soft: false });
  // the burrow mouth is in the ground from the bolt onwards
  if (t >= 24.0) out.fx.push({ key: "burrow", cw: 256, ch: 256, draw: burrowDraw, x: BURROW[0], y: BURROW[1], z: BURROW[2], w: 0.62, h: 0.42, flat: true, rot: 0.1 });

  // landing dust when the two dive in
  const lu = (t - 25.85) / 0.4;
  if (lu >= 0 && lu < 1) {
    const pu = q(lu, 30);
    out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: BURROW[0] + 0.1, y: 0.02, z: BURROW[2], w: 0.46 + lu * 0.5, h: 0.46 + lu * 0.5, soft: false });
  }
  return out;
};

export { FPS };
