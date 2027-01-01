import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type MutableRefObject,
  type PointerEvent,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  EffectComposer,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import type { BloomEffect } from 'postprocessing';
import * as THREE from 'three';
import { ObsidianSphere, type ShatterState } from './ObsidianSphere';
import { AtmosphereDust } from './AtmosphereDust';
import type { RevelationState } from './FinalRevelation';
import { SITE_COPY } from '../data/content';

// Lazy-load later scenes so the initial Entrance bundle stays lean
const DiscoveryRoom = lazy(() =>
  import('./DiscoveryRoom').then((m) => ({ default: m.DiscoveryRoom }))
);
const HiddenDimension = lazy(() =>
  import('./HiddenDimension').then((m) => ({ default: m.HiddenDimension }))
);
const FinalRevelation = lazy(() =>
  import('./FinalRevelation').then((m) => ({ default: m.FinalRevelation }))
);

export type SceneStage = 'entrance' | 'breaking' | 'gallery' | 'dimension' | 'revelation';

interface CameraRigProps {
  isSmall: boolean;
  reducedMotion: boolean;
  stage: SceneStage;
  shatterStateRef: MutableRefObject<ShatterState>;
  pointerNormRef: MutableRefObject<{ x: number; y: number }>;
  onFirstFrame: () => void;
}

function CameraRig({
  isSmall,
  reducedMotion,
  stage,
  shatterStateRef,
  pointerNormRef,
  onFirstFrame,
}: CameraRigProps) {
  const { camera } = useThree();
  const firedRef = useRef(false);

  useFrame((_state, rawDelta) => {
    if (!firedRef.current) {
      firedRef.current = true;
      onFirstFrame();
    }

    const delta = Math.min(rawDelta, 0.05);
    const ease = 1 - Math.exp(-delta * 2.4);

    if (stage === 'entrance') {
      const targetZ = isSmall ? 12.0 : 11.4;
      const parallaxX = reducedMotion ? 0 : pointerNormRef.current.x * 0.34;
      const parallaxY = reducedMotion ? 0 : pointerNormRef.current.y * 0.2;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, parallaxX, ease);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, parallaxY, ease);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, ease);
      camera.lookAt(0, isSmall ? 0.0 : 0.04, 0);
      return;
    }

    if (stage === 'breaking') {
      const targetZ = reducedMotion
        ? isSmall
          ? 12.0
          : 11.4
        : shatterStateRef.current.cameraZ;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, ease * 1.4);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, isSmall ? 1.45 : 1.25, ease * 1.4);
      camera.position.z = targetZ;
      camera.lookAt(0, isSmall ? 1.62 : 1.36, 0);
      return;
    }

    // DiscoveryRoom and HiddenDimension manage camera directly in gallery/dimension stages
  });

  return null;
}

interface DynamicBloomProps {
  isSmall: boolean;
  stage: SceneStage;
  shatterStateRef: MutableRefObject<ShatterState>;
}

function DynamicBloom({ isSmall, stage, shatterStateRef }: DynamicBloomProps) {
  const bloomRef = useRef<BloomEffect | null>(null);

  useFrame(() => {
    const effect = bloomRef.current;
    if (!effect || typeof effect.intensity !== 'number') return;
    if (stage === 'dimension') {
      // Keep dawn #F4EFE6 crisp without washing out bright sky
      effect.intensity = 0.16;
      return;
    }
    const base = isSmall ? 0.36 : 0.48;
    const peakBoost = isSmall ? 0.2 : 0.28;
    // Controlled selective bloom peak — glows cracks & compact center light only
    effect.intensity = base + shatterStateRef.current.bloomPeak * peakBoost;
  });

  return (
    <Bloom
      ref={(instance: unknown) => {
        bloomRef.current = instance as BloomEffect | null;
      }}
      mipmapBlur
      luminanceThreshold={0.92}
      luminanceSmoothing={0.28}
      intensity={isSmall ? 0.36 : 0.48}
      radius={0.62}
    />
  );
}

interface AtmosphereSyncProps {
  stage: SceneStage;
}

function AtmosphereSync({ stage }: AtmosphereSyncProps) {
  const { scene } = useThree();
  const bgRef = useRef(new THREE.Color('#090C1C'));
  const targetRef = useRef(new THREE.Color('#090C1C'));

  useFrame((_state, rawDelta) => {
    // HiddenDimension and FinalRevelation drive sky and fog directly
    if (stage === 'dimension' || stage === 'revelation') return;
    const delta = Math.min(rawDelta, 0.05);
    if (stage === 'gallery') {
      targetRef.current.set('#181336');
    } else if (stage === 'breaking') {
      targetRef.current.set('#120D28');
    } else {
      targetRef.current.set('#090C1C');
    }
    bgRef.current.lerp(targetRef.current, 1 - Math.exp(-delta * 2.2));
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(bgRef.current);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(bgRef.current);
      if (stage === 'gallery') {
        scene.fog.near = 14;
        scene.fog.far = 30;
      } else {
        scene.fog.near = 8.5;
        scene.fog.far = 24;
      }
    }
  });

  return null;
}

interface EntranceSceneProps {
  sessionKey: number;
  isSmall: boolean;
  reducedMotion: boolean;
  pageVisible: boolean;
  stage: SceneStage;
  isLightMode: boolean;
  shatterStateRef: MutableRefObject<ShatterState>;
  pulseSurgeRef: MutableRefObject<number>;
  dimensionProgressRef: MutableRefObject<number>;
  revelationStateRef: MutableRefObject<RevelationState>;
  hoveredRelicId: string | null;
  selectedRelicId: string | null;
  discoveredRelicIds: string[];
  mobileRelicIndex: number;
  onHoverSphere: (hovering: boolean) => void;
  onSphereClick: () => void;
  onHoverRelic: (id: string | null) => void;
  onSelectRelic: (id: string) => void;
  onFirstFrame: () => void;
  onContextLost: () => void;
}

export function EntranceScene({
  sessionKey,
  isSmall,
  reducedMotion,
  pageVisible,
  stage,
  isLightMode,
  shatterStateRef,
  pulseSurgeRef,
  dimensionProgressRef,
  revelationStateRef,
  hoveredRelicId,
  selectedRelicId,
  discoveredRelicIds,
  mobileRelicIndex,
  onHoverSphere,
  onSphereClick,
  onHoverRelic,
  onSelectRelic,
  onFirstFrame,
  onContextLost,
}: EntranceSceneProps) {
  const sphereGroupRef = useRef<THREE.Group | null>(null);
  const velocityRef = useRef({ x: 0, y: 0 });
  const pointerNormRef = useRef({ x: 0, y: 0 });
  const hoveringSphereRef = useRef(false);
  const dragRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    totalDist: number;
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    totalDist: 0,
  });

  const handleHoverChange = useCallback(
    (hovering: boolean) => {
      hoveringSphereRef.current = hovering;
      onHoverSphere(hovering);
    },
    [onHoverSphere]
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (stage !== 'entrance') return;
      dragRef.current = {
        active: true,
        lastX: event.clientX,
        lastY: event.clientY,
        totalDist: 0,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [stage]
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      pointerNormRef.current = {
        x: (event.clientX / window.innerWidth) * 2 - 1,
        y: -(event.clientY / window.innerHeight) * 2 + 1,
      };

      if (!dragRef.current.active || stage !== 'entrance') return;
      const dx = event.clientX - dragRef.current.lastX;
      const dy = event.clientY - dragRef.current.lastY;
      dragRef.current.lastX = event.clientX;
      dragRef.current.lastY = event.clientY;
      dragRef.current.totalDist += Math.hypot(dx, dy);

      velocityRef.current.x = THREE.MathUtils.clamp(dx * 0.0042, -0.09, 0.09);
      velocityRef.current.y = THREE.MathUtils.clamp(dy * 0.0038, -0.075, 0.075);
    },
    [stage]
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      // Ignore drags where pointer moved more than 5px
      const wasClick = dragRef.current.active && dragRef.current.totalDist <= 5;
      dragRef.current.active = false;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (stage === 'entrance' && wasClick && hoveringSphereRef.current) {
        onSphereClick();
      }
    },
    [onSphereClick, stage]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (stage !== 'entrance') return;
      const step = 0.014;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        velocityRef.current.x += step;
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        velocityRef.current.x -= step;
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        velocityRef.current.y += step * 0.8;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        velocityRef.current.y -= step * 0.8;
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSphereClick();
      }
    },
    [onSphereClick, stage]
  );

  useEffect(() => {
    const onWindowMove = (event: MouseEvent) => {
      pointerNormRef.current = {
        x: (event.clientX / window.innerWidth) * 2 - 1,
        y: -(event.clientY / window.innerHeight) * 2 + 1,
      };
    };
    window.addEventListener('mousemove', onWindowMove, { passive: true });
    return () => window.removeEventListener('mousemove', onWindowMove);
  }, []);

  useEffect(() => {
    if (stage !== 'entrance') {
      hoveringSphereRef.current = false;
      onHoverSphere(false);
    } else {
      velocityRef.current = { x: 0, y: 0 };
      dragRef.current = { active: false, lastX: 0, lastY: 0, totalDist: 0 };
    }
  }, [onHoverSphere, stage, sessionKey]);

  return (
    <div
      role="application"
      tabIndex={stage === 'entrance' ? 0 : -1}
      aria-label={
        stage === 'gallery'
          ? SITE_COPY.discovery.label
          : SITE_COPY.entrance.sphereAriaLabel
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-0 select-none touch-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#FF8A1F]"
      style={{
        background:
          stage === 'gallery'
            ? 'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(61, 30, 109, 0.42) 0%, #151A36 58%, #0B0E20 100%)'
            : 'radial-gradient(ellipse 76% 68% at 50% 48%, rgba(61, 30, 109, 0.24) 0%, #10142C 48%, #070914 100%)',
        transition: 'background 900ms var(--ease-expo)',
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={pageVisible ? 'always' : 'never'}
        camera={{
          fov: 38,
          near: 0.1,
          far: 80,
          position: [0, 0, isSmall ? 12.0 : 11.4],
        }}
        gl={{
          antialias: !isSmall,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            onContextLost();
          });
        }}
      >
        <color attach="background" args={['#090C1C']} />
        <fog attach="fog" args={['#0B0E20', 8.5, 24]} />

        <AtmosphereSync stage={stage} />

        <CameraRig
          isSmall={isSmall}
          reducedMotion={reducedMotion}
          stage={stage}
          shatterStateRef={shatterStateRef}
          pointerNormRef={pointerNormRef}
          onFirstFrame={onFirstFrame}
        />

        {/* Entrance sphere unmounts after reaching gallery/dimension/revelation so its geometry disposes */}
        {(stage === 'entrance' || stage === 'breaking') && (
          <group key={sessionKey}>
            <ObsidianSphere
              isSmall={isSmall}
              reducedMotion={reducedMotion}
              isBreaking={stage === 'breaking'}
              shatterStateRef={shatterStateRef}
              velocityRef={velocityRef}
              onHoverChange={handleHoverChange}
              sphereGroupRef={sphereGroupRef}
            />

            <AtmosphereDust
              isSmall={isSmall}
              reducedMotion={reducedMotion}
              pulseSurgeRef={pulseSurgeRef}
            />
          </group>
        )}

        {/* Lazy-loaded later scenes — mounted strictly when active */}
        <Suspense fallback={null}>
          {stage === 'gallery' && (
            <DiscoveryRoom
              isSmall={isSmall}
              reducedMotion={reducedMotion}
              hoveredId={hoveredRelicId}
              selectedId={selectedRelicId}
              discoveredIds={discoveredRelicIds}
              mobileIndex={mobileRelicIndex}
              pointerNormRef={pointerNormRef}
              onHoverChange={onHoverRelic}
              onSelectObject={onSelectRelic}
            />
          )}

          {stage === 'dimension' && (
            <HiddenDimension
              isSmall={isSmall}
              reducedMotion={reducedMotion}
              progressRef={dimensionProgressRef}
              pointerNormRef={pointerNormRef}
            />
          )}

          {stage === 'revelation' && (
            <FinalRevelation
              isSmall={isSmall}
              reducedMotion={reducedMotion}
              revelationStateRef={revelationStateRef}
              pointerNormRef={pointerNormRef}
            />
          )}
        </Suspense>

        <EffectComposer multisampling={0}>
          <DynamicBloom
            isSmall={isSmall}
            stage={stage}
            shatterStateRef={shatterStateRef}
          />
          <Noise
            premultiply
            blendFunction={BlendFunction.SOFT_LIGHT}
            opacity={stage === 'dimension' ? 0.03 : isSmall ? 0.05 : 0.09}
          />
          <Vignette
            eskil={false}
            offset={0.28}
            darkness={
              stage === 'dimension' ? (isLightMode ? 0.0 : 0.24) : 0.62
            }
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
