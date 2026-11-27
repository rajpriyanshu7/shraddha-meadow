import { memo, Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { MeadowTerrain } from './components/MeadowTerrain';
import { FlowerField } from './components/FlowerField';
import { Mountains } from './components/Mountains';
import { SkyAndMoon } from './components/SkyAndMoon';
import { Birds } from './components/Birds';
import { FloatingAtmosphere } from './components/FloatingAtmosphere';
import { CameraRig } from './components/CameraRig';

interface MeadowSceneProps {
  progressRef: React.MutableRefObject<number>;
  targetProgressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  exploreMode: boolean;
  isMobile: boolean;
  onProgressTick: (p: number) => void;
  onReachedEnd: () => void;
}

function DynamicLighting({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const moonLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fogRef = useRef<THREE.FogExp2 | null>(null);

  const duskFog = useMemo(() => new THREE.Color('#c88b74'), []);
  const nightFog = useMemo(() => new THREE.Color('#0c142c'), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const p = progressRef.current;
    const nightMix = Math.min(1, Math.max(0, (p - 0.35) / 0.5));

    if (sunRef.current) {
      sunRef.current.intensity = 2.6 * (1 - nightMix * 0.85);
    }
    if (moonLightRef.current) {
      moonLightRef.current.intensity = 0.45 + 1.35 * nightMix;
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = 0.85 - 0.25 * nightMix;
    }
    if (fogRef.current) {
      tempColor.lerpColors(duskFog, nightFog, nightMix);
      fogRef.current.color.copy(tempColor);
      fogRef.current.density = 0.0042 - nightMix * 0.0014;
    }
  });

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={['#c88b74', 0.0042]} />
      <hemisphereLight ref={hemiRef} args={['#ffd9b8', '#203824', 0.85]} />
      {/* Golden twilight key light */}
      <directionalLight
        ref={sunRef}
        position={[-48, 28, -55]}
        intensity={2.6}
        color="#ffcf9e"
      />
      {/* Cool silver lunar key & rim light */}
      <directionalLight
        ref={moonLightRef}
        position={[18, 72, -160]}
        intensity={0.55}
        color="#d6e4ff"
      />
      {/* Gentle warm bounce fill from the center meadow */}
      <pointLight position={[0, 8, 8]} intensity={12} distance={55} decay={2} color="#fff1dc" />
    </>
  );
}

export const MeadowScene = memo(function MeadowScene({
  progressRef,
  targetProgressRef,
  isPlaying,
  exploreMode,
  isMobile,
  onProgressTick,
  onReachedEnd,
}: MeadowSceneProps) {
  return (
    <Canvas
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      gl={{
        antialias: !isMobile,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      camera={{ near: 0.12, far: 900, position: [-4.2, 0.85, 22.8], fov: 50 }}
      className="w-full h-full block"
    >
      <DynamicLighting progressRef={progressRef} />

      <Suspense fallback={null}>
        <Environment files="/assets/hdri/grasslands_sunset_1k.hdr" environmentIntensity={0.48} />
      </Suspense>

      <Suspense fallback={null}>
        <SkyAndMoon progressRef={progressRef} />
        <MeadowTerrain />
        <Mountains progressRef={progressRef} />
        <FlowerField isMobile={isMobile} />
        <Birds />
        <FloatingAtmosphere progressRef={progressRef} isMobile={isMobile} />
      </Suspense>

      <CameraRig
        progressRef={progressRef}
        targetProgressRef={targetProgressRef}
        isPlaying={isPlaying}
        exploreMode={exploreMode}
        onProgressTick={onProgressTick}
        onReachedEnd={onReachedEnd}
      />

      <EffectComposer multisampling={0} resolutionScale={isMobile ? 0.5 : 0.75}>
        <Bloom
          intensity={isMobile ? 0.34 : 0.44}
          luminanceThreshold={0.82}
          luminanceSmoothing={0.3}
          levels={4}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.2} darkness={0.44} />
      </EffectComposer>
    </Canvas>
  );
});
