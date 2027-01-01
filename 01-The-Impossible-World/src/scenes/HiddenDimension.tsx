import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  cloudFragmentShader,
  cloudVertexShader,
  oceanFragmentShader,
  oceanVertexShader,
  sunFragmentShader,
  sunVertexShader,
} from '../shaders/dimensionShaders';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const SKY_DUSK = new THREE.Color('#151A36');
const SKY_VIOLET = new THREE.Color('#3D1E6D');
const SKY_EMBER = new THREE.Color('#FF8A1F');
const SKY_DAWN = new THREE.Color('#F4EFE6');

interface MonolithDef {
  pos: [number, number, number];
  scale: [number, number, number];
  rot: [number, number, number];
  phase: number;
}

function buildMonoliths(isSmall: boolean): MonolithDef[] {
  const defs: MonolithDef[] = [];
  const count = isSmall ? 14 : 26;
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = Math.floor(i / 2);
    const z = -5.5 - lane * 2.25;
    const spreadX = 2.6 + ((i * 37) % 10) * 0.42;
    const x = side * spreadX;
    const y = (((i * 19) % 11) - 5) * 0.45;
    const w = 0.75 + ((i * 13) % 7) * 0.14;
    const h = 3.8 + ((i * 23) % 9) * 0.58;
    const d = 0.48 + ((i * 7) % 5) * 0.12;
    defs.push({
      pos: [x, y, z],
      scale: [w, h, d],
      rot: [((i % 5) - 2) * 0.04, side * 0.18 + ((i % 3) - 1) * 0.1, ((i % 7) - 3) * 0.025],
      phase: i * 0.87,
    });
  }
  return defs;
}

interface HiddenDimensionProps {
  isSmall: boolean;
  reducedMotion: boolean;
  progressRef: MutableRefObject<number>;
  pointerNormRef: MutableRefObject<{ x: number; y: number }>;
}

export function HiddenDimension({
  isSmall,
  reducedMotion,
  progressRef,
  pointerNormRef,
}: HiddenDimensionProps) {
  const { camera, scene, gl } = useThree();

  // Toggle visibility so only visible worlds actually render
  const [showMonoliths, setShowMonoliths] = useState(true);
  const [showOcean, setShowOcean] = useState(false);
  const [showClouds, setShowClouds] = useState(false);

  const smoothProgressRef = useRef(progressRef.current);
  const skyColorRef = useRef(new THREE.Color('#151A36'));
  const monolithGroupRef = useRef<THREE.Group>(null);
  const cloudGroupRef = useRef<THREE.Group>(null);
  const oceanMatRef = useRef<THREE.ShaderMaterial>(null);
  const cloudMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const sunMatRef = useRef<THREE.ShaderMaterial>(null);
  const sunMeshRef = useRef<THREE.Mesh>(null);
  const monolithRefs = useRef<Array<THREE.Group | null>>([]);
  const visibilityFlagsRef = useRef({ m: true, o: false, c: false });

  const monolithDefs = useMemo(() => buildMonoliths(isSmall), [isSmall]);

  // Shared geometries & materials disposed cleanly on unmount
  const { monolithGeo, stripGeo, monolithMat, monolithEdgeMat, oceanGeo, cloudGeo, sunGeo } = useMemo(() => {
    const mGeo = new THREE.BoxGeometry(1, 1, 1);
    const sGeo = new THREE.BoxGeometry(0.045, 0.88, 1.03);
    const mMat = new THREE.MeshStandardMaterial({
      color: '#1E183C',
      emissive: '#3D1E6D',
      emissiveIntensity: 0.4,
      metalness: 0.55,
      roughness: 0.34,
      transparent: true,
      opacity: 1,
    });
    const eMat = new THREE.MeshBasicMaterial({
      color: '#FF8A1F',
      transparent: true,
      opacity: 0.78,
    });

    // Upside-down particle ocean grid (lighter on phones)
    const cols = isSmall ? 38 : 82;
    const rows = isSmall ? 34 : 62;
    const total = cols * rows;
    const positions = new Float32Array(total * 3);
    const seeds = new Float32Array(total);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1) - 0.5;
        const v = r / (rows - 1);
        positions[idx * 3] = u * 30 + (Math.random() - 0.5) * 0.25;
        positions[idx * 3 + 1] = 2.55;
        positions[idx * 3 + 2] = -10 - v * 28;
        seeds[idx] = Math.random() * Math.PI * 2;
        idx++;
      }
    }
    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    oGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const cGeo = new THREE.PlaneGeometry(26, 16);
    const snGeo = new THREE.PlaneGeometry(16, 16);

    return {
      monolithGeo: mGeo,
      stripGeo: sGeo,
      monolithMat: mMat,
      monolithEdgeMat: eMat,
      oceanGeo: oGeo,
      cloudGeo: cGeo,
      sunGeo: snGeo,
    };
  }, [isSmall]);

  useEffect(() => {
    return () => {
      monolithGeo.dispose();
      stripGeo.dispose();
      monolithMat.dispose();
      monolithEdgeMat.dispose();
      oceanGeo.dispose();
      cloudGeo.dispose();
      sunGeo.dispose();
    };
  }, [monolithGeo, stripGeo, monolithMat, monolithEdgeMat, oceanGeo, cloudGeo, sunGeo]);

  const oceanUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 1.5) },
      uMotion: { value: reducedMotion ? 0 : 1 },
      uColorViolet: { value: new THREE.Color('#6F48BA') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
    }),
    [gl, reducedMotion]
  );

  const cloudUniformsList = useMemo(() => {
    const layers = isSmall ? 4 : 6;
    return Array.from({ length: layers }, () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
      uSunProgress: { value: 0 },
      uColorShadow: { value: new THREE.Color('#3D1E6D') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorDawn: { value: new THREE.Color('#F4EFE6') },
    }));
  }, [isSmall, reducedMotion]);

  const sunUniforms = useMemo(
    () => ({
      uOpacity: { value: 0 },
      uDawnMix: { value: 0 },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorDawn: { value: new THREE.Color('#F4EFE6') },
    }),
    []
  );

  useEffect(() => {
    camera.position.set(0, 0.2, 2.2);
    camera.lookAt(0, 0.1, -12);
    return () => {
      // Restore default dusk backdrop cleanly on teardown
      if (scene.background instanceof THREE.Color) {
        scene.background.set('#090C1C');
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.set('#0B0E20');
      }
    };
  }, [camera, scene]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    // Smoothly follow scrubbed ScrollTrigger progress for buttery forwards & backwards feel
    const lerpSpeed = reducedMotion ? 18 : 7.5;
    smoothProgressRef.current = THREE.MathUtils.lerp(
      smoothProgressRef.current,
      progressRef.current,
      1 - Math.exp(-delta * lerpSpeed)
    );
    const p = smoothProgressRef.current;

    // 1. Continuous 4-stop sky gradient: #151A36 -> #3D1E6D -> #FF8A1F -> #F4EFE6
    const sky = skyColorRef.current;
    if (p < 0.34) {
      sky.copy(SKY_DUSK).lerp(SKY_VIOLET, p / 0.34);
    } else if (p < 0.67) {
      sky.copy(SKY_VIOLET).lerp(SKY_EMBER, (p - 0.34) / 0.33);
    } else {
      sky.copy(SKY_EMBER).lerp(SKY_DAWN, (p - 0.67) / 0.33);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(sky);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(sky);
      scene.fog.near = 9;
      scene.fog.far = 36;
    }

    // 2. Determine which worlds are currently visible (no hard cuts)
    const mOpacity = 1 - smoothstep(0.14, 0.28, p);
    const oOpacity = smoothstep(0.14, 0.28, p) * (1 - smoothstep(0.5, 0.64, p));
    const cOpacity = smoothstep(0.46, 0.62, p);

    const nextM = mOpacity > 0.008;
    const nextO = oOpacity > 0.008;
    const nextC = cOpacity > 0.008;
    const flags = visibilityFlagsRef.current;
    if (nextM !== flags.m) {
      flags.m = nextM;
      setShowMonoliths(nextM);
    }
    if (nextO !== flags.o) {
      flags.o = nextO;
      setShowOcean(nextO);
    }
    if (nextC !== flags.c) {
      flags.c = nextC;
      setShowClouds(nextC);
    }

    // 3. Camera path travels smoothly across the three worlds (or holds calm for reduced motion)
    const px = reducedMotion ? 0 : pointerNormRef.current.x * 0.35;
    const py = reducedMotion ? 0 : pointerNormRef.current.y * 0.18;
    if (reducedMotion) {
      camera.position.set(0, 0.2, 2.2 - p * 4.0);
      camera.lookAt(0, 0.1, -18);
    } else {
      const camZ = 2.4 - p * 36.0;
      // Gently look upward in World 2 to marvel at the inverted ocean, then level toward sunrise
      const oceanTilt = Math.sin(smoothstep(0.16, 0.56, p) * Math.PI) * 1.1;
      const camY = 0.25 + p * 1.8 - oceanTilt * 0.35 + py;
      camera.position.set(px, camY, camZ);
      camera.lookAt(px * 0.25, camY + oceanTilt * 0.9 - 0.15 + smoothstep(0.6, 1.0, p) * 0.45, camZ - 14);
    }

    // 4. Update World 1 — Drifting Monoliths (single shared material fades all in unison)
    monolithMat.opacity = mOpacity;
    monolithEdgeMat.opacity = mOpacity * 0.82;
    if (nextM && !reducedMotion) {
      for (let i = 0; i < monolithDefs.length; i++) {
        const grp = monolithRefs.current[i];
        if (!grp) continue;
        const d = monolithDefs[i];
        grp.position.y = d.pos[1] + Math.sin(t * 0.42 + d.phase) * 0.28;
        grp.rotation.y = d.rot[1] + Math.sin(t * 0.2 + d.phase) * 0.04;
      }
    }

    // 5. Update World 2 — Upside-Down Particle Ocean
    if (oceanMatRef.current) {
      oceanMatRef.current.uniforms.uTime.value = t;
      oceanMatRef.current.uniforms.uOpacity.value = oOpacity;
    }

    // 6. Update World 3 — Sunrise Above Clouds (anchored relative to camera so never left behind)
    const sunProg = smoothstep(0.54, 1.0, p);
    for (let i = 0; i < cloudMatsRef.current.length; i++) {
      const mat = cloudMatsRef.current[i];
      if (!mat) continue;
      mat.uniforms.uTime.value = t + i * 2.4;
      mat.uniforms.uOpacity.value = cOpacity * (0.58 + (i % 2) * 0.24);
      mat.uniforms.uSunProgress.value = sunProg;
    }
    if (cloudGroupRef.current) {
      cloudGroupRef.current.position.set(0, camera.position.y - 1.35, camera.position.z - 12);
    }
    if (sunMatRef.current && sunMeshRef.current) {
      sunMatRef.current.uniforms.uOpacity.value = cOpacity;
      sunMatRef.current.uniforms.uDawnMix.value = sunProg;
      sunMeshRef.current.position.set(0, camera.position.y - 1.6 + sunProg * 4.2, camera.position.z - 22);
    }
  });

  const cloudLayers = isSmall ? 4 : 6;

  return (
    <group>
      {/* Balanced atmospheric fill matching the shifting sky */}
      <ambientLight intensity={0.62} color="#C9BCEF" />
      <directionalLight position={[3, 6, 8]} intensity={1.1} color="#F4EFE6" />
      <directionalLight position={[-4, -2, -10]} intensity={0.85} color="#FF8A1F" />

      {/* WORLD 1 — Drifting Monoliths (rendered only when visible) */}
      {showMonoliths && (
        <group ref={monolithGroupRef}>
          {monolithDefs.map((def, i) => (
            <group
              key={i}
              ref={(el) => {
                monolithRefs.current[i] = el;
              }}
              position={def.pos}
              rotation={def.rot}
            >
              <mesh geometry={monolithGeo} material={monolithMat} scale={def.scale} />
              {/* Luminous vertical amber inlay line tracing each monolith */}
              <mesh geometry={stripGeo} material={monolithEdgeMat} scale={def.scale} />
            </group>
          ))}
        </group>
      )}

      {/* WORLD 2 — Upside-Down Particle Ocean (rendered only when visible) */}
      {showOcean && (
        <points geometry={oceanGeo} frustumCulled={false}>
          <shaderMaterial
            ref={oceanMatRef}
            vertexShader={oceanVertexShader}
            fragmentShader={oceanFragmentShader}
            uniforms={oceanUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {/* WORLD 3 — Sunrise Above Clouds (rendered only when visible) */}
      {showClouds && (
        <group>
          {/* Rising warm dawn sun orb */}
          <mesh ref={sunMeshRef} geometry={sunGeo} position={[0, -0.5, -54]} renderOrder={-2}>
            <shaderMaterial
              ref={sunMatRef}
              vertexShader={sunVertexShader}
              fragmentShader={sunFragmentShader}
              uniforms={sunUniforms}
              transparent
              depthWrite={false}
            />
          </mesh>

          {/* Layered sunlit drifting cloud strata anchored below camera */}
          <group ref={cloudGroupRef}>
            {Array.from({ length: cloudLayers }).map((_, i) => (
              <mesh
                key={i}
                geometry={cloudGeo}
                rotation={[-Math.PI / 2 + 0.16, 0, i * 0.22]}
                position={[
                  ((i % 3) - 1) * 4.6,
                  -0.6 - i * 0.38,
                  -i * 2.6,
                ]}
              >
                <shaderMaterial
                  ref={(el) => {
                    cloudMatsRef.current[i] = el;
                  }}
                  vertexShader={cloudVertexShader}
                  fragmentShader={cloudFragmentShader}
                  uniforms={cloudUniformsList[i]}
                  transparent
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}
    </group>
  );
}
