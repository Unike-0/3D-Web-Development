import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SITE_COPY } from '../data/content';
import { dustFragmentShader, dustVertexShader } from '../shaders/dustShaders';
import { BrassKey } from './artifacts/BrassKey';
import { StillClock } from './artifacts/StillClock';
import { GlassSeed } from './artifacts/GlassSeed';
import { BlankMap } from './artifacts/BlankMap';
import { BlackMirror } from './artifacts/BlackMirror';

const beamVertexShader = /* glsl */ `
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

const beamFragmentShader = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    // Soft vertical fade at bottom & gentle pinch at apex
    float vert = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    // Soft cylindrical edge falloff so cone edges never look sharp
    float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.85);
    float alpha = vert * edge * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const poolVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const poolFragmentShader = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float d = length(vUv - vec2(0.5)) * 2.0;
    float falloff = pow(max(1.0 - d, 0.0), 2.4);
    gl_FragColor = vec4(uColor, falloff * uOpacity);
  }
`;

export interface RelicSlot {
  id: string;
  position: [number, number, number];
  baseRotY: number;
  lightColor: string;
  beamColor: string;
  swayOnly?: boolean;
}

export const RELIC_SLOTS: RelicSlot[] = [
  {
    id: 'brass-key',
    position: [-4.0, 0.24, -7.8],
    baseRotY: 0.32,
    lightColor: '#FFBA72',
    beamColor: '#FF8A1F',
  },
  {
    id: 'still-clock',
    position: [-2.0, 0.38, -8.8],
    baseRotY: 0.08,
    lightColor: '#F4EFE6',
    beamColor: '#9E7DE8',
    swayOnly: true,
  },
  {
    id: 'glass-seed',
    position: [0.0, 0.44, -9.2],
    baseRotY: 0,
    lightColor: '#FFD6A8',
    beamColor: '#FF8A1F',
  },
  {
    id: 'blank-map',
    position: [2.0, 0.38, -8.8],
    baseRotY: -0.08,
    lightColor: '#F4EFE6',
    beamColor: '#FFBA72',
    swayOnly: true,
  },
  {
    id: 'black-mirror',
    position: [4.0, 0.24, -7.8],
    baseRotY: -0.1,
    lightColor: '#D6C4FF',
    beamColor: '#7A4EE0',
    swayOnly: true,
  },
];

interface ArtifactPedestalProps {
  slot: RelicSlot;
  index: number;
  isSmall: boolean;
  reducedMotion: boolean;
  isHighlighted: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  isDiscovered: boolean;
  isMobileFocus: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}

function ArtifactPedestal({
  slot,
  index,
  isSmall,
  reducedMotion,
  isHighlighted,
  isSelected,
  isDimmed,
  isDiscovered,
  isMobileFocus,
  onHover,
  onSelect,
}: ArtifactPedestalProps) {
  const groupRef = useRef<THREE.Group>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const poolMatRef = useRef<THREE.ShaderMaterial>(null);
  const beamMatRef = useRef<THREE.ShaderMaterial>(null);
  const fadeRef = useRef(1);
  const baseMatStateRef = useRef<
    WeakMap<THREE.Material, { opacity: number; transparent: boolean }>
  >(new WeakMap());

  const beamUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(slot.beamColor) },
      uOpacity: { value: 0.14 },
    }),
    [slot.beamColor]
  );

  const poolUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(slot.beamColor) },
      uOpacity: { value: 0.24 },
    }),
    [slot.beamColor]
  );

  useEffect(() => {
    if (spotRef.current && spotTargetRef.current) {
      spotRef.current.target = spotTargetRef.current;
    }
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const active = isHighlighted || isSelected;

    // Smoothly fade the other 4 objects out when a story panel is open, and back in on close
    const targetFade = isDimmed ? 0 : 1;
    fadeRef.current = THREE.MathUtils.lerp(
      fadeRef.current,
      targetFade,
      1 - Math.exp(-delta * 6.5)
    );
    const fade = fadeRef.current;

    if (groupRef.current) {
      const floatY = reducedMotion
        ? 0
        : Math.sin(t * 0.9 + index * 1.25) * 0.09;
      groupRef.current.position.y =
        slot.position[1] + floatY + (active ? 0.14 : 0);

      // Clock, mirror, and map sway gently ~25° so their fronts always face the viewer
      if (!reducedMotion) {
        if (slot.swayOnly) {
          const maxSway = (25 * Math.PI) / 180;
          const swaySpeed = isHighlighted ? 0.95 : isSelected ? 0.55 : 0.48;
          groupRef.current.rotation.y =
            slot.baseRotY + Math.sin(t * swaySpeed + index * 1.4) * maxSway;
        } else if (!isSelected) {
          const turnSpeed = isHighlighted ? 1.15 : 0.16;
          groupRef.current.rotation.y += delta * turnSpeed;
        } else {
          groupRef.current.rotation.y += delta * 0.22;
        }
      } else if (slot.swayOnly) {
        groupRef.current.rotation.y = slot.baseRotY;
      }

      const targetScale = active ? 1.1 : isSmall && !isMobileFocus ? 0.72 : 1.0;
      const s = THREE.MathUtils.lerp(
        groupRef.current.scale.x,
        targetScale,
        1 - Math.exp(-delta * 6)
      );
      groupRef.current.scale.setScalar(s);

      // Apply smooth fade across all child materials of this relic
      groupRef.current.visible = fade > 0.015;
      groupRef.current.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const mat = child.material;
        if (!mat || Array.isArray(mat)) return;
        if (mat instanceof THREE.MeshBasicMaterial && mat.colorWrite === false) {
          return; // Skip invisible raycast hit-sphere
        }
        let base = baseMatStateRef.current.get(mat);
        if (!base) {
          base = { opacity: mat.opacity, transparent: mat.transparent };
          baseMatStateRef.current.set(mat, base);
        }
        if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uOpacity) {
          mat.uniforms.uOpacity.value = fade;
        } else if (fade < 0.995) {
          mat.transparent = true;
          mat.opacity = base.opacity * fade;
        } else {
          mat.transparent = base.transparent;
          mat.opacity = base.opacity;
        }
      });
    }

    if (spotRef.current) {
      const baseIntensity = isDimmed ? 0 : isSmall && !isMobileFocus ? 10 : 38;
      const targetIntensity = active ? 62 : baseIntensity;
      spotRef.current.intensity = THREE.MathUtils.lerp(
        spotRef.current.intensity,
        targetIntensity,
        1 - Math.exp(-delta * 5)
      );
    }

    if (poolMatRef.current) {
      const targetOpacity = isDimmed
        ? 0.0
        : active
        ? 0.42
        : isDiscovered
        ? 0.28
        : 0.2;
      poolMatRef.current.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        poolMatRef.current.uniforms.uOpacity.value,
        targetOpacity,
        1 - Math.exp(-delta * 5)
      );
      poolMatRef.current.uniforms.uColor.value.lerp(
        new THREE.Color(isDiscovered ? '#FF8A1F' : slot.beamColor),
        1 - Math.exp(-delta * 4)
      );
    }

    if (beamMatRef.current) {
      const targetOpacity = isDimmed ? 0.0 : active ? 0.28 : 0.15;
      beamMatRef.current.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        beamMatRef.current.uniforms.uOpacity.value,
        targetOpacity,
        1 - Math.exp(-delta * 5)
      );
    }
  });

  const renderRelic = () => {
    const props = {
      highlighted: isHighlighted || isSelected,
      discovered: isDiscovered,
      reducedMotion,
    };
    switch (slot.id) {
      case 'brass-key':
        return <BrassKey {...props} />;
      case 'still-clock':
        return <StillClock {...props} />;
      case 'glass-seed':
        return <GlassSeed {...props} />;
      case 'blank-map':
        return <BlankMap {...props} />;
      case 'black-mirror':
        return <BlackMirror {...props} />;
      default:
        return null;
    }
  };

  return (
    <group position={[slot.position[0], 0, slot.position[2]]}>
      {/* Dedicated overhead spotlight illuminating this relic */}
      <object3D ref={spotTargetRef} position={[0, slot.position[1], 0]} />
      <spotLight
        ref={spotRef}
        position={[0, 4.6, 1.4]}
        angle={0.42}
        penumbra={0.68}
        distance={11}
        decay={1.4}
        intensity={38}
        color={slot.lightColor}
      />

      {/* Soft feathered museum spotlight cone */}
      <mesh position={[0, 1.75, 0]} renderOrder={-1}>
        <coneGeometry args={[1.38, 5.4, 36, 1, true]} />
        <shaderMaterial
          ref={beamMatRef}
          vertexShader={beamVertexShader}
          fragmentShader={beamFragmentShader}
          uniforms={beamUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Soft feathered circular light pool on the dark gallery floor */}
      <mesh position={[0, -1.68, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, 2.5]} />
        <shaderMaterial
          ref={poolMatRef}
          vertexShader={poolVertexShader}
          fragmentShader={poolFragmentShader}
          uniforms={poolUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Relic group + generous hit sphere for easy clicking & hovering */}
      <group
        ref={groupRef}
        position={[0, slot.position[1], 0]}
        rotation={[0, slot.baseRotY, 0]}
      >
        {renderRelic()}
        <mesh
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(slot.id);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            onHover(null);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(slot.id);
          }}
        >
          <sphereGeometry args={[0.92, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

interface DiscoveryRoomProps {
  isSmall: boolean;
  reducedMotion: boolean;
  hoveredId: string | null;
  selectedId: string | null;
  discoveredIds: string[];
  mobileIndex: number;
  pointerNormRef: MutableRefObject<{ x: number; y: number }>;
  onHoverChange: (id: string | null) => void;
  onSelectObject: (id: string) => void;
}

export function DiscoveryRoom({
  isSmall,
  reducedMotion,
  hoveredId,
  selectedId,
  discoveredIds,
  mobileIndex,
  pointerNormRef,
  onHoverChange,
  onSelectObject,
}: DiscoveryRoomProps) {
  const { camera } = useThree();
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.2, -8.6));
  const desiredPosRef = useRef(new THREE.Vector3(0, 0.35, 2.3));
  const desiredLookRef = useRef(new THREE.Vector3(0, 0.2, -8.6));

  const count = isSmall ? 54 : 110;

  const { dustGeo, floorGeo, dustUniforms } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const tints = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 6.5 - 1.5;
      positions[i * 3 + 2] = -Math.random() * 12 - 2.5;
      scales[i] = 0.65 + Math.random() * 1.4;
      phases[i] = Math.random() * Math.PI * 2;
      tints[i] = Math.random();
    }

    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    dGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    dGeo.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

    const fGeo = new THREE.PlaneGeometry(36, 26);

    const uni = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      uPulseSurge: { value: 0.12 },
      uColorLight: { value: new THREE.Color('#F4EFE6') },
      uColorEmber: { value: new THREE.Color('#FF8A1F') },
      uColorViolet: { value: new THREE.Color('#3D1E6D') },
    };

    return { dustGeo: dGeo, floorGeo: fGeo, dustUniforms: uni };
  }, [count]);

  useEffect(() => {
    return () => {
      dustGeo.dispose();
      floorGeo.dispose();
    };
  }, [dustGeo, floorGeo]);

  // Snap cleanly to gallery vantage on mount (behind the dark violet veil)
  useEffect(() => {
    if (isSmall) {
      const slot = RELIC_SLOTS[0];
      camera.position.set(slot.position[0], slot.position[1] + 0.04, slot.position[2] + 4.15);
      lookTargetRef.current.set(slot.position[0], slot.position[1] - 0.04, slot.position[2]);
    } else {
      camera.position.set(0, 0.42, 2.35);
      lookTargetRef.current.set(0, 0.22, -8.5);
    }
    camera.lookAt(lookTargetRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smooth camera choreography between overview arc, mobile carousel, and close-up inspection
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    if (matRef.current) {
      matRef.current.uniforms.uTime.value = reducedMotion ? 0.5 : t;
    }
    if (pointsRef.current && !reducedMotion) {
      pointsRef.current.rotation.y += delta * 0.008;
    }

    const parallaxX = reducedMotion ? 0 : pointerNormRef.current.x * 0.28;
    const parallaxY = reducedMotion ? 0 : pointerNormRef.current.y * 0.14;

    if (selectedId) {
      const slot = RELIC_SLOTS.find((s) => s.id === selectedId);
      if (slot) {
        if (isSmall) {
          desiredPosRef.current.set(slot.position[0], slot.position[1] - 0.12, slot.position[2] + 3.6);
          desiredLookRef.current.set(slot.position[0], slot.position[1] - 0.42, slot.position[2]);
        } else {
          // Shift camera look slightly right so the relic stands clearly left of the glass story panel
          desiredPosRef.current.set(slot.position[0] + 0.65, slot.position[1] + 0.08, slot.position[2] + 3.15);
          desiredLookRef.current.set(slot.position[0] + 0.72, slot.position[1] + 0.02, slot.position[2]);
        }
      }
    } else if (isSmall) {
      const slot = RELIC_SLOTS[mobileIndex] ?? RELIC_SLOTS[0];
      desiredPosRef.current.set(slot.position[0], slot.position[1] + 0.04, slot.position[2] + 4.15);
      desiredLookRef.current.set(slot.position[0], slot.position[1] - 0.04, slot.position[2]);
    } else {
      // Desktop shallow arc overview framing all 5 objects comfortably
      desiredPosRef.current.set(parallaxX, 0.42 + parallaxY, 2.35);
      desiredLookRef.current.set(0, 0.22, -8.5);
    }

    if (reducedMotion) {
      camera.position.copy(desiredPosRef.current);
      lookTargetRef.current.copy(desiredLookRef.current);
    } else {
      const ease = 1 - Math.exp(-delta * 3.4);
      camera.position.lerp(desiredPosRef.current, ease);
      lookTargetRef.current.lerp(desiredLookRef.current, ease);
    }
    camera.lookAt(lookTargetRef.current);
  });

  return (
    <group>
      {/* Balanced gallery fill lighting so every relic silhouette reads clearly */}
      <ambientLight intensity={0.68} color="#9B86CC" />
      <hemisphereLight args={['#C9BCEF', '#241846', 0.82]} />
      <directionalLight position={[2, 5, 6]} intensity={1.15} color="#F4EFE6" />
      <directionalLight position={[-4, 2, -2]} intensity={0.62} color="#FFBA72" />

      {/* Deep dark violet gallery floor catching the soft spotlight pools */}
      <mesh
        geometry={floorGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -1.7, -8.5]}
      >
        <meshStandardMaterial
          color="#171232"
          emissive="#3D1E6D"
          emissiveIntensity={0.22}
          roughness={0.86}
          metalness={0.14}
        />
      </mesh>

      {/* Five floating relics in a shallow museum arc */}
      {SITE_COPY.discovery.objects.map((item, idx) => {
        const slot = RELIC_SLOTS[idx];
        return (
          <ArtifactPedestal
            key={item.id}
            slot={slot}
            index={idx}
            isSmall={isSmall}
            reducedMotion={reducedMotion}
            isHighlighted={hoveredId === item.id}
            isSelected={selectedId === item.id}
            isDimmed={selectedId !== null && selectedId !== item.id}
            isDiscovered={discoveredIds.includes(item.id)}
            isMobileFocus={idx === mobileIndex}
            onHover={onHoverChange}
            onSelect={onSelectObject}
          />
        );
      })}

      {/* Quiet drifting violet & ember gallery motes */}
      <points ref={pointsRef} geometry={dustGeo}>
        <shaderMaterial
          ref={matRef}
          vertexShader={dustVertexShader}
          fragmentShader={dustFragmentShader}
          uniforms={dustUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
