import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { createMoonPortraitTexture } from '../textures/celestialTextures';

interface SkyAndMoonProps {
  progressRef: React.MutableRefObject<number>;
}

const MOON_POS: [number, number, number] = [0, 108, -265];
const MOON_RADIUS = 22;

/**
 * Dynamic golden-hour-to-starlit sky dome, twinkling stars, shooting stars,
 * and NASA 2K cratered Full Moon whose lunar surface softly resolves into
 * a radiant double-exposure portrait silhouette depicting Shraddha.
 */
export function SkyAndMoon({ progressRef }: SkyAndMoonProps) {
  const moonTex = useTexture('/assets/textures/moon_2k.jpg');
  const portraitTex = useMemo(() => createMoonPortraitTexture(), []);

  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const starMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const haloMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const moonGroupRef = useRef<THREE.Group | null>(null);
  const shootingRef = useRef<THREE.Group | null>(null);
  const moonOrbitPetalsRef = useRef<THREE.Points | null>(null);

  const portraitUniforms = useRef({
    uPortraitMap: { value: portraitTex },
    uMoonReveal: { value: 0.15 },
    uMoonRadius: { value: MOON_RADIUS },
    uTime: { value: 0 },
  });

  useMemo(() => {
    moonTex.colorSpace = THREE.SRGBColorSpace;
    moonTex.anisotropy = 8;
    moonTex.needsUpdate = true;
  }, [moonTex]);

  const moonMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: moonTex,
      bumpMap: moonTex,
      bumpScale: 0.65,
      emissive: '#f8f2e6',
      emissiveMap: moonTex,
      emissiveIntensity: 0.94,
      roughness: 0.9,
      metalness: 0.02,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPortraitMap = portraitUniforms.current.uPortraitMap;
      shader.uniforms.uMoonReveal = portraitUniforms.current.uMoonReveal;
      shader.uniforms.uMoonRadius = portraitUniforms.current.uMoonRadius;
      shader.uniforms.uTime = portraitUniforms.current.uTime;

      shader.vertexShader = `
        varying vec3 vLocalPos;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vLocalPos = position;
        `
      );

      shader.fragmentShader = `
        uniform sampler2D uPortraitMap;
        uniform float uMoonReveal;
        uniform float uMoonRadius;
        uniform float uTime;
        varying vec3 vLocalPos;
        ${shader.fragmentShader}
      `.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        // Project fine-art feminine lunar silhouette cleanly onto the front (+Z) face of the Moon
        float frontFacing = smoothstep(0.0, 0.35, vLocalPos.z / uMoonRadius);
        vec2 pUv = vec2(vLocalPos.x, vLocalPos.y) / (uMoonRadius * 1.92) + 0.5;
        float insideBounds =
          step(0.0, pUv.x) * step(pUv.x, 1.0) * step(0.0, pUv.y) * step(pUv.y, 1.0);
        vec3 portraitSample = texture2D(uPortraitMap, clamp(pUv, 0.0, 1.0)).rgb * frontFacing * insideBounds;

        float reveal = uMoonReveal;
        // Softly deepen the lunar mare behind her profile so her glowing silver silhouette emerges gracefully
        float mariaShadow = portraitSample.g * reveal * 0.64;
        diffuseColor.rgb *= (1.0 - mariaShadow);
        totalEmissiveRadiance *= (1.0 - mariaShadow * 0.88);

        // Luminous pearl-rose-gold portrait highlight & stardust hair strands woven with crater texture
        float shimmer = 0.92 + 0.08 * sin(uTime * 1.6 + pUv.x * 8.0);
        vec3 pearlProfile = vec3(1.0, 0.96, 0.90) * portraitSample.r * reveal * 0.98 * shimmer;
        vec3 stardust = vec3(0.96, 0.92, 1.0) * portraitSample.b * reveal * 0.85 * shimmer;
        totalEmissiveRadiance += pearlProfile + stardust;
        `
      );
    };
    mat.customProgramCacheKey = () => 'shraddha-moon-portrait-v1';
    return mat;
  }, [moonTex]);

  const skyUniforms = useMemo(
    () => ({
      uNightMix: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(...MOON_POS).normalize() },
      uTime: { value: 0 },
    }),
    []
  );

  const starData = useMemo(() => {
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const u = 0.08 + Math.random() * 0.92;
      const phi = Math.acos(u);
      const r = 390 + Math.random() * 45;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 1.4 + Math.pow(Math.random(), 2.4) * 3.8;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geom;
  }, []);

  // Delicate stardust crown gently orbiting around the Moon
  const lunarCrownData = useMemo(() => {
    const count = 110;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rad = MOON_RADIUS * (1.18 + (i % 5) * 0.11);
      positions[i * 3] = Math.cos(a) * rad;
      positions[i * 3 + 1] = Math.sin(a) * rad * 0.94;
      positions[i * 3 + 2] = Math.sin(a * 3) * 4.5 + 8;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geom;
  }, []);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0.2 },
    }),
    []
  );

  const haloUniforms = useMemo(
    () => ({
      uNightMix: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      starData.dispose();
      lunarCrownData.dispose();
      portraitTex.dispose();
      moonMaterial.dispose();
    };
  }, [starData, lunarCrownData, portraitTex, moonMaterial]);

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime();
    const p = progressRef.current;
    const nightMix = Math.min(1, Math.max(0, (p - 0.34) / 0.52));
    // Reveal Shraddha's luminous lunar portrait gracefully as camera rises toward the Moon
    const portraitReveal = 0.14 + 0.86 * Math.min(1, Math.max(0, (p - 0.68) / 0.26));

    portraitUniforms.current.uMoonReveal.value = portraitReveal;
    portraitUniforms.current.uTime.value = t;

    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uNightMix.value = nightMix;
      skyMatRef.current.uniforms.uTime.value = t;
    }
    if (starMatRef.current) {
      starMatRef.current.uniforms.uTime.value = t;
      starMatRef.current.uniforms.uOpacity.value = 0.16 + 0.84 * nightMix;
    }
    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uNightMix.value = nightMix;
    }
    if (moonOrbitPetalsRef.current) {
      moonOrbitPetalsRef.current.rotation.z = t * 0.04;
      const mat = moonOrbitPetalsRef.current.material as THREE.PointsMaterial;
      mat.opacity = 0.18 + 0.45 * portraitReveal;
    }

    if (shootingRef.current) {
      shootingRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.22 + idx * 0.37) % 1;
        const active = cycle < 0.14 && nightMix > 0.35;
        child.visible = active;
        if (active) {
          const f = cycle / 0.14;
          child.position.set(-90 + idx * 85 + f * 75, 138 - idx * 12 - f * 32, -290);
          const mesh = child as THREE.Mesh;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.sin(f * Math.PI) * 0.85 * nightMix;
        }
      });
    }

    if (moonGroupRef.current) {
      const halo = moonGroupRef.current.getObjectByName('moon-halo');
      if (halo) halo.lookAt(camera.position);
    }
  });

  return (
    <group>
      {/* Celestial Sky Dome */}
      <mesh>
        <sphereGeometry args={[480, 48, 32]} />
        <shaderMaterial
          ref={skyMatRef}
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vWorldDir;
            void main() {
              vec4 worldPos = modelMatrix * vec4(position, 1.0);
              vWorldDir = normalize(worldPos.xyz);
              gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
          `}
          fragmentShader={`
            uniform float uNightMix;
            uniform vec3 uMoonDir;
            uniform float uTime;
            varying vec3 vWorldDir;

            void main() {
              vec3 dir = normalize(vWorldDir);
              float h = clamp(dir.y, -0.1, 1.0);

              vec3 duskHorizon = vec3(0.96, 0.67, 0.49);
              vec3 duskMid = vec3(0.54, 0.44, 0.64);
              vec3 duskZenith = vec3(0.11, 0.18, 0.36);

              vec3 duskSky = mix(duskHorizon, duskMid, smoothstep(-0.02, 0.24, h));
              duskSky = mix(duskSky, duskZenith, smoothstep(0.18, 0.72, h));

              vec3 nightHorizon = vec3(0.14, 0.19, 0.36);
              vec3 nightMid = vec3(0.05, 0.09, 0.22);
              vec3 nightZenith = vec3(0.015, 0.028, 0.08);

              vec3 nightSky = mix(nightHorizon, nightMid, smoothstep(-0.02, 0.24, h));
              nightSky = mix(nightSky, nightZenith, smoothstep(0.18, 0.75, h));

              vec3 col = mix(duskSky, nightSky, uNightMix);

              vec3 sunDir = normalize(vec3(-0.55, 0.14, -0.82));
              float sunAmt = max(0.0, dot(dir, sunDir));
              col += vec3(0.95, 0.56, 0.32) * pow(sunAmt, 5.0) * (1.0 - uNightMix * 0.85) * 0.48;

              float moonAmt = max(0.0, dot(dir, uMoonDir));
              col += vec3(0.45, 0.58, 0.86) * pow(moonAmt, 14.0) * (0.28 + 0.48 * uNightMix);
              col += vec3(0.92, 0.94, 1.0) * pow(moonAmt, 64.0) * (0.18 + 0.32 * uNightMix);

              float band = exp(-pow((dir.y - 0.48 - dir.x * 0.35) * 4.5, 2.0));
              float shimmer = 0.5 + 0.5 * sin(dir.x * 24.0 + dir.z * 18.0 + uTime * 0.05);
              col += vec3(0.08, 0.11, 0.22) * band * shimmer * uNightMix * 0.45;

              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Twinkling Stars */}
      <points geometry={starData}>
        <shaderMaterial
          ref={starMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={starUniforms}
          vertexShader={`
            attribute float aPhase;
            attribute float aSize;
            uniform float uTime;
            varying float vAlpha;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              float twinkle = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase);
              vAlpha = twinkle;
              gl_PointSize = aSize * twinkle * (340.0 / max(120.0, -mvPos.z));
              gl_Position = projectionMatrix * mvPos;
            }
          `}
          fragmentShader={`
            uniform float uOpacity;
            varying float vAlpha;
            void main() {
              vec2 d = gl_PointCoord - 0.5;
              float r = length(d);
              float falloff = smoothstep(0.5, 0.04, r);
              vec3 starCol = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.96, 0.88), vAlpha);
              gl_FragColor = vec4(starCol, falloff * vAlpha * uOpacity);
            }
          `}
        />
      </points>

      {/* Delicate Shooting Stars */}
      <group ref={shootingRef}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} rotation={[0, 0, -0.38]} visible={false}>
            <planeGeometry args={[14, 0.32]} />
            <meshBasicMaterial
              color="#eef4ff"
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Full Moon Depicting Shraddha's Radiant Celestial Silhouette */}
      <group ref={moonGroupRef} position={MOON_POS}>
        {/* Gentle +0.24 rad X tilt aims local +Z directly toward the climbing drone camera */}
        <mesh material={moonMaterial} rotation={[0.24, 0, 0]}>
          <sphereGeometry args={[MOON_RADIUS, 72, 72]} />
        </mesh>

        {/* Orbiting stardust crown framing the Moon */}
        <points ref={moonOrbitPetalsRef} geometry={lunarCrownData}>
          <pointsMaterial
            color="#fce7f3"
            size={1.2}
            transparent
            opacity={0.4}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </points>

        {/* Billboarded soft atmospheric corona */}
        <mesh name="moon-halo">
          <planeGeometry args={[102, 102]} />
          <shaderMaterial
            ref={haloMatRef}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={haloUniforms}
            vertexShader={`
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              uniform float uNightMix;
              varying vec2 vUv;
              void main() {
                float d = length(vUv - 0.5) * 2.0;
                float inner = exp(-pow(max(0.0, d - 0.38) * 3.8, 2.0));
                float outer = exp(-d * 3.0);
                float glow = (inner * 0.46 + outer * 0.36) * smoothstep(1.0, 0.42, d);
                vec3 col = mix(vec3(1.0, 0.92, 0.84), vec3(0.92, 0.94, 1.0), uNightMix);
                gl_FragColor = vec4(col, glow * (0.50 + 0.36 * uNightMix));
              }
            `}
          />
        </mesh>
      </group>
    </group>
  );
}
