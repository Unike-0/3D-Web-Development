import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { dustFragmentShader, dustVertexShader } from '../shaders/dustShaders';

interface AtmosphereDustProps {
  isSmall: boolean;
  reducedMotion: boolean;
  pulseSurgeRef: MutableRefObject<number>;
}

export function AtmosphereDust({
  isSmall,
  reducedMotion,
  pulseSurgeRef,
}: AtmosphereDustProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const { gl } = useThree();

  const count = isSmall ? 90 : 210;

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const tints = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Distribute in a wide spherical shell around the hero artifact
      const r = 3.0 + Math.random() * 5.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
      positions[i * 3 + 2] = r * Math.cos(phi) - 0.8;

      scales[i] = 0.7 + Math.random() * 2.1;
      phases[i] = Math.random() * Math.PI * 2;
      tints[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

    const uni = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 1.5) },
      uPulseSurge: { value: 0 },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
    };

    return { geometry: geo, uniforms: uni };
  }, [count, gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    if (matRef.current) {
      matRef.current.uniforms.uTime.value = reducedMotion ? 0.5 : t;
      matRef.current.uniforms.uPulseSurge.value = pulseSurgeRef.current;
    }
    if (pointsRef.current && !reducedMotion) {
      pointsRef.current.rotation.y += delta * 0.014;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <shaderMaterial
        ref={matRef}
        vertexShader={dustVertexShader}
        fragmentShader={dustFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
