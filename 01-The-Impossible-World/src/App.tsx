import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CanvasErrorBoundary } from './components/CanvasErrorBoundary';
import { CustomCursor } from './components/CustomCursor';
import { DimensionOverlay } from './components/DimensionOverlay';
import { DiscoveryOverlay } from './components/DiscoveryOverlay';
import { Fallback2D } from './components/Fallback2D';
import { GlassCard } from './components/GlassCard';
import { LoadingScreen } from './components/LoadingScreen';
import { RevelationOverlay } from './components/RevelationOverlay';
import { StoryPanel } from './components/StoryPanel';
import { TopBar } from './components/TopBar';
import { EntranceScene, type SceneStage } from './scenes/EntranceScene';
import type { ShatterState } from './scenes/ObsidianSphere';
import type { RevelationState } from './scenes/FinalRevelation';
import { SITE_COPY } from './data/content';
import { ambience } from './utils/audio';
import {
  useIsSmallScreen,
  usePageVisible,
  usePrefersReducedMotion,
} from './utils/hooks';
import { isWebGLAvailable } from './utils/webgl';

function createInitialShatterState(isSmall: boolean): ShatterState {
  return {
    pulseSurge: 0,
    tremble: 0,
    breakProgress: 0,
    auraOpacity: 1,
    coreIntensity: 0,
    coreScale: 0.42,
    bloomPeak: 0,
    cameraZ: isSmall ? 12.0 : 11.4,
    transitionWash: 0,
    galleryReveal: 0,
  };
}

export function App() {
  const isSmall = useIsSmallScreen();
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = usePageVisible();

  const [webglOk, setWebglOk] = useState<boolean>(() => isWebGLAvailable());
  const [progress, setProgress] = useState(12);
  const [loadingDone, setLoadingDone] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hoveringSphere, setHoveringSphere] = useState(false);
  const [stage, setStage] = useState<SceneStage>('entrance');
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [sealActivated, setSealActivated] = useState(false);

  // Phase 3 — Discovery Room state
  const [hoveredRelicId, setHoveredRelicId] = useState<string | null>(null);
  const [selectedRelicId, setSelectedRelicId] = useState<string | null>(null);
  const [discoveredRelicIds, setDiscoveredRelicIds] = useState<string[]>([]);
  const [mobileRelicIndex, setMobileRelicIndex] = useState(0);
  const [goDeeperClicked, setGoDeeperClicked] = useState(false);
  const goDeeperResetRef = useRef<number | null>(null);

  // Phase 4 — Hidden Dimension state
  const dimensionProgressRef = useRef(0);
  const [isLightMode, setIsLightMode] = useState(false);
  const [revealClicked, setRevealClicked] = useState(false);

  // Phase 5 — Final Revelation & reset session key
  const [sessionKey, setSessionKey] = useState(0);
  const [revelationTextVisible, setRevelationTextVisible] = useState(false);
  const revelationStateRef = useRef<RevelationState>({
    breakProgress: 1,
    innerGlow: 0.45,
    mirrorMix: 0,
    auraOpacity: 0.7,
  });

  const stageRef = useRef<SceneStage>('entrance');
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const pulseSurgeRef = useRef(0);
  const shatterStateRef = useRef<ShatterState>(
    createInitialShatterState(isSmall)
  );
  const washRef = useRef<HTMLDivElement>(null);
  const sceneReadyRef = useRef(false);
  const fontsReadyRef = useRef(false);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // Keep resting camera Z aligned on resize while still in Entrance
  useEffect(() => {
    if (stageRef.current === 'entrance') {
      shatterStateRef.current.cameraZ = isSmall ? 12.0 : 11.4;
    }
  }, [isSmall]);

  // Real progress tracking across WebGL init, font loading, and first frame
  const recomputeProgress = useCallback(() => {
    let pct = 20;
    if (fontsReadyRef.current) pct += 35;
    if (sceneReadyRef.current) pct += 45;
    setProgress(pct);
    if (pct >= 100) {
      window.setTimeout(() => setLoadingDone(true), 260);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const finishFonts = () => {
      if (!active) return;
      fontsReadyRef.current = true;
      recomputeProgress();
    };

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(finishFonts);
    } else {
      finishFonts();
    }

    if (!webglOk) {
      sceneReadyRef.current = true;
      recomputeProgress();
    }

    const safetyTimer = window.setTimeout(() => {
      if (!active) return;
      fontsReadyRef.current = true;
      sceneReadyRef.current = true;
      recomputeProgress();
    }, 3200);

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
    };
  }, [recomputeProgress, webglOk]);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      if (goDeeperResetRef.current) {
        window.clearTimeout(goDeeperResetRef.current);
      }
      ambience.dispose();
    };
  }, []);

  const handleSelectRelic = useCallback((id: string) => {
    setSelectedRelicId(id);
    setHoveredRelicId(null);
    setDiscoveredRelicIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const idx = SITE_COPY.discovery.objects.findIndex((o) => o.id === id);
    if (idx >= 0) setMobileRelicIndex(idx);
    ambience.triggerDiscover();
  }, []);

  const handleCloseStory = useCallback(() => {
    setSelectedRelicId(null);
  }, []);

  const handlePrevMobile = useCallback(() => {
    const total = SITE_COPY.discovery.objects.length;
    setMobileRelicIndex((prev) => (prev - 1 + total) % total);
  }, []);

  const handleNextMobile = useCallback(() => {
    const total = SITE_COPY.discovery.objects.length;
    setMobileRelicIndex((prev) => (prev + 1) % total);
  }, []);

  const selectedArtifact = selectedRelicId
    ? SITE_COPY.discovery.objects.find((o) => o.id === selectedRelicId) ?? null
    : null;

  const handleFirstFrame = useCallback(() => {
    if (sceneReadyRef.current) return;
    sceneReadyRef.current = true;
    recomputeProgress();
  }, [recomputeProgress]);

  const handleContextLost = useCallback(() => {
    setWebglOk(false);
  }, []);

  const handleToggleSound = useCallback(async () => {
    const next = await ambience.setEnabled(!soundEnabled);
    setSoundEnabled(next);
  }, [soundEnabled]);

  const syncWashOverlay = useCallback((_emberAlpha: number, veilAlpha: number) => {
    if (!washRef.current) return;
    // Pure dark violet transition veil only — zero full-screen white or orange flash
    washRef.current.style.background = `rgba(20, 16, 46, ${veilAlpha.toFixed(3)})`;
    washRef.current.style.opacity = String(veilAlpha > 0.002 ? 1 : 0);
  }, []);

  const handleGoDeeper = useCallback(() => {
    if (stageRef.current !== 'gallery') return;
    setGoDeeperClicked(true);
    setSelectedRelicId(null);
    setHoveredRelicId(null);
    ambience.triggerPulse();

    // Smooth dark violet crossfade into The Hidden Dimension (unmounts & disposes gallery)
    timelineRef.current?.kill();
    const fadeProxy = { veil: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        syncWashOverlay(0, 0);
        timelineRef.current = null;
      },
    });
    tl.to(fadeProxy, {
      veil: 0.98,
      duration: 0.45,
      ease: 'power2.in',
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    }).to(fadeProxy, {
      veil: 0,
      duration: 0.55,
      ease: 'power2.out',
      onStart: () => {
        dimensionProgressRef.current = 0;
        setIsLightMode(false);
        setStage('dimension');
        stageRef.current = 'dimension';
      },
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    });
    timelineRef.current = tl;
  }, [syncWashOverlay]);

  const handleRevealTruth = useCallback(() => {
    if (stageRef.current !== 'dimension') return;
    setRevealClicked(true);
    setRevelationTextVisible(false);
    ambience.triggerReveal();

    timelineRef.current?.kill();

    const rState = revelationStateRef.current;
    rState.breakProgress = reducedMotion || !webglOk ? 0 : 1;
    rState.innerGlow = reducedMotion ? 0.65 : 0.4;
    rState.mirrorMix = reducedMotion ? 1 : 0;
    rState.auraOpacity = 0.72;

    const fadeProxy = { veil: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        syncWashOverlay(0, 0);
        timelineRef.current = null;
      },
    });

    // Smooth dusk crossfade — unpins ScrollTrigger & disposes Phase 4 behind the veil
    tl.to(fadeProxy, {
      veil: 0.98,
      duration: 0.52,
      ease: 'power2.in',
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    }).to(fadeProxy, {
      veil: 0,
      duration: 0.55,
      ease: 'power2.out',
      onStart: () => {
        document.documentElement.classList.remove('dimension-scroll-active');
        window.scrollTo(0, 0);
        dimensionProgressRef.current = 0;
        setIsLightMode(false);
        setStage('revelation');
        stageRef.current = 'revelation';
      },
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    });

    if (reducedMotion || !webglOk) {
      tl.call(() => setRevelationTextVisible(true), [], 0.9);
    } else {
      // Shards fly back together (~3.0s) and fuse into a mirror sphere lit from within
      tl.to(
        rState,
        {
          breakProgress: 0,
          duration: 2.85,
          ease: 'power3.inOut',
        },
        0.75
      );
      tl.to(
        rState,
        {
          innerGlow: 1.0,
          duration: 1.8,
          ease: 'power2.inOut',
        },
        1.6
      );
      tl.to(
        rState,
        {
          mirrorMix: 0.92,
          innerGlow: 0.42,
          auraOpacity: 0.9,
          duration: 1.25,
          ease: 'power2.inOut',
        },
        3.05
      );
      tl.call(() => setRevelationTextVisible(true), [], 3.35);
    }

    timelineRef.current = tl;
  }, [reducedMotion, syncWashOverlay, webglOk]);

  const handleBeginAgain = useCallback(() => {
    timelineRef.current?.kill();
    timelineRef.current = null;

    const fadeProxy = { veil: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        syncWashOverlay(0, 0);
        timelineRef.current = null;
      },
    });
    tl.to(fadeProxy, {
      veil: 0.98,
      duration: 0.45,
      ease: 'power2.in',
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    }).to(fadeProxy, {
      veil: 0,
      duration: 0.6,
      ease: 'power2.out',
      onStart: () => {
        // Full clean state reset — repeatable cleanly without reloading
        document.documentElement.classList.remove('dimension-scroll-active');
        window.scrollTo(0, 0);
        dimensionProgressRef.current = 0;
        pulseSurgeRef.current = 0;
        shatterStateRef.current = createInitialShatterState(isSmall);
        revelationStateRef.current = {
          breakProgress: 1,
          innerGlow: 0.45,
          mirrorMix: 0,
          auraOpacity: 0.7,
        };
        setIsLightMode(false);
        setSealActivated(false);
        setOverlayHidden(false);
        setHoveringSphere(false);
        setHoveredRelicId(null);
        setSelectedRelicId(null);
        setDiscoveredRelicIds([]);
        setMobileRelicIndex(0);
        setGoDeeperClicked(false);
        setRevealClicked(false);
        setRevelationTextVisible(false);
        setSessionKey((k) => k + 1);
        setStage('entrance');
        stageRef.current = 'entrance';
      },
      onUpdate: () => syncWashOverlay(0, fadeProxy.veil),
    });
    timelineRef.current = tl;
  }, [isSmall, syncWashOverlay]);

  const jumpToGallery = useCallback(() => {
    timelineRef.current?.kill();
    timelineRef.current = null;
    pulseSurgeRef.current = 0;
    shatterStateRef.current = {
      ...createInitialShatterState(isSmall),
      breakProgress: 1,
      auraOpacity: 0,
      galleryReveal: 1,
    };
    syncWashOverlay(0, 0);
    setOverlayHidden(true);
    setSealActivated(true);
    setHoveringSphere(false);
    setStage('gallery');
    stageRef.current = 'gallery';
  }, [isSmall, syncWashOverlay]);

  const handleBreakSeal = useCallback(() => {
    // Ignore extra clicks while breaking or already in the gallery
    if (stageRef.current !== 'entrance') return;

    setSealActivated(true);
    setOverlayHidden(true);
    setHoveringSphere(false);
    setStage('breaking');
    stageRef.current = 'breaking';

    const state = shatterStateRef.current;
    state.cameraZ = isSmall ? 12.0 : 11.4;
    ambience.triggerBreak();

    timelineRef.current?.kill();

    // Respect prefers-reduced-motion or 2D fallback with a simple crossfade
    if (reducedMotion || !webglOk) {
      const fadeProxy = { veil: 0 };
      const tl = gsap.timeline({
        onComplete: () => {
          setStage('gallery');
          stageRef.current = 'gallery';
          timelineRef.current = null;
        },
      });
      tl.to(fadeProxy, {
        veil: 0.96,
        duration: 0.45,
        ease: 'power2.inOut',
        onUpdate: () => {
          syncWashOverlay(0, fadeProxy.veil);
        },
      }).to(fadeProxy, {
        veil: 0,
        duration: 0.55,
        ease: 'power2.out',
        onUpdate: () => {
          syncWashOverlay(0, fadeProxy.veil);
        },
      });
      timelineRef.current = tl;
      return;
    }

    // Single ~3.2s GSAP timeline:
    // 0.00–0.55s: Build-up (cracks brighten, sphere trembles, card & headline fade)
    // 0.55–2.65s: Break (72/30 solid shards blast outward & tumble visibly for >1.8s)
    // 0.55–2.35s: Compact warm orange center glow strictly behind shards (<=30% screen)
    // 2.35–3.20s: Smooth dark violet fade into clean Discovery Room placeholder
    const washProxy = { veil: 0 };

    const tl = gsap.timeline({
      onUpdate: () => {
        pulseSurgeRef.current = state.pulseSurge * 0.55;
        syncWashOverlay(0, washProxy.veil);
      },
      onComplete: () => {
        syncWashOverlay(0, 0);
        setStage('gallery');
        stageRef.current = 'gallery';
        pulseSurgeRef.current = 0;
        timelineRef.current = null;
      },
    });

    // Phase A — Build-up (0.55s)
    tl.to(
      state,
      {
        pulseSurge: 1.15,
        tremble: 1.0,
        duration: 0.55,
        ease: 'power2.in',
      },
      0
    );

    // Phase B — Solid shards fly outward and stay visible for ~2.0s
    tl.to(
      state,
      {
        tremble: 0,
        duration: 0.14,
        ease: 'power1.out',
      },
      0.55
    );
    tl.to(
      state,
      {
        breakProgress: 1.0,
        duration: 2.15,
        ease: 'power2.out',
      },
      0.55
    );
    tl.to(
      state,
      {
        auraOpacity: 0,
        duration: 1.2,
        ease: 'power2.out',
      },
      0.58
    );

    // Phase C — Compact warm orange light behind shards (never >30% of screen, no white flash)
    tl.to(
      state,
      {
        coreIntensity: 0.92,
        coreScale: 1.25,
        bloomPeak: 1.0,
        duration: 0.36,
        ease: 'power3.out',
      },
      0.55
    );
    tl.to(
      state,
      {
        coreIntensity: 0.15,
        coreScale: 1.48,
        bloomPeak: 0.15,
        pulseSurge: 0.25,
        duration: 1.35,
        ease: 'power2.inOut',
      },
      0.95
    );
    tl.to(
      state,
      {
        coreIntensity: 0.0,
        bloomPeak: 0.0,
        duration: 0.38,
        ease: 'power2.out',
      },
      2.22
    );

    // Phase D — Weighty camera push gently toward the open shard field
    tl.to(
      state,
      {
        cameraZ: isSmall ? 8.2 : 6.4,
        duration: 2.05,
        ease: 'power2.inOut',
      },
      0.6
    );

    // Phase E — Clean dark violet veil into the empty Discovery Room placeholder
    tl.to(
      washProxy,
      {
        veil: 0.96,
        duration: 0.45,
        ease: 'power2.in',
      },
      2.25
    );
    tl.to(
      washProxy,
      {
        veil: 0,
        duration: 0.55,
        ease: 'power2.out',
        onStart: () => {
          setStage('gallery');
          stageRef.current = 'gallery';
        },
      },
      2.7
    );

    timelineRef.current = tl;
  }, [isSmall, reducedMotion, syncWashOverlay, webglOk]);

  const handleSkipIntro = useCallback(() => {
    if (stageRef.current === 'gallery') return;
    fontsReadyRef.current = true;
    sceneReadyRef.current = true;
    setProgress(100);
    setLoadingDone(true);
    jumpToGallery();
  }, [jumpToGallery]);

  return (
    <main
      className={`relative w-full ${
        stage === 'dimension' ? 'min-h-screen overflow-x-hidden' : 'h-full overflow-hidden'
      }`}
    >
      {/* Real progress loading curtain */}
      <LoadingScreen progress={progress} done={loadingDone} />

      {/* Custom ring cursor (desktop / fine pointers only) */}
      <CustomCursor
        darkInk={stage === 'dimension' && isLightMode}
        forceHover={
          (hoveringSphere && stage === 'entrance') ||
          (hoveredRelicId !== null && stage === 'gallery' && !selectedRelicId)
        }
      />

      {/* 3D Scene or graceful 2D WebGL fallback */}
      {webglOk ? (
        <CanvasErrorBoundary
          onError={handleContextLost}
          fallback={
            stage !== 'gallery' ? (
              <Fallback2D
                sealActivated={sealActivated}
                onBreakSeal={handleBreakSeal}
              />
            ) : (
              <div
                className="fixed inset-0 z-0"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(61, 30, 109, 0.42) 0%, #151A36 58%, #0B0E20 100%)',
                }}
              />
            )
          }
        >
          <EntranceScene
            sessionKey={sessionKey}
            isSmall={isSmall}
            reducedMotion={reducedMotion}
            pageVisible={pageVisible}
            stage={stage}
            isLightMode={isLightMode}
            shatterStateRef={shatterStateRef}
            pulseSurgeRef={pulseSurgeRef}
            dimensionProgressRef={dimensionProgressRef}
            revelationStateRef={revelationStateRef}
            hoveredRelicId={hoveredRelicId}
            selectedRelicId={selectedRelicId}
            discoveredRelicIds={discoveredRelicIds}
            mobileRelicIndex={mobileRelicIndex}
            onHoverSphere={setHoveringSphere}
            onSphereClick={handleBreakSeal}
            onHoverRelic={setHoveredRelicId}
            onSelectRelic={handleSelectRelic}
            onFirstFrame={handleFirstFrame}
            onContextLost={handleContextLost}
          />
        </CanvasErrorBoundary>
      ) : stage === 'entrance' || stage === 'breaking' || stage === 'revelation' ? (
        <Fallback2D
          sealActivated={sealActivated || stage === 'revelation'}
          onBreakSeal={stage === 'revelation' ? handleBeginAgain : handleBreakSeal}
        />
      ) : (
        <div
          className="fixed inset-0 z-0"
          style={{
            background:
              stage === 'dimension' && isLightMode
                ? 'var(--color-ink-light)'
                : 'radial-gradient(ellipse 80% 70% at 50% 42%, rgba(61, 30, 109, 0.42) 0%, #151A36 58%, #0B0E20 100%)',
            transition: 'background 600ms var(--ease-power3)',
          }}
        />
      )}

      {/* Subtle warm-amber / deep-violet transition wash (never harsh white flash) */}
      <div
        ref={washRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
        style={{ opacity: 0 }}
      />

      {/* Subtle atmospheric vignette scrim (fades away during Hidden Dimension dawn) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 32%, rgba(7, 9, 20, 0.56) 100%)',
          opacity: stage === 'dimension' ? 0 : 1,
          transition: 'opacity 600ms var(--ease-power3)',
        }}
      />

      {/* Minimal top header */}
      <TopBar
        soundEnabled={soundEnabled}
        onToggleSound={() => {
          void handleToggleSound();
        }}
        onSkipIntro={handleSkipIntro}
        showSkipIntro={stage === 'entrance'}
        darkInk={stage === 'dimension' && isLightMode}
        ready={loadingDone}
      />

      {/* Real HTML Editorial Overlay — Entrance */}
      {(stage === 'entrance' || stage === 'breaking') && (
        <section
          aria-label={SITE_COPY.entrance.eyebrow}
          aria-hidden={overlayHidden}
          className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-end px-4 pb-6 pt-24 sm:px-8 sm:pb-8 lg:px-12 lg:pb-12"
          style={{
            opacity: overlayHidden ? 0 : 1,
            transform: overlayHidden ? 'translateY(16px)' : 'translateY(0)',
            transition:
              'opacity 520ms var(--ease-power3), transform 600ms var(--ease-expo)',
          }}
        >
          <div className="flex w-full flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <div
              className={
                loadingDone
                  ? 'entrance-reveal entrance-reveal-delay-1'
                  : 'opacity-0'
              }
              style={{ maxWidth: 'min(820px, 100%)' }}
            >
              <h1
                className="type-headline m-0"
                style={{
                  textShadow: '0 8px 48px rgba(7, 9, 20, 0.85)',
                }}
              >
                {SITE_COPY.entrance.headline}
              </h1>
              {!webglOk && (
                <p
                  className="type-label mt-4 mb-0"
                  style={{ color: 'rgba(244, 239, 230, 0.6)' }}
                >
                  {SITE_COPY.fallback.note}
                </p>
              )}
            </div>

            <div
              className={`${
                overlayHidden ? 'pointer-events-none' : 'pointer-events-auto'
              } w-full sm:w-auto sm:min-w-[360px]`}
            >
              <GlassCard
                sealActivated={sealActivated}
                onBreakSeal={handleBreakSeal}
                ready={loadingDone}
              />
            </div>
          </div>
        </section>
      )}

      {/* Phase 3 — The Discovery Room HTML overlay & glass story panel */}
      {stage === 'gallery' && (
        <>
          <DiscoveryOverlay
            isSmall={isSmall}
            hoveredId={hoveredRelicId}
            selectedId={selectedRelicId}
            discoveredIds={discoveredRelicIds}
            mobileIndex={mobileRelicIndex}
            goDeeperClicked={goDeeperClicked}
            onHoverObject={setHoveredRelicId}
            onSelectObject={handleSelectRelic}
            onClosePanel={handleCloseStory}
            onPrevMobile={handlePrevMobile}
            onNextMobile={handleNextMobile}
            onGoDeeper={handleGoDeeper}
          />
          <StoryPanel artifact={selectedArtifact} onClose={handleCloseStory} />
        </>
      )}
      {/* Phase 4 — The Hidden Dimension pinned GSAP ScrollTrigger section */}
      {stage === 'dimension' && (
        <DimensionOverlay
          progressRef={dimensionProgressRef}
          isLightMode={isLightMode}
          onLightModeChange={setIsLightMode}
          revealClicked={revealClicked}
          onRevealTruth={handleRevealTruth}
        />
      )}
      {/* Phase 5 — The Final Revelation overlay */}
      {stage === 'revelation' && (
        <RevelationOverlay
          visible={revelationTextVisible}
          onBeginAgain={handleBeginAgain}
        />
      )}
    </main>
  );
}

export default App;
