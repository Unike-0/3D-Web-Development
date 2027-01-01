import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createClockDialTexture } from '../../utils/proceduralTextures';

interface RelicVisualProps {
  highlighted: boolean;
  discovered: boolean;
  reducedMotion: boolean;
}

/**
 * 02 — The Still Clock
 * Antique pocket/gallery clock stopped at 11:59.
 */
export function StillClock({
  highlighted,
  discovered,
}: RelicVisualProps) {
  const dialTex = useMemo(() => createClockDialTexture(), []);
  const dialMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    return () => {
      dialTex.dispose();
    };
  }, [dialTex]);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (dialMatRef.current) {
      dialMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        dialMatRef.current.emissiveIntensity,
        highlighted ? 0.56 : discovered ? 0.34 : 0.28,
        1 - Math.exp(-delta * 6)
      );
    }
    if (rimMatRef.current) {
      rimMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        rimMatRef.current.emissiveIntensity,
        highlighted ? 0.55 : 0.14,
        1 - Math.exp(-delta * 6)
      );
    }
  });

  return (
    <group rotation={[0.04, 0, 0]}>
      {/* Main solid case body */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.56, 0.54, 0.18, 48]} />
        <meshStandardMaterial
          color="#2A2044"
          metalness={0.78}
          roughness={0.32}
        />
      </mesh>

      {/* Beveled outer brass bezel */}
      <mesh position={[0, 0, 0.08]}>
        <torusGeometry args={[0.55, 0.055, 20, 56]} />
        <meshStandardMaterial
          ref={rimMatRef}
          color="#E5B874"
          emissive="#FF8A1F"
          emissiveIntensity={0.14}
          metalness={0.86}
          roughness={0.24}
        />
      </mesh>

      {/* Back decorative rim */}
      <mesh position={[0, 0, -0.08]}>
        <torusGeometry args={[0.53, 0.036, 16, 48]} />
        <meshStandardMaterial
          color="#C9985A"
          metalness={0.85}
          roughness={0.32}
        />
      </mesh>

      {/* Top crown stem & pocket loop */}
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.065, 0.08, 0.12, 16]} />
        <meshStandardMaterial color="#E5B874" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <torusGeometry args={[0.1, 0.022, 12, 24]} />
        <meshStandardMaterial color="#F0C886" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* Crisp self-lit ivory dial face (double-sided & clearly spaced forward of case) */}
      <mesh position={[0, 0, 0.098]}>
        <circleGeometry args={[0.505, 48]} />
        <meshStandardMaterial
          ref={dialMatRef}
          map={dialTex}
          emissiveMap={dialTex}
          emissive="#F4EFE6"
          emissiveIntensity={0.28}
          roughness={0.5}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Hour hand — nearly at 12 (11:59) */}
      <group position={[0, 0, 0.12]} rotation={[0, 0, 0.025]}>
        <mesh position={[0, 0.13, 0]}>
          <boxGeometry args={[0.036, 0.28, 0.016]} />
          <meshStandardMaterial color="#151A36" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>

      {/* Minute hand — frozen exactly one minute before 12 (59 min = 11:59) */}
      <group position={[0, 0, 0.138]} rotation={[0, 0, Math.PI * 2 * (1 / 60)]}>
        <mesh position={[0, 0.19, 0]}>
          <boxGeometry args={[0.024, 0.4, 0.016]} />
          <meshStandardMaterial color="#FF8A1F" emissive="#FF8A1F" emissiveIntensity={0.55} />
        </mesh>
      </group>

      {/* Center brass pin */}
      <mesh position={[0, 0, 0.154]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.044, 0.044, 0.028, 16]} />
        <meshStandardMaterial color="#E5B874" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Subtle domed glass lens — non-transmissive transparent overlay so hands stay 100% sharp */}
      <mesh position={[0, 0, 0.105]} scale={[1, 1, 0.22]} renderOrder={2}>
        <sphereGeometry args={[0.51, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshPhysicalMaterial
          color="#F4EFE6"
          transparent
          opacity={0.1}
          roughness={0.08}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
