import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createDaisyGeometry,
  createGrassBladeGeometry,
  createLavenderGeometry,
  createSpiderLilyGeometry,
  createTulipGeometry,
  createWhiteRoseGeometry,
} from '../geometry/flowerGeometries';
import { buildBabyFieldLayout, FlowerSample } from '../math/babyFieldText';
import { createRng, fbm2D, getMeadowHeight } from '../math/terrain';
import { createBotanicalMaps } from '../textures/celestialTextures';

interface FlowerFieldProps {
  isMobile: boolean;
}

interface ColoredSample extends FlowerSample {
  color: THREE.Color;
}

function createBotanicalMaterial(
  timeUniform: { value: number },
  options: {
    windStrength: number;
    roughness: number;
    petalGlow: number;
    petalMap?: THREE.Texture;
    petalBumpMap?: THREE.Texture;
  }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: options.roughness,
    metalness: 0.02,
    map: options.petalMap,
    bumpMap: options.petalBumpMap,
    bumpScale: options.petalBumpMap ? 0.018 : 0,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uWindStrength = { value: options.windStrength };
    shader.uniforms.uPetalGlow = { value: options.petalGlow };

    shader.vertexShader = `
      attribute float aPetalMask;
      uniform float uTime;
      uniform float uWindStrength;
      varying float vPetalMask;
      ${shader.vertexShader}
    `
      .replace(
        '#include <color_vertex>',
        `
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR )
          vColor = vec4( 1.0 );
        #endif
        #ifdef USE_COLOR
          vColor.rgb *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aPetalMask);
        #endif
        vPetalMask = aPetalMask;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec2 worldXZ = vec2(0.0);
        #ifdef USE_INSTANCING
          worldXZ = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #endif
        float bendFactor = pow(max(0.0, position.y), 1.55) * uWindStrength;
        float waveA = sin(worldXZ.x * 0.16 + worldXZ.y * 0.12 + uTime * 1.6);
        float waveB = cos(worldXZ.x * 0.07 - worldXZ.y * 0.09 + uTime * 0.85);
        float gust = 0.65 + 0.35 * sin(worldXZ.x * 0.045 + uTime * 0.52);
        transformed.x += (waveA * 0.14 + waveB * 0.07) * bendFactor * gust;
        transformed.z += (waveB * 0.11 - waveA * 0.05) * bendFactor * gust;
        transformed.y -= abs(waveA) * 0.022 * bendFactor;
        `
      );

    shader.fragmentShader = `
      uniform float uPetalGlow;
      varying float vPetalMask;
      ${shader.fragmentShader}
    `
      .replace(
        '#include <map_fragment>',
        `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          diffuseColor.rgb *= mix(vec3(1.0), sampledDiffuseColor.rgb, vPetalMask);
        #endif
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        // Velvety subsurface scattering + delicate Fresnel petal rim glow
        float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        totalEmissiveRadiance += diffuseColor.rgb * vPetalMask * (uPetalGlow + rim * 0.32);
        `
      );
  };

  mat.customProgramCacheKey = () =>
    `botanical-v2-${options.windStrength}-${options.roughness}-${options.petalGlow}-${Boolean(options.petalMap)}`;
  return mat;
}

function applySamplesToInstancedMesh(
  mesh: THREE.InstancedMesh | null,
  samples: ColoredSample[]
): void {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(s.leanX, s.rotY, s.leanZ);
    dummy.scale.setScalar(s.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, s.color);
  }
  mesh.count = samples.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function isNearMacroCameraTube(x: number, z: number): boolean {
  if (z < 12.5 || z > 24.5) return false;
  const t = (22.8 - z) / (22.8 - 13.8);
  const pathX = -4.2 + t * 9.6;
  return Math.hypot(x - pathX, (z - (22.8 - t * 9.0)) * 0.7) < 0.75;
}

export function FlowerField({ isMobile }: FlowerFieldProps) {
  const timeUniform = useRef({ value: 0 });

  const roseMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const tulipMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const lilyMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const daisyMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const lavenderMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const grassMeshRef = useRef<THREE.InstancedMesh | null>(null);

  const density = isMobile ? 0.68 : 1.0;

  const botanicalMaps = useMemo(() => createBotanicalMaps(), []);

  const geometries = useMemo(() => {
    return {
      rose: createWhiteRoseGeometry(),
      tulip: createTulipGeometry(),
      lily: createSpiderLilyGeometry(),
      daisy: createDaisyGeometry(),
      lavender: createLavenderGeometry(),
      grass: createGrassBladeGeometry(),
    };
  }, []);

  const materials = useMemo(() => {
    return {
      rose: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.42,
        roughness: 0.45,
        petalGlow: 0.24,
        petalMap: botanicalMaps.petalMap,
        petalBumpMap: botanicalMaps.petalBumpMap,
      }),
      tulip: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.62,
        roughness: 0.42,
        petalGlow: 0.18,
        petalMap: botanicalMaps.petalMap,
        petalBumpMap: botanicalMaps.petalBumpMap,
      }),
      lily: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.72,
        roughness: 0.48,
        petalGlow: 0.22,
        petalMap: botanicalMaps.petalMap,
        petalBumpMap: botanicalMaps.petalBumpMap,
      }),
      daisy: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.68,
        roughness: 0.56,
        petalGlow: 0.15,
      }),
      lavender: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.74,
        roughness: 0.62,
        petalGlow: 0.12,
      }),
      grass: createBotanicalMaterial(timeUniform.current, {
        windStrength: 0.95,
        roughness: 0.78,
        petalGlow: 0.0,
      }),
    };
  }, [botanicalMaps]);

  const fieldData = useMemo(() => {
    const rng = createRng(2026);
    const babyLayout = buildBabyFieldLayout(20261127, isMobile ? 0.72 : 1.0);

    const whiteRosePalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#fffaf0'),
      new THREE.Color('#fdf6ec'),
      new THREE.Color('#fff5f7'),
    ];
    const tulipPalette = [
      new THREE.Color('#d91c3c'),
      new THREE.Color('#f43f5e'),
      new THREE.Color('#fb7185'),
      new THREE.Color('#f59e0b'),
      new THREE.Color('#fb923c'),
      new THREE.Color('#9f1239'),
      new THREE.Color('#fde68a'),
    ];
    const spiderLilyPalette = [
      new THREE.Color('#e11d38'),
      new THREE.Color('#ef4444'),
      new THREE.Color('#fffbf5'),
      new THREE.Color('#ffe4e6'),
    ];
    const daisyPalette = [new THREE.Color('#ffffff'), new THREE.Color('#fffbeb')];
    const lavenderPalette = [
      new THREE.Color('#8b5cf6'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#7c3aed'),
    ];

    const roses: ColoredSample[] = babyLayout.letterRoses.map((s, idx) => ({
      ...s,
      color: whiteRosePalette[idx % whiteRosePalette.length]
        .clone()
        .offsetHSL(0, 0, s.hueShift * 0.25),
    }));

    const tulips: ColoredSample[] = babyLayout.borderTulips.map((s) => ({
      ...s,
      color: tulipPalette[s.hueShift > 0.06 ? 0 : 5].clone(),
    }));

    const lilies: ColoredSample[] = [];
    const daisies: ColoredSample[] = [];
    const lavenders: ColoredSample[] = [];
    const grasses: ColoredSample[] = [];

    const pickSamplePoint = (heroBias: boolean): [number, number] => {
      if (heroBias) {
        return [(rng() - 0.5) * 28, 8 + rng() * 20];
      }
      const angle = rng() * Math.PI * 2;
      const radius = Math.pow(rng(), 0.62) * 88;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius - 4];
    };

    const wildTulipCount = Math.round(3300 * density);
    for (let i = 0; i < wildTulipCount; i++) {
      const [x, z] = pickSamplePoint(i < wildTulipCount * 0.28);
      if (babyLayout.isInsideLetterHalo(x, z) || isNearMacroCameraTube(x, z)) continue;

      const patch = fbm2D(x * 0.08 + 1.2, z * 0.08 - 3.4, 2);
      const colorIdx = Math.min(
        tulipPalette.length - 1,
        Math.max(0, Math.floor(((patch + 1) * 0.5 + (rng() - 0.5) * 0.25) * tulipPalette.length))
      );

      tulips.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale: 0.85 + rng() * 0.56,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.22,
        leanZ: (rng() - 0.5) * 0.22,
        hueShift: 0,
        color: tulipPalette[colorIdx],
      });
    }

    const wildRoseCount = Math.round(1400 * density);
    for (let i = 0; i < wildRoseCount; i++) {
      const [x, z] = pickSamplePoint(i < wildRoseCount * 0.26);
      if (babyLayout.isInsideLetterHalo(x, z) || isNearMacroCameraTube(x, z)) continue;
      roses.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale: 0.86 + rng() * 0.52,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.2,
        leanZ: (rng() - 0.5) * 0.2,
        hueShift: 0,
        color: whiteRosePalette[Math.floor(rng() * whiteRosePalette.length)],
      });
    }

    const lilyCount = Math.round(1500 * density);
    for (let i = 0; i < lilyCount; i++) {
      const [x, z] = pickSamplePoint(i < lilyCount * 0.34);
      if (babyLayout.isInsideLetterHalo(x, z) || isNearMacroCameraTube(x, z)) continue;
      const patch = fbm2D(x * 0.11 - 5.2, z * 0.11 + 2.3, 2);
      const col =
        patch > 0.08
          ? spiderLilyPalette[2 + (rng() < 0.35 ? 1 : 0)]
          : spiderLilyPalette[rng() < 0.65 ? 0 : 1];

      lilies.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale: 0.86 + rng() * 0.52,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.16,
        leanZ: (rng() - 0.5) * 0.16,
        hueShift: 0,
        color: col,
      });
    }

    const daisyCount = Math.round(1850 * density);
    for (let i = 0; i < daisyCount; i++) {
      const [x, z] = pickSamplePoint(i < daisyCount * 0.25);
      if (babyLayout.isInsideLetterHalo(x, z) || isNearMacroCameraTube(x, z)) continue;
      daisies.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale: 0.8 + rng() * 0.6,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.25,
        leanZ: (rng() - 0.5) * 0.25,
        hueShift: 0,
        color: daisyPalette[Math.floor(rng() * daisyPalette.length)],
      });
    }

    const lavenderCount = Math.round(1350 * density);
    for (let i = 0; i < lavenderCount; i++) {
      const [x, z] = pickSamplePoint(i < lavenderCount * 0.22);
      if (babyLayout.isInsideLetterHalo(x, z) || isNearMacroCameraTube(x, z)) continue;
      lavenders.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale: 0.9 + rng() * 0.55,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.18,
        leanZ: (rng() - 0.5) * 0.18,
        hueShift: 0,
        color: lavenderPalette[Math.floor(rng() * lavenderPalette.length)],
      });
    }

    // Hero macro foreground blooms positioned around the Act 1 camera corridor
    const heroAnchors: Array<{
      type: 'tulip' | 'rose' | 'lily';
      x: number;
      z: number;
      scale: number;
      col: string;
    }> = [
      { type: 'tulip', x: -2.4, z: 20.4, scale: 1.28, col: '#d91c3c' },
      { type: 'tulip', x: -1.7, z: 19.8, scale: 1.2, col: '#f59e0b' },
      { type: 'rose', x: -2.9, z: 19.3, scale: 1.35, col: '#ffffff' },
      { type: 'lily', x: -1.3, z: 18.9, scale: 1.28, col: '#e11d38' },
      { type: 'lily', x: -2.1, z: 18.2, scale: 1.25, col: '#fffbf5' },
      { type: 'tulip', x: -0.5, z: 17.8, scale: 1.3, col: '#f43f5e' },
      { type: 'rose', x: 0.4, z: 16.9, scale: 1.38, col: '#fffaf0' },
      { type: 'lily', x: 1.5, z: 15.8, scale: 1.3, col: '#e11d38' },
      { type: 'tulip', x: 2.3, z: 15.1, scale: 1.24, col: '#fb7185' },
      { type: 'rose', x: 0.9, z: 14.6, scale: 1.32, col: '#ffffff' },
    ];
    heroAnchors.forEach((h, idx) => {
      const sample: ColoredSample = {
        x: h.x,
        y: getMeadowHeight(h.x, h.z),
        z: h.z,
        scale: h.scale,
        rotY: idx * 1.1,
        leanX: 0.04,
        leanZ: -0.04,
        hueShift: 0,
        color: new THREE.Color(h.col),
      };
      if (h.type === 'tulip') tulips.push(sample);
      else if (h.type === 'rose') roses.push(sample);
      else lilies.push(sample);
    });

    const grassCount = Math.round(19000 * density);
    for (let i = 0; i < grassCount; i++) {
      const [x, z] = pickSamplePoint(i < grassCount * 0.2);
      if (babyLayout.isInsideLetterCore(x, z)) continue;
      const inHalo = babyLayout.isInsideLetterHalo(x, z);
      const scale = inHalo ? 0.28 + rng() * 0.20 : 0.46 + rng() * 0.52;
      grasses.push({
        x,
        y: getMeadowHeight(x, z),
        z,
        scale,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.25,
        leanZ: (rng() - 0.5) * 0.25,
        hueShift: 0,
        color: new THREE.Color(1, 1, 1),
      });
    }

    return { roses, tulips, lilies, daisies, lavenders, grasses };
  }, [density, isMobile]);

  useLayoutEffect(() => {
    applySamplesToInstancedMesh(roseMeshRef.current, fieldData.roses);
    applySamplesToInstancedMesh(tulipMeshRef.current, fieldData.tulips);
    applySamplesToInstancedMesh(lilyMeshRef.current, fieldData.lilies);
    applySamplesToInstancedMesh(daisyMeshRef.current, fieldData.daisies);
    applySamplesToInstancedMesh(lavenderMeshRef.current, fieldData.lavenders);
    applySamplesToInstancedMesh(grassMeshRef.current, fieldData.grasses);
  }, [fieldData]);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      botanicalMaps.petalMap.dispose();
      botanicalMaps.petalBumpMap.dispose();
    };
  }, [geometries, materials, botanicalMaps]);

  useFrame(({ clock }) => {
    timeUniform.current.value = clock.getElapsedTime();
  });

  return (
    <group key={isMobile ? 'mobile-flora' : 'desktop-flora'}>
      <instancedMesh
        ref={roseMeshRef}
        args={[geometries.rose, materials.rose, fieldData.roses.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={tulipMeshRef}
        args={[geometries.tulip, materials.tulip, fieldData.tulips.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lilyMeshRef}
        args={[geometries.lily, materials.lily, fieldData.lilies.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={daisyMeshRef}
        args={[geometries.daisy, materials.daisy, fieldData.daisies.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lavenderMeshRef}
        args={[geometries.lavender, materials.lavender, fieldData.lavenders.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={grassMeshRef}
        args={[geometries.grass, materials.grass, fieldData.grasses.length]}
        frustumCulled={false}
      />
    </group>
  );
}
