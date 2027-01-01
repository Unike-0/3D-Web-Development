import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface RelicVisualProps {
  highlighted: boolean;
  discovered: boolean;
  reducedMotion: boolean;
}

const mirrorVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const mirrorFrag = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uHighlight;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec2 p = vUv;
    float dist = length(p);
    // Double-sided safe normal so glass stays dark & reflective from any angle
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    float ndv = abs(dot(N, V));

    // Deep obsidian-violet mirror surface with subtle diagonal studio reflections
    float ripple = sin(dist * 16.0 - uTime * 0.85) * 0.5 + 0.5;
    float streakA = smoothstep(-0.32, 0.42, p.x * 0.78 + p.y * 0.62 + sin(uTime * 0.35) * 0.06);
    float streakB = smoothstep(0.18, 0.68, -p.x * 0.55 + p.y * 0.85 + cos(uTime * 0.28) * 0.05);

    vec3 darkGlass = vec3(0.025, 0.020, 0.052);
    vec3 violetRefl = vec3(0.28, 0.14, 0.52) * (0.42 + 0.35 * ripple);
    vec3 paleBand = vec3(0.92, 0.90, 0.96) * (pow(max(streakA, 0.0001), 4.5) * 0.38 + pow(max(streakB, 0.0001), 6.0) * 0.24);
    vec3 emberEdge = vec3(1.0, 0.54, 0.12) * pow(max(1.0 - ndv, 0.0001), 2.4) * (0.28 + uHighlight * 0.52);

    vec3 col = darkGlass + violetRefl * (0.55 + uHighlight * 0.35) + paleBand + emberEdge;
    gl_FragColor = vec4(col, uOpacity);
  }
`;

/**
 * 05 — The Black Mirror
 * Tall arched obsidian chamber mirror set in a sculpted gilded bronze frame.
 * Always dark, reflective, and visible from every viewing angle.
 */
export function BlackMirror({ highlighted, discovered }: RelicVisualProps) {
  const mirrorMatRef = useRef<THREE.ShaderMaterial>(null);
  const frameMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const archShape = useMemo(() => {
    const s = new THREE.Shape();
    const w = 0.415;
    const h = 0.34;
    s.moveTo(-w, -0.63);
    s.lineTo(w, -0.63);
    s.lineTo(w, h);
    s.absarc(0, h, w, 0, Math.PI, false);
    s.closePath();
    return s;
  }, []);

  const frameGeo = useMemo(() => {
    const outer = new THREE.Shape();
    const w = 0.5;
    const h = 0.34;
    outer.moveTo(-w, -0.72);
    outer.lineTo(w, -0.72);
    outer.lineTo(w, h);
    outer.absarc(0, h, w, 0, Math.PI, false);
    outer.closePath();

    const hole = new THREE.Path();
    const iw = 0.4;
    hole.moveTo(-iw, -0.62);
    hole.lineTo(iw, -0.62);
    hole.lineTo(iw, h);
    hole.absarc(0, h, iw, 0, Math.PI, false);
    hole.closePath();
    outer.holes.push(hole);

    return new THREE.ExtrudeGeometry(outer, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 36,
    });
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHighlight: { value: 0 },
      uOpacity: { value: 1 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      frameGeo.dispose();
    };
  }, [frameGeo]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (mirrorMatRef.current) {
      mirrorMatRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
      mirrorMatRef.current.uniforms.uHighlight.value = THREE.MathUtils.lerp(
        mirrorMatRef.current.uniforms.uHighlight.value,
        highlighted ? 1 : discovered ? 0.35 : 0.08,
        1 - Math.exp(-delta * 5)
      );
    }
    if (frameMatRef.current) {
      frameMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        frameMatRef.current.emissiveIntensity,
        highlighted ? 0.56 : 0.18,
        1 - Math.exp(-delta * 5)
      );
    }
  });

  return (
    <group rotation={[0.02, 0, 0]}>
      {/* Sculpted arched frame */}
      <mesh geometry={frameGeo} position={[0, 0, -0.05]}>
        <meshStandardMaterial
          ref={frameMatRef}
          color="#C9995E"
          emissive="#FF8A1F"
          emissiveIntensity={0.18}
          metalness={0.86}
          roughness={0.28}
        />
      </mesh>

      {/* Solid backing plate positioned well behind glass to prevent any z-fighting */}
      <mesh position={[0, 0, -0.035]}>
        <shapeGeometry args={[archShape, 36]} />
        <meshStandardMaterial
          color="#16112C"
          metalness={0.6}
          roughness={0.48}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Dark obsidian reflective arched glass surface — double-sided, clear depth */}
      <mesh position={[0, 0, 0.032]} renderOrder={1}>
        <shapeGeometry args={[archShape, 36]} />
        <shaderMaterial
          ref={mirrorMatRef}
          vertexShader={mirrorVert}
          fragmentShader={mirrorFrag}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          depthTest
          depthWrite
          transparent
        />
      </mesh>

      {/* Subtle crown crest jewel */}
      <mesh position={[0, 0.87, 0]}>
        <octahedronGeometry args={[0.068, 0]} />
        <meshStandardMaterial
          color="#FF8A1F"
          emissive="#FF8A1F"
          emissiveIntensity={0.5}
          metalness={0.4}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}
