"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { abutmentGeometry, blockGeometry, crownGeometry, implantPostGeometry, rootGeometry, type V3 } from "./tooth3d/geometry";

/**
 * Live 3D stories for "What brings you in?": an implant, aligners and a clean. Each scene takes the story's
 * frame index and eases its parts towards that frame's pose, so the picture plays like the root canal render
 * but can be turned by dragging. Built from the procedural tooth geometry: no model files to download.
 */

export type Scene3D = "missing" | "crooked" | "checkup";

const damp = THREE.MathUtils.damp;
// Clip everything in front of z = 0 (the cut-away); caps fill the cut face so bone and gum read as solid.
const CUT = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

// ── Materials ───────────────────────────────────────────────────────────────────────────────────────────

function trabecular(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#f0e4cc";
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 620; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 0.8 + rnd() * rnd() * 4.6;
    g.fillStyle = `rgba(190, 142, 96, ${0.16 + rnd() * 0.2})`;
    g.beginPath();
    g.ellipse(x, y, r * 1.35, r, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgba(250, 242, 228, ${0.5 + rnd() * 0.3})`;
    g.beginPath();
    g.ellipse(x - r * 0.2, y - r * 0.2, r * 0.7, r * 0.5, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 2.5);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function useLooks() {
  return useMemo(() => {
    const phys = (o: THREE.MeshPhysicalMaterialParameters, clip = false) => new THREE.MeshPhysicalMaterial({ ...o, clippingPlanes: clip ? [CUT] : null });
    const cap = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.6,
        ...extra,
        stencilWrite: true,
        stencilRef: 0,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilFail: THREE.ReplaceStencilOp,
        stencilZFail: THREE.ReplaceStencilOp,
        stencilZPass: THREE.ReplaceStencilOp,
      });
    return {
      enamel: phys({ color: "#f3eee2", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, ior: 1.63, sheen: 0.3, sheenColor: new THREE.Color("#fff8ea") }),
      crown: phys({ color: "#f6f2ea", roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, ior: 1.6 }),
      gum: phys({ color: "#d98389", roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color("#ffc2c6"), clearcoat: 0.35, clearcoatRoughness: 0.4 }),
      gumLive: phys({ color: "#c4505b", roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color("#ffc2c6"), clearcoat: 0.35, clearcoatRoughness: 0.4 }),
      enamelLive: phys({ color: "#f3eee2", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.22, ior: 1.63, sheen: 0.3, sheenColor: new THREE.Color("#fff8ea") }),
      gumCut: phys({ color: "#d98389", roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color("#ffc2c6"), clearcoat: 0.35, clearcoatRoughness: 0.4 }, true),
      boneCut: phys({ color: "#eadcbf", roughness: 0.82, sheen: 0.2, sheenColor: new THREE.Color("#fff6e6") }, true),
      dentineCut: phys({ color: "#e2cd9c", roughness: 0.5 }, true),
      capGum: cap("#cd6a72", { roughness: 0.5 }),
      capBone: cap("#ffffff", { roughness: 0.92, map: trabecular() }),
      capDentine: cap("#ecd29a"),
      titanium: phys({ color: "#a2a7af", metalness: 1, roughness: 0.3 }),
      abutment: phys({ color: "#c6cad1", metalness: 1, roughness: 0.16 }),
      steel: phys({ color: "#d4d8de", metalness: 1, roughness: 0.22 }),
      handle: phys({ color: "#2d3e61", roughness: 0.4, clearcoat: 0.6 }),
      rubber: phys({ color: "#7fb0d8", roughness: 0.55, side: THREE.DoubleSide }),
      tartar: phys({ color: "#cfa552", roughness: 0.85 }),
      aligner: phys({ color: "#e4f3ff", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0, depthWrite: false }),
    };
  }, []);
}
type Looks = ReturnType<typeof useLooks>;

const stencilBack = new THREE.MeshBasicMaterial({
  depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc,
  side: THREE.BackSide, clippingPlanes: [CUT],
  stencilFail: THREE.IncrementWrapStencilOp, stencilZFail: THREE.IncrementWrapStencilOp, stencilZPass: THREE.IncrementWrapStencilOp,
});
const stencilFront = new THREE.MeshBasicMaterial({
  depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc,
  side: THREE.FrontSide, clippingPlanes: [CUT],
  stencilFail: THREE.DecrementWrapStencilOp, stencilZFail: THREE.DecrementWrapStencilOp, stencilZPass: THREE.DecrementWrapStencilOp,
});

/** One cut layer: stencil passes, its cross-section cap, then its outer surface. */
function CutLayer({ geos, positions, surface, cap, order }: { geos: THREE.BufferGeometry[]; positions?: V3[]; surface: THREE.Material; cap: THREE.Material; order: number }) {
  return (
    <>
      {geos.map((g, i) => (
        <group key={i} position={positions?.[i] ?? [0, 0, 0]}>
          <mesh geometry={g} material={stencilBack} renderOrder={order} />
          <mesh geometry={g} material={stencilFront} renderOrder={order} />
          <mesh geometry={g} material={surface} renderOrder={20} />
        </group>
      ))}
      <mesh position={[0, -4, -0.0005]} material={cap} renderOrder={order + 0.5} onAfterRender={(gl) => gl.clearStencil()}>
        <planeGeometry args={[60, 50]} />
      </mesh>
    </>
  );
}

// ── Shared molar parts ──────────────────────────────────────────────────────────────────────────────────

const ROOTS: V3[][] = [
  [[-1.9, 0.8, 0], [-2.3, -4, 0.15], [-2.9, -12, 0.4]],
  [[1.9, 0.8, 0], [2.4, -4, 0.15], [3.1, -11.5, 0.4]],
];
const GAP = 11.4;

function useMolar() {
  return useMemo(
    () => ({
      crown: crownGeometry({ a: 5.5, b: 5, height: 7.5, cusp: 1.1 }),
      roots: ROOTS.map((path) => rootGeometry({ path, r0: 2.0, r1: 0.55 })),
    }),
    [],
  );
}

// ── Missing tooth → implant ─────────────────────────────────────────────────────────────────────────────

function MissingScene({ at, looks }: { at: number; looks: Looks }) {
  const molar = useMolar();
  const g = useMemo(
    () => ({
      gum: blockGeometry({ y0: -2.2, y1: 0.6, w: 38, d: 14, round: 0.9 }),
      bone: blockGeometry({ y0: -16, y1: -1.8, w: 38, d: 14, round: 0.6 }),
      post: implantPostGeometry(),
      abutment: abutmentGeometry(),
      crown: crownGeometry({ a: 5.3, b: 4.8, height: 6.9, cusp: 1.0, y0: 0.35 }),
    }),
    [],
  );
  const post = useRef<THREE.Group>(null);
  const abut = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const drop = (ref: React.RefObject<THREE.Group | null>, show: boolean, from: number, spin = 0) => {
      const o = ref.current;
      if (!o) return;
      o.position.y = damp(o.position.y, show ? 0 : from, show ? 2.6 : 8, dt);
      o.visible = o.position.y < from - 0.05;
      o.rotation.y = o.position.y * spin;
    };
    drop(post, at >= 1, 18, 0.9);
    drop(abut, at >= 2, 16);
    drop(crown, at >= 3, 16);
  });

  const roots = [-GAP, GAP].flatMap((x) => molar.roots.map((r) => ({ r, x })));
  return (
    <group position={[0, 1, 0]}>
      <CutLayer geos={[g.bone]} surface={looks.boneCut} cap={looks.capBone} order={1} />
      <CutLayer geos={[g.gum]} surface={looks.gumCut} cap={looks.capGum} order={2} />
      <CutLayer geos={roots.map((v) => v.r)} positions={roots.map((v) => [v.x, 0, 0] as V3)} surface={looks.dentineCut} cap={looks.capDentine} order={3} />
      {[-GAP, GAP].map((x) => (
        <mesh key={x} geometry={molar.crown} material={looks.enamel} position={[x, 0, 0]} renderOrder={20} />
      ))}
      <group ref={post} position={[0, 18, 0]} visible={false}>
        <mesh geometry={g.post} material={looks.titanium} renderOrder={20} />
      </group>
      <group ref={abut} position={[0, 16, 0]} visible={false}>
        <mesh geometry={g.abutment} material={looks.abutment} renderOrder={20} />
      </group>
      <group ref={crown} position={[0, 16, 0]} visible={false}>
        <mesh geometry={g.crown} material={looks.crown} renderOrder={20} />
      </group>
    </group>
  );
}

// ── Crooked teeth → aligner → straight ──────────────────────────────────────────────────────────────────

const HALF = [2.7, 2.25, 1.95, 1.95, 2.25, 2.7];
const CROWD = {
  dx: [0.9, 1.1, 0.5, -0.5, -1.1, -0.9],
  dz: [0.6, -1.5, 1.3, -1.0, 1.6, -0.5],
  ry: [0.45, -0.6, 0.45, 0.5, -0.5, -0.4],
  rz: [0.07, -0.12, 0.13, -0.1, 0.12, -0.06],
  dy: [0, 0.5, -0.3, 0.4, -0.4, 0],
};
const ARCH = 0.045;

/**
 * A lower front tooth: narrow at the neck, widest near the biting edge, thick at the gum and thinning to a
 * sharp edge, with a gently curved front face. Rings of a superellipse from the neck (y = 0) to the edge.
 */
function incisorGeometry(half: number) {
  const H = 9.4, seg = 44, NR = 44, n = 2.6;
  const pos: number[] = [0, 0, 0];
  const pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n);
  for (let i = 0; i <= NR; i++) {
    const u = i / NR;
    let w = half * (0.66 + 0.34 * Math.sin(Math.min(1, u / 0.7) * (Math.PI / 2)));
    if (u > 0.86) w *= 1 - 0.3 * Math.pow((u - 0.86) / 0.14, 2);
    const d = 0.3 + 1.3 * Math.pow(1 - u, 0.75);
    const off = 0.35 * Math.sin(u * Math.PI);
    for (let j = 0; j < seg; j++) {
      const phi = (j / seg) * Math.PI * 2;
      pos.push(pw(Math.cos(phi)) * w, u * H, pw(Math.sin(phi)) * d + off);
    }
  }
  const top = pos.length / 3;
  pos.push(0, H + 0.08, 0.1);
  const v = (i: number, j: number) => 1 + i * seg + (j % seg);
  const idx: number[] = [];
  for (let j = 0; j < seg; j++) idx.push(0, v(0, j + 1), v(0, j));
  for (let i = 0; i < NR; i++) for (let j = 0; j < seg; j++) idx.push(v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i + 1, j));
  for (let j = 0; j < seg; j++) idx.push(top, v(NR, j), v(NR, j + 1));
  // Make the faces point outwards whichever way the rings run.
  let vol = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
    vol += a.dot(b.cross(c));
  }
  if (vol < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function archPose() {
  const total = HALF.reduce((s, h) => s + 2 * h + 0.15, 0);
  let x = -total / 2;
  return HALF.map((h) => {
    const cx = x + h;
    x += 2 * h + 0.15;
    return { x: cx, z: -ARCH * cx * cx, ry: Math.atan(2 * ARCH * cx) };
  });
}

function CrookedScene({ at, looks }: { at: number; looks: Looks }) {
  const geos = useMemo(() => HALF.map((a) => incisorGeometry(a)), []);
  const gum = useMemo(() => {
    const pts = [];
    for (let x = -17; x <= 17; x += 1) pts.push(new THREE.Vector3(x, -1.2, -ARCH * x * x - 0.2));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 2.7, 24, false);
  }, []);
  const pose = useMemo(() => archPose(), []);
  const teeth = useRef<(THREE.Group | null)[]>([]);
  const shells = useRef<(THREE.Mesh | null)[]>([]);
  const p = useRef(0);
  const tray = useRef(0);

  useFrame((_, dt) => {
    const goal = [0, 0, 0.5, 0.85, 1][at] ?? 1;
    p.current = damp(p.current, goal, goal < p.current ? 6 : 1.4, dt);
    tray.current = damp(tray.current, at >= 1 && at <= 3 ? 1 : 0, 3.5, dt);
    const k = 1 - p.current;
    pose.forEach((a, i) => {
      const t = teeth.current[i];
      if (!t) return;
      t.position.set(a.x + CROWD.dx[i] * k, CROWD.dy[i] * k, a.z + CROWD.dz[i] * k);
      t.rotation.set(0, -a.ry + CROWD.ry[i] * k, CROWD.rz[i] * k);
      const s = shells.current[i];
      if (s) s.position.y = (1 - tray.current) * 6;
    });
    const mat = shells.current[0]?.material as THREE.MeshPhysicalMaterial | undefined;
    if (mat) mat.opacity = tray.current * 0.42;
  });

  return (
    <group position={[0, -2, 0]}>
      <mesh geometry={gum} material={looks.gum} />
      {pose.map((_, i) => (
        <group key={i} ref={(el) => { teeth.current[i] = el; }}>
          <mesh geometry={geos[i]} material={looks.enamel} />
          <mesh ref={(el) => { shells.current[i] = el; }} geometry={geos[i]} material={looks.aligner} scale={[1.08, 1.03, 1.3]} renderOrder={30} />
        </group>
      ))}
    </group>
  );
}

// ── Check-up: tartar → scaler → polish → clean ──────────────────────────────────────────────────────────

const RED = new THREE.Color("#c4505b");
const TMP_M = new THREE.Matrix4();
const TMP_Q = new THREE.Quaternion();
const TMP_S = new THREE.Vector3();

/** Little lumps of tartar around the visible neck of each molar (seeded, so it looks the same every time). */
function tartarSpots() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { p: THREE.Vector3; r: number }[] = [];
  for (const cx of [-GAP, 0, GAP])
    for (let i = 0; i < 64; i++) {
      const phi = (i / 64) * Math.PI * 2 + rnd() * 0.08;
      const sq = Math.pow(Math.pow(Math.abs(Math.cos(phi)), 3) + Math.pow(Math.abs(Math.sin(phi)), 3), -1 / 3);
      if (Math.sin(phi) < -0.35) continue;
      const rr = 0.86 + rnd() * 0.06;
      out.push({ p: new THREE.Vector3(cx + Math.cos(phi) * sq * 5.5 * rr, 0.95 + rnd() * 0.9, Math.sin(phi) * sq * 5 * rr), r: 0.38 + rnd() * 0.42 });
    }
  return out;
}
const PINK = new THREE.Color("#d98389");

function CheckupScene({ at, looks }: { at: number; looks: Looks }) {
  const molar = useMolar();
  const g = useMemo(() => ({ gum: blockGeometry({ y0: -4.5, y1: 0.7, w: 38, d: 14, round: 1.8 }) }), []);
  const tartar = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => tartarSpots(), []);
  const amount = useRef(1);
  const scaler = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const cupSpin = useRef<THREE.Mesh>(null);
  const gumMesh = useRef<THREE.Mesh>(null);
  const tooth = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    amount.current = damp(amount.current, at === 0 ? 1 : 0, at === 0 ? 5 : 0.9, dt);
    const sweep = Math.sin(t * 1.6) * (GAP + 2);
    const mesh = tartar.current;
    if (mesh) {
      spots.forEach((sp, i) => {
        // While scaling, tartar near the scaler tip goes first.
        const near = at === 1 ? THREE.MathUtils.clamp(1 - Math.abs(sp.p.x - sweep) / 9, 0, 1) : 0;
        const k = Math.max(0, amount.current - near * 0.35) * sp.r;
        TMP_M.compose(sp.p, TMP_Q, TMP_S.setScalar(Math.max(k, 0.0001)));
        mesh.setMatrixAt(i, TMP_M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const sc = scaler.current;
    if (sc) {
      sc.position.x = damp(sc.position.x, at === 1 ? sweep : 30, at === 1 ? 6 : 3, dt);
      sc.visible = sc.position.x < 28;
    }
    const cp = cup.current;
    if (cp) {
      cp.position.y = damp(cp.position.y, at === 2 ? 0 : 14, 4, dt);
      cp.position.x = at === 2 ? Math.sin(t * 0.9) * 2 : cp.position.x;
      cp.visible = cp.position.y < 13.8;
    }
    if (cupSpin.current) cupSpin.current.rotation.y = t * 12;
    const gm = gumMesh.current?.material as THREE.MeshPhysicalMaterial | undefined;
    gm?.color.lerpColors(RED, PINK, THREE.MathUtils.clamp(1 - amount.current, 0, 1));
    const en = tooth.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (en) en.clearcoatRoughness = damp(en.clearcoatRoughness, at >= 2 ? 0.03 : 0.22, 2, dt);
  });

  return (
    <group position={[0, -1.5, 0]}>
      <mesh ref={gumMesh} geometry={g.gum} material={looks.gumLive} />
      {[-GAP, 0, GAP].map((x) => (
        <mesh key={x} ref={x === 0 ? tooth : undefined} geometry={molar.crown} material={looks.enamelLive} position={[x, 0, 0]} />
      ))}
      <instancedMesh ref={tartar} args={[undefined, undefined, spots.length]} material={looks.tartar}>
        <icosahedronGeometry args={[1, 2]} />
      </instancedMesh>
      {/* Ultrasonic scaler: a fine tip on a slim handle, resting at the gum line. */}
      <group ref={scaler} position={[30, 1.4, 6.2]} visible={false}>
        <mesh material={looks.steel} rotation={[0.9, 0, 0]} position={[0, 1.1, 0.9]}>
          <cylinderGeometry args={[0.12, 0.05, 3, 12]} />
        </mesh>
        <mesh material={looks.steel} rotation={[0.9, 0, 0]} position={[0, 4.2, 3.2]}>
          <cylinderGeometry args={[0.32, 0.18, 5.4, 16]} />
        </mesh>
        <mesh material={looks.handle} rotation={[0.9, 0, 0]} position={[0, 7.6, 6]}>
          <cylinderGeometry args={[0.55, 0.45, 5, 24]} />
        </mesh>
      </group>
      {/* Polishing cup: a soft rubber cup spinning on the enamel. */}
      <group ref={cup} position={[0, 14, 0]} visible={false}>
        <group position={[0, 3.6, 6.1]} rotation={[-Math.PI / 2 - 0.35, 0, 0.35]}>
          <mesh ref={cupSpin} material={looks.rubber}>
            <cylinderGeometry args={[1.5, 1.05, 1.5, 28, 1, true]} />
          </mesh>
          <mesh material={looks.rubber} position={[0, -0.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.05, 28]} />
          </mesh>
          <mesh material={looks.steel} position={[0, -2.4, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 3.6, 16]} />
          </mesh>
          <mesh material={looks.handle} position={[0, -6, 0]}>
            <cylinderGeometry args={[0.9, 0.9, 4, 24]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// ── Stage ───────────────────────────────────────────────────────────────────────────────────────────────

const CAMERA: Record<Scene3D, { pos: V3; target: V3; fov: number }> = {
  missing: { pos: [0, 9, 60], target: [0, -3.5, 0], fov: 30 },
  crooked: { pos: [0, 9, 40], target: [0, 2.2, -2], fov: 30 },
  checkup: { pos: [0, 24, 58], target: [0, 1.2, 0], fov: 30 },
};

function Sway({ on, target }: { on: boolean; target: V3 }) {
  const sph = useRef<THREE.Spherical | null>(null);
  const t0 = useMemo(() => new THREE.Vector3(...target), [target]);
  useFrame(({ camera, clock }) => {
    if (!on) return;
    if (!sph.current) sph.current = new THREE.Spherical().setFromVector3(camera.position.clone().sub(t0));
    const s = sph.current.clone();
    s.theta += Math.sin(clock.elapsedTime * 0.35) * 0.22;
    camera.position.setFromSpherical(s).add(t0);
    camera.lookAt(t0);
  });
  return null;
}

export default function Care3D({ scene, at, paused }: { scene: Scene3D; at: number; paused?: boolean }) {
  const looks = useLooks();
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [touched, setTouched] = useState(false);
  const cam = CAMERA[scene];
  useEffect(() => () => Object.values(looks).forEach((m) => m.dispose()), [looks]);

  let body: ReactNode = null;
  if (scene === "missing") body = <MissingScene at={at} looks={looks} />;
  else if (scene === "crooked") body = <CrookedScene at={at} looks={looks} />;
  else body = <CheckupScene at={at} looks={looks} />;

  return (
    <Canvas
      className="cursor-grab touch-pan-y active:cursor-grabbing"
      gl={{ stencil: true, antialias: true, alpha: true }}
      dpr={[1, 1.75]}
      frameloop={paused ? "never" : "always"}
      camera={{ fov: cam.fov, near: 1, far: 300, position: cam.pos }}
      onCreated={({ camera, gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.localClippingEnabled = true;
        camera.lookAt(...cam.target);
      }}
    >
      <Environment resolution={256} frames={1} environmentIntensity={0.8}>
        <color attach="background" args={["#2a3042"]} />
        <Lightformer form="rect" intensity={2.6} position={[0, 16, 2]} scale={[14, 14]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.6} position={[-14, 5, 8]} scale={[4, 16]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} position={[14, 5, -4]} scale={[4, 16]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} position={[0, 2, 16]} scale={[20, 3]} target={[0, 0, 0]} />
      </Environment>
      <hemisphereLight args={["#ffffff", "#3a3f52", 0.65]} />
      <directionalLight position={[22, 34, 30]} intensity={2.4} />
      <directionalLight position={[-24, 10, 26]} intensity={0.55} color="#cfe0ff" />
      <ContactShadows position={[0, scene === "missing" ? -15.2 : -8.4, 0]} scale={60} blur={3} far={24} opacity={0.6} frames={1} color="#000" />
      {body}
      <OrbitControls
        target={cam.target}
        enableZoom={false}
        enablePan={false}
        enableDamping
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.7}
        minPolarAngle={0.95}
        maxPolarAngle={1.65}
        onStart={() => setTouched(true)}
      />
      <Sway on={!reduced && !touched} target={cam.target} />
    </Canvas>
  );
}
