"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { abutmentGeometry, blockGeometry, implantPostGeometry, rootGeometry, type V3 } from "./tooth3d/geometry";

/**
 * Live 3D stories for "What brings you in?": an implant, aligners and a clean. All three share one look, taken
 * from the clinic's root canal render: a cut-away block of jaw seen from the front, pink gum wrapping each neck and
 * rising between the teeth, porous bone on the cut face, and roots sitting in pink-lined sockets. Each scene eases
 * its parts towards the story frame's pose, and the block can be turned by dragging. No model files: the shapes
 * are built in code.
 */

export type Scene3D = "missing" | "crooked" | "checkup";

const damp = THREE.MathUtils.damp;
// Everything in front of z = 0 is cut away; stencil caps fill the cut face so it reads as solid gum, bone and root.
const CUT = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

// ── Textures and materials ──────────────────────────────────────────────────────────────────────────────

/** Cancellous bone: warm cream with many rounded pores of mixed size, each with a darker floor and a light rim. */
function spongyBone(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  if (!g) return null;
  // Light bone walls first, then densely packed pores that overlap into a sponge-like web. Each pore has a
  // shadowed floor, a warm mid-tone and a lit lower lip, so it reads as a hollow, not a dot. Pores near an edge
  // are drawn again on the far side, so the texture tiles without seams.
  g.fillStyle = "#f2e2bf";
  g.fillRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pores: [number, number, number, number, number][] = [];
  for (let i = 0; i < 1250; i++) {
    const r = 4 + Math.pow(rnd(), 1.4) * 15;
    pores.push([rnd() * S, rnd() * S, r, 0.75 + rnd() * 0.5, rnd() * Math.PI]);
  }
  const at = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) draw(x + dx, y + dy);
  };
  for (const [x0, y0, r, k, rot] of pores)
    at(x0, y0, r, (x, y) => {
      const grd = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.05, x, y, r);
      grd.addColorStop(0, "rgba(146, 98, 52, 0.85)");
      grd.addColorStop(0.55, "rgba(184, 132, 76, 0.8)");
      grd.addColorStop(0.85, "rgba(220, 180, 126, 0.65)");
      grd.addColorStop(1, "rgba(236, 214, 172, 0)");
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(x, y, r * k, r, rot, 0, Math.PI * 2);
      g.fill();
    });
  // Lit lips on the lower edge of the bigger pores.
  g.lineCap = "round";
  for (const [x0, y0, r, k, rot] of pores) {
    if (r < 8) continue;
    at(x0, y0, r, (x, y) => {
      g.strokeStyle = "rgba(252, 240, 214, 0.55)";
      g.lineWidth = Math.max(1, r * 0.14);
      g.beginPath();
      g.ellipse(x, y, r * k * 0.92, r * 0.92, rot, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.2, 1.8);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeLooks() {
  const phys = (o: THREE.MeshPhysicalMaterialParameters, clip = false) => new THREE.MeshPhysicalMaterial({ ...o, clippingPlanes: clip ? [CUT] : null });
  const cap = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      ...extra,
      stencilWrite: true,
      stencilRef: 0,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ReplaceStencilOp,
      stencilZFail: THREE.ReplaceStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
  const gumSurface = { color: "#e0848b", roughness: 0.38, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffc9cc"), clearcoat: 0.45, clearcoatRoughness: 0.35 };
  return {
    // Ivory enamel with a soft sheen, like the render's teeth.
    enamel: phys({ color: "#f3ead8", roughness: 0.28, clearcoat: 0.75, clearcoatRoughness: 0.16, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color("#fff3dc"), ior: 1.62, emissive: new THREE.Color("#6b4a1c"), emissiveIntensity: 0.1 }),
    enamelLive: phys({ color: "#f3ead8", roughness: 0.28, clearcoat: 0.75, clearcoatRoughness: 0.3, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color("#fff3dc"), ior: 1.62, emissive: new THREE.Color("#6b4a1c"), emissiveIntensity: 0.1 }),
    rootIvory: phys({ color: "#eedbb2", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color("#fff1d6"), emissive: new THREE.Color("#6b4a1c"), emissiveIntensity: 0.08 }),
    crown: phys({ color: "#f6f0e2", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, ior: 1.6 }),
    gum: phys(gumSurface, true),
    gumLive: phys(gumSurface, true),
    bone: phys({ color: "#e9d6b0", roughness: 0.85 }, true),
    socket: phys({ color: "#d9767f", roughness: 0.5 }, true),
    capGum: cap("#df7f87", { roughness: 0.5 }),
    capGumLive: cap("#df7f87", { roughness: 0.5 }),
    capBone: cap("#ffffff", { roughness: 0.95, map: spongyBone() }),
    capSocket: cap("#d46b75", { roughness: 0.55 }),
    titanium: phys({ color: "#a7acb4", metalness: 1, roughness: 0.28 }),
    abutment: phys({ color: "#c9cdd4", metalness: 1, roughness: 0.15 }),
    steel: phys({ color: "#d6dae0", metalness: 1, roughness: 0.2 }),
    handle: phys({ color: "#2d3e61", roughness: 0.4, clearcoat: 0.6 }),
    rubber: phys({ color: "#7fb0d8", roughness: 0.55, side: THREE.DoubleSide }),
    tartar: phys({ color: "#c99a45", roughness: 0.85 }),
    aligner: phys({ color: "#e8f5ff", roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0, depthWrite: false }),
  };
}
type Looks = ReturnType<typeof makeLooks>;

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

/**
 * One cut layer: stencil passes, its cross-section cap, then its outer surface. Each geometry sits in its own group
 * (exposed through `groups`, so a scene can move roots with their crowns); later layers paint over earlier caps.
 */
function CutLayer({
  geos,
  positions,
  surface,
  cap,
  order,
  groups,
  surfaceRef,
  capRef,
}: {
  geos: THREE.BufferGeometry[];
  positions?: V3[];
  surface: THREE.Material;
  cap: THREE.Material;
  order: number;
  groups?: RefObject<(THREE.Group | null)[]>;
  surfaceRef?: RefObject<THREE.Mesh | null>;
  capRef?: RefObject<THREE.Mesh | null>;
}) {
  return (
    <>
      {geos.map((g, i) => (
        <group
          key={i}
          position={groups ? undefined : (positions?.[i] ?? [0, 0, 0])}
          ref={(el) => {
            if (groups) groups.current[i] = el;
          }}
        >
          <mesh geometry={g} material={stencilBack} renderOrder={order} />
          <mesh geometry={g} material={stencilFront} renderOrder={order} />
          <mesh ref={i === 0 ? surfaceRef : undefined} geometry={g} material={surface} renderOrder={20} />
        </group>
      ))}
      <mesh ref={capRef} position={[0, -4, -0.0005]} material={cap} renderOrder={order + 0.5} onAfterRender={(gl) => gl.clearStencil()}>
        <planeGeometry args={[60, 50]} />
      </mesh>
    </>
  );
}

// ── The jaw block ───────────────────────────────────────────────────────────────────────────────────────

type Slot = { x: number; a: number; b: number; collar: number };

/**
 * Gum: a closed slab over the bone whose top rises into a collar round every tooth's neck and peaks between
 * neighbours (the papillae), with softened outer edges. It runs down the sides, so the cut face shows a pink rim.
 */
function gumGeometry(slots: Slot[], { w, d, y0, y1, nx = 150, nz = 60 }: { w: number; d: number; y0: number; y1: number; nx?: number; nz?: number }) {
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const height = (x: number, z: number) => {
    let rise = 0;
    for (const s of slots) {
      const n = Math.pow(Math.pow(Math.abs(x - s.x) / s.a, 4) + Math.pow(Math.abs(z) / s.b, 4), 0.25);
      rise = Math.max(rise, n <= 1 ? s.collar : s.collar * Math.exp(-Math.pow(n - 1, 2) / 0.09));
    }
    const edge = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z));
    return y1 + rise - 0.9 * (1 - smooth(0, 2, edge));
  };
  const pos: number[] = [];
  const T = (i: number, j: number) => i * (nz + 1) + j;
  const off = (nx + 1) * (nz + 1);
  const B = (i: number, j: number) => off + T(i, j);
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
  const rim: [number, number][] = [];
  for (let i = 0; i < nx; i++) rim.push([i, 0]);
  for (let j = 0; j < nz; j++) rim.push([nx, j]);
  for (let i = nx; i > 0; i--) rim.push([i, nz]);
  for (let j = nz; j > 0; j--) rim.push([0, j]);
  for (let k = 0; k < rim.length; k++) {
    const p = rim[k], q = rim[(k + 1) % rim.length];
    idx.push(T(...q), T(...p), B(...p), T(...q), B(...p), B(...q));
  }
  return closed(pos, idx);
}

/** Orient a closed triangle list outwards (flip if its signed volume is negative) and build the geometry. */
function closed(pos: number[], idx: number[]) {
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

type Rooted = { crown: THREE.BufferGeometry; roots: THREE.BufferGeometry[]; sockets: THREE.BufferGeometry[] };

/**
 * The block: gum over bone, with a pink-lined socket on the cut face for each root. The teeth themselves are
 * drawn whole by the scene (see Tooth). `socketGroups` lets a scene move sockets with their teeth.
 */
function JawBlock({
  slots,
  teeth,
  looks,
  w,
  d,
  bottom,
  live,
  socketGroups,
  gumRef,
  gumCapRef,
}: {
  slots: Slot[];
  teeth: { x: number; parts: Rooted }[];
  looks: Looks;
  w: number;
  d: number;
  bottom: number;
  live?: boolean;
  socketGroups?: RefObject<(THREE.Group | null)[]>;
  gumRef?: RefObject<THREE.Mesh | null>;
  gumCapRef?: RefObject<THREE.Mesh | null>;
}) {
  const geo = useMemo(
    () => ({
      gum: gumGeometry(slots, { w, d, y0: bottom + 0.9, y1: 0.25 }),
      bone: blockGeometry({ y0: bottom, y1: -2.6, w: w - 1.3, d: d - 1.3, round: 0.5 }),
    }),
    [slots, w, d, bottom],
  );
  const flat = teeth.flatMap((t) => t.parts.sockets.map((s) => ({ s, x: t.x })));
  return (
    <>
      <CutLayer geos={[geo.gum]} surface={live ? looks.gumLive : looks.gum} cap={live ? looks.capGumLive : looks.capGum} order={1} surfaceRef={gumRef} capRef={gumCapRef} />
      <CutLayer geos={[geo.bone]} surface={looks.bone} cap={looks.capBone} order={2} />
      <CutLayer geos={flat.map((v) => v.s)} positions={flat.map((v) => [v.x, 0, 0] as V3)} surface={looks.socket} cap={looks.capSocket} order={3} groups={socketGroups} />
    </>
  );
}

// ── Teeth ───────────────────────────────────────────────────────────────────────────────────────────────

const MOLAR_ROOTS: V3[][] = [
  [[-2.0, 1.0, 0], [-2.4, -4, 0.15], [-2.9, -12.4, 0.4]],
  [[2.0, 1.0, 0], [2.5, -4, 0.15], [3.1, -12, 0.4]],
];

/** Closed surface from rings (bottom → top) with a pole at each end. */
function fromRings(rings: THREE.Vector3[][], bottom: THREE.Vector3, top: THREE.Vector3) {
  const seg = rings[0].length;
  const pos: number[] = [bottom.x, bottom.y, bottom.z];
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  const topIndex = pos.length / 3;
  pos.push(top.x, top.y, top.z);
  const v = (i: number, j: number) => 1 + i * seg + (j % seg);
  const idx: number[] = [];
  for (let j = 0; j < seg; j++) idx.push(0, v(0, j + 1), v(0, j));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) idx.push(v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i + 1, j));
  const last = rings.length - 1;
  for (let j = 0; j < seg; j++) idx.push(topIndex, v(last, j), v(last, j + 1));
  return closed(pos, idx);
}

/**
 * A rounded, bulbous molar crown like the render's: a soft superellipse footprint (n ≈ 2.3, not boxy) that swells
 * to its widest a third of the way up and tucks in at the neck, topped by four rounded cusps and a shallow fissure.
 */
function molarCrown({ a, b, height, cusp, y0 = 0, neck = 0.62, n = 2.3, seg = 72 }: { a: number; b: number; height: number; cusp: number; y0?: number; neck?: number; n?: number; seg?: number }) {
  const rim = height * 0.76;
  const dome = height * 0.24;
  const sigma = 0.42 * Math.min(a, b);
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const field = (x: number, z: number) => {
    let h = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const dx = x - sx * 0.42 * a, dz = z - sz * 0.42 * b;
      h += cusp * Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
    }
    h -= cusp * 0.55 * Math.exp(-Math.pow(z / (0.16 * b), 2)) * (1 - smooth(0.5 * a, 0.85 * a, Math.abs(x)));
    h -= cusp * 0.35 * Math.exp(-Math.pow(x / (0.16 * a), 2)) * (1 - smooth(0.45 * b, 0.8 * b, Math.abs(z)));
    return h;
  };
  const wall = (u: number) => (u < 0.38 ? neck + (1 - neck) * Math.sin((u / 0.38) * (Math.PI / 2)) : 1 - 0.13 * Math.pow((u - 0.38) / 0.62, 1.6));
  const dir = (j: number) => {
    const phi = (j / seg) * Math.PI * 2;
    const r = Math.pow(Math.pow(Math.abs(Math.cos(phi)), n) + Math.pow(Math.abs(Math.sin(phi)), n), -1 / n);
    return [Math.cos(phi) * r, Math.sin(phi) * r] as const;
  };
  const rings: THREE.Vector3[][] = [];
  const NW = 40, NO = 26;
  for (let i = 0; i <= NW; i++) {
    const u = i / NW;
    const w = wall(u);
    rings.push(Array.from({ length: seg }, (_, j) => {
      const [cx, cz] = dir(j);
      return new THREE.Vector3(cx * a * w, y0 + u * rim, cz * b * w);
    }));
  }
  const top = wall(1);
  for (let i = 1; i < NO; i++) {
    const v = i / NO;
    const rho = 1 - v;
    rings.push(Array.from({ length: seg }, (_, j) => {
      const [cx, cz] = dir(j);
      const x = cx * a * top * rho, z = cz * b * top * rho;
      // A rounded shoulder: the dome rises like a quarter ellipse, so the crown edge is soft, not a ledge.
      const k = smooth(0, 0.45, v);
      return new THREE.Vector3(x, y0 + rim + (dome * Math.sqrt(1 - rho * rho) + field(x, z)) * k, z);
    }));
  }
  return fromRings(rings, new THREE.Vector3(0, y0, 0), new THREE.Vector3(0, y0 + rim + dome + field(0, 0), 0));
}


function molarParts(): Rooted {
  return {
    crown: molarCrown({ a: 5.4, b: 5, height: 9.6, cusp: 1.15, y0: -1.6, neck: 0.72 }),
    roots: [...MOLAR_ROOTS.map((path) => rootGeometry({ path, r0: 2.0, r1: 0.6 }))],
    sockets: [...MOLAR_ROOTS.map((path) => rootGeometry({ path, r0: 2.5, r1: 1.0 }))],
  };
}

/** A whole tooth: crown in enamel, neck and roots in ivory; none of it is cut. */
function Tooth({ parts, looks, crownMaterial, crownRef }: { parts: Rooted; looks: Looks; crownMaterial?: THREE.Material; crownRef?: RefObject<THREE.Mesh | null> }) {
  return (
    <>
      {parts.roots.map((g, i) => (
        <mesh key={i} geometry={g} material={looks.rootIvory} renderOrder={20} />
      ))}
      <mesh ref={crownRef} geometry={parts.crown} material={crownMaterial ?? looks.enamel} renderOrder={21} />
    </>
  );
}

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
  return closed(pos, idx);
}

function incisorParts(half: number): Rooted {
  const path: V3[] = [[0, 1.0, 0], [0, -5, 0.1], [0, -11.5, 0.3]];
  return {
    crown: incisorGeometry(half),
    roots: [rootGeometry({ path, r0: 1.45, r1: 0.4, flatten: half / 2.4 })],
    sockets: [rootGeometry({ path, r0: 1.85, r1: 0.75, flatten: half / 2.4 })],
  };
}

const GAP = 11.6;
const MOLAR_SLOT = (x: number, collar = 1.7): Slot => ({ x, a: 5.0, b: 4.6, collar });

// ── Missing tooth → implant ─────────────────────────────────────────────────────────────────────────────

const MISSING_SLOTS = [MOLAR_SLOT(-GAP), MOLAR_SLOT(0, 0.7), MOLAR_SLOT(GAP)];

function MissingScene({ at, looks }: { at: number; looks: Looks }) {
  const molar = useMemo(() => molarParts(), []);
  const g = useMemo(
    () => ({ post: implantPostGeometry(), abutment: abutmentGeometry(), crown: molarCrown({ a: 5.2, b: 4.8, height: 7.6, cusp: 1.05, y0: 0.35, neck: 0.66 }) }),
    [],
  );
  const post = useRef<THREE.Group>(null);
  const abut = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const drop = (ref: RefObject<THREE.Group | null>, show: boolean, from: number, spin = 0) => {
      const o = ref.current;
      if (!o) return;
      o.position.y = damp(o.position.y, show ? 0 : from, show ? 2.6 : 8, dt);
      o.visible = o.position.y < from - 0.05;
      o.rotation.y = o.position.y * spin;
    };
    drop(post, at >= 1, 20, 0.9);
    drop(abut, at >= 2, 18);
    drop(crown, at >= 3, 18);
  });

  return (
    <group>
      <JawBlock slots={MISSING_SLOTS} teeth={[-GAP, GAP].map((x) => ({ x, parts: molar }))} looks={looks} w={40} d={15} bottom={-16.5} />
      {[-GAP, GAP].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Tooth parts={molar} looks={looks} />
        </group>
      ))}
      <group ref={post} position={[0, 20, 0]} visible={false}>
        <mesh geometry={g.post} material={looks.titanium} renderOrder={20} />
      </group>
      <group ref={abut} position={[0, 18, 0]} visible={false}>
        <mesh geometry={g.abutment} material={looks.abutment} renderOrder={20} />
      </group>
      <group ref={crown} position={[0, 18, 0]} visible={false}>
        <mesh geometry={g.crown} material={looks.crown} renderOrder={20} />
      </group>
    </group>
  );
}

// ── Crooked teeth → aligner → straight ──────────────────────────────────────────────────────────────────

const HALF = [2.55, 2.2, 1.95, 1.95, 2.2, 2.55];
const CROWD = {
  dx: [0.5, 0.6, 0.25, -0.25, -0.6, -0.5],
  dz: [0.5, -1.3, 1.2, -0.9, 1.4, -0.4],
  ry: [0.45, -0.6, 0.5, 0.5, -0.55, -0.4],
  rz: [0.08, -0.13, 0.14, -0.11, 0.13, -0.07],
};
const ROW = (() => {
  const total = HALF.reduce((s, h) => s + 2 * h + 0.25, 0);
  let x = -total / 2;
  return HALF.map((h) => {
    const cx = x + h;
    x += 2 * h + 0.25;
    return cx;
  });
})();
const FRONT_SLOTS: Slot[] = ROW.map((x, i) => ({ x, a: HALF[i] * 0.72, b: 1.7, collar: 1.5 }));

function CrookedScene({ at, looks }: { at: number; looks: Looks }) {
  const parts = useMemo(() => HALF.map((h) => incisorParts(h)), []);
  const teeth = useRef<(THREE.Group | null)[]>([]);
  const shells = useRef<(THREE.Mesh | null)[]>([]);
  const sockets = useRef<(THREE.Group | null)[]>([]);
  const p = useRef(0);
  const tray = useRef(0);

  useFrame((_, dt) => {
    const goal = [0, 0, 0.5, 0.85, 1][at] ?? 1;
    p.current = damp(p.current, goal, goal < p.current ? 6 : 1.4, dt);
    tray.current = damp(tray.current, at >= 1 && at <= 3 ? 1 : 0, 3.5, dt);
    const k = 1 - p.current;
    ROW.forEach((x, i) => {
      const px = x + CROWD.dx[i] * k, pz = CROWD.dz[i] * k, ry = CROWD.ry[i] * k, rz = CROWD.rz[i] * k;
      for (const o of [teeth.current[i], sockets.current[i]]) {
        if (!o) continue;
        o.position.set(px, 0, pz);
        o.rotation.set(0, ry, rz);
      }
      const s = shells.current[i];
      if (s) s.position.y = (1 - tray.current) * 6;
    });
    const mat = shells.current[0]?.material as THREE.MeshPhysicalMaterial | undefined;
    if (mat) mat.opacity = tray.current * 0.42;
  });

  return (
    <group>
      <JawBlock
        slots={FRONT_SLOTS}
        teeth={ROW.map((x, i) => ({ x, parts: parts[i] }))}
        looks={looks}
        w={34}
        d={9}
        bottom={-15}
        socketGroups={sockets}
      />
      {ROW.map((x, i) => (
        <group key={x} ref={(el) => { teeth.current[i] = el; }}>
          <Tooth parts={parts[i]} looks={looks} />
          <mesh ref={(el) => { shells.current[i] = el; }} geometry={parts[i].crown} material={looks.aligner} scale={[1.08, 1.03, 1.3]} renderOrder={30} />
        </group>
      ))}
    </group>
  );
}

// ── Check-up: tartar → scaler → polish → clean ──────────────────────────────────────────────────────────

const CHECK_SLOTS = [MOLAR_SLOT(-GAP), MOLAR_SLOT(0), MOLAR_SLOT(GAP)];
const RED = new THREE.Color("#c94a57");
const PINK = new THREE.Color("#e0848b");
const RED_CAP = new THREE.Color("#c4434f");
const PINK_CAP = new THREE.Color("#df7f87");
const TMP_M = new THREE.Matrix4();
const TMP_Q = new THREE.Quaternion();
const TMP_S = new THREE.Vector3();

/** Little lumps of tartar round the visible neck of each molar, just above the gum (seeded, so always the same). */
function tartarSpots() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { p: THREE.Vector3; r: number }[] = [];
  for (const cx of [-GAP, 0, GAP])
    for (let i = 0; i < 70; i++) {
      const phi = (i / 70) * Math.PI * 2 + rnd() * 0.08;
      if (Math.sin(phi) < -0.3) continue;
      const sq = Math.pow(Math.pow(Math.abs(Math.cos(phi)), 3) + Math.pow(Math.abs(Math.sin(phi)), 3), -1 / 3);
      const rr = 0.9 + rnd() * 0.06;
      out.push({ p: new THREE.Vector3(cx + Math.cos(phi) * sq * 5.4 * rr, 2.0 + rnd() * 0.8, Math.sin(phi) * sq * 5 * rr), r: 0.34 + rnd() * 0.4 });
    }
  return out;
}

function CheckupScene({ at, looks }: { at: number; looks: Looks }) {
  const molar = useMemo(() => molarParts(), []);
  const spots = useMemo(() => tartarSpots(), []);
  const tartar = useRef<THREE.InstancedMesh>(null);
  const amount = useRef(1);
  const scaler = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const cupSpin = useRef<THREE.Mesh>(null);
  const gumMesh = useRef<THREE.Mesh>(null);
  const gumCap = useRef<THREE.Mesh>(null);
  const tooth = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    amount.current = damp(amount.current, at === 0 ? 1 : 0, at === 0 ? 5 : 0.9, dt);
    const sweep = Math.sin(t * 1.6) * (GAP + 2);
    const mesh = tartar.current;
    if (mesh) {
      spots.forEach((sp, i) => {
        // While scaling, tartar near the tip goes first.
        const near = at === 1 ? THREE.MathUtils.clamp(1 - Math.abs(sp.p.x - sweep) / 9, 0, 1) : 0;
        const k = Math.max(0, amount.current - near * 0.35) * sp.r;
        TMP_M.compose(sp.p, TMP_Q, TMP_S.setScalar(Math.max(k, 0.0001)));
        mesh.setMatrixAt(i, TMP_M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const sc = scaler.current;
    if (sc) {
      sc.position.x = damp(sc.position.x, at === 1 ? sweep : 34, at === 1 ? 6 : 3, dt);
      sc.visible = sc.position.x < 32;
    }
    const cp = cup.current;
    if (cp) {
      cp.position.y = damp(cp.position.y, at === 2 ? 0 : 16, 4, dt);
      if (at === 2) cp.position.x = Math.sin(t * 0.9) * 2;
      cp.visible = cp.position.y < 15.8;
    }
    if (cupSpin.current) cupSpin.current.rotation.y = t * 12;
    const healthy = THREE.MathUtils.clamp(1 - amount.current, 0, 1);
    (gumMesh.current?.material as THREE.MeshPhysicalMaterial | undefined)?.color.lerpColors(RED, PINK, healthy);
    (gumCap.current?.material as THREE.MeshStandardMaterial | undefined)?.color.lerpColors(RED_CAP, PINK_CAP, healthy);
    const en = tooth.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (en) en.clearcoatRoughness = damp(en.clearcoatRoughness, at >= 2 ? 0.04 : 0.3, 2, dt);
  });

  return (
    <group>
      <JawBlock slots={CHECK_SLOTS} teeth={[-GAP, 0, GAP].map((x) => ({ x, parts: molar }))} looks={looks} w={40} d={15} bottom={-16.5} live gumRef={gumMesh} gumCapRef={gumCap} />
      {[-GAP, 0, GAP].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Tooth parts={molar} looks={looks} crownMaterial={looks.enamelLive} crownRef={x === 0 ? tooth : undefined} />
        </group>
      ))}
      <instancedMesh ref={tartar} args={[undefined, undefined, spots.length]} material={looks.tartar} renderOrder={20}>
        <icosahedronGeometry args={[1, 2]} />
      </instancedMesh>
      {/* Ultrasonic scaler: a fine steel tip on a slim handle, working at the gum line. */}
      <group ref={scaler} position={[34, 2.4, 6]} visible={false}>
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
      <group ref={cup} position={[0, 16, 0]} visible={false}>
        <group position={[0, 5, 5.9]} rotation={[-Math.PI / 2 - 0.35, 0, 0.35]}>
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

// Nearly straight-on, slightly from above, like the render.
const CAMERA: Record<Scene3D, { pos: V3; target: V3; fov: number }> = {
  missing: { pos: [0, 8, 92], target: [0, -3.2, 0], fov: 25 },
  crooked: { pos: [0, 7, 84], target: [0, -2.2, 0], fov: 25 },
  checkup: { pos: [0, 8, 92], target: [0, -3.2, 0], fov: 25 },
};

function Sway({ on, target }: { on: boolean; target: V3 }) {
  const sph = useRef<THREE.Spherical | null>(null);
  const t0 = useMemo(() => new THREE.Vector3(...target), [target]);
  useFrame(({ camera, clock }) => {
    if (!on) return;
    if (!sph.current) sph.current = new THREE.Spherical().setFromVector3(camera.position.clone().sub(t0));
    const s = sph.current.clone();
    s.theta += Math.sin(clock.elapsedTime * 0.35) * 0.16;
    camera.position.setFromSpherical(s).add(t0);
    camera.lookAt(t0);
  });
  return null;
}

export default function Care3D({ scene, at, paused }: { scene: Scene3D; at: number; paused?: boolean }) {
  const looks = useMemo(() => makeLooks(), []);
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
      camera={{ fov: cam.fov, near: 1, far: 400, position: cam.pos }}
      onCreated={({ camera, gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.localClippingEnabled = true;
        camera.lookAt(...cam.target);
      }}
    >
      {/* Soft studio: big warm softbox above, cool rim from behind, gentle fill from the front. */}
      <Environment resolution={256} frames={1} environmentIntensity={0.85}>
        <color attach="background" args={["#262b3a"]} />
        <Lightformer form="rect" intensity={2.4} color="#fff3e2" position={[0, 18, 8]} scale={[22, 12]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} position={[-18, 6, 10]} scale={[5, 18]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#dfe8ff" position={[18, 6, -6]} scale={[5, 18]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.3} position={[0, 0, 20]} scale={[26, 4]} target={[0, 0, 0]} />
      </Environment>
      <hemisphereLight args={["#fff8ee", "#3a3f52", 0.6]} />
      <directionalLight position={[16, 30, 40]} intensity={1.9} color="#fff4e6" />
      <directionalLight position={[-26, 12, 30]} intensity={0.6} color="#d8e4ff" />
      <ContactShadows position={[0, -16.6, 0]} scale={70} blur={3.2} far={26} opacity={0.65} frames={1} color="#000" />
      {body}
      <OrbitControls
        target={cam.target}
        enableZoom={false}
        enablePan={false}
        enableDamping
        minAzimuthAngle={-0.75}
        maxAzimuthAngle={0.75}
        minPolarAngle={1.0}
        maxPolarAngle={1.62}
        onStart={() => setTouched(true)}
      />
      <Sway on={!reduced && !touched} target={cam.target} />
    </Canvas>
  );
}
