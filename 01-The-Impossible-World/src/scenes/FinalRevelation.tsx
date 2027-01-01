import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
  sphereFragmentShader,
  sphereVertexShader,
} from '../shaders/sphereShaders';
import { buildShatteredSphereGeometry } from '../utils/shatterGeometry';

export interface RevelationState {
  breakProgress: number;
  innerGlow: number;
  mirrorMix: number;
  auraOpacity: number;
}

/**
 * Generates a high-contrast procedural studio reflection environment map in code
 * (no webcam, no downloaded HDRIs) matching THE UNKNOWN palette.
 */
function createStudioEnvMap(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep dusk-violet gallery vault base
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#1C1438');
    bg.addColorStop(0.32, '#3D1E6D');
    bg.addColorStop(0.54, '#151A36');
    bg.addColorStop(0.75, '#0D0E22');
    bg.addColorStop(1.0, '#2A184A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm ember horizon band wrapping around the mirror equator
    const band = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.62);
    band.addColorStop(0, 'rgba(255, 138, 31, 0)');
    band.addColorStop(0.5, 'rgba(255, 138, 31, 0.92)');
    band.addColorStop(1, 'rgba(255, 138, 31, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, h * 0.42, w, h * 0.2);

    // Crisp luminous skylight arches & studio softboxes for liquid-chrome contrast
    const panels: Array<[number, number, number, number, string]> = [
      [w * 0.14, h * 0.12, w * 0.14, h * 0.28, '#F4EFE6'],
      [w * 0.44, h * 0.08, w * 0.18, h * 0.22, '#FFF7EA'],
      [w * 0.72, h * 0.14, w * 0.12, h * 0.34, '#FFBA72'],
      [w * 0.28, h * 0.64, w * 0.16, h * 0.1, '#8D62E8'],
      [w * 0.64, h * 0.62, w * 0.22, h * 0.12, '#FF8A1F'],
    ];
    for (const [x, y, pw, ph, col] of panels) {
      const gr = ctx.createRadialGradient(
        x + pw / 2,
        y + ph / 2,
        8,
        x + pw / 2,
        y + ph / 2,
        Math.max(pw, ph) * 0.7
      );
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 40, y - 40, pw + 80, ph + 80);
    }

    // Fine vertical studio reflection bars
    ctx.fillStyle = 'rgba(244, 239, 230, 0.72)';
    ctx.fillRect(w * 0.06, h * 0.18, 12, h * 0.48);
    ctx.fillRect(w * 0.54, h * 0.22, 16, h * 0.42);
    ctx.fillStyle = 'rgba(255, 138, 31, 0.85)';
    ctx.fillRect(w * 0.88, h * 0.2, 18, h * 0.44);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FinalRevelationProps {
  isSmall: boolean;
  reducedMotion: boolean;
  revelationStateRef: MutableRefObject<RevelationState>;
  pointerNormRef: MutableRefObject<{ x: number; y: number }>;
}

export function FinalRevelation({
  isSmall,
  reducedMotion,
  revelationStateRef,
  pointerNormRef,
}: FinalRevelationProps) {
  const { camera, scene, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const shardMatRef = useRef<THREE.ShaderMaterial>(null);
  const mirrorMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const auraMatRef = useRef<THREE.ShaderMaterial>(null);

  const radius = isSmall ? 1.55 : 2.05;
  const baseY = isSmall ? 1.15 : 1.08;

  const shattered = useMemo(
    () => buildShatteredSphereGeometry(radius, isSmall),
    [radius, isSmall]
  );
  const mirrorGeo = useMemo(
    () => new THREE.SphereGeometry(radius * 1.006, 64, 64),
    [radius]
  );
  const auraGeo = useMemo(
    () => new THREE.SphereGeometry(radius, 48, 48),
    [radius]
  );
  const envMap = useMemo(() => {
    const equirect = createStudioEnvMap();
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(equirect);
    equirect.dispose();
    pmrem.dispose();
    return rt;
  }, [gl]);

  useEffect(() => {
    return () => {
      shattered.geometry.dispose();
    };
  }, [shattered]);

  useEffect(() => {
    return () => {
      mirrorGeo.dispose();
      auraGeo.dispose();
      envMap.dispose();
    };
  }, [mirrorGeo, auraGeo, envMap]);

  const shardUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHover: { value: 0.25 },
      uEnergy: { value: 0.25 },
      uPulseSurge: { value: 0.45 },
      uBreak: { value: reducedMotion ? 0 : 1 },
      uColorDusk: { value: new THREE.Color('#151A36') },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
      uLightDir: { value: new THREE.Vector3(0.55, 0.72, 0.45).normalize() },
    }),
    [reducedMotion]
  );

  const auraUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulseSurge: { value: 0.22 },
      uOpacity: { value: 0.52 },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
    }),
    []
  );

  useEffect(() => {
    const startZ = isSmall ? 12.2 : 10.8;
    camera.position.set(0, 0.16, startZ);
    camera.lookAt(0, isSmall ? 0.25 : 0.14, 0);
    if (scene.background instanceof THREE.Color) {
      scene.background.set('#0C0F24');
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set('#0C0F24');
      scene.fog.near = 14;
      scene.fog.far = 36;
    }
  }, [camera, isSmall, scene]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const s = revelationStateRef.current;

    // Ensure dark dusk sky stays crisp after Hidden Dimension unmounts
    if (scene.background instanceof THREE.Color) {
      scene.background.set('#0C0F24');
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set('#0C0F24');
    }

    if (shardMatRef.current) {
      shardMatRef.current.uniforms.uTime.value = reducedMotion ? 1.2 : t;
      shardMatRef.current.uniforms.uBreak.value = s.breakProgress;
      shardMatRef.current.uniforms.uPulseSurge.value = s.innerGlow;
    }

    if (mirrorMatRef.current) {
      mirrorMatRef.current.opacity = s.mirrorMix;
      mirrorMatRef.current.emissiveIntensity = 0.08 + s.innerGlow * 0.12;
      mirrorMatRef.current.needsUpdate = false;
    }

    if (auraMatRef.current) {
      auraMatRef.current.uniforms.uTime.value = reducedMotion ? 1.2 : t;
      auraMatRef.current.uniforms.uOpacity.value = Math.min(s.auraOpacity, 0.55);
    }

    if (groupRef.current) {
      const floatY = reducedMotion ? 0 : Math.sin(t * 0.6) * 0.07;
      groupRef.current.position.y = baseY + floatY;
      if (!reducedMotion) {
        groupRef.current.rotation.y += delta * 0.14;
        groupRef.current.rotation.x = THREE.MathUtils.lerp(
          groupRef.current.rotation.x,
          0.1 + pointerNormRef.current.y * 0.12,
          1 - Math.exp(-delta * 3)
        );
      }
    }

    const px = reducedMotion ? 0 : pointerNormRef.current.x * 0.35;
    const py = reducedMotion ? 0 : pointerNormRef.current.y * 0.18;
    const targetZ = isSmall ? 12.2 : 10.8;
    const ease = 1 - Math.exp(-delta * 2.5);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, px, ease);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.16 + py, ease);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, ease);
    camera.lookAt(0, isSmall ? 0.25 : 0.14, 0);
  });

  return (
    <>
      <ambientLight intensity={0.45} color="#7B4FE0" />
      <directionalLight position={[4, 6, 5]} intensity={1.45} color="#F4EFE6" />
      <directionalLight position={[-5, -1, 3]} intensity={1.15} color="#FF8A1F" />

      <group ref={groupRef} position={[0, baseY, 0]}>
        {/* Original irregular shards flying back together and glowing from within */}
        <mesh geometry={shattered.geometry} frustumCulled={false}>
          <shaderMaterial
            ref={shardMatRef}
            vertexShader={sphereVertexShader}
            fragmentShader={sphereFragmentShader}
            uniforms={shardUniforms}
            toneMapped
          />
        </mesh>

        {/* Reflective mirror coat using procedural studio environment (no webcam) */}
        <mesh geometry={mirrorGeo}>
          <meshPhysicalMaterial
            ref={mirrorMatRef}
            envMap={envMap.texture}
            color="#ECE6F6"
            emissive="#FF8A1F"
            emissiveIntensity={0.1}
            metalness={1}
            roughness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.03}
            envMapIntensity={1.65}
            transparent
            opacity={0}
          />
        </mesh>

        {/* Subtle soft violet-ember halo behind the rebuilt sphere */}
        <mesh geometry={auraGeo} scale={1.24} renderOrder={-1}>
          <shaderMaterial
            ref={auraMatRef}
            vertexShader={atmosphereVertexShader}
            fragmentShader={atmosphereFragmentShader}
            uniforms={auraUniforms}
            side={THREE.BackSide}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </>
  );
}
