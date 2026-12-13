import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { crownGeometry, rootGeometry, implantPostGeometry, insideMesh, buildNaturalTooth, pickLayer } from "@/components/site/home/tooth3d/geometry";

/** Every undirected edge must belong to exactly two triangles: the stencil cut-away needs closed meshes. */
function openEdges(geo: THREE.BufferGeometry): number {
  const idx = geo.getIndex();
  const pos = geo.getAttribute("position");
  const key = (i: number) => `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
  const count = new Map<string, number>();
  const tri = idx ? idx.count / 3 : pos.count / 3;
  const at = (n: number) => (idx ? idx.getX(n) : n);
  for (let t = 0; t < tri; t++) {
    const v = [key(at(t * 3)), key(at(t * 3 + 1)), key(at(t * 3 + 2))];
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3];
      if (a === b) continue; // degenerate sliver at a pole
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const c of count.values()) if (c !== 2) bad++;
  return bad;
}

describe("tooth geometry", () => {
  it("builds a closed molar crown of the requested size", () => {
    const g = crownGeometry({ a: 5.5, b: 5, height: 7.5, cusp: 1.2 });
    expect(openEdges(g)).toBe(0);
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    expect(bb.min.y).toBeCloseTo(0, 1);
    expect(bb.max.y).toBeGreaterThan(7.5);
    expect(bb.max.y).toBeLessThan(9.5);
    expect(bb.max.x).toBeGreaterThan(5);
    expect(bb.max.x).toBeLessThan(6);
  });

  it("builds a closed tapering root that ends at its apex", () => {
    const g = rootGeometry({ path: [[1.8, 0.5, 0], [2.4, -5, 0], [3, -12, 0]], r0: 2.2, r1: 0.5 });
    expect(openEdges(g)).toBe(0);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeGreaterThan(-12.6);
    expect(g.boundingBox!.min.y).toBeLessThan(-11.4);
  });

  it("builds a closed threaded implant post", () => {
    const g = implantPostGeometry();
    expect(openEdges(g)).toBe(0);
  });

  it("knows whether a point is inside a closed mesh", () => {
    const crown = new THREE.Mesh(crownGeometry({ a: 5.5, b: 5, height: 7.5, cusp: 1.2 }));
    expect(insideMesh(new THREE.Vector3(0, 3, 0), crown)).toBe(true);
    expect(insideMesh(new THREE.Vector3(20, 3, 0), crown)).toBe(false);
  });

  it("picks the innermost layer at a point on the cut face", () => {
    const tooth = buildNaturalTooth();
    expect(pickLayer(new THREE.Vector3(0, 2, 0), tooth.layers)).toBe("pulp");
    expect(pickLayer(new THREE.Vector3(0, 6, 0), tooth.layers)).toBe("enamel");
    expect(pickLayer(new THREE.Vector3(9, -8, 0), tooth.layers)).toBe("bone");
    expect(pickLayer(new THREE.Vector3(9, 0, 0), tooth.layers)).toBe("gum");
    expect(pickLayer(new THREE.Vector3(30, 0, 0), tooth.layers)).toBeNull();
    const canal = tooth.canalPaths[0][3];
    expect(pickLayer(new THREE.Vector3(canal[0], canal[1], 0), tooth.layers)).toBe("canals");
    // root wall next to the canal is dentine
    expect(pickLayer(new THREE.Vector3(canal[0] + 1, canal[1], 0), tooth.layers)).toBe("dentine");
  });
});

import { gumGeometry } from "@/components/site/home/tooth3d/geometry";

describe("gum", () => {
  it("is closed and rises into a collar around the tooth", () => {
    const g = gumGeometry({ y0: -1.6, y1: 0.4, collar: 1.5 });
    expect(openEdges(g)).toBe(0);
    const pos = g.getAttribute("position");
    let nearTooth = -Infinity, atEdge = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (Math.abs(z) < 0.3 && Math.abs(Math.abs(x) - 5.6) < 0.4) nearTooth = Math.max(nearTooth, y);
      if (Math.abs(x) > 10.5) atEdge = Math.max(atEdge, y);
    }
    expect(nearTooth).toBeGreaterThan(1.4);
    expect(atEdge).toBeLessThan(0.5);
  });
});
