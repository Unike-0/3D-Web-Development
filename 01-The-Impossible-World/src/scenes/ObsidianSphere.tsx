import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
  coreBurstFragmentShader,
  coreBurstVertexShader,
  sphereFragmentShader,
  sphereVertexShader,
} from '../shaders/sphereShaders';
import { buildShatteredSphereGeometry } from '../utils/shatterGeometry';

export interface ShatterState {
  pulseSurge: number;
  tremble: number;
  breakProgress: number;
  auraOpacity: number;
  coreIntensity: number;
  coreScale: number;
  bloomPeak: number;
  cameraZ: number;
  transitionWash: number;
  galleryReveal: number;
}

interface ObsidianSphereProps {
  isSmall: boolean;
  reducedMotion: boolean;
  isBreaking: boolean;
  shatterStateRef: MutableRefObject<ShatterState>;
  velocityRef: MutableRefObject<{ x: number; y: number }>;
  onHoverChange: (hovering: boolean) => void;
  sphereGroupRef: MutableRefObject<THREE.Group | null>;
}

export function ObsidianSphere({
  isSmall,
  reducedMotion,
  isBreaking,
  shatterStateRef,
  velocityRef,
  onHoverChange,
  sphereGroupRef,
}: ObsidianSphereProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const auraRef = useRef<THREE.ShaderMaterial>(null);
  const coreRef = useRef<THREE.ShaderMaterial>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const hoverTargetRef = useRef(0);
  const hoverCurrentRef = useRef(0);
  const { size } = useThree();

  const radius = isSmall ? 1.25 : 1.95;

  // Build pre-cut irregular shards once per screen-size tier (72 desktop / 30 mobile)
  const shattered = useMemo(
    () => buildShatteredSphereGeometry(radius, isSmall),
    [radius, isSmall]
  );

  const auraGeometry = useMemo(
    () => new THREE.SphereGeometry(radius, 48, 48),
    [radius]
  );

  const coreGeometry = useMemo(
    () => new THREE.SphereGeometry(radius * 0.46, 32, 32),
    [radius]
  );

  // Dispose GPU geometries cleanly when unmounting or swapping resolution tier
  useEffect(() => {
    return () => {
      shattered.geometry.dispose();
    };
  }, [shattered]);

  useEffect(() => {
    return () => {
      auraGeometry.dispose();
    };
  }, [auraGeometry]);

  useEffect(() => {
    return () => {
      coreGeometry.dispose();
    };
  }, [coreGeometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHover: { value: 0 },
      uEnergy: { value: 0 },
      uPulseSurge: { value: 0 },
      uBreak: { value: 0 },
      uColorDusk: { value: new THREE.Color('#151A36') },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
      uLightDir: { value: new THREE.Vector3(0.55, 0.72, 0.45).normalize() },
    }),
    []
  );

  const auraUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulseSurge: { value: 0 },
      uOpacity: { value: 1 },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
    }),
    []
  );

  const coreUniforms = useMemo(
    () => ({
      uIntensity: { value: 0 },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
    }),
    []
  );

  useEffect(() => {
    if (sphereGroupRef.current) {
      sphereGroupRef.current.rotation.set(0.24, -0.52, 0.08);
    }
  }, [sphereGroupRef]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const s = shatterStateRef.current;

    hoverCurrentRef.current = THREE.MathUtils.lerp(
      hoverCurrentRef.current,
      isBreaking ? 0 : hoverTargetRef.current,
      1 - Math.exp(-delta * 4.5)
    );

    const speed = Math.hypot(velocityRef.current.x, velocityRef.current.y);
    const dragEnergy = Math.min(speed * 18.0, 1.0);

    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = reducedMotion ? 1.2 : t;
      materialRef.current.uniforms.uHover.value = hoverCurrentRef.current;
      materialRef.current.uniforms.uEnergy.value = THREE.MathUtils.lerp(
        materialRef.current.uniforms.uEnergy.value,
        dragEnergy,
        1 - Math.exp(-delta * 6.0)
      );
      materialRef.current.uniforms.uPulseSurge.value = s.pulseSurge;
      materialRef.current.uniforms.uBreak.value = s.breakProgress;
    }

    if (auraRef.current) {
      auraRef.current.uniforms.uTime.value = reducedMotion ? 1.2 : t;
      auraRef.current.uniforms.uPulseSurge.value = s.pulseSurge;
      auraRef.current.uniforms.uOpacity.value = s.auraOpacity;
    }

    if (coreRef.current && coreMeshRef.current) {
      coreRef.current.uniforms.uIntensity.value = s.coreIntensity;
      coreMeshRef.current.scale.setScalar(Math.max(0.01, s.coreScale));
      coreMeshRef.current.visible = s.coreIntensity > 0.005;
    }

    if (sphereGroupRef.current) {
      const group = sphereGroupRef.current;
      // Clear at least 32px above the headline on both laptop and 360px phone
      const baseY = size.width < 768 ? 1.62 : 1.36;

      if (!isBreaking) {
        group.rotation.y += velocityRef.current.x * delta * 60;
        group.rotation.x += velocityRef.current.y * delta * 60;

        if (group.rotation.x > 1.25) group.rotation.x = 1.25;
        if (group.rotation.x < -1.25) group.rotation.x = -1.25;

        const damping = Math.exp(-delta * 3.8);
        velocityRef.current.x *= damping;
        velocityRef.current.y *= damping;

        if (!reducedMotion && speed < 0.002) {
          group.rotation.y += delta * 0.055;
        }
      } else {
        // Freeze residual drag smoothly during fracture so shards erupt predictably
        const damping = Math.exp(-delta * 7.5);
        velocityRef.current.x *= damping;
        velocityRef.current.y *= damping;
        group.rotation.y += velocityRef.current.x * delta * 60;
      }

      // Micro-tremble during 0.6s build-up before shatter (skipped in reduced motion)
      const jitterAmt = reducedMotion ? 0 : s.tremble * 0.062;
      const jx = jitterAmt * (Math.sin(t * 79.0) * 0.6 + Math.cos(t * 113.0) * 0.4);
      const jy = jitterAmt * (Math.cos(t * 89.0) * 0.6 + Math.sin(t * 131.0) * 0.4);
      const jz = jitterAmt * Math.sin(t * 97.0) * 0.35;

      const floatY = reducedMotion || isBreaking ? 0 : Math.sin(t * 0.55) * 0.09;
      group.position.set(jx, baseY + floatY + jy, jz);
    }
  });

  const handlePointerOver = () => {
    if (isBreaking) return;
    hoverTargetRef.current = 1;
    onHoverChange(true);
  };

  const handlePointerOut = () => {
    hoverTargetRef.current = 0;
    onHoverChange(false);
  };

  return (
    <group
      ref={(node) => {
        sphereGroupRef.current = node;
      }}
      position={[0, isSmall ? 1.62 : 1.36, 0]}
    >
      {/* Compact warm orange light strictly behind the shards (never covers >30% of screen) */}
      <mesh
        ref={coreMeshRef}
        geometry={coreGeometry}
        visible={false}
        renderOrder={-1}
      >
        <shaderMaterial
          ref={coreRef}
          vertexShader={coreBurstVertexShader}
          fragmentShader={coreBurstFragmentShader}
          uniforms={coreUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Unified pre-cut irregular shards (72 desktop / 30 mobile) */}
      <mesh
        geometry={shattered.geometry}
        frustumCulled={false}
        renderOrder={1}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <shaderMaterial
          ref={materialRef}
          vertexShader={sphereVertexShader}
          fragmentShader={sphereFragmentShader}
          uniforms={uniforms}
          toneMapped
        />
      </mesh>

      {/* Subtle violet silhouette halo behind the obsidian sphere */}
      <mesh geometry={auraGeometry} scale={1.24} renderOrder={-2}>
        <shaderMaterial
          ref={auraRef}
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
  );
}
