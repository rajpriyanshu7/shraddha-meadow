import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getMountainHeight } from '../math/terrain';

interface MountainsProps {
  progressRef: React.MutableRefObject<number>;
}

/**
 * Geologically sculpted alpine mountain range with slope-aware granite cliffs,
 * drifted snow caps, twilight alpenglow, a distant ridge plane, and valley cloud mist.
 */
export function Mountains({ progressRef }: MountainsProps) {
  const [rockDiff, rockNor] = useTexture([
    '/assets/textures/rock_diff.jpg',
    '/assets/textures/rock_nor.jpg',
  ]);

  const mistMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const farMistMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const mountainMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useMemo(() => {
    rockDiff.colorSpace = THREE.SRGBColorSpace;
    [rockDiff, rockNor].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(22, 14);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    });
  }, [rockDiff, rockNor]);

  const geometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(620, 290, 210, 130);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) - 210;
      pos.setZ(i, z);
      pos.setY(i, getMountainHeight(x, z));
    }

    geom.computeVertexNormals();

    // Slope-aware snow + granite + pine foothill vertex coloring using exact computed normals
    const norm = geom.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const ny = norm.getY(i); // 1 = flat ridge/ledge, 0 = vertical cliff face

      // Snow settles on higher altitudes AND flatter slopes, leaving steep granite cliffs exposed
      const altFactor = Math.min(1, Math.max(0, (y - 25) / 22));
      const slopeFactor = Math.min(1, Math.max(0, (ny - 0.56) / 0.24));
      const snowMix = Math.min(1, altFactor * (0.35 + 0.85 * slopeFactor));
      const pineMix = Math.max(0, 1 - y / 17);

      const rBase = 0.12 * pineMix + 0.34 * (1 - pineMix);
      const gBase = 0.20 * pineMix + 0.35 * (1 - pineMix);
      const bBase = 0.15 * pineMix + 0.42 * (1 - pineMix);

      colors[i * 3] = rBase * (1 - snowMix) + 0.94 * snowMix;
      colors[i * 3 + 1] = gBase * (1 - snowMix) + 0.96 * snowMix;
      colors[i * 3 + 2] = bBase * (1 - snowMix) + 1.0 * snowMix;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, []);

  const mistUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNightMix: { value: 0 },
    }),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = progressRef.current;
    const nightMix = Math.min(1, Math.max(0, (p - 0.40) / 0.46));

    if (mistMatRef.current) {
      mistMatRef.current.uniforms.uTime.value = t;
      mistMatRef.current.uniforms.uNightMix.value = nightMix;
    }
    if (farMistMatRef.current) {
      farMistMatRef.current.uniforms.uTime.value = t * 0.7;
      farMistMatRef.current.uniforms.uNightMix.value = nightMix;
    }
    if (mountainMatRef.current) {
      mountainMatRef.current.emissive.setRGB(
        0.045 * (1 - nightMix) + 0.03 * nightMix,
        0.03 * (1 - nightMix) + 0.048 * nightMix,
        0.055 * (1 - nightMix) + 0.095 * nightMix
      );
    }
  });

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const mistFragment = `
    uniform float uTime;
    uniform float uNightMix;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.05;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      float edgeX = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x);
      float edgeY = smoothstep(0.0, 0.45, uv.y) * smoothstep(1.0, 0.12, uv.y);
      float wisp = fbm(vec2(uv.x * 5.2 + uTime * 0.025, uv.y * 2.8 - uTime * 0.01));
      float alpha = smoothstep(0.30, 0.82, wisp) * edgeX * edgeY * 0.44;

      vec3 duskMist = vec3(0.94, 0.78, 0.74);
      vec3 moonMist = vec3(0.56, 0.68, 0.90);
      vec3 col = mix(duskMist, moonMist, uNightMix);

      gl_FragColor = vec4(col, alpha);
    }
  `;

  const mistVertex = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          ref={mountainMatRef}
          map={rockDiff}
          normalMap={rockNor}
          normalScale={new THREE.Vector2(1.25, 1.25)}
          vertexColors
          roughness={0.89}
          metalness={0.04}
          emissive="#090c1a"
        />
      </mesh>

      {/* Near drifting valley mist hugging the alpine foothills */}
      <mesh position={[0, 13, -104]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[480, 56]} />
        <shaderMaterial
          ref={mistMatRef}
          transparent
          depthWrite={false}
          uniforms={mistUniforms}
          vertexShader={mistVertex}
          fragmentShader={mistFragment}
        />
      </mesh>

      {/* Higher alpine cloud band nestled inside the mountain saddle */}
      <mesh position={[0, 32, -210]} rotation={[-0.08, 0, 0]}>
        <planeGeometry args={[560, 68]} />
        <shaderMaterial
          ref={farMistMatRef}
          transparent
          depthWrite={false}
          uniforms={mistUniforms}
          vertexShader={mistVertex}
          fragmentShader={mistFragment}
        />
      </mesh>
    </group>
  );
}
