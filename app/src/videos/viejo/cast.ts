// The cast of "El gato y el ratón viejo": a grey tabby cat (cat.ts) and an old field mouse (mouse.ts),
// both flat lit cards in the 3D vineyard (engine Pool/Actor/Fx machinery from the bridge short).
// The cat is a yaw-only billboard, always in profile facing screen-left (mirror); the mouse walks out of
// his hole facing screen-right. Everything here is a pure function of the frame.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { catSide, CatPose } from "./cat";
import { mouseSide, MousePose, MouseKind } from "./mouse";
import {
  FPS, SHOTS, CAT, CAT_FROM, WALK, BURROW, MOUSE, RISE, RUN_IN, clamp01, smooth, easeOut,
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

// ---------------- the flour sack ----------------
/** a cloth sack of flour leaning by the pergola post, 200 x 300, ink outline and one shade tone */
const sackDraw = (p: Pen) => {
  const g = p.g;
  g.lineJoin = "round"; g.strokeStyle = "#241726"; g.lineWidth = 7;
  // body: wide at the base, gathered at the neck
  const body: [number, number][] = [[24, 288], [14, 214], [26, 148], [58, 104], [96, 96], [140, 104], [172, 150], [184, 222], [176, 288]];
  const path = () => {
    g.beginPath(); g.moveTo(body[0][0], body[0][1]);
    for (let i = 1; i < body.length; i++) g.lineTo(body[i][0], body[i][1]);
    g.closePath();
  };
  path();
  g.fillStyle = "#e9d9b8"; g.fill();
  g.save(); g.clip();
  g.fillStyle = "#cdb78d";
  g.beginPath(); g.ellipse(18, 220, 58, 130, 0.1, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#bfa677"; g.lineWidth = 5;
  for (const [x0, y0, x1, y1] of [[62, 130, 54, 286], [120, 112, 128, 286], [152, 150, 160, 286]] as const) {
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 5, (y0 + y1) / 2, x1, y1); g.stroke();
  }
  g.fillStyle = "#f4ead0"; g.strokeStyle = "#241726"; g.lineWidth = 4;
  g.beginPath(); g.rect(72, 176, 54, 46); g.fill(); g.stroke();
  g.strokeStyle = "#a98f66"; g.setLineDash([4, 4]); g.beginPath(); g.rect(77, 181, 44, 36); g.stroke(); g.setLineDash([]);
  g.restore();
  path(); g.stroke();
  // gathered neck and its rope
  g.fillStyle = "#e2cda3";
  g.beginPath(); g.moveTo(58, 106); g.quadraticCurveTo(70, 66, 100, 60); g.quadraticCurveTo(132, 66, 142, 106);
  g.quadraticCurveTo(100, 122, 58, 106); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "#7d5a33"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(62, 100); g.quadraticCurveTo(100, 114, 138, 98); g.stroke();
  g.beginPath(); g.moveTo(100, 110); g.quadraticCurveTo(96, 128, 110, 138); g.stroke();
  // two little ears of cloth at the top
  g.fillStyle = "#e9d9b8"; g.strokeStyle = "#241726"; g.lineWidth = 4;
  g.beginPath(); g.moveTo(88, 62); g.lineTo(74, 30); g.lineTo(104, 52); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(112, 60); g.lineTo(128, 30); g.lineTo(126, 62); g.closePath(); g.fill(); g.stroke();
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

/** the old mouse: surfaces, studies the cat from the ground up, calls the bluff, bolts home */
export const mouseAt = (t: number): MouseShot => {
  // ---- still in the hole before he shows up
  if (t < RISE[0]) return null;
  // ---- the head comes up out of the hole
  if (t < RISE[1]) {
    const u = smooth((t - RISE[0]) / (RISE[1] - RISE[0]));
    return { x: MOUSE[0], y: -0.20 * (1 - u), z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: -4, headTilt: 10 - 24 * u, arm: "hip", expr: "curious", tail: 4, blink: 0 }) };
  }
  // ---- up, ears forward, checking the still cat (14.15 - 16.02)
  if (t < 16.02) {
    const u = smooth((t - RISE[1]) / 0.7);
    return { x: MOUSE[0], y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: 2, headTilt: -14 + 12 * u, arm: "hip", expr: "curious",
        tail: 8 + 4 * Math.sin(t * 2.4), earBack: 0.1, blink: blinkAt(t, 2.8, 0.3) }) };
  }
  // ---- "miró las orejas": he cranes up at the cat's head
  if (t < 16.98) {
    const u = smooth((t - 16.02) / 0.4);
    return { x: MOUSE[0], y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: -3 - 3 * u, headTilt: -6 + 40 * u, arm: "hip", expr: "curious",
        tail: 12, earBack: 0, look: 0.8, blink: 0 }) };
  }
  // ---- "miró las patas": down at the paws
  if (t < 18.36) {
    const u = smooth((t - 17.46) / 0.35);
    return { x: MOUSE[0], y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: 5 * u, headTilt: 34 - 62 * u, arm: "hip", expr: "curious",
        tail: 10, look: 0.5, blink: 0 }) };
  }
  // ---- "y miró la cola": head swings back towards the tail, a knowing half smile
  if (t < 21.55) {
    const u = smooth((t - 18.76) / 0.45);
    return { x: MOUSE[0], y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: 3, headTilt: -28 + 22 * u, arm: "hip", expr: "smug",
        tail: 18 + 6 * Math.sin(t * 2.2), look: 0.9, blink: blinkAt(t, 3.2) }) };
  }
  // ---- "los gatos que duermen no mueven la cola": arms folded, chin up
  if (t < 24.62) {
    const w = Math.sin((t - 21.55) * 2.6) * 0.5;
    return { x: MOUSE[0] + 0.02 * w, y: 0, z: MOUSE[2], mirror: false,
      pose: roundPose({ legs: "stand", hip: 700, lean: -2, headTilt: -4 + 2 * w, arm: "hip", expr: "smug",
        tail: 24 + 8 * Math.sin(t * 3.1), earBack: 0.05, blink: blinkAt(t, 3.6, 0.8) }) };
  }
  // ---- "el ratón ya volvía a su agujero": dives back in
  if (t < RUN_IN[1]) {
    const u = smooth((t - RUN_IN[0]) / (RUN_IN[1] - RUN_IN[0]));
    const x = MOUSE[0] + (BURROW[0] - MOUSE[0]) * u, z = MOUSE[2] + (BURROW[2] - MOUSE[2]) * u;
    return { x, y: -0.22 * Math.max(0, (u - 0.62) / 0.38), z, mirror: false,
      pose: roundPose({ legs: "run", phase: (t * 9) % 1, hip: 690, lean: 16, headTilt: 6, arm: "reach", armK: 0.9,
        expr: "strain", tail: -10, earBack: 0.5, squash: 0.06 }) };
  }
  return null;
};

/** the cat: shuffles in, sits by the sack with his eyes shut, and gives himself away with his tail */
type CatShot = { x: number; y: number; z: number; pose: CatPose; mirror: boolean };
const roundCat = (p: CatPose): CatPose => ({
  hip: Math.round((p.hip ?? 660) / 8) * 8, lean: q(p.lean ?? 0, 10), headTilt: q(p.headTilt ?? 0, 12),
  arm: p.arm ?? "down", armK: q(p.armK ?? 1, 5), legs: p.legs ?? "stand", phase: q(p.phase ?? 0, 12),
  tail: q(p.tail ?? 0, 14), expr: p.expr ?? "neutral", blink: q(p.blink ?? 0, 4), look: q(p.look ?? 0, 4),
  squash: q(p.squash ?? 0, 4), earBack: q(p.earBack ?? 0, 5), tongue: !!p.tongue, pant: q(p.pant ?? 0, 4),
});
/** the tail's lazy wave while he plays dead: two slow swells and a flick */
const tailWave = (t: number) => {
  const a = Math.max(0, t - 18.0);
  const slow = Math.sin(a * 2.2) * 10 * smooth((t - 17.6) / 1.2);
  const flick = 16 * Math.exp(-((t - 20.32) ** 2) / 0.03) * Math.cos((t - 20.32) * 26);
  return 10 + slow + flick;
};

export const catAt = (t: number): CatShot => {
  // ---- walking in from the right along the row (0 - 2.75)
  if (t < WALK[1]) {
    const u = smooth((t - WALK[0]) / (WALK[1] - WALK[0]));
    const x = CAT_FROM + (CAT[0] - CAT_FROM) * u, z = 0.62 + (CAT[2] - 0.62) * u;
    const ph = ((CAT_FROM - x) / 0.36) % 1;
    return { x, y: 0, z, mirror: true,
      pose: roundCat({ legs: "walk", phase: ph, hip: 646, lean: 5, headTilt: -4, arm: "down", expr: "sad",
        tail: 6, earBack: 0.25, blink: 0.2 }) };
  }
  // ---- "El hambre le dio una idea": he stops, licks his chops (2.75 - 5.0)
  if (t < 5.0) {
    const l = t > 3.9 && t < 4.35 ? 1 : 0;
    const u = smooth((t - 4.3) / 0.55);
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "stand", hip: 646 - 6 * u, lean: 2, headTilt: -10 + 6 * u, arm: "down",
        expr: l ? "pant" : "sad", tongue: !!l, tail: 4 + 4 * u, blink: 0.35, earBack: 0.15 }) };
  }
  // ---- he sits by the sack, eyes closing (5.0 - 9.9)
  if (t < 9.9) {
    const sit = smooth((t - 5.0) / 0.9);
    const shut = smooth((t - 7.3) / 0.5);
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: sit > 0.55 ? "sit" : "crouch", hip: 646 + 74 * sit, lean: 4 - 4 * sit, headTilt: -6 + 12 * sit,
        arm: "hip", expr: shut > 0.5 ? "happy" : "sad", blink: 0.3 + 0.7 * shut, tail: 8 + 4 * sit,
        squash: 0.02 * Math.sin(t * 2.2), earBack: 0.05 }) };
  }
  // ---- "estoy dormido… vendrán": dead still, one ear working (9.9 - 13.2)
  if (t < 13.2) {
    const ear = 0.06 + 0.22 * Math.exp(-((t - 10.62) ** 2) / 0.004) + 0.22 * Math.exp(-((t - 11.96) ** 2) / 0.004);
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "sit", hip: 720, lean: 0, headTilt: 6, arm: "hip", expr: "happy", blink: 1,
        tail: 8, squash: 0.012 * Math.sin(t * 2.4), earBack: ear }) };
  }
  // ---- the mouse studies him: he stays frozen, only the tail starts to live (13.2 - 21.55)
  if (t < 21.55) {
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "sit", hip: 720, lean: 0, headTilt: 6, arm: "hip", expr: "happy", blink: 1,
        tail: tailWave(t), squash: 0.012 * Math.sin(t * 1.9), earBack: 0.04 }) };
  }
  // ---- one eye opens (24.62 - 26.6)
  if (t < 26.58) {
    if (t < 24.62) {
      return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
        pose: roundCat({ legs: "sit", hip: 720, lean: 0, headTilt: 6, arm: "hip", expr: "happy", blink: 1,
          tail: 8, squash: 0.012 * Math.sin(t * 2.0), earBack: 0.04 }) };
    }
    const open = smooth((t - 24.72) / 0.22);
    return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
      pose: roundCat({ legs: "sit", hip: 720, lean: -2, headTilt: 8, arm: "hip", expr: open > 0.5 ? "neutral" : "happy", blink: 1 - open,
        look: 0.8, tail: 6, earBack: 0.02 + 0.3 * open }) };
  }
  // ---- alone, hungry, the lesson swallowed (26.58 - end)
  const u = smooth((t - 27.6) / 1.4);
  return { x: CAT[0], y: 0, z: CAT[2], mirror: true,
    pose: roundCat({ legs: "sit", hip: 720, lean: 4 * u, headTilt: 8 - 18 * u, arm: "hip", expr: "sad", blink: 0,
      look: 0.2, tail: 6 - 16 * u, squash: 0.01 * Math.sin(t * 1.7), earBack: 0.38 + 0.2 * u, pant: 0.25 * u }) };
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
    blob(out, st.x, 0, st.z, 1.25, 1);
  }

  // the sack is set dressing: it is there from the sit onwards, and stays
  if (t >= 4.4) out.fx.push({ key: "sack", cw: 200, ch: 300, draw: sackDraw, x: 1.66, y: 0.33, z: -0.30, w: 0.50, h: 0.75, soft: false });
  // the hole itself shows once the mouse is out of it
  if (t >= RISE[0]) out.fx.push({ key: "burrow", cw: 256, ch: 256, draw: burrowDraw, x: BURROW[0], y: BURROW[1], z: BURROW[2], w: 0.52, h: 0.36, flat: true, rot: 0.1 });

  // the little puff of dust when he dives back in
  const lu = (t - (RUN_IN[1] - 0.06)) / 0.4;
  if (lu >= 0 && lu < 1) {
    const pu = q(lu, 30);
    out.fx.push({ key: `puff${pu}`, cw: 300, ch: 300, draw: (pen) => fxPuff(pen, pu), x: BURROW[0] + 0.08, y: 0.02, z: BURROW[2], w: 0.36 + lu * 0.4, h: 0.36 + lu * 0.4, soft: false });
  }
  return out;
};

export { FPS };
void hh2;
void easeOut;
