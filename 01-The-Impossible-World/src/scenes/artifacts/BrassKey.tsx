import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface RelicVisualProps {
  highlighted: boolean;
  discovered: boolean;
  reducedMotion: boolean;
}

/**
 * 01 — The Brass Key
 * Ornate museum skeleton key crafted in burnished brass with ember highlights.
 */
export function BrassKey({
  highlighted,
  discovered,
  reducedMotion,
}: RelicVisualProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const accentRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetEmissive = highlighted ? 0.65 : discovered ? 0.22 : 0.14;
    if (matRef.current) {
      matRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        matRef.current.emissiveIntensity,
        targetEmissive,
        1 - Math.exp(-delta * 6)
      );
    }
    if (accentRef.current) {
      accentRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        accentRef.current.emissiveIntensity,
        highlighted ? 1.35 : 0.48,
        1 - Math.exp(-delta * 6)
      );
    }
  });

  return (
    <group rotation={[0.08, 0.25, -0.34]} scale={reducedMotion ? 1.0 : 1.02}>
      {/* Ornate outer bow ring */}
      <mesh position={[0, 0.54, 0]}>
        <torusGeometry args={[0.28, 0.048, 20, 48]} />
        <meshStandardMaterial
          ref={matRef}
          color="#E5B064"
          emissive="#FF8A1F"
          emissiveIntensity={0.14}
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>

      {/* Inner quatrefoil crown loops */}
      <mesh position={[-0.14, 0.54, 0]}>
        <torusGeometry args={[0.1, 0.022, 12, 24]} />
        <meshStandardMaterial
          color="#D89B4C"
          emissive="#FF8A1F"
          emissiveIntensity={0.18}
          metalness={0.9}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0.14, 0.54, 0]}>
        <torusGeometry args={[0.1, 0.022, 12, 24]} />
        <meshStandardMaterial
          color="#D89B4C"
          emissive="#FF8A1F"
          emissiveIntensity={0.18}
          metalness={0.9}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <torusGeometry args={[0.09, 0.022, 12, 24]} />
        <meshStandardMaterial
          color="#D89B4C"
          emissive="#FF8A1F"
          emissiveIntensity={0.18}
          metalness={0.9}
          roughness={0.28}
        />
      </mesh>

      {/* Glowing central keyhole diamond */}
      <mesh position={[0, 0.54, 0]} rotation={[0, 0, Math.PI / 4]}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshStandardMaterial
          ref={accentRef}
          color="#FF8A1F"
          emissive="#FF8A1F"
          emissiveIntensity={0.48}
          metalness={0.2}
          roughness={0.2}
        />
      </mesh>

      {/* Collar rings below the bow */}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.09, 0.068, 0.07, 20]} />
        <meshStandardMaterial
          color="#F0C078"
          emissive="#FF8A1F"
          emissiveIntensity={0.16}
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.078, 0.02, 12, 24]} />
        <meshStandardMaterial
          color="#E5B064"
          emissive="#FF8A1F"
          emissiveIntensity={0.16}
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>

      {/* Tapered vertical shaft */}
      <mesh position={[0, -0.26, 0]}>
        <cylinderGeometry args={[0.044, 0.038, 0.88, 20]} />
        <meshStandardMaterial
          color="#E2A95B"
          emissive="#FF8A1F"
          emissiveIntensity={0.14}
          metalness={0.88}
          roughness={0.26}
        />
      </mesh>

      {/* Bottom finial knob */}
      <mesh position={[0, -0.73, 0]}>
        <sphereGeometry args={[0.062, 16, 16]} />
        <meshStandardMaterial
          color="#F0C078"
          emissive="#FF8A1F"
          emissiveIntensity={0.2}
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      {/* Stepped skeleton key bit */}
      <mesh position={[0.17, -0.52, 0]}>
        <boxGeometry args={[0.28, 0.055, 0.055]} />
        <meshStandardMaterial
          color="#E5B064"
          emissive="#FF8A1F"
          emissiveIntensity={0.16}
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0.14, -0.64, 0]}>
        <boxGeometry args={[0.12, 0.16, 0.05]} />
        <meshStandardMaterial
          color="#D69A4B"
          emissive="#FF8A1F"
          emissiveIntensity={0.16}
          metalness={0.88}
          roughness={0.26}
        />
      </mesh>
      <mesh position={[0.28, -0.61, 0]}>
        <boxGeometry args={[0.08, 0.11, 0.05]} />
        <meshStandardMaterial
          color="#F0C078"
          emissive="#FF8A1F"
          emissiveIntensity={0.22}
          metalness={0.88}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}
