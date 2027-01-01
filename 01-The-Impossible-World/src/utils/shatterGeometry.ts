import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantizeKey(v: THREE.Vector3): string {
  return `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`;
}

interface ShardBuildData {
  outerTris: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]>;
  center: THREE.Vector3;
}

export interface ShatteredSphereResult {
  geometry: THREE.BufferGeometry;
  shardCount: number;
  vertexCount: number;
}

/**
 * Generates one unified BufferGeometry of irregular pre-cut spherical shards.
 * At uBreak = 0, the outer triangles match the exact seamless sphere with
 * smooth spherical normals. As uBreak increases, each shard rotates around
 * its own centroid and blasts outward, exposing solid obsidian inner walls
 * glowing along the fractured rim.
 */
export function buildShatteredSphereGeometry(
  radius: number,
  isSmall: boolean
): ShatteredSphereResult {
  const detail = isSmall ? 3 : 4;
  const targetShards = isSmall ? 30 : 72;
  const innerScale = 0.9;
  const rand = mulberry32(20270101);

  const baseGeo = new THREE.IcosahedronGeometry(radius, detail);
  const posAttr = baseGeo.getAttribute('position') as THREE.BufferAttribute;
  const triCount = posAttr.count / 3;

  // Deterministic jittered Fibonacci sphere seeds for irregular Voronoi shards
  const seeds: THREE.Vector3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < targetShards; i++) {
    const y = 1 - ((i + 0.5) / targetShards) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const p = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
    // Organic irregular jitter so shard silhouettes vary like broken stone
    p.x += (rand() - 0.5) * 0.28;
    p.y += (rand() - 0.5) * 0.28;
    p.z += (rand() - 0.5) * 0.28;
    p.normalize();
    seeds.push(p);
  }

  const shards: ShardBuildData[] = Array.from({ length: targetShards }, () => ({
    outerTris: [],
    center: new THREE.Vector3(),
  }));

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  // Assign every triangle to its nearest spherical seed (100% seamless partition)
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    va.fromBufferAttribute(posAttr, i0);
    vb.fromBufferAttribute(posAttr, i0 + 1);
    vc.fromBufferAttribute(posAttr, i0 + 2);

    centroid.copy(va).add(vb).add(vc).normalize();

    let bestIdx = 0;
    let bestDot = -2;
    for (let s = 0; s < targetShards; s++) {
      const d = centroid.dot(seeds[s]);
      if (d > bestDot) {
        bestDot = d;
        bestIdx = s;
      }
    }

    const shard = shards[bestIdx];
    shard.outerTris.push([va.clone(), vb.clone(), vc.clone()]);
    shard.center.add(va).add(vb).add(vc);
  }

  // Filter out any empty shards and finalize centroids
  const activeShards = shards.filter((s) => s.outerTris.length > 0);
  for (const shard of activeShards) {
    shard.center.divideScalar(shard.outerTris.length * 3).multiplyScalar(0.95);
  }

  // Pre-collect output vertex arrays
  const positions: number[] = [];
  const normals: number[] = [];
  const shardCenters: number[] = [];
  const shardDirs: number[] = [];
  const shardAxes: number[] = [];
  const shardSpeeds: number[] = [];
  const shardSpins: number[] = [];
  const shardDelays: number[] = [];
  const isInnerArr: number[] = [];

  const nTmp = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const wallNormal = new THREE.Vector3();

  const pushVertex = (
    p: THREE.Vector3,
    n: THREE.Vector3,
    center: THREE.Vector3,
    dir: THREE.Vector3,
    axis: THREE.Vector3,
    speed: number,
    spin: number,
    delay: number,
    isInner: number
  ) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    shardCenters.push(center.x, center.y, center.z);
    shardDirs.push(dir.x, dir.y, dir.z);
    shardAxes.push(axis.x, axis.y, axis.z);
    shardSpeeds.push(speed);
    shardSpins.push(spin);
    shardDelays.push(delay);
    isInnerArr.push(isInner);
  };

  for (const shard of activeShards) {
    // Outward radial blast direction with subtle tangential swirl
    const dir = shard.center.clone().normalize();
    const swirl = new THREE.Vector3(
      (rand() - 0.5) * 0.24,
      (rand() - 0.5) * 0.24,
      (rand() - 0.5) * 0.16
    );
    dir.add(swirl).normalize();

    const axis = new THREE.Vector3(
      rand() - 0.5,
      rand() - 0.5,
      rand() - 0.5
    ).normalize();
    if (axis.lengthSq() < 0.01) axis.set(0, 1, 0);

    const speed = 2.4 + rand() * 3.1;
    const spin = 1.8 + rand() * 3.6;
    // Front shards (positive z) release a hair earlier for dramatic peeling
    const frontBias = 1 - (dir.z * 0.5 + 0.5);
    const delay = frontBias * 0.08 + rand() * 0.06;

    // Count undirected edges to identify fracture boundary walls
    const edgeMap = new Map<
      string,
      { a: THREE.Vector3; b: THREE.Vector3; count: number }
    >();

    const registerEdge = (p1: THREE.Vector3, p2: THREE.Vector3) => {
      const k1 = quantizeKey(p1);
      const k2 = quantizeKey(p2);
      const key = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        edgeMap.set(key, { a: p1, b: p2, count: 1 });
      }
    };

    // 1. Outer curved sphere faces (exact smooth spherical normals)
    for (const [p0, p1, p2] of shard.outerTris) {
      pushVertex(p0, nTmp.copy(p0).normalize(), shard.center, dir, axis, speed, spin, delay, 0);
      pushVertex(p1, nTmp.copy(p1).normalize(), shard.center, dir, axis, speed, spin, delay, 0);
      pushVertex(p2, nTmp.copy(p2).normalize(), shard.center, dir, axis, speed, spin, delay, 0);

      registerEdge(p0, p1);
      registerEdge(p1, p2);
      registerEdge(p2, p0);

      // 2. Inner recessed obsidian back face (reversed winding)
      const i0 = p0.clone().multiplyScalar(innerScale);
      const i1 = p1.clone().multiplyScalar(innerScale);
      const i2 = p2.clone().multiplyScalar(innerScale);
      pushVertex(i0, nTmp.copy(p0).normalize().negate(), shard.center, dir, axis, speed, spin, delay, 0.55);
      pushVertex(i2, nTmp.copy(p2).normalize().negate(), shard.center, dir, axis, speed, spin, delay, 0.55);
      pushVertex(i1, nTmp.copy(p1).normalize().negate(), shard.center, dir, axis, speed, spin, delay, 0.55);
    }

    // 3. Solid fractured side walls along shard perimeter edges
    for (const edge of edgeMap.values()) {
      if (edge.count !== 1) continue;
      const u = edge.a;
      const v = edge.b;
      const uIn = u.clone().multiplyScalar(innerScale);
      const vIn = v.clone().multiplyScalar(innerScale);

      e1.subVectors(uIn, u);
      e2.subVectors(v, u);
      wallNormal.crossVectors(e1, e2).normalize();
      if (wallNormal.lengthSq() < 0.001) continue;

      pushVertex(u, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);
      pushVertex(uIn, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);
      pushVertex(v, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);

      pushVertex(v, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);
      pushVertex(uIn, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);
      pushVertex(vIn, wallNormal, shard.center, dir, axis, speed, spin, delay, 1.0);
    }
  }

  baseGeo.dispose();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aShardCenter', new THREE.Float32BufferAttribute(shardCenters, 3));
  geometry.setAttribute('aShardDir', new THREE.Float32BufferAttribute(shardDirs, 3));
  geometry.setAttribute('aShardAxis', new THREE.Float32BufferAttribute(shardAxes, 3));
  geometry.setAttribute('aShardSpeed', new THREE.Float32BufferAttribute(shardSpeeds, 1));
  geometry.setAttribute('aShardSpin', new THREE.Float32BufferAttribute(shardSpins, 1));
  geometry.setAttribute('aShardDelay', new THREE.Float32BufferAttribute(shardDelays, 1));
  geometry.setAttribute('aIsInner', new THREE.Float32BufferAttribute(isInnerArr, 1));

  // Generous bounding sphere so exploding shards never frustum-cull prematurely
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), radius + 12);

  return {
    geometry,
    shardCount: activeShards.length,
    vertexCount: positions.length / 3,
  };
}
