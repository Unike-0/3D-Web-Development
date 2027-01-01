import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface RelicVisualProps {
  highlighted: boolean;
  discovered: boolean;
  reducedMotion: boolean;
}

/**
 * 03 — The Glass Seed
 * Translucent teardrop crystalline pod housing a glowing ember filament core.
 */
export function GlassSeed({
  highlighted,
  discovered,
  reducedMotion,
}: RelicVisualProps) {
  const coreRef = useRef<THREE.MeshStandardMaterial>(null);
  const shellRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const sproutRef = useRef<THREE.Group>(null);

  const seedPoints = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = (t - 0.5) * 1.48;
      // Graceful botanical teardrop silhouette
      const r = Math.sin(t * Math.PI) * (0.44 - t * 0.18) * (1 + 0.18 * Math.sin(t * Math.PI * 1.2));
      pts.push(new THREE.Vector2(Math.max(0.004, r), y));
    }
    return pts;
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const breath = reducedMotion ? 1 : 0.88 + Math.sin(t * 2.1) * 0.16;

    if (coreRef.current) {
      const target = (highlighted ? 1.85 : discovered ? 1.15 : 0.92) * breath;
      coreRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        coreRef.current.emissiveIntensity,
        target,
        1 - Math.exp(-delta * 6)
      );
    }
    if (shellRef.current) {
      shellRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        shellRef.current.emissiveIntensity,
        highlighted ? 0.52 : 0.2,
        1 - Math.exp(-delta * 6)
      );
    }
    if (sproutRef.current && !reducedMotion) {
      sproutRef.current.rotation.y += delta * (highlighted ? 0.8 : 0.35);
    }
  });

  return (
    <group>
      {/* Translucent crystalline teardrop shell */}
      <mesh>
        <latheGeometry args={[seedPoints, 36]} />
        <meshPhysicalMaterial
          ref={shellRef}
          color="#C9BCEF"
          emissive="#3D1E6D"
          emissiveIntensity={0.2}
          transparent
          opacity={0.44}
          roughness={0.12}
          metalness={0.15}
          clearcoat={1}
          clearcoatRoughness={0.12}
          depthWrite={false}
        />
      </mesh>

      {/* Delicate meridian cage ribs hugging the glass seed */}
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((angle) => (
        <mesh key={angle} rotation={[0, angle, 0]} scale={[0.45, 0.74, 0.45]}>
          <torusGeometry args={[1, 0.025, 10, 48]} />
          <meshStandardMaterial
            color="#F4EFE6"
            emissive="#8F6FE0"
            emissiveIntensity={0.42}
            transparent
            opacity={0.55}
            roughness={0.2}
            metalness={0.7}
          />
        </mesh>
      ))}

      {/* Inner glowing ember botanical core */}
      <group ref={sproutRef}>
        <mesh position={[0, -0.08, 0]} scale={[1, 1.45, 1]}>
          <octahedronGeometry args={[0.16, 1]} />
          <meshStandardMaterial
            ref={coreRef}
            color="#FFCC8A"
            emissive="#FF8A1F"
            emissiveIntensity={0.95}
            roughness={0.2}
          />
        </mesh>
        {/* Two curled inner glow filaments */}
        <mesh position={[0.07, 0.16, 0]} rotation={[0.2, 0, -0.42]}>
          <torusGeometry args={[0.09, 0.016, 10, 24, Math.PI * 1.1]} />
          <meshStandardMaterial
            color="#FFE0B0"
            emissive="#FF8A1F"
            emissiveIntensity={1.1}
          />
        </mesh>
        <mesh position={[-0.07, 0.12, 0]} rotation={[-0.2, Math.PI, -0.35]}>
          <torusGeometry args={[0.08, 0.014, 10, 24, Math.PI * 1.05]} />
          <meshStandardMaterial
            color="#FFE0B0"
            emissive="#FF8A1F"
            emissiveIntensity={1.1}
          />
        </mesh>
      </group>
    </group>
  );
}
