import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createRng } from '../math/terrain';

interface FloatingAtmosphereProps {
  progressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}

interface PetalAgent {
  baseX: number;
  baseY: number;
  baseZ: number;
  driftSpeed: number;
  swirlPhase: number;
  rotSpeedX: number;
  rotSpeedY: number;
  scale: number;
}

/**
 * Drifting flower petals caught in the meadow breeze + golden pollen motes
 * transitioning into silver-amber twilight fireflies.
 */
export function FloatingAtmosphere({ progressRef, isMobile }: FloatingAtmosphereProps) {
  const petalCount = isMobile ? 140 : 240;
  const moteCount = isMobile ? 420 : 820;

  const petalMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const moteMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const petalGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.045);
    shape.quadraticCurveTo(0.038, -0.01, 0.028, 0.04);
    shape.quadraticCurveTo(0, 0.062, -0.028, 0.04);
    shape.quadraticCurveTo(-0.038, -0.01, 0, -0.045);
    const geom = new THREE.ShapeGeometry(shape, 5);
    return geom;
  }, []);

  const petalAgents = useMemo<PetalAgent[]>(() => {
    const rng = createRng(9123);
    const list: PetalAgent[] = [];
    for (let i = 0; i < petalCount; i++) {
      // Cluster extra softly around the Act 1 camera glide & central meadow
      const nearHero = i < petalCount * 0.45;
      list.push({
        baseX: nearHero ? (rng() - 0.5) * 26 : (rng() - 0.5) * 62,
        baseY: 0.45 + rng() * (nearHero ? 3.2 : 6.0),
        baseZ: nearHero ? 5 + rng() * 21 : -18 + rng() * 44,
        driftSpeed: 0.35 + rng() * 0.55,
        swirlPhase: rng() * Math.PI * 2,
        rotSpeedX: (rng() - 0.5) * 2.4,
        rotSpeedY: (rng() - 0.5) * 2.8,
        scale: 0.75 + rng() * 0.85,
      });
    }
    return list;
  }, [petalCount]);

  const moteGeo = useMemo(() => {
    const rng = createRng(5419);
    const positions = new Float32Array(moteCount * 3);
    const phases = new Float32Array(moteCount);
    const sizes = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (rng() - 0.5) * 76;
      positions[i * 3 + 1] = 0.4 + Math.pow(rng(), 1.4) * 38;
      positions[i * 3 + 2] = -42 + rng() * 72;
      phases[i] = rng() * Math.PI * 2;
      sizes[i] = 1.8 + rng() * 3.8;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geom;
  }, [moteCount]);

  const moteUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNightMix: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    const mesh = petalMeshRef.current;
    if (!mesh) return;
    const rng = createRng(3311);
    const palette = [
      new THREE.Color('#fff9f2'),
      new THREE.Color('#fda4af'),
      new THREE.Color('#f43f5e'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#fb7185'),
    ];
    for (let i = 0; i < petalCount; i++) {
      mesh.setColorAt(i, palette[Math.floor(rng() * palette.length)]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    return () => {
      petalGeo.dispose();
      moteGeo.dispose();
    };
  }, [petalCount, petalGeo, moteGeo]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = progressRef.current;
    const nightMix = Math.min(1, Math.max(0, (p - 0.35) / 0.5));

    if (moteMatRef.current) {
      moteMatRef.current.uniforms.uTime.value = t;
      moteMatRef.current.uniforms.uNightMix.value = nightMix;
    }

    const mesh = petalMeshRef.current;
    if (!mesh) return;

    for (let i = 0; i < petalCount; i++) {
      const pt = petalAgents[i];
      const x = pt.baseX + ((t * pt.driftSpeed + pt.swirlPhase * 4) % 18) - 9;
      const y = pt.baseY + Math.sin(t * 0.9 + pt.swirlPhase) * 0.65;
      const z = pt.baseZ + Math.cos(t * 0.65 + pt.swirlPhase) * 1.4;

      dummy.position.set(x, y, z);
      dummy.rotation.set(
        t * pt.rotSpeedX + pt.swirlPhase,
        t * pt.rotSpeedY,
        Math.sin(t + pt.swirlPhase) * 0.8
      );
      dummy.scale.setScalar(pt.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={petalMeshRef} args={[petalGeo, undefined, petalCount]} frustumCulled={false}>
        <meshStandardMaterial
          roughness={0.55}
          metalness={0.02}
          emissive="#40232b"
          emissiveIntensity={0.25}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      <points geometry={moteGeo}>
        <shaderMaterial
          ref={moteMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={moteUniforms}
          vertexShader={`
            attribute float aPhase;
            attribute float aSize;
            uniform float uTime;
            varying float vPulse;
            void main() {
              vec3 pos = position;
              pos.x += sin(uTime * 0.45 + aPhase) * 1.2;
              pos.y += cos(uTime * 0.35 + aPhase * 1.3) * 0.8;
              vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
              vPulse = 0.45 + 0.55 * sin(uTime * 1.8 + aPhase * 3.0);
              gl_PointSize = aSize * vPulse * (120.0 / max(8.0, -mvPos.z));
              gl_Position = projectionMatrix * mvPos;
            }
          `}
          fragmentShader={`
            uniform float uNightMix;
            varying float vPulse;
            void main() {
              float d = length(gl_PointCoord - 0.5);
              float alpha = smoothstep(0.5, 0.05, d) * vPulse * 0.72;
              vec3 golden = vec3(1.0, 0.86, 0.54);
              vec3 firefly = vec3(0.84, 0.94, 1.0);
              vec3 col = mix(golden, firefly, uNightMix);
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </points>
    </group>
  );
}
