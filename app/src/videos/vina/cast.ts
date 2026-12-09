// The cast of "El ciervo y la viña": one deer (deer.ts) in the engine's vineyard (Pool/Actor/Fx machinery from
// the bridge short), the vine curtain he hides behind and eats, the hunters' shadow and the dust. Every pose is
// a pure function of the narration time.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { deerSide, DeerPose, COAT, BELLY } from "./deer";
import {
  FPS, SHOTS, HIDE, LEAVES_Z, WALK_T, HUNT1_T, HUNT2_T, EAT_T, STRIP_T, SPOT_T, BOLT_T, BOLT_END, OPEN_X,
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

/** the stag of the fable: hidden by the vine, then eating the very leaves that hide him */
export const deerAt = (t: number): Shot => {
  const fur = COAT_H, tip = BELLY_H;
  const HX = HIDE[0], HZ = HIDE[2];
  // ---- trotting in from the left, along the row (0.15 - 2.55 s)
  if (t < WALK_T[1]) {
    const u = smooth(clamp01((t - WALK_T[0]) / (WALK_T[1] - WALK_T[0])));
    const x = -1.65 + (HX + 1.65) * u;
    const ph = ((x + 1.65) / 0.46) % 1;
    return { x, y: 0, z: HZ + 0.18 * (1 - u), mirror: false,
      pose: roundPose({ legs: "walk", phase: ph, hip: 560, lean: 3, headTilt: -4, arm: "down",
        expr: "curious", tail: 10 + 3 * Math.sin(t * 2.6), blink: blinkAt(t, 2.8), fur, tip }) };
  }
  // ---- pressed in behind the leaf curtain, scanning the path (2.55 - 7.30 s)
  if (t < HUNT1_T[0]) {
    const u = smooth((t - WALK_T[1]) / 0.8);
    const scan = Math.sin((t - 3.0) * 0.85) * 0.5 + Math.sin((t - 4.4) * 1.9) * 0.18;
    const flick = Math.sin((t - 2.8) * 5.2) * 0.5 + 0.5;
    return { x: HX + 0.05 * u, y: 0, z: HZ, mirror: false,
      pose: roundPose({ legs: "stand", hip: 574 - 66 * u, lean: 4 + 3 * u, headTilt: -4 - 6 * u + 2 * flick,
        arm: "down", expr: u > 0.6 ? "curious" : "neutral", tail: 8 - 4 * u, look: scan,
        earBack: 0.12 * flick, blink: blinkAt(t, 3.1, 0.6), fur, tip }) };
  }
  // ---- the hunters pass: he freezes flat, ears bolted back (7.30 - 9.30 s)
  if (t < 9.3) {
    const snap = smooth((t - HUNT1_T[0]) / 0.22);
    const tremble = Math.sin((t - HUNT1_T[0]) * 17) * Math.exp(-(t - HUNT1_T[0]) * 1.4);
    return { x: HX + 0.05, y: 0, z: HZ, mirror: false,
      pose: roundPose({ legs: "crouch", hip: 508 - 44 * snap + 2 * tremble, lean: 6 - 4 * snap,
        headTilt: -10 - 8 * snap + 1.5 * tremble, arm: "down", expr: snap > 0.3 ? "shock" : "curious",
        tail: 2, earBack: 0.95 * snap, look: 0.35, squash: 0.08 * snap, blink: 0, fur, tip }) };
  }
  // ---- "no lo vieron": he lets the air out (9.30 - 12.95 s)
  if (t < EAT_T[0]) {
    const rel = smooth((t - 9.3) / 1.1);
    const breath = Math.sin((t - 9.6) * 1.9) * 0.5 + 0.5;
    return { x: HX + 0.05, y: 0, z: HZ, mirror: false,
      pose: roundPose({ legs: "stand", hip: 464 + 96 * rel, lean: 2 + 2 * breath, headTilt: -18 + 14 * rel - 3 * breath,
        arm: "down", expr: rel > 0.55 ? "curious" : "shock", tail: 4 + 4 * rel, look: 0.2 + 0.3 * (1 - rel),
        earBack: 0.95 * (1 - rel) + 0.1, squash: 0.08 * (1 - rel), blink: blinkAt(t, 2.7, 0.2), fur, tip }) };
  }
  // ---- head down in the leaves, eating (12.95 - 21.75 s)
  if (t < 21.75) {
    const down = smooth((t - EAT_T[0]) / 0.55);
    const fast = t > 18.5 ? 9.6 : 7.2;
    const chew = Math.sin((t - EAT_T[0]) * fast) * 0.5 + 0.5;
    const tug = Math.sin((t - EAT_T[0]) * 2.1) * 0.5 + 0.5;
    return { x: HX + 0.05, y: 0, z: HZ, mirror: false,
      pose: roundPose({ legs: "stand", hip: 560 - 34 * down + 5 * chew, lean: 4 + 20 * down,
        headTilt: -8 - 40 * down + 7 * chew, arm: "down", expr: tug > 0.62 ? "happy" : "neutral",
        tail: 6 + 6 * tug, look: -0.6 * down, tongue: chew > 0.86, earBack: 0.08,
        squash: 0.02 * chew, blink: t < 19.5 ? blinkAt(t, 3.3, 1.1) : 0, fur, tip }) };
  }
  // ---- "al volver, los cazadores": his head snaps up (21.75 - 28.51 s)
  if (t < BOLT_T) {
    const up = smooth((t - 21.75) / 0.3);
    const spot = smooth((t - SPOT_T) / 0.6);
    const fear = Math.sin((t - 22.2) * 9.0) * 0.5 + 0.5;
    return { x: HX + 0.05 - 0.06 * spot, y: 0, z: HZ, mirror: false,
      pose: roundPose({ legs: "stand", hip: 526 + 34 * up - 46 * spot, lean: 8 - 12 * up + 4 * fear,
        headTilt: -48 + 58 * up - 10 * spot, arm: "down", expr: up > 0.4 ? (spot > 0.4 ? "strain" : "shock") : "neutral",
        tail: 0, earBack: 0.55 + 0.4 * spot, look: 0.3 - 0.5 * spot, squash: 0.06 * spot,
        blink: 0, fur, tip }) };
  }
  // ---- he bolts into the open: nowhere left to hide (28.51 - 30.85 s)
  if (t < BOLT_END) {
    const u = clamp01((t - BOLT_T) / (BOLT_END - BOLT_T));
    const x = HX + 0.05 + (OPEN_X - HX - 0.05) * smooth(u);
    const ph = ((x - HX) / 0.62) % 1;
    return { x, y: 0, z: HZ - 0.10 * u, mirror: false,
      pose: roundPose({ legs: "run", phase: ph, hip: 556 + 12 * Math.abs(Math.sin(t * 7.5)), lean: 18,
        headTilt: 16, arm: "down", expr: "shock", tail: 22, earBack: 0.9, look: 0.2, fur, tip }) };
  }
  // ---- stopped in the open, exposed (30.85 s ->)
  const u = smooth((t - BOLT_END) / 0.7);
  const look = Math.sin((t - 30.9) * 1.7) * 0.7;
  return { x: OPEN_X, y: 0, z: HZ - 0.10, mirror: false,
    pose: roundPose({ legs: "stand", hip: 566 - 40 * (1 - u), lean: 10 - 6 * u, headTilt: 4 - 12 * u,
      arm: "down", expr: u > 0.5 ? "sad" : "shock", tail: -4, earBack: 0.6 * (1 - 0.4 * u), look,
      squash: 0.05 * (1 - u), blink: blinkAt(t, 2.4, 0.3), fur, tip }) };
};

// ---------------- props: the vine curtain he eats, the hunters' shadow, dust ----------------
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** one clump of vine leaves, 256 x 256 (three silhouettes by seed) */
const leafCluster = (p: Pen, seed: number) => {
  const g = p.g;
  const n = 9 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const a = hh(i, seed) * Math.PI * 2, d = 22 + hh(i, seed + 7) * 62;
    const cx = 128 + Math.cos(a) * d, cy = 132 + Math.sin(a) * d * 0.85;
    const r = 24 + hh(i, seed + 13) * 22, tilt = (hh(i, seed + 3) - 0.5) * 1.1;
    const pts: [number, number][] = [];
    for (let k = 0; k < 10; k++) {
      const b = (k / 10) * Math.PI * 2, rr = r * (k % 2 ? 0.82 : 1.0);
      pts.push([cx + rr * Math.cos(b) * Math.cos(tilt) - rr * Math.sin(b) * Math.sin(tilt),
        cy + rr * Math.sin(b) * Math.cos(tilt) + rr * Math.cos(b) * Math.sin(tilt)]);
    }
    const lit = ["#6f9c3c", "#5d8a33", "#7fae4a", "#4f7a2c"][(i + seed) % 4];
    p.poly(pts, lit, 5);
    g.strokeStyle = "rgba(36,23,38,0.35)"; g.lineWidth = 2.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(cx - r * 0.45, cy + r * 0.2); g.lineTo(cx + r * 0.5, cy - r * 0.15); g.stroke();
  }
};

/** the stripped sarmiento left where a clump was eaten, 256 x 256 */
const bareStem = (p: Pen, seed: number) => {
  const g = p.g;
  g.lineCap = "round"; g.lineJoin = "round";
  const arm = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    g.strokeStyle = "#241726"; g.lineWidth = w + 5;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = "#7a5334"; g.lineWidth = w;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  };
  const bx = 118 + (seed % 3) * 8, by = 234;
  arm(bx, by, bx + 10, 60, 7);
  for (let i = 0; i < 3; i++) {
    const y = 190 - i * 46, side = i % 2 ? 1 : -1;
    arm(bx + 8, y, bx + 8 + side * (46 + hh(i, seed) * 26), y - 34 - hh(i, seed + 5) * 22, 5);
  }
  arm(bx + 8, 120, bx + 8 + (seed % 2 ? 1 : -1) * 54, 92, 4);
};

/** a heap of stripped leaves on the dirt, 256 x 256 (soft edge) */
const leafHeap = (p: Pen) => {
  const g = p.g;
  g.save();
  g.filter = "blur(3px)";
  p.poly([[24, 228], [48, 176], [96, 150], [150, 148], [206, 176], [232, 228]].reduce((acc: [number, number][], v) => acc.concat([v as [number, number]]), []), "#5d8a33", 6);
  for (let i = 0; i < 9; i++) {
    const x = 46 + hh(i, 3) * 164, y = 168 + hh(i, 5) * 52;
    p.ell(x, y, 16 + hh(i, 9) * 10, 11 + hh(i, 11) * 7, ["#6f9c3c", "#4f7a2c", "#7fae4a"][i % 3], 0);
  }
  g.restore();
};

/** one leaf falling, 128 x 128 */
const fallLeaf = (p: Pen, rot: number) => {
  p.rot = [rot, 64, 64];
  p.poly([[64, 18], [92, 52], [96, 84], [64, 112], [32, 84], [36, 52]], "#6f9c3c", 5);
  p.stroke([[64, 30], [64, 100]], 3, "rgba(36,23,38,0.5)");
  p.rot = null;
};

/** the hunters' shadow sweeping the ground: a long soft band, 256 x 128 */
const hunterShadow = (p: Pen) => {
  const g = p.g;
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, "rgba(42,26,30,0)");
  gr.addColorStop(0.28, "rgba(42,26,30,0.52)");
  gr.addColorStop(0.72, "rgba(42,26,30,0.52)");
  gr.addColorStop(1, "rgba(42,26,30,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  const vy = g.createLinearGradient(0, 0, 0, 128);
  vy.addColorStop(0, "rgba(42,26,30,0.35)");
  vy.addColorStop(0.4, "rgba(42,26,30,0)");
  vy.addColorStop(1, "rgba(42,26,30,0)");
  g.fillStyle = vy; g.fillRect(0, 0, 256, 128);
};

// ---------------- the vine curtain: 17 clumps, eaten one by one ----------------
type Clump = { x: number; y: number; z: number; s: number; seed: number; gone: number };
const CLUMPS: Clump[] = (() => {
  const out: Clump[] = [];
  const cols = [0.45, 0.70, 0.95, 1.20, 1.45, 1.70, 1.95];
  const rows = [0.45, 0.75, 1.05, 1.35];
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < cols.length; c++) {
    const x = cols[c] + (hh(r * 7 + c, 1) - 0.5) * 0.10, y = rows[r] + (hh(r * 7 + c, 2) - 0.5) * 0.10;
    // the wall covers his body only: his head and antlers stay clear above it
    out.push({ x, y, z: LEAVES_Z + 0.055 * r + (hh(r * 7 + c, 3) - 0.5) * 0.08, s: 0.30 + hh(r * 7 + c, 4) * 0.10, seed: (r * 7 + c) % 5, gone: 0 });
  }
  // eating order: the lowest and the nearest to the muzzle go first
  const order = out.map((c, i) => ({ i, k: Math.abs(c.x - 1.35) * 1.25 + Math.abs(c.y - 1.25) * 0.85 })).sort((a, b) => a.k - b.k);
  const t0 = STRIP_T[0], t1 = STRIP_T[1];
  order.forEach((o, n) => { out[o.i].gone = t0 + ((t1 - t0) * n) / Math.max(1, order.length - 1) + (hh(n, 9) - 0.5) * 0.12; });
  return out;
})();

export type Stage = { places: Place[]; fx: FxPlace[] };

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);

  if (s.deer) {
    const st = deerAt(t), h = 1.95;
    const d = cam.pos.distanceTo(tmp.set(st.x, st.y + h * 0.5, st.z));
    const [w, hh2, k] = tier(d);
    const p0 = st.pose;
    const pose = st.mirror ? { ...p0, headTilt: -(p0.headTilt ?? 0), look: -(p0.look ?? 0) } : p0;
    out.places.push({ key: `deer|${JSON.stringify(pose)}`, x: st.x, y: st.y, z: st.z, mirror: st.mirror,
      draw: (pen) => deerSide(pen, { ...pose, light: light2D(cam) }), size: [w, hh2, k] });
    blob(out, st.x, 0, st.z, 1, 1);
  }

  // ---- the vine curtain: leaves while they last, sarmientos once he has eaten them
  if (id !== 12) {
    for (const c of CLUMPS) {
      if (t < c.gone) {
        out.fx.push({ key: `leafclump|c${c.seed}|${c.s.toFixed(2)}`, cw: 256, ch: 256,
          draw: (p) => leafCluster(p, c.seed), x: c.x, y: c.y, z: c.z, w: c.s * 1.32, h: c.s * 1.32, rot: (hh(c.seed, 21) - 0.5) * 0.2 });
      } else {
        out.fx.push({ key: `stem|c${c.seed}`, cw: 256, ch: 256,
          draw: (p) => bareStem(p, c.seed), x: c.x, y: c.y - 0.05, z: c.z, w: c.s * 1.05, h: c.s * 1.05 });
      }
    }
  }

  // ---- leaves knocked loose while he strips the vine
  for (let i = 0; i < 10; i++) {
    const t0 = STRIP_T[0] + i * 0.72;
    const u = (t - t0) / 1.15;
    if (u <= 0 || u >= 1) continue;
    const pu = q(u, 30);
    const x0 = 0.35 + hh(i, 31) * 1.5;
    out.fx.push({ key: `fall${i}|${pu}`, cw: 128, ch: 128, draw: (p) => fallLeaf(p, pu * 5.5 * (i % 2 ? 1 : -1)),
      x: x0 + 0.12 * Math.sin(u * 6 + i), y: 1.55 - 1.42 * u, z: LEAVES_Z - 0.1 + 0.2 * hh(i, 33),
      w: 0.16, h: 0.16 });
  }

  // ---- the heap of stripped leaves between his hooves
  if (t > 14.2 && id !== 12) {
    const u = clamp01((t - 14.2) / 6.2);
    out.fx.push({ key: "heap", cw: 256, ch: 256, draw: leafHeap, x: HIDE[0] + 0.26, y: 0.04, z: HIDE[2] + 0.40,
      w: 0.42 + 0.5 * u, h: 0.28 + 0.3 * u, flat: true, rot: 0.1, soft: true });
  }

  // ---- the hunters' shadow crossing the ground (twice)
  const sweep = (t0: number, t1: number) => {
    const u = (t - t0) / (t1 - t0);
    if (u < 0 || u >= 1) return;
    const x = -3.6 + 9.2 * u;
    out.fx.push({ key: "hunters", cw: 256, ch: 128, draw: hunterShadow, x, y: 0.03, z: HIDE[2] + 2.10,
      w: 3.0, h: 1.7, flat: true, rot: 0.05, soft: true });
  };
  sweep(HUNT1_T[0], HUNT1_T[1]);
  sweep(HUNT2_T[0], HUNT2_T[1]);

  // ---- dust: he bolts
  for (const [t0, sx, sc] of [[BOLT_T + 0.05, HIDE[0], 0.8], [BOLT_T + 0.45, HIDE[0] + 0.9, 1.0], [BOLT_T + 0.9, HIDE[0] + 1.9, 1.1]] as const) {
    const u = (t - t0) / 0.5;
    if (u >= 0 && u < 1) {
      const pu = q(u, 30);
      out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, pu), x: sx, y: 0.08, z: HIDE[2] + 0.15,
        w: sc + u * 0.9, h: sc + u * 0.9, soft: false });
    }
  }
  return out;
};
export { FPS };
