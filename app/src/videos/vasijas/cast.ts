// The cast of "Las dos vasijas": one tortoise (characters.ts, the shared cast card) with two clay jars hanging
// from her shell, the crack that drips all the way down the road, and the old tortoise who tells her to look.
// Every pose is a pure function of the narration time; the Pool/Actor/Fx machinery is the engine's.
import * as THREE from "three";
import { Pen, fxPuff } from "./toon";
import { getCharacter, CastPose, CharacterDraw } from "./characters";
import {
  FPS, SHOTS, JAR_FAR, JAR_NEAR, OLD_AT, WALK_T, ARRIVE_T, EMPTY_T, SHAME_T, SAY_T, OLD_T, POINT_T, BACK_T,
  WONDER_T, RELIEF_T, torX, strideAt, clamp01, smooth,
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
const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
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
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.72 * sc, h: 0.42 * sc, flat: true, rot });
};

// ---------------- the jars ----------------
const CLAY_L = "#d0804f", CLAY = "#b3653a", CLAY_D = "#8d4a2a", RIM = "#e0a86e";
const WATER = "#7fb8d4", WATER_D = "#4f86a4";

/** one clay jar, 240 x 320 design units: belly, neck, two handles, mouth; `cracked` adds the split */
const jarCard = (p: Pen, o: { cracked: boolean; level: number }) => {
  const g = p.g;
  const cx = 120;
  // the rope that ties it to the yoke on her shell
  g.strokeStyle = "#31241c"; g.lineWidth = 7; g.lineCap = "round";
  g.beginPath(); g.moveTo(cx - 26, 74); g.quadraticCurveTo(cx - 13, 26, cx, 12); g.stroke();
  g.beginPath(); g.moveTo(cx + 26, 74); g.quadraticCurveTo(cx + 13, 26, cx, 12); g.stroke();
  const body: [number, number][] = [
    [cx - 30, 66], [cx - 58, 92], [cx - 74, 140], [cx - 78, 196], [cx - 62, 250], [cx - 30, 288], [cx + 30, 288],
    [cx + 62, 250], [cx + 78, 196], [cx + 74, 140], [cx + 58, 92], [cx + 30, 66],
  ];
  // handles first, behind the body
  g.lineCap = "round";
  for (const s of [-1, 1]) {
    g.strokeStyle = "#241726"; g.lineWidth = 17;
    g.beginPath(); g.moveTo(cx + s * 26, 78); g.bezierCurveTo(cx + s * 66, 44, cx + s * 78, 96, cx + s * 56, 128); g.stroke();
    g.strokeStyle = CLAY; g.lineWidth = 11;
    g.beginPath(); g.moveTo(cx + s * 26, 78); g.bezierCurveTo(cx + s * 66, 44, cx + s * 78, 96, cx + s * 56, 128); g.stroke();
  }
  p.poly(body, CLAY, 6);
  // two-tone: the shadow crescent on the far side of the belly
  p.clip(body, () => { p.ell(cx + 44, 190, 62, 120, CLAY_D, 0); });
  p.clip(body, () => { p.ell(cx - 34, 178, 40, 92, CLAY_L, 0); });
  p.poly(body, null, 6);
  // rim + mouth
  p.ell(cx, 66, 34, 15, RIM, 6);
  p.ell(cx, 66, 24, 9, o.level > 0.5 ? WATER : "#4a2a1c", 3);
  if (o.level > 0.5) p.ell(cx - 6, 64, 12, 4.5, "#cfeaf6", 0);
  // the split: a jagged line down the near side of the belly
  if (o.cracked) {
    const crack: [number, number][] = [[cx - 18, 74], [cx - 30, 102], [cx - 16, 124], [cx - 34, 152], [cx - 22, 178], [cx - 36, 200], [cx - 26, 226]];
    p.stroke(crack, 7, "#5a2a16");
    p.stroke(crack.map(([x, y]) => [x + 6, y] as [number, number]), 3, "#ecb98a");
    // the chip where the water escapes
    p.poly([[cx - 36, 200], [cx - 52, 206], [cx - 40, 216], [cx - 24, 212]], CLAY_D, 4);
  }
  // base shadow
  g.fillStyle = "rgba(36,23,38,0.25)"; g.beginPath(); g.ellipse(cx, 288, 34, 9, 0, 0, 7); g.fill();
};

/** one drop, 64 x 128 */
const dropCard = (p: Pen, k: number) => {
  p.rot = [0, 32, 64];
  p.ell(32, 74 + 10 * (1 - k), 12 * (0.7 + 0.3 * k), 20 * (0.7 + 0.3 * k), WATER, 4);
  p.poly([[32, 34 + 8 * (1 - k)], [24, 60], [40, 60]], WATER, 4);
  p.ell(27, 72, 3.4, 5.6, "#e8f6fc", 0);
  p.rot = null;
};

/** the wet patch on the ground under the crack, 256 x 128 (soft) */
const wetPatch = (p: Pen) => {
  const g = p.g;
  const gr = g.createRadialGradient(128, 64, 4, 128, 64, 120);
  gr.addColorStop(0, "rgba(58,44,26,0.55)"); gr.addColorStop(0.6, "rgba(72,54,32,0.3)"); gr.addColorStop(1, "rgba(72,54,32,0)");
  g.fillStyle = gr; g.beginPath(); g.ellipse(128, 64, 120, 58, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(150,190,210,0.30)"; g.lineWidth = 5;
  g.beginPath(); g.ellipse(128, 64, 74, 30, 0.1, 0, 7); g.stroke();
};

export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- the flowers of the watered verge ----------------
// Drawn as cards: the Kenney flower GLBs come out pale grey under the two-tone shader and this verge is
// the payoff of the fable, so it has to be saturated. Deterministic positions (no Math.random in a render).
const FL_COLS: [string, string][] = [["#d8453b", "#f6d24c"], ["#efa93c", "#a8452a"], ["#8a5ab8", "#f3e2a8"], ["#e0654f", "#f8e6b0"]];
const flowerCard = (p: Pen, kind: number) => {
  const [petal, heart] = FL_COLS[kind % FL_COLS.length];
  const cx = 64, cy = 52;
  p.poly([[64, 158], [58, 112], [64, 70]], "#4e7a34", 4.5);
  p.poly([[60, 122], [32, 104], [50, 136]], "#5f8f3d", 3.4);
  p.poly([[62, 108], [92, 88], [76, 122]], "#6ba046", 3.4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    p.ell(cx + Math.cos(a) * 16, cy + Math.sin(a) * 14, 12.5, 10.5, petal, 3.2);
  }
  p.ell(cx, cy, 8.5, 8, heart, 3);
};
const FLOWERS = (() => {
  const out: { x: number; z: number; s: number; kind: number; rot: number }[] = [];
  let seed = 20261209 % 2147483647;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 52; i++) {
    const x = -7.6 + (i / 51) * 15.4 + (rnd() - 0.5) * 0.7;
    out.push({ x, z: 0.95 + rnd() * 0.7, s: 0.30 + rnd() * 0.14, kind: i % 4, rot: (rnd() - 0.5) * 0.22 });
    if (i % 4 === 0) out.push({ x: x + 0.22, z: 1.25 + rnd() * 0.45, s: 0.26 + rnd() * 0.1, kind: (i + 2) % 4, rot: (rnd() - 0.5) * 0.22 });
  }
  return out;
})();

// ---------------- the tortoise's performance ----------------
type TorShot = { x: number; z: number; pose: CastPose; scale: number };
const blinkAt = (t: number, every: number, phase = 0) => (Math.sin(Math.PI * (((t + phase) % every) / 0.16)) > 0.6 ? 1 : 0);

/** her acting: the walk, the stop, the shame, the sentence, and the relief */
const torAt = (t: number): TorShot => {
  const px = torX(t);
  if (t < WALK_T[1]) {
    const walk = strideAt(t);
    const bob = Math.sin(Math.PI * 2 * walk) * 0.5 + 0.5;
    return { x: px, z: 0, scale: 1, pose: { pose: "neutral", expr: t > 7.2 ? "strain" : "neutral", walk, look: 0.45, blink: blinkAt(t, 3.1) } };
  }
  if (t < SHAME_T) return { x: px, z: 0, scale: 1, pose: { pose: "neutral", expr: "neutral", look: 0.55, blink: blinkAt(t, 2.7, 0.4) } };
  if (t < SAY_T) return { x: px, z: 0, scale: 1, pose: { pose: "neutral", expr: "sad", look: -0.35 - 0.2 * smooth((t - SHAME_T) / 1.2), blink: blinkAt(t, 3.4, 1.1) } };
  if (t < OLD_T) {
    const talk = t < 19.55;
    return { x: px, z: 0, scale: 1, pose: { pose: talk ? "talk" : "neutral", expr: "sad", look: 0.8, blink: 0 } };
  }
  if (t < BACK_T) return { x: px, z: 0, scale: 1, pose: { pose: "neutral", expr: "sad", look: 0.9, blink: blinkAt(t, 2.9, 0.2) } };
  if (t < POINT_T + 3.2) {
    const u = smooth(clamp01((t - BACK_T) / 0.9));
    return { x: px, z: 0, scale: 1, pose: { pose: "react", expr: u > 0.5 ? "shock" : "sad", look: -0.9 * u + 0.1, blink: 0 } };
  }
  if (t < RELIEF_T) return { x: px, z: 0, scale: 1, pose: { pose: "neutral", expr: "shock", look: -0.7, blink: 0 } };
  const u = smooth(clamp01((t - RELIEF_T) / 1.4));
  return { x: px, z: 0, scale: 1, pose: { pose: u > 0.4 ? "talk" : "neutral", expr: "happy", look: 0.35, blink: blinkAt(t, 2.2, 0.6) } };
};

/** the old tortoise: he walks up, tells her where to look, and stays */
const oldAt = (t: number) => {
  const u = smooth(clamp01((t - OLD_T) / 1.4));
  const x = torX(t) + OLD_AT[0] + 0.35 * (1 - u);
  const talk = t > POINT_T - 0.15 && t < POINT_T + 2.3;
  return {
    x, z: OLD_AT[1], scale: 1.06,
    pose: { pose: (talk ? "talk" : "neutral") as CastPose["pose"], expr: (talk ? "determined" : "smug") as CastPose["expr"],
      look: talk ? -0.95 : -0.35, blink: blinkAt(t, 3.7, 1.5), walk: u < 1 ? strideAt(t) : 0 },
  };
};

const drawTor = (key: string): CharacterDraw => getCharacter(key);

/** everything in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const s = SHOTS[id - 1], out: Stage = { places: [], fx: [] };
  LNAME = s.light;
  findSun(cam, SUN);
  const lit = light2D(cam);
  const tort = drawTor("tortoise");

  const place = (st: { x: number; z: number; pose: CastPose; scale: number }) => {
    const d = cam.pos.distanceTo(tmp.set(st.x, 0.6 * st.scale, st.z));
    const [w, h, k] = tier(d);
    const sc = st.scale;
    out.places.push({ key: `tor|${JSON.stringify(st.pose)}`, x: st.x, y: 0, z: st.z, scale: sc,
      draw: (pen) => tort(pen, { ...st.pose, light: lit }), size: [w * sc, h * sc, k * sc] });
    blob(out, st.x, 0, st.z, sc, 1);
  };

  // the two jars follow her, so they are staged with her
  const jarAt = (t0: number, rig: { x: number; z: number }) => {
    const jx = rig.x, jz = rig.z;
    // the whole jar keeps its water; the cracked one is down to a quarter
    out.fx.push({ key: "jar|whole", cw: 240, ch: 320, draw: (p) => jarCard(p, { cracked: false, level: 1 }),
      x: jx + JAR_FAR[0], y: JAR_FAR[1] - 0.18, z: jz + JAR_FAR[2], w: 0.28, h: 0.37, rot: -0.04 });
    out.fx.push({ key: "jar|cracked", cw: 240, ch: 320, draw: (p) => jarCard(p, { cracked: true, level: 0.3 }),
      x: jx + JAR_NEAR[0], y: JAR_NEAR[1] - 0.18, z: jz + JAR_NEAR[2], w: 0.28, h: 0.37, rot: 0.05 });
    // the drip: two drops falling from the chip to the ground, plus the wet patch under her
    if (t0 < 26.6) {
      for (let i = 0; i < 2; i++) {
        const ph = ((t0 * 1.8 + i * 0.5) % 1);
        const y = 0.26 - 0.24 * ph;
        const k = q(ph, 20);
        out.fx.push({ key: `drop|${i}|${k}`, cw: 64, ch: 128, draw: (p) => dropCard(p, k),
          x: jx + JAR_NEAR[0] + 0.06, y, z: jz + JAR_NEAR[2] + 0.05, w: 0.045, h: 0.075 });
      }
      out.fx.push({ key: "wet", cw: 256, ch: 128, draw: wetPatch, x: jx + JAR_NEAR[0] + 0.10, y: 0.02, z: jz + JAR_NEAR[2] + 0.06,
        w: 0.52, h: 0.34, flat: true, rot: 0.1, soft: true });
    }
  };

  if (s.tor) {
    const st = torAt(t);
    place(st);
    jarAt(t, st);
    if (t >= OLD_T) {
      const o = oldAt(t);
      place(o);
    }
  }

  // ---- the verge in flower: the same 52 clumps, shot after shot
  for (const fl of FLOWERS) {
    out.fx.push({ key: `flw${fl.kind}|${fl.s.toFixed(2)}`, cw: 128, ch: 160, draw: (p) => flowerCard(p, fl.kind),
      x: fl.x, y: fl.s * 0.6, z: fl.z, w: fl.s, h: fl.s * 1.25, rot: fl.rot });
  }

  // dust off her feet while she walks
  if (s.tor && t < WALK_T[1]) {
    for (let i = 0; i < 3; i++) {
      const t0 = 0.5 + i * 2.6;
      const u = (t - t0) / 0.6;
      if (u < 0 || u >= 1) continue;
      const pu = q(u, 24);
      out.fx.push({ key: `dust${i}|${pu}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, pu),
        x: torX(t) - 0.45, y: 0.05, z: 0.05, w: 0.3 + u * 0.35, h: 0.22 + u * 0.26, soft: true });
    }
  }
  return out;
};
export { FPS };
