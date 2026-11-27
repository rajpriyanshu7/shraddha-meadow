import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createBirdGeometry } from '../geometry/flowerGeometries';
import { createRng } from '../math/terrain';

interface BirdAgent {
  centerX: number;
  centerZ: number;
  baseY: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  angle: number;
  bobPhase: number;
  scale: number;
}

/**
 * Flock of 34 articulated soaring birds with two-phase elastic wingbeats,
 * gliding intervals, and warm plumage rim lighting across the meadow & mountains.
 */
export function Birds() {
  const count = 34;
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const timeUniform = useRef({ value: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const geometry = useMemo(() => createBirdGeometry(), []);

  const agents = useMemo<BirdAgent[]>(() => {
    const rng = createRng(7741);
    const list: BirdAgent[] = [];

    // Formation 1: Graceful birds soaring smoothly over the flower meadow & "BABY" rose emblem
    for (let i = 0; i < 18; i++) {
      const groupOffset = i * 0.22;
      list.push({
        centerX: -3 + (rng() - 0.5) * 14,
        centerZ: -6 + (rng() - 0.5) * 18,
        baseY: 6.5 + rng() * 11.5,
        radiusX: 15 + rng() * 20,
        radiusZ: 12 + rng() * 17,
        speed: 0.14 + rng() * 0.08,
        angle: groupOffset + rng() * 0.55,
        bobPhase: rng() * Math.PI * 2,
        scale: 0.65 + rng() * 0.34,
      });
    }

    // Formation 2: High twilight birds gliding gracefully across the mountain peaks & Moon
    for (let i = 0; i < 16; i++) {
      list.push({
        centerX: (rng() - 0.5) * 36,
        centerZ: -74 - rng() * 58,
        baseY: 28 + rng() * 22,
        radiusX: 30 + rng() * 28,
        radiusZ: 18 + rng() * 22,
        speed: 0.11 + rng() * 0.07,
        angle: rng() * Math.PI * 2,
        bobPhase: rng() * Math.PI * 2,
        scale: 0.88 + rng() * 0.45,
      });
    }

    return list;
  }, []);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#1f2336',
      roughness: 0.65,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform.current;
      shader.vertexShader = `
        uniform float uTime;
        attribute float aBirdSeed;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wingSpan = abs(position.x);
        float glideEnvelope = smoothstep(-0.32, 0.28, sin(uTime * 0.62 + aBirdSeed * 7.0));
        float flapSpeed = 6.8 + fract(aBirdSeed * 13.7) * 2.4;
        // Two-phase elastic whip: outer wingtip trails inner shoulder for realistic flight
        float phase = uTime * flapSpeed + aBirdSeed * 18.0 - wingSpan * 1.15;
        float flap = sin(phase) * (0.24 + 0.76 * glideEnvelope);
        transformed.y += wingSpan * flap * 0.52;
        transformed.y += (1.0 - glideEnvelope) * pow(wingSpan, 1.4) * 0.14;
        transformed.y -= pow(wingSpan, 1.9) * 0.06;
        `
      );
    };
    mat.customProgramCacheKey = () => 'bird-flap-v2';
    return mat;
  }, []);

  useEffect(() => {
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      seeds[i] = (i + 0.5) / count;
    }
    geometry.setAttribute('aBirdSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [count, geometry, material]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    timeUniform.current.value = t;
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < count; i++) {
      const b = agents[i];
      const theta = b.angle + t * b.speed;
      const x = b.centerX + Math.cos(theta) * b.radiusX;
      const z = b.centerZ + Math.sin(theta) * b.radiusZ;
      const y = b.baseY + Math.sin(t * 0.8 + b.bobPhase) * 1.5;

      const vx = -Math.sin(theta) * b.radiusX;
      const vz = Math.cos(theta) * b.radiusZ;
      const heading = Math.atan2(vx, vz);

      dummy.position.set(x, y, z);
      dummy.rotation.set(
        Math.cos(t * 0.8 + b.bobPhase) * 0.09,
        heading,
        -0.25
      );
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geometry, material, count]} frustumCulled={false} />;
}
