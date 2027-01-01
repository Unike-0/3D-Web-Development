import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createBlankMapTextures } from '../../utils/proceduralTextures';

interface RelicVisualProps {
  highlighted: boolean;
  discovered: boolean;
  reducedMotion: boolean;
}

/**
 * 04 — The Blank Map
 * Gently curved parchment scroll whose hidden coastline glows when inspected.
 */
export function BlankMap({ highlighted, discovered }: RelicVisualProps) {
  const { map, coastlineMask } = useMemo(() => createBlankMapTextures(), []);
  const paperMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const sheetGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.96, 1.18, 24, 24);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Graceful floating parchment wave
      const z = Math.sin(x * 2.2) * 0.05 + Math.cos(y * 2.0) * 0.04;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      map.dispose();
      coastlineMask.dispose();
      sheetGeo.dispose();
    };
  }, [map, coastlineMask, sheetGeo]);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (paperMatRef.current) {
      // Coastline appears softly when discovered or glowing on hover/inspection
      const target = highlighted ? 1.15 : discovered ? 0.58 : 0.22;
      paperMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        paperMatRef.current.emissiveIntensity,
        target,
        1 - Math.exp(-delta * 5)
      );
    }
  });

  return (
    <group rotation={[0.08, -0.22, 0.06]}>
      {/* Curved parchment map sheet */}
      <mesh geometry={sheetGeo}>
        <meshStandardMaterial
          ref={paperMatRef}
          map={map}
          emissiveMap={coastlineMask}
          emissive="#FF8A1F"
          emissiveIntensity={0.22}
          roughness={0.82}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Top rolled scroll bar */}
      <mesh position={[0, 0.61, 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.068, 0.068, 1.08, 24]} />
        <meshStandardMaterial
          color="#E7DAC1"
          emissive="#3D1E6D"
          emissiveIntensity={0.14}
          roughness={0.72}
          metalness={0.08}
        />
      </mesh>
      {/* Top brass end caps */}
      {[-0.56, 0.56].map((x) => (
        <mesh key={x} position={[x, 0.61, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.054, 0.054, 0.08, 16]} />
          <meshStandardMaterial color="#E5B064" metalness={0.88} roughness={0.26} />
        </mesh>
      ))}

      {/* Bottom rolled scroll bar */}
      <mesh position={[0, -0.61, 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.068, 0.068, 1.08, 24]} />
        <meshStandardMaterial
          color="#E7DAC1"
          emissive="#3D1E6D"
          emissiveIntensity={0.14}
          roughness={0.72}
          metalness={0.08}
        />
      </mesh>
      {/* Bottom brass end caps */}
      {[-0.56, 0.56].map((x) => (
        <mesh key={x} position={[x, -0.61, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.054, 0.054, 0.08, 16]} />
          <meshStandardMaterial color="#E5B064" metalness={0.88} roughness={0.26} />
        </mesh>
      ))}
    </group>
  );
}
