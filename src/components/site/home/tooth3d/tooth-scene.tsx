"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { buildImplant, buildNaturalTooth, pickLayer, type Layer } from "./geometry";

/**
 * A realistic cut-away molar (and implant), lit like the AEP digital-twin studio: softbox Lightformers rendered once
 * into an environment map (no image files), a hemisphere + key light, Neutral tone mapping and physical materials.
 * The cut is a clipping plane at z = 0; each layer's cross-section is filled with the stencil-cap technique, so the
 * section reads as solid enamel, dentine, pulp, gum and bone instead of a hollow shell.
 */

export type Mode = "natural" | "implant";
type Id = "enamel" | "dentine" | "pulp" | "canals" | "gum" | "bone" | "crown" | "abutment" | "post";

const CUT = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
const COPPER = new THREE.Color("#e0884a");
const TARGET = new THREE.Vector3(1.6, -3.4, -1);

// ── Materials ───────────────────────────────────────────────────────────────────────────────────────────

const physical = (o: THREE.MeshPhysicalMaterialParameters, clip = true) => new THREE.MeshPhysicalMaterial({ ...o, clippingPlanes: clip ? [CUT] : null });

function trabecular(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#ead9b9";
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${170 + rnd() * 30}, ${120 + rnd() * 25}, ${80 + rnd() * 20}, ${0.25 + rnd() * 0.35})`;
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 256, 2 + rnd() * 7, 1.5 + rnd() * 5, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLooks() {
  const cap = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      ...extra,
      stencilWrite: true,
      stencilRef: 0,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ReplaceStencilOp,
      stencilZFail: THREE.ReplaceStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
  return {
    surface: {
      enamel: physical({ color: "#f4f0e6", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, ior: 1.63, specularIntensity: 1 }),
      dentine: physical({ color: "#e2cd9c", roughness: 0.5 }),
      pulp: physical({ color: "#b8404b", roughness: 0.45 }),
      canals: physical({ color: "#a93a46", roughness: 0.45 }),
      gum: physical({ color: "#d98389", roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color("#ffc2c6"), clearcoat: 0.35, clearcoatRoughness: 0.4 }),
      bone: physical({ color: "#e4d0ac", roughness: 0.85 }),
      crown: physical({ color: "#f5f2ea", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, ior: 1.6 }),
      abutment: physical({ color: "#c6cad1", metalness: 1, roughness: 0.16 }, false),
      post: physical({ color: "#a2a7af", metalness: 1, roughness: 0.32 }, false),
    } as Record<Id, THREE.MeshPhysicalMaterial>,
    cap: {
      enamel: cap("#f7f3e9", { roughness: 0.35 }),
      dentine: cap("#ecd29a", { roughness: 0.6 }),
      pulp: cap("#c84d59", { roughness: 0.5 }),
      canals: cap("#ad3a47", { roughness: 0.5 }),
      gum: cap("#cd6a72", { roughness: 0.5 }),
      bone: cap("#ffffff", { roughness: 0.9, map: trabecular() }),
      crown: cap("#f3efe6", { roughness: 0.35 }),
    } as Partial<Record<Id, THREE.MeshStandardMaterial>>,
  };
}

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
const clearStencil = (gl: THREE.WebGLRenderer) => gl.clearStencil();

/** One cut layer: stencil passes, its cross-section cap, then its outer surface. */
function CutLayer({ geos, surface, cap, order }: { geos: THREE.BufferGeometry[]; surface: THREE.Material; cap: THREE.Material; order: number }) {
  return (
    <>
      {geos.map((g, i) => (
        <group key={i}>
          <mesh geometry={g} material={stencilBack} renderOrder={order} />
          <mesh geometry={g} material={stencilFront} renderOrder={order} />
          <mesh geometry={g} material={surface} renderOrder={20} />
        </group>
      ))}
      <mesh position={[0, -3, -0.0005]} material={cap} renderOrder={order + 0.5} onAfterRender={clearStencil}>
        <planeGeometry args={[40, 40]} />
      </mesh>
    </>
  );
}

// ── Scene ───────────────────────────────────────────────────────────────────────────────────────────────

const NATURAL_ORDER: Id[] = ["bone", "gum", "enamel", "dentine", "pulp", "canals"];
const IMPLANT_ORDER: Id[] = ["bone", "gum", "crown"];

function Model({ mode, selected, onSelect, onHover }: { mode: Mode; selected: string; onSelect: (id: string) => void; onHover: (on: boolean) => void }) {
  const natural = useMemo(() => buildNaturalTooth(), []);
  const implant = useMemo(() => buildImplant(), []);
  const looks = useMemo(() => makeLooks(), []);

  // Highlight the selected part with a soft copper glow.
  useEffect(() => {
    for (const [id, m] of Object.entries(looks.surface)) {
      m.emissive.copy(id === selected ? COPPER : new THREE.Color(0));
      m.emissiveIntensity = id !== selected ? 0 : id === "post" || id === "abutment" ? 0.1 : 0.28;
    }
    for (const [id, m] of Object.entries(looks.cap)) {
      if (!m) continue;
      m.emissive.copy(id === selected ? COPPER : new THREE.Color(0));
      m.emissiveIntensity = id === selected ? 0.32 : 0;
    }
  }, [looks, selected]);

  const natGeos: Record<string, THREE.BufferGeometry[]> = {
    bone: [natural.geo.bone],
    gum: [natural.geo.gum],
    enamel: [natural.geo.enamel],
    dentine: [natural.geo.dentineCore, ...natural.geo.roots],
    pulp: [natural.geo.pulp],
    canals: natural.geo.canals,
  };
  const impGeos: Record<string, THREE.BufferGeometry[]> = { bone: [implant.geo.bone], gum: [implant.geo.gum], crown: [implant.geo.crown] };

  const pick = (ray: THREE.Ray): string | null => {
    const caster = new THREE.Raycaster(ray.origin, ray.direction);
    if (mode === "implant") {
      const hits = caster.intersectObjects([implant.metal.abutment, implant.metal.post], false);
      if (hits[0]) return hits[0].object === implant.metal.post ? "post" : "abutment";
    }
    const t = ray.direction.z !== 0 ? -ray.origin.z / ray.direction.z : -1;
    if (t > 0) {
      const p = ray.origin.clone().addScaledVector(ray.direction, t);
      const layers = (mode === "natural" ? natural.layers : implant.layers) as Layer<string>[];
      const id = pickLayer(p, layers);
      if (id && (mode === "natural" || id === "crown")) return id;
      if (id && mode === "implant") return null;
    }
    // Outside the section: the far half's outer surface, seen at an angle.
    const layers = (mode === "natural" ? natural.layers : implant.layers) as Layer<string>[];
    for (const l of layers) {
      const probe = l.meshes.map((m) => new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
      const hit = caster.intersectObjects(probe, false).find((h) => h.point.z <= 0);
      if (hit && (mode === "natural" || l.id === "crown")) return l.id;
    }
    return null;
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const id = pick(e.ray);
    if (id) onSelect(id);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => onHover(pick(e.ray) !== null);

  const order = mode === "natural" ? NATURAL_ORDER : IMPLANT_ORDER;
  const geos = mode === "natural" ? natGeos : impGeos;
  return (
    <group>
      {order.map((id, i) => (
        <CutLayer key={`${mode}-${id}`} geos={geos[id]} surface={looks.surface[id]} cap={looks.cap[id]!} order={i + 1} />
      ))}
      {mode === "implant" && (
        <>
          <mesh geometry={implant.geo.abutment} material={looks.surface.abutment} renderOrder={20} />
          <mesh geometry={implant.geo.post} material={looks.surface.post} renderOrder={20} />
        </>
      )}
      {/* Invisible catcher: all picking is done from the ray, so the cut face and the parts behind it both work. */}
      <mesh position={[0, -3, 0.001]} onClick={onClick} onPointerMove={onMove} onPointerOut={() => onHover(false)}>
        <planeGeometry args={[40, 40]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

/** Gentle idle sway around the front-right view until the visitor turns the model themselves. */
function Sway({ enabled, controls }: { enabled: boolean; controls: React.RefObject<{ target: THREE.Vector3; update: () => void } | null> }) {
  const camera = useThree((s) => s.camera);
  const sph = useRef(new THREE.Spherical(70, 1.34, 0.62));
  useFrame(({ clock }) => {
    if (!enabled) return;
    sph.current.theta = 0.62 + Math.sin(clock.elapsedTime * 0.32) * 0.24;
    camera.position.setFromSpherical(sph.current).add(TARGET);
    camera.lookAt(TARGET);
    controls.current?.update();
  });
  return null;
}

export default function ToothScene({
  mode,
  selected,
  onSelect,
  active,
  onReady,
}: {
  mode: Mode;
  selected: string;
  onSelect: (id: string) => void;
  active: boolean;
  onReady: () => void;
}) {
  // Client-only component (loaded with ssr: false), so reading the media query while rendering is safe.
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [touched, setTouched] = useState(false);
  const [hover, setHover] = useState(false);
  const controls = useRef<{ target: THREE.Vector3; update: () => void } | null>(null);
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const start = useMemo(() => new THREE.Vector3().setFromSpherical(new THREE.Spherical(70, 1.34, 0.62)).add(TARGET), []);

  return (
    <Canvas
      className={hover ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}
      gl={{ stencil: true, antialias: true, alpha: true }}
      dpr={[1, 1.75]}
      frameloop={!active ? "never" : reduced || touched ? "demand" : "always"}
      camera={{ fov: 28, near: 1, far: 300, position: [start.x, start.y, start.z] }}
      onCreated={({ camera, gl }) => {
        // Renderer settings from the AEP studio: Neutral tone mapping, sRGB, local clipping for the cut.
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.localClippingEnabled = true;
        camera.lookAt(TARGET);
        requestAnimationFrame(() => onReady());
      }}
    >
      <Environment resolution={256} frames={1} environmentIntensity={0.75}>
        <color attach="background" args={["#d9dadd"]} />
        <Lightformer form="rect" intensity={2.4} position={[0, 16, 2]} scale={[14, 14]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.8} position={[-14, 5, 8]} scale={[4, 16]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.9} position={[14, 5, -4]} scale={[4, 16]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} position={[0, 2, 16]} scale={[20, 3]} target={[0, 0, 0]} />
      </Environment>
      <hemisphereLight args={["#ffffff", "#d8d2cc", 0.7]} />
      <directionalLight position={[26, 34, 30]} intensity={2.3} />
      <directionalLight position={[-20, 8, 30]} intensity={0.45} />

      <ContactShadows position={[0, -15.4, 0]} scale={46} blur={2.6} far={22} opacity={0.32} frames={1} color="#1c2740" />
      <Model mode={mode} selected={selected} onSelect={onSelect} onHover={setHover} />

      <OrbitControls
        ref={controls as never}
        target={TARGET}
        enableZoom={false}
        enablePan={false}
        enableRotate={!coarse}
        enableDamping
        minAzimuthAngle={-0.8}
        maxAzimuthAngle={0.9}
        minPolarAngle={1.0}
        maxPolarAngle={1.75}
        onStart={() => setTouched(true)}
      />
      <Sway enabled={!reduced && !touched} controls={controls} />
    </Canvas>
  );
}
