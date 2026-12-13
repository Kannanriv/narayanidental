import * as THREE from "three";

/**
 * Procedural geometry for the 3D tooth (units: millimetres, y up, the cervical line at y = 0).
 * Every surface is closed, because the cut-away draws its cross-section with the stencil buffer, which needs
 * watertight meshes. No model files: everything is built here, so there is nothing to license or download.
 */

export type V3 = [number, number, number];

/** Closed surface from rings of equal length (bottom → top) plus a pole at each end. Normals face outwards. */
function surface(rings: THREE.Vector3[][], bottom: THREE.Vector3, top: THREE.Vector3): THREE.BufferGeometry {
  const seg = rings[0].length;
  const pos: number[] = [bottom.x, bottom.y, bottom.z];
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  const topIndex = pos.length / 3;
  pos.push(top.x, top.y, top.z);
  const v = (i: number, j: number) => 1 + i * seg + (j % seg);
  const idx: number[] = [];
  for (let j = 0; j < seg; j++) idx.push(0, v(0, j + 1), v(0, j));
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < seg; j++) idx.push(v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i + 1, j));
  const last = rings.length - 1;
  for (let j = 0; j < seg; j++) idx.push(topIndex, v(last, j), v(last, j + 1));
  return finish(pos, idx);
}

/** Orient a closed triangle list outwards (flip if its signed volume is negative) and build the geometry. */
function finish(pos: number[], idx: number[]): THREE.BufferGeometry {
  // Orient outwards whatever the ring direction: flip if the signed volume is negative.
  let vol = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const at = (k: number, out: THREE.Vector3) => out.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  for (let t = 0; t < idx.length; t += 3) {
    at(idx[t], a);
    at(idx[t + 1], b);
    at(idx[t + 2], c);
    vol += a.dot(b.clone().cross(c));
  }
  if (vol < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Rounded-square footprint (a molar is boxy, not round). */
const squircle = (phi: number, n = 3) => Math.pow(Math.pow(Math.abs(Math.cos(phi)), n) + Math.pow(Math.abs(Math.sin(phi)), n), -1 / n);

/**
 * A molar crown: a rounded-square wall that bulges at the height of contour and narrows at the neck, topped by an
 * occlusal table with four cusps and a central fissure. `a`/`b` are the half widths (mesio-distal / bucco-lingual).
 */
export function crownGeometry({ a, b, height, cusp, y0 = 0, neck = 0.72, seg = 72 }: { a: number; b: number; height: number; cusp: number; y0?: number; neck?: number; seg?: number }) {
  const rim = height * 0.8;
  const dome = height * 0.2;
  const sigma = 0.35 * Math.min(a, b);
  const field = (x: number, z: number) => {
    let h = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const dx = x - sx * 0.45 * a, dz = z - sz * 0.45 * b;
      h += cusp * Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
    }
    h -= cusp * 0.7 * Math.exp(-Math.pow(z / (0.12 * b), 2)) * (1 - smooth(0.55 * a, 0.85 * a, Math.abs(x)));
    h -= cusp * 0.5 * Math.exp(-Math.pow(x / (0.12 * a), 2)) * (1 - smooth(0.5 * b, 0.8 * b, Math.abs(z)));
    return h;
  };
  const wall = (u: number) => (u < 0.45 ? neck + (1 - neck) * Math.sin((u / 0.45) * (Math.PI / 2)) : 1 - 0.1 * Math.pow((u - 0.45) / 0.55, 2));
  const dir = (j: number) => {
    const phi = (j / seg) * Math.PI * 2;
    const r = squircle(phi);
    return [Math.cos(phi) * r, Math.sin(phi) * r] as const;
  };
  const rings: THREE.Vector3[][] = [];
  const NW = 36, NO = 22;
  for (let i = 0; i <= NW; i++) {
    const u = i / NW;
    const s = wall(u);
    rings.push(Array.from({ length: seg }, (_, j) => {
      const [cx, cz] = dir(j);
      return new THREE.Vector3(cx * a * s, y0 + u * rim, cz * b * s);
    }));
  }
  const top = wall(1);
  for (let i = 1; i < NO; i++) {
    const v = i / NO;
    const rho = 1 - v;
    rings.push(Array.from({ length: seg }, (_, j) => {
      const [cx, cz] = dir(j);
      const x = cx * a * top * rho, z = cz * b * top * rho;
      const k = smooth(0, 0.35, v);
      return new THREE.Vector3(x, y0 + rim + (dome * Math.sqrt(1 - rho * rho) + field(x, z)) * k, z);
    }));
  }
  return surface(rings, new THREE.Vector3(0, y0, 0), new THREE.Vector3(0, y0 + rim + dome + field(0, 0), 0));
}

/** A root (or canal): a tube that tapers along a curve, flattened mesio-distally, with a rounded apex. */
export function rootGeometry({ path, r0, r1, flatten = 0.8, rings = 56, seg = 32 }: { path: V3[]; r0: number; r1: number; flatten?: number; rings?: number; seg?: number }) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const out: THREE.Vector3[][] = [];
  const X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const ex = X.clone().addScaledVector(tan, -X.dot(tan)).normalize();
    const ez = new THREE.Vector3().crossVectors(tan, ex).normalize();
    let r = r0 + (r1 - r0) * Math.pow(t, 1.2);
    if (t > 0.85) r *= Math.max(0.35, Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.85) / 0.15, 2))));
    out.push(Array.from({ length: seg }, (_, j) => {
      const phi = (j / seg) * Math.PI * 2;
      return p.clone().addScaledVector(ex, Math.cos(phi) * r * flatten).addScaledVector(ez, Math.sin(phi) * r);
    }));
  }
  const start = curve.getPoint(0);
  const end = curve.getPoint(1).addScaledVector(curve.getTangent(1).normalize(), r1 * 0.5);
  return surface(out, start, end);
}

/** Solid of revolution about Y from a [radius, y] profile (bottom → top); poles close both ends. */
function revolve(profile: [number, number][], seg = 64) {
  const rings = profile.map(([r, y]) => Array.from({ length: seg }, (_, j) => {
    const phi = (j / seg) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r);
  }));
  const first = profile[0], last = profile[profile.length - 1];
  return surface(rings, new THREE.Vector3(0, first[1] - first[0] * 0.3, 0), new THREE.Vector3(0, last[1], 0));
}

/** A tapered, threaded titanium implant body. */
export function implantPostGeometry({ bottom = -11.5, top = -0.8, rTop = 2.05, rBot = 1.55, pitch = 0.8, depth = 0.28 } = {}) {
  const prof: [number, number][] = [];
  const steps = 220;
  for (let i = 0; i <= steps; i++) {
    const y = bottom + ((top - bottom) * i) / steps;
    const t = (y - bottom) / (top - bottom);
    const core = rBot + (rTop - rBot) * t;
    const phase = ((y - bottom) / pitch) % 1;
    const thread = t > 0.06 && t < 0.92 ? depth * (phase < 0.6 ? phase / 0.6 : (1 - phase) / 0.4) : 0;
    const apex = t < 0.06 ? Math.sqrt(t / 0.06) : 1;
    prof.push([Math.max(0.2, (core - depth * 0.5 + thread) * (0.55 + 0.45 * apex)), y]);
  }
  return revolve(prof);
}

/** The abutment: a polished collar at the gum, tapering to a post the crown is cemented on. */
export function abutmentGeometry() {
  return revolve([[1.75, -1.1], [2.05, -0.6], [2.2, 0], [2.2, 0.5], [1.6, 0.9], [1.45, 2.4], [1.3, 3.9], [1.0, 4.3]]);
}

/** A soft rounded block (gum or bone), y from `y0` to `y1`, closed. */
export function blockGeometry({ y0, y1, w = 22, d = 14, round = 0.6 }: { y0: number; y1: number; w?: number; d?: number; round?: number }) {
  const s = new THREE.Shape();
  const hw = w / 2 - round, hd = d / 2 - round;
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * round, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelSegments: 4, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + round, 0);
  g.computeVertexNormals();
  return g;
}

// ── Picking on the cut face ─────────────────────────────────────────────────────────────────────────────

const DOUBLE = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const RAY_DIR = new THREE.Vector3(0.0123, 0.0071, -1).normalize();
const caster = new THREE.Raycaster();

/** Point-in-closed-mesh by ray parity. */
export function insideMesh(point: THREE.Vector3, mesh: THREE.Mesh): boolean {
  const probe = new THREE.Mesh(mesh.geometry, DOUBLE);
  probe.matrixWorld.copy(mesh.matrixWorld);
  caster.set(point, RAY_DIR);
  const hits = probe.raycast ? (() => {
    const out: THREE.Intersection[] = [];
    probe.raycast(caster, out);
    return out;
  })() : [];
  const ds = hits.map((h) => h.distance).filter((d) => d > 1e-6).sort((x, y) => x - y);
  let n = 0;
  for (let i = 0; i < ds.length; i++) if (i === 0 || ds[i] - ds[i - 1] > 1e-5) n++;
  return n % 2 === 1;
}

export interface Layer<Id extends string = string> {
  id: Id;
  meshes: THREE.Mesh[];
}

/** The innermost layer containing `point` (layers are ordered innermost first), or null. */
export function pickLayer<Id extends string>(point: THREE.Vector3, layers: Layer<Id>[]): Id | null {
  for (const l of layers) if (l.meshes.some((m) => insideMesh(point, m))) return l.id;
  return null;
}

// ── The two models ──────────────────────────────────────────────────────────────────────────────────────

export type NaturalId = "enamel" | "dentine" | "pulp" | "canals" | "gum" | "bone";
export type ImplantCutId = "crown" | "gum" | "bone";

const ROOTS: V3[][] = [
  [[-1.9, 0.8, 0], [-2.3, -4, 0.15], [-2.9, -12, 0.4]],
  [[1.9, 0.8, 0], [2.4, -4, 0.15], [3.1, -11.5, 0.4]],
];
const CANALS: V3[][] = [
  [[-1.1, 1.6, 0], [-2.3, -4, 0.15], [-2.85, -11.3, 0.4]],
  [[1.1, 1.6, 0], [2.4, -4, 0.15], [3.05, -10.8, 0.4]],
];

const meshOf = (g: THREE.BufferGeometry) => {
  const m = new THREE.Mesh(g);
  m.updateMatrixWorld(true);
  return m;
};

export function buildNaturalTooth() {
  const geo = {
    enamel: crownGeometry({ a: 5.5, b: 5, height: 7.5, cusp: 1.1 }),
    dentineCore: crownGeometry({ a: 4.3, b: 3.9, height: 6, cusp: 0.8, y0: -0.6 }),
    roots: ROOTS.map((path) => rootGeometry({ path, r0: 2.0, r1: 0.55 })),
    pulp: crownGeometry({ a: 2.4, b: 2.1, height: 3.2, cusp: 0.7, y0: 0.4 }),
    canals: CANALS.map((path) => rootGeometry({ path, r0: 0.5, r1: 0.14, flatten: 1, seg: 20 })),
    gum: gumGeometry({ y0: -1.6, y1: 0.3, collar: 1.5 }),
    bone: blockGeometry({ y0: -15, y1: -1 }),
  };
  const layers: Layer<NaturalId>[] = [
    { id: "canals", meshes: geo.canals.map(meshOf) },
    { id: "pulp", meshes: [meshOf(geo.pulp)] },
    { id: "dentine", meshes: [meshOf(geo.dentineCore), ...geo.roots.map(meshOf)] },
    { id: "enamel", meshes: [meshOf(geo.enamel)] },
    { id: "gum", meshes: [meshOf(geo.gum)] },
    { id: "bone", meshes: [meshOf(geo.bone)] },
  ];
  const canalPaths = CANALS.map((p) => new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))).getPoints(10).map((v) => [v.x, v.y, v.z] as V3));
  return { geo, layers, canalPaths };
}

export function buildImplant() {
  const geo = {
    crown: crownGeometry({ a: 5.3, b: 4.8, height: 6.9, cusp: 1.0, y0: 0.35 }),
    abutment: abutmentGeometry(),
    post: implantPostGeometry(),
    gum: gumGeometry({ y0: -1.6, y1: 0.3, collar: 1.4, a: 5.0, b: 4.6 }),
    bone: blockGeometry({ y0: -15, y1: -1 }),
  };
  const layers: Layer<ImplantCutId>[] = [
    { id: "crown", meshes: [meshOf(geo.crown)] },
    { id: "gum", meshes: [meshOf(geo.gum)] },
    { id: "bone", meshes: [meshOf(geo.bone)] },
  ];
  return { geo, layers, metal: { abutment: meshOf(geo.abutment), post: meshOf(geo.post) } };
}

/**
 * Gum: a closed slab whose top rises into a collar that hugs the tooth's neck (the free gingiva), with softened
 * outer edges. `a`/`b` are the half widths of the tooth outline the collar wraps.
 */
export function gumGeometry({ y0, y1, collar, w = 22, d = 14, a = 5.3, b = 4.9, nx = 88, nz = 56 }: { y0: number; y1: number; collar: number; w?: number; d?: number; a?: number; b?: number; nx?: number; nz?: number }) {
  const height = (x: number, z: number) => {
    const n = Math.pow(Math.pow(Math.abs(x) / a, 4) + Math.pow(Math.abs(z) / b, 4), 0.25);
    const rise = n <= 1 ? collar : collar * Math.exp(-Math.pow(n - 1, 2) / 0.06);
    const edge = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z));
    return y1 + rise - 0.5 * (1 - smooth(0, 1.4, edge));
  };
  const pos: number[] = [];
  const T = (i: number, j: number) => i * (nz + 1) + j;
  const bottomOffset = (nx + 1) * (nz + 1);
  const B = (i: number, j: number) => bottomOffset + T(i, j);
  const X = (i: number) => -w / 2 + (w * i) / nx;
  const Z = (j: number) => -d / 2 + (d * j) / nz;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) pos.push(X(i), height(X(i), Z(j)), Z(j));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) pos.push(X(i), y0, Z(j));
  const idx: number[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      idx.push(T(i, j), T(i + 1, j), T(i + 1, j + 1), T(i, j), T(i + 1, j + 1), T(i, j + 1));
      idx.push(B(i, j), B(i + 1, j + 1), B(i + 1, j), B(i, j), B(i, j + 1), B(i + 1, j + 1));
    }
  // Walls: walk the rim in the same direction the top grid walks its boundary, and stitch top to bottom.
  const rim: [number, number][] = [];
  for (let i = 0; i < nx; i++) rim.push([i, 0]);
  for (let j = 0; j < nz; j++) rim.push([nx, j]);
  for (let i = nx; i > 0; i--) rim.push([i, nz]);
  for (let j = nz; j > 0; j--) rim.push([0, j]);
  for (let k = 0; k < rim.length; k++) {
    const p = rim[k], q = rim[(k + 1) % rim.length];
    idx.push(T(...q), T(...p), B(...p), T(...q), B(...p), B(...q));
  }
  return finish(pos, idx);
}
